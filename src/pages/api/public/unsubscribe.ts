import type { APIRoute } from 'astro'
import { handlePublicUnsubscribe } from '../../../../server/http/public'

export const GET: APIRoute = ({ request }) => handlePublicUnsubscribe(request)
