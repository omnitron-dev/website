---
id: "titan/configuration/overview"
slug: "/docs/titan/configuration/overview"
sidebar_position: 1
title: Configuration
description: Layered, validated, hot-reloadable configuration for Titan apps.
---

# Configuration

`ConfigModule` is one of the core services auto-loaded with every
Titan app (alongside `LoggerModule` and the `NETRON_TOKEN` `Netron` singleton).
Disable with `disableCoreModules: true` if you need to provide your own.

This is the entry point. Detail in:

- [Sources](./sources.md) — files, env, argv, objects, remote.
- [Validation](./validation.md) — schema-checked config at boot.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` and the `onChange` callback.

## The mental model {#the-mental-model}

Configuration is **layered**: multiple sources merge into a single
typed object. Later sources override earlier ones. Optionally
validated against a Zod schema.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` also accepts `defaults` (shorthand inline defaults),
`cache: { enabled, ttl }`, `global`, and `environment`. For async setup use
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, and
for typed feature subtrees use `ConfigModule.forFeature(name, schema)`.

> **Three `ConfigModule` caveats in `v0.4.47`:**
> - `defaults` is **ignored whenever `sources` is also supplied** — if you pass
>   `sources`, place `{ type: 'object', data: defaults }` first in `sources`
>   instead.
> - `ConfigModule.forRootAsync({ imports })` does **not** attach `imports` to
>   the returned `DynamicModule` — import modules needed by `inject` directly in
>   your root or feature module.
> - `ConfigModule.forFeature(name, schema)` registers its validated async
>   factory provider under `createToken(\`Config:${name}\`)` (from
>   `@omnitron-dev/titan/nexus`), so inject that token to receive the typed slice.

## Reading config {#reading-config}

### Through `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` returns the value at the dotted path using the
caller-supplied generic `<T>` (it is **not** automatically typed from the
module-level Zod schema). Use `getTyped<T>(schema, path?)` (or
`ConfigModule.forFeature(name, schema)`) when you want Zod validation,
inferred return types, and Zod `.default()` / `.prefault()` values applied.

### Through decorators {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` from `@omnitron-dev/titan/module/config` is a parameter
decorator shorthand for `@Inject(CONFIG_SERVICE_TOKEN)` — it injects the
**`ConfigService` instance**, not a raw config object. (Note:
`@omnitron-dev/titan/decorators` exports a separate `@InjectConfig(path)`
decorator backed by Nexus's internal config store.)

:::warning{title="Metadata-only config decorators in `v0.4.47`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults`, and `@ConfigProvider` (a method decorator) from
`@omnitron-dev/titan/module/config` are metadata-only stubs in `v0.4.47` and
are **not** wired into `ConfigModule`, `ConfigService`, or Nexus DI (`@Config`
reads `this.__configService`, which nothing sets, so it always evaluates to
`undefined`). Always inject `ConfigService` via `@Inject(CONFIG_SERVICE_TOKEN)`
(or `@InjectConfig()`) and subscribe to changes with `config.onChange(...)`.
:::

## Why validate at boot {#why-validate-at-boot}

A typed schema for your config means:

- **Misconfiguration crashes at startup**, not at the first call
  that needs the bad value.
- **Typed subtree reads** — `config.getTyped(CacheConfigSchema, 'cache')`
  and `ConfigModule.forFeature('cache', CacheConfigSchema)` return the
  inferred Zod type with defaults applied.
- **Documentation lives in the schema** — readers know what config
  the app accepts by reading the Zod schema.

## When to use what {#when-to-use-what}

| Approach | When |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Reading individual keys or dynamic key paths |
| `ConfigService.getTyped(schema, path?)` | Validated, typed subtree reads with Zod defaults applied |
| `ConfigModule.forFeature(name, schema)` | Providing a validated feature-config slice to a module |
| Compile-time constants | Compile-time values that don't change per env |

For values that change per environment, **always** use config —
hardcoded `localhost:5432` in code locks you to one deployment.

## Read on {#read-on}

- [Sources](./sources.md) — every source type and what it accepts.
- [Validation](./validation.md) — schema patterns and error
  handling.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` and the
  `ConfigService.onChange()` callback.
