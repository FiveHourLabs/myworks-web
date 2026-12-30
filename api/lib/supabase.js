const { bearerToken, env } = require('./http')

function configured() {
  return Boolean(env('SUPABASE_URL') && env('SUPABASE_ANON_KEY') && env('SUPABASE_SERVICE_ROLE_KEY'))
}

function serviceHeaders(extra = {}) {
  return {
    apikey: env('SUPABASE_SERVICE_ROLE_KEY'),
    Authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function supabaseRequest(path, options = {}) {
  if (!configured()) {
    const error = new Error('Supabase is not configured on this deployment')
    error.code = 'supabase_not_configured'
    error.statusCode = 503
    throw error
  }
  const response = await fetch(`${env('SUPABASE_URL').replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: serviceHeaders(options.headers || {}),
  })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!response.ok) {
    const error = new Error(data?.message || data?.hint || `Supabase request failed with ${response.status}`)
    error.statusCode = response.status >= 500 ? 502 : response.status
    error.code = 'supabase_request_failed'
    error.details = data
    throw error
  }
  return data
}

async function currentUser(req) {
  const token = bearerToken(req)
  if (!token) {
    const error = new Error('Authorization bearer token is required')
    error.statusCode = 401
    error.code = 'missing_authorization'
    throw error
  }
  if (!configured()) {
    const error = new Error('Supabase is not configured on this deployment')
    error.statusCode = 503
    error.code = 'supabase_not_configured'
    throw error
  }
  const response = await fetch(`${env('SUPABASE_URL').replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      apikey: env('SUPABASE_ANON_KEY'),
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.id) {
    const error = new Error('Supabase session is invalid or expired')
    error.statusCode = 401
    error.code = 'invalid_session'
    throw error
  }
  return data
}

async function workspaceForUser(user) {
  const rows = await supabaseRequest(`workspaces?owner_id=eq.${encodeURIComponent(user.id)}&select=*&limit=1`)
  if (rows?.[0]) return rows[0]
  const created = await supabaseRequest('workspaces', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ owner_id: user.id, name: `${user.email || 'MyWorks'} 工作区` }),
  })
  return created?.[0] || created
}

function errorResponse(error) {
  return {
    status: error.statusCode || 500,
    body: {
      error: {
        code: error.code || 'internal_error',
        message: error.message || 'Internal server error',
      },
    },
  }
}

module.exports = { configured, supabaseRequest, currentUser, workspaceForUser, errorResponse }
