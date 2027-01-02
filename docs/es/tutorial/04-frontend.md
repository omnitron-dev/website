---
sidebar_position: 5
id: "es/tutorial/frontend"
slug: "/es/docs/tutorial/frontend"
title: "4. Interfaz frontend"
description: "Vite + React + Prism + netron-react con tipado de extremo a extremo."
locale: "es"
canonicalId: "tutorial/frontend"
canonicalSha256: "ce989d076ed5ddf2"
---

# Paso 4 — Interfaz frontend {#step-4-frontend}

Al finalizar: una aplicación React que inicia sesión y lista usuarios utilizando el contrato del servicio backend — sin generación de código.

## Crear la estructura del frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — agrega las dependencias (ten en cuenta que `@omnitron-dev/prism` requiere React 19 como dependencia peer):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.47 @omnitron-dev/netron-react@0.4.47 @omnitron-dev/prism@0.4.47 react-router-dom@7
cd ../..
```

## Compartir los tipos del servicio {#share-the-service-types}

Comparte los contratos de la aplicación en un paquete del espacio de trabajo. La vista de lista necesita el id, nombre y correo electrónico de cada usuario. La respuesta de inicio de sesión incluye adicionalmente los roles del usuario que realiza la llamada.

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

Agrega las declaraciones de tipos a ambas aplicaciones desde la raíz del espacio de trabajo.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

En `apps/api/`, mantén los métodos del paso 2 y verifica la clase contra el contrato compartido.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

El servidor de desarrollo de Vite y la API usan puertos diferentes. En `apps/web/vite.config.ts`, agrega este campo al objeto `defineConfig` existente. El navegador envía solicitudes al origen web y Vite reenvía la ruta de Netron al servidor local.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Declara `server` encima de la configuración e inclúyelo junto al plugin de React en `defineConfig({ plugins: [react()], server })`. El paso de [despliegue](./06-deploy.md) define `VITE_API_URL` con la ruta de producción.

## El cliente {#the-client}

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

## Proveedores {#providers}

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

## Página de inicio de sesión {#sign-in-page}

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

## Página de lista de usuarios {#users-list-page}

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

## Rutas {#routes}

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

## Ejecutar {#run}

En dos terminales:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Abre `http://localhost:5173/`:

1. Redirigido a `/sign-in`.
2. Ingresa `admin@example.com` y la contraseña que sembraste en el paso 3.
3. Redirigido a `/` — se renderiza la lista de usuarios.

## Observa el flujo de tipos {#note-the-type-flow}

Cuando llamas a:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` es `User[] | undefined` — tipado a partir del contrato compartido. Elimina `email` de la interfaz compartida `User` y `u.email` en la lista fallará en la verificación de tipos. Restaura el campo y ejecuta nuevamente la compilación web.

## Verificar el control de acceso {#verify-auth-gating}

Reemplaza `admin@example.com` por un usuario sin privilegios de administrador; verás `FORBIDDEN` desde el backend, expuesto como `error` en el hook `useQuery`. Para los visitantes sin sesión, el fallback de `AuthGuard` renderiza `Navigate` para abrir `/sign-in`. La API aplica el rol de forma independiente.

## Hacer commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Solución de problemas {#troubleshooting}

| Síntoma | Solución |
| ------- | -------- |
| Error de CORS | Sirve tanto los clientes como la API desde un único origen o configura `cors.origin` del transporte HTTP para el origen exacto de la aplicación web. |
| `data` tipado como `unknown` | Verifica que `@my-platform/api-contracts` esté instalado en `apps/web` |
| `useService` indefinido | Verifica que `<NetronProvider client={client}>` envuelva a `<App>` |
| El inicio de sesión tiene éxito pero la lista devuelve 401 | El gestor de autenticación no adjunta el token; comparte una única instancia de `AuthenticationClient` entre `NetronReactClient({ auth: { client: auth } })` y `<AuthProvider client={auth}>` |
