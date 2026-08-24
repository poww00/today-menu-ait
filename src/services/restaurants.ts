import type { MealRecommendation } from '../domain/types'
import type { UserLocation } from './location'

export const SEARCH_RADII = [1_000, 3_000, 5_000, 10_000, 20_000] as const

export interface Restaurant {
  id: string
  placeName: string
  categoryName: string
  phone: string
  addressName: string
  roadAddressName: string
  longitude: number
  latitude: number
  placeUrl: string
  distanceMeters: number
}

export interface RestaurantSearchResult {
  restaurants: Restaurant[]
  mode: 'kakao-proxy' | 'mock-fallback'
}

interface KakaoPlaceDocument {
  id: string
  place_name: string
  category_name: string
  phone: string
  address_name: string
  road_address_name: string
  x: string
  y: string
  place_url: string
  distance: string
}

function toRestaurant(place: KakaoPlaceDocument): Restaurant {
  return {
    id: place.id,
    placeName: place.place_name,
    categoryName: place.category_name,
    phone: place.phone,
    addressName: place.address_name,
    roadAddressName: place.road_address_name,
    longitude: Number(place.x),
    latitude: Number(place.y),
    placeUrl: place.place_url,
    distanceMeters: Number(place.distance || 0),
  }
}

function mockRestaurants(meal: MealRecommendation, location: UserLocation): Restaurant[] {
  const names = ['가까운 한 끼', '오늘의 식당', '동네 맛집']
  return names.map((suffix, index) => ({
    id: `mock-${index + 1}`,
    placeName: `${meal.main.name} ${suffix}`,
    categoryName: 'Mock · 실제 Kakao 검색 결과가 아닙니다',
    phone: '',
    addressName: 'Kakao Local 프록시 설정 전 샘플 주소',
    roadAddressName: '',
    longitude: location.longitude + (index - 1) * 0.0015,
    latitude: location.latitude + (index - 1) * 0.0012,
    placeUrl: '',
    distanceMeters: 220 + index * 310,
  }))
}

function buildProxyUrl(base: string, keyword: string, location: UserLocation, radius: number) {
  const url = new URL(base, window.location.origin)
  url.searchParams.set('query', keyword)
  url.searchParams.set('x', String(location.longitude))
  url.searchParams.set('y', String(location.latitude))
  url.searchParams.set('radius', String(radius))
  url.searchParams.set('sort', 'distance')
  url.searchParams.set('size', '15')
  url.searchParams.set('category_group_code', 'FD6')
  return url
}

export async function searchRestaurants(
  meal: MealRecommendation,
  location: UserLocation,
  radius: number,
): Promise<RestaurantSearchResult> {
  const proxyUrl = import.meta.env.VITE_KAKAO_LOCAL_PROXY_URL
  if (!proxyUrl) {
    return { restaurants: mockRestaurants(meal, location), mode: 'mock-fallback' }
  }

  const keywords = meal.main.searchKeywords.length > 0 ? meal.main.searchKeywords : [meal.main.name]
  for (const keyword of keywords) {
    const response = await fetch(buildProxyUrl(proxyUrl, keyword, location, radius), {
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`Kakao Local proxy failed: ${response.status}`)
    const payload = (await response.json()) as {
      documents?: KakaoPlaceDocument[]
      places?: KakaoPlaceDocument[]
    }
    const documents = payload.documents ?? payload.places ?? []
    if (documents.length > 0) {
      return { restaurants: documents.map(toRestaurant), mode: 'kakao-proxy' }
    }
  }
  return { restaurants: [], mode: 'kakao-proxy' }
}
