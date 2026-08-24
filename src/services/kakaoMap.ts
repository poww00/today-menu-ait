let loader: Promise<void> | null = null

export function loadKakaoMap() {
  if (window.kakao?.maps) return Promise.resolve()
  if (loader) return loader

  const key = import.meta.env.VITE_KAKAO_MAP_JS_KEY
  if (!key) return Promise.reject(new Error('VITE_KAKAO_MAP_JS_KEY is not configured'))

  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`
    script.onload = () => window.kakao.maps.load(resolve)
    script.onerror = () => reject(new Error('Kakao Map SDK failed to load'))
    document.head.appendChild(script)
  })
  return loader
}
