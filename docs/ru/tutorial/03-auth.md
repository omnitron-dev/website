---
sidebar_position: 4
id: "ru/tutorial/auth"
slug: "/ru/docs/tutorial/auth"
title: "3. Аутентификация"
description: "Выпустите короткоживущий токен доступа, привяжите его к сессии в базе данных и примените проверку ролей при вызовах Netron."
locale: "ru"
canonicalId: "tutorial/auth"
canonicalSha256: "46e00183ec4d6435"
---

# Шаг 3 — Вход в систему и авторизация запросов {#step-3-sign-in-and-authorize-requests}

Пользователь входит в систему один раз и предъявляет bearer-токен при последующих запросах. Сессия и текущие роли хранятся в PostgreSQL. Выход из системы отзывает эту сессию, включая запросы с ранее выпущенным токеном.

## Добавление аутентификации {#add-the-auth-module--redis}

Из корня рабочего пространства установите верификатор, хешер паролей и издатель токенов в приложении API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.43 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Храните это значение в переменных окружения процесса API. В этом руководстве издатель и верификатор используют один и тот же секрет. Генерация нового секрета делает ранее подписанные токены недействительными.

## Дополнения схемы {#schema-additions}

Примените `apps/api/migrations/002_auth.sql` к базе данных руководства.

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

Расширьте `apps/api/src/db/schema.ts`. Существующие пользователи смогут входить в систему после установки пароля. Репозиторий из шага 2 по-прежнему возвращает только свои четыре публичных столбца.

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

## Сервис аутентификации {#auth-service}

В `apps/api/src/auth/settings.ts` считайте конфигурацию подписи один раз при запуске.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

В `apps/api/src/auth/auth.service.ts` выпустите 15-минутный токен и запишите его сессию перед тем, как вернуть его. Хеш пароля остаётся в процессе API. Сервер получает сессию для отзыва из верифицированного вызова.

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

## Подключение модуля {#wire-the-module}

Сохраните конфигурацию `TitanDatabaseModule` из шага 2, включая `camelCase: true`. В `AppModule` добавьте `TitanAuthModule.forRoot(authSettings)` в `imports`, а `AuthService` — в `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Добавьте `apps/api/src/auth/configure.ts`. Пресет общей сессии проверяет JWT и вызывает `sessionAuthority` для каждого защищённого запроса. Один запрос считывает сессию и текущие роли пользователя вместе.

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

В `main.ts` импортируйте `configureAuth` и вызовите `await configureAuth(app)` перед `await app.start()`. Сохраните регистрацию HTTP-транспорта из шага 2.

## Ограничение доступа к UsersService.list только для администраторов {#gate-usersservicelist-to-admins}

В `UsersService` требуйте авторизованного пользователя для `findById` и роль администратора для `list` и `create`. Сохраните тела методов и валидацию из шага 2.

| Метод | Доступ |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` и `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Создание начального администратора {#seed-an-admin-user}

Задайте `TUTORIAL_PASSWORD` локально для этого примера. Эти команды выполняются из `apps/api`. Повторное добавление уже существующего email завершится ошибкой, поэтому пример не сможет перезаписать учётные данные или роли существующего аккаунта.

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

## Проверка {#verify}

Запустите API командой `pnpm dev` в оболочке с установленной переменной `JWT_SECRET`. Из второй оболочки в каталоге `apps/api` с тем же паролем для руководства проверьте вход в систему, защищённый метод и отзыв сессии.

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

## Что изменилось {#whats-new}

API отвечает за выпуск токенов. Titan проверяет каждые учётные данные, определяет текущую сессию в базе данных и передаёт Netron роли вызывающей стороны. Та же политика применяется к веб-клиенту на шаге 4. Для нескольких взаимодействующих бэкендов см. [Общая аутентификация](../omnitron/best-practices.md#shared-authentication-across-apps).

## Коммит {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Устранение неполадок {#troubleshooting}

| Результат | Что проверить |
| --- | --- |
| Запуск отклоняет `JWT_SECRET` | Задайте секрет в переменных окружения процесса API. |
| Запрос возвращает 401 | Проверьте издателя, аудиторию, срок действия bearer-токена и активную сессию. |
| Действующая сессия получает 403 | Проверьте политику метода и текущие роли в PostgreSQL. |
| Служба авторизации возвращает 503 | Проверьте подключение к базе данных и логи. Повторите запрос после восстановления. |
