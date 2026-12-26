import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { mkdir } from 'node:fs/promises'

if (process.env.SOMI_DATABASE_TESTS !== 'true') throw new Error('Kun for isolert testdatabase.')
const base = process.env.SOMI_E2E_BASE_URL || 'http://localhost:3002'
const output = process.env.SOMI_E2E_OUTPUT || 'test-results/somi'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
  args: process.env.SOMI_CHROMIUM_ARGS
    ? JSON.parse(process.env.SOMI_CHROMIUM_ARGS)
    : ['--no-sandbox'],
})
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  const login = await context.request.post(`${base}/api/users/login`, {
    data: { email: 'somi-browser-owner@example.test', password: 'SomiBrowserTestOnly-2026' },
  })
  assert.equal(login.status(), 200, await login.text())
  await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'SOMI-panelet', exact: true }).waitFor()
  assert.equal(await page.locator('.app-header').count(), 1, 'One panel shell')
  assert.equal(await page.locator('.somi-module-grid .somi-card').count(), 8)
  assert.equal(await page.locator('.somi-module-grid a[href="/api/somi/tripletex"]').count(), 1)
  const accountingPage = await context.newPage()
  const tripletex = await accountingPage.goto(`${base}/api/somi/tripletex`)
  assert.equal(tripletex.status(), 200)
  assert.match(await tripletex.text(), /<h1>Tripletex<\/h1>/)
  assert.match(tripletex.headers()['cache-control'], /no-store/)
  await accountingPage.close()
  await page.locator('.nav-toggler:visible').first().click()
  await page.getByRole('navigation', { name: 'Moduler' }).waitFor()
  await page.waitForFunction(
    () => document.querySelector('.somi-nav').getBoundingClientRect().left >= -1,
  )
  await page.screenshot({ path: `${output}/desktop.png`, fullPage: true, animations: 'disabled' })
  await page.locator('.nav-toggler:visible').first().click()
  await page.locator('#somi-query').fill('bestiller')
  await page.getByRole('button', { name: 'Finn', exact: true }).click()
  await page.getByRole('heading', { name: 'Hvordan bestiller jeg time?' }).first().waitFor()
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 900 })
    await page.screenshot({ path: `${output}/mobile-${width}.png`, fullPage: true })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      `No overflow at ${width}`,
    )
  }
  await page.goto(`${base}/admin/collections/somi-tasks/create`)
  await page.getByRole('textbox', { name: 'Oppgave', exact: false }).fill('Test fra nettleser')
  await page.getByRole('button', { name: 'Lagre', exact: true }).click()
  await page.waitForURL(/somi-tasks\/[a-f\d]{24}$/)
  const anonymous = await browser.newContext()
  const unauthenticated = await anonymous.request.post(`${base}/api/somi/mcp`, {
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    headers: { 'X-Somi-Panel': '1' },
  })
  assert.equal(unauthenticated.status(), 401)
  assert.match(unauthenticated.headers()['www-authenticate'], /resource_metadata/)
  console.log('PASS desktop, mobile, CMS save, internal SOMI search and MCP discovery')

  const editorContext = await browser.newContext({ viewport: { width: 390, height: 900 } })
  const editorLogin = await editorContext.request.post(`${base}/api/users/login`, {
    data: { email: 'somi-browser-editor@example.test', password: 'SomiBrowserTestOnly-2026' },
  })
  assert.equal(editorLogin.status(), 200, await editorLogin.text())
  const editorPage = await editorContext.newPage()
  assert.equal((await editorPage.goto(`${base}/api/somi/tripletex`)).status(), 403)
  await editorPage.goto(`${base}/admin/somi-help`, { waitUntil: 'networkidle' })
  await editorPage
    .getByRole('heading', { name: 'Innhold, bilder og varsler', exact: true })
    .waitFor()
  assert.equal(
    await editorPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
  )
  await editorPage.goto(`${base}/admin/collections/posts/create`, { waitUntil: 'networkidle' })
  assert.equal(
    await editorPage.locator('input[name="meta.title"]').count(),
    0,
    'Editor has no SEO metadata input',
  )
  await editorPage.getByRole('textbox', { name: 'Tittel', exact: false }).first().waitFor()
  await editorPage.goto(`${base}/admin/globals/price-list`, { waitUntil: 'networkidle' })
  await editorPage
    .getByRole('heading', { name: 'Priser, tjenester og kategorier', exact: true })
    .waitFor()
  const prices = await anonymous.request.get(`${base}/api/prices`)
  assert.equal(prices.status(), 200)
  assert.ok(Array.isArray((await prices.json()).categories))
  await editorContext.close()
  console.log('PASS editor guide, hidden SEO fields, price editor and public price API')

  const verifier = crypto.randomBytes(48).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  const query = new URLSearchParams({
    client_id: 'https://chatgpt.com/oauth/client.json',
    redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
    response_type: 'code',
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: 'browser-verified-state',
    resource: `${base}/api/somi/mcp`,
    scope: 'somi:panel',
  })
  const guest = await anonymous.newPage()
  await guest.goto(`${base}/api/somi/authorize?${query}`)
  await guest.waitForURL((url) => url.pathname === '/admin/login')
  await guest.locator('a[href="/api/vipps/start"]').first().waitFor()
  assert.equal(await guest.getByRole('button', { name: 'Godkjenn tilkobling' }).count(), 0)
  const pendingCookies = await anonymous.cookies(`${base}/api/vipps/callback`)
  assert.ok(pendingCookies.some((cookie) => cookie.name === 'somi-oauth-pending'))
  await guest.close()

  await page.goto(`${base}/api/somi/authorize?${query}`)
  await page.getByRole('heading', { name: 'SOMI i ChatGPT' }).waitFor()
  let callback = ''
  // Intercept the callback; the test never visits a real external account.
  await page.route('https://chatgpt.com/connector_platform_oauth_redirect**', async (route) => {
    callback = route.request().url()
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Test callback</p>' })
  })
  await page.getByRole('button', { name: 'Godkjenn tilkobling', exact: true }).click()
  await page.waitForURL('https://chatgpt.com/connector_platform_oauth_redirect**')
  const code = new URL(callback).searchParams.get('code')
  assert.ok(code)
  const tokenResponse = await context.request.post(`${base}/api/somi/token`, {
    form: { grant_type: 'authorization_code', code, code_verifier: verifier },
  })
  assert.equal(tokenResponse.status(), 200, await tokenResponse.text())
  const tokens = await tokenResponse.json()
  const call = await context.request.post(`${base}/api/somi/mcp`, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    data: {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'panel_overview', arguments: {} },
    },
  })
  assert.equal(call.status(), 200, await call.text())
  assert.match(JSON.stringify(await call.json()), /SOMI-panelet/)
  const refresh = await context.request.post(`${base}/api/somi/token`, {
    data: { grant_type: 'refresh_token', refresh_token: tokens.refresh_token },
  })
  assert.equal(refresh.status(), 200, await refresh.text())
  const rotated = await refresh.json()
  await context.request.post(`${base}/api/somi/revoke`, { form: { token: rotated.refresh_token } })
  const revoked = await context.request.post(`${base}/api/somi/mcp`, {
    headers: { Authorization: `Bearer ${rotated.access_token}` },
    data: { jsonrpc: '2.0', id: 8, method: 'tools/list' },
  })
  assert.equal(revoked.status(), 401)
  // Replay: reusing an authorization code must fail and revoke what it already issued.
  const replayVerifier = crypto.randomBytes(32).toString('base64url')
  const replayQuery = new URLSearchParams(query)
  replayQuery.set(
    'code_challenge',
    crypto.createHash('sha256').update(replayVerifier).digest('base64url'),
  )
  callback = ''
  await page.goto(`${base}/api/somi/authorize?${replayQuery}`)
  await page.getByRole('button', { name: 'Godkjenn tilkobling', exact: true }).click()
  await page.waitForURL('https://chatgpt.com/connector_platform_oauth_redirect**')
  const replayCode = new URL(callback).searchParams.get('code')
  assert.ok(replayCode)
  const first = await context.request.post(`${base}/api/somi/token`, {
    form: { grant_type: 'authorization_code', code: replayCode, code_verifier: replayVerifier },
  })
  assert.equal(first.status(), 200, await first.text())
  const firstTokens = await first.json()
  const live = await context.request.post(`${base}/api/somi/mcp`, {
    headers: { Authorization: `Bearer ${firstTokens.access_token}` },
    data: { jsonrpc: '2.0', id: 9, method: 'tools/list' },
  })
  assert.equal(live.status(), 200)
  const second = await context.request.post(`${base}/api/somi/token`, {
    form: { grant_type: 'authorization_code', code: replayCode, code_verifier: replayVerifier },
  })
  assert.equal(second.status(), 400)
  const afterReplay = await context.request.post(`${base}/api/somi/mcp`, {
    headers: { Authorization: `Bearer ${firstTokens.access_token}` },
    data: { jsonrpc: '2.0', id: 10, method: 'tools/list' },
  })
  assert.equal(afterReplay.status(), 401, 'Code replay revokes the tokens it issued')
  assert.deepEqual(errors, [])
  console.log('PASS consent, PKCE exchange, MCP call, refresh, revocation and code replay')
} finally {
  await browser.close()
}
