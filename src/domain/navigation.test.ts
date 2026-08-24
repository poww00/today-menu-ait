import { describe, expect, it } from 'vitest'
import { rewindQuestionFlow } from './navigation'
import type { Answers, DecisionTrailItem, QuestionId } from './types'

function trail(question: QuestionId, value: string): DecisionTrailItem {
  return { question, value, label: value, emoji: 'item' }
}

describe('question flow rewind', () => {
  it('discards the destination answer and every answer after it', () => {
    const history: QuestionId[] = ['hunger', 'cuisine', 'mainCategory', 'taste']
    const answers: Answers = {
      hunger: 'HIGH',
      cuisine: 'KOREAN',
      mainCategory: 'RICE',
      taste: '고소',
    }
    const decisionTrail = [
      trail('hunger', 'HIGH'),
      trail('cuisine', 'KOREAN'),
      trail('mainCategory', 'RICE'),
      trail('taste', '고소'),
    ]

    const rewound = rewindQuestionFlow(history, answers, decisionTrail, 2)

    expect(rewound.history).toEqual(['hunger', 'cuisine', 'mainCategory'])
    expect(rewound.answers).toEqual({ hunger: 'HIGH', cuisine: 'KOREAN' })
    expect(rewound.decisionTrail.map((item) => item.question)).toEqual(['hunger', 'cuisine'])
  })

  it('returns from a result to the last question without deleting earlier answers', () => {
    const history: QuestionId[] = ['hunger', 'cuisine', 'mainCategory', 'taste', 'budget']
    const answers: Answers = {
      hunger: 'NORMAL',
      cuisine: 'JAPANESE',
      mainCategory: 'SUSHI',
      taste: '담백',
      budget: 20_000,
    }
    const decisionTrail = history.map((question) => trail(question, question))

    const rewound = rewindQuestionFlow(history, answers, decisionTrail, history.length - 1)

    expect(rewound.history).toEqual(history)
    expect(rewound.answers).toEqual({
      hunger: 'NORMAL',
      cuisine: 'JAPANESE',
      mainCategory: 'SUSHI',
      taste: '담백',
    })
    expect(rewound.decisionTrail).toHaveLength(decisionTrail.length - 1)
  })

  it('does not mutate the current state objects', () => {
    const history: QuestionId[] = ['hunger', 'cuisine']
    const answers: Answers = { hunger: 'LIGHT', cuisine: 'ANY' }
    const decisionTrail = [trail('hunger', 'LIGHT'), trail('cuisine', 'ANY')]

    rewindQuestionFlow(history, answers, decisionTrail, 0)

    expect(history).toEqual(['hunger', 'cuisine'])
    expect(answers).toEqual({ hunger: 'LIGHT', cuisine: 'ANY' })
    expect(decisionTrail).toHaveLength(2)
  })

  it('rejects a target outside the recorded history', () => {
    expect(() => rewindQuestionFlow(['hunger'], {}, [], -1)).toThrow(RangeError)
    expect(() => rewindQuestionFlow(['hunger'], {}, [], 1)).toThrow(RangeError)
  })
})
