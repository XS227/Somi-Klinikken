import type { CollectionBeforeValidateHook, FieldAccess } from 'payload'
import { can } from './access'
import { PanelError } from './errors'

export const technicalField: FieldAccess = ({ req }) => can(req.user, 'settings')
export const technicalAccess = { create: technicalField, update: technicalField }
export const technicalAdmin = {
  description: 'Forvaltes av SETAEI. Be SOMI sende et ønske til utvikleren for godkjenning.',
  condition: (
    _data: unknown,
    _siblingData: unknown,
    { user }: { user?: { role?: string } | null },
  ) => user?.role === 'owner',
}

export const makeSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100)

// URL-er og SEO må også beskyttes ved direkte REST/GraphQL-kall, ikke bare i KI-instruksjonen.
export const protectTechnicalContent: CollectionBeforeValidateHook = ({
  data,
  originalDoc,
  operation,
  req,
}) => {
  if (!data || !req.user || can(req.user, 'settings')) return data
  const metaValues = (
    v: { title?: string | null; description?: string | null } | null | undefined,
  ) => [v?.title || '', v?.description || '']
  if (
    data.meta !== undefined &&
    JSON.stringify(metaValues(data.meta)) !== JSON.stringify(metaValues(originalDoc?.meta))
  )
    throw new Error('SEO-metadata krever godkjenning fra SETAEI. Send et ønske til utvikleren.')
  if (operation === 'update' && data.slug !== undefined && data.slug !== originalDoc?.slug)
    throw new Error('URL-endringer krever godkjenning fra SETAEI.')
  if (operation === 'create') data.slug = makeSlug(String(data.title || ''))
  return data
}

export function assertEditorialFields(user: Parameters<typeof can>[0], fields: string[]) {
  if (
    !can(user, 'settings') &&
    fields.some((f) => ['metaTitle', 'metaDescription', 'meta', 'slug'].includes(f))
  )
    throw new PanelError(
      'SEO og URL-er forvaltes av SETAEI. Bruk request_change for godkjenning.',
      403,
    )
}
