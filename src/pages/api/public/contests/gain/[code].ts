import type { APIRoute } from 'astro'
import { handleContestGain } from '../../../../../../server/http/public'

export const GET: APIRoute = ({ params }) => handleContestGain(params.code)
