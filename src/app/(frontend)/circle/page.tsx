import Image from 'next/image'
import { redirect } from 'next/navigation'
import { preferences } from '@/lib/circle'
import styles from './circle.module.css'

export const metadata = {
  title: 'SOMI Circle | Kundeklubben i Sandnes',
  description: 'Les om SOMI Circle og administrer medlemskapet på Min side.',
  alternates: { canonical: '/circle' },
}

export const dynamic = 'force-dynamic'

export default async function Circle({ searchParams }: { searchParams: Promise<{ feil?: string; status?: string }> }) {
  // Innlogget? Gå rett til Min side. Ellers er dette innloggingssiden.
  let loggedIn = false
  try {
    loggedIn = !!(await preferences())
  } catch {
    // Uten kundedatabase vises innloggingssiden
  }
  if (loggedIn) redirect('/min-side')
  const { feil, status } = await searchParams
  return (
    <main className={styles.split}>
      <div className={styles.photo}>
        <Image
          src="/img/somi/somi-circle.webp"
          alt=""
          fill
          sizes="(min-width: 800px) 44vw, 100vw"
          style={{ objectFit: 'cover' }}
        />
      </div>
      <section className={styles.page}>
        <Image
          src="/img/brand/somi-o.png"
          width={54}
          height={54}
          style={{ borderRadius: '50%' }}
          alt=""
        />
        <h1>SOMI Circle</h1>
        <p>
          SOMI Circle er kundeklubben vår i Sandnes. Etter innlogging kan du bli medlem og selv velge om du
          vil få nyheter og invitasjoner fra klinikken.
        </p>
        {(feil || status === 'expired') && (
          <p role="alert">Innloggingen ble avbrutt eller utløp. Prøv igjen.</p>
        )}
        <a className="btn btn--booking" href="/api/vipps/start?for=customer">
          Logg inn med Vipps
        </a>
        <h2>Du velger selv</h2>
        <p>
          Du kan logge inn med Vipps uten å bli medlem. E-post og SMS velges hver for seg. Du kan
          ombestemme deg eller melde deg ut på Min side etter innlogging.
        </p>
        <h2>Vil du bare bestille time?</h2>
        <p>Alle behandlinger kan bestilles uten medlemskap.</p>
        <a href="/booking">Bestill som gjest →</a>
      </section>
    </main>
  )
}
