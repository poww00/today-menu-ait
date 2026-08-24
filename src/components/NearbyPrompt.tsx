import { mealTitle } from '../domain/recommendation'
import type { MealRecommendation } from '../domain/types'

interface Props {
  meal: MealRecommendation
  status: 'loading' | 'denied' | 'error'
  onRetry: () => void
  onBack: () => void
}

export function NearbyPrompt({ meal, status, onRetry, onBack }: Props) {
  const loading = status === 'loading'
  const heading = loading
    ? '주변 음식점을 찾는 중…'
    : status === 'denied'
      ? '위치 권한이 필요해요'
      : '검색을 불러오지 못했어요'

  return (
    <main className="nearby-screen">
      <span className="question-kicker">{mealTitle(meal)} 맛집 찾기</span>
      <h1>{heading}</h1>
      <div className="nearby-card">
        {loading ? <p>현재 위치를 확인하고 1km 안의 음식점부터 찾고 있어요.</p> : null}
        {status === 'denied' ? <p>위치 권한을 허용하지 않아 지도 기반 추천 기능이 비활성화됩니다.</p> : null}
        {status === 'error' ? <p>위치 또는 음식점 검색 연결을 확인한 뒤 다시 시도해 주세요.</p> : null}
      </div>
      {!loading ? (
        <>
          {status === 'denied' ? (
            <button type="button" className="solid-button" disabled>주변 음식점 찾기</button>
          ) : (
            <button type="button" className="solid-button" onClick={onRetry}>다시 시도</button>
          )}
          <button type="button" className="text-button" onClick={onBack}>추천으로 돌아가기</button>
        </>
      ) : null}
    </main>
  )
}
