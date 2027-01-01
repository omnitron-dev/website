---
sidebar_position: 5
id: "es/titan/di/multi-injection"
slug: "/es/docs/titan/di/multi-injection"
title: "Inyección múltiple"
description: "Un token, muchos proveedores: el patrón canónico para plugins, validadores y cadenas de middleware."
locale: "es"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Inyección múltiple {#multi-injection}

La inyección múltiple consiste en un token con muchos proveedores. Al resolver el token
se devuelve un arreglo con todos ellos. Es la base de todo patrón de plugin
o registro en Titan.

## El patrón básico {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` también se acepta en tiempo de ejecución mediante `defineExisting` / `@Module`,
mientras que `ProviderWithToken` tipa la propiedad de alias como `useToken`.)

Un consumidor inyecta el arreglo con `@InjectAll` (o `@InjectMany`) desde
`@omnitron-dev/titan/decorators` — **no** con `@Inject`, que resuelve únicamente el
primer proveedor:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

El arreglo contiene cada proveedor registrado para `VALIDATORS`,
en el orden en que fueron registrados. Los registros de múltiples proveedores no transitorios
reciben claves de caché privadas `Symbol` para que múltiples proveedores sobre el mismo token
(o entre contenedores ancestros) nunca colisionen en `instances` o
`scopedInstances`; `resolveAll` y `resolveMany` otorgan a los contenedores hijos
la propiedad de los recursos con alcance/solicitud heredados, manteniendo los singletons en el
contenedor que los registra. Los nuevos validadores en nuevos módulos
se integran sin modificar al consumidor.

> **Usa `@InjectAll` / `resolveAll` — no `@Inject` / `resolve`:**
> `@InjectAll(token)` y `@InjectMany(token)` se exportan desde
> `@omnitron-dev/titan/decorators` (no desde la raíz `@omnitron-dev/titan`).
> Programáticamente, llama a `container.resolveAll(VALIDATORS)` — `container.resolve(VALIDATORS)`
> a secas resuelve **únicamente el primer** proveedor registrado.
> Al registrar programáticamente sobre un token que no es múltiple, pasa
> `{ multi: true }` como tercer argumento a `container.register(token, provider, { multi: true })`
> (o crea el token con `createMultiToken<T>(name)`).

## Por qué esto importa {#why-this-matters}

La alternativa — un registro que mantiene el consumidor — acopla al consumidor
con el contribuidor. Añadir un nuevo validador implica editar al consumidor.
Con la inyección múltiple, el consumidor depende de un token; los contribuidores
dependen del token. Ambos nunca se encuentran directamente.

Este es el núcleo de cada punto de extensibilidad en Titan:

- **Indicadores de salud** — los módulos contribuyen, el agregador
  consume.
- **Middleware de DI** — los módulos contribuyen, el contenedor consume.
- **Middleware de Netron RPC** — los módulos contribuyen, Netron consume.
- **Tareas de fase del ciclo de vida** — los módulos contribuyen, el coordinador
  consume.
- **Manejadores de eventos personalizados** — los módulos contribuyen, el bus consume.

Todos ellos utilizan inyección múltiple por debajo.

## Tokens múltiples entre módulos {#cross-module-multi-tokens}

Los tokens múltiples se componen entre módulos. Si el módulo A registra dos
proveedores y el módulo B registra uno, un consumidor que importe ambos
obtiene los tres:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

La acumulación es la composición en tiempo de ejecución de `imports`. Si quitas
`ExtraValidatorsModule` de la raíz, `SignupService` verá únicamente
los validadores principales, sin necesidad de ningún otro cambio en el código.

## Orden {#order}

Los proveedores se registran en el orden en que se descubren sus módulos, el cual
sigue el grafo de `imports`. Dentro de un módulo, el registro sigue
el orden en `providers`. El resultado es determinista pero está ligado al
orden de importación, así que si el orden importa (por ejemplo, en cadenas de middleware),
hazlo explícito:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Arreglos vacíos opcionales {#optional-empty-arrays}

Cuando no hay ningún proveedor registrado para `VALIDATORS`, `container.resolveAll(VALIDATORS)`
devuelve un arreglo vacío `[]` (mientras que `container.resolve(VALIDATORS)` lanza
`DependencyNotFoundError`). Usa siempre `resolveAll` / `@InjectAll` para que el
caso sin contribuidores funcione limpiamente:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mezclar registro múltiple y único {#mixing-multi-and-single}

Registrar un proveedor con `multi: true` sobre un token que ya tiene un registro
único convierte el registro de ese token en una lista de múltiples proveedores
que contiene tanto el proveedor original como el nuevo (no lanza error).
Registrar un *segundo* proveedor único sin `multi: true` (y sin
`{ override: true }`) lanza `DuplicateRegistrationError`. Mantén cada token
de forma consistente como único o como múltiple (`createMultiToken<T>`) para evitar ambigüedades.

## Un ejemplo real — indicadores de salud {#a-real-example--health-indicators}

El módulo del ecosistema `titan-health` usa inyección múltiple para que cualquier
módulo pueda contribuir un indicador sin modificar al consumidor:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Añadir `PaymentsModule` al módulo raíz agrega el indicador al
agregador de salud. Quitar el módulo elimina el indicador.
No cambia nada más en el código.

El nombre exacto del token y su forma pertenecen a `titan-health`; el
patrón mostrado arriba es la receta general de inyección múltiple.

## Antipatrones {#anti-patterns}

- **Olvidar `multi: true`.** Sin `multi: true` (o `createMultiToken`
  con `{ multi: true }` explícito en `container.register`), un segundo
  registro lanza `DuplicateRegistrationError` a menos que se pase `{ override: true }`.
- **Usar `@Inject` / `container.resolve` en un token múltiple.** Ambos devuelven solo
  el primer proveedor (y `resolve` lanza un error cuando está vacío); usa siempre
  `@InjectAll` (desde `@omnitron-dev/titan/decorators`) y `container.resolveAll`.
- **Comportamiento dependiente del orden sin ordenamiento explícito.** `resolveAll` devuelve
  un arreglo nuevo en cada llamada, ordenado por registro. Si tu consumidor asume
  un orden específico, codifica ese orden en los propios proveedores (campo `priority`,
  paso de ordenamiento) — no dependas de la coincidencia del orden de importación.
