import type { APIRoute } from 'astro'
import { handlePublicSubscribe } from '../../../../server/http/public'

export const POST: APIRoute = ({ request, clientAddress }) =>
  handlePublicSubscribe(request, { clientIp: clientAddress })
