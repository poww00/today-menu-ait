import { useEffect, useRef, useState } from 'react'
import type { UserLocation } from '../services/location'
import type { Restaurant } from '../services/restaurants'
import { loadKakaoMap } from '../services/kakaoMap'

interface Props {
  restaurants: Restaurant[]
  location: UserLocation
  selectedId?: string
}

export function KakaoMap({ restaurants, location, selectedId }: Props) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [fallback, setFallback] = useState(!import.meta.env.VITE_KAKAO_MAP_JS_KEY)

  useEffect(() => {
    const container = mapRef.current
    if (!container || !import.meta.env.VITE_KAKAO_MAP_JS_KEY) return
    let cancelled = false
    loadKakaoMap()
      .then(() => {
        if (cancelled) return
        const centerRestaurant = restaurants.find((restaurant) => restaurant.id === selectedId)
        const center = new window.kakao.maps.LatLng(
          centerRestaurant?.latitude ?? location.latitude,
          centerRestaurant?.longitude ?? location.longitude,
        )
        const map = new window.kakao.maps.Map(container, { center, level: 4 })
        for (const restaurant of restaurants) {
          new window.kakao.maps.Marker({
            map,
            position: new window.kakao.maps.LatLng(restaurant.latitude, restaurant.longitude),
            title: restaurant.placeName,
          })
        }
      })
      .catch(() => setFallback(true))
    return () => {
      cancelled = true
    }
  }, [location.latitude, location.longitude, restaurants, selectedId])

  return (
    <section className="map-section" aria-label="카카오 지도">
      <div ref={mapRef} className={`kakao-map ${fallback ? 'kakao-map-fallback' : ''}`}>
        {fallback ? (
          <div>
            <span>FALLBACK</span>
            <strong>카카오 지도 키 설정 전</strong>
            <p>음식점 목록은 확인할 수 있지만 실제 지도와 핀은 표시되지 않아요.</p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
