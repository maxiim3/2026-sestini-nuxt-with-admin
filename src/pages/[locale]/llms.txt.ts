import type { APIRoute } from 'astro'
import { handleLlmsTxt } from '../../../server/http/public'

export const GET: APIRoute = ({ request, params }) => handleLlmsTxt(request, params.locale)
