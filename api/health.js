const { json } = require('./lib/http')
const { configured } = require('./lib/supabase')

module.exports = function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return json(res, 405, { error: { code: 'method_not_allowed', message: 'Method not allowed' } })
  }
  return json(res, 200, {
    service: 'myworks-web',
    status: 'ok',
    backend: 'vercel-function',
    mcp: process.env.MYWORKS_MCP_ENABLED === 'true' ? 'enabled' : 'disabled',
    supabase: configured() ? 'configured' : 'not_configured',
    timestamp: new Date().toISOString(),
  })
}
