import { describe, expect, it, vi } from 'vitest'
import { subscribeToHostBackEvent } from './hostBackEvent'

function flushBridgeLoad() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

describe('Apps in Toss host back event subscription', () => {
  it('forwards the host event and removes the listener during cleanup', async () => {
    const onBack = vi.fn()
    const removeListener = vi.fn()
    let emitBack: (() => void) | undefined
    const addEventListener = vi.fn((eventName, listener) => {
      expect(eventName).toBe('backEvent')
      emitBack = listener.onEvent
      return removeListener
    })

    const cleanup = subscribeToHostBackEvent(
      async () => ({ graniteEvent: { addEventListener } }),
      onBack,
    )
    await flushBridgeLoad()

    emitBack?.()
    expect(onBack).toHaveBeenCalledOnce()

    cleanup()
    expect(removeListener).toHaveBeenCalledOnce()
  })

  it('does not subscribe when the screen leaves before the bridge loads', async () => {
    let resolveBridge!: (module: {
      graniteEvent: { addEventListener: typeof addEventListener }
    }) => void
    const addEventListener = vi.fn(() => vi.fn())
    const bridge = new Promise<{
      graniteEvent: { addEventListener: typeof addEventListener }
    }>((resolve) => {
      resolveBridge = resolve
    })

    const cleanup = subscribeToHostBackEvent(() => bridge, vi.fn())
    cleanup()
    resolveBridge({ graniteEvent: { addEventListener } })
    await flushBridgeLoad()

    expect(addEventListener).not.toHaveBeenCalled()
  })

  it('keeps the app alive when the bridge load or listener cleanup fails', async () => {
    const failedLoadCleanup = subscribeToHostBackEvent(
      async () => Promise.reject(new Error('bridge unavailable')),
      vi.fn(),
    )
    await flushBridgeLoad()

    expect(failedLoadCleanup).not.toThrow()

    const failedRemoveCleanup = subscribeToHostBackEvent(
      async () => ({
        graniteEvent: {
          addEventListener: () => () => {
            throw new Error('cleanup unavailable')
          },
        },
      }),
      vi.fn(),
    )
    await flushBridgeLoad()

    expect(failedRemoveCleanup).not.toThrow()
  })
})
