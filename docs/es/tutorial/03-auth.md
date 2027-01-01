---
sidebar_position: 4
id: "es/tutorial/auth"
slug: "/es/docs/tutorial/auth"
title: "3. Autenticación"
description: "Emite un token de acceso de corta duración, vincúlalo a una sesión de base de datos y aplica roles en las llamadas de Netron."
locale: "es"
canonicalId: "tutorial/auth"
canonicalSha256: "2be793c87fc9f57d"
---

# Paso 3 — Iniciar sesión y autorizar solicitudes {#step-3-sign-in-and-authorize-requests}

Un usuario inicia sesión una vez y presenta un token bearer en las solicitudes posteriores. PostgreSQL gestiona la sesión y los roles actuales. Cerrar sesión revoca esa sesión, incluidas las solicitudes realizadas con un token emitido anteriormente.

## Agregar autenticación {#add-the-auth-module--redis}

Desde la raíz del espacio de trabajo, instala el verificador, el generador de hashes de contraseñas y el emisor de tokens en la aplicación de la API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.46 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Mantén este valor en el entorno del proceso de la API. El emisor y el verificador en este tutorial usan el mismo secreto. Generar un nuevo secreto invalida los tokens firmados anteriormente.

## Adiciones al esquema {#schema-additions}

Aplica `apps/api/migrations/002_auth.sql` a la base de datos del tutorial.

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

Extiende `apps/api/src/db/schema.ts`. Los usuarios existentes pueden iniciar sesión después de haber establecido una contraseña. El repositorio del paso 2 continúa devolviendo solo sus cuatro columnas públicas.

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

## Servicio de autenticación {#auth-service}

En `apps/api/src/auth/settings.ts`, lee la configuración de firma una sola vez al iniciar.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

En `apps/api/src/auth/auth.service.ts`, emite un token de 15 minutos y registra su sesión antes de devolverlo. El hash de la contraseña permanece en el proceso de la API. El servidor obtiene la sesión a revocar a partir de la invocación verificada.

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

## Conectar el módulo {#wire-the-module}

Conserva la configuración de `TitanDatabaseModule` del paso 2, incluido `camelCase: true`. En `AppModule`, agrega `TitanAuthModule.forRoot(authSettings)` a `imports` y `AuthService` a `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Agrega `apps/api/src/auth/configure.ts`. El ajuste preestablecido de sesión compartida verifica el JWT y llama a `sessionAuthority` en cada solicitud protegida. Una única consulta lee conjuntamente la sesión y los roles actuales del usuario.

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

En `main.ts`, importa `configureAuth` y llama a `await configureAuth(app)` antes de `await app.start()`. Conserva el registro del transporte HTTP del paso 2.

## Restringir UsersService.list a administradores {#gate-usersservicelist-to-admins}

En `UsersService`, requiere un usuario con sesión iniciada para `findById` y el rol de administrador para `list` y `create`. Conserva los cuerpos de los métodos y la validación del paso 2.

| Método | Exposición |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` y `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Inicializar un usuario administrador {#seed-an-admin-user}

Establece `TUTORIAL_PASSWORD` de forma privada para el ejemplo local. Estos comandos se ejecutan desde `apps/api`. Si se intenta inicializar un correo electrónico que ya existe, la operación falla, por lo que el ejemplo no puede sobrescribir las credenciales ni los roles de una cuenta existente.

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

## Verificar {#verify}

Inicia la API con `pnpm dev` en la terminal donde esté configurado `JWT_SECRET`. Desde una segunda terminal en `apps/api` con la misma contraseña del tutorial, prueba el inicio de sesión, el método protegido y la revocación.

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

## Qué cambió {#whats-new}

La API se encarga de la emisión de tokens. Titan verifica cada credencial, resuelve la sesión actual en la base de datos y proporciona a Netron los roles del llamante. La misma política se aplica al cliente web en el paso 4. Para varios backends que cooperan entre sí, consulta [Autenticación compartida](../omnitron/best-practices.md#shared-authentication-across-apps).

## Confirmar cambios {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Solución de problemas {#troubleshooting}

| Resultado | Comprobación |
| --- | --- |
| El inicio rechaza `JWT_SECRET` | Establece el secreto en el entorno del proceso de la API. |
| Una solicitud devuelve 401 | Verifica el emisor, la audiencia, la expiración y la sesión activa del token bearer. |
| Una sesión válida recibe 403 | Verifica la política del método y los roles actuales en PostgreSQL. |
| La autoridad devuelve 503 | Verifica la conexión a la base de datos y los registros. Vuelve a intentar la solicitud después de la recuperación. |
