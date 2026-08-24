import { useState } from 'react'
import type { UserLocation } from '../services/location'
import type { RestaurantSearchResult } from '../services/restaurants'
import { KakaoMap } from './KakaoMap'

interface Props {
  result: RestaurantSearchResult
  location: UserLocation
  radius: number
  canExpand: boolean
  loading: boolean
  onExpand: () => void
  onRestart: () => void
  onFinish: () => void
}

function formatDistance(distance: number) {
  return distance >= 1_000 ? `${(distance / 1_000).toFixed(1)}km` : `${distance}m`
}

export function RestaurantResults({
  result,
  location,
  radius,
  canExpand,
  loading,
  onExpand,
  onRestart,
  onFinish,
}: Props) {
  const [selectedId, setSelectedId] = useState<string | undefined>(result.restaurants[0]?.id)
  const selected = result.restaurants.find((restaurant) => restaurant.id === selectedId) ?? result.restaurants[0]
  const empty = result.restaurants.length === 0
  return (
    <main className="restaurant-screen">
      <div className="restaurant-heading">
        <div>
          <span className="question-kicker">반경 {radius / 1_000}km</span>
          <h1>{empty ? '검색 결과가 없어요' : '가까운 음식점'}</h1>
        </div>
        <span className={`data-badge ${result.mode === 'mock-fallback' ? 'data-badge-mock' : ''}`}>
          {result.mode === 'mock-fallback' ? 'MOCK' : 'KAKAO'}
        </span>
      </div>

      {!empty ? (
        <section className="restaurant-list" aria-label="음식점 목록">
          {result.restaurants.map((restaurant) => (
            <button
              type="button"
              key={restaurant.id}
              className={`restaurant-item ${selected?.id === restaurant.id ? 'restaurant-selected' : ''}`}
              aria-pressed={selected?.id === restaurant.id}
              onClick={() => setSelectedId(restaurant.id)}
            >
              <img
                className="restaurant-item-frame"
                src="/ui/restaurant-card-frame.png"
                alt=""
                aria-hidden="true"
              />
              <span>
                <strong>{restaurant.placeName}</strong>
                <small>{restaurant.roadAddressName || restaurant.addressName}</small>
              </span>
              <b>{formatDistance(restaurant.distanceMeters)}</b>
            </button>
          ))}
        </section>
      ) : null}

      <KakaoMap restaurants={result.restaurants} location={location} selectedId={selected?.id} />

      {empty ? (
        <div className="empty-actions">
          <button type="button" className="solid-button" disabled={!canExpand || loading} onClick={onExpand}>
            {loading ? '검색 중…' : '검색 범위 확대'}
          </button>
          <button type="button" className="text-button" onClick={onRestart}>다른 메뉴 찾기</button>
          <button type="button" className="text-button quiet" onClick={onFinish}>종료</button>
        </div>
      ) : null}
    </main>
  )
}
