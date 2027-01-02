---
id: "titan/validation/overview"
slug: "/docs/titan/validation/overview"
sidebar_position: 1
title: Validation
description: Schema-driven input validation at the service boundary.
---

# Validation

A service's job is to trust its inputs. To do that, the framework
needs to know the *shape* the inputs are supposed to have. Titan's
validation system uses Zod schemas at the service boundary —
declarative, fast, and type-safe.

## What Titan validates {#what-titan-validates}

By default, **only what you ask it to**. Titan does not auto-validate
every parameter — that would force every method to have a schema even
when the type system already gives you the guarantee.

Where validation pays:

| Boundary                                                 | Validate |
| -------------------------------------------------------- | -------- |
| `@Public` method called from a Netron client             | Yes      |
| Internal method called from another `@Service` in-process | Optional |
| Private helper inside a class                             | No       |
| Constructor parameters                                    | No       |

The general rule: validate at *trust boundaries*. A `@Public` method
is the canonical trust boundary; what crosses the wire is untrusted
until it has been parsed against a schema.

## The minimal example {#the-minimal-example}

Automatic Netron RPC dispatch validates **`input` schemas declared via a
class-level `@Contract(...)`** placed **above** `@Service(...)` (or passed as
`@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

When automatic `@Contract` input validation fails on a Netron RPC call, the
method body does not run and Netron throws a `TitanError` with code
`INVALID_ARGUMENT` (`400`, with field details included only when
`NODE_ENV === 'development'` to avoid schema disclosure).

### Method-level `@Validate` and `ValidationMiddleware`

The method decorators `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)`, and `@ValidateOutput(schema, options?)`
record validation metadata on the method, but **Netron RPC dispatch does not
invoke `ValidationMiddleware` automatically in `v0.4.47`**. To enforce
`@Validate`, `@ValidateInput`, `@ValidateOutput`, or contract `output` /
`stream` validation (which throws `ValidationError`, status `422`), construct
`new ValidationMiddleware(new ValidationEngine())` from
`@omnitron-dev/titan/validation` and call `applyToInstance(instance)` /
`wrapService(instance, contract)` (or `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
for `@Validate`-only methods):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## How validation runs {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

For automatic Netron RPC dispatch:

1. Transport receives bytes.
2. msgpack decodes into the call's argument list.
3. Netron looks up the class-level `@Contract` entry for the method
   (`validateMethodInput`) and parses the first argument against `contract.input`.
4. On success: the parsed value is passed to the method body.
5. On failure: Netron throws `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   The method body does not run.

If you also want `@Validate` decorators, `output` schemas, or `stream` chunk
validation to run, wrap the service with
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(or `wrapService(instance, contract)` / `wrapMethod(...)`) — that wrapper
validates before/after the method body and throws `ValidationError` (`422`).
`ValidationEngine` caches compiled validators unconditionally after first use.

## What you can express {#what-you-can-express}

Zod gives you the full toolkit:

- Primitive types (`string`, `number`, `boolean`, `date`).
- Composite types (`object`, `array`, `tuple`, `union`, `intersection`).
- Refinements (`min`, `max`, `regex`, `email`, custom predicates).
- Transformations (`trim`, `toLowerCase`, custom maps).
- Discriminated unions (`z.discriminatedUnion`).
- Recursive schemas (`z.lazy`).
- Branded types (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

The TypeScript type `z.infer<typeof OrderSchema>` is the type your
method body sees.

## Validation result options {#validation-result-options}

Behaviour is controlled by the contract's `options`
(`ValidationOptions`). The `mode` field decides how unknown keys are
treated:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Other active `ValidationOptions` fields include `abortEarly`, `coerce`, and
`errorFormat` (`'simple' | 'detailed'`). In `v0.4.47`, `cacheValidators`,
`lazyCompilation`, and per-call `errorMap` exist on the type but are no-ops at
runtime — compiled validators are cached unconditionally, and custom error maps
must be registered globally with `z.setErrorMap(...)`. The exact unknown-key
default depends on the schema (a plain `z.object` strips unknown keys unless
`.strict()` / `.passthrough()` is applied); for production APIs, be explicit.

## Read on {#read-on}

| Page                                              | When to read                                   |
| ------------------------------------------------- | ---------------------------------------------- |
| [Contracts](./contracts.md)                       | Per-method input + output schemas as contracts |
| [Error Handling](./error-handling.md)             | What clients see when validation fails         |
