---
sidebar_position: 1
id: "it/titan/configuration/overview"
slug: "/it/docs/titan/configuration/overview"
title: "Configurazione"
description: "Configurazione a livelli, validata e ricaricabile a caldo per le applicazioni Titan."
locale: "it"
canonicalId: "titan/configuration/overview"
canonicalSha256: "958386782e4de57f"
---

# Configurazione {#configuration}

`ConfigModule` è uno dei due moduli core caricati automaticamente con ogni
app Titan (l'altro è `LoggerModule`). Disabilitalo con
`disableCoreModules: true` se hai bisogno di fornire il tuo.

Questo è il punto di ingresso. Maggiori dettagli in:

- [Sorgenti](./sources.md) — file, env, argv, oggetti, remoto.
- [Validazione](./validation.md) — configurazione verificata tramite schema all'avvio.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e la callback `onChange`.

## Il modello mentale {#the-mental-model}

La configurazione è **a livelli**: più sorgenti vengono unite in un unico
oggetto tipizzato. Le sorgenti successive sovrascrivono quelle precedenti. Opzionalmente
viene validata rispetto a uno schema Zod.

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

`ConfigModule.forRoot` accetta anche `defaults` (valori predefiniti inline in forma abbreviata),
`cache: { enabled, ttl }`, `global` e `environment`. Per una configurazione asincrona usa
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, e
per sottoalberi di funzionalità tipizzati usa `ConfigModule.forFeature(name, schema)`.

## Lettura della configurazione {#reading-config}

### Tramite `ConfigService` {#through-configservice}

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

`get<T>(path, default?)` restituisce il valore al percorso puntato utilizzando il
generico `<T>` fornito dal chiamante (**non** viene tipizzato automaticamente dallo
schema Zod a livello di modulo). Usa `getTyped<T>(schema, path?)` (o
`ConfigModule.forFeature(name, schema)`) quando vuoi che vengano applicati la validazione Zod,
i tipi di ritorno inferiti e i valori `.default()` / `.prefault()` di Zod.

### Tramite i decoratori {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` da `@omnitron-dev/titan/module/config` è una scorciatoia per il
decoratore di parametro `@Inject(CONFIG_SERVICE_TOKEN)` — inietta l'**istanza
`ConfigService`**, non un oggetto di configurazione grezzo. (Nota:
`@omnitron-dev/titan/decorators` esporta un decoratore `@InjectConfig(path)` separato
basato sullo store di configurazione interno di Nexus.)

:::warning{title="Decoratori di configurazione solo per metadati in `v0.4.46`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` e `@ConfigProvider` (un decoratore di metodo) da
`@omnitron-dev/titan/module/config` sono stub solo per metadati in `v0.4.46` e
**non** sono collegati a `ConfigModule`, `ConfigService` o alla DI di Nexus (`@Config`
legge `this.__configService`, che non viene impostato da nulla, quindi restituisce sempre
`undefined`). Inietta sempre `ConfigService` tramite `@Inject(CONFIG_SERVICE_TOKEN)`
(o `@InjectConfig()`) e sottoscriviti alle modifiche con `config.onChange(...)`.
:::

## Perché validare all'avvio {#why-validate-at-boot}

Avere uno schema tipizzato per la tua configurazione significa che:

- **Una configurazione errata fallisce all'avvio**, non alla prima chiamata
  che richiede il valore non valido.
- **Letture tipizzate di sottoalberi** — `config.getTyped(CacheConfigSchema, 'cache')`
  e `ConfigModule.forFeature('cache', CacheConfigSchema)` restituiscono il
  tipo Zod inferito con i valori predefiniti applicati.
- **La documentazione vive nello schema** — chi legge sa quale configurazione
  accetta l'app semplicemente leggendo lo schema Zod.

## Quando usare cosa {#when-to-use-what}

| Approccio | Quando |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Lettura di singole chiavi o percorsi di chiavi dinamici |
| `ConfigService.getTyped(schema, path?)` | Letture di sottoalberi validate e tipizzate con i valori predefiniti Zod applicati |
| `ConfigModule.forFeature(name, schema)` | Fornire una porzione validata della configurazione di una funzionalità a un modulo |
| Costanti a tempo di compilazione | Valori a tempo di compilazione che non cambiano per ambiente |

Per i valori che cambiano in base all'ambiente, usa **sempre** la configurazione —
inserire `localhost:5432` hardcoded nel codice ti vincola a un singolo deployment.

## Approfondimenti {#read-on}

- [Sorgenti](./sources.md) — ogni tipo di sorgente e ciò che accetta.
- [Validazione](./validation.md) — pattern per gli schemi e gestione degli
  errori.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e la
  callback `ConfigService.onChange()`.
