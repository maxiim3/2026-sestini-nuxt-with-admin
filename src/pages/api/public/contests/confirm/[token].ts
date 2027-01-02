import type { APIRoute } from 'astro'
import { handleContestConfirm, handleContestConfirmPreview } from '../../../../../../server/http/public'

export const GET: APIRoute = ({ params }) => handleContestConfirmPreview(params.token)
export const POST: APIRoute = ({ params }) => handleContestConfirm(params.token)
