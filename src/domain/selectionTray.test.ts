import { describe, expect, it } from 'vitest'
import { selectionTraySlot } from './selectionTray'

describe('selection tray slots', () => {
  it('keeps every confirmed answer in a distinct slot through question eight', () => {
    const slots = Array.from({ length: 8 }, (_, index) => selectionTraySlot(index))
    expect(new Set(slots.map((slot) => `${slot.x}:${slot.y}`)).size).toBe(8)
  })

  it('clamps overflow to the final available slot', () => {
    expect(selectionTraySlot(8)).toEqual(selectionTraySlot(7))
    expect(selectionTraySlot(100)).toEqual(selectionTraySlot(7))
  })
})
