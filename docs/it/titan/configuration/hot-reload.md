---
sidebar_position: 4
id: "it/titan/configuration/hot-reload"
slug: "/it/docs/titan/configuration/hot-reload"
title: "Hot reload della configurazione"
description: "Modificare la configurazione senza riavviare — quando farlo, come funziona e le insidie da evitare."
locale: "it"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# Hot reload della configurazione {#configuration-hot-reload}

`ConfigWatcherService` monitora le modifiche alle sorgenti su file. Quando rileva una modifica, attiva `ConfigService.reload()`, che ricarica **tutte** le sorgenti, esegue facoltativamente una nuova validazione rispetto allo schema e notifica i subscriber registrati tramite `ConfigService.onChange()`.

Il modello è volutamente semplice, ed è utile conoscerne la struttura prima di costruirci sopra:

- La sottoscrizione avviene tramite il callback `onChange(listener)` — **non** esiste alcun evento `config:changed` sul bus dell'applicazione.
- Il watcher utilizza `fs.watch` di Node; **non** ci sono opzioni di polling o debounce.
- La modifica di un file ricarica e rivalida l'**intera** configurazione ed emette **un solo** evento — non viene effettuato alcun diff per singola chiave foglia.

Il resto di questa pagina approfondisce ciascuno di questi aspetti, con riferimenti al codice sorgente in
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config).

## Quando l'hot reload è lo strumento giusto {#when-hot-reload-is-the-right-tool}

Consente di risparmiare un ciclo di riavvio. Utile per:

- **Feature flag.** Attivare o disattivare una funzionalità senza effettuare un nuovo deploy.
- **Soglie di rate limit.** Stringere o allentare i limiti durante un incidente.
- **Livelli di log.** Passare a `debug` per investigare un problema in esecuzione.
- **TTL della cache.** Regolare i tempi di scadenza senza invalidare la cache.

È invece lo strumento **sbagliato** per:

- **Stringhe di connessione al database.** Un pool di connessioni attivo non può essere sostituito senza interrompere le chiamate in corso.
- **Identità dei servizi.** Rinominare `users@1.0.0` in esecuzione interrompe tutti i client connessi.
- **Modifiche allo schema.** Il framework si aspetta che lo schema rimanga stabile tra l'avvio e lo spegnimento.

Nei casi in cui è "lo strumento sbagliato", riavvia il processo.

## Abilitazione {#enabling}

