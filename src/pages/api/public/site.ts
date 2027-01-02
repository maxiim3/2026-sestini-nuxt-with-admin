import type { APIRoute } from 'astro'
import { handlePublicSite } from '../../../../server/http/public'

export const GET: APIRoute = () => handlePublicSite()
