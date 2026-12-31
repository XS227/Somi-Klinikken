/** Tittel til søkeresultatet: tar med så mye av klinikknavnet som får plass. Selve overskriften endres aldri. */
export function seoTitle(title: string, max = 65): string {
  const endings = [' | SOMI Klinikken Sandnes', ' | SOMI Sandnes', ' | SOMI']
  return title + (endings.find((e) => title.length + e.length <= max) ?? endings[2])
}
