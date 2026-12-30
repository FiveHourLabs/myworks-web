const { json, methodNotAllowed, readJson } = require('../../lib/http')
const { currentUser, workspaceForUser, supabaseRequest, errorResponse } = require('../../lib/supabase')

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST'])
  try {
    const body = await readJson(req)
    const user = await currentUser(req)
    const workspace = await workspaceForUser(user)
    const id = req.query?.id
    if (!id) return json(res, 400, { error: { code: 'missing_candidate_id', message: 'Candidate id is required' } })
    const updated = await supabaseRequest(`records?id=eq.${encodeURIComponent(id)}&workspace_id=eq.${encodeURIComponent(workspace.id)}&state=eq.pending`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ state: 'rejected', rejection_reason: body?.reason || null, rejected_at: new Date().toISOString(), rejected_by: user.id }),
    })
    if (!updated?.length) return json(res, 404, { error: { code: 'candidate_not_found', message: 'Pending candidate was not found' } })
    return json(res, 200, { record: updated[0] })
  } catch (error) {
    const result = errorResponse(error)
    return json(res, result.status, result.body)
  }
}
