import type { QuestionId } from '../domain/types'
import { QUESTION_ORDER } from '../domain/questions'

interface Props {
  question?: QuestionId
  canGoBack: boolean
  onBack: () => void
}

export function AppHeader({ question, canGoBack, onBack }: Props) {
  const questionNumber = question ? QUESTION_ORDER.indexOf(question) + 1 : 8
  return (
    <header className="app-header">
      <button
        type="button"
        className={`back-button ${canGoBack ? '' : 'back-button-hidden'}`}
        onClick={onBack}
        aria-label="이전 질문으로"
        disabled={!canGoBack}
      >
        ‹
      </button>
      <div className="brand-block">
        <span className="brand-title">오늘 뭐 먹지</span>
        {question ? (
          <div className="progress-track" aria-label={`질문 ${questionNumber}/8`}>
            <span style={{ width: `${(questionNumber / 8) * 100}%` }} />
          </div>
        ) : null}
      </div>
      <span className="header-mark" aria-hidden="true">●</span>
    </header>
  )
}
