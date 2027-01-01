---
sidebar_position: 3
id: "it/titan/modules-system/module-discovery"
slug: "/it/docs/titan/modules-system/module-discovery"
title: "Rilevamento dei moduli"
description: "Come i moduli vengono individuati, caricati e ordinati."
locale: "it"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Rilevamento dei moduli {#module-discovery}

Il rilevamento dei moduli è **esplicito per impostazione predefinita** in `Application.create(...)`.
Ogni modulo caricato dall'applicazione è raggiungibile dal grafo `imports`
del modulo radice, a meno che non si attivi il rilevamento sul filesystem tramite
`autoDiscovery: true` / `scanPaths` o `app.discoverModules()` (nota che l'API
semplice `titan()` abilita `autoDiscovery: true` per impostazione predefinita).

## Il percorso di rilevamento {#the-discovery-walk}

Quando viene eseguito `Application.create(RootModule)`:

1. Il modulo radice viene aggiunto al registro.
2. Viene esplorato ogni `import` del modulo radice.
3. Per ogni modulo importato, vengono esplorati i relativi `import`.
4. Il rilevamento prosegue in ampiezza finché non compaiono nuovi moduli.
5. Ogni modulo univoco viene registrato esattamente una volta.

Il risultato è un elenco di moduli ordinato topologicamente. I provider vengono
registrati nel container in questo ordine, così che le dipendenze precedano
i dipendenti.

## Perché è esplicito {#why-this-is-explicit}

L'alternativa — la scansione automatica del filesystem — presenta tre gravi
problemi:

- **Sorprese.** Aggiungere un file nella directory sbagliata carica codice
  silenziosamente. Rinominare un file altera il runtime in modi che `git diff`
  non mostra.
- **Fragilità dei test.** I test che caricano un insieme parziale di moduli
  divergono dalla produzione all'avvio.
- **Avvio lento.** Le esplorazioni del filesystem scalano male; gli import espliciti
  sono O(moduli-effettivamente-caricati), non O(dimensione-del-repo).

Il grafo esplicito richiede solo poche righe in più di `imports: [...]` in
cambio di un runtime che corrisponde esattamente a ciò che dice il codice.

## L'insieme registrato {#the-registered-set}

Dopo il rilevamento, il registro contiene:

| Proprietà                                        | Tipo         |
| ------------------------------------------------ | ------------ |
| Riferimento alla classe del modulo               | `Function`   |
| Nome del modulo (predefinito: nome della classe) | `string`     |
| Versione del modulo (opzionale)                  | `string`     |
| Flag statico o dinamico                          | `boolean`    |
| Import risolti (dopo la deduplicazione)          | `IModule[]`  |
| Provider risolti                                 | `Provider[]` |
| Export risolti                                   | `Token[]`    |

È possibile ispezionarlo tramite l'evento `module:registered` oppure a livello
programmatico attraverso `app.modules`.

## Rilevamento dei cicli {#detecting-cycles}

Il percorso di rilevamento individua i cicli tra i moduli. Un ciclo genera
un'eccezione all'avvio con il percorso completo del ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(I cicli di importazione tra moduli emergono come `TitanError`. I cicli di
dipendenze a livello di provider all'interno del container DI sono un distinto
`CircularDependencyError` proveniente da Nexus.)

La soluzione è strutturale: estrarre la parte condivisa in un terzo modulo,
oppure invertire una delle dipendenze (spesso tramite una callback o un'interfaccia).
Consulta [Dipendenze circolari](../di/circular-dependencies.md).

## Caricamento lazy {#lazy-loading}

Alcune applicazioni richiedono di caricare i moduli su richiesta (funzionalità
di amministrazione distribuite in produzione ma che non devono essere eseguite
a ogni avvio, integrazioni opzionali abilitate tramite feature flag).

Per la registrazione dinamica dei moduli dopo l'avvio, `Application` espone
`app.registerDynamic(module)`. Per la selezione in fase di avvio, i pattern
consigliati sono:

- **Import condizionali.** Costruisci l'array `imports` del modulo radice
  in modo condizionale all'avvio:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider condizionali.** All'interno di un modulo, registra i provider
  solo se è impostato un flag di configurazione, utilizzando il tipo
  `ConditionalProvider` di Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  I campi condizionali sono `condition` (un predicato sul
  `ResolutionContext`) e `fallback` (un provider utilizzato quando la
  condizione è falsa). L'helper `createConditionalProvider` da
  `@omnitron-dev/titan/nexus` produce la stessa struttura.

Queste decisioni vengono prese al momento di `Application.create`. Il vero
caricamento/scaricamento dinamico a runtime è una responsabilità multi-app;
per quello utilizza l'orchestratore Omnitron.

Consulta la [dependency injection](../di/overview.md) per la registrazione e la risoluzione dei provider.
