const { json, methodNotAllowed } = require('./lib/http')
const { currentUser, workspaceForUser, supabaseRequest, errorResponse } = require('./lib/supabase')

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET'])
  try {
    const user = await currentUser(req)
    const workspace = await workspaceForUser(user)
    const workspaceId = encodeURIComponent(workspace.id)
    const [candidates, records, preferences] = await Promise.all([
      supabaseRequest(`records?workspace_id=eq.${workspaceId}&state=in.(pending,rejected)&select=*&order=created_at.desc&limit=100`),
      supabaseRequest(`records?workspace_id=eq.${workspaceId}&state=eq.confirmed_record&select=*&order=occurred_at.desc&limit=200`),
      Promise.resolve([]),
    ])
    return json(res, 200, {
      workspace,
      user: { id: user.id, email: user.email || null },
      candidates: candidates || [],
      records: records || [],
      preferences,
    })
  } catch (error) {
    const result = errorResponse(error)
    return json(res, result.status, result.body)
  }
}
