---
sidebar_position: 5
id: "tr/tutorial/frontend"
slug: "/tr/docs/tutorial/frontend"
title: "4. Ön Yüz"
description: "Uçtan uca tiplerle Vite + React + Prism + netron-react."
locale: "tr"
canonicalId: "tutorial/frontend"
canonicalSha256: "a22bb40beaef220c"
---

# Adım 4 — Ön Yüz {#step-4-frontend}

Sonunda: arka uç servis sözleşmesini kullanarak oturum açan ve kullanıcıları
listeleyen bir React uygulaması — kod üretimi (codegen) olmadan.

## Ön yüz iskelesini oluşturun {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — bağımlılıkları ekleyin:

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.39 @omnitron-dev/netron-react@0.4.39 @omnitron-dev/prism@0.4.39 react-router-dom@7
cd ../..
```

## Servis tiplerini paylaşın {#share-the-service-types}

Uygulama sözleşmelerini bir çalışma alanı paketinde paylaşın. Liste görünümü her kullanıcının kimliğini, adını ve e-postasını gerektirir. Oturum açma yanıtı ek olarak çağıranın rollerini de taşır.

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

Tip bildirimlerini çalışma alanı kökünden her iki uygulamaya da ekleyin.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

`apps/api/` içinde 2. adımdaki metotları koruyun ve sınıfı paylaşılan sözleşmeye göre doğrulayın.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Vite geliştirme sunucusu ve API farklı portlar kullanır. `apps/web/vite.config.ts`
dosyasındaki mevcut `defineConfig` nesnesine bu alanı ekleyin. Tarayıcı istekleri
web kökenine (origin) gönderir ve Vite, Netron yolunu yerel sunucuya yönlendirir.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Yapılandırmanın üstünde `server` değişkenini tanımlayın ve `defineConfig({ plugins: [react()], server })`
içinde React eklentisinin yanına ekleyin. [Dağıtım](./06-deploy.md) adımı, üretim yoluyla
`VITE_API_URL` değişkenini ayarlar.

## İstemci {#the-client}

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

## Sağlayıcılar {#providers}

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

## Oturum açma sayfası {#sign-in-page}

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

## Kullanıcılar listesi sayfası {#users-list-page}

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

## Rotalar {#routes}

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

## Çalıştırın {#run}

İki terminalde:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

`http://localhost:5173/` adresini açın:

1. `/sign-in` rotasına yönlendirilirsiniz.
2. `admin@example.com` adresini ve 3. adımda eklediğiniz parolayı girin.
3. `/` rotasına yönlendirilirsiniz — kullanıcılar listesi ekrana gelir.

## Tip akışına dikkat edin {#note-the-type-flow}

Şu çağrıyı yaptığınızda:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data`, paylaşılan sözleşmeden tiplenmiş olarak `User[] | undefined` türündedir.
Paylaşılan `User` arayüzünden `email` alanını kaldırırsanız listedeki `u.email`
tip denetiminde hata verecektir. Alanı geri ekleyin ve web derlemesini tekrar çalıştırın.

## Kimlik doğrulama kapısını doğrulayın {#verify-auth-gating}

`admin@example.com` yerine yönetici olmayan bir kullanıcı kullanın; arka uçtan
gelen `FORBIDDEN` hatasının `useQuery` hook'unda `error` olarak göründüğünü göreceksiniz.
Oturumu olmayan ziyaretçiler için `AuthGuard` yedek bileşeni (fallback), `/sign-in`
rotasını açmak üzere `Navigate` bileşenini render eder. API, rolü bağımsız olarak zorunlu kılar.

## Commit atın {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Sorun giderme {#troubleshooting}

| Belirti | Çözüm |
| ------- | --- |
| CORS hatası | Hem istemcileri hem de API'yi tek bir köken (origin) üzerinden sunun veya HTTP aktarımının `cors.origin` ayarını web uygulamasının tam kökeniyle yapılandırın. |
| `data` tipi `unknown` olarak görünüyor | `@my-platform/api-contracts` paketinin `apps/web` içinde kurulu olduğunu doğrulayın |
| `useService` undefined dönüyor | `<NetronProvider client={client}>` bileşeninin `<App>` bileşenini sardığından emin olun |
| Oturum açma başarılı ama liste 401 hatası veriyor | Kimlik doğrulama yöneticisi belirteci (token) eklemiyor; sağlayıcılarda `AuthProvider` sırasını kontrol edin |
