---
sidebar_position: 5
id: "id/tutorial/frontend"
slug: "/id/docs/tutorial/frontend"
title: "4. Aplikasi Frontend"
description: "Vite + React + Prism + netron-react dengan tipe end-to-end."
locale: "id"
canonicalId: "tutorial/frontend"
canonicalSha256: "4e0cc9c64bb70f84"
---

# Langkah 4 — Frontend {#step-4-frontend}

Di akhir langkah ini: aplikasi React yang melakukan proses masuk dan menampilkan daftar pengguna menggunakan
kontrak layanan backend — tanpa codegen.

## Buat kerangka frontend {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — tambahkan dependensi (perhatikan bahwa `@omnitron-dev/prism` membutuhkan
React 19 sebagai peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.48 @omnitron-dev/netron-react@0.4.48 @omnitron-dev/prism@0.4.48 react-router-dom@7
cd ../..
```

## Bagikan tipe layanan {#share-the-service-types}

Bagikan kontrak aplikasi dalam sebuah paket workspace. Tampilan daftar membutuhkan id, nama, dan email setiap pengguna. Respons proses masuk juga membawa peran (roles) pemanggil.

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

Tambahkan deklarasi tipe ke kedua aplikasi dari root workspace.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

Di `apps/api/`, pertahankan metode dari langkah 2 dan periksa kelas terhadap kontrak bersama.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Server pengembangan Vite dan API menggunakan port yang berbeda. Di
`apps/web/vite.config.ts`, tambahkan field ini ke objek `defineConfig`
yang sudah ada. Browser mengirim permintaan ke origin web dan Vite meneruskan
jalur Netron ke server lokal.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Deklarasikan `server` di atas konfigurasi dan sertakan bersama
plugin React di `defineConfig({ plugins: [react()], server })`. Panduan
[deployment](./06-deploy.md) menetapkan `VITE_API_URL` dengan jalur produksi.

## Klien {#the-client}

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

## Halaman masuk {#sign-in-page}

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

## Halaman daftar pengguna {#users-list-page}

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

## Rute {#routes}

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

## Jalankan {#run}

Di dua terminal:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Buka `http://localhost:5173/`:

1. Diarahkan ke `/sign-in`.
2. Masukkan `admin@example.com` dan kata sandi yang Anda seed pada langkah 3.
3. Diarahkan ke `/` — daftar pengguna ditampilkan.

## Perhatikan alur tipe {#note-the-type-flow}

Saat Anda memanggil:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` bertipe `User[] | undefined` — bertipe dari kontrak bersama.
Hapus `email` dari antarmuka `User` bersama, maka `u.email` di dalam daftar
akan gagal saat pemeriksaan tipe. Pulihkan field tersebut dan jalankan build web lagi.

## Verifikasi pembatasan autentikasi {#verify-auth-gating}

Ganti `admin@example.com` dengan pengguna non-admin; Anda akan melihat
`FORBIDDEN` dari backend, yang muncul sebagai `error` di dalam
hook `useQuery`. Untuk pengunjung tanpa sesi, fallback `AuthGuard` merender
`Navigate` untuk membuka `/sign-in`. API menegakkan peran tersebut secara independen.

## Commit {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Pemecahan masalah {#troubleshooting}

| Gejala | Perbaikan |
| ------- | --- |
| Error CORS | Layani klien dan API dari satu origin atau konfigurasikan `cors.origin` transport HTTP untuk origin persis dari aplikasi web. |
| `data` bertipe `unknown` | Pastikan `@my-platform/api-contracts` terinstal di `apps/web` |
| `useService` bernilai `undefined` | Periksa bahwa `<NetronProvider client={client}>` membungkus `<App>` |
| Proses masuk berhasil tetapi daftar mengembalikan 401 | Manajer autentikasi tidak melampirkan token; bagikan satu instance `AuthenticationClient` antara `NetronReactClient({ auth: { client: auth } })` dan `<AuthProvider client={auth}>` |
