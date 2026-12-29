---
sidebar_position: 2
id: "pt-br/tutorial/scaffold"
slug: "/pt-br/docs/tutorial/scaffold"
title: "1. Estrutura inicial"
description: "Pasta vazia → monorepo funcional → aplicação Titan \"hello world\"."
locale: "pt-br"
canonicalId: "tutorial/scaffold"
canonicalSha256: "cbdb379171ae39a4"
---

# Passo 1 — Estrutura inicial {#step-1-scaffold}

[Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de começar. Inclua o [mapeamento de registro](../getting-started/package-registry.md#pnpm) no arquivo de workspace que você criar abaixo.

Ao final deste passo: uma pasta vazia se transforma em um workspace pnpm com uma aplicação Titan dizendo olá.

## Crie o monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Inicialize o workspace pnpm:

```bash
pnpm init
```

Edite o `package.json` gerado:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.16.1",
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

Crie o `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Crie um `tsconfig.json` na raiz:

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

As flags de decorator são obrigatórias para o Titan.

## Crie a primeira aplicação {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.43"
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

## A primeira aplicação Titan {#the-first-titan-app}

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

Instale e execute:

```bash
cd ../..
pnpm install
pnpm dev
```

Você deve ver:

```
api ready on http://127.0.0.1:3001
```

O comando de desenvolvimento compila os decorators com seus metadados antes de iniciar o Node. Em um segundo terminal, execute `pnpm -F api exec tsc6 --watch` para recompilar as alterações; o Node reinicia quando o JavaScript emitido muda.

## Verifique {#verify}

Em outro terminal, a partir da raiz do workspace:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.43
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

Saída:

```text
Hello, World!
```

A assinatura do serviço foi propagada de ponta a ponta: o método do servidor `hello(name: string): Promise<string>` pode ser chamado de qualquer lugar que alcance `:3001`.

## O que acabou de acontecer {#what-just-happened}

A sequência de inicialização tem quatro responsabilidades explícitas:

| Sua linha | O que ela acionou |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | Registrou a classe como um serviço RPC do Netron identificado por `greetings@1.0.0` |
| `@Public()` | Expôs o método na rede (padrão: acesso anônimo permitido) |
| `@Module({providers: [...]})` | Registrou a classe no contêiner de DI |
| `Application.create` → registrar transportes → `app.start()` | Cria o grafo de módulos, depois inicia os hooks de ciclo de vida e abre o listener registrado |

A configuração fornece:
- RPC com uma identidade de serviço explícita
- Requisições HTTP com payloads JSON, como nas [chamadas registradas](../getting-started/quickstart.md#inside-the-call)
- ✓ Contêiner de DI
- ✓ Gerenciamento de ciclo de vida
- ✓ Configuração de encerramento gracioso

## Commit {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Solução de problemas {#troubleshooting}

| Sintoma | Solução |
| ------- | ------- |
| `Cannot use import statement outside a module` | Garanta `"type": "module"` em `apps/api/package.json` |
| `Decorators are not valid here` | Verifique `experimentalDecorators` + `emitDecoratorMetadata` no `tsconfig.json` |
| `EADDRINUSE :::3001` | Outro processo está na porta 3001; escolha uma porta livre no servidor e no cliente |
| Erros de TypeScript em `@Service` | Execute `pnpm install` novamente; garanta que `@omnitron-dev/titan` foi resolvido |
