import type {
  Answers,
  Cuisine,
  Food,
  MealRecommendation,
  MealSide,
  Pairing,
  ProteinAnswer,
} from './types'

const JAPANESE_SOUP_PATTERN = /(라멘|우동)/
const JAPANESE_DRY_NOODLE_PATTERN = /(소바|야키소바|탄탄멘)/

function hasMainRole(food: Food) {
  return food.roles.includes('MAIN')
}

export function matchesMainCategory(food: Food, choice: string | undefined) {
  if (!choice || choice === 'ANY') return true

  if (food.cuisine === 'JAPANESE') {
    if (choice === 'SOUP') return food.category === '면' && JAPANESE_SOUP_PATTERN.test(food.name)
    if (choice === 'NOODLE') return food.category === '면' && JAPANESE_DRY_NOODLE_PATTERN.test(food.name)
  }

  const categoryByChoice: Record<string, string[]> = {
    RICE: ['밥'],
    NOODLE: ['면'],
    SOUP: ['국물'],
    MEAT: ['고기', '요리'],
    LIGHT: ['분식', '가볍게'],
    SUSHI: ['초밥'],
    BURGER: ['버거'],
    PIZZA: ['피자', '가볍게'],
  }
  return categoryByChoice[choice]?.includes(food.category) ?? false
}

export function filterMainCandidates(allFoods: Food[], answers: Answers, includeDeathUnselected = false) {
  return allFoods.filter((food) => {
    if (!hasMainRole(food)) return false
    if (answers.cuisine && answers.cuisine !== 'ANY' && food.cuisine !== answers.cuisine) return false
    if (!matchesMainCategory(food, answers.mainCategory)) return false
    if (answers.budget != null && food.typicalPriceMin > answers.budget) return false

    const hasDeath = food.spiceLevels.includes('DEATH')
    if (answers.spice === 'DEATH') return hasDeath
    if (includeDeathUnselected && answers.spice == null) return true
    return !hasDeath
  })
}

function normalize(value: string) {
  return value.replace(/\s+/g, '').normalize('NFKC').toLocaleLowerCase('ko')
}

function foodForLabel(label: string, cuisine: Cuisine, foods: Food[]) {
  const normalized = normalize(label)
  return (
    foods.find((food) => food.cuisine === cuisine && normalize(food.name) === normalized) ??
    foods.find((food) => normalize(food.name) === normalized)
  )
}

export function matchesSideCategoryLabel(cuisine: Cuisine, label: string, choice: string | undefined) {
  if (!choice || choice === 'ANY') return true
  if (choice === 'NONE') return false

  const checks: Record<Cuisine, Record<string, RegExp>> = {
    KOREAN: {
      MEAT: /(불고기|불백|고기)/,
      EGG: /계란/,
      FRIED: /(전|튀김|만두)/,
      SOUP: /(찌개|국|탕|수프)/,
      CARB: /(밥|김밥|면)/,
    },
    CHINESE: {
      MEAT: /(탕수육|꿔바로우|유린기|고기)/,
      DUMPLING: /(만두|샤오롱바오)/,
      SEAFOOD: /(새우|해산물)/,
      RICE: /밥/,
      NOODLE: /면/,
    },
    JAPANESE: {
      FRIED: /(튀김|가라아게|고로케)/,
      GYOZA: /교자/,
      MINI_NOODLE: /(미니우동|미니소바)/,
      MINI_RICE: /(미니규동|미니덮밥)/,
      SALAD: /샐러드/,
    },
    WESTERN: {
      MEAT: /(치킨|윙|텐더|고기)/,
      POTATO: /(감자|웨지)/,
      SALAD: /샐러드/,
      BREAD: /(빵|브레드)/,
      SOUP: /수프/,
    },
    SEA: {
      ROLL: /(짜조|춘권|롤)/,
      MEAT: /(꼬치|고기)/,
      FRIED_RICE: /(나시고렝|볶음밥)/,
      SUMMER_ROLL: /월남쌈/,
      SEAFOOD: /(새우|해산물)/,
    },
  }
  return checks[cuisine][choice]?.test(label) ?? false
}

function matchesProtein(food: Food, answer: ProteinAnswer | undefined) {
  if (!answer || answer === 'ANY') return false
  if (food.protein.includes(answer)) return true
  return food.protein.includes('MEAT_ANY') && ['PORK', 'BEEF', 'CHICKEN'].includes(answer)
}

function stableNoise(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}

function pairingsForMain(main: Food, allPairings: Pairing[]) {
  const mainName = normalize(main.name)
  return allPairings.filter(
    (pairing) => pairing.mainIds.includes(main.id) || normalize(pairing.mainRef) === mainName,
  )
}

function mealSideFromPairing(pairing: Pairing, main: Food, foods: Food[], answers: Answers): MealSide | undefined {
  const labels = pairing.sideRef.split('/').map((label) => label.trim()).filter(Boolean)
  const matchingLabel = labels.find((label) => matchesSideCategoryLabel(main.cuisine, label, answers.sideCategory))
  if (!matchingLabel) return undefined
  const food = foodForLabel(matchingLabel, main.cuisine, foods)
  if (food && answers.budget != null && food.typicalPriceMin > answers.budget) return undefined
  return {
    name: matchingLabel,
    food,
    source: food ? 'food' : 'pairing-label',
    pairingScore: pairing.score,
  }
}

