---
sidebar_position: 4
id: "fr/tutorial/auth"
slug: "/fr/docs/tutorial/auth"
title: "3. Authentification"
description: "Émettez un jeton d'accès à courte durée de vie, liez-le à une session en base de données et appliquez les rôles sur les appels Netron."
locale: "fr"
canonicalId: "tutorial/auth"
canonicalSha256: "2435aaaf64c57349"
---

# Étape 3 — Connexion et autorisation des requêtes {#step-3-sign-in-and-authorize-requests}

Un utilisateur se connecte une seule fois et présente un jeton Bearer lors des requêtes suivantes. PostgreSQL gère la session et les rôles actuels. La déconnexion révoque cette session, y compris les requêtes effectuées avec un jeton précédemment émis.

## Ajouter l'authentification {#add-the-auth-module--redis}

Depuis la racine de l'espace de travail, installez le vérificateur, le hacheur de mot de passe et l'émetteur de jetons dans l'application API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.40 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Conservez cette valeur dans l'environnement du processus API. L'émetteur et le vérificateur de ce tutoriel utilisent le même secret. La génération d'un nouveau secret invalide les jetons signés précédemment.

## Ajouts au schéma {#schema-additions}

Appliquez `apps/api/migrations/002_auth.sql` à la base de données du tutoriel.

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

Étendez `apps/api/src/db/schema.ts`. Les utilisateurs existants peuvent se connecter une fois qu'un mot de passe a été défini. Le dépôt de l'étape 2 continue de ne renvoyer que ses quatre colonnes publiques.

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

## Service d'authentification {#auth-service}

Dans `apps/api/src/auth/settings.ts`, lisez la configuration de signature une seule fois au démarrage.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

Dans `apps/api/src/auth/auth.service.ts`, émettez un jeton de 15 minutes et enregistrez sa session avant de le renvoyer. Le hachage du mot de passe reste dans le processus API. Le serveur obtient la session à révoquer à partir de l'invocation vérifiée.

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

## Brancher le module {#wire-the-module}

Conservez la configuration `TitanDatabaseModule` de l'étape 2, y compris `camelCase: true`. Dans `AppModule`, ajoutez `TitanAuthModule.forRoot(authSettings)` à `imports` et `AuthService` à `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Ajoutez `apps/api/src/auth/configure.ts`. Le préréglage de session partagée vérifie le JWT et appelle `sessionAuthority` pour chaque requête protégée. Une seule requête lit ensemble la session et les rôles actuels de l'utilisateur.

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

Dans `main.ts`, importez `configureAuth` et appelez `await configureAuth(app)` avant `await app.start()`. Conservez l'enregistrement du transport HTTP de l'étape 2.

## Restreindre UsersService.list aux administrateurs {#gate-usersservicelist-to-admins}

Dans `UsersService`, exigez un utilisateur connecté pour `findById` et le rôle administrateur pour `list` et `create`. Conservez les corps des méthodes et la validation de l'étape 2.

| Méthode | Exposition |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` et `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Créer un utilisateur administrateur initial {#seed-an-admin-user}

Définissez `TUTORIAL_PASSWORD` de manière privée pour l'exemple local. Ces commandes s'exécutent depuis `apps/api`. L'initialisation avec une adresse e-mail existante échoue, de sorte que l'exemple ne peut pas écraser les identifiants ou les rôles d'un compte existant.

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

## Vérifier {#verify}

Démarrez l'API avec `pnpm dev` dans le shell où `JWT_SECRET` est défini. Depuis un second shell dans `apps/api` avec le même mot de passe de tutoriel, testez la connexion, la méthode protégée et la révocation.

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

## Ce qui a changé {#whats-new}

L'API gère l'émission des jetons. Titan vérifie chaque justificatif d'identité, résout la session actuelle en base de données et fournit à Netron les rôles de l'appelant. La même politique s'applique au client web à l'étape 4. Pour plusieurs backends coopérant ensemble, consultez [Authentification partagée](../omnitron/best-practices.md#shared-authentication-across-apps).

## Enregistrer le commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Dépannage {#troubleshooting}

| Résultat | Vérification |
| --- | --- |
| Le démarrage rejette `JWT_SECRET` | Définissez le secret dans l'environnement du processus API. |
| Une requête renvoie 401 | Vérifiez l'émetteur, l'audience, l'expiration du jeton Bearer et la session active. |
| Une session valide reçoit 403 | Vérifiez la politique de la méthode et les rôles actuels dans PostgreSQL. |
| L'autorité renvoie 503 | Vérifiez la connexion à la base de données et les journaux. Réessayez la requête après rétablissement. |
