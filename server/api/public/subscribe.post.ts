import { joinNewsletter, subscribeSchema } from '../../services/subscribers'

const limit = createRateLimit(5)

export default defineEventHandler(async (event) => {
  assertRateLimit(event, limit)
  const input = await readPublicForm(event, subscribeSchema)
  if (!input) return { ok: true, status: 'subscribed' as const }

  const status = await joinNewsletter(await readyDb(), input, publicMailContext(getRequestURL(event)))
  return { ok: true, status }
})
