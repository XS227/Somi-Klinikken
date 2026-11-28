import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { can } from './access'

/** Interne sider (SEO-plan, kampanje, branding) vises bare for innloggede medarbeidere. */
export async function requireStaff(path: string) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!can(user, 'panel')) redirect(`/admin/login?redirect=${encodeURIComponent(path)}`)
  return user
}
