---
sidebar_position: 4
id: "pl/tutorial/auth"
slug: "/pl/docs/tutorial/auth"
title: "3. Uwierzytelnianie"
description: "Wydawanie krótkotrwałego tokena dostępu, powiązanie go z sesją w bazie danych oraz egzekwowanie ról w wywołaniach Netron."
locale: "pl"
canonicalId: "tutorial/auth"
canonicalSha256: "2435aaaf64c57349"
---

# Krok 3 — Logowanie i autoryzacja żądań {#step-3-sign-in-and-authorize-requests}

Użytkownik loguje się raz i przedstawia token typu bearer w kolejnych żądaniach. PostgreSQL zarządza sesją oraz bieżącymi rolami. Wylogowanie unieważnia tę sesję, w tym żądania wysyłane z użyciem wcześniej wydanego tokena.

## Dodanie uwierzytelniania {#add-the-auth-module--redis}

Z katalogu głównego przestrzeni roboczej zainstaluj w aplikacji API weryfikator, moduł haszowania haseł oraz wystawcę tokenów.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.40 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Przechowuj tę wartość w zmiennych środowiskowych procesu API. Wystawca i weryfikator w tym samouczku korzystają z tego samego sekretu. Wygenerowanie nowego sekretu unieważnia wcześniej podpisane tokeny.

## Rozszerzenia schematu {#schema-additions}

Zastosuj `apps/api/migrations/002_auth.sql` w bazie danych samouczka.

```sql
ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN roles TEXT[] NOT NULL DEFAULT ARRAY['user'];

CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);
```

```bash
PGPASSWORD=dev psql -v ON_ERROR_STOP=1 -U postgres -h localhost -d platform -f apps/api/migrations/002_auth.sql
```

Rozszerz `apps/api/src/db/schema.ts`. Istniejący użytkownicy mogą się logować po ustawieniu hasła. Repozytorium z kroku 2 nadal zwraca wyłącznie swoje cztery kolumny publiczne.

```typescript
import type { Generated } from 'kysely';

export interface UsersTable {
  id: Generated<string>;
  email: string;
  name: string;
  passwordHash: string | null;
  roles: Generated<string[]>;
  createdAt: Generated<Date>;
}

export interface SessionsTable {
  id: string;
  userId: string;
  expiresAt: Date;
  isRevoked: Generated<boolean>;
  createdAt: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
}
```

## Serwis uwierzytelniania {#auth-service}

W pliku `apps/api/src/auth/settings.ts` odczytaj konfigurację podpisywania jednorazowo podczas uruchamiania.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

W pliku `apps/api/src/auth/auth.service.ts` wydaj 15-minutowy token i zapisz jego sesję przed zwróceniem go. Skrót hasła pozostaje w procesie API. Serwer pobiera sesję do unieważnienia ze zweryfikowanego wywołania.

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { Errors } from '@omnitron-dev/titan/errors';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { DATABASE_CONNECTION } from '@omnitron-dev/titan-database';
import { cuid } from '@omnitron-dev/cuid';
import { SignJWT } from 'jose';
import { verify } from 'argon2';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Database } from '../db/schema.js';
import { authSettings } from './settings.js';

const SignIn = z.object({ email: z.string().email(), password: z.string().min(8) });

@Service('auth@1.0.0')
export class AuthService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<Database>) {}

  @Public({ auth: { allowAnonymous: true } })
  @Validate({ input: SignIn })
  async signIn({ email, password }: z.infer<typeof SignIn>) {
    const user = await this.db.selectFrom('users').select(['id', 'email', 'passwordHash', 'roles'])
      .where('email', '=', email).executeTakeFirst();
    if (!user?.passwordHash || !await verify(user.passwordHash, password)) {
      throw Errors.unauthorized('Invalid credentials');
    }

    const id = cuid();
    const exp = Math.floor(Date.now() / 1000) + 15 * 60;
    const token = await new SignJWT({ sid: id, roles: user.roles })
      .setProtectedHeader({ alg: authSettings.algorithm }).setSubject(user.id)
      .setIssuer(authSettings.issuer).setAudience(authSettings.audience)
      .setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(authSettings.jwtSecret));
    await this.db.insertInto('sessions').values({ id, userId: user.id, expiresAt: new Date(exp * 1000) }).execute();
    return { token, user: { id: user.id, email: user.email, roles: user.roles } };
  }

  @Public({ auth: true })
  async signOut() {
    const auth = getCurrentInvocationContext()?.auth;
    const sid = auth?.claims?.sid;
    if (!auth || typeof sid !== 'string') throw Errors.unauthorized('Missing session');
    await this.db.updateTable('sessions').set({ isRevoked: true })
      .where('id', '=', sid).where('userId', '=', auth.userId).execute();
    return { success: true };
  }
}
```

## Podłączenie modułu {#wire-the-module}

Zachowaj konfigurację `TitanDatabaseModule` z kroku 2, w tym `camelCase: true`. W `AppModule` dodaj `TitanAuthModule.forRoot(authSettings)` do `imports` oraz `AuthService` do `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Dodaj `apps/api/src/auth/configure.ts`. Preset współdzielonej sesji weryfikuje token JWT i wywołuje `sessionAuthority` dla każdego chronionego żądania. Jedno zapytanie odczytuje jednocześnie sesję oraz bieżące role użytkownika.

