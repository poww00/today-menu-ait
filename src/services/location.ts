export interface UserLocation {
  latitude: number
  longitude: number
  accuracy?: number
  source: 'ait' | 'browser-fallback' | 'configured-mock'
}

export class LocationPermissionDeniedError extends Error {
  constructor() {
    super('Location permission denied')
    this.name = 'LocationPermissionDeniedError'
  }
}

interface LocationPermissionController {
  getPermission: () => Promise<string>
  openPermissionDialog: () => Promise<string>
}

interface LocationMockConfig {
  DEV: boolean
  VITE_ENABLE_LOCATION_MOCK?: string
  VITE_MOCK_LATITUDE?: string
  VITE_MOCK_LONGITUDE?: string
}

export async function ensureLocationPermission(controller: LocationPermissionController): Promise<void> {
  const permission = await controller.getPermission()
  if (permission === 'allowed') return

  if (permission === 'notDetermined' || permission === 'denied' || permission === 'osPermissionDenied') {
    const result = await controller.openPermissionDialog()
    if (result === 'allowed') return
  }

  throw new LocationPermissionDeniedError()
}

export function configuredLocationMock(config: LocationMockConfig): UserLocation | null {
  if (!config.DEV || config.VITE_ENABLE_LOCATION_MOCK !== 'true') return null
  const latitude = Number(config.VITE_MOCK_LATITUDE)
  const longitude = Number(config.VITE_MOCK_LONGITUDE)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  return { latitude, longitude, source: 'configured-mock' }
}

function browserLocation() {
  return new Promise<UserLocation>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Browser geolocation is unavailable'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          source: 'browser-fallback',
        }),
      (error) => {
        if (error.code === error.PERMISSION_DENIED) reject(new LocationPermissionDeniedError())
        else reject(error)
      },
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 },
    )
  })
}

export async function getUserLocation(): Promise<UserLocation> {
  const mock = configuredLocationMock(import.meta.env)
  if (mock) return mock

  const { Accuracy, Device, GetCurrentLocationPermissionError } = await import('@apps-in-toss/web-framework')
  try {
    await ensureLocationPermission(Device.getLocation)
    const location = await Device.getLocation({ accuracy: Accuracy.Balanced })
    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracy: location.coords.accuracy,
      source: 'ait',
    }
  } catch (error) {
    if (error instanceof GetCurrentLocationPermissionError || error instanceof LocationPermissionDeniedError) {
      throw new LocationPermissionDeniedError()
    }
    if (import.meta.env.DEV) return browserLocation()
    throw error
  }
}
