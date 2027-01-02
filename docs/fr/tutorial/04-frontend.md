---
sidebar_position: 5
id: "fr/tutorial/frontend"
slug: "/fr/docs/tutorial/frontend"
title: "4. Interface frontend"
description: "Vite + React + Prism + netron-react avec typage de bout en bout."
locale: "fr"
canonicalId: "tutorial/frontend"
canonicalSha256: "e51350e06dfd1365"
---

# Étape 4 — Interface frontend {#step-4-frontend}

À l'issue de cette étape : une application React qui connecte les utilisateurs et
en affiche la liste en utilisant le contrat de service backend — sans génération
de code.

## Initialiser le frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — ajoutez les dépendances (notez que `@omnitron-dev/prism`
requiert React 19 comme dépendance paire) :

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.51 @omnitron-dev/netron-react@0.4.51 @omnitron-dev/prism@0.4.51 react-router-dom@7
cd ../..
```

## Partager les types de service {#share-the-service-types}

Partagez les contrats de l'application dans un paquet du workspace. La vue de
liste a besoin de l'identifiant (`id`), du nom (`name`) et de l'adresse e-mail
(`email`) de chaque utilisateur. La réponse de connexion transporte en plus les
rôles de l'appelant.

```bash
mkdir -p packages/api-contracts/src
```

`packages/api-contracts/package.json` :

```json
{
  "name":    "@my-platform/api-contracts",
  "type":    "module",
  "version": "1.0.0",
  "types":   "./src/index.d.ts",
  "private": true
}
```

`packages/api-contracts/src/index.d.ts` :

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

Ajoutez les déclarations de types aux deux applications depuis la racine du
workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Dans `apps/api/`, conservez les méthodes de l'étape 2 et vérifiez la classe par
rapport au contrat partagé.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Le serveur de développement Vite et l'API utilisent des ports différents. Dans
`apps/web/vite.config.ts`, ajoutez ce champ à l'objet `defineConfig` existant.
Le navigateur envoie les requêtes vers l'origine web et Vite transmet le chemin
Netron au serveur local.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Déclarez `server` au-dessus de la configuration et incluez-le aux côtés du
plugin React dans `defineConfig({ plugins: [react()], server })`. Le
[déploiement](./06-deploy.md) définit `VITE_API_URL` avec le chemin de
production.

## Le client {#the-client}

`apps/web/src/client.ts` :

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

## Fournisseurs (Providers) {#providers}

`apps/web/src/main.tsx` :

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

## Page de connexion {#sign-in-page}

`apps/web/src/SignInPage.tsx` :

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

## Page de liste des utilisateurs {#users-list-page}

`apps/web/src/UsersPage.tsx` :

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

`apps/web/src/App.tsx` :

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

## Exécution {#run}

Dans deux terminaux :

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Ouvrez `http://localhost:5173/` :

1. Vous êtes redirigé vers `/sign-in`.
2. Saisissez `admin@example.com` et le mot de passe initialisé à l'étape 3.
3. Vous êtes redirigé vers `/` — la liste des utilisateurs s'affiche.

## Observer le flux des types {#note-the-type-flow}

Lorsque vous appelez :

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` est typé `User[] | undefined` — déduit du contrat partagé. Supprimez
`email` de l'interface partagée `User` et `u.email` dans la liste échouera à la
vérification de types. Restaurez le champ et relancez le build web.

## Vérifier le contrôle d'accès {#verify-auth-gating}

Remplacez `admin@example.com` par un utilisateur non administrateur ; le backend
renverra `FORBIDDEN`, remonté sous forme d'`error` dans le hook `useQuery`. Pour
les visiteurs sans session, le composant de repli de `AuthGuard` rend `Navigate`
pour ouvrir `/sign-in`. L'API applique le contrôle du rôle indépendamment.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Dépannage {#troubleshooting}

| Symptôme | Solution |
| -------- | -------- |
| Erreur CORS | Servez les clients et l'API depuis une même origine ou configurez `cors.origin` du transport HTTP avec l'origine exacte de l'application web. |
| `data` typé comme `unknown` | Vérifiez que `@my-platform/api-contracts` est installé dans `apps/web` |
| `useService` non défini | Vérifiez que `<NetronProvider client={client}>` enveloppe `<App>` |
| La connexion réussit mais la liste renvoie 401 | Le gestionnaire d'authentification n'attache pas le jeton ; partagez une seule instance `AuthenticationClient` entre `NetronReactClient({ auth: { client: auth } })` et `<AuthProvider client={auth}>` |
