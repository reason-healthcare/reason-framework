/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { GET } from '../../src/app/api/fhir-package/route'

describe('fhir-package route', () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new Uint8Array([0x1f, 0x8b, 0x08]).buffer,
    })
  })

  it('trims whitespace around the package URL before fetching', async () => {
    const url = 'http://localhost:9099/pkg.tgz'
    const req = new NextRequest(
      `http://localhost/api/fhir-package?url=${encodeURIComponent(`  ${url} `)}`
    )

    const response = await GET(req)

    expect(response.status).toBe(200)
    expect(global.fetch).toHaveBeenCalledWith(url)
  })
})
