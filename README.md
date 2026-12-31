# GitHub Annual Report 2026 🎉

## 代码高手，快来总结一下你的2026年吧！

![Preview](https://img.shields.io/badge/Status-Production%20Ready-green)
![Tech Stack](https://img.shields.io/badge/Tech-React%20%2B%20Hono%20%2B%20Cloudflare%20Workers-blue)

来看看效果吧!!!
![效果如图](example.png)

## 项目结构

- `client/`：React + Vite 前端
- `server/app.ts`：与运行时无关的 Hono API / OAuth 应用
- `server/index.ts`：本地 Bun 服务入口
- `server/worker.ts`：Cloudflare Worker 入口
- `wrangler.jsonc`：Worker、静态资源和路由配置

## 本地开发

需要 [Bun](https://bun.sh/)。

```bash
bun install
cp server/.env.example server/.env
bun run dev:server
bun run dev:client
```

打开 http://localhost:5173 。Vite 会把 `/api` 和 `/auth` 代理到 `http://localhost:3000`，因此前端默认使用同源相对路径，无需额外配置 CORS 或 API 地址。

在 [GitHub Developer Settings](https://github.com/settings/developers) 创建 OAuth App，并在 `server/.env` 中填入真实的 `OAUTH_CLIENT_ID`、`OAUTH_CLIENT_SECRET`：

- **Homepage URL**：`http://localhost:5173`
- **Authorization callback URL**：`http://localhost:3000/auth/callback`

`AI_API_KEY` 是可选项；不配置时会使用内置的兜底文案。

## 部署到 Cloudflare Workers

Worker 会同时托管构建后的前端静态资源和 Hono API，不需要单独的服务器、数据库或 KV。

```bash
bun install
bun run login:worker
bunx wrangler secret put OAUTH_CLIENT_ID
bunx wrangler secret put OAUTH_CLIENT_SECRET
# 可选，不配置则使用兜底文案
bunx wrangler secret put AI_API_KEY
bun run deploy:worker
```

部署完成后，Wrangler 会输出 `https://<worker-url>`。随后在 GitHub OAuth App 中设置：

- **Homepage URL**：`https://<worker-url>`
- **Authorization callback URL**：`https://<worker-url>/auth/callback`

说明：

- `bun run deploy:worker` 会先构建 `client/dist`，再由 Wrangler 部署 Worker 与静态资源。
- `wrangler.jsonc` 的 `build.command` 会在 Wrangler 部署前自动运行 `bun run build:client`，因此使用 Cloudflare Workers Builds 的默认部署命令 `npx wrangler deploy` 或手动执行 `npx wrangler deploy` 时也会自动生成前端产物。
- 静态文件由 Workers Assets 提供，Worker 会先将非本地 HTTP 请求 308 跳转到 HTTPS，再由 Hono 处理 `/api/*` 和 `/auth/*`，其余请求交给 Assets。
- OAuth 回调地址默认根据请求的 origin 自动生成。使用自定义域名或特殊代理时，可以在 `wrangler.jsonc` 的 `vars` 中设置 `OAUTH_REDIRECT_URI`。
- `OAUTH_CLIENT_ID`、`OAUTH_CLIENT_SECRET` 和 `AI_API_KEY` 应通过 `wrangler secret put` 或 Cloudflare 控制台配置，不要写入仓库。
- 可在 `wrangler.jsonc` 中修改 Worker 的 `name`。如需指定账号或自定义域，可按 Cloudflare 文档添加相应配置。

### 本地预览 Worker

```bash
cp .dev.vars.example .dev.vars
# 在 .dev.vars 中填入 OAuth 凭据
bun run preview:worker
```

打开 http://localhost:8787 。使用真实 GitHub OAuth 登录时，需要把 `http://localhost:8787/auth/callback` 加入 OAuth App 的回调地址。

只检查构建和打包、不实际发布：

```bash
bun run build:worker
```

## 使用 Docker Compose

在 `server/.env` 中配置 OAuth 凭据，并在 GitHub OAuth App 中设置回调地址 `http://localhost:8080/auth/callback`，然后运行：

```bash
docker compose up -d --build
```

打开 http://localhost:8080 。Nginx 会将 `/api` 和 `/auth` 转发到后端容器。
