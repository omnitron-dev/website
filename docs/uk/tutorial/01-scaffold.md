---
sidebar_position: 2
id: "uk/tutorial/scaffold"
slug: "/uk/docs/tutorial/scaffold"
title: "1. Створення каркаса"
description: "Порожня тека → робочий монорепозиторій → застосунок Titan «hello world»."
locale: "uk"
canonicalId: "tutorial/scaffold"
canonicalSha256: "7a7d7d1da24e9708"
---

# Крок 1 — Створення каркаса {#step-1-scaffold}

[Перевірте доступ до пакетів](../getting-started/package-registry.md#access) перед початком. Додайте [зіставлення реєстрів](../getting-started/package-registry.md#pnpm) до файлу робочого простору, який ви створите нижче.

Наприкінці цього кроку порожня тека перетвориться на робочий простір pnpm
з одним застосунком Titan, що вітається зі світом.

## Створення монорепозиторію {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Ініціалізуйте робочий простір pnpm:

```bash
pnpm init
```

Відредагуйте згенерований `package.json`:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

(`>=22.18.0` задовольняє мінімальні вимоги до версії Node.js для Titan `>=22`,
`netron-react` / `@omnitron-dev/testing` `>=22.12.0` та `@omnitron-dev/omnitron`
`>=22.14.0`; див. [Попередні вимоги для встановлення](../getting-started/installation.md#prerequisites).)

Створіть `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Створіть кореневий `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

Прапорці декораторів є обов'язковими для Titan.

## Створення першого застосунку {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.51"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## Перший застосунок Titan {#the-first-titan-app}

`apps/api/src/main.ts`:

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

Встановіть та запустіть:

```bash
cd ../..
pnpm install
pnpm dev
```

Ви повинні побачити:

```
api ready on http://127.0.0.1:3001
```

Команда розробки компілює декоратори разом з їхніми метаданими перед
запуском Node. У другому терміналі виконайте `pnpm -F api exec tsc6 --watch`,
щоб перекомпілювати зміни; Node перезапуститься, щойно зміниться згенерований JavaScript.

## Перевірка {#verify}

В іншому терміналі з кореня робочого простору:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.51
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

Вивід:

```text
Hello, World!
```

Сигнатура сервісу пройшла крізь увесь стек: серверний метод `hello(name:
string): Promise<string>` можна викликати звідусіль, звідки доступний
порт `:3001`.

## Що щойно сталося {#what-just-happened}

Послідовність запуску має чотири явні зони відповідальності:

| Ваш рядок | Що він ініціював |
| --------- | ---------------- |
| `@Service('greetings@1.0.0')` | Зареєстрував клас як RPC-сервіс Netron з ідентифікатором `greetings@1.0.0` |
| `@Public()` | Відкрив метод для мережевих викликів (за замовчуванням дозволено анонімний доступ) |
| `@Module({providers: [...]})` | Зареєстрував клас у DI-контейнері |
| `Application.create` → реєстрація транспортів → `app.start()` | Створює граф модулів, після чого запускає хуки життєвого циклу та відкриває зареєстрований слухач |

Таке налаштування забезпечує:
- RPC із явним ідентифікатором сервісу
- HTTP-запити з JSON-корисним навантаженням, як у [зафіксованих викликах](../getting-started/quickstart.md#inside-the-call)
- ✓ DI-контейнер
- ✓ Керування життєвим циклом
- ✓ Підключення коректного завершення роботи

## Коміт {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Усунення несправностей {#troubleshooting}

| Симптом | Виправлення |
| ------- | ----------- |
| `Cannot use import statement outside a module` | Переконайтеся, що в `apps/api/package.json` вказано `"type": "module"` |
| `Decorators are not valid here` | Перевірте наявність `experimentalDecorators` + `emitDecoratorMetadata` у `tsconfig.json` |
| `EADDRINUSE :::3001` | Порт 3001 зайнятий іншим процесом; виберіть вільний порт на сервері та клієнті |
| Помилки TypeScript для `@Service` | Виконайте `pnpm install` ще раз; переконайтеся, що `@omnitron-dev/titan` успішно розв'язано |
