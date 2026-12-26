import { expect, it, vi } from 'vitest'
import { configuration, client } from '../../src/lib/somi/tripletex'
import { modulesFor } from '../../src/lib/somi/modules'
const config = configuration({
  SOMI_TRIPLETEX_API_TOKEN: 'example',
  SOMI_TRIPLETEX_COMPANY_ID: '42',
})!
it('restricts the module and rejects incomplete settings', () => {
  expect(configuration({})).toBeNull()
  expect(config.env).toBe('test')
  for (const role of ['owner', 'staff', 'editor', 'viewer', 'pending'])
    expect(modulesFor({ role, active: true }).some((m) => m.id === 'tripletex')).toBe(
      role === 'owner',
    )
})
it('checks company before reports and reuses the session', async () => {
  const http = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ value: { token: 'session' } }))
    .mockResolvedValueOnce(Response.json({ value: { companyId: 42 } }))
    .mockResolvedValueOnce(
      Response.json({
        values: [
          { account: { number: 3000 }, balanceChange: -12.5 },
          { account: { number: 5000 }, balanceChange: 4 },
        ],
      }),
    )
    .mockResolvedValueOnce(Response.json({ value: { companyId: 43 } }))
  const read = client(config, http)
  expect(await read('2026-12')).toEqual({ revenue: 1250, result: 850 })
  expect(http.mock.calls[0][0]).toBe(
    'https://api-test.tripletex.tech/v2/token/session/:createFromRefreshToken',
  )
  expect(http.mock.calls[1][1]?.headers).toEqual({
    Authorization: 'Basic ' + Buffer.from('0:session').toString('base64'),
  })
  expect(String(http.mock.calls[2][0])).toContain('dateTo=2027-01-01')
  await expect(read('2026-12')).rejects.toThrow('Feil selskap')
  expect(http).toHaveBeenCalledTimes(4)
})
it('does not expose errors from the provider', async () => {
  await expect(
    client(config, async () => new Response('example', { status: 401 }))(),
  ).rejects.toThrow('Tripletex avviste forespørselen')
})
