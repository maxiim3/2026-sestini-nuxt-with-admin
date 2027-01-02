/** Erreur HTTP portable (sans dépendance H3 / Nitro). */
export class HttpError extends Error {
  statusCode: number
  statusMessage: string
  data?: unknown

  constructor(statusCode: number, statusMessage: string, data?: unknown) {
    super(statusMessage)
    this.name = 'HttpError'
    this.statusCode = statusCode
    this.statusMessage = statusMessage
    this.data = data
  }
}

export function createHttpError(statusCode: number, statusMessage: string, data?: unknown): HttpError {
  return new HttpError(statusCode, statusMessage, data)
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(body), { ...init, headers })
}
