# GitHub Annual Report 2026 - Backend

基于 Hono 的 API 服务，同时支持 Bun 本地运行和 Cloudflare Workers 部署。

- `app.ts`：跨运行时的 Hono 路由（GitHub OAuth、GraphQL 代理、AI 评论）
- `index.ts`：Bun 本地服务入口
- `worker.ts`：Cloudflare Worker 入口
- `services/`：GitHub 与 AI 服务
- `utils/env.ts`：配置加载与校验

## 本地运行

在项目根目录安装依赖后：

```bash
cd server
cp .env.example .env
# 填入真实的 OAUTH_CLIENT_ID 和 OAUTH_CLIENT_SECRET
bun run index.ts
```

服务默认运行在 http://localhost:3000 ，本地 OAuth 回调地址为
`http://localhost:3000/auth/callback`。前端开发服务器会代理 `/api` 和 `/auth`。

## Cloudflare Workers

Worker 配置位于项目根目录的 `wrangler.jsonc`，部署步骤见根目录的 `README.md`。
Cloudflare 环境变量通过 Worker bindings（`wrangler secret put`）传入，无需
`process.env`、文件系统或持久化存储。

## API Endpoints

- `GET /api/health`：健康检查
- `GET /auth/github`：发起 GitHub OAuth
- `GET /auth/callback`：OAuth 回调并换取 token
- `POST /api/graphql`：GitHub GraphQL 代理
- `POST /api/ai-comment`：生成 AI 评论（无密钥时使用兜底文案）
- `POST /api/ai-comment/stream`：SSE 流式 AI 评论
- `POST /api/ai-analysis/stream`：SSE 流式代码分析
