# MyWorks Cloud MVP on Vercel

状态：代码已加入，等待 Supabase 配置和部署验证。

## 已加入的内容

- `/api/health` 提供部署健康检查
- `/api/config` 返回浏览器端所需的 Supabase 公共配置
- `/auth/` 发送邮箱魔法链接
- `/auth/callback.html` 接收登录回调并建立 HttpOnly 会话 Cookie
- `/api/session` 建立或清除会话
- `/api/workspace` 返回当前用户的工作区、候选和已确认记录
- `/api/candidates/:id/accept` 接受候选记录
- `/api/candidates/:id/reject` 拒绝候选记录
- `/api/mcp` 提供首版 `status`、`propose_record`、`save_record` 和 `search_records`
- `supabase/migrations/0001_cloud_mvp.sql` 建立 Auth 关联的工作区、记录、作品和审计表

当前 MCP 使用 Supabase 会话令牌做第一轮部署验证。正式的 Agent 配对令牌和连接撤销流程在下一阶段接入，当前页面不会把这个验证路径描述成最终连接流程。

## Supabase 配置

1. 创建 Supabase 项目。
2. 在 SQL Editor 执行 `supabase/migrations/0001_cloud_mvp.sql`。
3. 在 Authentication URL Configuration 中加入以下地址。
   - `https://<your-vercel-domain>/auth/callback.html`
   - 本地测试地址，例如 `http://localhost:3000/auth/callback.html`
4. 从 Supabase Project Settings API 取得 Project URL、anon key 和 service role key。
5. 在 Vercel Project Settings Environment Variables 设置以下变量，Preview 和 Production 按实际需要分别配置。

```text
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
MYWORKS_MCP_ENABLED=true
```

`SUPABASE_SERVICE_ROLE_KEY` 只能放在 Vercel 服务端环境变量中，不能写入仓库、前端页面或 Skill。

## 部署验证

部署完成后依次检查：

```text
GET /api/health
GET /auth/
POST /api/session
GET /api/workspace
POST /api/mcp
```

健康检查在未配置 Supabase 时也会返回 `200`，并把 `supabase` 标记为 `not_configured`。登录和工作区接口在未配置或没有有效会话时应分别返回清晰的 `503` 或 `401`，不能返回假数据。

MCP 初始化请求示例：

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"manual-check","version":"0.1"}}}
```

在完成 Supabase 配置前不要打开对外试用。第一轮试用只验证本人账号、记录确认、重复提交和撤销边界。
