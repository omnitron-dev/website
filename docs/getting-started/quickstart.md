---
id: "getting-started/quickstart"
slug: "/docs/getting-started/quickstart"
sidebar_position: 2
title: Quickstart
description: Compile a Titan service, bind an HTTP transport, and call it from a typed client.
---

# Your first service

Run two Node processes on your laptop. One listens on `127.0.0.1:3000`.
The other calls `signals.read()` and should print `{ status: 'online' }`.

You need **Node.js 22+**, npm and two terminals. The [registry allows public reads](./package-registry.md#access).
This example runs without a database, Docker or a supervisor.

## Inside the call {#inside-the-call}

The client sends a `POST` to `/netron/invoke`. Both calls below reached
the same server. Switch versions to compare the recorded replies from SDK
0.4.47. This page sends no requests to your machine.

<RequestTrace hydrate="visible" />

With `signals@1.0.0`, the server returns HTTP 200 and the client resolves to
`{ status: 'online' }`. Ask for `signals@2.0.0` instead and the server
returns HTTP 404. The method name is valid in both calls. The service version
decides whether the request reaches the method.

## 1. Create the project {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.47 @omnitron-dev/netron-browser@0.4.47
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Keep `package-lock.json` and the project registry URL together. For an existing
workspace, check [scope routing](./package-registry.md#project). Create `tsconfig.json` in the project root.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

The pinned compiler provides `tsc6` and emits the decorator metadata Titan uses.
Node's built-in TypeScript stripping does not compile those decorators.

## 2. Declare the service {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` gives the service its wire identity. `@Public()` exposes the
method to RPC callers. This example has no authentication and accepts no
arguments; it is intended to run on your local machine.

## 3. Register the module and transport {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Register transports **before** `app.start()`. Registration stores the server
configuration; startup opens the listener and exposes service instances.
The application installs graceful shutdown handlers by default.

Compile and run:

```bash
npm exec -- tsc6
node dist/main.js
```

Keep this terminal running. The readiness message appears after startup
completes. Stop the process with Ctrl+C when finished.

## 4. Make a typed call {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

In a second terminal, from the same project directory:

```bash
npm exec -- tsc6
node dist/client.js
```

Expected output:

```text
{ status: 'online' }
```

The client imports only the service **type**. The backend implementation stays on the server.

To reproduce the 404, change only the client string to `signals@2.0.0`,
compile again and run the client. The server should stay up. Restore the
original version and rerun the client to verify recovery. Stop the server
in the first terminal with Ctrl+C.

## If it fails {#if-it-fails}

| Symptom | Check |
| --- | --- |
| Package access denied | [Check the registry URL and scope rules](./package-registry.md#troubleshooting) before retrying. |
| `EADDRINUSE` | Another process owns port 3000. Choose a free port in both files. |
| Connection refused | Start the server first and confirm its readiness message. |
| Service not found | Match `signals@1.0.0` exactly and register the class as a provider. |
| Decorator compilation error | Use the configuration above and compile with `tsc6`. |
| `Netron is unavailable` | Keep Titan's core modules enabled for this example. |

## Extend the service {#extend-the-service}

Add [validation](../titan/validation/overview.md) before accepting untrusted
inputs and [authentication](../titan/netron/authentication.md) before exposing
protected methods. Types alone enforce neither boundary.

Continue with the [application lifecycle](../titan/application/index.md),
[transport reference](../titan/netron/transports.md), or
[React bindings](../frontend/netron/react.md).
