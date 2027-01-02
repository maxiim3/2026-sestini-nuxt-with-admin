import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { APIRoute } from 'astro'
import { createMichMcpServer } from '../../server/mcp/server'
import { readyDb } from '../../server/utils/db-ready'
import { authenticateMcpRequest } from '../../server/utils/mcp-auth'

export const prerender = false

function withNoStore(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'no-store')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export const ALL: APIRoute = async ({ request }) => {
  const authResult = authenticateMcpRequest(request)
  if ('response' in authResult) return authResult.response

  const db = await readyDb()
  const origin = new URL(request.url).origin
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  const server = createMichMcpServer({ auth: authResult.auth, db, origin })

  try {
    await server.connect(transport)
    const response = await transport.handleRequest(request)
    return withNoStore(response)
  }
  finally {
    await server.close().catch(() => {})
    await transport.close().catch(() => {})
  }
}
