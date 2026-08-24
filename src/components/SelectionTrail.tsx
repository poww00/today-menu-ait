import type { CSSProperties } from 'react'
import { selectionTraySlot } from '../domain/selectionTray'
import type { DecisionTrailItem } from '../domain/types'

type TrailItemStyle = CSSProperties & Record<'--trail-x' | '--trail-y', string>

function trailItemStyle(index: number): TrailItemStyle {
  const slot = selectionTraySlot(index)
  return {
    '--trail-x': `${slot.x}px`,
    '--trail-y': `${slot.y}px`,
  }
}

export function SelectionTrail({ items, label }: { items: DecisionTrailItem[]; label: string }) {
  if (items.length === 0) return null

  return (
    <ol className="selection-vine" aria-label={label}>
      {items.map((item, index) => (
        <li
          key={`${item.question}-${item.value}`}
          title={item.label}
          aria-label={item.label}
          style={trailItemStyle(index)}
        >
          {item.emoji}
        </li>
      ))}
    </ol>
  )
}
