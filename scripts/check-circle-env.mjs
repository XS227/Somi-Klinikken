// Run with the same private environment as the service, before switching releases.
const required = ['VIPPS_CLIENT_ID', 'VIPPS_CLIENT_SECRET', 'VIPPS_SUBSCRIPTION_KEY',
  'VIPPS_MSN', 'VIPPS_REDIRECT_URI', 'VIPPS_ENV', 'SOMI_VIPPS_STAFF_PHONES']
const missing = required.filter(key => !process.env[key]?.trim())
if (missing.length) throw new Error('Missing configuration: ' + missing.join(', '))
const staff = process.env.SOMI_VIPPS_STAFF_PHONES.split(',').map(value => value.trim())
if (!staff.every(value => /^\+[1-9]\d{7,14}$/.test(value))) throw new Error('Invalid staff list')
if (process.env.VIPPS_ENV === 'prod' && process.env.VIPPS_REDIRECT_URI !== 'https://somiklinikken.no/api/vipps/callback')
  throw new Error('Check the registered SOMI production callback')
console.log('SOMI login settings present. Verify staff and customer access separately.')
