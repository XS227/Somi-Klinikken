import { PanelError, readBody } from './server'

export async function tokenBody(req: Request) {
  let value: Record<string, unknown>
  if (req.headers.get('content-type')?.startsWith('application/json')) value = await readBody(req)
  else if (req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    const reader = req.body?.getReader()
    if (!reader) throw new PanelError('invalid_request')
    const parts: Uint8Array[] = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 16384) {
        await reader.cancel()
        throw new PanelError('invalid_request', 413)
      }
      parts.push(value)
    }
    value = Object.fromEntries(new URLSearchParams(Buffer.concat(parts).toString()))
  } else throw new PanelError('invalid_request', 415)
  if (Object.values(value).some((v) => typeof v !== 'string'))
    throw new PanelError('invalid_request')
  return value as Record<string, string>
}
