---
sidebar_position: 4
id: "de/tutorial/auth"
slug: "/de/docs/tutorial/auth"
title: "3. Authentifizierung"
description: "Stellen Sie ein kurzlebiges Access-Token aus, binden Sie es an eine Datenbanksitzung und erzwingen Sie Rollen bei Netron-Aufrufen."
locale: "de"
canonicalId: "tutorial/auth"
canonicalSha256: "05bdd792bc0665ff"
---

# Schritt 3 — Anmelden und Anfragen autorisieren {#step-3-sign-in-and-authorize-requests}

Ein Benutzer meldet sich einmal an und sendet bei nachfolgenden Anfragen ein Bearer-Token mit. PostgreSQL verwaltet die Sitzung sowie die aktuellen Rollen. Beim Abmelden wird diese Sitzung widerrufen – einschließlich Anfragen mit einem zuvor ausgestellten Token.

## Authentifizierung hinzufügen {#add-the-auth-module--redis}

Installieren Sie vom Workspace-Root aus den Verifier, den Passwort-Hasher und den Token-Issuer in der API-Anwendung.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.42 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Bewahren Sie diesen Wert in der Umgebung des API-Prozesses auf. Issuer und Verifier verwenden in diesem Tutorial dasselbe Secret. Das Generieren eines neuen Secrets macht zuvor signierte Tokens ungültig.

## Schema-Erweiterungen {#schema-additions}

Wenden Sie `apps/api/migrations/002_auth.sql` auf die Tutorial-Datenbank an.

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

Erweitern Sie `apps/api/src/db/schema.ts`. Bestehende Benutzer können sich anmelden, sobald ein Passwort gesetzt wurde. Das Repository aus Schritt 2 gibt weiterhin nur seine vier öffentlichen Spalten zurück.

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

## Auth-Service {#auth-service}

Lesen Sie in `apps/api/src/auth/settings.ts` die Signaturkonfiguration einmalig beim Start aus.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

Stellen Sie in `apps/api/src/auth/auth.service.ts` ein 15-Minuten-Token aus und speichern Sie dessen Sitzung, bevor Sie es zurückgeben. Ein Passwort-Hash verbleibt im API-Prozess. Die zu widerrufende Sitzung erhält der Server aus dem verifizierten Aufruf.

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

## Modul einbinden {#wire-the-module}

Behalten Sie die Konfiguration von `TitanDatabaseModule` aus Schritt 2 bei, einschließlich `camelCase: true`. Fügen Sie in `AppModule` `TitanAuthModule.forRoot(authSettings)` zu `imports` und `AuthService` zu `providers` hinzu.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Fügen Sie `apps/api/src/auth/configure.ts` hinzu. Das Shared-Session-Preset verifiziert das JWT und ruft für jede geschützte Anfrage `sessionAuthority` auf. Eine einzige Abfrage liest die Sitzung und die aktuellen Rollen des Benutzers gemeinsam aus.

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

Importieren Sie in `main.ts` `configureAuth` und rufen Sie `await configureAuth(app)` vor `await app.start()` auf. Behalten Sie die HTTP-Transport-Registrierung aus Schritt 2 bei.

## UsersService.list auf Admins beschränken {#gate-usersservicelist-to-admins}

Verlangen Sie in `UsersService` einen angemeldeten Benutzer für `findById` sowie die Admin-Rolle für `list` und `create`. Behalten Sie die Methodenrümpfe und die Validierung aus Schritt 2 bei.

| Methode | Freigabe |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` und `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Admin-Benutzer per Seed anlegen {#seed-an-admin-user}

Setzen Sie `TUTORIAL_PASSWORD` lokal für das Beispiel. Diese Befehle werden aus `apps/api` ausgeführt. Das Seeden einer bereits vorhandenen E-Mail-Adresse schlägt fehl, sodass das Beispiel die Zugangsdaten oder Rollen eines bestehenden Kontos nicht überschreiben kann.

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

## Überprüfen {#verify}

Starten Sie die API mit `pnpm dev` in der Shell, in der `JWT_SECRET` gesetzt ist. Testen Sie in einer zweiten Shell in `apps/api` mit demselben Tutorial-Passwort die Anmeldung, die geschützte Methode und den Widerruf.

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

## Was sich geändert hat {#whats-new}

Die API ist für die Ausstellung der Tokens zuständig. Titan verifiziert jeden Berechtigungsnachweis, löst die aktuelle Datenbanksitzung auf und stellt Netron die Rollen des Aufrufers zur Verfügung. Dieselbe Richtlinie gilt in Schritt 4 für den Web-Client. Hinweise zu mehreren zusammenarbeitenden Backends finden Sie unter [Gemeinsame Authentifizierung](../omnitron/best-practices.md#shared-authentication-across-apps).

## Commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Fehlerbehebung {#troubleshooting}

| Ergebnis | Prüfung |
| --- | --- |
| Start lehnt `JWT_SECRET` ab | Setzen Sie das Secret in der Umgebung des API-Prozesses. |
| Eine Anfrage gibt 401 zurück | Prüfen Sie Issuer, Audience, Ablaufzeit und die aktive Sitzung des Bearer-Tokens. |
| Eine gültige Sitzung erhält 403 | Prüfen Sie die Methodenrichtlinie und die aktuellen Rollen in PostgreSQL. |
| Die Authority gibt 503 zurück | Prüfen Sie die Datenbankverbindung und die Logs. Wiederholen Sie die Anfrage nach der Wiederherstellung. |
