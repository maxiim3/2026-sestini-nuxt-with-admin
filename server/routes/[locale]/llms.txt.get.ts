import { TRANSLATED_LOCALES } from '../../../shared/domain/constants'

export default defineEventHandler((event) => {
  const locale = TRANSLATED_LOCALES.find(l => l === getRouterParam(event, 'locale'))
  if (!locale) throw createError({ statusCode: 404, message: 'Page introuvable' })
  return sendLlmsTxt(event, locale)
})
