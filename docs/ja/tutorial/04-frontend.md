---
sidebar_position: 5
id: "ja/tutorial/frontend"
slug: "/ja/docs/tutorial/frontend"
title: "4. フロントエンド"
description: "Vite + React + Prism + netron-react を用いたエンドツーエンドの型連携を構築します。"
locale: "ja"
canonicalId: "tutorial/frontend"
canonicalSha256: "2855a054543e942d"
---

# ステップ 4 — フロントエンド {#step-4-frontend}

最終的には、コード生成なしでバックエンドのサービスコントラクトを使ってサインインし、ユーザー一覧を表示する React アプリが完成します。

## フロントエンドの足場を作成する {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 依存関係を追加します：

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.43 @omnitron-dev/netron-react@0.4.43 @omnitron-dev/prism@0.4.43 react-router-dom@7
cd ../..
```

## サービスの型を共有する {#share-the-service-types}

アプリケーションのコントラクトをワークスペースパッケージで共有します。一覧画面には各ユーザーの id、name、email が必要です。サインインのレスポンスには、さらに呼び出し元のロール情報も含まれます。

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

ワークスペースルートから、両方のアプリに型定義を追加します。

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

`apps/api/` では、ステップ 2 のメソッドを維持しつつ、共有コントラクトに対してクラスを検証します。

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 開発サーバーと API は異なるポートを使用します。`apps/web/vite.config.ts` の既存の `defineConfig` オブジェクトにこのフィールドを追加してください。ブラウザが Web オリジンにリクエストを送信すると、Vite が Netron のパスをローカルサーバーに転送します。

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

設定の前に `server` を宣言し、`defineConfig({ plugins: [react()], server })` の中で React プラグインと並べて含めます。[デプロイ](./06-deploy.md)では本番環境のパスとして `VITE_API_URL` を設定します。

## クライアント {#the-client}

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

## プロバイダー {#providers}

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

## サインインページ {#sign-in-page}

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

## ユーザー一覧ページ {#users-list-page}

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

## ルーティング {#routes}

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

## 実行する {#run}

2つのターミナルで実行します：

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

`http://localhost:5173/` を開きます：

1. `/sign-in` にリダイレクトされます。
2. `admin@example.com` とステップ 3 でシードしたパスワードを入力します。
3. `/` にリダイレクトされ、ユーザー一覧が表示されます。

## 型の流れを確認する {#note-the-type-flow}

次のように呼び出すと：

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` は共有コントラクトから型付けされた `User[] | undefined` になります。共有の `User` インターフェースから `email` を削除すると、一覧内の `u.email` で型チェックエラーが発生します。フィールドを元に戻し、Web ビルドを再度実行してください。

## 認証ゲートを検証する {#verify-auth-gating}

`admin@example.com` を非管理者ユーザーに置き換えると、バックエンドから `FORBIDDEN` が返され、`useQuery` フックの `error` として表示されます。セッションを持たないビジターの場合、`AuthGuard` のフォールバックが `Navigate` をレンダリングして `/sign-in` を開きます。API 側でもロールの強制が独立して行われます。

## コミット {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## トラブルシューティング {#troubleshooting}

| 症状 | 対処法 |
| ------- | --- |
| CORS エラー | クライアントと API を単一オリジンから配信するか、HTTP トランスポートの `cors.origin` に Web アプリケーションの正確なオリジンを設定してください。 |
| `data` の型が `unknown` になる | `@my-platform/api-contracts` が `apps/web` にインストールされているか確認してください |
| `useService` が `undefined` になる | `<NetronProvider client={client}>` が `<App>` をラップしているか確認してください |
| サインインは成功するが一覧取得で 401 が返る | 認証マネージャーがトークンを付与できていません。プロバイダー内の `AuthProvider` の順序を確認してください |