function genericSide(main: Food, foods: Food[], answers: Answers): MealSide | undefined {
  const candidates = foods.filter(
    (food) =>
      food.roles.includes('SIDE') &&
      food.cuisine === main.cuisine &&
      matchesSideCategoryLabel(main.cuisine, food.name, answers.sideCategory) &&
      (answers.budget == null || food.typicalPriceMin <= answers.budget),
  )
  const food = candidates[0]
  return food ? { name: food.name, food, source: 'food', pairingScore: 0 } : undefined
}

export function selectSide(
  main: Food,
  foods: Food[],
  allPairings: Pairing[],
  answers: Answers,
  excludedNames: string[] = [],
) {
  if (answers.sideCategory === 'NONE') return undefined
  const candidates = pairingsForMain(main, allPairings)
    .map((pairing) => mealSideFromPairing(pairing, main, foods, answers))
    .filter((side): side is MealSide => side != null && !excludedNames.includes(side.name))
    .sort((a, b) => b.pairingScore - a.pairingScore || a.name.localeCompare(b.name, 'ko'))
  return candidates[0] ?? genericSide(main, foods, answers)
}

function hungerScore(food: Food, answers: Answers) {
  if (answers.hunger === 'LIGHT') {
    return ['분식', '가볍게', '버거'].includes(food.category) || food.typicalPriceMin <= 8_000 ? 15 : 5
  }
  return 15
}

function scoreCandidate(
  food: Food,
  side: MealSide | undefined,
  answers: Answers,
  seed: string,
) {
  let score = 35 + hungerScore(food, answers)
  const reasons: string[] = ['원하는 메인 형태와 잘 맞아요']

  if (answers.taste && food.taste.includes(answers.taste)) {
    score += 20
    reasons.push(`${answers.taste} 맛을 담았어요`)
  }
  if (answers.protein && answers.protein !== 'ANY' && matchesProtein(food, answers.protein)) {
    score += 15
    reasons.push('선택한 재료와 맞아요')
  }
  if (answers.spice && answers.spice !== 'ANY' && food.spiceLevels.includes(answers.spice)) {
    score += 15
    reasons.push(answers.spice === 'DEATH' ? '죽음 전용 극매운 후보예요' : '원하는 맵기와 맞아요')
  }
  if (side) {
    score += side.pairingScore / 4
    reasons.push(`${side.name} 궁합이 좋아요`)
  }
  score += stableNoise(`${seed}:${food.id}`) * 3
  return { score, reasons }
}

function extraSide(
  main: Food,
  side: MealSide | undefined,
  foods: Food[],
  allPairings: Pairing[],
  answers: Answers,
) {
  if (answers.hunger !== 'VERY_HIGH' || answers.budget == null) return undefined
  const extra = selectSide(main, foods, allPairings, { ...answers, sideCategory: 'ANY' }, side ? [side.name] : [])
  if (!extra?.food) return undefined
  const knownMinimum = main.typicalPriceMin + (side?.food?.typicalPriceMin ?? 0) + extra.food.typicalPriceMin
  return knownMinimum <= answers.budget ? extra : undefined
}

function diversityPenalty(candidate: MealRecommendation, selected: MealRecommendation[]) {
  return selected.reduce((penalty, existing) => {
    let next = penalty
    if (candidate.main.category === existing.main.category) next += 18
    if (candidate.main.cuisine === existing.main.cuisine) next += 4
    if (candidate.main.taste.some((taste) => existing.main.taste.includes(taste))) next += 5
    return next
  }, 0)
}

export function recommendMeals(
  foods: Food[],
  allPairings: Pairing[],
  answers: Answers,
  seed = 'today-menu',
  limit = 5,
) {
  const needsSide =
    (answers.hunger === 'HIGH' || answers.hunger === 'VERY_HIGH') && answers.sideCategory !== 'NONE'
  const ranked = filterMainCandidates(foods, answers).map((main) => {
    const side = needsSide ? selectSide(main, foods, allPairings, answers) : undefined
    const extra = extraSide(main, side, foods, allPairings, answers)
    const { score, reasons } = scoreCandidate(main, side, answers, seed)
    return {
      id: [main.id, side?.name, extra?.name].filter(Boolean).join(':'),
      main,
      side,
      extra,
      totalScore: score,
      reasons,
    } satisfies MealRecommendation
  })

  const selected: MealRecommendation[] = []
  const remaining = [...ranked]
  while (selected.length < limit && remaining.length > 0) {
    remaining.sort((a, b) => {
      const adjustedA = a.totalScore - diversityPenalty(a, selected)
      const adjustedB = b.totalScore - diversityPenalty(b, selected)
      return adjustedB - adjustedA || a.main.id.localeCompare(b.main.id)
    })
    const next = remaining.shift()
    if (next) selected.push(next)
  }
  return selected
}

export function mealTitle(meal: MealRecommendation) {
  return [meal.main.name, meal.side?.name, meal.extra?.name].filter(Boolean).join(' + ')
}
