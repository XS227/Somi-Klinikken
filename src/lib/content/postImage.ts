// Reserve-bilde for innlegg uten forsidebilde (f.eks. Reel-artikler): velger fra behandling, deretter kategori.
const BY_TREATMENT: Record<string, string> = {
  'laser-harfjerning': '/img/kategorier/laser-harfjerning.webp',
  'harfjerning-voks-elektrolyse': '/img/kategorier/laser-harfjerning.webp',
  'laser-tattoo-removal': '/img/kategorier/tatoveringsfjerning.webp',
  'fjerning-permanent-makeup': '/img/kategorier/tatoveringsfjerning.webp',
  'permanent-makeup': '/img/kategorier/permanent-makeup.webp',
  'injeksjonsbehandlinger': '/img/kategorier/injeksjoner.webp',
  'medisinsk-hudpleie': '/img/kategorier/hudpleie.webp',
  'klassisk-hudpleie': '/img/somi/hudpleieprodukter.webp',
}
const BY_CATEGORY: Record<string, string> = {
  'I pressen': '/img/somi/velkommen.webp',
  'Hudpleie': '/img/kategorier/hudpleie.webp',
  'Fra klinikken': '/img/somi/resepsjon.webp',
  'Kosthold og hudhelse': '/img/somi/solsikker.webp',
}

export function fallbackPostImage(post: { category?: string | null; relatedTreatments?: string[] | null }): string {
  for (const t of post.relatedTreatments ?? []) if (BY_TREATMENT[t]) return BY_TREATMENT[t]
  return (post.category && BY_CATEGORY[post.category]) || '/img/somi/resepsjon.webp'
}
