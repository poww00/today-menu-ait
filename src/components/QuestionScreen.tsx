import { useRef, type CSSProperties, type RefObject } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { questionCopy } from '../domain/questions'
import { selectionTraySlot } from '../domain/selectionTray'
import type { ChoiceOption, DecisionTrailItem, QuestionId } from '../domain/types'

interface Props {
  question: QuestionId
  options: ChoiceOption[]
  selectedValue?: string
  decisionTrail: DecisionTrailItem[]
  disabled: boolean
  onSelect: (value: string) => void
  onTransitionComplete: () => void
  trayAnchorRef: RefObject<HTMLDivElement | null>
}

interface ChoicePosition {
  x: number
  y: number
}

type ChoiceMotionStyle = CSSProperties & Record<'--choice-x' | '--choice-y' | '--serve-rotation', string>

gsap.registerPlugin(useGSAP)

const choiceLayouts: Record<number, ChoicePosition[]> = {
  1: [{ x: 50, y: 16 }],
  2: [{ x: 17, y: 50 }, { x: 83, y: 50 }],
  3: [{ x: 50, y: 15 }, { x: 78, y: 74 }, { x: 22, y: 74 }],
  4: [{ x: 50, y: 15 }, { x: 82, y: 50 }, { x: 50, y: 85 }, { x: 18, y: 50 }],
  5: [{ x: 50, y: 11 }, { x: 82, y: 35 }, { x: 72, y: 81 }, { x: 28, y: 81 }, { x: 18, y: 35 }],
  6: [{ x: 24, y: 16 }, { x: 76, y: 16 }, { x: 18, y: 50 }, { x: 82, y: 50 }, { x: 24, y: 84 }, { x: 76, y: 84 }],
  7: [{ x: 24, y: 11 }, { x: 76, y: 11 }, { x: 18, y: 38 }, { x: 82, y: 38 }, { x: 24, y: 65 }, { x: 76, y: 65 }, { x: 50, y: 88 }],
}

function choiceMotionStyle(count: number, index: number): ChoiceMotionStyle {
  const position = (choiceLayouts[count] ?? choiceLayouts[7])[index] ?? { x: 50, y: 50 }
  const rotation = (index % 2 === 0 ? -1 : 1) * (9 + (index % 3) * 3)
  return {
    '--choice-x': `${position.x}%`,
    '--choice-y': `${position.y}%`,
    '--serve-rotation': `${rotation}deg`,
  }
}

