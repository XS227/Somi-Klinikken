# SOMI Circle

Plan og tekstutkast 19. desember 2026 · [Hovedsak #199](https://github.com/XS227/Somi-Klinikken/issues/199) · [Bookingdemo #197](https://github.com/XS227/Somi-Klinikken/pull/197)

## Hva får kunden ut av medlemskapet?

Min side gir oversikt over egne timer. SOMI Circle skal gi en egen grunn til å bli medlem. Før lansering bør klinikken velge minst én konkret fordel som er tilgjengelig fra første dag, også for medlemmer som ikke ønsker markedsføring.

| Valg | Foreslått innhold |
| --- | --- |
| Gjest | Bestill time uten å melde deg inn. |
| Min side | Logg inn, se egne kommende og tidligere timer når tilgjengelig, og bestill på nytt. |
| SOMI Circle | Få tilgang til klubbens fordeler, invitasjoner og nyheter på Min side. |
| E-post og SMS | Velg hver kanal separat. Det skal være like enkelt å trekke tilbake valget som å gi det. |

## Utkast til kundeside på `/circle`

**Velkommen til SOMI Circle**

Mer enn en behandling. En relasjon som varer.

SOMI Circle er kundeklubben vår i Sandnes. Som medlem finner du invitasjoner, nyheter fra klinikken og utvalgte medlemsfordeler på Min side. Du velger selv om du også vil høre fra oss på e-post eller SMS.

**Hva får jeg som medlem?**

- **Medlemsfordeler.** På Min side ser du hva som gjelder nå, hvor lenge fordelen varer og hvordan du bruker den.
- **Invitasjoner.** Her finner du kommende kundekvelder og faglige samlinger hos SOMI.
- **Nytt fra klinikken.** Bli kjent med nye behandlinger og les råd fra teamet.

**Hvordan blir jeg med?**

Logg inn med Vipps, les medlemsvilkårene og velg «Bli medlem». Du kan også melde deg inn når du bestiller time.

**Må jeg bli medlem for å bestille?**

Nei. Du kan bestille som gjest eller bruke Min side uten å bli med i klubben.

**Hvordan endrer jeg valgene mine?**

Åpne SOMI Circle på Min side. Der kan du endre valgene for e-post og SMS eller melde deg ut av klubben. Timene du allerede har bestilt, blir stående.

Knapper i prioritert rekkefølge: «Bli med i SOMI Circle», «Logg inn på Min side» og «Bestill som gjest».

## Avklar med Katarina før teksten publiseres

- [ ] Bekreft gratis medlemskap uten bindingstid, aldersvilkår og utmelding. Vis pris og vilkår før kunden bekrefter.
- [ ] Velg faktiske fordeler og hvem som administrerer dem. Avklar varighet, begrensninger og hvilke produkter eller tjenester som omfattes. Fjern uavklarte løfter fra teksten.
- [ ] Vurder tidlig tilgang til nyheter, invitasjoner, bursdagsoppmerksomhet og personlig oppfølging hver for seg. Ikke be om fødselsdato uten et avklart behov.
- [ ] Avklar personverntekst, kontaktpunkt og samtykkeordlyd. Skill timepåminnelser fra markedsføring.
- [ ] Bestem om det er aktuelt å gå videre med SOMI Plus (poeng og lojalitet) og SOMI Signature (mulig betalt nivå). Ingen priser, terskler eller belønninger er vedtatt.

## Kundereise og leveranser

1. **Konsept.** [Tidligere konseptside](../public/kundeklubb-demo.html) viser klubb, kundereise og administrasjon med eksempeltall. Den er intern inspirasjon.
2. **Interaktiv demo.** [Bookingdemo](../public/booking-demo/index.html) viser behandling → behandler → dato og tid → simulert Vipps eller gjest → oppsummering → Min side. Test også direkte innlogging via «Min side». Fiktive data forsvinner ved omlasting. Det finnes ingen aktiv kobling til Vipps, medlemsregister eller Hano i demoen.
3. **Kundeside.** Bruk SOMIs eksisterende toppmeny, logo, Georgia, Corbel, hvite flater, koksgrå tekst og dempede rosa detaljer. Vis konkrete fordeler før innmelding. Lenke fra booking og Min side. Behold dagens /booking til erstatningen er testet.
4. **Medlemskap.** Bygg ekte kundeinnlogging og medlemsregister i SiPress. Gi kunden tydelig bekreftelse etter innmelding og en egen utmeldingsfunksjon. Min side skal fungere selv om kunden velger bort begge markedsføringskanaler.
5. **Avtaler.** Behold Hano som kilde for avtaler. Bekreft støtte for historikk og sikker kobling til rett kunde. Bytt datakilden i demo.js via serverintegrasjon. Ikke bruk ansattinnlogging til kunder. Vis aldri en bestillingsbekreftelse uten bekreftet reservasjon.
6. **Kontroll.** Test gjest, kunde uten medlemskap, medlem uten markedsføring, e-post alene, SMS alene, begge kanaler og tilbaketrekking. Sjekk mobil, Fold, tastatur, utlogging og utilgjengelig kalender. Verifiser at tidligere kunders opplysninger aldri vises etter kontobytte.

## Hva er testet?

I nettleserdemoen ble en time valgt og fullført med fiktiv Vipps-profil, medlemskap og bare e-post. Demotimen ble vist på Min side. Historikken åpnet, og e-postvalget kunne slås av og lagres i økten. De øvrige scenarioene over står igjen som testplan.
