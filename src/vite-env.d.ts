/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KAKAO_MAP_JS_KEY?: string
  readonly VITE_KAKAO_LOCAL_PROXY_URL?: string
  readonly VITE_ENABLE_LOCATION_MOCK?: string
  readonly VITE_MOCK_LATITUDE?: string
  readonly VITE_MOCK_LONGITUDE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface Window {
  kakao: {
    maps: {
      load(callback: () => void): void
      LatLng: new (latitude: number, longitude: number) => unknown
      Map: new (container: HTMLElement, options: { center: unknown; level: number }) => {
        setCenter(position: unknown): void
      }
      Marker: new (options: { map: unknown; position: unknown; title?: string }) => unknown
    }
  }
}
