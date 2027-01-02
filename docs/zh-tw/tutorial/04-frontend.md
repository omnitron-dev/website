---
sidebar_position: 5
id: "zh-tw/tutorial/frontend"
slug: "/zh-tw/docs/tutorial/frontend"
title: "4. 前端應用"
description: "使用 Vite + React + Prism + netron-react 打造具備端對端型別的應用。"
locale: "zh-tw"
canonicalId: "tutorial/frontend"
canonicalSha256: "4e0cc9c64bb70f84"
---

# 步驟 4 — 前端應用 {#step-4-frontend}

完成後，您將擁有一個可直接利用後端服務合約進行登入與列出使用者的 React 應用程式——完全不需要程式碼產生器（codegen）。

## 建立前端專案鷹架 {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 新增相依套件（請注意 `@omnitron-dev/prism` 需要 React 19 作為 peer dependency）：

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.48 @omnitron-dev/netron-react@0.4.48 @omnitron-dev/prism@0.4.48 react-router-dom@7
cd ../..
```

## 共用服務型別 {#share-the-service-types}

在工作區套件中共用應用程式合約。清單檢視需要每位使用者的 id、name 與 email；登入回應則額外攜帶呼叫者的角色資訊。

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

從工作區根目錄將型別宣告加入兩個應用程式中。

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

在 `apps/api/` 中，保留步驟 2 的方法並依據共用合約檢查該類別。

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 開發伺服器與 API 使用不同的連接埠。在 `apps/web/vite.config.ts` 中，將此欄位加入現有的 `defineConfig` 物件。瀏覽器會將請求傳送至 Web 來源，再由 Vite 將 Netron 路徑轉發至本機伺服器。

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

在設定檔上方宣告 `server`，並將其與 React 外掛程式一同納入 `defineConfig({ plugins: [react()], server })`。[部署](./06-deploy.md)章節會設定正式環境路徑的 `VITE_API_URL`。

## 用戶端 {#the-client}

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

## Provider 設定 {#providers}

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

## 登入頁面 {#sign-in-page}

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

## 使用者清單頁面 {#users-list-page}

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

## 路由設定 {#routes}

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

## 執行 {#run}

在兩個終端機中分別執行：

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

開啟 `http://localhost:5173/`：

1. 自動導向至 `/sign-in`。
2. 輸入 `admin@example.com` 以及您在步驟 3 中植入的密碼。
3. 自動導向至 `/` — 畫面隨即渲染使用者清單。

## 留意型別流向 {#note-the-type-flow}

當您呼叫：

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` 的型別為 `User[] | undefined`——直接由共用合約推導而來。若從共用的 `User` 介面移除 `email`，清單中的 `u.email` 就會在型別檢查時失敗。將該欄位復原後，即可再次成功執行 Web 建置。

## 驗證權限控制 {#verify-auth-gating}

將 `admin@example.com` 替換為非管理員使用者；您將會看到後端回傳 `FORBIDDEN`，並以 `error` 的形式呈現在 `useQuery` hook 中。對於尚未登入的訪客，`AuthGuard` 的 fallback 會渲染 `Navigate` 並開啟 `/sign-in`。API 端亦會獨立強制驗證角色權限。

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## 疑難排解 {#troubleshooting}

| 狀況 | 解決方式 |
| ------- | --- |
| CORS 錯誤 | 將用戶端與 API 部署於同一個來源（origin），或在 HTTP 傳輸的 `cors.origin` 中設定 Web 應用程式的確切來源。 |
| `data` 的型別為 `unknown` | 確認 `apps/web` 中已安裝 `@my-platform/api-contracts` |
| `useService` 為 undefined | 檢查 `<NetronProvider client={client}>` 是否已包住 `<App>` |
| 登入成功但清單請求回傳 401 | 驗證管理員未附加 Token；請在 `NetronReactClient({ auth: { client: auth } })` 與 `<AuthProvider client={auth}>` 之間共用同一個 `AuthenticationClient` 實例 |
