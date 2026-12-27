---
sidebar_position: 1
id: "it/titan/configuration/overview"
slug: "/it/docs/titan/configuration/overview"
title: "Configurazione"
description: "Configurazione a livelli, validata e con ricaricamento a caldo per le applicazioni Titan."
locale: "it"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Configurazione {#configuration}

`ConfigModule` è uno dei due moduli core caricati automaticamente con ogni
applicazione Titan (l'altro è `LoggerModule`). Disabilitalo con
`disableCoreModules: true` se hai bisogno di fornire il tuo.

Questo è il punto di partenza. Dettagli in:

- [Sorgenti](./sources.md) — file, env, argv, oggetti, remoto.
- [Validazione](./validation.md) — configurazione verificata tramite schema all'avvio.
- [Ricaricamento a caldo](./hot-reload.md) — `ConfigWatcherService` e la callback `onChange`.

## Il modello mentale {#the-mental-model}

La configurazione è **a livelli**: più sorgenti si fondono in un unico
oggetto tipizzato. Le sorgenti successive sovrascrivono quelle precedenti.
Opzionalmente validata rispetto a uno schema Zod.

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

## Leggere la configurazione {#reading-config}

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
    // …
  }
}
```

`get<T>(path, default?)` restituisce il valore tipizzato al percorso con punti.
Il valore predefinito viene restituito se la chiave è assente.

### Tramite decoratori {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` inietta un valore specifico. `@InjectConfig()`
inietta l'intero oggetto di configurazione.

Decoratori di configurazione aggiuntivi:

| Decoratore                 | Effetto                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Schema Zod a livello di classe per il sottoalbero di questa classe  |
| `@Configuration(prefix?)`  | Associa una classe a un prefisso di configurazione (popola i campi) |
| `@ConfigWatch(path)`       | Il metodo viene eseguito quando il percorso osservato cambia        |
| `@ConfigDefaults({...})`   | Fornisce valori predefiniti a livello di classe                     |
| `@ConfigProvider(name)`    | Contrassegna una classe come provider di configurazione personalizzato |

## Perché validare all'avvio {#why-validate-at-boot}

Avere uno schema tipizzato per la configurazione significa che:

- **Una configurazione errata va in crash all'avvio**, non alla prima
  chiamata che necessita del valore non valido.
- **Type safety nel codice** — `config.get('database.url')` restituisce il
  tipo dello schema, non `string | undefined`.
- **La documentazione vive nello schema** — chi legge sa quale configurazione
  accetta l'app leggendo lo schema Zod.

## Quando usare cosa {#when-to-use-what}

| Approccio                 | Quando                                                              |
| ------------------------- | ------------------------------------------------------------------- |
| `ConfigService.get(path)` | Lettura di più chiavi non correlate; percorsi chiave dinamici       |
| `@Config(path, default?)` | Una classe necessita di uno o due valori specifici                  |
| `@Configuration(prefix)`  | Una classe è una *vista tipizzata* di un sottoalbero di configurazione |
| Costanti a compile-time   | Valori a compile-time che non cambiano per ambiente                 |

Per i valori che cambiano a seconda dell'ambiente, usa **sempre** la
configurazione — codificare `localhost:5432` nel codice ti vincola a un
singolo deployment.

## Approfondimenti {#read-on}

- [Sorgenti](./sources.md) — ogni tipo di sorgente e cosa accetta.
- [Validazione](./validation.md) — pattern per gli schemi e gestione
  degli errori.
- [Ricaricamento a caldo](./hot-reload.md) — `ConfigWatcherService` e la
  callback `ConfigService.onChange()`.
