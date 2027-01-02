---
sidebar_position: 5
id: "es/titan/di/multi-injection"
slug: "/es/docs/titan/di/multi-injection"
title: "Inyección múltiple"
description: "Un token, muchos proveedores: el patrón canónico para plugins, validadores y cadenas de middleware."
locale: "es"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Inyección múltiple {#multi-injection}

La inyección múltiple consiste en un token con muchos proveedores. Resolver el token
devuelve un arreglo con todos ellos. Es la base para cualquier patrón de plugin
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
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

El arreglo contiene cada proveedor registrado para `VALIDATORS`,
en el orden en que fueron registrados. Los registros de múltiples proveedores no transitorios
reciben claves de caché `Symbol` privadas para que múltiples proveedores en el mismo token
(o a través de contenedores ancestros) nunca colisionen en `instances` ni en
`scopedInstances`; `resolveAll` y `resolveMany` otorgan a los contenedores hijos
la propiedad de los recursos heredados con ámbito o por solicitud, manteniendo los singletons en el
contenedor que los registró. Los nuevos validadores en nuevos módulos
se integran sin modificar al consumidor.

> **Usa `@InjectAll` / `resolveAll` — no `@Inject` / `resolve`:**
> `@InjectAll(token)` y `@InjectMany(token)` se exportan desde
> `@omnitron-dev/titan/decorators` (no desde la raíz de `@omnitron-dev/titan`).
> De forma programática, llama a `container.resolveAll(VALIDATORS)` — la llamada simple
> `container.resolve(VALIDATORS)` resuelve **solo el primer** proveedor
> registrado. Al registrar de forma programática sobre un token que no es múltiple, pasa
> `{ multi: true }` como tercer argumento a `container.register(token, provider, { multi: true })`
> (o crea el token con `createMultiToken<T>(name)`).

## Por qué es importante {#why-this-matters}

La alternativa — un registro mantenido por el consumidor — acopla al consumidor
con el colaborador. Añadir un nuevo validador implica editar al consumidor.
Con la inyección múltiple, el consumidor depende de un token; los colaboradores
dependen del token. Ambos nunca se conocen directamente.

Este patrón encaja con puntos de extensibilidad propios de la aplicación donde
múltiples módulos de funcionalidades aportan implementaciones sin editar
el servicio consumidor:

- **Validadores de entrada o de dominio** — los módulos de funcionalidades registran reglas y el
  servicio de aplicación las ejecuta todas.
- **Hooks de plugins o sumideros de auditoría** — los módulos aportan observadores y
  un despachador distribuye los eventos a cada manejador registrado.
- **Formateadores de informes o exportación** — los módulos aportan formateadores
  indexados por formato de salida y un exportador los recopila mediante `@InjectAll`.

(Los subsistemas integrados de Titan como `titan-health`, el middleware RPC de Netron
y los manejadores de eventos utilizan opciones explícitas de módulo o
APIs de decoradores/registro en lugar de tokens de inyección múltiple de DI.)

## Tokens múltiples entre módulos {#cross-module-multi-tokens}

Los tokens múltiples se componen entre módulos. Si el módulo A registra dos
proveedores y el módulo B registra uno, un consumidor que importa ambos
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
sigue el grafo de `imports`. Dentro de un módulo, el registro sigue el
orden en `providers`. El resultado es determinista, pero está ligado al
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
caso sin colaboradores funcione limpiamente:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mezcla de proveedores múltiples y únicos {#mixing-multi-and-single}

Registrar un proveedor con `multi: true` sobre un token que ya tiene un registro
único convierte el registro de ese token en una lista de múltiples proveedores que
contiene tanto el proveedor original como el nuevo (no lanza error).
Registrar un *segundo* proveedor único sin `multi: true` (y sin
`{ override: true }`) lanza `DuplicateRegistrationError`. Mantén cada token
de forma consistente como único o múltiple (`createMultiToken<T>`) para evitar ambigüedades.

## Un ejemplo real: registro de plugins / auditoría de la aplicación {#a-real-example--health-indicators}

Supongamos que tu aplicación permite que módulos de dominio independientes aporten
plugins de sumidero de auditoría o exportación sin modificar el servicio central
(nota: `titan-health` registra indicadores explícitamente mediante
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`,
o `healthService.registerIndicator(...)` en lugar de un token múltiple de DI):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Añadir `BillingAuditModule` al módulo raíz aporta
`BillingAuditSink` a cualquier servicio que inyecte `@InjectAll(AUDIT_SINKS)`.
Eliminar el módulo quita el sumidero sin cambios en el consumidor.

## Antipatrones {#anti-patterns}

- **Olvidar `multi: true`.** Sin `multi: true` (o `createMultiToken`
  con `{ multi: true }` explícito en `container.register`), un segundo
  registro lanza `DuplicateRegistrationError` a menos que se pase
  `{ override: true }`.
- **Usar `@Inject` / `container.resolve` sobre un token múltiple.** Ambos devuelven solo
  el primer proveedor (y `resolve` lanza un error cuando está vacío); usa siempre
  `@InjectAll` (de `@omnitron-dev/titan/decorators`) y `container.resolveAll`.
- **Comportamiento dependiente del orden sin ordenamiento explícito.** `resolveAll` devuelve
  un arreglo nuevo en cada llamada, ordenado por registro. Si tu consumidor asume
  un orden específico, codifica ese orden en los propios proveedores (campo `priority`,
  paso de ordenación) y no confíes en la coincidencia del orden de importación.
