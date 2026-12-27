---
sidebar_position: 4
id: "uk/tutorial/auth"
slug: "/uk/docs/tutorial/auth"
title: "3. Автентифікація"
description: "Видача короткоживучого токена доступу, прив’язка його до сесії в базі даних та перевірка ролей під час викликів Netron."
locale: "uk"
canonicalId: "tutorial/auth"
canonicalSha256: "4a6c0065368acab1"
---

# Крок 3 — Вхід і авторизація запитів {#step-3-sign-in-and-authorize-requests}

Користувач входить один раз і передає bearer-токен у наступних запитах. PostgreSQL зберігає стан сесії та поточні ролі. Вихід із системи відкликає цю сесію, включно із запитами з раніше виданим токеном.

## Додавання автентифікації {#add-the-auth-module--redis}

Із кореня робочого простору встановіть верифікатор, гешувальник паролів і генератор токенів у застосунок API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.39 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Зберігайте це значення в змінних середовища процесу API. Генератор і верифікатор у цьому посібнику використовують той самий секрет. Генерація нового секрету робить раніше підписані токени недійсними.

## Розширення схеми {#schema-additions}

Застосуйте `apps/api/migrations/002_auth.sql` до бази даних посібника.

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

Розширте `apps/api/src/db/schema.ts`. Наявні користувачі зможуть увійти після встановлення пароля. Репозиторій із кроку 2 і надалі повертає лише свої чотири публічні стовпці.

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

## Сервіс автентифікації {#auth-service}

У `apps/api/src/auth/settings.ts` зчитайте конфігурацію підпису один раз під час запуску.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

У `apps/api/src/auth/auth.service.ts` випустіть 15-хвилинний токен і запишіть його сесію перед поверненням. Геш пароля залишається в процесі API. Сервер отримує ідентифікатор сесії для відкликання з верифікованого виклику.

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

## Підключення модуля {#wire-the-module}

Збережіть конфігурацію `TitanDatabaseModule` із кроку 2, включно з `camelCase: true`. В `AppModule` додайте `TitanAuthModule.forRoot(authSettings)` до `imports`, а `AuthService` — до `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Додайте `apps/api/src/auth/configure.ts`. Пресет спільної сесії перевіряє JWT і викликає `sessionAuthority` для кожного захищеного запиту. Один запит одночасно зчитує сесію та поточні ролі користувача.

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

У `main.ts` імпортуйте `configureAuth` і викличте `await configureAuth(app)` перед `await app.start()`. Збережіть реєстрацію HTTP-транспорту з кроку 2.

## Обмеження доступу до UsersService.list для адміністраторів {#gate-usersservicelist-to-admins}

У `UsersService` вимагайте автентифікованого користувача для `findById` та роль адміністратора для `list` і `create`. Збережіть тіла методів і валідацію з кроку 2.

| Метод | Доступ |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` і `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Створення початкового адміністратора {#seed-an-admin-user}

Приватно задайте `TUTORIAL_PASSWORD` для локального прикладу. Ці команди виконуються з каталогу `apps/api`. Додавання наявної електронної адреси завершиться помилкою, тож приклад не зможе перезаписати облікові дані чи ролі наявного облікового запису.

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

## Перевірка {#verify}

Запустіть API командою `pnpm dev` у терміналі зі встановленою змінною `JWT_SECRET`. У другому терміналі в `apps/api` з тим самим паролем із посібника перевірте вхід, захищений метод і відкликання сесії.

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

## Що змінилося {#whats-new}

API відповідає за видачу токенів. Titan перевіряє кожні облікові дані, знаходить поточну сесію в базі даних і передає Netron ролі викликача. Та сама політика застосовується до вебклієнта на кроці 4. Для кількох взаємодіючих бекендів див. [Спільна автентифікація](../omnitron/best-practices.md#shared-authentication-across-apps).

## Коміт {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Усунення несправностей {#troubleshooting}

| Результат | Що перевірити |
| --- | --- |
| Запуск відхиляє `JWT_SECRET` | Задайте секрет у змінних середовища процесу API. |
| Запит повертає 401 | Перевірте видавця (issuer), аудиторію (audience), термін дії bearer-токена та активність сесії. |
| Дійсна сесія отримує 403 | Перевірте політику методу та поточні ролі в PostgreSQL. |
| Сервер авторизації повертає 503 | Перевірте підключення до бази даних і журнали. Повторіть запит після відновлення. |
