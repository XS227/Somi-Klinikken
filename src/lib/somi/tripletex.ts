const hosts = { test: 'https://api-test.tripletex.tech/v2', live: 'https://tripletex.no/v2' }
type Config = { env: keyof typeof hosts; token: string; company: string }
export function configuration(
  env: Record<string, string | undefined> = process.env,
): Config | null {
  const mode = env.SOMI_TRIPLETEX_ENV || 'test'
  const token = env.SOMI_TRIPLETEX_API_TOKEN?.trim()
  const company = env.SOMI_TRIPLETEX_COMPANY_ID?.trim()
  if (
    (mode !== 'live' && mode !== 'test') ||
    !token ||
    !company ||
    !/^[1-9]\d{0,14}$/.test(company)
  )
    return null
  return { env: mode, token, company }
}

function connection(config: Config, request: typeof fetch = fetch) {
  const base = hosts[config.env]
  let cached: Promise<string> | undefined
  let until = 0
  async function json(path: string, options: RequestInit) {
    const response = await request(base + path, {
      ...options,
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
      redirect: 'error',
    })
    if (!response.ok) {
      if (response.status === 401) cached = undefined
      throw Error('Tripletex avviste forespørselen')
    }
    if (path.endsWith('/:addSpecification')) return {}
    return response.json()
  }
  async function session() {
    const result = await json('/token/session/:createFromRefreshToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: config.token, ttlSeconds: 3600 }),
    })
    const token = result?.value?.token
    if (typeof token !== 'string' || !token) throw Error('Mangler økt')
    return 'Basic ' + Buffer.from('0:' + token).toString('base64')
  }
  return async () => {
    if (!cached || Date.now() >= until) {
      until = Date.now() + 3540000
      cached = session().catch((error) => {
        cached = undefined
        throw error
      })
    }
    const headers = { Authorization: await cached }
    const me = await json('/token/session/%3EwhoAmI?fields=companyId', { headers })
    if (String(me?.value?.companyId) !== config.company) throw Error('Feil selskap')
    return async (path: string, query: Record<string,string> = {}, body?: object) =>
      json(path + (Object.keys(query).length ? '?' + new URLSearchParams(query) : ''), body
        ? { method:path.endsWith('/:addSpecification')?'PUT':'POST', headers:{...headers,'Content-Type':'application/json'}, body:JSON.stringify(body) }
        : { headers })
  }
}

export function payrollConnection(config: Config, request: typeof fetch = fetch) {
  return connection(config, request)()
}

export function client(config: Config, request: typeof fetch = fetch) {
  const open = connection(config, request)
  return async (month?: string) => {
    const get = await open()
    if (!month) return null
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) throw Error('Ugyldig måned')
    const end = new Date(month + '-01T00:00:00Z')
    end.setUTCMonth(end.getUTCMonth() + 1)
    const query = new URLSearchParams({
      dateFrom: month + '-01',
      dateTo: end.toISOString().slice(0, 10),
      accountNumberFrom: '3000',
      accountNumberTo: '8799',
      fields: 'account(number),balanceChange',
      count: '1000',
    })
    const data = await get('/balanceSheet?' + query)
    if (
      !Array.isArray(data?.values) ||
      data.values.length >= 1000 ||
      (data.fullResultSize != null && data.fullResultSize !== data.values.length)
    )
      throw Error('Ufullstendig rapport')
    let revenue = 0,
      other = 0
    for (const row of data.values) {
      const number = Number(row?.account?.number)
      if (
        !Number.isInteger(number) ||
        number < 3000 ||
        number > 8799 ||
        !Number.isFinite(row.balanceChange)
      )
        throw Error('Ugyldig rad')
      const change = -Math.round(row.balanceChange * 100)
      if (number < 4000) revenue += change
      else other += change
    }
    return { revenue, result: revenue + other }
  }
}
let current: { config: Config; read: ReturnType<typeof client> } | undefined
export function readTripletex(config: Config, month?: string) {
  if (
    !current ||
    current.config.env !== config.env ||
    current.config.token !== config.token ||
    current.config.company !== config.company
  )
    current = { config, read: client(config) }
  return current.read(month)
}
