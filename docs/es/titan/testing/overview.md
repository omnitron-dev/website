---
sidebar_position: 1
id: "es/titan/testing/overview"
slug: "/es/docs/titan/testing/overview"
title: "Pruebas"
description: "Pruebas unitarias, de integración y de extremo a extremo: patrones que escalan."
locale: "es"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Pruebas {#testing}

Titan está diseñado para probarse en tres capas, cada una con un propósito distinto:

| Capa              | Qué prueba                                                   | Velocidad         |
| ----------------- | ------------------------------------------------------------ | ----------------- |
| Unitarias         | Una clase con dependencias simuladas                         | <1 ms / prueba    |
| Integración       | Varias clases a través del contenedor, implementaciones falsas reales | 10 ms / prueba    |
| Extremo a extremo | Toda la aplicación sobre un transporte real, backend real    | 100 ms / prueba   |

La pirámide: muchas pruebas unitarias, menos de integración y aún menos e2e.

Esta página es el punto de entrada. Más detalles en:

- [Sobrescrituras de DI](./di-overrides.md) — patrones para simular dependencias a través del contenedor.
- [Integración](./integration.md) — arranques parciales de la aplicación, ConfigModule y LoggerModule reales, y todo lo demás simulado.

## El patrón de pruebas unitarias {#the-unit-test-pattern}

Un `@Service` es simplemente una clase. Pruébalo como tal:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Sin contenedor, sin aplicación, sin Netron. Solo la clase y sus dependencias.

Este es el nivel adecuado para las pruebas de **lógica de negocio**. Se ejecutan en microsegundos. Puedes tener miles.

## Cuándo usar el contenedor {#when-to-use-the-container}

Usa el contenedor (y una `Application` real) cuando:

- Estás probando el **cableado** — ¿este módulo exporta realmente los proveedores correctos?
- Estás probando el **ciclo de vida** — ¿se ejecuta mi `onInit` después de que la base de datos se conecte?
- Estás probando **decoradores** — ¿`@Cacheable` (de `@omnitron-dev/titan-cache`) realmente hace cortocircuito en un acierto?

Para todos estos casos, consulta [Sobrescrituras de DI](./di-overrides.md) e [Integración](./integration.md).

## Cuándo pasar a pruebas de extremo a extremo {#when-to-go-end-to-end}

Las pruebas de extremo a extremo arrancan una `Application` real, enlazan un transporte real y la controlan con un segundo `Netron` actuando como cliente. Úsalas con moderación: detectan errores de formato de transmisión y de transporte que las pruebas unitarias pasan por alto, pero son lentas.

(`NetronClient` de `@omnitron-dev/netron-browser` es el cliente de *navegador*. Funciona contra el mismo servidor, pero una prueba de Node no lo necesita y tendría que asumir esa dependencia adicional.)

Patrón:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Dos detalles que conviene conocer antes de depurarlas:

- **`transportServers.get('http')!.port`** es el puerto enlazado; con `port: 0` es el que eligió el sistema operativo. El servidor también tiene una propiedad `address`, pero es una **cadena que contiene el host**, no un método `address()` al estilo de `net.Server`; llamarla lanza una excepción.
- **El orden de registro es determinante.** `app.start()` inicia Netron, por lo que un transporte registrado después nunca se enlaza y `netron.start()` informa `Netron already started`.

## La proporción adecuada {#the-right-ratio}

Un servicio típico de Titan termina teniendo:

- **80 % de pruebas unitarias** — rápidas, enfocadas, únicamente de lógica de negocio.
- **15 % de pruebas de integración** — cableado, ciclo de vida, composición de módulos.
- **5 % de pruebas e2e** — flujos felices a través de la red.

Si te encuentras escribiendo muchas pruebas de integración para un solo servicio, el servicio está haciendo demasiado. Divídelo.

Las [pruebas de integración](./integration.md) arrancan una `Application` real con infraestructura simulada y ejercitan los servicios a través del contenedor.
