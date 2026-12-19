import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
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
  redirect("/circle")
}

export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ feil?: string; status?: string }>
}) {
  const profile = await preferences()
  const { feil, status } = await searchParams
  // Utlogget: rett til innloggingssiden (SOMI Circle) i stedet for en egen mellomside.
  if (!profile) {
    const q = new URLSearchParams()
    if (feil) q.set('feil', feil)
    if (status) q.set('status', status)
    redirect('/circle' + (q.size ? '?' + q : ''))
  }
  let posts: { slug: string; title: string }[] = []
  if (profile.member) {
    try {
      const payload = await getPayload({ config })
      const res = await payload.find({ collection: 'posts', where: { published: { not_equals: false } }, limit: 3, sort: '-publishedDate', depth: 0 })
      posts = res.docs.map((d) => ({ slug: String(d.slug), title: String(d.title) }))
    } catch {
      // Uten innlegg vises panelet uten «Nytt fra SOMI»
    }
  }
  return (
    <main className={styles.page}>
      {status === 'saved' && (
        <div className={styles.notice} role="status" aria-live="polite">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#5f8a5f" /><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div>
            <strong>{profile.member ? 'Velkommen til SOMI Circle!' : 'Valgene dine er lagret'}</strong>
            <span>
              {profile.member
                ? 'Valgene dine er lagret, og du er nå medlem. Du kan endre dem når som helst her på Min side.'
                : 'Du er ikke medlem, og vi sender deg ingenting. Du kan bli medlem når du vil.'}
            </span>
          </div>
        </div>
      )}
      {status === 'expired' && (
        <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert"><div><strong>Økten er endret</strong><span>Kontroller valgene og lagre på nytt.</span></div></div>
      )}
      {status === 'invalid' && (
        <div className={`${styles.notice} ${styles.noticeWarn}`} role="alert"><div><strong>Valgene ble ikke lagret</strong><span>Kontroller e-postadressen og mobilnummeret, og prøv igjen.</span></div></div>
      )}
      <span className={styles.label}>SOMI Klinikken · Sandnes</span>
      <h1>{profile.member ? 'Mitt Circle' : 'Min side'}</h1>
      <form action={logout}>
        <button className={styles.logout}>Logg ut</button>
      </form>

      {profile.member && (
        <div className={styles.panel}>
          <div>
            <h3>Medlemskap</h3>
            <p>Du er medlem av SOMI Circle.</p>
            <div className={styles.chips}>
              <span>{profile.email ? 'Nyheter på e-post' : 'Ingen e-post'}</span>
              <span>{profile.sms ? 'SMS' : 'Ingen SMS'}</span>
            </div>
            <p><a href="#valg">Endre valgene dine</a></p>
          </div>
          <div>
            <h3>Book time</h3>
            <p>Velg behandling og tidspunkt direkte i kalenderen vår.</p>
            <a className="btn btn--booking" href="/booking">Book time</a>
          </div>
          <div className={styles.panelWide}>
            <h3>Mine timer</h3>
            <p>Oversikt over avtaler og historikk vises her så snart koblingen til timebestillingen er klar.</p>
          </div>
          {posts.length > 0 && (
            <div className={styles.panelWide}>
              <h3>Nytt fra SOMI</h3>
              <ul>
                {posts.map((p) => <li key={p.slug}><a href={`/blogg/${p.slug}`}>{p.title}</a></li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <h2 id="valg">SOMI Circle</h2>
      <p>
        {profile.member ? 'Du er medlem.' : 'Du er ikke medlem. Kryss av under og lagre for å bli med.'}
      </p>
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
            <input name="email" type="email" autoComplete="email" defaultValue={profile.email} maxLength={254} />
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
      {!profile.member && (
        <>
          <h2>Timer hos SOMI</h2>
          <p>Bestilling skjer hos Hano. Avtaler og historikk vises foreløpig ikke på Min side.</p>
          <a href="/booking">Gå til timebestilling →</a>
        </>
      )}
    </main>
  )
}
