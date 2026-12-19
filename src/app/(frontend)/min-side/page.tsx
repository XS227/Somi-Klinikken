import { redirect } from 'next/navigation'
import { preferences, savePreferences, logoutCustomer } from '@/lib/circle'
import styles from '../circle/circle.module.css'

export const metadata = { title: 'Min side | SOMI Klinikken', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

async function save(form: FormData) {
  'use server'
  const result = await savePreferences(form)
  redirect('/min-side?status=' + result)
}

async function logout() {
  'use server'
  await logoutCustomer()
  redirect('/min-side')
}

export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ feil?: string; status?: string }>
}) {
  const profile = await preferences()
  const { feil, status } = await searchParams
  return (
    <main className={styles.page}>
      <span className={styles.label}>SOMI Klinikken · Sandnes</span>
      <h1>Min side</h1>
      {!profile ? (
        <>
          {(feil || status === 'expired') && (
            <p role="alert">Innloggingen ble avbrutt eller utløp. Prøv igjen.</p>
          )}
          <p>Logg inn for å se og endre medlemskapet ditt. Du kan bestille time som gjest.</p>
          <a className="btn btn--booking" href="/api/vipps/start?for=customer">
            Logg inn med Vipps
          </a>
          <p>
            <a href="/circle">Hva er SOMI Circle?</a>
          </p>
        </>
      ) : (
        <>
          <form action={logout}>
            <button className={styles.logout}>Logg ut</button>
          </form>
          <h2>SOMI Circle</h2>
          <p>
            {profile.member ? 'Du er medlem.' : 'Du er ikke medlem.'}{' '}
            <a href="/circle">Les om medlemskapet</a>
          </p>
          {status === 'saved' && <p role="status">Valgene dine er lagret.</p>}
          {status === 'expired' && (
            <p role="alert">Økten er endret. Kontroller valgene og lagre på nytt.</p>
          )}
          {status === 'invalid' && (
            <p role="alert">Valgene ble ikke lagret. Kontroller e-postadressen og mobilnummeret.</p>
          )}
          <form action={save} className={styles.card}>
            <input type="hidden" name="formKey" value={profile.formKey} />
            <label>
              <input name="member" type="checkbox" defaultChecked={profile.member} /> Jeg vil være medlem
              av SOMI Circle.
            </label>
            <p>Fjern krysset og lagre for å melde deg ut og stoppe begge kanalene.</p>
            <fieldset>
              <legend>Valgfri markedsføring fra SOMI Klinikken</legend>
              <label>
                <input name="news" type="checkbox" defaultChecked={!!profile.email} /> Jeg ønsker nyheter
                og invitasjoner på e-post.
              </label>
              <label>
                E-postadresse
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={profile.email}
                  maxLength={254}
                />
              </label>
              {profile.phone && (
                <label>
                  <input name="sms" type="checkbox" defaultChecked={profile.sms} /> Jeg ønsker nyheter og
                  invitasjoner på SMS til {profile.phone}.
                </label>
              )}
            </fieldset>
            <p>Du kan være medlem uten markedsføring. Endre valgene og lagre når du vil.</p>
            <button className="btn btn--booking">Lagre valg</button>
          </form>
        </>
      )}
      <h2>Timer hos SOMI</h2>
      <p>Bestilling skjer hos Hano. Avtaler og historikk vises foreløpig ikke på Min side.</p>
      <a href="/booking">Gå til timebestilling →</a>
    </main>
  )
}
