---
sidebar_position: 1
id: "es/titan/modules-system/defining-modules"
slug: "/es/docs/titan/modules-system/defining-modules"
title: "Definición de módulos"
description: "La unidad de composición en Titan: qué es un módulo, cómo se compone y cómo diseñarlo bien."
locale: "es"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Definición de módulos {#defining-modules}

Un módulo es la unidad de composición en Titan. Es una clase con un
decorador `@Module` que declara tres conjuntos:

- **`providers`** — lo que este módulo *aporta* al contenedor.
- **`imports`** — lo que este módulo *necesita* de otros módulos.
- **`exports`** — lo que este módulo *expone* a quienes lo importan.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Esa es toda la superficie de la mayoría de los módulos.

## La regla de visibilidad {#the-visibility-rule}

Un proveedor es visible para:

1. **Otros proveedores del mismo módulo** — siempre.
2. **Proveedores en módulos que importan este módulo** — solo si el
   proveedor figura en `exports`.

Un proveedor que está en `providers` pero no en `exports` es **privado del módulo**.
Los servicios de este módulo pueden inyectarlo, pero otro módulo que
importe este no puede verlo.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Esta es la misma regla de encapsulación que ofrecen los módulos en
cualquier sistema modular. Úsala. Un módulo que lo exporta todo es más
difícil de refactorizar que uno que exporta únicamente su superficie pública.

## La regla de composición {#the-composition-rule}

`imports` es transitivo en una dirección: si `A` importa `B`, entonces `A`
puede usar las exportaciones de `B`. **No** es transitivo a través de
niveles intermedios: si `A` importa `B` y `B` importa `C`, `A` no ve
automáticamente las exportaciones de `C`, a menos que `B` las reexporte.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Reexporta cuando quieras *empaquetar* una dependencia dentro de tu
contrato público. De lo contrario, quienes importan deben importar
directamente lo que necesiten.

## Un ejemplo completo {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Lee la estructura de arriba abajo:

- `UsersRepository` es privado del módulo. Contiene un `ConfigService`
  inyectado (visible porque importamos `ConfigModule`).
- `UsersService` se exporta. Depende de `UsersRepository` (del mismo
  módulo) y de `LoggerService` (importado).
- `UsersModule` exporta `UsersService` para que otros módulos que importen
  `UsersModule` puedan inyectarlo.

## El módulo raíz {#the-root-module}

Hay un módulo especial: el que pasas a `Application.create`. Es la
**raíz**. Los `imports` transitivos del módulo raíz conforman todo el
contenedor.

Un módulo raíz normalmente no tiene proveedores propios; simplemente
compone los demás:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Esta es una convención sólida. Significa que el módulo raíz es el
«manifiesto» de tu aplicación: abre `AppModule` y verás de qué está
hecha la aplicación.

## Módulos estáticos frente a dinámicos {#static-vs-dynamic-modules}

El ejemplo anterior es un **módulo estático**: tiene una estructura fija
declarada en el momento de definir la clase. La mayoría de los módulos
de tu base de código serán estáticos.

Un **módulo dinámico** se crea mediante un método estático `forRoot()` /
`forFeature()` que devuelve un `DynamicModule`. Los módulos dinámicos
reciben configuración:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Consulta [Módulos dinámicos](./dynamic-modules.md) para ver más detalles.

## Identidad de los módulos {#module-identity}

Los módulos se identifican por **referencia de clase**, no por nombre.
Importar la misma clase de módulo dos veces no tiene efecto; el framework
desduplica. Importar dos clases *diferentes* que exportan la misma
clase de proveedor genera un conflicto: el contenedor lanzará un error
claro en tiempo de registro.

Esto significa que no puedes tener dos `UsersModule` en la misma
aplicación. Si quieres componer dos servicios no relacionados que ambos
gestionan «users», dales nombres diferentes a los módulos.

## Diseñar bien {#designing-well}

Algunas reglas prácticas que dan buenos resultados a medida que crece la
base de código:

### Un módulo por contexto delimitado {#one-module-per-bounded-context}

Agrupa los servicios según el concepto de dominio al que sirven, no por
capa técnica. `UsersModule` contiene `UsersService`, `UsersRepository` y
`UsersValidator`. **No** contiene `EmailService`, aunque el módulo de
usuarios envíe correos de bienvenida; eso va en `NotificationsModule`, que
`UsersModule` importa.

Un módulo que supera los 5–10 proveedores suele ser dos módulos
disfrazados de uno. Divídelo.

### Mantén `exports` al mínimo {#keep-exports-minimal}

Si un proveedor no necesita ser visible fuera del módulo, no lo exportes.
Las superficies de exportación más pequeñas son más fáciles de refactorizar.

### Evita las importaciones circulares {#avoid-circular-imports}

Si `A` importa `B` y `B` importa `A`, es necesario reestructurar ambos
módulos. El framework detectará esto al arrancar y lanzará una excepción
con una ruta de ciclo clara. Soluciones habituales:

- Extraer un tercer módulo del que dependan tanto `A` como `B`.
- Usar una interfaz compartida en un módulo separado que ambos implementen.

Consulta [Dependencias circulares](../di/circular-dependencies.md).

### Agrupa módulos de infraestructura relacionados con `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` es mejor que pedirle a cada
consumidor que conecte `JwtSigner` y `JwtVerifier` por su cuenta.
Proporciona un punto de entrada de alto nivel que componga los proveedores
de bajo nivel.
