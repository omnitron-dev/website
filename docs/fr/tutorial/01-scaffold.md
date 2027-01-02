---
sidebar_position: 2
id: "fr/tutorial/scaffold"
slug: "/fr/docs/tutorial/scaffold"
title: "1. Structure initiale"
description: "Dossier vide → monorepo fonctionnel → application Titan « hello world »."
locale: "fr"
canonicalId: "tutorial/scaffold"
canonicalSha256: "7a7d7d1da24e9708"
---

# Étape 1 — Structure initiale {#step-1-scaffold}

[Vérifiez l'accès aux paquets](../getting-started/package-registry.md#access) avant de commencer. Incluez le [mappage du registre](../getting-started/package-registry.md#pnpm) dans le fichier d'espace de travail que vous créez ci-dessous.

À la fin de cette étape : un dossier vide se transforme en un espace de travail pnpm doté d'une application Titan qui dit bonjour.

## Créer le monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Initialisez l'espace de travail pnpm :

```bash
pnpm init
```

Modifiez le fichier `package.json` généré :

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

(`>=22.18.0` satisfait les versions minimales de Node.js requises pour Titan `>=22`, `netron-react` / `@omnitron-dev/testing` `>=22.12.0` et `@omnitron-dev/omnitron` `>=22.14.0` ; voir les [prérequis d'installation](../getting-started/installation.md#prerequisites).)

Créez `pnpm-workspace.yaml` :

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Créez un fichier `tsconfig.json` à la racine :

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

Les options relatives aux décorateurs sont obligatoires pour Titan.

## Créer la première application {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json` :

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

`apps/api/tsconfig.json` :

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

## La première application Titan {#the-first-titan-app}

`apps/api/src/main.ts` :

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

Installez et exécutez :

```bash
cd ../..
pnpm install
pnpm dev
```

Vous devriez voir :

```
api ready on http://127.0.0.1:3001
```

La commande de développement compile les décorateurs avec leurs métadonnées avant de démarrer Node. Dans un second terminal, exécutez `pnpm -F api exec tsc6 --watch` pour recompiler vos modifications ; Node redémarre lorsque le JavaScript émis change.

## Vérifier {#verify}

Dans un autre terminal, depuis la racine de l'espace de travail :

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

Sortie :

```text
Hello, World!
```

La signature du service a été propagée de bout en bout : la méthode serveur `hello(name: string): Promise<string>` est appelable depuis n'importe où pouvant joindre `:3001`.

## Ce qui vient de se passer {#what-just-happened}

La séquence de démarrage comporte quatre responsabilités explicites :

| Votre ligne | Ce qu'elle a déclenché |
| ----------- | ---------------------- |
| `@Service('greetings@1.0.0')` | A enregistré la classe comme service RPC Netron identifié par `greetings@1.0.0` |
| `@Public()` | A exposé la méthode sur le réseau (par défaut : accès anonyme autorisé) |
| `@Module({providers: [...]})` | A enregistré la classe auprès du conteneur d'injection de dépendances (DI) |
| `Application.create` → enregistrement des transports → `app.start()` | Crée le graphe des modules, puis démarre les hooks de cycle de vie et ouvre l'écouteur enregistré |

Cette configuration fournit :
- Du RPC avec une identité de service explicite
- Des requêtes HTTP avec charges utiles JSON, comme dans [les appels enregistrés](../getting-started/quickstart.md#inside-the-call)
- ✓ Conteneur d'injection de dépendances (DI)
- ✓ Gestion du cycle de vie
- ✓ Câblage d'arrêt gracieux

## Effectuer un commit {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Dépannage {#troubleshooting}

| Symptôme | Solution |
| -------- | -------- |
| `Cannot use import statement outside a module` | Assurez-vous de la présence de `"type": "module"` dans `apps/api/package.json` |
| `Decorators are not valid here` | Vérifiez `experimentalDecorators` + `emitDecoratorMetadata` dans `tsconfig.json` |
| `EADDRINUSE :::3001` | Un autre processus utilise le port 3001 ; choisissez un port libre dans le serveur et le client |
| Erreurs TypeScript sur `@Service` | Exécutez `pnpm install` de nouveau ; vérifiez que `@omnitron-dev/titan` est bien résolu |
