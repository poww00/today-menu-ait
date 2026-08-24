import { describe, expect, it } from 'vitest'
import { foods } from '../data/plan'
import {
  budgetOptions,
  getNextQuestion,
  optionsForMain,
  optionsForQuestion,
  optionsForSide,
  shouldAskProtein,
  shouldAskSpice,
} from './questions'
import type { Answers } from './types'

describe('confirmed question flow', () => {
  it('always starts with cuisine and then the cuisine-specific main category', () => {
    expect(getNextQuestion('hunger', { hunger: 'NORMAL' }, foods)).toBe('cuisine')
    expect(getNextQuestion('cuisine', { hunger: 'NORMAL', cuisine: 'KOREAN' }, foods)).toBe('mainCategory')
  })

  it.each([
    ['LIGHT', 'taste'],
    ['NORMAL', 'taste'],
    ['HIGH', 'sideCategory'],
    ['VERY_HIGH', 'sideCategory'],
  ] as const)('routes %s hunger to %s after the main category', (hunger, expected) => {
    expect(getNextQuestion('mainCategory', { hunger }, foods)).toBe(expected)
  })

  it('continues from side to taste and always ends protein with budget', () => {
    expect(getNextQuestion('sideCategory', { hunger: 'HIGH' }, foods)).toBe('taste')
    expect(getNextQuestion('protein', {}, foods)).toBe('budget')
    expect(getNextQuestion('budget', {}, foods)).toBeNull()
  })

  it('skips both spice and protein when the remaining sushi candidates do not split them', () => {
    const answers: Answers = {
      hunger: 'NORMAL',
      cuisine: 'JAPANESE',
      mainCategory: 'SUSHI',
      taste: '담백',
    }

    expect(shouldAskSpice(answers, foods)).toBe(false)
    expect(shouldAskProtein(answers, foods)).toBe(false)
    expect(getNextQuestion('taste', answers, foods)).toBe('budget')
  })

  it('asks spice and then protein when the remaining candidates split both dimensions', () => {
    const answers: Answers = {
      hunger: 'NORMAL',
      cuisine: 'WESTERN',
      mainCategory: 'NOODLE',
      taste: '진한',
    }

    expect(shouldAskSpice(answers, foods)).toBe(true)
    expect(shouldAskProtein(answers, foods)).toBe(true)
    expect(getNextQuestion('taste', answers, foods)).toBe('spice')
    expect(getNextQuestion('spice', { ...answers, spice: 'MILD' }, foods)).toBe('protein')
  })
})

describe('confirmed question options', () => {
  it('uses the exact cuisine-specific main categories', () => {
    expect(optionsForMain('KOREAN').map((option) => option.label)).toEqual([
      '밥', '면', '국물', '고기', '분식·가볍게', '아무거나',
    ])
    expect(optionsForMain('JAPANESE').map((option) => option.label)).toEqual([
      '밥', '면', '국물', '튀김·고기', '초밥·회', '아무거나',
    ])
  })

  it('uses the exact cuisine-specific side categories including opt-out choices', () => {
    const values = optionsForSide('CHINESE').map((option) => option.value)
    expect(values).toEqual(['MEAT', 'DUMPLING', 'SEAFOOD', 'RICE', 'NOODLE', 'NONE', 'ANY'])
  })

  it('keeps the five confirmed budget choices in order', () => {
    expect(budgetOptions.map((option) => option.value)).toEqual(['10000', '15000', '20000', '30000', 'ANY'])
  })

  it('limits a newly presented taste question to six relevant choices', () => {
    const options = optionsForQuestion('taste', {
      hunger: 'NORMAL',
      cuisine: 'WESTERN',
      mainCategory: 'NOODLE',
    }, foods)

    expect(options.length).toBeLessThanOrEqual(6)
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length)
  })
})
