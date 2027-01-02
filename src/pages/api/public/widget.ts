import type { APIRoute } from 'astro'
import { handlePublicWidget } from '../../../../server/http/public'

export const GET: APIRoute = ({ request }) => handlePublicWidget(request)
