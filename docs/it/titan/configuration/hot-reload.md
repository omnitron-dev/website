---
sidebar_position: 4
id: "it/titan/configuration/hot-reload"
slug: "/it/docs/titan/configuration/hot-reload"
title: "Hot reload della configurazione"
description: "Modificare la configurazione senza riavviare: quando farlo, come funziona e le insidie da evitare."
locale: "it"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "c9e4ef599bb384a0"
---

# Hot reload della configurazione {#configuration-hot-reload}

`ConfigWatcherService` monitora le sorgenti file alla ricerca di modifiche. Quando rileva un cambiamento, attiva `ConfigService.reload()`, che ricarica **tutte** le sorgenti, esegue facoltativamente una nuova validazione rispetto allo schema e notifica i sottoscrittori registrati tramite `ConfigService.onChange()`.

Il modello è volutamente semplice ed è utile conoscerne la struttura prima di basarvi la propria implementazione:

- La sottoscrizione avviene tramite la callback `onChange(listener)` — i ricaricamenti di `ConfigService` notificano `onChange()` e **non** emettono `ApplicationEvent.ConfigChanged` sul bus applicativo (`ApplicationEvent.ConfigChanged` viene emesso esclusivamente da `app.configure()` / `app.setConfig()`).
- Il watcher utilizza `fs.watch` di Node; **non** sono presenti opzioni di polling o debounce.
- La modifica di un file ricarica e rivalida l'**intera** configurazione ed emette **un solo** evento — non viene effettuato alcun diff per singola chiave foglia.

Il resto di questa pagina approfondisce ciascuno di questi aspetti, con riferimenti al codice sorgente in
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.47/packages/titan/src/modules/config).

## Quando l'hot reload è lo strumento giusto {#when-hot-reload-is-the-right-tool}

Consente di risparmiare un ciclo di riavvio. È utile per:

- **Feature flag.** Attivare o disattivare una funzionalità senza dover rieseguire il deploy.
- **Soglie di rate limit.** Stringere o allentare i limiti durante un incidente.
- **Livelli di log.** Aumentare a `debug` per indagare su un problema in produzione.
- **TTL della cache.** Regolare i tempi di scadenza senza invalidare la cache.

È invece lo strumento **sbagliato** per:

- **Stringhe di connessione al database.** Un connection pool attivo non può essere sostituito senza interrompere le chiamate in corso.
- **Identità dei servizi.** Rinominare `users@1.0.0` in corsa compromette tutti i client connessi.
- **Modifiche allo schema.** Il framework presuppone che lo schema rimanga stabile tra l'avvio e lo spegnimento.

Nei casi in cui è lo "strumento sbagliato", riavviate il processo.

## Abilitazione {#enabling}

Il monitoraggio dei file è **opt-in**. Attivatelo con `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omettetelo (oppure impostatelo a `false`) per disabilitare il monitoraggio. Durante `onInit`, `ConfigService` collega il watcher solo quando `watchForChanges` è truthy ed è presente un servizio watcher; l'handler di modifica del watcher è ciò che invoca `reload()` (il collegamento del watcher in `ConfigService.onInit` e `ConfigService.handleConfigChange`). Vengono monitorate solo le sorgenti `file` — `ConfigWatcherService` filtra l'elenco delle sorgenti per `type === 'file'` e ignora il resto (`ConfigWatcherService.watch`).

## Sottoscrizione alle modifiche {#subscribing-to-changes}

Registrate un listener con `ConfigService.onChange()`. Il metodo aggiunge il listener a un `Set` interno e restituisce una funzione di annullamento della sottoscrizione che lo rimuove (`ConfigService.onChange`) — chiamatela in `onDestroy` per evitare memory leak. `ConfigService` non emette `ApplicationEvent.ConfigChanged`, quindi `onChange()` è il percorso di sottoscrizione sia per i ricaricamenti da file sia per gli aggiornamenti tramite `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

## Che cosa viene emesso {#what-gets-emitted}

La modifica di un file attiva un `reload()` completo, che emette **un solo** evento con `path: ''`, `source: 'reload'` e `oldValue` / `newValue` contenenti l'intero oggetto di configurazione precedente / nuovo — **non** calcola il diff né emette eventi per singola chiave foglia (in `ConfigService.reload`). L'altro percorso di emissione è una chiamata programmatica `config.set(path, value)`: emette un evento mirato per quel `path` con `source: 'runtime'`, riportando il valore vecchio e quello nuovo a quel percorso (`ConfigService.set`).

