interface BackEventListener {
  onEvent: () => void
  onError?: (error: Error) => void
}

interface GraniteEventBridge {
  addEventListener(eventName: 'backEvent', listener: BackEventListener): () => void
}

interface GraniteEventModule {
  graniteEvent: GraniteEventBridge
}

function safelyRemoveListener(removeListener?: () => void) {
  try {
    removeListener?.()
  } catch (error) {
    void error
  }
}

export function subscribeToHostBackEvent(
  loadBridge: () => Promise<GraniteEventModule>,
  onBack: () => void,
) {
  let disposed = false
  let removeListener: (() => void) | undefined

  void loadBridge()
    .then(({ graniteEvent }) => {
      if (disposed) return

      const remove = graniteEvent.addEventListener('backEvent', {
        onEvent: onBack,
        onError: () => undefined,
      })

      if (disposed) safelyRemoveListener(remove)
      else removeListener = remove
    })
    .catch(() => undefined)

  return () => {
    disposed = true
    safelyRemoveListener(removeListener)
  }
}
