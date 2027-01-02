---
sidebar_position: 4
id: "it/tutorial/auth"
slug: "/it/docs/tutorial/auth"
title: "3. Autenticazione"
description: "Emetti un token di accesso a breve durata, associalo a una sessione sul database e applica i ruoli sulle chiamate Netron."
locale: "it"
canonicalId: "tutorial/auth"
canonicalSha256: "f54789cf87d33fd0"
---

# Passaggio 3 — Accesso e autorizzazione delle richieste {#step-3-sign-in-and-authorize-requests}

Un utente effettua l'accesso una volta sola e presenta un bearer token nelle richieste successive. PostgreSQL gestisce la sessione e i ruoli correnti. La disconnessione revoca quella sessione, incluse le richieste effettuate con un token emesso in precedenza.

## Aggiungi l'autenticazione {#add-the-auth-module--redis}

Dalla root del workspace, installa il verificatore, l'hasher delle password e l'emittente dei token nell'applicazione API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.48 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Mantieni questo valore nell'ambiente del processo API. In questo tutorial, l'emittente e il verificatore utilizzano lo stesso segreto. La generazione di un nuovo segreto invalida i token firmati in precedenza.

## Aggiunte allo schema {#schema-additions}

Applica `apps/api/migrations/002_auth.sql` al database del tutorial.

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

Estendi `apps/api/src/db/schema.ts`. Gli utenti esistenti possono accedere dopo che è stata impostata una password. Il repository del passaggio 2 continua a restituire solo le sue quattro colonne pubbliche.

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

## Servizio di autenticazione {#auth-service}

In `apps/api/src/auth/settings.ts`, leggi la configurazione della firma una sola volta all'avvio.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

In `apps/api/src/auth/auth.service.ts`, emetti un token da 15 minuti e registra la sua sessione prima di restituirlo. L'hash della password rimane nel processo API. Il server ottiene la sessione da revocare dall'invocazione verificata.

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

## Collega il modulo {#wire-the-module}

Mantieni la configurazione di `TitanDatabaseModule` del passaggio 2, incluso `camelCase: true`. In `AppModule`, aggiungi `TitanAuthModule.forRoot(authSettings)` a `imports` e `AuthService` a `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Aggiungi `apps/api/src/auth/configure.ts`. Il preset con sessione condivisa verifica il JWT e chiama `sessionAuthority` per ogni richiesta protetta. Una singola query legge contemporaneamente la sessione e i ruoli correnti dell'utente.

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

In `main.ts`, importa `configureAuth` e chiama `await configureAuth(app)` prima di `await app.start()`. Mantieni la registrazione del trasporto HTTP del passaggio 2.

## Limita UsersService.list agli amministratori {#gate-usersservicelist-to-admins}

In `UsersService`, richiedi un utente autenticato per `findById` e il ruolo admin per `list` e `create`. Mantieni i corpi dei metodi e la validazione del passaggio 2.

| Metodo | Esposizione |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` e `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Crea un utente amministratore iniziale {#seed-an-admin-user}

Imposta `TUTORIAL_PASSWORD` privatamente per l'esempio locale. Questi comandi vengono eseguiti da `apps/api`. Il seeding di un'email esistente fallisce, quindi l'esempio non può sovrascrivere le credenziali o i ruoli di un account già presente.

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

## Verifica {#verify}

Avvia l'API con `pnpm dev` nella shell in cui è impostato `JWT_SECRET`. Da una seconda shell in `apps/api` con la stessa password del tutorial, testa l'accesso, il metodo protetto e la revoca.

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

## Cosa è cambiato {#whats-new}

L'API gestisce l'emissione dei token. Titan verifica ogni credenziale, risolve la sessione corrente sul database e fornisce a Netron i ruoli del chiamante. La stessa policy si applica al client web nel passaggio 4. Per più backend cooperanti, consulta [Autenticazione condivisa](../omnitron/best-practices.md#shared-authentication-across-apps).

## Commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Risoluzione dei problemi {#troubleshooting}

| Risultato | Controllo |
| --- | --- |
| L'avvio rifiuta `JWT_SECRET` | Imposta il segreto nell'ambiente del processo API. |
| Una richiesta restituisce 401 | Controlla l'issuer, l'audience, la scadenza e la sessione attiva del bearer token. |
| Una sessione valida riceve 403 | Controlla la policy del metodo e i ruoli correnti in PostgreSQL. |
| L'authority restituisce 503 | Controlla la connessione al database e i log. Riprova la richiesta dopo il ripristino. |
