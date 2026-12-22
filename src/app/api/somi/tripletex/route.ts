import { checkOrigin, staffContext, requireCapability, errorResponse } from '@/lib/somi/server'
import { configuration, readTripletex } from '@/lib/somi/tripletex'

const money = (ore: number) =>
  new Intl.NumberFormat('nb-NO', { style: 'currency', currency: 'NOK' }).format(ore / 100)
async function panel(req: Request) {
  try {
    const ctx = await staffContext(req.headers)
    requireCapability(ctx, 'settings')
    const cfg = configuration()
    let message = ''
    let status = 200
    if (req.method === 'POST') {
      checkOrigin(req)
      if (cfg) {
        const month = new URL(req.url).searchParams.get('month') || undefined
        try {
          const totals = await readTripletex(cfg, month)
          message = totals
            ? 'Måned ' +
              month +
              ' · Driftsinntekter ' +
              money(totals.revenue) +
              ' · Netto konto 3000–8799 ' +
              money(totals.result)
            : 'Tilkobling bekreftet for selskap ' + cfg.company + '.'
        } catch {
          status = 502
          message = 'Kontrollen mislyktes. Sjekk miljø, token, selskaps-ID og leserettigheter.'
        }
      }
    }
    return new Response(
      `<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tripletex | SOMI</title>
 <style>body{font:1rem/1.6 system-ui;color:#302d2c;background:#faf8f6;margin:6vh auto;padding:1rem;max-width:42rem}main{padding:1.6rem;background:white;border-radius:1rem}button,input{font:inherit;padding:.6rem;border:1px solid #756b64;border-radius:.4rem;margin:.5rem 0}button{background:#403b39;color:white;cursor:pointer}a{color:inherit}output{display:block;font-weight:600}</style></head>
 <body><a href="/admin">← SOMI-panelet</a><h1>Tripletex</h1><main>
 <p>Kun lesing. Ingen automatisk bokføring eller overføring av kundedata.</p>
 ${
   cfg
     ? `<p>${cfg.env === 'test' ? 'Testmiljø' : 'Produksjon'} · Forventet selskaps-ID ${cfg.company}</p>
 <form method="post" action="/api/somi/tripletex"><button>Test tilkobling</button></form>
 <output>${message}</output><hr>
 <form method="post" action="/api/somi/tripletex?month=${new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit' }).format(new Date())}"><button>Hent månedstall for inneværende måned (Oslo)</button></form>`
     : '<p>Ikke konfigurert. SETAEI må sette API-token og selskaps-ID på serveren. Testmiljø er standard.</p>'
 }
 </main></body></html>`,
      {
        status,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'private, no-store',
          'X-Robots-Tag': 'noindex, nofollow',
          'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        },
      },
    )
  } catch (e) {
    return errorResponse(e)
  }
}
export { panel as GET, panel as POST }