```typescript
import type { Application } from '@omnitron-dev/titan';
import { AuthorizationManager } from '@omnitron-dev/titan/netron/auth';
import { JWT_SERVICE_TOKEN, type IJWTService } from '@omnitron-dev/titan-auth';
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';
import { DATABASE_CONNECTION } from '@omnitron-dev/titan-database';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { authSettings } from './settings.js';

export async function configureAuth(app: Application) {
  const { netron, logger } = app;
  if (!netron || !logger) throw new Error('Netron and the application logger are required');
  const jwtService = await app.container.resolveAsync<IJWTService>(JWT_SERVICE_TOKEN);
  const db = await app.container.resolveAsync<Kysely<Database>>(DATABASE_CONNECTION);
  const verifier = createSharedSessionAuthManager({
    logger, jwtService, expectedIssuer: authSettings.issuer,
    async sessionAuthority(id, userId) {
      const row = await db.selectFrom('sessions').innerJoin('users', 'users.id', 'sessions.userId')
        .select(['sessions.userId', 'sessions.expiresAt', 'sessions.isRevoked', 'users.roles'])
        .where('sessions.id', '=', id).where('sessions.userId', '=', userId).executeTakeFirst();
      return row && { ...row, permissions: [] };
    },
  });
  netron.configureAuth(verifier, new AuthorizationManager(logger));
}
```

W `main.ts` zaimportuj `configureAuth` i wywołaj `await configureAuth(app)` przed `await app.start()`. Zachowaj rejestrację transportu HTTP z kroku 2.

## Ograniczenie UsersService.list do administratorów {#gate-usersservicelist-to-admins}

W `UsersService` wymagaj zalogowanego użytkownika dla `findById` oraz roli administratora dla `list` i `create`. Zachowaj ciała metod i walidację z kroku 2.

| Metoda | Ekspozycja |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` i `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Inicjalizacja konta administratora {#seed-an-admin-user}

Ustaw prywatnie zmienną `TUTORIAL_PASSWORD` dla lokalnego przykładu. Poniższe polecenia należy uruchamiać z katalogu `apps/api`. Zasilenie istniejącego adresu e-mail kończy się błędem, dzięki czemu przykład nie nadpisze danych uwierzytelniających ani ról istniejącego konta.

```bash
cd apps/api
node --input-type=module <<'JS'
import { hash } from 'argon2';
import pg from 'pg';
import { cuid } from '@omnitron-dev/cuid';
const password = process.env.TUTORIAL_PASSWORD;
if (!password || password.length < 12) throw new Error('Set TUTORIAL_PASSWORD to at least 12 characters');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:dev@localhost:5432/platform' });
try {
  await pool.query('INSERT INTO users (id,email,name,password_hash,roles) VALUES ($1,$2,$3,$4,$5)',
    [cuid(), 'admin@example.com', 'Admin', await hash(password), ['admin']]);
} finally {
  await pool.end();
}
JS
```

## Weryfikacja {#verify}

Uruchom API poleceniem `pnpm dev` w powłoce z ustawionym `JWT_SECRET`. W drugiej powłoce w katalogu `apps/api`, z tym samym hasłem z samouczka, przetestuj logowanie, chronioną metodę oraz unieważnienie sesji.

```bash
node --input-type=module <<'JS'
import { AuthenticationClient, HttpClient } from '@omnitron-dev/netron-browser';
const auth = new AuthenticationClient();
const client = new HttpClient({ url: 'http://127.0.0.1:3001', auth });
try {
  await client.connect();
  const { token } = await client.invoke('auth@1.0.0', 'signIn',
    [{ email: 'admin@example.com', password: process.env.TUTORIAL_PASSWORD }]);
  auth.setToken(token);
  const users = await client.invoke('users@1.0.0', 'list', []);
  console.log('Visible users:', users.length);
  await client.invoke('auth@1.0.0', 'signOut', []);
  try {
    await client.invoke('users@1.0.0', 'list', []);
    throw new Error('A revoked session was accepted');
  } catch (error) {
    if (error.code !== 'UNAUTHORIZED' && error.statusCode !== 401 && error.status !== 401) throw error;
    console.log('Revoked session refused');
  }
} finally {
  await client.disconnect();
  auth.destroy();
}
JS
```

## Co się zmieniło {#whats-new}

API odpowiada za wydawanie tokenów. Titan weryfikuje każde poświadczenie, rozwiązuje bieżącą sesję w bazie danych i przekazuje do Netron role wywołującego. Ta sama polityka ma zastosowanie do klienta webowego w kroku 4. W przypadku kilku współpracujących backendów zobacz [Współdzielone uwierzytelnianie](../omnitron/best-practices.md#shared-authentication-across-apps).

## Zatwierdzenie zmian {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Rozwiązywanie problemów {#troubleshooting}

| Wynik | Co sprawdzić |
| --- | --- |
| Uruchomienie odrzuca `JWT_SECRET` | Ustaw sekret w zmiennych środowiskowych procesu API. |
| Żądanie zwraca 401 | Sprawdź wystawcę, odbiorcę, czas wygaśnięcia tokena bearer oraz aktywną sesję. |
| Ważna sesja otrzymuje 403 | Sprawdź politykę metody oraz bieżące role w bazie PostgreSQL. |
| Usługa uwierzytelniająca zwraca 503 | Sprawdź połączenie z bazą danych oraz logi. Ponów żądanie po przywróceniu działania. |
