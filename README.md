# 오늘 뭐 먹지 · Apps in Toss V1

`오늘_뭐_먹지_V1_기획서.docx`의 질문 흐름과 248개 음식 데이터를 기준으로 만든 Apps in Toss 우선 React 미니앱입니다.

## 실행과 검증

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run lint
npm run images:manifest
npm run build:web
npm run build
```

- `build:web`: TypeScript와 Vite 웹 번들을 확인합니다.
- `build`: 웹 번들 확인 후 AIT CLI로 `<appName>.ait`까지 생성합니다.
- `images:manifest`: 기획 데이터의 `MAIN` 음식 이미지 준비 현황을 `Temp/food-image-manifest.json`에 기록합니다.
- 모든 음식 사진을 넣은 뒤 `npm run images:verify`로 누락·빈 파일·잘못된 WebP·예상 외 파일을 엄격 검증합니다. 사진이 아직 없을 때 실패하는 것이 정상입니다.
- 위치·AIT 브리지는 일반 브라우저가 아니라 Apps in Toss 샌드박스/토스앱에서 최종 확인해야 합니다.

## Apps in Toss 설정

1. Apps in Toss 콘솔에서 앱을 등록합니다.
2. `apps-in-toss.config.ts`의 `appName: 'today-menu'`를 콘솔의 실제 `appName`과 같게 바꿉니다.
3. 위치 권한 `geolocation/access`가 콘솔 검토 정보와 일치하는지 확인합니다.
4. `npm run build`로 생성된 `.ait` 파일을 콘솔에 업로드하고 샌드박스/토스앱에서 테스트합니다.

현재 프로젝트는 공식 `create-ait-app`의 React TypeScript 프리셋과 `@apps-in-toss/web-framework` 3.0.2를 사용합니다. 위치 조회는 3.x API인 `Device.getLocation`을 사용합니다.

- 앱 내부 질문 이력과 WebView 브라우저 이력이 충돌하지 않도록 앞/뒤 이동 제스처를 끕니다.
- 첫 질문을 제외하고 AIT의 시스템 뒤로가기 이벤트를 앱의 질문 되감기와 연결합니다.
- 위치 조회 시 AIT 권한 다이얼로그를 사용하고, 허용되지 않으면 기획서대로 지도 기반 추천 기능의 비활성 상태를 안내합니다.
- `VITE_ENABLE_LOCATION_MOCK`은 개발 빌드에서만 동작하며, 프로덕션 빌드에서는 환경 변수 값과 관계없이 비활성화됩니다.

## Kakao 설정

`.env.example`을 참고해 로컬 `.env.local`을 만듭니다.

```dotenv
VITE_KAKAO_MAP_JS_KEY=카카오_JavaScript_키
VITE_KAKAO_LOCAL_PROXY_URL=https://your-server.example.com/kakao/local/search
```

- 지도 표시에는 Kakao JavaScript 키와 실제 서비스 도메인 등록이 필요합니다.
- 장소 검색 REST API 키는 브라우저에 노출하면 안 됩니다. `VITE_KAKAO_LOCAL_PROXY_URL` 서버가 키를 보관하고 Kakao Local 키워드 검색 API에 `Authorization: KakaoAK ...` 헤더를 붙여야 합니다.
- 프록시는 클라이언트가 전달하는 `query`, `x`, `y`, `radius`, `sort`, `size`, `category_group_code=FD6`를 검증해 Kakao 응답의 `{ documents: [...] }` 형태를 반환하면 됩니다.
- Kakao Map API는 앱에서 사용 설정을 켜고 JavaScript 키 도메인을 등록해야 합니다. 2026-07-21 이후 정책상 개발자 계정의 두 번째 활성화 앱부터 또는 무료 쿼터 초과 시 비즈월렛/유료 API 설정이 필요할 수 있습니다.

키나 프록시가 없으면 화면에 `MOCK` 또는 `FALLBACK` 배지를 표시하며, 실제 Kakao 연동으로 간주하지 않습니다.

## 데이터와 추천 규칙

- `src/data/plan.generated.json`: 기획서 표에서 생성한 음식 248개, 궁합 70개, 극매운 검색 풀 11개
- `scripts/generate_plan_data.py`: 원본 `.docx` 표를 다시 검증·생성하는 도구
- `src/domain/questions.ts`: Q1~Q8 조건부 질문과 선택지
- `src/domain/recommendation.ts`: 가격/DEATH 하드 필터, 맛·맵기·재료·궁합 점수, 대안 다양성 패널티

기획서 궁합표에만 있고 248개 음식 풀에는 없는 14개 명칭은 가격이나 재료를 추정하지 않고 `pairing-label`로만 보존합니다. 실제 음식 행이 있는 사이드는 정규 음식 데이터와 연결됩니다.

## 선택지 그릇 이미지

질문 선택지는 `public/ui/choice-plate.png`의 투명 백자 그릇 이미지를 공통 배경으로 사용합니다. 중앙 발사 지점은 같은 재질의 `public/ui/serving-tray.png`를 사용하며 질문과 선택 전환 중에도 계속 표시됩니다. Liquid Glass 및 WebGL 배경 캡처는 사용하지 않습니다.

## 음식 결과 이미지

웹 ChatGPT에서 만든 음식 이미지는 `public/food-images/<음식 ID>.webp` 형식으로 넣습니다. 실제 ID는 `korean-001` 같은 형식이며, 현재 `MAIN` 음식 222개가 사진 대상입니다. 예시는 `public/food-images/korean-001.webp`입니다. 이미지가 아직 없으면 빈 이미지 영역을 렌더링하지 않습니다. 파일 규칙과 용량 기준은 `public/food-images/README.md`를 따릅니다.
