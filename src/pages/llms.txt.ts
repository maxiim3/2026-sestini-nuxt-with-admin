import type { APIRoute } from 'astro'
import { handleLlmsTxt } from '../../server/http/public'

export const GET: APIRoute = ({ request }) => handleLlmsTxt(request)
