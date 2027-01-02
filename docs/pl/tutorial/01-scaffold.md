---
sidebar_position: 2
id: "pl/tutorial/scaffold"
slug: "/pl/docs/tutorial/scaffold"
title: "1. Szkielet projektu"
description: "Pusty katalog → działające monorepo → aplikacja „hello world” w Titan."
locale: "pl"
canonicalId: "tutorial/scaffold"
canonicalSha256: "7a7d7d1da24e9708"
---

# Krok 1 — Szkielet projektu {#step-1-scaffold}

Przed rozpoczęciem [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Dołącz [mapowanie rejestru](../getting-started/package-registry.md#pnpm) do pliku workspace, który utworzysz poniżej.

Na koniec tego kroku pusty katalog zamieni się w workspace pnpm z jedną aplikacją Titan witającą użytkownika.

## Tworzenie monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Zainicjuj workspace pnpm:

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

(`>=22.18.0` spełnia minimalne wymagania silnika Node.js dla Titan `>=22`, `netron-react` / `@omnitron-dev/testing` `>=22.12.0` oraz `@omnitron-dev/omnitron` `>=22.14.0`; zobacz [wymagania instalacyjne](../getting-started/installation.md#prerequisites).)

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

## Tworzenie pierwszej aplikacji {#create-the-first-app}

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

Instalacja i uruchomienie:

```bash
cd ../..
pnpm install
pnpm dev
```

Powinieneś zobaczyć:

```
api ready on http://127.0.0.1:3001
```

Polecenie deweloperskie kompiluje dekoratory wraz z ich metadanymi przed uruchomieniem Node. W drugim terminalu uruchom `pnpm -F api exec tsc6 --watch`, aby automatycznie rekompilować wprowadzane zmiany; Node zrestartuje się, gdy zmieni się wygenerowany kod JavaScript.

## Weryfikacja {#verify}

W kolejnym terminalu, w katalogu głównym workspace:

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

Wynik:

```text
Hello, World!
```

Sygnatura serwisu została poprawnie udostępniona: metoda serwera `hello(name: string): Promise<string>` jest wywoływalna z każdego miejsca, które ma dostęp do `:3001`.

## Co się właśnie wydarzyło {#what-just-happened}

Sekwencja startowa realizuje cztery wyraźne zadania:

| Twoja linia | Co wywołała |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | Zarejestrowała klasę jako serwis RPC Netron z identyfikatorem `greetings@1.0.0` |
| `@Public()` | Udostępniła metodę w sieci (domyślnie: dozwolony dostęp anonimowy) |
| `@Module({providers: [...]})` | Zarejestrowała klasę w kontenerze DI |
| `Application.create` → rejestracja transportów → `app.start()` | Tworzy graf modułów, następnie uruchamia hooki cyklu życia i otwiera zarejestrowany listener |

Ta konfiguracja zapewnia:
- RPC z jawnym identyfikatorem serwisu
- Żądania HTTP z ładunkiem JSON, tak jak w [zarejestrowanych wywołaniach](../getting-started/quickstart.md#inside-the-call)
- ✓ Kontener DI
- ✓ Zarządzanie cyklem życia
- ✓ Obsługę kontrolowanego zamykania (graceful shutdown)

## Zatwierdzenie zmian {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Rozwiązywanie problemów {#troubleshooting}

| Objaw | Rozwiązanie |
| ------- | --- |
| `Cannot use import statement outside a module` | Upewnij się, że w `apps/api/package.json` znajduje się `"type": "module"` |
| `Decorators are not valid here` | Sprawdź flagi `experimentalDecorators` + `emitDecoratorMetadata` w `tsconfig.json` |
| `EADDRINUSE :::3001` | Inny proces zajmuje port 3001; wybierz wolny port po stronie serwera i klienta |
| Błędy TypeScript dotyczące `@Service` | Uruchom ponownie `pnpm install`; upewnij się, że pakiet `@omnitron-dev/titan` został poprawnie rozwiązany |
