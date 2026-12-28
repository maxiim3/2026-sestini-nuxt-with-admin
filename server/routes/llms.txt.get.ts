import { DEFAULT_LOCALE } from '../../shared/domain/constants'

export default defineEventHandler(event => sendLlmsTxt(event, DEFAULT_LOCALE))
