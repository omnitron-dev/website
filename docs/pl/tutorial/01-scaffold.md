---
sidebar_position: 2
id: "pl/tutorial/scaffold"
slug: "/pl/docs/tutorial/scaffold"
title: "1. Szkielet projektu"
description: "Pusty katalog → działające monorepo → aplikacja Titan „hello world”."
locale: "pl"
canonicalId: "tutorial/scaffold"
canonicalSha256: "4d86872f3d8d5c5c"
---

# Krok 1 — Szkielet projektu {#step-1-scaffold}

Przed rozpoczęciem [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Dołącz [mapowanie rejestru](../getting-started/package-registry.md#pnpm) do pliku workspace, który utworzysz poniżej.

Na koniec tego kroku: pusty katalog zamieni się w workspace pnpm
z jedną aplikacją Titan zwracającą powitanie.

## Utwórz monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Zainicjalizuj workspace pnpm:

```bash
pnpm init
```

Zmodyfikuj wygenerowany plik `package.json`:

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

Utwórz plik `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Utwórz główny plik `tsconfig.json`:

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

Flagi dekoratorów są dla Titan obowiązkowe.

## Utwórz pierwszą aplikację {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.39"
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

## Pierwsza aplikacja Titan {#the-first-titan-app}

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

Zainstaluj i uruchom:

```bash
cd ../..
pnpm install
pnpm dev
```

Powinieneś zobaczyć:

```
api ready on http://127.0.0.1:3001
```

Polecenie deweloperskie kompiluje dekoratory wraz z ich metadanymi przed
uruchomieniem Node. W drugim terminalu uruchom `pnpm -F api exec tsc6 --watch`,
aby ponownie kompilować zmiany; Node uruchamia się ponownie po zmianie
wygenerowanego kodu JavaScript.

## Weryfikacja {#verify}

W kolejnym terminalu, z katalogu głównego workspace:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.39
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

Wynik:

```text
Hello, World!
```

Sygnatura usługi przeszła przez cały stos: metoda `hello(name:
string): Promise<string>` na serwerze może być wywołana z każdego
miejsca mającego dostęp do `:3001`.

## Co się właśnie stało {#what-just-happened}

Sekwencja uruchamiania obejmuje cztery jawne zadania:

| Twój kod | Co uruchomił |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | Zarejestrował klasę jako usługę RPC Netron identyfikowaną przez `greetings@1.0.0` |
| `@Public()` | Udostępnił metodę w sieci (domyślnie: dozwolony dostęp anonimowy) |
| `@Module({providers: [...]})` | Zarejestrował klasę w kontenerze DI |
| `Application.create` → rejestracja transportów → `app.start()` | Tworzy graf modułów, następnie uruchamia hooki cyklu życia i otwiera zarejestrowany listener |

Konfiguracja zapewnia:
- RPC z jawną tożsamością usługi
- Żądania HTTP z ładunkami JSON, jak w [zarejestrowanych wywołaniach](../getting-started/quickstart.md#inside-the-call)
- ✓ Kontener DI
- ✓ Zarządzanie cyklem życia
- ✓ Obsługę łagodnego zamykania (graceful shutdown)

## Zatwierdź zmiany {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Rozwiązywanie problemów {#troubleshooting}

| Objaw | Rozwiązanie |
| ------- | --- |
| `Cannot use import statement outside a module` | Upewnij się, że w `apps/api/package.json` znajduje się `"type": "module"` |
| `Decorators are not valid here` | Sprawdź `experimentalDecorators` + `emitDecoratorMetadata` w `tsconfig.json` |
| `EADDRINUSE :::3001` | Inny proces zajmuje port 3001; wybierz wolny port na serwerze i kliencie |
| Błędy TypeScript dla `@Service` | Uruchom ponownie `pnpm install`; upewnij się, że pakiet `@omnitron-dev/titan` został poprawnie rozwiązany |
