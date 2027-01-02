---
sidebar_position: 2
id: "it/tutorial/scaffold"
slug: "/it/docs/tutorial/scaffold"
title: "1. Struttura iniziale (Scaffold)"
description: "Cartella vuota → monorepo funzionante → app Titan \"hello world\"."
locale: "it"
canonicalId: "tutorial/scaffold"
canonicalSha256: "5595f5c3a6c04b26"
---

# Passo 1 — Struttura iniziale {#step-1-scaffold}

[Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima di iniziare. Includi la [mappatura del registro](../getting-started/package-registry.md#pnpm) nel file del workspace che creerai qui sotto.

Al termine di questo passaggio: una cartella vuota si trasforma in un workspace pnpm
con un'app Titan che saluta il mondo.

## Crea il monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Inizializza il workspace pnpm:

```bash
pnpm init
```

Modifica il file `package.json` generato:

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

(`>=22.18.0` soddisfa i requisiti minimi del motore Node.js per Titan `>=22`,
`netron-react` / `@omnitron-dev/testing` `>=22.12.0` e `@omnitron-dev/omnitron`
`>=22.14.0`; vedi i [Prerequisiti di installazione](../getting-started/installation.md#prerequisites).)

Crea `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Crea un file `tsconfig.json` nella radice:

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

I flag per i decoratori sono obbligatori per Titan.

## Crea la prima app {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.47"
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

## La prima app Titan {#the-first-titan-app}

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

Installa e avvia:

```bash
cd ../..
pnpm install
pnpm dev
```

Dovresti vedere:

```
api ready on http://127.0.0.1:3001
```

Il comando di sviluppo compila i decoratori con i relativi metadati prima
di avviare Node. In un secondo terminale, esegui `pnpm -F api exec tsc6 --watch`
per ricompilare le modifiche; Node si riavvia quando il JavaScript emesso cambia.

## Verifica {#verify}

In un altro terminale, dalla radice del workspace:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.47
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

Output:

```text
Hello, World!
```

La firma del servizio è stata propagata correttamente: il metodo `hello(name:
string): Promise<string>` sul server è richiamabile da ovunque possa
raggiungere `:3001`.

## Che cosa è appena successo {#what-just-happened}

La sequenza di avvio ha quattro responsabilità esplicite:

| La tua riga | Che cosa ha attivato |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | Ha registrato la classe come servizio RPC Netron identificato da `greetings@1.0.0` |
| `@Public()` | Ha esposto il metodo sulla rete (predefinito: accesso anonimo consentito) |
| `@Module({providers: [...]})` | Ha registrato la classe nel container DI |
| `Application.create` → registrazione dei trasporti → `app.start()` | Crea il grafo dei moduli, poi avvia gli hook del ciclo di vita e apre il listener registrato |

La configurazione fornisce:
- RPC con un'identità di servizio esplicita
- Richieste HTTP con payload JSON, come nelle [chiamate registrate](../getting-started/quickstart.md#inside-the-call)
- ✓ Container DI
- ✓ Gestione del ciclo di vita
- ✓ Cablaggio per lo spegnimento controllato (graceful shutdown)

## Commit {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Risoluzione dei problemi {#troubleshooting}

| Sintomo | Soluzione |
| ------- | --- |
| `Cannot use import statement outside a module` | Assicurati che `"type": "module"` sia presente in `apps/api/package.json` |
| `Decorators are not valid here` | Verifica `experimentalDecorators` + `emitDecoratorMetadata` in `tsconfig.json` |
| `EADDRINUSE :::3001` | Un altro processo sta usando la porta 3001; scegli una porta libera nel server e nel client |
| Errori TypeScript su `@Service` | Esegui nuovamente `pnpm install`; verifica che `@omnitron-dev/titan` sia stato risolto |
