function json(res, status, body, headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value)
  res.end(JSON.stringify(body))
}

function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '))
  return json(res, 405, { error: { code: 'method_not_allowed', message: 'Method not allowed' } })
}

async function readJson(req) {
  if (!req.body) {
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (!raw) return {}
    try { return JSON.parse(raw) } catch {
      const error = new Error('Request body must be valid JSON')
      error.statusCode = 400
      throw error
    }
  }
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}')
  return req.body
}

function bearerToken(req) {
  const value = req.headers?.authorization || req.headers?.Authorization || ''
  const match = /^Bearer\s+(.+)$/i.exec(value)
  if (match) return match[1].trim()
  const cookie = req.headers?.cookie || ''
  const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('myworks_access_token='))
  return token ? decodeURIComponent(token.slice('myworks_access_token='.length)) : ''
}

function env(name) {
  const value = process.env[name]
  return typeof value === 'string' ? value.trim() : ''
}

module.exports = { json, methodNotAllowed, readJson, bearerToken, env }
