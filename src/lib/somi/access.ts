import type { Access, FieldAccess } from 'payload'

export const roles = ['owner', 'editor', 'staff', 'viewer', 'pending'] as const
export type Role = (typeof roles)[number]
export type StaffIdentity = {
  id?: string | number
  role?: string | null
  active?: boolean | null
  customerAccess?: boolean | null
  name?: string | null
  email?: string | null
}
export type Capability = 'panel' | 'content' | 'marketing' | 'calendar' | 'customers' | 'settings'

export function can(user: StaffIdentity | null | undefined, capability: Capability): boolean {
  if (
    !user ||
    user.active === false ||
    !roles.includes(user.role as Role) ||
    user.role === 'pending'
  )
    return false
  if (user.role === 'owner') return true
  if (capability === 'settings') return false
  if (capability === 'customers') return user.customerAccess === true && user.role !== 'viewer'
  if (capability === 'content' || capability === 'marketing') return user.role === 'editor'
  if (capability === 'calendar') return user.role === 'editor' || user.role === 'staff'
  return true
}

export const allowed =
  (capability: Capability): Access =>
  ({ req }) =>
    can(req.user, capability)
export const ownerField: FieldAccess = ({ req }) => can(req.user, 'settings')
export const roleLabels: Record<Role, string> = {
  owner: 'Administrator',
  editor: 'Redaktør',
  staff: 'Medarbeider',
  viewer: 'Lesetilgang',
  pending: 'Venter på tilgang',
}
