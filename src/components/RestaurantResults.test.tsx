import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { UserLocation } from '../services/location'
import type { RestaurantSearchResult } from '../services/restaurants'
import { RestaurantResults } from './RestaurantResults'

const location: UserLocation = {
  latitude: 37.5665,
  longitude: 126.978,
  source: 'configured-mock',
}

const result: RestaurantSearchResult = {
  mode: 'mock-fallback',
  restaurants: [
    {
      id: 'first',
      placeName: '첫 번째 식당',
      categoryName: '음식점',
      phone: '',
      addressName: '서울시 첫 번째 주소',
      roadAddressName: '',
      longitude: 126.978,
      latitude: 37.5665,
      placeUrl: '',
      distanceMeters: 220,
    },
    {
      id: 'second',
      placeName: '두 번째 식당',
      categoryName: '음식점',
      phone: '',
      addressName: '서울시 두 번째 주소',
      roadAddressName: '서울시 두 번째 도로명',
      longitude: 126.979,
      latitude: 37.567,
      placeUrl: '',
      distanceMeters: 1_250,
    },
  ],
}

function renderRestaurants(nextResult: RestaurantSearchResult, canExpand = true, loading = false) {
  return renderToStaticMarkup(
    <RestaurantResults
      result={nextResult}
      location={location}
      radius={1_000}
      canExpand={canExpand}
      loading={loading}
      onExpand={() => undefined}
      onRestart={() => undefined}
      onFinish={() => undefined}
    />,
  )
}

describe('restaurant result presentation', () => {
  it('marks mock data and exposes the initial selected restaurant', () => {
    const markup = renderRestaurants(result)

    expect(markup).toContain('MOCK')
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('aria-pressed="false"')
    expect(markup).toContain('220m')
    expect(markup).toContain('1.3km')
  })

  it('keeps the decorative restaurant frame out of the accessible name', () => {
    const markup = renderRestaurants(result)

    expect(markup).toContain('src="/ui/restaurant-card-frame.png" alt="" aria-hidden="true"')
    expect(markup).toContain('첫 번째 식당')
    expect(markup).toContain('서울시 첫 번째 주소')
  })

  it('shows all confirmed recovery actions for an empty final radius result', () => {
    const markup = renderRestaurants({ mode: 'mock-fallback', restaurants: [] }, false)

    expect(markup).toContain('검색 결과가 없어요')
    expect(markup).toContain('검색 범위 확대')
    expect(markup).toContain('disabled=""')
    expect(markup).toContain('다른 메뉴 찾기')
    expect(markup).toContain('종료')
  })
})
