import { resourceMetadata } from '@/lib/somi/oauth'
export async function GET() {
  return Response.json(resourceMetadata())
}
