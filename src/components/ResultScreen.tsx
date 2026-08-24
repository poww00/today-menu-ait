import { useRef, useState, type RefObject } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { mealTitle } from '../domain/recommendation'
import type { MealRecommendation } from '../domain/types'

interface Props {
  recommendations: MealRecommendation[]
  deathMode: boolean
  showAlternatives: boolean
  trayAnchorRef: RefObject<HTMLDivElement | null>
  cordAnchorRef: RefObject<HTMLDivElement | null>
  onChoose: (meal: MealRecommendation) => void
  onRestart: () => void
}

gsap.registerPlugin(useGSAP)

function MealCard({ meal, compact = false, onClick }: { meal: MealRecommendation; compact?: boolean; onClick?: () => void }) {
  const [imageUnavailable, setImageUnavailable] = useState(false)
  const imageSrc = `/food-images/${meal.main.id}.webp`
  const content = (
    <>
      {!imageUnavailable ? (
        <div className={`meal-photo ${compact ? 'meal-photo-compact' : ''}`}>
          <img
            src={imageSrc}
            alt={`${meal.main.name} 음식 사진`}
            onError={() => setImageUnavailable(true)}
          />
        </div>
      ) : null}
      <div className="meal-card-content">
        <h2>{mealTitle(meal)}</h2>
        {!compact ? <p>{meal.reasons.slice(0, 2).join(' · ')}</p> : null}
      </div>
    </>
  )
  return onClick ? (
    <button type="button" className="meal-card meal-card-compact" onClick={onClick}>
      {content}
    </button>
  ) : (
    <article className="meal-card meal-card-primary">
      <img className="meal-card-frame" src="/ui/meal-card-frame.png" alt="" aria-hidden="true" />
      {content}
    </article>
  )
}

export function ResultScreen({
  recommendations,
  deathMode,
  showAlternatives,
  trayAnchorRef,
  cordAnchorRef,
  onChoose,
  onRestart,
}: Props) {
  const screenRef = useRef<HTMLElement>(null)
  const [first, ...alternatives] = recommendations

  useGSAP(() => {
    const screen = screenRef.current
    if (!screen) return
    const heading = screen.querySelector<HTMLElement>('.result-heading')
    const card = screen.querySelector<HTMLElement>('.meal-card-primary')
    const timeline = gsap.timeline({ defaults: { overwrite: 'auto' } })
    if (heading) {
      timeline.fromTo(
        heading,
        { opacity: 0, y: -52 },
        { opacity: 1, y: 0, duration: 0.48, ease: 'power3.out' },
        0.08,
      )
    }
    if (card) {
      timeline.fromTo(
        card,
        { opacity: 0, y: -76 },
        { opacity: 1, y: 0, duration: 0.58, ease: 'power3.out' },
        0.18,
      )
    }
    return () => timeline.kill()
  }, { scope: screenRef })

  if (!first) {
    return (
      <main className="result-screen empty-result">
        <h1>조건에 맞는 메뉴를 찾지 못했어요</h1>
        <button type="button" className="solid-button" onClick={onRestart}>처음부터</button>
      </main>
    )
  }

  return (
    <main ref={screenRef} className="result-screen">
      <div className="result-heading">
        <h1>{deathMode ? '☠️ 진짜 이걸 원해?' : '오늘은 이걸로 가자'}</h1>
      </div>
      <div className="result-card-stage">
        <MealCard key={first.id} meal={first} />
        {!showAlternatives ? <div ref={cordAnchorRef} className="result-cord-anchor" aria-hidden="true" /> : null}
      </div>
      {!showAlternatives ? (
        <section className="decision-sling-zone" aria-label="선택 쟁반 새총 동작">
          <div ref={trayAnchorRef} className="result-tray-anchor" aria-hidden="true" />
        </section>
      ) : (
        <section className="alternatives" aria-label="다른 추천 4개">
          {alternatives.slice(0, 4).map((meal) => (
            <MealCard key={meal.id} meal={meal} compact onClick={() => onChoose(meal)} />
          ))}
          <button type="button" className="text-button alternatives-restart" onClick={onRestart}>처음부터 다시 고르기</button>
        </section>
      )}
    </main>
  )
}