Pertanto, all'interno di un handler `onChange`, distinguete in base a `event.source` (oppure a `event.path === ''`) e rileggete le chiavi specifiche che vi interessano da `ConfigService`, invece di fare affidamento su un payload per singola chiave proveniente da un ricaricamento da file.

## Validazione al ricaricamento {#validation-on-reload}

`reload()` riesegue la validazione solo quando `validateOnStartup` è impostato ed è presente uno schema (`validateOnStartup` in `ConfigService`). In tal caso, un ricaricamento che non supera la validazione viene **rifiutato** — `reload()` ripristina la configurazione precedente e lancia un'eccezione, così l'applicazione in esecuzione mantiene gli ultimi valori noti come validi (il ramo di validazione di `ConfigService.reload`). Il ricaricamento viene attivato dall'handler di modifica del watcher (`handleConfigChange`), che esegue `await` su `reload()` dentro un blocco `try/catch` e registra l'errore nei log invece di propagarlo (`ConfigService.handleConfigChange`).

Questo significa che un errore di battitura in un file di configurazione non provoca il crash dell'applicazione in esecuzione. Vedete l'errore nei log, correggete il file e la modifica successiva viene applicata.

> Nota: se `validateOnStartup` **non** è abilitato, un ricaricamento sostituisce incondizionatamente la configurazione con quella nuova. Abilitate `validateOnStartup` se desiderate che i ricaricamenti non validi vengano rifiutati.

## Atomicità {#atomicity}

`reload()` ricarica e unisce l'*intera configurazione*, esegue la validazione e poi sostituisce il risultato in modo atomico. Non esiste alcuno stato intermedio in cui metà delle chiavi risulti aggiornata e l'altra metà no. Dopo la sostituzione viene emesso un unico evento `onChange` sull'intera configurazione.

## Meccanismo di monitoraggio {#watch-mechanism}

Il watcher risolve il percorso di ciascuna sorgente file e apre su di esso un `fs.watch` di Node, deduplicando i percorsi già monitorati (`ConfigWatcherService.watch`). Reagisce agli eventi di `fs.watch` il cui `eventType` è `'change'`, richiamando `ConfigService` per eseguire il ricaricamento. Non ci sono opzioni di intervallo di polling o debounce — l'evento di modifica attiva direttamente un ricaricamento, quindi una raffica rapida di scritture può generare più ricaricamenti. `unwatch()` chiude ogni `FSWatcher` e svuota il set tracciato (`ConfigWatcherService.unwatch`); `ConfigService` lo invoca sia in `onStop` sia in `onDestroy`. Sui filesystem in cui `fs.watch` non è affidabile (alcuni mount NFS), preferite un deployment con riavvio alla modifica oppure una sorgente `remote`.

## Considerazioni per ambienti multi-pod {#multi-pod-considerations}

L'hot reload modifica la configurazione **solo sul pod in cui il file è stato modificato**. Per deployment multi-pod:

- Utilizzate uno strumento di configurazione che propaghi gli aggiornamenti a tutti i pod (ad es. ConfigMap di K8s + riavvio dei pod), oppure abbinate una sorgente `remote` a una chiamata esplicita a `config.reload()` pianificata o attivata tramite webhook.
- Oppure riavviate i pod alla modifica della configurazione — perdendo il vantaggio dell'hot reload ma ottenendo coerenza tra i pod.

Tenete presente che il tipo di sorgente `remote` recupera i dati una sola volta per ogni `load()` / `reload()` (**non** effettua polling automatico e `ConfigWatcherService` ignora le sorgenti diverse da `file`).

## Anti-pattern {#anti-patterns}

- **Trattare la callback `onChange` come transazionale.** Se il vostro handler fallisce a metà esecuzione, vi ritroverete con uno stato incoerente. Rendete gli handler idempotenti.
- **Riavviare un pool a ogni evento di ricaricamento.** Un ricaricamento da file emette un evento sull'intera configurazione anche quando la chiave che vi interessa non è cambiata. Confrontate il valore letto con quello corrente prima di agire.
- **Singleton mutabili che leggono la configurazione nei percorsi critici (hot path).** Leggete una sola volta in `onInit` e aggiornate all'interno di `onChange`. Leggere a ogni chiamata paga per sempre il costo del lookup.
- **Dimenticare di annullare la sottoscrizione.** `onChange` restituisce un disposer; chiamatelo in `onDestroy`.

→ Torna a [Panoramica sulla configurazione](./overview.md).
