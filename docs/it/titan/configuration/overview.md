---
sidebar_position: 1
id: "it/titan/configuration/overview"
slug: "/it/docs/titan/configuration/overview"
title: "Configurazione"
description: "Configurazione a livelli, validata e con hot reload per le app Titan."
locale: "it"
canonicalId: "titan/configuration/overview"
canonicalSha256: "73f144a1243cbda8"
---

# Configurazione {#configuration}

`ConfigModule` è uno dei servizi core caricati automaticamente con ogni
app Titan (insieme a `LoggerModule` e al singleton `Netron` `NETRON_TOKEN`).
Disabilitalo con `disableCoreModules: true` se devi fornire il tuo.

Questo è il punto di ingresso. Maggiori dettagli in:

- [Sorgenti](./sources.md) — file, env, argv, oggetti, remoto.
- [Validazione](./validation.md) — configurazione verificata da schema all'avvio.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e la callback `onChange`.

## Il modello mentale {#the-mental-model}

La configurazione è **a livelli**: più sorgenti si fondono in un singolo
oggetto tipizzato. Le sorgenti successive sovrascrivono quelle precedenti. Opzionalmente
validata rispetto a uno schema Zod.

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

`ConfigModule.forRoot` accetta anche `defaults` (abbreviazione per i valori predefiniti inline),
`cache: { enabled, ttl }`, `global` ed `environment`. Per la configurazione asincrona usa
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, e
per sottoalberi di funzionalità tipizzati usa `ConfigModule.forFeature(name, schema)`.

> **Tre avvertenze su `ConfigModule` in `v0.4.48`:**
> - `defaults` viene **ignorato ogni volta che viene fornito anche `sources`** — se passi
>   `sources`, inserisci invece `{ type: 'object', data: defaults }` come primo elemento
>   in `sources`.
> - `ConfigModule.forRootAsync({ imports })` **non** collega `imports` al
>   `DynamicModule` restituito — importa i moduli necessari a `inject` direttamente nel
>   tuo modulo root o feature.
> - `ConfigModule.forFeature(name, schema)` registra il proprio provider factory
>   asincrono validato sotto `createToken(\`Config:${name}\`)` (da
>   `@omnitron-dev/titan/nexus`), quindi inietta quel token per ricevere la porzione tipizzata.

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

`get<T>(path, default?)` restituisce il valore al percorso puntato usando il
generico `<T>` fornito dal chiamante (**non** viene tipizzato automaticamente dallo
schema Zod a livello di modulo). Usa `getTyped<T>(schema, path?)` (oppure
`ConfigModule.forFeature(name, schema)`) quando desideri la validazione Zod,
i tipi di ritorno inferiti e l'applicazione dei valori `.default()` / `.prefault()` di Zod.

### Tramite decoratori {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` da `@omnitron-dev/titan/module/config` è un decoratore di
parametro abbreviato per `@Inject(CONFIG_SERVICE_TOKEN)` — inietta
l'**istanza di `ConfigService`**, non un oggetto di configurazione grezzo. (Nota:
`@omnitron-dev/titan/decorators` esporta un decoratore `@InjectConfig(path)` separato
supportato dallo store di configurazione interno di Nexus.)

:::warning{title="Decoratori di configurazione solo metadati in `v0.4.48`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` e `@ConfigProvider` (un decoratore di metodo) da
`@omnitron-dev/titan/module/config` sono stub solo metadati nella `v0.4.48` e
**non** sono collegati a `ConfigModule`, `ConfigService` o alla DI di Nexus (`@Config`
legge `this.__configService`, che nulla imposta, quindi restituisce sempre
`undefined`). Inietta sempre `ConfigService` tramite `@Inject(CONFIG_SERVICE_TOKEN)`
(o `@InjectConfig()`) e sottoscriviti alle modifiche con `config.onChange(...)`.
:::

## Perché validare all'avvio {#why-validate-at-boot}

Avere uno schema tipizzato per la tua configurazione significa che:

- **Errori di configurazione causano il crash all'avvio**, non alla prima chiamata
  che necessita del valore errato.
- **Letture di sottoalberi tipizzati** — `config.getTyped(CacheConfigSchema, 'cache')`
  e `ConfigModule.forFeature('cache', CacheConfigSchema)` restituiscono il
  tipo Zod inferito con i valori predefiniti applicati.
- **La documentazione vive nello schema** — chi legge sa quale configurazione
  accetta l'app leggendo lo schema Zod.

## Quando usare cosa {#when-to-use-what}

| Approccio | Quando |
| --------- | ------ |
| `ConfigService.get(path, default?)` | Lettura di singole chiavi o percorsi di chiavi dinamici |
| `ConfigService.getTyped(schema, path?)` | Letture di sottoalberi validate e tipizzate con i valori predefiniti Zod applicati |
| `ConfigModule.forFeature(name, schema)` | Fornitura di una porzione di configurazione feature validata a un modulo |
| Costanti a tempo di compilazione | Valori a tempo di compilazione che non cambiano per ambiente |

Per i valori che cambiano a seconda dell'ambiente, usa **sempre** la configurazione —
inserire `localhost:5432` hardcoded nel codice ti vincola a un singolo deployment.

## Per approfondire {#read-on}

- [Sorgenti](./sources.md) — ogni tipo di sorgente e cosa accetta.
- [Validazione](./validation.md) — pattern per gli schemi e gestione degli
  errori.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` e la
  callback `ConfigService.onChange()`.
