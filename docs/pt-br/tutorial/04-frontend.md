---
sidebar_position: 5
id: "pt-br/tutorial/frontend"
slug: "/pt-br/docs/tutorial/frontend"
title: "4. Interface frontend"
description: "Vite + React + Prism + netron-react com tipagem de ponta a ponta."
locale: "pt-br"
canonicalId: "tutorial/frontend"
canonicalSha256: "ce989d076ed5ddf2"
---

# Passo 4 — Interface frontend {#step-4-frontend}

Ao final: uma aplicação React que faz login e lista usuários usando o
contrato de serviço do backend — sem geração de código.

## Crie a estrutura inicial do frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — adicione as dependências (observe que `@omnitron-dev/prism` requer
React 19 como peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.47 @omnitron-dev/netron-react@0.4.47 @omnitron-dev/prism@0.4.47 react-router-dom@7
cd ../..
```

## Compartilhe os tipos do serviço {#share-the-service-types}

Compartilhe os contratos da aplicação em um pacote do workspace. A visualização de lista precisa do id, nome e e-mail de cada usuário. A resposta de login carrega adicionalmente os papéis (roles) do chamador.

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

Adicione as declarações de tipo às duas aplicações a partir da raiz do workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Em `apps/api/`, mantenha os métodos do passo 2 e verifique a classe em relação ao contrato compartilhado.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

O servidor de desenvolvimento do Vite e a API usam portas diferentes. Em
`apps/web/vite.config.ts`, adicione este campo ao objeto `defineConfig`
existente. O navegador envia requisições para a origem da web e o Vite encaminha
o caminho do Netron para o servidor local.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Declare `server` acima da configuração e inclua-o junto com o
plugin do React em `defineConfig({ plugins: [react()], server })`. A
[implantação](./06-deploy.md) define `VITE_API_URL` com o caminho de produção.

## O cliente {#the-client}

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

## Provedores {#providers}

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

## Página de login {#sign-in-page}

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

## Página de listagem de usuários {#users-list-page}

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

## Rotas {#routes}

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

## Execute {#run}

Em dois terminais:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Abra `http://localhost:5173/`:

1. Redirecionado para `/sign-in`.
2. Digite `admin@example.com` e a senha que você cadastrou no passo 3.
3. Redirecionado para `/` — a lista de usuários é renderizada.

## Observe o fluxo de tipos {#note-the-type-flow}

Quando você chama:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` tem o tipo `User[] | undefined` — tipado a partir do contrato compartilhado.
Remova `email` da interface `User` compartilhada e `u.email` na lista
falhará na verificação de tipos. Restaure o campo e execute a compilação da web novamente.

## Verifique o controle de autenticação {#verify-auth-gating}

Substitua `admin@example.com` por um usuário não administrador; você verá
`FORBIDDEN` vindo do backend, exibido como `error` no
hook `useQuery`. Para visitantes sem sessão, o fallback de `AuthGuard` renderiza
`Navigate` para abrir `/sign-in`. A API impõe o papel de forma independente.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Solução de problemas {#troubleshooting}

| Sintoma | Correção |
| ------- | -------- |
| Erro de CORS | Sirva os clientes e a API a partir da mesma origem ou configure `cors.origin` do transporte HTTP para a origem exata da aplicação web. |
| `data` tipado como `unknown` | Verifique se `@my-platform/api-contracts` está instalado em `apps/web` |
| `useService` indefinido | Verifique se `<NetronProvider client={client}>` envolve `<App>` |
| Login tem sucesso, mas listagem retorna 401 | Gerenciador de autenticação não está anexando o token; compartilhe uma única instância de `AuthenticationClient` entre `NetronReactClient({ auth: { client: auth } })` e `<AuthProvider client={auth}>` |
