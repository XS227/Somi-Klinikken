// Grensesnitt mot timebestillingssystemet (Hano / bestille.no). Hano har ingen åpen API, så
// koblingen aktiveres først når SOMI har fått API-tilgang fra Hano (be om dokumentasjon og nøkler).
// Nøkler legges KUN i serverens miljø (.env), aldri i kode eller chat:
//   HANO_API_BASE, HANO_API_KEY
// Til da svarer getProvider() med null, og ingen tider eller bestillinger presenteres som ekte.

export type Slot = { id: string; date: string; time: string }
export type Appointment = { id: string; service: string; start: string; staff?: string; status: 'upcoming' | 'past' }

export interface BookingProvider {
  /** Ledige tider for en behandling i en måned (YYYY-MM). */
  availability(serviceId: string, month: string): Promise<Slot[]>
  /** Oppretter timen i Hano. Kunden identifiseres med verifisert telefonnummer fra Vipps, ellers som gjest. */
  createBooking(input: { serviceId: string; slotId: string; phone?: string; name?: string }): Promise<{ id: string }>
  /** Kundens avtaler, koblet via verifisert telefonnummer. */
  appointments(phone: string): Promise<Appointment[]>
}

export class ProviderNotImplemented extends Error {
  constructor() {
    super('Hano-koblingen er konfigurert, men ikke implementert mot Hanos API ennå.')
  }
}

export function getProvider(): BookingProvider | null {
  const base = process.env.HANO_API_BASE?.trim()
  const key = process.env.HANO_API_KEY?.trim()
  if (!base || !key) return null
  // Implementeres når Hano har levert API-dokumentasjon. Bevisst ikke gjettet.
  return {
    availability: async () => { throw new ProviderNotImplemented() },
    createBooking: async () => { throw new ProviderNotImplemented() },
    appointments: async () => { throw new ProviderNotImplemented() },
  }
}
