import type { APIRoute } from 'astro'
import { handleAppeler } from '../../server/http/public'

export const GET: APIRoute = () => handleAppeler()
