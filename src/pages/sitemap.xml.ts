import type { APIRoute } from 'astro'
import { handleSitemapXml } from '../../server/http/public'

export const GET: APIRoute = ({ request }) => handleSitemapXml(request)
