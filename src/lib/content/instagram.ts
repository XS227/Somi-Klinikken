/** Instagram Reel-ID: bokstaver, tall, bindestrek og understrek. Beholder store/små bokstaver og siste tegn (f.eks. `DKMJh9bMrC_`). */
export const REEL_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/

export function isValidReelId(value: unknown): value is string {
  return typeof value === 'string' && REEL_ID_PATTERN.test(value)
}

export const reelUrl = (id: string) => `https://www.instagram.com/reel/${id}/`
export const reelEmbedUrl = (id: string) => `https://www.instagram.com/reel/${id}/embed`
