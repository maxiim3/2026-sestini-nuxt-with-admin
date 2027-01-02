import type { APIRoute } from 'astro'
import { handleContestBySlug } from '../../../../../server/http/public'

export const GET: APIRoute = ({ params }) => handleContestBySlug(params.slug)
