import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface ScriptStub {
  async: boolean
  src: string
  onload: ((event: Event) => void) | null
  onerror: ((event: Event) => void) | null
}

function scriptDocument() {
  const script: ScriptStub = {
    async: false,
    src: '',
    onload: null,
    onerror: null,
  }
  const appendChild = vi.fn()
  const createElement = vi.fn((tagName: string) => {
    expect(tagName).toBe('script')
    return script
  })

  vi.stubGlobal('document', {
    createElement,
    head: { appendChild },
  })

  return { appendChild, createElement, script }
}

async function importService() {
  return import('./kakaoMap')
}

describe('Kakao Map SDK loader', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('resolves immediately when Kakao Maps is already available', async () => {
    vi.stubGlobal('window', { kakao: { maps: {} } })
    const { loadKakaoMap } = await importService()

    await expect(loadKakaoMap()).resolves.toBeUndefined()
  })

  it('rejects without creating a script when the JavaScript key is missing', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_JS_KEY', '')
    vi.stubGlobal('window', { kakao: undefined })
    const createElement = vi.fn()
    vi.stubGlobal('document', { createElement })
    const { loadKakaoMap } = await importService()

    await expect(loadKakaoMap()).rejects.toThrow('VITE_KAKAO_MAP_JS_KEY is not configured')
    expect(createElement).not.toHaveBeenCalled()
  })

  it('creates the async SDK script and resolves only after Kakao maps.load completes', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_JS_KEY', 'test key')
    vi.stubGlobal('window', { kakao: undefined })
    const { appendChild, createElement, script } = scriptDocument()
    const { loadKakaoMap } = await importService()

    const loading = loadKakaoMap()

    expect(createElement).toHaveBeenCalledOnce()
    expect(script.async).toBe(true)
    expect(script.src).toBe('https://dapi.kakao.com/v2/maps/sdk.js?appkey=test%20key&autoload=false')
    expect(new URL(script.src).searchParams.get('autoload')).toBe('false')
    expect(appendChild).toHaveBeenCalledWith(script)

    const mapsLoad = vi.fn((complete: () => void) => complete())
    vi.stubGlobal('window', { kakao: { maps: { load: mapsLoad } } })
    script.onload?.({} as Event)

    await expect(loading).resolves.toBeUndefined()
    expect(mapsLoad).toHaveBeenCalledOnce()
    expect(mapsLoad).toHaveBeenCalledWith(expect.any(Function))
  })

  it('rejects when the SDK script fails to load', async () => {
    vi.stubEnv('VITE_KAKAO_MAP_JS_KEY', 'test-key')
    vi.stubGlobal('window', { kakao: undefined })
    const { script } = scriptDocument()
    const { loadKakaoMap } = await importService()

    const loading = loadKakaoMap()
    const rejection = expect(loading).rejects.toThrow('Kakao Map SDK failed to load')
    script.onerror?.({} as Event)

    await rejection
  })
})
