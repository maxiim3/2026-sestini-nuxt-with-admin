import type { APIRoute } from 'astro'
import { handlePrintData } from '../../../../server/http/public'

export const GET: APIRoute = ({ request, params }) => handlePrintData(request, params.modele)
