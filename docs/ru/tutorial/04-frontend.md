---
sidebar_position: 5
id: "ru/tutorial/frontend"
slug: "/ru/docs/tutorial/frontend"
title: "4. Фронтенд"
description: "Vite + React + Prism + netron-react со сквозной типизацией."
locale: "ru"
canonicalId: "tutorial/frontend"
canonicalSha256: "9148c11e81bef13f"
---

# Шаг 4 — Фронтенд {#step-4-frontend}

По завершении: React-приложение, которое выполняет вход и выводит список пользователей, используя контракт бэкенд-сервиса — без кодогенерации.

## Создание структуры фронтенда {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — добавьте зависимости (обратите внимание, что `@omnitron-dev/prism` требует React 19 в качестве peer-зависимости):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.46 @omnitron-dev/netron-react@0.4.46 @omnitron-dev/prism@0.4.46 react-router-dom@7
cd ../..
```

## Общие типы сервиса {#share-the-service-types}

Вынесите контракты приложения в общий пакет рабочего пространства. Для представления списка требуются идентификатор, имя и email каждого пользователя. Ответ при входе дополнительно содержит роли вызывающего пользователя.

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

Добавьте объявления типов в оба приложения из корневого каталога рабочего пространства.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

В `apps/api/` сохраните методы из шага 2 и сверьте класс с общим контрактом.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Сервер разработки Vite и API используют разные порты. В `apps/web/vite.config.ts` добавьте это поле в существующий объект `defineConfig`. Браузер отправляет запросы на адрес веб-приложения, а Vite перенаправляет путь Netron на локальный сервер.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Объявите `server` выше конфигурации и передайте его вместе с плагином React в `defineConfig({ plugins: [react()], server })`. На этапе [развёртывания](./06-deploy.md) для `VITE_API_URL` задаётся продакшен-путь.

## Клиент {#the-client}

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

## Провайдеры {#providers}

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

## Страница входа {#sign-in-page}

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

## Страница списка пользователей {#users-list-page}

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

## Маршруты {#routes}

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

В двух терминалах:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Откройте `http://localhost:5173/`:

1. Произойдёт перенаправление на `/sign-in`.
2. Введите `admin@example.com` и пароль, добавленный на шаге 3.
3. Произойдёт перенаправление на `/` — отобразится список пользователей.

## Обратите внимание на поток типов {#note-the-type-flow}

Когда вы вызываете:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` имеет тип `User[] | undefined` — типизация берётся из общего контракта. Удалите `email` из общего интерфейса `User`, и обращение к `u.email` в списке не пройдёт проверку типов. Верните поле на место и снова запустите сборку веб-приложения.

## Проверка контроля доступа {#verify-auth-gating}

Замените `admin@example.com` на пользователя без прав администратора; бэкенд вернёт `FORBIDDEN`, что проявится как `error` в хуке `useQuery`. Для посетителей без сессии резервный вариант `AuthGuard` рендерит `Navigate` для перехода на `/sign-in`. API проверяет роль независимо.

## Коммит {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Устранение неполадок {#troubleshooting}

| Симптом | Решение |
| ------- | ------- |
| Ошибка CORS | Раздавайте клиент и API с одного источника (origin) либо настройте `cors.origin` HTTP-транспорта на точный origin веб-приложения. |
| `data` имеет тип `unknown` | Убедитесь, что `@my-platform/api-contracts` установлен в `apps/web` |
| `useService` не определён (`undefined`) | Проверьте, что `<NetronProvider client={client}>` оборачивает `<App>` |
| Вход успешен, но запрос списка возвращает 401 | Менеджер аутентификации не прикрепляет токен; используйте один и тот же экземпляр `AuthenticationClient` для `NetronReactClient({ auth: { client: auth } })` и `<AuthProvider client={auth}>` |
