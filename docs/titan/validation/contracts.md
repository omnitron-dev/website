---
id: "titan/validation/contracts"
slug: "/docs/titan/validation/contracts"
sidebar_position: 2
title: Contracts
description: Method contracts — bind input + output schemas as a single declaration.
---

# Contracts

A `Contract` bundles per-method input/output schemas (plus optional
metadata) for a whole service. `@Contract` applies it to the service
**class**, mapping each method name to its `{ input, output, … }`.

## Basic shape {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Decorator order matters on WebSocket / TCP / Unix"}
TypeScript executes class decorators bottom-up, and `@Contract` merges into
`'netron:service'` metadata only when `'netron:service'` already exists. Placing
`@Contract(...)` **below** `@Service(...)` lets `@Service` overwrite
`'netron:service'` with `contract: undefined`: HTTP falls back to
`'validation:contract'`, but WebSocket, TCP, and Unix (`RemotePeer`) read only
`stub.definition.meta` and will silently skip validation. Always place
`@Contract(...)` **above** `@Service(...)` or pass
`@Service({ name, version, contract })`.
:::

Each `MethodContract` may declare `input`, `output`,
`errors` (a `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`), and an `http` extension
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Runtime enforcement splits across two layers in `v0.4.47`:

1. **Automatic Netron RPC input validation (`validateMethodInput`).** On every
   incoming HTTP, WebSocket, TCP, and Unix RPC call, Netron parses the first
   argument against the method's `input` schema before invoking the handler.
   Failures throw `TitanError` with `ErrorCode.INVALID_ARGUMENT` (status `400`,
   with `details.fields` included only when `NODE_ENV === 'development'`).
   Netron does **not** run `output` or `stream` validation automatically.
2. **Full `ValidationMiddleware` enforcement (`applyToInstance` / `wrapService`).**
   Wrapping a service instance with
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (or `wrapService(instance, UsersContract)`) from
   `@omnitron-dev/titan/validation` enforces `input`, `output`, and `stream`
   chunk validation (and `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   enforces method-level `@Validate` decorators), throwing `ValidationError`
   (status `422`) on failure.
3. **Server-side metadata exposure.** `@Contract` stores the contract in
   `validation:contract` and merges it into `netron:service` for server-side
   dispatch and HTTP OpenAPI generation. Because Zod schemas are not
   msgpack-serializable, `publicServiceMetadata` explicitly strips `contract`
   before sending service definitions over the binary Netron wire.

## Why contracts, not just schemas {#why-contracts-not-just-schemas}

A method-level `@Validate(mc)` records metadata for `ValidationMiddleware` on
one method in place. A class-level `@Contract` adds:

- **Automatic Netron RPC input validation.** Wired directly into HTTP,
  WebSocket, TCP, and Unix dispatch without wrapping the instance manually.
- **One contract object for the whole service.** Define every method's
  `input`/`output` in a single map, import it, reuse it on the client.
- **Optional output validation with `ValidationMiddleware`.** When wrapped via
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (or `wrapService(instance, contract)`), catches "I returned `undefined`
  when I promised a `User`" bugs before the value leaves the service.
- **Server-side OpenAPI & introspection metadata.** Stored on the service
  definition server-side (stripped from binary Netron wire definitions since
  Zod schemas are not msgpack-serializable).
- **Versioning.** A contract carries metadata including `version`,
  alongside the service version.
- **Per-status error schemas.** A `MethodContract`'s `errors` map
  binds a Zod schema to each HTTP status the method can return.

## Versioning {#versioning}

A contract's `version` lives in its metadata, independent of the
service version:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Response rollout compatibility (`checkResponseCompatibility`) {#response-rollout-compatibility}

Before rolling out or rolling back a response schema change across independently
deployed readers and providers, check rollout ordering with
`checkResponseCompatibility({ current, next })` from
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Each sample is cloned via `structuredClone` before validation so schemas cannot
mutate fixtures; a schema that rejects its own version's samples throws an error
immediately. Use `result.rollout` and `result.rollback` in release gates to
confirm whether readers or providers must deploy first, or whether a change is
`blocked` and requires a multi-step expansion.

## Predefined contract templates {#predefined-contract-templates}

The `Contracts` namespace ships ready-made shapes:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

For a fully custom contract there is also a fluent `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Per-status error schemas {#per-status-error-schemas}

A `MethodContract` can declare the error payload for each status (the
`errors` field is `Record<number, ZodSchema>` — HTTP status → payload
schema):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

These schemas are *typed contracts for the errors you emit*, not an
automatic interceptor. Throw a contract-validated error with
`ContractError.create(contract, method, status, payload)` — it looks
up the schema for that method+status and parses `payload` against it,
so a malformed error payload fails fast at the source:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

The static type of `payload` is inferred from the contract via
`ContractTypes.Errors`, so an unlisted status or a payload that
doesn't match the schema is a compile-time error.

## When to use `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Both decorators carry the **same `MethodContract` shape** — `@Validate`
takes one `MethodContract` and `@Contract` takes a map of them. In `v0.4.47`,
however, only class-level **`@Contract`** is enforced automatically by Netron
RPC dispatch (for `input` only); method-level **`@Validate`**, `@ValidateInput`,
`@ValidateOutput`, and `output`/`stream` checks require wrapping with
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Use `@Validate(mc)` (method) when …                 | Use `@Contract(c)` (class) when …               |
| --------------------------------------------------- | ----------------------------------------------- |
| You wrap the service with `ValidationMiddleware`    | You want automatic Netron RPC input validation  |
| You want to annotate one method in place            | You want one contract covering many methods     |
| The schema is local to that method                  | You want a single reusable, versioned contract  |
| You also need `output` or `stream` validation       | You want server-side HTTP OpenAPI metadata      |

`@Validate` is the per-method method decorator; `@Contract` is the
service-wide class decorator. When `ValidationMiddleware` runs and both are
present, the method-level `@Validate` wins for that method (the middleware
checks `validation:method` before the class contract). Convenience aliases
`@ValidateInput(schema)` and `@ValidateOutput(schema)` wrap `@Validate`
for the input-only / output-only cases.

## Output validation {#output-validation}

When a `MethodContract` declares `output` **and** the service is wrapped with
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(or `wrapService(instance, contract)`), the return value is validated (in dev
and prod alike; Netron RPC dispatch itself validates `input` only). The cost is
small but non-zero (~1µs per object). There is no built-in per-environment
toggle field on the contract; gate it yourself (e.g. omit `output` outside dev,
or via `options`) if profiling shows it matters. Output validation catches bugs
that would otherwise ship as wire-incompatible responses.

## Anti-patterns {#anti-patterns}

- **Schema inline at every method.** Define schemas once (in a
  `schemas.ts` file) and import. Inline schemas lead to drift
  between server and client.
- **Validating outputs of every method.** Reserve output schemas for
  `@Public` methods. Internal methods are typed by TypeScript;
  runtime validation there is overhead with no benefit.
