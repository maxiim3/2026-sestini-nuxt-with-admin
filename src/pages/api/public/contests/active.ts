import type { APIRoute } from 'astro'
import { handleContestActive } from '../../../../../server/http/public'

export const GET: APIRoute = () => handleContestActive()
