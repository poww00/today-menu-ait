import type { Answers, DecisionTrailItem, QuestionId } from './types'

interface QuestionFlowState {
  history: QuestionId[]
  answers: Answers
  decisionTrail: DecisionTrailItem[]
}

export function rewindQuestionFlow(
  history: QuestionId[],
  answers: Answers,
  decisionTrail: DecisionTrailItem[],
  targetIndex: number,
): QuestionFlowState {
  if (targetIndex < 0 || targetIndex >= history.length) {
    throw new RangeError('targetIndex must point to a question in history')
  }

  const nextAnswers = { ...answers }
  for (const question of history.slice(targetIndex)) delete nextAnswers[question]

  return {
    history: history.slice(0, targetIndex + 1),
    answers: nextAnswers,
    decisionTrail: decisionTrail.slice(0, targetIndex),
  }
}
