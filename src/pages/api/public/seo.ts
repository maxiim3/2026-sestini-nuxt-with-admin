import type { APIRoute } from 'astro'
import { handlePublicSeo } from '../../../../server/http/public'

export const GET: APIRoute = ({ request }) => handlePublicSeo(request)
