import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Food, MealRecommendation } from '../domain/types'
import type { UserLocation } from './location'
import { searchRestaurants } from './restaurants'

const location: UserLocation = {
  latitude: 37.5665,
  longitude: 126.978,
  source: 'configured-mock',
}

const mainFood: Food = {
  id: 'test-main',
  name: '테스트 메뉴',
  cuisine: 'KOREAN',
  category: 'SOUP',
  roles: ['MAIN'],
  sourceRoleLabel: '메인',
  taste: ['진한'],
  sourceTasteLabel: '진한',
  spiceLevels: ['NONE'],
  sourceSpiceLabel: '안 매움',
  protein: ['TOFU'],
  sourceProteinLabel: '두부',
  typicalPriceMin: 8_000,
  typicalPriceMax: 12_000,
  satiety: null,
  searchMode: 'GENERIC',
  searchKeywords: ['첫 검색어'],
}

function mealWithKeywords(searchKeywords: string[]): MealRecommendation {
  return {
    id: 'test-meal',
    main: { ...mainFood, searchKeywords },
    totalScore: 0,
    reasons: [],
  }
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function kakaoPlace(overrides: Record<string, string> = {}) {
  return {
    id: 'place-1',
    place_name: '테스트 식당',
    category_name: '음식점 > 한식',
    phone: '02-000-0000',
    address_name: '서울 중구 테스트동',
    road_address_name: '서울 중구 테스트로 1',
    x: '126.9812',
    y: '37.5684',
    place_url: 'https://place.map.kakao.com/1',
    distance: '345',
    ...overrides,
  }
}

function stubProxyEnvironment(proxyUrl = '/kakao/local/search') {
  vi.stubEnv('VITE_KAKAO_LOCAL_PROXY_URL', proxyUrl)
  vi.stubGlobal('window', { location: { origin: 'https://today-menu.test' } })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('restaurant search fallback', () => {
  it('returns three deterministic mock restaurants when no proxy is configured', async () => {
    vi.stubEnv('VITE_KAKAO_LOCAL_PROXY_URL', '')
    const fetchMock = vi.fn<typeof fetch>()
    vi.stubGlobal('fetch', fetchMock)

    const result = await searchRestaurants(mealWithKeywords(['테스트 메뉴 맛집']), location, 1_000)

    expect(result.mode).toBe('mock-fallback')
    expect(result.restaurants).toHaveLength(3)
    expect(result.restaurants.map((restaurant) => restaurant.distanceMeters)).toEqual([220, 530, 840])
    expect(result.restaurants.map((restaurant) => restaurant.placeName)).toEqual([
      '테스트 메뉴 가까운 한 끼',
      '테스트 메뉴 오늘의 식당',
      '테스트 메뉴 동네 맛집',
    ])
    expect(result.restaurants[0].longitude).toBeCloseTo(126.9765)
    expect(result.restaurants[0].latitude).toBeCloseTo(37.5653)
    expect(result.restaurants[1].longitude).toBeCloseTo(location.longitude)
    expect(result.restaurants[1].latitude).toBeCloseTo(location.latitude)
    expect(result.restaurants[2].longitude).toBeCloseTo(126.9795)
    expect(result.restaurants[2].latitude).toBeCloseTo(37.5677)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('Kakao Local proxy search', () => {
  it('sends every required Kakao query parameter and maps documents', async () => {
    stubProxyEnvironment('/api/kakao/local')
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({
      documents: [kakaoPlace()],
    }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await searchRestaurants(mealWithKeywords(['김치찌개 맛집']), location, 3_000)

    expect(fetchMock).toHaveBeenCalledOnce()
    const [request, init] = fetchMock.mock.calls[0]
    const url = new URL(String(request))
    expect(url.origin + url.pathname).toBe('https://today-menu.test/api/kakao/local')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      query: '김치찌개 맛집',
      x: '126.978',
      y: '37.5665',
      radius: '3000',
      sort: 'distance',
      size: '15',
      category_group_code: 'FD6',
    })
    expect(init).toEqual({ headers: { Accept: 'application/json' } })
    expect(result).toEqual({
      mode: 'kakao-proxy',
      restaurants: [{
        id: 'place-1',
        placeName: '테스트 식당',
        categoryName: '음식점 > 한식',
        phone: '02-000-0000',
        addressName: '서울 중구 테스트동',
        roadAddressName: '서울 중구 테스트로 1',
        longitude: 126.9812,
        latitude: 37.5684,
        placeUrl: 'https://place.map.kakao.com/1',
        distanceMeters: 345,
      }],
    })
  })

  it('tries search keywords in order and accepts the proxy places fallback shape', async () => {
    stubProxyEnvironment()
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ documents: [] }))
      .mockResolvedValueOnce(jsonResponse({ places: [kakaoPlace({
        id: 'place-2',
        place_name: '두 번째 검색 식당',
        x: '127.1',
        y: '37.6',
        distance: '',
      })] }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await searchRestaurants(
      mealWithKeywords(['첫 검색어', '두 번째 검색어', '시도하지 않을 검색어']),
      location,
      5_000,
    )

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls.map(([request]) => new URL(String(request)).searchParams.get('query'))).toEqual([
      '첫 검색어',
      '두 번째 검색어',
    ])
    expect(result.mode).toBe('kakao-proxy')
    expect(result.restaurants).toHaveLength(1)
    expect(result.restaurants[0]).toMatchObject({
      id: 'place-2',
      placeName: '두 번째 검색 식당',
      longitude: 127.1,
      latitude: 37.6,
      distanceMeters: 0,
    })
  })

  it('uses the menu name when no explicit search keyword exists', async () => {
    stubProxyEnvironment()
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ documents: [] }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await searchRestaurants(mealWithKeywords([]), location, 1_000)

    expect(fetchMock).toHaveBeenCalledOnce()
    const request = fetchMock.mock.calls[0][0]
    expect(new URL(String(request)).searchParams.get('query')).toBe(mainFood.name)
    expect(result).toEqual({ restaurants: [], mode: 'kakao-proxy' })
  })

  it('surfaces an HTTP error immediately without trying later keywords', async () => {
    stubProxyEnvironment()
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 502))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchRestaurants(
      mealWithKeywords(['첫 검색어', '두 번째 검색어']),
      location,
      1_000,
    )).rejects.toThrow('Kakao Local proxy failed: 502')
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
