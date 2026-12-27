---
sidebar_position: 1
id: "es/titan/migrations/index"
slug: "/es/docs/titan/migrations"
title: "Guías de migración"
description: "Migra un servicio existente a Titan, paso a paso y un aspecto a la vez."
locale: "es"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Guías de migración {#migration-guides}

¿Vienes de otro framework o de una pila de Node construida manualmente? Estas guías cubren los puntos de partida más comunes y muestran cómo se ve la pieza equivalente en Titan.

El consejo para todos los casos es el mismo: **migra un aspecto a la vez**. No intentes pasar toda la base de código a Titan en un único PR. Empieza por una de estas opciones:

- Un nuevo módulo de funcionalidad: escríbelo al estilo de Titan; todo lo demás permanece donde está.
- Un aspecto existente (autenticación, métricas, programación de tareas): sustituye solo esa parte y deja la lógica de negocio intacta.
- La capa de arranque: mueve el punto de entrada de la aplicación a `Application.create` de Titan; mantén tus servicios existentes como proveedores `@Injectable`.

## Guías {#guides}

| Origen                                            | Qué conservas y qué reemplazas                                                          |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Desde NestJS](./from-nestjs.md)                  | La mayoría de los conceptos tienen correspondencia 1:1; las diferencias están en los nombres de los decoradores, `Netron` para RPC y el ciclo de vida |
| [Desde Express / Fastify sin framework](./from-express.md) | Añade estructura: sistema de módulos, contenedor de DI, ciclo de vida y RPC tipado |
| [Desde prom-client](./from-prom-client.md)        | Reemplaza únicamente la capa de métricas; conserva todo lo demás                        |

## Patrones comunes independientemente del origen {#common-patterns-regardless-of-source}

### Strangler fig: módulo por módulo {#strangler-fig--module-by-module}

La estrategia de migración más segura es el patrón **strangler fig**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

En cada punto de control, la aplicación arranca, las pruebas pasan y producción sigue funcionando.

### Integración en tiempo de arranque {#boot-time-bridging}

Si tu aplicación heredada tiene su propio arranque, envuélvela con `Application.create({ providers: [...] })` de Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

El código heredado sigue funcionando; los nuevos módulos de Titan pueden usar `@Inject` sobre él; y puedes migrar a tu propio ritmo.

### Puentes bidireccionales {#two-way-bridges}

Un servicio de Titan puede llamar a una función heredada; una función heredada puede llamar a un servicio de Titan mediante el contenedor. Usa esto para migrar de forma incremental sin duplicar lógica.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Pruebas durante la migración {#testing-during-migration}

Ejecuta el código nuevo bajo las mismas pruebas de integración que el código heredado. Si puedes sustituir implementaciones en DI, puedes:

1. Ejecutar las pruebas contra la implementación heredada — en verde.
2. Cambiar el enlace de DI a la implementación de Titan — volver a ejecutar las pruebas — en verde.
3. Eliminar el código heredado.

Esto detecta desviaciones de comportamiento de inmediato.

## Véase también {#see-also}

- [Buenas prácticas / Estructuración de servicios](../best-practices/structuring-services.md) — dónde encajan los servicios al estilo de Titan
- [Sistema de módulos / Definición de módulos](../modules-system/defining-modules.md) — la nueva unidad de composición
- [Pruebas](../testing/overview.md) — cómo verificar la migración
