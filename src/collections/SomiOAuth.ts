import type { CollectionConfig } from 'payload'

// Opaque credentials are hashed. Only the server-side OAuth service accesses this collection.
export const SomiOAuth: CollectionConfig = {
  slug: 'somi-oauth',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'tokenHash', type: 'text', required: true, unique: true },
    { name: 'kind', type: 'select', required: true, options: ['code', 'access', 'refresh'] },
    { name: 'userId', type: 'text', required: true, index: true },
    { name: 'clientId', type: 'text', required: true },
    { name: 'sessionId', type: 'text', required: true, index: true },
    { name: 'expiresAt', type: 'date', required: true, index: true },
    { name: 'challenge', type: 'text' },
    { name: 'redirectUri', type: 'text' },
    { name: 'consumed', type: 'checkbox', defaultValue: false },
    { name: 'revoked', type: 'checkbox', defaultValue: false },
  ],
}
