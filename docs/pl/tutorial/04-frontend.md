---
sidebar_position: 5
id: "pl/tutorial/frontend"
slug: "/pl/docs/tutorial/frontend"
title: "4. Aplikacja frontendowa"
description: "Vite + React + Prism + netron-react z typowaniem end-to-end."
locale: "pl"
canonicalId: "tutorial/frontend"
canonicalSha256: "cf02c02436e75801"
---

# Krok 4 — Aplikacja frontendowa {#step-4-frontend}

Efekt końcowy: aplikacja React, która loguje użytkownika i wyświetla listę użytkowników z użyciem kontraktu usługi backendowej — bez generowania kodu.

## Wygenerowanie szkieletu frontendu {#scaffold-the-frontend}

```bash
cd apps
pnpm create vite web --template react-ts
cd web
pnpm install
```

`apps/web/package.json` — dodaj zależności (pamiętaj, że `@omnitron-dev/prism` wymaga Reacta 19 jako zależności równorzędnej, ang. peer dependency):

```bash
pnpm add --save-exact @omnitron-dev/netron-browser@0.4.46 @omnitron-dev/netron-react@0.4.46 @omnitron-dev/prism@0.4.46 react-router-dom@7
cd ../..
```

## Współdzielenie typów usługi {#share-the-service-types}

Współdziel kontrakty aplikacji w pakiecie obszaru roboczego (workspace). Widok listy potrzebuje identyfikatora (`id`), nazwy i adresu e-mail każdego użytkownika. Odpowiedź logowania dodatkowo zawiera role wywołującego.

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

Dodaj deklaracje typów do obu aplikacji z poziomu katalogu głównego obszaru roboczego.

```bash
pnpm --dir apps/api add -D '@my-platform/api-contracts@workspace:*'
pnpm --dir apps/web add -D '@my-platform/api-contracts@workspace:*'
```

W `apps/api/` zachowaj metody z kroku 2 i zweryfikuj zgodność klasy ze współdzielonym kontraktem.

```typescript
// apps/api/src/users/users.service.ts
import type { UsersService as UsersServiceContract } from '@my-platform/api-contracts';

@Service('users@1.0.0')
export class UsersService implements UsersServiceContract {
  // ...
}
```

Serwer deweloperski Vite i API działają na różnych portach. W pliku `apps/web/vite.config.ts` dodaj to pole do istniejącego obiektu `defineConfig`. Przeglądarka wysyła żądania pod adres aplikacji webowej, a Vite przekazuje ścieżkę Netron do lokalnego serwera.

```typescript
const server = { proxy: { '/netron': 'http://127.0.0.1:3001' } };
```

Zadeklaruj `server` powyżej konfiguracji i dołącz go obok wtyczki React w `defineConfig({ plugins: [react()], server })`. Konfiguracja [wdrożenia](./06-deploy.md) ustawia zmienną `VITE_API_URL` ze ścieżką produkcyjną.

## Klient {#the-client}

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

## Dostawcy kontekstu {#providers}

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

## Strona logowania {#sign-in-page}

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

## Strona listy użytkowników {#users-list-page}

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

## Trasy {#routes}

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

## Uruchomienie {#run}

W dwóch terminalach:

```bash
# api:
cd apps/api && pnpm dev  # use the JWT_SECRET from step 3

# web:
cd apps/web && pnpm dev
```

Otwórz `http://localhost:5173/`:

1. Nastąpi przekierowanie na `/sign-in`.
2. Wpisz `admin@example.com` oraz hasło dodane podczas seedowania w kroku 3.
3. Nastąpi przekierowanie na `/` — wyświetli się lista użytkowników.

## Przepływ typów {#note-the-type-flow}

Gdy wywołasz:

```tsx
const users = useService<UsersService>('users@1.0.0');
const { data } = users.list.useQuery([]);
//      ^? User[] | undefined
```

`data` ma typ `User[] | undefined` — określony na podstawie współdzielonego kontraktu. Usuń pole `email` ze współdzielonego interfejsu `User`, a odwołanie `u.email` na liście nie przejdzie sprawdzania typów. Przywróć to pole i uruchom ponownie budowanie aplikacji webowej.

## Weryfikacja kontroli dostępu {#verify-auth-gating}

Zastąp `admin@example.com` użytkownikiem bez uprawnień administratora; backend zwróci błąd `FORBIDDEN`, widoczny jako `error` w hooku `useQuery`. W przypadku odwiedzających bez aktywnej sesji komponent zastępczy (fallback) w `AuthGuard` wyrenderuje `Navigate`, przenosząc użytkownika na stronę `/sign-in`. API egzekwuje wymaganą rolę niezależnie.

## Zatwierdzenie zmian {#commit}

```bash
git add .
git commit -m "step 4: React UI with end-to-end types"
```

## Rozwiązywanie problemów {#troubleshooting}

| Objaw | Rozwiązanie |
| ----- | ----------- |
| Błąd CORS | Udostępniaj obu klientów i API z tego samego źródła (origin) lub skonfiguruj `cors.origin` w transporcie HTTP dla dokładnego adresu źródłowego aplikacji webowej. |
| `data` ma typ `unknown` | Upewnij się, że pakiet `@my-platform/api-contracts` jest zainstalowany w `apps/web` |
| `useService` ma wartość `undefined` | Sprawdź, czy `<NetronProvider client={client}>` otacza komponent `<App>` |
| Logowanie się udaje, ale żądanie listy zwraca 401 | Menedżer uwierzytelniania nie dołącza tokenu; sprawdź kolejność `AuthProvider` na liście dostawców |
