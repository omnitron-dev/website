---
sidebar_position: 2
id: "de/tutorial/scaffold"
slug: "/de/docs/tutorial/scaffold"
title: "1. Projektgerüst"
description: "Leerer Ordner → funktionierendes Monorepo → „Hello World“-Titan-App."
locale: "de"
canonicalId: "tutorial/scaffold"
canonicalSha256: "59f37abbccc23efa"
---

# Schritt 1 — Projektgerüst {#step-1-scaffold}

[Prüfen Sie den Paketzugriff](../getting-started/package-registry.md#access), bevor Sie beginnen. Fügen Sie die [Registry-Zuordnung](../getting-started/package-registry.md#pnpm) in die Workspace-Datei ein, die Sie unten erstellen.

Am Ende dieses Schritts wird aus einem leeren Ordner ein pnpm-Workspace mit einer Titan-App, die „Hello“ sagt.

## Das Monorepo erstellen {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

pnpm-Workspace initialisieren:

```bash
pnpm init
```

Bearbeiten Sie die generierte `package.json`:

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

(`>=22.18.0` erfüllt die minimalen Node.js-Engines für Titan `>=22`, `netron-react` / `@omnitron-dev/testing` `>=22.12.0` und `@omnitron-dev/omnitron` `>=22.14.0`; siehe [Installationsvoraussetzungen](../getting-started/installation.md#prerequisites).)

Erstellen Sie `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Erstellen Sie eine Root-`tsconfig.json`:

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

Die Decorator-Flags sind für Titan zwingend erforderlich.

## Die erste App erstellen {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.45"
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

## Die erste Titan-App {#the-first-titan-app}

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

Installieren + ausführen:

```bash
cd ../..
pnpm install
pnpm dev
```

Sie sollten Folgendes sehen:

```
api ready on http://127.0.0.1:3001
```

Der Entwicklungsbefehl kompiliert Decorators samt ihren Metadaten, bevor Node gestartet wird. Führen Sie in einem zweiten Terminal `pnpm -F api exec tsc6 --watch` aus, um Änderungen neu zu kompilieren; Node startet neu, sobald sich das erzeugte JavaScript ändert.

## Überprüfen {#verify}

In einem weiteren Terminal, vom Workspace-Root aus:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.45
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

Ausgabe:

```text
Hello, World!
```

Die Service-Signatur wurde durchgereicht: Das serverseitige `hello(name: string): Promise<string>` ist von überall aus aufrufbar, wo `:3001` erreichbar ist.

## Was gerade passiert ist {#what-just-happened}

Die Startsequenz hat vier explizite Zuständigkeiten:

| Ihre Zeile | Was sie ausgelöst hat |
| ---------- | --------------------- |
| `@Service('greetings@1.0.0')` | Hat die Klasse als Netron-RPC-Service mit der Kennung `greetings@1.0.0` registriert |
| `@Public()` | Hat die Methode über das Netzwerk freigegeben (Standard: anonymer Zugriff erlaubt) |
| `@Module({providers: [...]})` | Hat die Klasse beim DI-Container registriert |
| `Application.create` → Transports registrieren → `app.start()` | Erstellt den Modulgraphen, startet dann die Lifecycle-Hooks und öffnet den registrierten Listener |

Das Setup bietet:
- RPC mit einer expliziten Service-Identität
- HTTP-Requests mit JSON-Payloads, wie in [den aufgezeichneten Aufrufen](../getting-started/quickstart.md#inside-the-call)
- ✓ DI-Container
- ✓ Lifecycle-Management
- ✓ Verkabelung für Graceful Shutdown

## Commit {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Fehlerbehebung {#troubleshooting}

| Symptom | Lösung |
| ------- | ------ |
| `Cannot use import statement outside a module` | Stellen Sie sicher, dass `"type": "module"` in `apps/api/package.json` gesetzt ist |
| `Decorators are not valid here` | Prüfen Sie `experimentalDecorators` + `emitDecoratorMetadata` in `tsconfig.json` |
| `EADDRINUSE :::3001` | Ein anderer Prozess belegt Port 3001; wählen Sie auf Server und Client einen freien Port |
| TypeScript-Fehler bei `@Service` | Führen Sie `pnpm install` erneut aus; stellen Sie sicher, dass `@omnitron-dev/titan` aufgelöst wurde |
