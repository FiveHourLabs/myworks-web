const { json } = require('./lib/http')
const { env } = require('./lib/http')

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return json(res, 405, { error: { code: 'method_not_allowed', message: 'Method not allowed' } })
  }
  const supabaseUrl = env('SUPABASE_URL')
  const anonKey = env('SUPABASE_ANON_KEY')
  const origin = `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host || 'localhost'}`
  return json(res, 200, {
    supabase: supabaseUrl && anonKey ? { url: supabaseUrl, anonKey } : null,
    redirectTo: `${origin}/auth/callback.html`,
  })
}
