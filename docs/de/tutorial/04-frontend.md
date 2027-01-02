---
sidebar_position: 5
id: "de/tutorial/frontend"
slug: "/de/docs/tutorial/frontend"
title: "4. Frontend-Anwendung"
description: "Vite + React + Prism + netron-react mit durchgängiger Ende-zu-Ende-Typisierung."
locale: "de"
canonicalId: "tutorial/frontend"
canonicalSha256: "f8e19a59773af08c"
---

# Schritt 4 — Frontend {#step-4-frontend}

Am Ende dieses Schritts entsteht eine React-App, die sich anmeldet und Benutzer anhand des Backend-Service-Vertrags auflistet – ganz ohne Code-Generierung.

## Grundgerüst für das Frontend erstellen {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` – Abhängigkeiten hinzufügen (beachten Sie, dass `@omnitron-dev/prism` React 19 als Peer-Dependency voraussetzt):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.49 @omnitron-dev/netron-react@0.4.49 @omnitron-dev/prism@0.4.49 react-router-dom@7
cd ../..
```

## Service-Typen gemeinsam nutzen {#share-the-service-types}

Teilen Sie die Anwendungsverträge in einem Workspace-Paket. Die Listenansicht benötigt die ID, den Namen und die E-Mail-Adresse jedes Benutzers. Die Sign-in-Antwort enthält zusätzlich die Rollen des Aufrufers.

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

Fügen Sie die Typdeklarationen vom Workspace-Stammverzeichnis aus zu beiden Apps hinzu.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Behalten Sie in `apps/api/` die Methoden aus Schritt 2 bei und prüfen Sie die Klasse gegen den gemeinsam genutzten Vertrag.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Der Vite-Entwicklungsserver und die API nutzen unterschiedliche Ports. Fügen Sie in `apps/web/vite.config.ts` dieses Feld zum bestehenden `defineConfig`-Objekt hinzu. Der Browser sendet Anfragen an den Web-Origin, und Vite leitet den Netron-Pfad an den lokalen Server weiter.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Deklarieren Sie `server` oberhalb der Konfiguration und binden Sie es neben dem React-Plugin in `defineConfig({ plugins: [react()], server })` ein. Im [Deployment](./06-deploy.md) wird `VITE_API_URL` mit dem Produktionspfad gesetzt.

## Der Client {#the-client}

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

## Provider {#providers}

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

## Anmeldeseite {#sign-in-page}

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

## Benutzerlisten-Seite {#users-list-page}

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

## Routen {#routes}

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

## Ausführen {#run}

In zwei Terminals:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Öffnen Sie `http://localhost:5173/`:

1. Weiterleitung zu `/sign-in`.
2. Geben Sie `admin@example.com` und das Passwort ein, das Sie in Schritt 3 angelegt haben.
3. Weiterleitung zu `/` – die Benutzerliste wird gerendert.

## Den Typfluss beachten {#note-the-type-flow}

Wenn Sie Folgendes aufrufen:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` hat den Typ `User[] | undefined` – typisiert aus dem gemeinsam genutzten Vertrag. Wenn Sie `email` aus dem gemeinsamen `User`-Interface entfernen, schlägt die Typprüfung für `u.email` in der Liste fehl. Stellen Sie das Feld wieder her und führen Sie den Web-Build erneut aus.

## Authentifizierungsprüfung testen {#verify-auth-gating}

Ersetzen Sie `admin@example.com` durch einen Benutzer ohne Admin-Rechte; Sie erhalten `FORBIDDEN` vom Backend, was als `error` im `useQuery`-Hook bereitgestellt wird. Bei Besuchern ohne Sitzung rendert der Fallback von `AuthGuard` `Navigate`, um `/sign-in` zu öffnen. Die API erzwingt die Rolle unabhängig davon.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Fehlerbehebung {#troubleshooting}

| Symptom | Lösung |
| ------- | ------ |
| CORS-Fehler | Stellen Sie beide Clients und die API über denselben Origin bereit oder konfigurieren Sie `cors.origin` des HTTP-Transports exakt für den Origin der Web-Anwendung. |
| `data` als `unknown` typisiert | Prüfen Sie, ob `@my-platform/api-contracts` in `apps/web` installiert ist |
| `useService` ist `undefined` | Prüfen Sie, ob `<NetronProvider client={client}>` `<App>` umschließt |
| Anmeldung erfolgreich, aber Liste gibt 401 zurück | Der Auth-Manager hängt kein Token an; teilen Sie eine gemeinsame `AuthenticationClient`-Instanz zwischen `NetronReactClient({ auth: { client: auth } })` und `<AuthProvider client={auth}>` |
