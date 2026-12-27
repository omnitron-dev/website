---
sidebar_position: 3
id: "it/titan/modules-system/module-discovery"
slug: "/it/docs/titan/modules-system/module-discovery"
title: "Individuazione dei moduli"
description: "Come i moduli vengono individuati, caricati e ordinati."
locale: "it"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Individuazione dei moduli {#module-discovery}

L'individuazione dei moduli è **esplicita**. Titan non scansiona il filesystem
alla ricerca di moduli all'avvio. Ogni modulo caricato dall'applicazione
è raggiungibile dal grafo degli `imports` del modulo radice.

## Il percorso di individuazione {#the-discovery-walk}

Quando viene eseguito `Application.create(RootModule)`:

1. Il modulo radice viene aggiunto al registro.
2. Ogni `import` del modulo radice viene attraversato.
3. Per ciascun modulo importato, vengono attraversati i relativi `import`.
4. L'individuazione procede in ampiezza (breadth-first) finché non compaiono nuovi moduli.
5. Ogni modulo univoco viene registrato esattamente una volta.

Il risultato è un elenco di moduli ordinato topologicamente. I provider vengono
registrati nel container in questo ordine in modo che le dipendenze precedano
i componenti che ne dipendono.

## Perché è esplicita {#why-this-is-explicit}

L'alternativa — la scansione automatica del filesystem — presenta tre seri
problemi:

- **Sorprese.** Aggiungere un file nella directory sbagliata carica il codice
  silenziosamente. Rinominare un file modifica il runtime in modi che `git diff`
  non mostra.
- **Fragilità dei test.** I test che caricano un sottoinsieme parziale di moduli
  divergono dalla produzione già all'avvio.
- **Avvio lento.** L'attraversamento del filesystem scala male; gli import espliciti
  hanno complessità O(moduli-effettivamente-caricati), non O(dimensione-del-repository).

Il grafo esplicito richiede solo qualche riga in più di `imports: [...]` in
cambio di un runtime che corrisponde esattamente a ciò che è scritto nel codice.

## L'insieme registrato {#the-registered-set}

Al termine dell'individuazione, il registro contiene:

| Proprietà                                        | Tipo                  |
| ------------------------------------------------ | --------------------- |
| Riferimento alla classe del modulo               | `Function`            |
| Nome del modulo (predefinito: nome della classe) | `string`              |
| Versione del modulo (opzionale)                  | `string`              |
| Flag statico o dinamico                          | `boolean`             |
| Import risolti (dopo la deduplicazione)          | `IModule[]`           |
| Provider risolti                                 | `Provider[]`          |
| Export risolti                                   | `Token[]`             |

È possibile ispezionarlo tramite l'evento `module:registered` oppure programmaticamente
attraverso `app.modules`.

## Rilevamento dei cicli {#detecting-cycles}

Il percorso di individuazione rileva i cicli tra moduli. Un ciclo genera un'eccezione
all'avvio mostrando il percorso completo del ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(I cicli negli import dei moduli emergono come `TitanError`. I cicli di
dipendenza a livello di provider all'interno del container DI generano invece un
`CircularDependencyError` distinto da Nexus.)

La soluzione è strutturale: estrai la parte condivisa in un terzo modulo
oppure inverti una delle dipendenze (spesso tramite una callback o un'interfaccia).
Consulta [Dipendenze circolari](../di/circular-dependencies.md).

## Caricamento lazy {#lazy-loading}

Alcune applicazioni richiedono di caricare i moduli su richiesta (funzionalità di
amministrazione distribuite in produzione che non devono essere eseguite a ogni avvio,
integrazioni opzionali abilitate tramite feature flag).

Titan non dispone di un caricamento lazy integrato dei moduli a runtime. I
pattern consigliati sono:

- **Import condizionali.** Costruisci l'array `imports` del modulo radice
  in modo condizionale all'avvio:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provider condizionali.** All'interno di un modulo, registra i provider
  solo se è impostato un flag di configurazione, utilizzando il tipo `ConditionalProvider`
  di Nexus:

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

  I campi condizionali sono `condition` (un predicato su
  `ResolutionContext`) e `fallback` (un provider utilizzato quando la
  condizione è falsa). L'helper `createConditionalProvider` di
  `@omnitron-dev/titan/nexus` produce la stessa struttura.

Queste scelte vengono determinate al momento della chiamata a `Application.create`. Il
caricamento e lo scaricamento realmente dinamici a runtime sono una responsabilità multi-app;
per questo scopo utilizza l'orchestratore Omnitron.

Consulta la sezione sulla [dependency injection](../di/overview.md) per la registrazione e la risoluzione dei provider.
