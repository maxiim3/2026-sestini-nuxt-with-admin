import type { APIRoute } from 'astro'
import { handleRobotsTxt } from '../../server/http/public'

export const GET: APIRoute = () => handleRobotsTxt()
