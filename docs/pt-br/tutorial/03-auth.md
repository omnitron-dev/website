---
sidebar_position: 4
id: "pt-br/tutorial/auth"
slug: "/pt-br/docs/tutorial/auth"
title: "3. Autenticação"
description: "Emita um token de acesso de curta duração, vincule-o a uma sessão no banco de dados e aplique papéis às chamadas do Netron."
locale: "pt-br"
canonicalId: "tutorial/auth"
canonicalSha256: "05bdd792bc0665ff"
---

# Etapa 3 — Fazer login e autorizar requisições {#step-3-sign-in-and-authorize-requests}

Um usuário faz login uma vez e apresenta um token bearer nas requisições seguintes. O PostgreSQL é responsável pela sessão e pelos papéis atuais. Sair revoga essa sessão, incluindo requisições feitas com um token emitido anteriormente.

## Adicionar autenticação {#add-the-auth-module--redis}

Na raiz do workspace, instale o verificador, o gerador de hash de senha e o emissor de tokens na aplicação da API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.42 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Mantenha esse valor no ambiente do processo da API. O emissor e o verificador deste tutorial usam o mesmo segredo. Se você gerar um novo segredo, qualquer token emitido antes disso deixará de ser aceito.

## Adições ao esquema {#schema-additions}

Aplique `apps/api/migrations/002_auth.sql` ao banco de dados do tutorial.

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

Estenda `apps/api/src/db/schema.ts`. Usuários existentes podem fazer login depois que uma senha for definida. O repositório da etapa 2 continua retornando apenas suas quatro colunas públicas.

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

## Serviço de autenticação {#auth-service}

Em `apps/api/src/auth/settings.ts`, leia a configuração de assinatura uma vez na inicialização.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

Em `apps/api/src/auth/auth.service.ts`, emita um token de 15 minutos e registre sua sessão antes de retorná-lo. O hash da senha permanece no processo da API. O servidor obtém a sessão a revogar a partir da invocação verificada.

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

## Conectar o módulo {#wire-the-module}

Mantenha a configuração de `TitanDatabaseModule` da etapa 2, incluindo `camelCase: true`. Em `AppModule`, adicione `TitanAuthModule.forRoot(authSettings)` a `imports` e `AuthService` a `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Adicione `apps/api/src/auth/configure.ts`. A predefinição de sessão compartilhada verifica o JWT e chama `sessionAuthority` em cada requisição protegida. Uma única consulta lê a sessão e os papéis atuais do usuário juntos.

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

Em `main.ts`, importe `configureAuth` e chame `await configureAuth(app)` antes de `await app.start()`. Mantenha o registro do transporte HTTP da etapa 2.

## Restringir UsersService.list a administradores {#gate-usersservicelist-to-admins}

Em `UsersService`, exija um usuário autenticado para `findById` e o papel de administrador para `list` e `create`. Mantenha o corpo e a validação dos métodos da etapa 2.

| Método | Exposição |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` e `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Criar um usuário administrador inicial {#seed-an-admin-user}

Defina `TUTORIAL_PASSWORD` de forma privada para o exemplo local. Estes comandos são executados a partir de `apps/api`. Tentar cadastrar um e-mail já existente falha, portanto o exemplo não consegue sobrescrever as credenciais nem os papéis de uma conta existente.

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

Inicie a API com `pnpm dev` no shell em que `JWT_SECRET` está definido. Em um segundo shell dentro de `apps/api` com a mesma senha do tutorial, teste o login, o método protegido e a revogação.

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

## O que mudou {#whats-new}

A API é responsável pela emissão de tokens. O Titan verifica cada credencial, resolve a sessão atual no banco de dados e fornece ao Netron os papéis do chamador. A mesma política se aplica ao cliente web na etapa 4. Para vários backends cooperando, consulte [Autenticação compartilhada](../omnitron/best-practices.md#shared-authentication-across-apps).

## Commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Solução de problemas {#troubleshooting}

| Resultado | Verificação |
| --- | --- |
| A inicialização rejeita `JWT_SECRET` | Defina o segredo no ambiente do processo da API. |
| Uma requisição retorna 401 | Verifique o emissor, a audiência, a expiração e a sessão ativa do token bearer. |
| Uma sessão válida recebe 403 | Verifique a política do método e os papéis atuais no PostgreSQL. |
| A autoridade retorna 503 | Verifique a conexão com o banco de dados e os logs. Tente a requisição novamente após a recuperação. |
