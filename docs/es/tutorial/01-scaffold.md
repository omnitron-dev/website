---
sidebar_position: 2
id: "es/tutorial/scaffold"
slug: "/es/docs/tutorial/scaffold"
title: "1. Estructura inicial"
description: "Carpeta vacía → monorepo funcional → aplicación Titan «hola mundo»."
locale: "es"
canonicalId: "tutorial/scaffold"
canonicalSha256: "5fe265de179bdd4d"
---

# Paso 1 — Estructura inicial {#step-1-scaffold}

[Comprueba el acceso a paquetes](../getting-started/package-registry.md#access) antes de empezar. Incluye la [asignación del registro](../getting-started/package-registry.md#pnpm) en el archivo del espacio de trabajo que crearás a continuación.

Al final de este paso: una carpeta vacía se convierte en un espacio de
trabajo de pnpm con una aplicación Titan que dice hola.

## Crear el monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Inicializa el espacio de trabajo de pnpm:

```bash
pnpm init
```

Edita el `package.json` generado:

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

Crea `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Crea un `tsconfig.json` raíz:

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

Las opciones de decoradores son obligatorias para Titan.

## Crear la primera aplicación {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.41"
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

## La primera aplicación Titan {#the-first-titan-app}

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

Instala y ejecuta:

```bash
cd ../..
pnpm install
pnpm dev
```

Deberías ver:

```
api ready on http://127.0.0.1:3001
```

El comando de desarrollo compila los decoradores junto con sus metadatos
antes de iniciar Node. En una segunda terminal, ejecuta `pnpm -F api exec tsc6 --watch`
para recompilar los cambios; Node se reinicia cuando cambia el JavaScript emitido.

## Verificar {#verify}

En otra terminal, desde la raíz del espacio de trabajo:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.41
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

Salida:

```text
Hello, World!
```

La firma del servicio se mantuvo de extremo a extremo: `hello(name:
string): Promise<string>` en el servidor puede invocarse desde cualquier
lugar que pueda alcanzar `:3001`.

## Qué acaba de ocurrir {#what-just-happened}

La secuencia de inicio tiene cuatro responsabilidades explícitas:

| Tu línea | Qué desencadenó |
| -------- | ----------------- |
| `@Service('greetings@1.0.0')` | Registró la clase como un servicio RPC de Netron identificado por `greetings@1.0.0` |
| `@Public()` | Expuso el método en la red (por defecto: se permite acceso anónimo) |
| `@Module({providers: [...]})` | Registró la clase en el contenedor de inyección de dependencias (DI) |
| `Application.create` → registrar transportes → `app.start()` | Crea el grafo de módulos, luego inicia los hooks de ciclo de vida y abre el listener registrado |

La configuración proporciona:
- RPC con una identidad de servicio explícita
- Peticiones HTTP con payloads JSON, como en [las llamadas registradas](../getting-started/quickstart.md#inside-the-call)
- ✓ Contenedor DI
- ✓ Gestión del ciclo de vida
- ✓ Cableado de apagado elegante

## Confirmar cambios {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Solución de problemas {#troubleshooting}

| Síntoma | Solución |
| ------- | -------- |
| `Cannot use import statement outside a module` | Asegúrate de incluir `"type": "module"` en `apps/api/package.json` |
| `Decorators are not valid here` | Comprueba `experimentalDecorators` + `emitDecoratorMetadata` en `tsconfig.json` |
| `EADDRINUSE :::3001` | Otro proceso está usando el puerto 3001; elige un puerto libre en el servidor y en el cliente |
| Errores de TypeScript en `@Service` | Ejecuta `pnpm install` de nuevo; asegúrate de que `@omnitron-dev/titan` se resolvió correctamente |
