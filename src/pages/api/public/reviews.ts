import type { APIRoute } from 'astro'
import { handlePublicReviews } from '../../../../server/http/public'

export const GET: APIRoute = () => handlePublicReviews()
