---
id: "titan/di/multi-injection"
slug: "/docs/titan/di/multi-injection"
sidebar_position: 5
title: Multi-injection
description: One token, many providers — the canonical pattern for plugins, validators, middleware chains.
---

# Multi-injection

Multi-injection is one token with many providers. Resolving the token
returns an array of all of them. It is the foundation for every plugin
or registry pattern in Titan.

## The basic pattern {#the-basic-pattern}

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

(`useExisting` is also accepted at runtime via `defineExisting` / `@Module`,
while `ProviderWithToken` types the alias property as `useToken`.)

A consumer injects the array with `@InjectAll` (or `@InjectMany`) from
`@omnitron-dev/titan/decorators` — **not** `@Inject`, which resolves only the
first provider:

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

The array contains every provider registered against `VALIDATORS`,
in the order they were registered. Non-transient multi-provider registrations
receive private `Symbol` cache keys so multiple providers on the same token
(or across ancestor containers) never collide in `instances` or
`scopedInstances`; `resolveAll` and `resolveMany` give child containers
ownership of inherited scoped/request resources while keeping singletons on the
registering container. New validators in new modules
slot in without changing the consumer.

> **Use `@InjectAll` / `resolveAll` — not `@Inject` / `resolve`:**
> `@InjectAll(token)` and `@InjectMany(token)` are exported from
> `@omnitron-dev/titan/decorators` (not from the `@omnitron-dev/titan` root).
> Programmatically, call `container.resolveAll(VALIDATORS)` — plain
> `container.resolve(VALIDATORS)` resolves **only the first** registered
> provider. When registering programmatically on a non-multi token, pass
> `{ multi: true }` as the third argument to `container.register(token, provider, { multi: true })`
> (or create the token with `createMultiToken<T>(name)`).

## Why this matters {#why-this-matters}

The alternative — a registry the consumer maintains — couples consumer
and contributor. Adding a new validator means editing the consumer.
With multi-injection, the consumer depends on a token; contributors
depend on the token. The two never meet.

This pattern fits application-owned extensibility seams where
multiple feature modules contribute implementations without editing
the consuming service:

- **Input/domain validators** — feature modules register rules, the
  application service runs all of them.
- **Plugin hooks or audit sinks** — modules contribute observers,
  a dispatcher fans out to every registered handler.
- **Report/export formatters** — modules contribute formatters
  keyed by output format, an exporter collects them via `@InjectAll`.

(Built-in Titan subsystems such as `titan-health`, Netron RPC
middleware, and event handlers use explicit module options or
decorator/registry APIs rather than DI multi-injection tokens.)

## Cross-module multi-tokens {#cross-module-multi-tokens}

Multi-tokens compose across modules. If module A registers two
providers and module B registers one, a consumer that imports both
gets all three:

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

The accumulation is the runtime composition of `imports`. Drop
`ExtraValidatorsModule` from the root, and `SignupService` sees only
the core validators — no other code change required.

## Order {#order}

Providers register in the order their modules are discovered, which
follows the `imports` graph. Within a module, registration follows
the order in `providers`. The result is deterministic but tied to
import order, so if order matters (middleware chains, for example),
make it explicit:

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

## Optional empty arrays {#optional-empty-arrays}

When no provider is registered against `VALIDATORS`, `container.resolveAll(VALIDATORS)`
returns an empty array `[]` (whereas `container.resolve(VALIDATORS)` throws
`DependencyNotFoundError`). Always use `resolveAll` / `@InjectAll` so the
no-contributor case works cleanly:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mixing multi and single {#mixing-multi-and-single}

Registering a `multi: true` provider against a token that already has a single
registration converts that token's registration into a multi-provider list
containing both the original provider and the new one (it does not throw).
Registering a *second* single provider without `multi: true` (and without
`{ override: true }`) throws `DuplicateRegistrationError`. Keep each token
consistently either single or multi (`createMultiToken<T>`) to avoid ambiguity.

## A real example — application plugin / audit registry {#a-real-example--health-indicators}

Suppose your application lets independent domain modules contribute
audit-sink or export plugins without modifying the central service
(note: `titan-health` registers indicators explicitly via
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`,
or `healthService.registerIndicator(...)` rather than a DI multi-token):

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

Adding `BillingAuditModule` to the root module contributes
`BillingAuditSink` to any service injecting `@InjectAll(AUDIT_SINKS)`.
Removing the module removes the sink with no changes to the consumer.

## Anti-patterns {#anti-patterns}

- **Forgetting `multi: true`.** Without `multi: true` (or `createMultiToken`
  with explicit `{ multi: true }` on `container.register`), a second
  registration throws `DuplicateRegistrationError` unless `{ override: true }`
  is passed.
- **Using `@Inject` / `container.resolve` on a multi-token.** Both return only
  the first provider (and `resolve` throws when empty); always use
  `@InjectAll` (from `@omnitron-dev/titan/decorators`) and `container.resolveAll`.
- **Order-dependent behaviour without explicit ordering.** `resolveAll` returns
  a fresh array on each call, ordered by registration. If your consumer assumes
  a specific order, encode that order in the providers themselves (`priority`
  field, sort step) — do not rely on import-order coincidence.
