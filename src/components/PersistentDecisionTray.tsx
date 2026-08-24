import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type TransitionEvent as ReactTransitionEvent,
} from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { BREAK_PULL, MAX_PULL, slingshotActionForPull } from '../domain/slingshot'
import type { DecisionTrailItem } from '../domain/types'
import { SelectionTrail } from './SelectionTrail'

type TrayMode = 'question' | 'result'
type TrayStyle = CSSProperties & Record<'--tray-y' | '--pull-ratio', string>

interface Geometry {
  shellWidth: number
  shellHeight: number
  startLeftX: number
  startRightX: number
  startY: number
  trayX: number
  trayY: number
}

interface Props {
  mode: TrayMode
  items: DecisionTrailItem[]
  shellRef: RefObject<HTMLDivElement | null>
  questionAnchorRef: RefObject<HTMLDivElement | null>
  resultAnchorRef: RefObject<HTMLDivElement | null>
  cordAnchorRef: RefObject<HTMLDivElement | null>
  onSearch: () => void
  onReselect: () => void
}

gsap.registerPlugin(useGSAP)

export function PersistentDecisionTray({
  mode,
  items,
  shellRef,
  questionAnchorRef,
  resultAnchorRef,
  cordAnchorRef,
  onSearch,
  onReselect,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const positionRef = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState<Geometry>()
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [action, setAction] = useState<'idle' | 'launching' | 'breaking'>('idle')
  const positioned = useRef(false)
  const previousMode = useRef<TrayMode>(mode)
  const pointerStart = useRef(0)
  const dragValue = useRef(0)
  const isPointerDown = useRef(false)
  const dragFrame = useRef<number | null>(null)
  const actionCompleted = useRef(false)

  useGSAP(() => {
    const position = positionRef.current
    if (!position) return
    let measureFrame: number | null = null

    const measure = (animate: boolean) => {
      const shell = shellRef.current
      const anchor = mode === 'question' ? questionAnchorRef.current : resultAnchorRef.current
      if (!shell || !anchor) return false
      const shellRect = shell.getBoundingClientRect()
      const anchorRect = anchor.getBoundingClientRect()
      const cordRect = cordAnchorRef.current?.getBoundingClientRect()
      const x = anchorRect.left - shellRect.left
      const y = anchorRect.top - shellRect.top
      setGeometry({
        shellWidth: shellRect.width,
        shellHeight: shell.scrollHeight,
        startLeftX: cordRect ? cordRect.left - shellRect.left : x + 12,
        startRightX: cordRect ? cordRect.right - shellRect.left : x + 76,
        startY: cordRect ? cordRect.top - shellRect.top : y,
        trayX: x,
        trayY: y,
      })

      gsap.killTweensOf(position)
      if (!positioned.current || !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set(position, { x, y, autoAlpha: 1 })
      } else {
        gsap.set(position, { autoAlpha: 1 })
        gsap.to(position, {
          x,
          y,
          duration: mode === 'result' ? 0.62 : 0.28,
          ease: 'power3.inOut',
          overwrite: 'auto',
        })
      }
      positioned.current = true
      previousMode.current = mode
      return true
    }

    const measureWhenReady = (animate: boolean, attemptsLeft = 4) => {
      if (measure(animate) || attemptsLeft <= 0) return
      measureFrame = window.requestAnimationFrame(() => measureWhenReady(animate, attemptsLeft - 1))
    }

    measureWhenReady(positioned.current && previousMode.current !== mode)
    const handleResize = () => measure(false)
    window.addEventListener('resize', handleResize)
    return () => {
      if (measureFrame !== null) window.cancelAnimationFrame(measureFrame)
      window.removeEventListener('resize', handleResize)
      gsap.killTweensOf(position)
    }
  }, { scope: rootRef, dependencies: [mode, items.length] })

  useEffect(() => {
    const resetFrame = window.requestAnimationFrame(() => {
      isPointerDown.current = false
      dragValue.current = 0
      actionCompleted.current = false
      setDragY(0)
      setDragging(false)
      setAction('idle')
    })
    return () => window.cancelAnimationFrame(resetFrame)
  }, [mode])

  useEffect(() => () => {
    if (dragFrame.current !== null) window.cancelAnimationFrame(dragFrame.current)
  }, [])

  const updateDrag = (value: number) => {
    dragValue.current = value
    if (dragFrame.current !== null) return
    dragFrame.current = window.requestAnimationFrame(() => {
      dragFrame.current = null
      setDragY(dragValue.current)
    })
  }

  const triggerSearch = () => {
    if (mode !== 'result' || action !== 'idle') return
    actionCompleted.current = false
    setDragging(false)
    setAction('launching')
  }

  const triggerReselect = () => {
    if (mode !== 'result' || action !== 'idle') return
    actionCompleted.current = false
    setDragging(false)
    setAction('breaking')
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mode !== 'result' || action !== 'idle') return
    isPointerDown.current = true
    setDragging(true)
    pointerStart.current = event.clientY - dragY
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPointerDown.current || mode !== 'result' || action !== 'idle') return
    event.preventDefault()
    updateDrag(Math.max(0, Math.min(MAX_PULL, event.clientY - pointerStart.current)))
  }

  const handlePointerEnd = () => {
    if (!isPointerDown.current || mode !== 'result' || action !== 'idle') return
    isPointerDown.current = false
    setDragging(false)
    const nextAction = slingshotActionForPull(dragValue.current)
    if (nextAction === 'break') triggerReselect()
    else if (nextAction === 'launch') triggerSearch()
    else updateDrag(0)
  }

  const handlePointerCancel = () => {
    isPointerDown.current = false
    setDragging(false)
    updateDrag(0)
  }

  const handleActionComplete = (event: ReactTransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform' || actionCompleted.current) return
    if (action === 'launching') {
      actionCompleted.current = true
      onSearch()
    } else if (action === 'breaking') {
      actionCompleted.current = true
      onReselect()
    }
  }

  const style: TrayStyle = {
    '--tray-y': `${dragY}px`,
    '--pull-ratio': `${Math.min(1, dragY / BREAK_PULL)}`,
  }
  const cordEndY = (geometry?.trayY ?? 0) + dragY + 8

  return (
    <div
      ref={rootRef}
      className={`persistent-tray-layer persistent-tray-${mode} persistent-action-${action} ${dragging ? 'persistent-is-dragging' : ''} ${dragY >= BREAK_PULL ? 'persistent-near-break' : ''}`}
      style={style}
    >
      {mode === 'result' && geometry ? (
        <svg
          className="persistent-sling-cord"
          viewBox={`0 0 ${geometry.shellWidth} ${geometry.shellHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={`M${geometry.startLeftX} ${geometry.startY} C ${geometry.startLeftX} ${geometry.startY + 28}, ${geometry.trayX + 10} ${cordEndY - 28}, ${geometry.trayX + 10} ${cordEndY}`} />
          <path d={`M${geometry.startRightX} ${geometry.startY} C ${geometry.startRightX} ${geometry.startY + 28}, ${geometry.trayX + 78} ${cordEndY - 28}, ${geometry.trayX + 78} ${cordEndY}`} />
        </svg>
      ) : null}

      <div ref={positionRef} className="persistent-tray-position">
        <div
          className="persistent-tray-interactive"
          role={mode === 'result' ? 'button' : undefined}
          tabIndex={mode === 'result' ? 0 : -1}
          aria-label={mode === 'result' ? '아래로 당겼다 놓아 맛집 찾기. 끝까지 당기면 다른 추천 보기' : '선택한 접시 쟁반'}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerCancel}
          onTransitionEnd={handleActionComplete}
          onKeyDown={(event) => {
            if (mode === 'result' && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              triggerSearch()
            }
          }}
        >
          <SelectionTrail items={items} label="내가 선택한 접시" />
        </div>

        {mode === 'result' ? (
          <div className="persistent-sling-guides">
            <button type="button" onClick={triggerSearch}>당겼다 놓으면 맛집 찾기</button>
            <button type="button" onClick={triggerReselect}>끝까지 당기면 줄이 끊어져 다른 추천</button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