export function QuestionScreen({ question, options, selectedValue, decisionTrail, disabled, onSelect, onTransitionComplete, trayAnchorRef }: Props) {
  const screenRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const screen = screenRef.current
    const stage = stageRef.current
    if (!screen || !stage) return
    const title = screen.querySelector<HTMLElement>('.question-copy h1')
    const buttons = gsap.utils.toArray<HTMLButtonElement>('.choice-button', stage)
    const stageRect = stage.getBoundingClientRect()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion) {
      if (title) gsap.set(title, { opacity: 1, y: 0 })
      gsap.set(buttons, { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, pointerEvents: 'auto' })
      return
    }

    gsap.killTweensOf([title, ...buttons].filter(Boolean))
    const intro = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onComplete: () => gsap.set(buttons, { pointerEvents: 'auto' }),
    })
    if (title) {
      intro.fromTo(
        title,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out' },
        0.02,
      )
    }

    buttons.forEach((button, index) => {
      const rect = button.getBoundingClientRect()
      const startX = stageRect.left + stageRect.width / 2 - (rect.left + rect.width / 2)
      const startY = stageRect.top + stageRect.height / 2 - (rect.top + rect.height / 2)
      const length = Math.max(1, Math.hypot(startX, startY))
      const direction = index % 2 === 0 ? 1 : -1
      const curveX = startX * 0.44 + (-startY / length) * 20 * direction
      const curveY = startY * 0.44 + (startX / length) * 20 * direction
      const rotation = Number.parseFloat(getComputedStyle(button).getPropertyValue('--serve-rotation')) || 0
      const startAt = 0.05 + index * 0.028
      gsap.set(button, {
        x: startX,
        y: startY,
        scale: 0.2,
        rotation,
        opacity: 0,
        pointerEvents: 'none',
      })
      intro
        .to(button, {
          x: curveX,
          y: curveY,
          scale: 1.025,
          rotation: rotation * -0.18,
          opacity: 1,
          duration: 0.32,
          ease: 'power3.out',
        }, startAt)
        .to(
          button,
          { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.2, ease: 'back.out(1.18)' },
          startAt + 0.3,
        )
    })

    return () => intro.kill()
  }, { scope: screenRef, dependencies: [question] })

  useGSAP(() => {
    const screen = screenRef.current
    const stage = stageRef.current
    const core = trayAnchorRef.current
    if (!screen || !stage || !core || !disabled || !selectedValue) return
    const title = screen.querySelector<HTMLElement>('.question-copy h1')
    const buttons = gsap.utils.toArray<HTMLButtonElement>('.choice-button', stage)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion) {
      const completion = gsap.delayedCall(0, onTransitionComplete)
      return () => completion.kill()
    }

    gsap.killTweensOf([title, ...buttons].filter(Boolean))
    const outro = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onComplete: onTransitionComplete,
    })

    if (title) {
      outro.to(title, { opacity: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0.06)
    }

    buttons.forEach((button, index) => {
      const rect = button.getBoundingClientRect()
      if (button.dataset.choiceValue === selectedValue) {
        const coreRect = core.getBoundingClientRect()
        const slot = selectionTraySlot(decisionTrail.length)
        const collectX = coreRect.left + coreRect.width / 2 + slot.x - (rect.left + rect.width / 2)
        const collectY = coreRect.top + coreRect.height / 2 + slot.y - (rect.top + rect.height / 2)
        const targetScale = 20 / rect.width
        const approachScale = Math.max(targetScale * 2.4, 0.38)
        outro
          .to(button, {
            x: collectX * 0.82,
            y: collectY * 0.82,
            scale: approachScale,
            rotation: 300,
            opacity: 1,
            duration: 0.38,
            ease: 'power2.in',
          }, 0)
          .to(button, {
            x: collectX,
            y: collectY,
            scale: targetScale,
            rotation: 360,
            duration: 0.18,
            ease: 'power3.out',
          }, 0.38)
        const label = button.querySelector<HTMLElement>('.choice-label')
        const check = button.querySelector<HTMLElement>('.choice-check')
        if (label) outro.to(label, { opacity: 0, duration: 0.18, ease: 'power1.out' }, 0.16)
        if (check) outro.to(check, { opacity: 0, duration: 0.14, ease: 'power1.out' }, 0.1)
      } else {
        outro.to(button, {
          x: -(rect.right + 72),
          y: 12 + index * 3,
          scale: 0.82,
          rotation: -14 - index * 2,
          opacity: 0,
          duration: 0.34,
          ease: 'power3.in',
        }, index * 0.016)
      }
    })

    return () => outro.kill()
  }, { scope: screenRef, dependencies: [disabled, selectedValue, decisionTrail.length, onTransitionComplete] })

  return (
    <main ref={screenRef} className={`question-screen ${disabled ? 'screen-selecting' : ''}`}>
      <div className="question-copy">
        <h1 key={question}>{questionCopy[question]}</h1>
      </div>
      <div ref={stageRef} className={`choice-grid choice-count-${options.length}`}>
        <div ref={trayAnchorRef} className="question-tray-anchor" aria-hidden="true" />
        {options.map((option, index) => (
          <button
            type="button"
            className={`choice-button ${option.accent === 'death' ? 'choice-death' : ''} ${selectedValue === option.value ? 'choice-selected' : ''}`}
            key={`${question}-${option.value}`}
            disabled={disabled}
            onClick={() => onSelect(option.value)}
            data-choice-value={option.value}
            style={choiceMotionStyle(options.length, index)}
          >
            <span className="choice-emoji" aria-hidden="true">{option.emoji}</span>
            <span className="choice-label">{option.label}</span>
            <span className="choice-check" aria-hidden="true">✓</span>
          </button>
        ))}
      </div>
    </main>
  )
}
