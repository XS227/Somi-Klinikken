/** Kategorier i nedtrekksmenyen under «Behandlinger». */
export const TREATMENT_MENU: { title: string; items: { label: string; href: string }[] }[] = [
  { title: 'Hudpleie', items: [
    { label: 'Medisinsk hudpleie', href: '/behandlinger/medisinsk-hudpleie' },
    { label: 'Ansiktsbehandling med Dermalogica', href: '/behandlinger/klassisk-hudpleie' },
    { label: 'BioRePeel CL3', href: '/behandlinger/biorepeel-cl3' },
    { label: 'PRX-T33', href: '/behandlinger/prx-t33' },
  ] },
  { title: 'Bryn, vipper og PMU', items: [
    { label: 'Microblading og permanent makeup', href: '/behandlinger/permanent-makeup' },
    { label: 'Vippeløft og brynstyling', href: '/behandlinger/vippeloft-sandnes' },
    { label: 'Fjerning av permanent makeup', href: '/behandlinger/fjerning-permanent-makeup' },
  ] },
  { title: 'Laser', items: [
    { label: 'Laser hårfjerning', href: '/behandlinger/laser-harfjerning' },
    { label: 'Laser tatoveringsfjerning', href: '/behandlinger/laser-tattoo-removal' },
  ] },
  { title: 'Injeksjoner og hår', items: [
    { label: 'Rynkebehandling og filler', href: '/behandlinger/injeksjonsbehandlinger' },
    { label: 'Brasiliansk voksing og elektrolyse', href: '/behandlinger/harfjerning-voks-elektrolyse' },
    { label: 'Gratis konsultasjon', href: '/behandlinger/gratis-konsultasjon' },
  ] },
]

