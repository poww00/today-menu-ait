import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { foods } from '../data/plan'
import type { MealRecommendation } from '../domain/types'
import { NearbyPrompt } from './NearbyPrompt'

const meal: MealRecommendation = {
  id: 'nearby-flow-test',
  main: foods[0],
  totalScore: 0,
  reasons: [],
}

describe('nearby search bridge', () => {
  it('starts searching without asking the user to choose the same action again', () => {
    const markup = renderToStaticMarkup(
      <NearbyPrompt meal={meal} status="loading" onRetry={() => undefined} onBack={() => undefined} />,
    )

    expect(markup).toContain('주변 음식점을 찾는 중')
    expect(markup).not.toContain('주변 음식점 찾기')
    expect(markup).not.toContain('다른 메뉴 찾기')
    expect(markup).not.toContain('종료')
  })

  it('shows recovery actions only after a search error', () => {
    const markup = renderToStaticMarkup(
      <NearbyPrompt meal={meal} status="error" onRetry={() => undefined} onBack={() => undefined} />,
    )

    expect(markup).toContain('다시 시도')
    expect(markup).toContain('추천으로 돌아가기')
  })

  it('disables map-based search after location permission is denied', () => {
    const markup = renderToStaticMarkup(
      <NearbyPrompt meal={meal} status="denied" onRetry={() => undefined} onBack={() => undefined} />,
    )

    expect(markup).toContain('지도 기반 추천 기능이 비활성화됩니다')
    expect(markup).toContain('disabled=""')
    expect(markup).toContain('주변 음식점 찾기')
    expect(markup).not.toContain('>다시 시도<')
  })
})
