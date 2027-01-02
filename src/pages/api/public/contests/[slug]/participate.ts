import type { APIRoute } from 'astro'
import { handleContestParticipate } from '../../../../../../server/http/public'

export const POST: APIRoute = ({ request, params, clientAddress }) =>
  handleContestParticipate(request, params.slug, { clientIp: clientAddress })
