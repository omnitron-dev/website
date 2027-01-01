---
sidebar_position: 5
id: "ja/tutorial/frontend"
slug: "/ja/docs/tutorial/frontend"
title: "4. フロントエンド"
description: "Vite + React + Prism + netron-react によるエンドツーエンドの型連携。"
locale: "ja"
canonicalId: "tutorial/frontend"
canonicalSha256: "cfe3cb18bdacab66"
---

# ステップ4 — フロントエンド {#step-4-frontend}

このステップの終わりには、コード生成を使わずにバックエンドのサービスコントラクトを利用してサインインとユーザー一覧の表示を行う React アプリが完成します。

## フロントエンドの雛形を作成する {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 依存関係を追加します（`@omnitron-dev/prism` にはピア依存関係として React 19 が必要である点に注意してください）：

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.45 @omnitron-dev/netron-react@0.4.45 @omnitron-dev/prism@0.4.45 react-router-dom@7
cd ../..
```

## サービス型を共有する {#share-the-service-types}

ワークスペースパッケージでアプリケーションのコントラクトを共有します。一覧ビューには各ユーザーの id、name、email が必要です。また、サインインのレスポンスには呼び出し元のロールも含まれます。

```bash
mkdir -p packages/api-contracts/src
```

`packages/api-contracts/package.json`:

```json
{
  "name":    "@my-platform/api-contracts",
  "type":    "module",
  "version": "1.0.0",
  "types":   "./src/index.d.ts",
  "private": true
}
```

`packages/api-contracts/src/index.d.ts`:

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

ワークスペースのルートから、両方のアプリに型定義を追加します。

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

`apps/api/` では、ステップ2のメソッドをそのまま維持し、共有コントラクトに対してクラスを検証します。

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 開発サーバーと API は異なるポートを使用します。`apps/web/vite.config.ts` の既存の `defineConfig` オブジェクトにこのフィールドを追加してください。ブラウザは Web オリジンへリクエストを送信し、Vite が Netron のパスをローカルサーバーへ転送します。

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

設定の上に `server` を宣言し、React プラグインと並べて `defineConfig({ plugins: [react()], server })` に含めます。[デプロイ](./06-deploy.md)では、本番用のパスを指定して `VITE_API_URL` を設定します。

## クライアント {#the-client}

`apps/web/src/client.ts`:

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

`apps/web/src/main.tsx`:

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

`apps/web/src/SignInPage.tsx`:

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

`apps/web/src/UsersPage.tsx`:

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

`apps/web/src/App.tsx`:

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

2つのターミナルで以下を実行します：

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

`http://localhost:5173/` を開きます：

1. `/sign-in` にリダイレクトされます。
2. `admin@example.com` と、ステップ3でシードしたパスワードを入力します。
3. `/` にリダイレクトされ、ユーザー一覧がレンダリングされます。

## 型の流れを確認する {#note-the-type-flow}

次のように呼び出すと：

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` は `User[] | undefined` となり、共有コントラクトから型付けされます。
共有の `User` インターフェースから `email` を削除すると、一覧の `u.email` で型チェックエラーが発生します。フィールドを元に戻して、Web のビルドを再実行してください。

## 認証ゲートを確認する {#verify-auth-gating}

`admin@example.com` を非管理者ユーザーに置き換えると、バックエンドから `FORBIDDEN` が返され、`useQuery` フックの `error` として表面化します。セッションを持たないビジターの場合は、`AuthGuard` のフォールバックが `Navigate` をレンダリングして `/sign-in` を開きます。API 側でもロールを独立して強制しています。

## コミット {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## トラブルシューティング {#troubleshooting}

| 症状 | 対処方法 |
| ---- | -------- |
| CORS エラー | クライアントと API の両方を同じオリジンから配信するか、HTTP トランスポートの `cors.origin` に Web アプリケーションの正確なオリジンを設定してください。 |
| `data` が `unknown` として型付けされる | `apps/web` に `@my-platform/api-contracts` がインストールされているか確認してください |
| `useService` が undefined になる | `<NetronProvider client={client}>` が `<App>` をラップしているか確認してください |
| サインインは成功するが一覧取得が 401 になる | 認証マネージャーがトークンを付与していません。プロバイダー内の `AuthProvider` の順序を確認してください |
