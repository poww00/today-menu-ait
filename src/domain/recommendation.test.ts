import { describe, expect, it } from 'vitest'
import { foods, pairings, planData } from '../data/plan'
import { mealTitle, recommendMeals } from './recommendation'
import { getNextQuestion, spiceOptions } from './questions'
import type { Answers } from './types'

describe('기획서 데이터', () => {
  it('248개 음식과 70개 궁합을 그대로 포함한다', () => {
    expect(foods).toHaveLength(248)
    expect(pairings).toHaveLength(70)
    expect(planData.specialtyPool).toHaveLength(11)
    expect(planData.unresolvedPairingLabels).toHaveLength(14)
  })
})

describe('질문 분기', () => {
  it('많이/엄청일 때만 사이드 질문으로 이동한다', () => {
    expect(getNextQuestion('mainCategory', { hunger: 'HIGH' }, foods)).toBe('sideCategory')
    expect(getNextQuestion('mainCategory', { hunger: 'NORMAL' }, foods)).toBe('taste')
  })

  it('현재 후보에 죽음 메뉴가 있을 때만 죽음 선택지를 노출한다', () => {
    const koreanDeath = spiceOptions({ cuisine: 'KOREAN', mainCategory: 'LIGHT' }, foods)
    const westernNoodles = spiceOptions({ cuisine: 'WESTERN', mainCategory: 'NOODLE' }, foods)
    expect(koreanDeath.some((option) => option.value === 'DEATH')).toBe(true)
    expect(westernNoodles.some((option) => option.value === 'DEATH')).toBe(false)
  })
})

describe('규칙 기반 추천', () => {
  it('아무거나에서는 죽음 메뉴를 자동 추천하지 않는다', () => {
    const results = recommendMeals(foods, pairings, {
      hunger: 'NORMAL',
      cuisine: 'ANY',
      mainCategory: 'ANY',
      taste: '진한',
      spice: 'ANY',
      protein: 'ANY',
      budget: null,
    }, 'any-seed')
    expect(results).toHaveLength(5)
    expect(results.every((meal) => !meal.main.spiceLevels.includes('DEATH'))).toBe(true)
  })

  it('죽음 선택은 DEATH 후보만 통과시킨다', () => {
    const results = recommendMeals(foods, pairings, {
      hunger: 'HIGH',
      cuisine: 'KOREAN',
      mainCategory: 'LIGHT',
      sideCategory: 'CARB',
      taste: '달콤짭짤',
      spice: 'DEATH',
      budget: 20_000,
    }, 'death-seed')
    expect(results.length).toBeGreaterThan(0)
    expect(results.every((meal) => meal.main.spiceLevels.includes('DEATH'))).toBe(true)
    expect(results[0].main.name).toBe('엽떡 계열 극매운 떡볶이')
  })

  it('기획서 대표 중식 시나리오를 짜장면과 탕수육 조합으로 계산한다', () => {
    const answers: Answers = {
      hunger: 'HIGH',
      cuisine: 'CHINESE',
      mainCategory: 'NOODLE',
      sideCategory: 'MEAT',
      taste: '고소',
      spice: 'NONE',
      protein: 'PORK',
      budget: 20_000,
    }
    const [first] = recommendMeals(foods, pairings, answers, 'scenario-seed')
    expect(mealTitle(first)).toBe('짜장면 + 탕수육')
  })

  it('적당히 배고픔에는 사이드를 붙이지 않는다', () => {
    const [first] = recommendMeals(foods, pairings, {
      hunger: 'NORMAL',
      cuisine: 'JAPANESE',
      mainCategory: 'NOODLE',
      taste: '진한',
      spice: 'MILD',
      protein: 'PORK',
      budget: 15_000,
    }, 'normal-seed')
    expect(first.side).toBeUndefined()
  })
})
