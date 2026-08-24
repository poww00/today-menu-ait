export interface TraySlot {
  x: number
  y: number
}

const traySlots: TraySlot[] = [
  { x: -22, y: -18 },
  { x: 0, y: -18 },
  { x: 22, y: -18 },
  { x: -22, y: 3 },
  { x: 0, y: 3 },
  { x: 22, y: 3 },
  { x: -11, y: 24 },
  { x: 11, y: 24 },
]

export function selectionTraySlot(index: number): TraySlot {
  return traySlots[Math.min(index, traySlots.length - 1)]
}
