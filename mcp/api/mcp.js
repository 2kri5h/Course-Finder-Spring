// Stateless MCP endpoint (Streamable HTTP, plain JSON responses). Read-only and public.
import { rpc } from '../lib/core.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    return res.status(405).json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'This is an MCP server. Add this URL to Claude as a custom connector.' } })
  }
  let body
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body } catch (e) { body = undefined }
  if (body == null || typeof body !== 'object') return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid batch' } })
    const out = (await Promise.all(body.map(rpc))).filter(Boolean)
    return out.length ? res.status(200).json(out) : res.status(202).end()
  }
  const out = await rpc(body)
  return out ? res.status(200).json(out) : res.status(202).end()
}
