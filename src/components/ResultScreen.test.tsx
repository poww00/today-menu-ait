import { createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { foods, pairings } from '../data/plan'
import { mealTitle, recommendMeals } from '../domain/recommendation'
import { slingshotActionForPull } from '../domain/slingshot'
import { ResultScreen } from './ResultScreen'

const recommendations = recommendMeals(foods, pairings, {
  hunger: 'HIGH',
  cuisine: 'CHINESE',
  mainCategory: 'NOODLE',
  sideCategory: 'MEAT',
  taste: '고소',
  spice: 'NONE',
  protein: 'PORK',
  budget: 20_000,
}, 'result-screen-test', 5)

function renderResult(showAlternatives: boolean) {
  return renderToStaticMarkup(
    <ResultScreen
      recommendations={recommendations}
      deathMode={false}
      showAlternatives={showAlternatives}
      trayAnchorRef={createRef<HTMLDivElement>()}
      cordAnchorRef={createRef<HTMLDivElement>()}
      onChoose={() => undefined}
      onRestart={() => undefined}
    />,
  )
}

describe('result slingshot pull thresholds', () => {
  it('returns to its resting position after a short pull', () => {
    expect(slingshotActionForPull(33)).toBe('return')
  })

  it('launches toward the menu card after a normal pull', () => {
    expect(slingshotActionForPull(34)).toBe('launch')
    expect(slingshotActionForPull(131)).toBe('launch')
  })

  it('breaks the cord after an excessive pull', () => {
    expect(slingshotActionForPull(132)).toBe('break')
    expect(slingshotActionForPull(172)).toBe('break')
  })
})

describe('result recommendation presentation', () => {
  it('shows only the first recommendation before requesting alternatives', () => {
    const markup = renderResult(false)

    expect(markup).toContain(mealTitle(recommendations[0]))
    expect(markup).not.toContain('aria-label="다른 추천 4개"')
    expect(markup).toContain('aria-label="선택 쟁반 새총 동작"')
  })

  it('shows exactly recommendations two through five after requesting alternatives', () => {
    const markup = renderResult(true)

    expect(markup).toContain('aria-label="다른 추천 4개"')
    for (const meal of recommendations.slice(1, 5)) {
      expect(markup).toContain(mealTitle(meal))
    }
    expect(markup).toContain('처음부터 다시 고르기')
  })

  it('offers a restart when no recommendation satisfies the answers', () => {
    const markup = renderToStaticMarkup(
      <ResultScreen
        recommendations={[]}
        deathMode={false}
        showAlternatives={false}
        trayAnchorRef={createRef<HTMLDivElement>()}
        cordAnchorRef={createRef<HTMLDivElement>()}
        onChoose={() => undefined}
        onRestart={() => undefined}
      />,
    )

    expect(markup).toContain('조건에 맞는 메뉴를 찾지 못했어요')
    expect(markup).toContain('처음부터')
  })
})
