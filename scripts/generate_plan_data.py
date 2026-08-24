from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

from docx import Document


CUISINE_TABLES = {
    13: "KOREAN",
    14: "CHINESE",
    15: "JAPANESE",
    16: "WESTERN",
    17: "SEA",
}

PAIRING_TABLES = {
    18: "KOREAN",
    19: "CHINESE",
    20: "JAPANESE",
    21: "WESTERN",
    22: "SEA",
}

SPICE_ORDER = ["NONE", "MILD", "SPICY", "VERY_SPICY", "DEATH"]
SPICE_LABELS = {
    "안 매움": "NONE",
    "살짝": "MILD",
    "매콤": "SPICY",
    "얼큰": "VERY_SPICY",
    "죽음": "DEATH",
}

PROTEIN_LABELS = {
    "돼지": "PORK",
    "소": "BEEF",
    "닭": "CHICKEN",
    "생선": "SEAFOOD",
    "해산물": "SEAFOOD",
    "고기 없이": "VEG",
    "채소": "VEG",
    "계란": "EGG",
    "유제품": "DAIRY",
    "두부": "TOFU",
    "고기": "MEAT_ANY",
}


def parse_price(value: str) -> int:
    value = value.strip()
    if value.endswith("천"):
        return int(float(value[:-1]) * 1_000)
    if value.endswith("만"):
        return int(float(value[:-1]) * 10_000)
    raise ValueError(f"Unsupported price: {value}")


def parse_price_range(value: str) -> tuple[int, int]:
    parts = value.split("~")
    if len(parts) != 2:
        raise ValueError(f"Unsupported price range: {value}")
    return parse_price(parts[0]), parse_price(parts[1])


def parse_spice_levels(label: str) -> list[str]:
    parts = [part.strip() for part in label.split("~")]
    if any(part not in SPICE_LABELS for part in parts):
        raise ValueError(f"Unsupported spice label: {label}")
    if len(parts) == 1:
        return [SPICE_LABELS[parts[0]]]
    start = SPICE_ORDER.index(SPICE_LABELS[parts[0]])
    end = SPICE_ORDER.index(SPICE_LABELS[parts[1]])
    return SPICE_ORDER[min(start, end) : max(start, end) + 1]


def parse_roles(label: str) -> list[str]:
    roles: list[str] = []
    if "메인" in label:
        roles.append("MAIN")
    if "사이드" in label:
        roles.append("SIDE")
    return roles


def split_tags(label: str) -> list[str]:
    return [part.strip() for part in label.split("·") if part.strip()]


def normalize_search_name(value: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", value)).casefold()


def build_payload(source: Path) -> dict[str, object]:
    document = Document(source)
    foods: list[dict[str, object]] = []
    ids_by_cuisine_and_name: dict[tuple[str, str], list[str]] = defaultdict(list)
    ids_by_name: dict[str, list[str]] = defaultdict(list)

    for table_index, cuisine in CUISINE_TABLES.items():
        table = document.tables[table_index]
        for row_index, row in enumerate(table.rows[1:], start=1):
            category, name, taste, spice, protein, price, role = [
                cell.text.strip() for cell in row.cells
            ]
            price_min, price_max = parse_price_range(price)
            food_id = f"{cuisine.lower()}-{row_index:03d}"
            item = {
                "id": food_id,
                "name": name,
                "cuisine": cuisine,
                "category": category,
                "roles": parse_roles(role),
                "sourceRoleLabel": role,
                "taste": split_tags(taste),
                "sourceTasteLabel": taste,
                "spiceLevels": parse_spice_levels(spice),
                "sourceSpiceLabel": spice,
                "protein": [
                    PROTEIN_LABELS.get(part.strip(), part.strip())
                    for part in protein.split("/")
                    if part.strip()
                ],
                "sourceProteinLabel": protein,
                "typicalPriceMin": price_min,
                "typicalPriceMax": price_max,
                "satiety": None,
                "searchMode": "GENERIC",
                "searchKeywords": [name],
            }
            foods.append(item)
            ids_by_cuisine_and_name[(cuisine, normalize_search_name(name))].append(food_id)
            ids_by_name[normalize_search_name(name)].append(food_id)

    specialty_table = document.tables[23]
    specialty_pool: list[dict[str, object]] = []
    specialty_aliases = {
        "마라탕 최고 맵기": "마라탕",
        "극매운 닭발": "닭발",
        "극매운 주꾸미볶음": "주꾸미볶음",
    }
    foods_by_id = {item["id"]: item for item in foods}
    for row in specialty_table.rows[1:]:
        name, cuisine_label, keywords, search_mode, note = [
            cell.text.strip() for cell in row.cells
        ]
        source_name = specialty_aliases.get(name, name)
        matching_ids = ids_by_name.get(normalize_search_name(source_name), [])
        keyword_list = [part.strip() for part in keywords.split(",") if part.strip()]
        for food_id in matching_ids:
            foods_by_id[food_id]["searchMode"] = search_mode
            foods_by_id[food_id]["searchKeywords"] = keyword_list
        specialty_pool.append(
            {
                "name": name,
                "cuisineLabel": cuisine_label,
                "searchKeywords": keyword_list,
                "searchMode": search_mode,
                "note": note,
                "foodIds": matching_ids,
            }
        )

    pairings: list[dict[str, object]] = []
    unresolved_labels: set[str] = set()
    for table_index, cuisine in PAIRING_TABLES.items():
        table = document.tables[table_index]
        for row_index, row in enumerate(table.rows[1:], start=1):
            main_ref, side_ref, score_label = [cell.text.strip() for cell in row.cells]
            main_ids = ids_by_cuisine_and_name.get(
                (cuisine, normalize_search_name(main_ref)), []
            ) or ids_by_name.get(normalize_search_name(main_ref), [])
            side_parts = [part.strip() for part in side_ref.split("/") if part.strip()]
            side_ids = [
                food_id
                for part in side_parts
                for food_id in (
                    ids_by_cuisine_and_name.get(
                        (cuisine, normalize_search_name(part)), []
                    )
                    or ids_by_name.get(normalize_search_name(part), [])
                )
            ]
            if not main_ids:
                unresolved_labels.add(main_ref)
            for part in side_parts:
                if not ids_by_name.get(normalize_search_name(part)):
                    unresolved_labels.add(part)
            pairings.append(
                {
                    "id": f"{cuisine.lower()}-pairing-{row_index:02d}",
                    "cuisine": cuisine,
                    "mainRef": main_ref,
                    "sideRef": side_ref,
                    "mainIds": main_ids,
                    "sideIds": list(dict.fromkeys(side_ids)),
                    "score": int(score_label),
                }
            )

    if len(foods) != 248:
        raise ValueError(f"Expected 248 foods from the plan, got {len(foods)}")

    return {
        "source": {
            "title": "오늘 뭐 먹지 AppInToss V1 제품·UX·추천 데이터 기획서",
            "version": "1.0",
            "date": "2026-08-23",
            "foodCount": len(foods),
        },
        "foods": foods,
        "pairings": pairings,
        "specialtyPool": specialty_pool,
        "unresolvedPairingLabels": sorted(unresolved_labels),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    payload = build_payload(args.source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "foods": len(payload["foods"]),
                "pairings": len(payload["pairings"]),
                "specialtyPool": len(payload["specialtyPool"]),
                "unresolvedPairingLabels": payload["unresolvedPairingLabels"],
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
