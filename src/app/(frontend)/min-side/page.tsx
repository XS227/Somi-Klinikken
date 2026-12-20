import Image from 'next/image'
import styles from '../circle/circle.module.css'

export const metadata = {
  title: 'Min side | SOMI Klinikken',
  robots: { index: false, follow: false },
}

/** Min side er under bygging. Vipps-innlogging og medlemskap er skjult til SOMI Circle er ferdig. */
export default function Account() {
  return (
    <main className={styles.split}>
      <div className={styles.photo}>
        <Image
          src="/img/somi/somi-circle.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 800px) 44vw, 100vw"
          style={{ objectFit: 'cover' }}
        />
      </div>
      <section className={styles.page}>
        <Image src="/img/brand/somi-o.png?v=2" unoptimized width={54} height={54} alt="" />
        <h1>Min side</h1>
        <p>
          Min side og kundeklubben vår bygges ferdig. Vi åpner når alt er klart, og du kan som vanlig
          bestille time uten innlogging.
        </p>
        <a className="btn btn--booking" href="/booking">
          Book time
        </a>
      </section>
    </main>
  )
}