Il monitoraggio dei file è **opt-in**. Attivalo con `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omettilo (o impostalo su `false`) per disabilitare il monitoraggio. Durante `onInit`, `ConfigService` collega il watcher solo quando `watchForChanges` è truthy ed è presente un servizio watcher; l'handler delle modifiche del watcher è ciò che invoca `reload()` (il collegamento del watcher in `ConfigService.initialize` e `ConfigService.handleConfigChange`). Vengono monitorate solo le sorgenti `file` — `ConfigWatcherService` filtra l'elenco delle sorgenti per `type === 'file'` e ignora il resto (`ConfigWatcherService.watch`).

## Sottoscrizione alle modifiche {#subscribing-to-changes}

Registra un listener con `ConfigService.onChange()`. Aggiunge il listener a un `Set` interno e restituisce una funzione di annullamento della sottoscrizione che lo rimuove (`ConfigService.onChange`) — chiamala in `onDestroy` per evitare leak. **Non** esiste alcun evento `config:changed` sul bus dell'applicazione; il callback è l'unico meccanismo di sottoscrizione.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Il listener riceve un `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Cosa viene emesso {#what-gets-emitted}

La modifica di un file attiva un `reload()` completo, che emette **un solo** evento con `path: ''`, `source: 'reload'` e `oldValue` / `newValue` contenenti l'intero oggetto di configurazione precedente / nuovo — **non** calcola il diff né emette eventi per singola chiave foglia (in `ConfigService.reload`). Una chiamata programmatica a `config.set(path, value)` è l'altro percorso di emissione: genera un evento mirato per quel `path` con `source: 'runtime'`, che trasporta il vecchio e il nuovo valore a quel percorso (`ConfigService.set`).

Quindi, all'interno di un handler `onChange`, dirama in base a `event.source` (oppure a `event.path === ''`) e rileggi da `ConfigService` le chiavi specifiche che ti interessano invece di fare affidamento su un payload per singola chiave proveniente da un reload su file.

## Validazione al ricaricamento {#validation-on-reload}

`reload()` riesegue la validazione solo quando `validateOnStartup` è impostato ed è presente uno schema (`validateOnStartup` in `ConfigService`). In tal caso, un reload che non supera la validazione viene **rifiutato** — `reload()` ripristina la configurazione precedente e lancia un'eccezione, così l'app in esecuzione mantiene i suoi ultimi valori validi noti (il ramo di validazione di `ConfigService.reload`). Il reload viene attivato dall'handler delle modifiche del watcher (`handleConfigChange`), che attende con `await` `reload()` all'interno di un `try/catch` e registra l'errore nei log anziché propagarlo (`ConfigService.handleConfigChange`).

Ciò significa che un errore di battitura in un file di configurazione non manda in crash l'app in esecuzione. Vedi l'errore nei log, correggi il file e la modifica successiva viene applicata.

> Nota: se `validateOnStartup` **non** è abilitato, un reload sostituisce la nuova configurazione in modo incondizionato. Abilita `validateOnStartup` se vuoi che i reload non validi vengano rifiutati.

## Atomicità {#atomicity}

`reload()` ricarica e unisce l'*intera configurazione*, esegue la validazione e quindi sostituisce il risultato in modo atomico. Non esiste alcuno stato intermedio in cui metà delle chiavi sono aggiornate e l'altra metà no. Un singolo evento `onChange` relativo all'intera configurazione viene emesso dopo la sostituzione.

## Meccanismo di monitoraggio {#watch-mechanism}

Il watcher risolve il percorso di ciascuna sorgente su file e apre su di esso un `fs.watch` di Node, deduplicando i percorsi già monitorati (`ConfigWatcherService.watch`). Reagisce agli eventi `fs.watch` il cui `eventType` è `'change'`, richiamando `ConfigService` per eseguire il reload. Non ci sono opzioni per l'intervallo di polling o per il debounce — l'evento di modifica attiva direttamente un reload, quindi una rapida raffica di scritture può provocare diversi reload. `unwatch()` chiude ogni `FSWatcher` e svuota il set tracciato (`ConfigWatcherService.unwatch`); `ConfigService` lo invoca sia in `onStop` che in `onDestroy`. Sui filesystem in cui `fs.watch` non è affidabile (alcuni mount NFS), preferisci invece un deploy con riavvio alla modifica oppure una sorgente `remote`.

## Considerazioni multi-pod {#multi-pod-considerations}

L'hot reload modifica la configurazione **solo sul pod in cui il file è stato modificato**. Per deploy multi-pod:

- Usa uno strumento di configurazione che propaghi le modifiche a tutti i pod (ad es. ConfigMap di K8s + riavvio dei pod, oppure una sorgente remota che esegue polling).
- Oppure riavvia i pod alla modifica della configurazione — rinunciando al vantaggio dell'hot reload ma ottenendo coerenza tra i pod.

Il tipo di sorgente `remote` (sperimentale) è progettato per lo scenario di propagazione a tutti i pod; interroga periodicamente un server centrale.

## Anti-pattern {#anti-patterns}

- **Trattare il callback `onChange` come transazionale.** Se il tuo handler fallisce a metà, ti ritrovi con uno stato incoerente. Rendi gli handler idempotenti.
- **Riavviare un pool a ogni evento di reload.** Un reload su file emette un evento relativo all'intera configurazione anche quando la chiave che ti interessa non è cambiata. Confronta il valore letto con quello attuale prima di agire.
- **Singleton mutabili che leggono la configurazione nei percorsi critici.** Leggi una sola volta in `onInit` e aggiorna dentro `onChange`. Leggere a ogni chiamata fa pagare il costo della ricerca per sempre.
- **Dimenticarsi di annullare la sottoscrizione.** `onChange` restituisce un disposer; chiamala in `onDestroy`.

→ Torna a [Panoramica della configurazione](./overview.md).
