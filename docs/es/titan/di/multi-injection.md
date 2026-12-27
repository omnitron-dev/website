---
sidebar_position: 5
id: "es/titan/di/multi-injection"
slug: "/es/docs/titan/di/multi-injection"
title: "Inyección múltiple"
description: "Un token, múltiples proveedores: el patrón canónico para plugins, validadores y cadenas de middleware."
locale: "es"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Inyección múltiple {#multi-injection}

La inyección múltiple consiste en un token con múltiples proveedores. Al resolver el token se devuelve un array con todos ellos. Es la base para todo patrón de plugin o registro en Titan.

## El patrón básico {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Un consumidor inyecta el array:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

El array contiene cada proveedor registrado para `VALIDATORS`, en el orden en que fueron registrados. Los nuevos validadores en nuevos módulos se integran sin modificar el consumidor.

> Titan también incluye un decorador dedicado `@InjectAll(token)`
> (`@omnitron-dev/titan`) que resuelve explícitamente *todos* los proveedores
> vinculados a un token en un array; úsalo cuando quieras que la intención sea
> inequívoca en el punto de inyección.

## Por qué es importante {#why-this-matters}

La alternativa —un registro que el consumidor mantiene— acopla al consumidor y al colaborador. Añadir un nuevo validador implica editar el consumidor. Con la inyección múltiple, el consumidor depende de un token; los colaboradores dependen del token. Ambos nunca se encuentran.

Este es el núcleo de cada punto de extensibilidad en Titan:

- **Indicadores de salud** — los módulos aportan, el agregador consume.
- **Middleware de DI** — los módulos aportan, el contenedor consume.
- **Middleware RPC de Netron** — los módulos aportan, Netron consume.
- **Tareas de fase de ciclo de vida** — los módulos aportan, el coordinador consume.
- **Manejadores de eventos personalizados** — los módulos aportan, el bus consume.

Todos ellos utilizan inyección múltiple por debajo.

## Tokens múltiples entre módulos {#cross-module-multi-tokens}

Los tokens múltiples se componen entre módulos. Si el módulo A registra dos proveedores y el módulo B registra uno, un consumidor que importe ambos obtiene los tres:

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

La acumulación es la composición en tiempo de ejecución de `imports`. Quita `ExtraValidatorsModule` de la raíz y `SignupService` verá únicamente los validadores principales, sin necesidad de ningún otro cambio en el código.

## Orden {#order}

Los proveedores se registran en el orden en que se descubren sus módulos, el cual sigue el grafo de `imports`. Dentro de un módulo, el registro sigue el orden en `providers`. El resultado es determinista pero está ligado al orden de importación, así que si el orden importa (en cadenas de middleware, por ejemplo), hazlo explícito:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Arrays vacíos opcionales {#optional-empty-arrays}

Si no hay ningún proveedor registrado, resolver un token múltiple devuelve un array vacío —no `undefined`, ni lanza excepciones. Esto significa que los consumidores pueden escribir código que maneje de forma natural el caso sin colaboradores:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Mezclar múltiple y único {#mixing-multi-and-single}

Un token es múltiple o único. No puedes registrar un proveedor sin `multi: true` y otro con `multi: true` para el mismo token; el framework lanzará un error en tiempo de registro.

Si necesitas el patrón "el primero gana", usa un token único normal junto con `useExisting` para crear un alias hacia la implementación elegida. Si necesitas el patrón "todos ellos", usa la inyección múltiple.

## Un ejemplo real — indicadores de salud {#a-real-example--health-indicators}

El módulo del ecosistema `titan-health` usa inyección múltiple para que cualquier módulo pueda aportar un indicador sin cambiar el consumidor:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Añadir `PaymentsModule` al módulo raíz agrega el indicador al agregador de salud. Quitar el módulo elimina el indicador. Sin ningún otro cambio en el código.

El nombre exacto y la forma del token pertenecen a `titan-health`; el patrón mostrado arriba es la receta general de la inyección múltiple.

## Antipatrones {#anti-patterns}

- **Olvidar `multi: true`.** Sin esto, el segundo registro sobrescribe al primero. Síntoma: solo aparece un proveedor en el array.
- **Mutar el array resuelto.** El contenedor no hace una copia defensiva. Mutar el array muta la resolución en caché. Trata los arrays resueltos como de solo lectura.
- **Comportamiento dependiente del orden sin ordenamiento explícito.** Si tu consumidor asume un orden específico, codifica ese orden en los propios proveedores (campo `priority`, paso de ordenamiento); no dependas de la coincidencia del orden de importación.
