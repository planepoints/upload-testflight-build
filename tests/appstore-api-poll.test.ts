import {describe, expect, it, vi} from 'vitest'
import {fetchJson} from '../src/utils/http'
import {lookupBuildState} from '../src/utils/buildLookup'

vi.mock('../src/utils/http', () => ({
  fetchJson: vi.fn()
}))

const fetchJsonMock = vi.mocked(fetchJson)

describe('lookupBuildState', () => {
  it('returns processing state when present', async () => {
    fetchJsonMock.mockResolvedValue({
      data: [{attributes: {processingState: 'PROCESSING'}}]
    })

    const state = await lookupBuildState({
      appId: '123',
      buildNumber: '1',
      platform: 'IOS',
      tokenProvider: () => 'token'
    })

    expect(state).toBe('PROCESSING')
    expect(fetchJsonMock).toHaveBeenCalled()
  })

  it('returns undefined when no data', async () => {
    fetchJsonMock.mockResolvedValue({data: []})

    const state = await lookupBuildState({
      appId: '123',
      buildNumber: '1',
      platform: 'IOS',
      tokenProvider: () => 'token'
    })

    expect(state).toBeUndefined()
  })

  it('refreshes token between calls', async () => {
    fetchJsonMock.mockClear()
    fetchJsonMock.mockResolvedValue({
      data: [{attributes: {processingState: 'VALID'}}]
    })

    let callCount = 0
    const tokenProvider = () => `token-${++callCount}`

    await lookupBuildState({
      appId: '123',
      buildNumber: '1',
      platform: 'IOS',
      tokenProvider
    })
    await lookupBuildState({
      appId: '123',
      buildNumber: '1',
      platform: 'IOS',
      tokenProvider
    })

    expect(fetchJsonMock).toHaveBeenCalledTimes(2)
    expect(fetchJsonMock.mock.calls[0]?.[1]).toBe('token-1')
    expect(fetchJsonMock.mock.calls[1]?.[1]).toBe('token-2')
  })
})
