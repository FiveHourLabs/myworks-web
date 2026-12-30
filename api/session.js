const { json, methodNotAllowed, readJson, bearerToken } = require('./lib/http')
const { currentUser, errorResponse } = require('./lib/supabase')

module.exports = async function handler(req, res) {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', 'myworks_access_token=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0')
    return json(res, 200, { signed_out: true })
  }
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST', 'DELETE'])
  try {
    const body = await readJson(req)
    const accessToken = typeof body?.access_token === 'string' ? body.access_token.trim() : ''
    if (!accessToken) return json(res, 400, { error: { code: 'missing_access_token', message: 'access_token is required' } })
    const user = await currentUser({ headers: { authorization: `Bearer ${accessToken}` } })
    res.setHeader('Set-Cookie', `myworks_access_token=${encodeURIComponent(accessToken)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600`)
    return json(res, 200, { user: { id: user.id, email: user.email || null } })
  } catch (error) {
    const result = errorResponse(error)
    return json(res, result.status, result.body)
  }
}
