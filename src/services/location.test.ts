import { describe, expect, it, vi } from 'vitest'
import {
  configuredLocationMock,
  ensureLocationPermission,
  LocationPermissionDeniedError,
} from './location'

function controller(permission: string, dialogResult = 'denied') {
  return {
    getPermission: vi.fn(async () => permission),
    openPermissionDialog: vi.fn(async () => dialogResult),
  }
}

describe('AIT location permission recovery', () => {
  it('continues without a dialog when permission is already allowed', async () => {
    const permission = controller('allowed')

    await expect(ensureLocationPermission(permission)).resolves.toBeUndefined()
    expect(permission.openPermissionDialog).not.toHaveBeenCalled()
  })

  it.each(['notDetermined', 'denied', 'osPermissionDenied'])(
    'opens the permission dialog for %s and continues only after approval',
    async (status) => {
      const permission = controller(status, 'allowed')

      await expect(ensureLocationPermission(permission)).resolves.toBeUndefined()
      expect(permission.openPermissionDialog).toHaveBeenCalledOnce()
    },
  )

  it.each(['denied', 'osPermissionDenied'])(
    'keeps an explicit denied state when %s remains unapproved',
    async (status) => {
      const permission = controller(status, 'denied')

      await expect(ensureLocationPermission(permission)).rejects.toBeInstanceOf(LocationPermissionDeniedError)
      expect(permission.openPermissionDialog).toHaveBeenCalledOnce()
    },
  )
})

describe('configured location mock boundary', () => {
  const configuredMock = {
    VITE_ENABLE_LOCATION_MOCK: 'true',
    VITE_MOCK_LATITUDE: '37.5665',
    VITE_MOCK_LONGITUDE: '126.9780',
  }

  it('uses configured coordinates only in local development', () => {
    expect(configuredLocationMock({ DEV: true, ...configuredMock })).toEqual({
      latitude: 37.5665,
      longitude: 126.978,
      source: 'configured-mock',
    })
  })

  it('never uses configured mock coordinates in production', () => {
    expect(configuredLocationMock({ DEV: false, ...configuredMock })).toBeNull()
  })
})
