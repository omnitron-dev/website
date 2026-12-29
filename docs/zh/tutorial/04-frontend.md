---
sidebar_position: 5
id: "zh/tutorial/frontend"
slug: "/zh/docs/tutorial/frontend"
title: "4. 前端"
description: "使用 Vite + React + Prism + netron-react 实现端到端类型安全。"
locale: "zh"
canonicalId: "tutorial/frontend"
canonicalSha256: "62a5e189b210d78d"
---

# 第 4 步 — 前端 {#step-4-frontend}

学完本步后，你将拥有一个能够登录并列出用户的 React 应用，直接使用后端服务契约——无需代码生成。

## 初始化前端脚手架 {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 添加依赖（注意 `@omnitron-dev/prism` 需要 React 19 作为对等依赖）：

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.43 @omnitron-dev/netron-react@0.4.43 @omnitron-dev/prism@0.4.43 react-router-dom@7
cd ../..
```

## 共享服务类型 {#share-the-service-types}

在工作区包中共享应用契约。列表视图需要每个用户的 id、name 和 email。登录响应还会额外携带调用者的角色。

```bash
mkdir -p packages/api-contracts/src
```

`packages/api-contracts/package.json`：

```json
{
  "name":    "@my-platform/api-contracts",
  "type":    "module",
  "version": "1.0.0",
  "types":   "./src/index.d.ts",
  "private": true
}
```

`packages/api-contracts/src/index.d.ts`：

```typescript
export interface User {
  id:    string;
  email: string;
  name:  string;
}

export interface AuthService {
  signIn(input: { email: string; password: string }): Promise<{
    token: string;
    user:  { id: string; email: string; roles: string[] };
  }>;
  signOut(): Promise<{ success: boolean }>;
}

export interface UsersService {
  findById(id: string): Promise<User>;
  list(): Promise<User[]>;
}
```

从工作区根目录将类型声明添加到两个应用中。

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

在 `apps/api/` 中，保留第 2 步的方法，并对照共享契约检查该类。

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 开发服务器和 API 使用不同的端口。在 `apps/web/vite.config.ts` 中，将此字段添加到现有的 `defineConfig` 对象中。浏览器向 Web 源发送请求，Vite 会将 Netron 路径转发到本地服务器。

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

在配置上方声明 `server`，并将其与 React 插件一起包含在 `defineConfig({ plugins: [react()], server })` 中。[部署](./06-deploy.md)阶段会为 `VITE_API_URL` 设置生产环境路径。

## 客户端 {#the-client}

`apps/web/src/client.ts`：

```typescript
import { NetronReactClient } from '@omnitron-dev/netron-react';
import { AuthenticationClient } from '@omnitron-dev/netron-browser';

export const auth = new AuthenticationClient();
export const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL ?? window.location.origin,
  transport: 'http',
  auth: { client: auth },
});
```

## Provider 配置 {#providers}

`apps/web/src/main.tsx`：

```tsx
import React           from 'react';
import ReactDOM        from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { PrismProvider } from '@omnitron-dev/prism/core';
import { NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider }   from '@omnitron-dev/netron-react/auth';

import { auth, client } from './client.js';
import type { AuthService } from '@my-platform/api-contracts';
import App        from './App.js';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <NetronProvider client={client}>
      <AuthProvider client={auth} onLogin={async (credentials) => {
        const { token, user }: Awaited<ReturnType<AuthService['signIn']>> =
          await client.invoke('auth@1.0.0', 'signIn', [credentials]);
        return {
          success: true,
          context: { userId: user.id, roles: user.roles, permissions: [], metadata: { email: user.email } },
          metadata: { accessToken: token },
        };
      }}>
        <PrismProvider defaultSettings={{ mode: 'dark', primaryColor: '#7c4dff' }}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </PrismProvider>
      </AuthProvider>
    </NetronProvider>
  </React.StrictMode>,
);
```

## 登录页 {#sign-in-page}

`apps/web/src/SignInPage.tsx`：

```tsx
import { useState } from 'react';
import { useAuth }  from '@omnitron-dev/netron-react/auth';
import { useNavigate } from 'react-router-dom';

export function SignInPage() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState<string>();
  const navigate = useNavigate();

  const [pending, setPending] = useState(false);
  const { login } = useAuth();

  // `login` runs the AuthProvider's `onLogin` handler (the auth.signIn RPC) and,
  // on success, stores the session via the client internally — no manual token
  // handling needed.
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(undefined);
    setPending(true);
    try {
      await login({ email, password });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <h1>Sign in</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <input type="email"    placeholder="Email"    value={email}    onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
```

## 用户列表页 {#users-list-page}

`apps/web/src/UsersPage.tsx`：

```tsx
import { useService } from '@omnitron-dev/netron-react';
import type { UsersService } from '@my-platform/api-contracts';

export function UsersPage() {
  const users = useService<UsersService>('users@1.0.0');
  const { data, isLoading, error } = users.list.useQuery([]);

  if (isLoading) return <p>Loading…</p>;
  if (error)     return <p style={{ color: 'red' }}>{error.message}</p>;

  return (
    <ul>
      {data?.map(u => (
        <li key={u.id}>
          {u.name} — {u.email}
        </li>
      ))}
    </ul>
  );
}
```

## 路由 {#routes}

`apps/web/src/App.tsx`：

```tsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthGuard, GuestGuard }   from '@omnitron-dev/netron-react/auth';
import { SignInPage } from './SignInPage.js';
import { UsersPage }  from './UsersPage.js';

export default function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={
        <GuestGuard fallback={<Navigate to="/" replace />}><SignInPage /></GuestGuard>
      } />
      <Route path="/" element={
        <AuthGuard loading={<p>Checking session…</p>} fallback={<Navigate to="/sign-in" replace />}>
          <UsersPage />
        </AuthGuard>
      } />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
```

## 运行 {#run}

在两个终端中分别运行：

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

打开 `http://localhost:5173/`：

1. 自动重定向到 `/sign-in`。
2. 输入 `admin@example.com` 以及你在第 3 步中设置的种子密码。
3. 重定向到 `/` —— 渲染出用户列表。

## 留意类型流转 {#note-the-type-flow}

当你调用：

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` 的类型为 `User[] | undefined` —— 直接派生自共享契约。从共享的 `User` 接口中移除 `email`，列表中的 `u.email` 就会在类型检查时报错。恢复该字段并再次运行 Web 构建。

## 验证权限控制 {#verify-auth-gating}

将 `admin@example.com` 替换为非管理员用户；你会看到后端返回 `FORBIDDEN`，并在 `useQuery` Hook 中以 `error` 的形式呈现。对于没有会话的访客，`AuthGuard` 的后备渲染会通过 `Navigate` 跳转到 `/sign-in`。API 会独立强制校验角色权限。

## 提交更改 {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## 故障排查 {#troubleshooting}

| 现象 | 解决方法 |
| ------- | --- |
| CORS 错误 | 将两个客户端和 API 部署在同一源下，或为 HTTP 传输层的 `cors.origin` 配置 Web 应用的精确源地址。 |
| `data` 的类型被推断为 `unknown` | 检查 `apps/web` 中是否已安装 `@my-platform/api-contracts` |
| `useService` 未定义 | 检查 `<NetronProvider client={client}>` 是否包裹了 `<App>` |
| 登录成功但列表请求返回 401 | 认证管理器未附加令牌；检查 Provider 嵌套中 `AuthProvider` 的顺序 |
