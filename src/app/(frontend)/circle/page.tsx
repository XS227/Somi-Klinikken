import { redirect } from 'next/navigation'

export const metadata = { robots: { index: false, follow: false } }

/** SOMI Circle er skjult mens løsningen bygges ferdig. Den tidligere innloggingssiden ligger i git-historikken (før #230). */
export default function Circle() {
  redirect('/min-side')
}
