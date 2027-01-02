---
id: "tutorial/frontend"
slug: "/docs/tutorial/frontend"
sidebar_position: 5
title: 4. Frontend
description: Vite + React + Prism + netron-react with end-to-end types.
---

# Step 4 — Frontend

By the end: a React app that signs in and lists users using the
backend service contract — no codegen.

## Scaffold the frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — add deps (note that `@omnitron-dev/prism` requires
React 19 as a peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.51 @omnitron-dev/netron-react@0.4.51 @omnitron-dev/prism@0.4.51 react-router-dom@7
cd ../..
```

## Share the service types {#share-the-service-types}

Share the application contracts in a workspace package. The list view needs each user's id, name and email. The sign-in response additionally carries the caller's roles.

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

Add the type declarations to both apps from the workspace root.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

In `apps/api/`, keep the methods from step 2 and check the class against the shared contract.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

The Vite development server and the API use different ports. In
`apps/web/vite.config.ts`, add this field to the existing `defineConfig`
object. The browser sends requests to the web origin and Vite forwards
the Netron path to the local server.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Declare `server` above the configuration and include it alongside the
React plugin in `defineConfig({ plugins: [react()], server })`. The
[deployment](./06-deploy.md) sets `VITE_API_URL` with the production path.

## The client {#the-client}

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

## Providers {#providers}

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

## Sign-in page {#sign-in-page}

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

## Users list page {#users-list-page}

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

## Routes {#routes}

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

## Run {#run}

In two terminals:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Open `http://localhost:5173/`:

1. Redirected to `/sign-in`.
2. Enter `admin@example.com` and the password you seeded in step 3.
3. Redirected to `/` — users list renders.

## Note the type flow {#note-the-type-flow}

When you call:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` is `User[] | undefined` — typed from the shared contract.
Remove `email` from the shared `User` interface and `u.email` in the list
will fail type checking. Restore the field and run the web build again.

## Verify auth gating {#verify-auth-gating}

Replace `admin@example.com` with a non-admin user; you'll see
`FORBIDDEN` from the backend, surfaced as `error` in the
`useQuery` hook. For visitors without a session, the `AuthGuard` fallback renders
`Navigate` to open `/sign-in`. The API enforces the role independently.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Troubleshooting {#troubleshooting}

| Symptom | Fix |
| ------- | --- |
| CORS error | Serve both clients and API from one origin or configure the HTTP transport's `cors.origin` for the web application's exact origin. |
| `data` typed as `unknown` | Verify `@my-platform/api-contracts` is installed in `apps/web` |
| `useService` undefined | Check `<NetronProvider client={client}>` wraps `<App>` |
| Sign-in succeeds but list 401s | Auth manager not attaching token; share one `AuthenticationClient` instance between `NetronReactClient({ auth: { client: auth } })` and `<AuthProvider client={auth}>` |
