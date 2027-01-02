---
sidebar_position: 5
id: "uk/tutorial/frontend"
slug: "/uk/docs/tutorial/frontend"
title: "4. Фронтенд"
description: "Vite + React + Prism + netron-react із наскрізною типізацією."
locale: "uk"
canonicalId: "tutorial/frontend"
canonicalSha256: "4e0cc9c64bb70f84"
---

# Крок 4 — Фронтенд {#step-4-frontend}

У підсумку: React-застосунок, який виконує вхід і виводить список користувачів за допомогою контракту бекенд-сервісу — без генерації коду.

## Створення структури фронтенду {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — додайте залежності (зверніть увагу, що `@omnitron-dev/prism` вимагає React 19 як peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.48 @omnitron-dev/netron-react@0.4.48 @omnitron-dev/prism@0.4.48 react-router-dom@7
cd ../..
```

## Спільне використання типів сервісу {#share-the-service-types}

Винесіть контракти застосунку у спільний пакет робочого простору. Для подання списку потрібні id, ім'я та електронна пошта кожного користувача. Відповідь входу додатково містить ролі поточного користувача.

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

Додайте оголошення типів до обох застосунків із кореня робочого простору.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

В `apps/api/` залиште методи з кроку 2 та перевірте відповідність класу спільному контракту.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Сервер розробки Vite та API використовують різні порти. В `apps/web/vite.config.ts` додайте це поле до наявного об'єкта `defineConfig`. Браузер надсилає запити на origin вебінтерфейсу, а Vite перенаправляє шлях Netron до локального сервера.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Оголосіть `server` вище конфігурації та додайте його разом із плагіном React до `defineConfig({ plugins: [react()], server })`. У розділі [розгортання](./06-deploy.md) задається `VITE_API_URL` із продакшн-шляхом.

## Клієнт {#the-client}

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

## Провайдери {#providers}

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

## Сторінка входу {#sign-in-page}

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

## Сторінка списку користувачів {#users-list-page}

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

## Маршрути {#routes}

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

## Запуск {#run}

У двох терміналах:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Відкрийте `http://localhost:5173/`:

1. Відбудеться перенаправлення на `/sign-in`.
2. Введіть `admin@example.com` і пароль, який ви додали на кроці 3.
3. Відбудеться перенаправлення на `/` — відобразиться список користувачів.

## Зверніть увагу на потік типів {#note-the-type-flow}

Коли ви викликаєте:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` має тип `User[] | undefined` — визначений зі спільного контракту.
Видаліть `email` зі спільного інтерфейсу `User`, і `u.email` у списку не пройде перевірку типів. Відновіть це поле й знову запустіть збірку вебзастосунку.

## Перевірка обмеження доступу за автентифікацією {#verify-auth-gating}

Замініть `admin@example.com` на користувача без прав адміністратора; ви отримаєте `FORBIDDEN` від бекенду, який відобразиться як `error` у хуку `useQuery`. Для відвідувачів без сесії резервний компонент `AuthGuard` рендерить `Navigate`, щоб відкрити `/sign-in`. API перевіряє роль незалежно.

## Коміт {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Усунення несправностей {#troubleshooting}

| Симптом | Виправлення |
| ------- | --- |
| Помилка CORS | Обслуговуйте обидва клієнти та API з одного origin або налаштуйте `cors.origin` HTTP-транспорту для точного origin вебзастосунку. |
| `data` має тип `unknown` | Переконайтеся, що `@my-platform/api-contracts` встановлено в `apps/web` |
| `useService` має значення `undefined` | Перевірте, що `<NetronProvider client={client}>` обгортає `<App>` |
| Вхід успішний, але запит списку повертає 401 | Менеджер автентифікації не додає токен; використовуйте один спільний екземпляр `AuthenticationClient` між `NetronReactClient({ auth: { client: auth } })` та `<AuthProvider client={auth}>` |
