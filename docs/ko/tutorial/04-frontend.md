---
sidebar_position: 5
id: "ko/tutorial/frontend"
slug: "/ko/docs/tutorial/frontend"
title: "4. 프론트엔드"
description: "엔드 투 엔드 타입을 지원하는 Vite + React + Prism + netron-react."
locale: "ko"
canonicalId: "tutorial/frontend"
canonicalSha256: "cfe3cb18bdacab66"
---

# 4단계 — 프론트엔드 {#step-4-frontend}

목표: 코드 생성(codegen) 없이 백엔드 서비스 계약을 사용하여 로그인하고 사용자 목록을 조회하는 React 앱을 구축합니다.

## 프론트엔드 스캐폴딩 {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — 의존성을 추가합니다(`@omnitron-dev/prism`은 피어 의존성으로 React 19를 요구합니다):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.45 @omnitron-dev/netron-react@0.4.45 @omnitron-dev/prism@0.4.45 react-router-dom@7
cd ../..
```

## 서비스 타입 공유 {#share-the-service-types}

워크스페이스 패키지에서 애플리케이션 계약을 공유합니다. 목록 뷰에는 각 사용자의 ID, 이름 및 이메일이 필요합니다. 로그인 응답에는 호출자의 역할도 추가로 포함됩니다.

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

워크스페이스 루트에서 두 앱 모두에 타입 선언을 추가합니다.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

`apps/api/`에서 2단계의 메서드를 유지하고 공유 계약에 대해 클래스를 검사합니다.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite 개발 서버와 API는 서로 다른 포트를 사용합니다. `apps/web/vite.config.ts`의 기존 `defineConfig` 객체에 이 필드를 추가하세요. 브라우저는 웹 오리진으로 요청을 보내고, Vite는 Netron 경로를 로컬 서버로 전달합니다.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

구성 위쪽에 `server`를 선언하고 `defineConfig({ plugins: [react()], server })`에서 React 플러그인과 함께 포함합니다. [배포](./06-deploy.md) 단계에서 프로덕션 경로와 함께 `VITE_API_URL`을 설정합니다.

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

두 개의 터미널에서 각각 실행합니다:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

`http://localhost:5173/`을 엽니다:

1. `/sign-in`으로 리디렉션됩니다.
2. `admin@example.com`과 3단계에서 시드한 비밀번호를 입력합니다.
3. `/`로 리디렉션되며 사용자 목록이 렌더링됩니다.

## 타입 흐름 확인 {#note-the-type-flow}

다음 코드를 호출할 때:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data`는 공유 계약으로부터 타입이 지정된 `User[] | undefined`입니다. 공유 `User` 인터페이스에서 `email`을 제거하면 목록의 `u.email`에서 타입 검사가 실패합니다. 해당 필드를 복원하고 웹 빌드를 다시 실행하세요.

## 인증 게이팅 검증 {#verify-auth-gating}

`admin@example.com` 대신 관리자가 아닌 사용자로 로그인해 보면 백엔드에서 반환한 `FORBIDDEN`이 `useQuery` 훅의 `error`로 표시됩니다. 세션이 없는 방문자의 경우 `AuthGuard` 폴백이 `Navigate`를 렌더링하여 `/sign-in`으로 이동합니다. API는 역할을 독립적으로 검증합니다.

## 커밋 {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## 문제 해결 {#troubleshooting}

| 증상 | 해결 방법 |
| ---- | -------- |
| CORS 오류 | 클라이언트와 API를 동일한 오리진에서 제공하거나 HTTP 트랜스포트의 `cors.origin`을 웹 애플리케이션의 정확한 오리진으로 구성하세요. |
| `data`가 `unknown` 타입으로 추론됨 | `apps/web`에 `@my-platform/api-contracts`가 설치되어 있는지 확인하세요. |
| `useService`가 undefined임 | `<NetronProvider client={client}>`가 `<App>`을 감싸고 있는지 확인하세요. |
| 로그인은 성공하지만 목록 조회 시 401 발생 | 인증 매니저가 토큰을 첨부하지 않고 있습니다. 프로바이더 내 `AuthProvider` 순서를 확인하세요. |
