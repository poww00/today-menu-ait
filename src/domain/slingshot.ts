export const LAUNCH_PULL = 34
export const BREAK_PULL = 132
export const MAX_PULL = 172

export function slingshotActionForPull(distance: number) {
  if (distance >= BREAK_PULL) return 'break' as const
  if (distance >= LAUNCH_PULL) return 'launch' as const
  return 'return' as const
}
