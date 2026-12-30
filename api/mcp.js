const { json, methodNotAllowed, readJson } = require('./lib/http')
const { currentUser, workspaceForUser, supabaseRequest, errorResponse } = require('./lib/supabase')

const TOOLS = [
  {
    name: 'myworks.status',
    description: 'Return the current MyWorks workspace and connection capability.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'myworks.propose_record',
    description: 'Create a redacted candidate record for user confirmation.',
    inputSchema: {
      type: 'object',
      required: ['title', 'decision'],
      properties: {
        project: { type: 'string' }, task: { type: 'string' }, title: { type: 'string' },
        decision: { type: 'string' }, agent_work: { type: 'string' }, result: { type: 'string' },
        evidence_status: { type: 'string', enum: ['verified', 'pending', 'failed'] },
        open_question: { type: 'string' }, reusable_method: { type: 'string' },
        occurred_at: { type: 'string' }, idempotency_key: { type: 'string' },
      }, additionalProperties: false,
    },
  },
  {
    name: 'myworks.save_record',
    description: 'Accept a pending candidate after explicit user confirmation.',
    inputSchema: {
      type: 'object', required: ['candidate_id', 'confirmed'],
      properties: { candidate_id: { type: 'string' }, confirmed: { type: 'boolean' } }, additionalProperties: false,
    },
  },
  {
    name: 'myworks.search_records',
    description: 'Search confirmed MyWorks records in the current workspace.',
    inputSchema: {
      type: 'object', properties: { project: { type: 'string' }, query: { type: 'string' }, limit: { type: 'integer' } }, additionalProperties: false,
    },
  },
]

function rpcResult(id, value) {
  return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value } }
}
function rpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

async function toolCall(name, args, req) {
  if (process.env.MYWORKS_MCP_ENABLED !== 'true') {
    const error = new Error('MyWorks MCP is disabled on this deployment')
    error.statusCode = 503; error.code = 'mcp_disabled'; throw error
  }
  const user = await currentUser(req)
  const workspace = await workspaceForUser(user)
  if (name === 'myworks.status') {
    return { status: 'connected', workspace_id: workspace.id, email: user.email || null, capture_mode: 'explicit_confirmation_only' }
  }
  if (name === 'myworks.propose_record') {
    if (!args || typeof args.title !== 'string' || typeof args.decision !== 'string') {
      const error = new Error('title and decision are required'); error.statusCode = 400; error.code = 'invalid_record'; throw error
    }
    const row = {
      workspace_id: workspace.id,
      owner_id: user.id,
      state: 'pending',
      project: args.project || null,
      task: args.task || null,
      title: args.title.trim(),
      decision: args.decision.trim(),
      agent_work: args.agent_work || null,
      result: args.result || null,
      evidence_status: args.evidence_status || 'pending',
      open_question: args.open_question || null,
      reusable_method: args.reusable_method || null,
      occurred_at: args.occurred_at || new Date().toISOString(),
      capture_mode: 'explicit',
      idempotency_key: args.idempotency_key || null,
    }
    let path = 'records'
    if (row.idempotency_key) path += `?on_conflict=workspace_id,idempotency_key`
    const response = await supabaseRequest(path, {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(row),
    })
    return { candidate: response?.[0] || response }
  }
  if (name === 'myworks.save_record') {
    if (!args?.candidate_id || args.confirmed !== true) {
      const error = new Error('confirmed must be true and candidate_id is required'); error.statusCode = 400; error.code = 'confirmation_required'; throw error
    }
    const response = await supabaseRequest(`records?id=eq.${encodeURIComponent(args.candidate_id)}&workspace_id=eq.${encodeURIComponent(workspace.id)}&state=eq.pending`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ state: 'confirmed_record', confirmed_at: new Date().toISOString(), confirmed_by: user.id }),
    })
    if (!response?.length) { const error = new Error('Pending candidate was not found'); error.statusCode = 404; error.code = 'candidate_not_found'; throw error }
    return { record: response[0] }
  }
  if (name === 'myworks.search_records') {
    const limit = Math.min(Math.max(Number(args?.limit || 20), 1), 100)
    let path = `records?workspace_id=eq.${encodeURIComponent(workspace.id)}&state=eq.confirmed_record&select=*&order=occurred_at.desc&limit=${limit}`
    if (args?.project) path += `&project=eq.${encodeURIComponent(args.project)}`
    if (args?.query) path += `&or=(title.ilike.*${encodeURIComponent(args.query)}*,decision.ilike.*${encodeURIComponent(args.query)}*,result.ilike.*${encodeURIComponent(args.query)}*)`
    return { records: await supabaseRequest(path) }
  }
  const error = new Error(`Unknown tool: ${name}`); error.statusCode = 404; error.code = 'unknown_tool'; throw error
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') return json(res, 405, { error: { code: 'streamable_http_required', message: 'Use POST for the MCP Streamable HTTP endpoint' } }, { Allow: 'POST' })
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST'])
  try {
    const body = await readJson(req)
    if (body?.method === 'notifications/initialized') return res.end()
    if (body?.method === 'initialize') {
      return json(res, 200, { jsonrpc: '2.0', id: body.id, result: {
        protocolVersion: body.params?.protocolVersion || '2025-03-26',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'myworks-mcp', version: '0.1.0' },
      } })
    }
    if (body?.method === 'tools/list') return json(res, 200, { jsonrpc: '2.0', id: body.id, result: { tools: TOOLS } })
    if (body?.method === 'tools/call') {
      try { return json(res, 200, rpcResult(body.id, await toolCall(body.params?.name, body.params?.arguments || {}, req))) }
      catch (error) { const result = errorResponse(error); return json(res, result.status === 401 || result.status === 503 ? result.status : 200, rpcError(body.id, result.body.error.code, result.body.error.message)) }
    }
    return json(res, 200, rpcError(body?.id ?? null, -32601, `Unsupported MCP method: ${body?.method || 'unknown'}`))
  } catch (error) {
    const result = errorResponse(error)
    return json(res, result.status, result.body)
  }
}
