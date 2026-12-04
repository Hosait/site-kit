/**
 * The Model Context Protocol over Streamable HTTP, the part the site MCP needs: one JSON-RPC
 * message per POST, answered with one JSON body (no SSE stream, no sessions). Methods: initialize,
 * ping and tools. Pure: the endpoint does the HTTP and the key, the tools do the work.
 */
export const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const

export type ToolAnnotations = { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean }
export type ToolDef = { name: string; description: string; inputSchema: Record<string, unknown>; annotations?: ToolAnnotations }
export type ToolResult = { content: { type: 'text'; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean }
export type McpServer = {
  name: string
  title: string
  version: string
  instructions: string
  tools: ToolDef[]
  call(name: string, args: Record<string, unknown>): Promise<ToolResult>
}

type Id = string | number | null
type Message = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown }

const result = (id: Id, value: unknown) => ({ jsonrpc: '2.0', id, result: value })
export const rpcError = (id: Id, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } })

/** A tool's answer: the object as JSON text, and as structured content for clients that read it. */
export const toolResult = (value: Record<string, unknown>): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 1) }], structuredContent: value })
export const toolError = (message: string): ToolResult => ({ content: [{ type: 'text', text: message }], isError: true })

export const isSupportedVersion = (v: string): boolean => (PROTOCOL_VERSIONS as readonly string[]).includes(v)

/** The answer to one message, or null for a notification or a response (HTTP 202, no body). */
export async function handleMessage(message: unknown, server: McpServer): Promise<Record<string, unknown> | null> {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return rpcError(null, -32600, 'Send one JSON-RPC message per request.')
  const m = message as Message
  const id: Id = typeof m.id === 'string' || typeof m.id === 'number' ? m.id : null
  if (!('id' in m) || typeof m.method !== 'string') return null
  if (m.jsonrpc !== '2.0') return rpcError(id, -32600, 'Not a JSON-RPC 2.0 message.')
  const params = (m.params && typeof m.params === 'object' ? m.params : {}) as Record<string, unknown>
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : ''
      return result(id, {
        protocolVersion: isSupportedVersion(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: server.name, title: server.title, version: server.version },
        instructions: server.instructions,
      })
    }
    case 'ping':
      return result(id, {})
    case 'tools/list':
      return result(id, { tools: server.tools })
    case 'tools/call': {
      const name = params.name
      if (typeof name !== 'string' || !server.tools.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${String(name)}`)
      const args = params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {}
      try {
        return result(id, await server.call(name, args))
      } catch (e) {
        return result(id, toolError((e as Error).message || 'The tool failed.'))
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${m.method}`)
  }
}
