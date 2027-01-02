import type { APIRoute } from 'astro'
import { handleMedia } from '../../../server/http/public'

export const GET: APIRoute = ({ params }) => handleMedia(params.path)
