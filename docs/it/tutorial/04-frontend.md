---
sidebar_position: 5
id: "it/tutorial/frontend"
slug: "/it/docs/tutorial/frontend"
title: "4. Interfaccia frontend"
description: "Vite + React + Prism + netron-react con tipi end-to-end."
locale: "it"
canonicalId: "tutorial/frontend"
canonicalSha256: "e51350e06dfd1365"
---

# Passaggio 4 — Frontend {#step-4-frontend}

Al termine: un'app React che effettua l'accesso ed elenca gli utenti usando il
contratto del servizio backend — senza generazione di codice.

## Inizializza il frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — aggiungi le dipendenze (nota che `@omnitron-dev/prism` richiede
React 19 come dipendenza peer):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.51 @omnitron-dev/netron-react@0.4.51 @omnitron-dev/prism@0.4.51 react-router-dom@7
cd ../..
```

## Condividi i tipi del servizio {#share-the-service-types}

Condividi i contratti dell'applicazione in un pacchetto del workspace. La vista elenco necessita dell'id, del nome e dell'email di ciascun utente. La risposta di accesso trasporta inoltre i ruoli del chiamante.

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

Aggiungi le dichiarazioni di tipo a entrambe le app dalla root del workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

In `apps/api/`, mantieni i metodi del passaggio 2 e verifica la classe rispetto al contratto condiviso.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Il server di sviluppo Vite e l'API usano porte diverse. In
`apps/web/vite.config.ts`, aggiungi questo campo all'oggetto `defineConfig`
esistente. Il browser invia le richieste all'origine web e Vite inoltra
il percorso Netron al server locale.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Dichiara `server` sopra la configurazione e includilo insieme al
plugin React in `defineConfig({ plugins: [react()], server })`. La
[distribuzione](./06-deploy.md) imposta `VITE_API_URL` con il percorso di produzione.

## Il client {#the-client}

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

## Pagina di accesso {#sign-in-page}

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

## Pagina elenco utenti {#users-list-page}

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

## Rotte {#routes}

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

## Esecuzione {#run}

In due terminali:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Apri `http://localhost:5173/`:

1. Reindirizzamento a `/sign-in`.
2. Inserisci `admin@example.com` e la password inserita con il seed nel passaggio 3.
3. Reindirizzamento a `/` — l'elenco utenti viene renderizzato.

## Nota sul flusso dei tipi {#note-the-type-flow}

Quando chiami:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` è di tipo `User[] | undefined` — tipizzato dal contratto condiviso.
Rimuovi `email` dall'interfaccia `User` condivisa e `u.email` nell'elenco
non supererà il controllo dei tipi. Ripristina il campo ed esegui di nuovo la build web.

## Verifica il controllo di autorizzazione {#verify-auth-gating}

Sostituisci `admin@example.com` con un utente non amministratore; vedrai
`FORBIDDEN` dal backend, esposto come `error` nell'hook
`useQuery`. Per i visitatori senza sessione, il fallback di `AuthGuard` renderizza
`Navigate` per aprire `/sign-in`. L'API applica il ruolo in modo indipendente.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Risoluzione dei problemi {#troubleshooting}

| Sintomo | Soluzione |
| ------- | --- |
| Errore CORS | Servi sia i client che l'API da una sola origine oppure configura `cors.origin` del trasporto HTTP con l'origine esatta dell'applicazione web. |
| `data` tipizzato come `unknown` | Verifica che `@my-platform/api-contracts` sia installato in `apps/web` |
| `useService` undefined | Controlla che `<NetronProvider client={client}>` racchiuda `<App>` |
| L'accesso riesce ma l'elenco restituisce 401 | Il gestore auth non allega il token; condividi una sola istanza di `AuthenticationClient` tra `NetronReactClient({ auth: { client: auth } })` e `<AuthProvider client={auth}>` |
