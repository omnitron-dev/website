---
sidebar_position: 5
id: "ko/tutorial/frontend"
slug: "/ko/docs/tutorial/frontend"
title: "4. 프론트엔드"
description: "종단 간 타입을 공유하는 Vite + React + Prism + netron-react 구성입니다."
locale: "ko"
canonicalId: "tutorial/frontend"
canonicalSha256: "9148c11e81bef13f"
---

# 4단계 — 프론트엔드 {#step-4-frontend}

이 단계를 완료하면 코드 생성(codegen) 없이 백엔드 서비스 계약을 그대로 사용해 로그인하고 사용자 목록을 조회하는 React 앱이 완성됩니다.

## 프론트엔드 스캐폴딩 {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 의존성을 추가합니다(`@omnitron-dev/prism`은 피어 의존성으로 React 19가 필요합니다):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.46 @omnitron-dev/netron-react@0.4.46 @omnitron-dev/prism@0.4.46 react-router-dom@7
cd ../..
```

## 서비스 타입 공유 {#share-the-service-types}

워크스페이스 패키지에서 애플리케이션 계약을 공유합니다. 목록 뷰에는 각 사용자의 id, name, email이 필요합니다. 로그인 응답에는 추가로 호출자의 역할(roles)이 포함됩니다.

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

워크스페이스 루트에서 두 앱 모두에 타입 선언 패키지를 추가합니다.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

`apps/api/`에서는 2단계에서 구현한 메서드를 유지하고, 공유 계약과 클래스가 일치하는지 확인합니다.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 개발 서버와 API는 서로 다른 포트를 사용합니다. `apps/web/vite.config.ts`의 기존 `defineConfig` 객체에 다음 필드를 추가하세요. 브라우저는 웹 오리진으로 요청을 보내고, Vite가 Netron 경로를 로컬 서버로 전달합니다.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

설정 위쪽에 `server`를 선언하고 `defineConfig({ plugins: [react()], server })`에 React 플러그인과 함께 포함하세요. [배포](./06-deploy.md) 단계에서는 프로덕션 경로를 사용해 `VITE_API_URL`을 설정합니다.

## 클라이언트 {#the-client}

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

## 프로바이더 {#providers}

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

## 로그인 페이지 {#sign-in-page}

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

## 사용자 목록 페이지 {#users-list-page}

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

## 라우트 {#routes}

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

## 실행 {#run}

두 개의 터미널에서 실행합니다:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

`http://localhost:5173/`을 엽니다:

1. `/sign-in`으로 리다이렉트됩니다.
2. `admin@example.com`과 3단계에서 시드한 비밀번호를 입력합니다.
3. `/`로 리다이렉트되며 사용자 목록이 렌더링됩니다.

## 타입 흐름 확인 {#note-the-type-flow}

다음 코드를 호출할 때:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data`는 공유 계약으로부터 타입이 추론된 `User[] | undefined`입니다. 공유 `User` 인터페이스에서 `email`을 제거하면 목록의 `u.email`에서 타입 검사 오류가 발생합니다. 필드를 다시 복원하고 웹 빌드를 다시 실행해 보세요.

## 인증 접근 제어 확인 {#verify-auth-gating}

`admin@example.com` 대신 일반 사용자(non-admin)로 로그인하면 백엔드에서 `FORBIDDEN`을 반환하며, 이는 `useQuery` 훅의 `error`로 표시됩니다. 세션이 없는 방문자의 경우 `AuthGuard`의 fallback이 `/sign-in`으로 이동하는 `Navigate`를 렌더링합니다. API는 이와 독립적으로 역할을 검증합니다.

## 커밋 {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## 문제 해결 {#troubleshooting}

| 증상 | 해결 방법 |
| ------- | --- |
| CORS 오류 | 클라이언트와 API를 단일 오리진에서 제공하거나, HTTP 전송 계층의 `cors.origin`을 웹 애플리케이션의 정확한 오리진으로 설정하세요. |
| `data`가 `unknown` 타입으로 추론됨 | `apps/web`에 `@my-platform/api-contracts`가 설치되어 있는지 확인하세요 |
| `useService`가 `undefined`임 | `<NetronProvider client={client}>`가 `<App>`을 감싸고 있는지 확인하세요 |
| 로그인은 성공하지만 목록 조회에서 401 발생 | 인증 매니저가 토큰을 첨부하지 않고 있습니다. `NetronReactClient({ auth: { client: auth } })`와 `<AuthProvider client={auth}>` 간에 동일한 `AuthenticationClient` 인스턴스를 공유하세요 |
