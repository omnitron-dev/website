---
sidebar_position: 15
id: "it/omnitron/mcp"
slug: "/it/docs/omnitron/mcp"
title: "MCP + Base di conoscenza"
description: "Integrazione di agenti IA tramite Model Context Protocol — kb + strumenti di gestione."
locale: "it"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + base di conoscenza {#mcp-knowledge-base}

Omnitron include un server Model Context Protocol che espone
**due superfici** agli agenti IA (Claude, assistenti IDE, bot CI,
agenti di code review):

1. **Base di conoscenza** — ricerca semantica + full-text nell'intera
   codebase, oltre all'accesso strutturato a superfici API, moduli,
   pattern e insidie note (gotcha).
2. **Piano di gestione (management plane)** — app, infrastruttura, monitoraggio,
   segreti, backup, deploy e pipeline attraverso il catalogo di strumenti MCP implementato. Le operazioni solo CLI restano solo CLI.

Verificato rispetto a `apps/omnitron/src/mcp/` e
`apps/omnitron/src/commands/kb.ts`.

L'attuale server di gestione stdio si connette tramite il socket Unix amministrativo del proprietario del daemon. È adatto esclusivamente a un host agente locale attendibile. Filtrare gli strumenti visibili in tale host non costituisce delega lato server. Consulta [Agenti e operazioni delegate](./agents.md) prima di integrare un agente in una Console multiutente.

## Avvio del server {#starting-the-server}

```bash
omnitron kb mcp
```

Tutto qui. Il server viene eseguito su stdio (il formato wire di MCP) e
rimane attivo finché il client non chiude lo stream. La configurazione
dell'host agente in genere lo collega in questo modo:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

La configurazione esatta varia in base all'host (Claude Desktop, plugin IDE,
agenti personalizzati).

## Cosa vede l'agente {#what-the-agent-sees}

Due superfici, registrate in modo condizionale in base a ciò che è disponibile:

| Gruppo di strumenti | Richiede | Quando non disponibile |
| ------------------- | -------- | ---------------------- |
| `kb.*` | KB indicizzata (`omnitron kb index`) | "Esegui prima `omnitron kb index`" |
| `apps.*` | Daemon in esecuzione | "Esegui `omnitron up` per avviare il daemon" |
| `infra.*` | Daemon in esecuzione | (uguale) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon in esecuzione | (uguale) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon in esecuzione | (uguale) |

Quando una dipendenza non è disponibile, i corrispondenti nomi degli strumenti restano visibili come stub **UNAVAILABLE**. Invocarne uno restituisce un errore che spiega come avviare il daemon o indicizzare la KB. I dati mancanti non vengono presentati come un risultato vuoto riuscito.

## Strumenti KB {#kb-tools}

| Strumento | Scopo |
| --------- | ----- |
| `kb.query` | Ricerca ibrida semantica + full-text sulla conoscenza del codice. Domande aperte. |
| `kb.get_api` | Superficie API di una classe / interfaccia / tipo — firme, decoratori, membri, ereditarietà |
| `kb.get_module` | Informazioni sul modulo: panoramica, specifiche, dipendenze, dipendenti, insidie (gotcha) |
| `kb.repo_map` | Mappa architetturale compressa (2-5K token). **Inizia da qui per orientarti.** |
| `kb.get_pattern` | Un pattern di sviluppo con nome specifico completo di codice |
| `kb.list_patterns` | Tutti i pattern disponibili |
| `kb.get_gotchas` | Insidie note e avvisi critici (essenziale prima di modificare codice poco familiare) |
| `kb.search_symbols` | Cerca classi / interfacce / tipi per nome o tipo |
| `kb.dependencies` | Grafo delle dipendenze per un modulo — dipendenze dirette (depends-on) + dipendenti |
| `kb.index` | Avvia una reindicizzazione (incrementale o completa) dall'agente |
| `kb.status` | Stato di salute dell'indice e conteggio delle voci |

In genere gli agenti partono con `kb.repo_map` (orientarsi), poi
`kb.query` (trovare) e infine `kb.get_api` (verificare la firma) prima di
apportare modifiche.

## Strumenti di gestione — app {#management-tools--apps}

| Strumento | Effetto |
| --------- | ------- |
| `apps.list` | Inventario delle app gestite |
| `apps.start` | Avvia un'app per nome |
| `apps.stop` | Arresta un'app (graceful + force opzionale) |
| `apps.restart` | Arresto + avvio |
| `apps.status` | Panoramica dell'intero daemon |
| `apps.logs` | Visualizza gli ultimi log (righe + livello + grep) |
| `apps.scale` | Ridimensiona il pool `process` esplicito in `name` a `count` istanze fino al riavvio |
| `apps.inspect` | Diagnostica approfondita per un'app |

`apps.scale` richiede tutti e tre i campi: `name`, `process` e un intero positivo
`count`. Modifica solo un pool dichiarato esistente; le applicazioni classiche e i
singleton rifiutano l'operazione. Il campo restituito `ProcessInfoDto.processes` contiene la dimensione
osservata del pool selezionato. La configurazione rimane invariata, il riavvio ripristina la
dimensione iniziale e il ridimensionamento automatico può successivamente regolarla. Il proprietario
corrente deve supportare `processPoolResize@1`; un aggiornamento solo del backend non aggiorna
tale proprietario. Se l'esito di una RPC è sconosciuto, ispeziona il processo prima di riprovare.

## Strumenti di gestione — infrastruttura {#management-tools--infra}

| Strumento | Effetto |
| --------- | ------- |
| `infra.status` | Stato completo dell'infrastruttura: container, immagini, porte, salute |
| `infra.containers` | Inventario dei container gestiti |
| `infra.connection` | Host / porta / credenziali risolti per un servizio logico |
| `infra.start` / `infra.stop` | Avvia o arresta un singolo container gestito |
| `infra.logs` | Visualizza gli ultimi log di un singolo container |
| `infra.log_stats` | Contatori di ingestione dei log (archiviati, scartati, bufferizzati) |

> Non esistono `infra.psql` né `infra.redis`. Entrambi erano elencati qui
> ed entrambi invocavano RPC che non esistono; non c'è alcun servizio che
> esegua un'istruzione SQL arbitraria o un comando Redis, e aggiungerne
> uno raggiungibile da chiunque parli con l'agente è una decisione che spetta a un
> operatore piuttosto che una lacuna da colmare. Usa `omnitron infra psql`
> sull'host, dove il raggio d'azione è limitato alla persona che digita il comando.
>
> Anche il provisioning (`infra.up` / `infra.down`) è solo CLI:
> avvia e arresta i container per un intero stack, operazione che non è
> opportuno affidare per impostazione predefinita a un agente.

## Strumenti di gestione — monitoraggio {#management-tools--monitoring}

| Strumento | Effetto |
| --------- | ------- |
| `monitoring.snapshot` | Metriche limitate, riepilogo degli avvisi ed evidenza di perdite di ingestione; le sorgenti parziali sono esplicite |
| `metrics.series` | Nomi espliciti di app/metriche e una finestra storica storica delimitata |
| `alerts.active` | Legge fino a 100 avvisi attivi (firing) senza confermarli (acknowledge) |
| `health.check` | Probe attive per una singola app, o per l'intera piattaforma quando `app` è omesso |
| `metrics.get` | Istantanea aggregata delle metriche |
| `metrics.app` | Metriche per singola app |
| `logs.query` | Log archiviati. Il filtro full-text è `search`; impagina con `limit` / `offset` |
| `logs.tail` | Le voci più recenti, dalla meno recente alla più recente — esegui il polling per un monitoraggio quasi in tempo reale |
| `logs.stats` | Conteggi esatti dei record archiviati; può scansionare un archivio grande, quindi evita polling frequenti |

## Strumenti di gestione — control plane {#management-tools--control-plane}

| Strumento | Effetto |
| --------- | ------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo di vita dello stack |
| `project.list` / `project.scan` / `project.apps` | Registro dei progetti |
| `secret.list` / `secret.get` / `secret.set` | Gestione dei segreti |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Backup del database |
| `deploy.history` | Record storici delle operazioni applicative legacy; esegui il deploy tramite `stack.start` con una `release` esplicita |
| `fleet.status` / `fleet.summary` | Nodi e conteggi del fleet |
| `k8s.pods` / `k8s.scale` | Pod Kubernetes + scalatura |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Automazione Xec per amministratori; `pipeline.run` e `pipeline.prepare` richiedono `expectedRevision` dalla definizione revisionata |

Non offerti, e deliberatamente: `stack.create` (la creazione dello stack avviene tramite
`omnitron stack create`, e sbagliarla lascia l'infrastruttura bloccata in uno stato
incoerente), `deploy.build`, `cluster.status`,
`fleet.health` e i due strumenti `webapp.*` — la console è
gestita da un comando CLI che esegue Docker localmente, senza alcun
servizio dietro di essa.

Usa la risposta `tools/list` registrata come catalogo live. Dipende dal daemon e dai servizi KB disponibili per questo processo. Gli handler tipizzati invocano metodi RPC esistenti invece di dare per scontato che ogni comando CLI abbia un endpoint di servizio.

Consulta [evidenza di monitoraggio limitata](./observability.md#bounded-queries-and-agent-evidence) e [automazione Xec](./automation.md) per limiti, autorità e comportamento di cancellazione.

## Ciclo di vita dell'indice KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

L'indice risiede in `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Simboli** — classi, interfacce, tipi, funzioni, enum
- **Moduli** — pacchetti con panoramica, dipendenze, insidie (gotcha)
- **Pattern** — ricette canoniche di sviluppo
- **Gotcha** — insidie note per modulo
- **Documenti** — markdown estesi indicizzati insieme ai simboli

La ricerca ibrida combina:
- Full-text BM25 su nomi + documenti
- Embedding semantici (quando disponibili) per domande di tipo
  "aperto"

Entrambi gli indici vengono aggiornati durante `omnitron kb index`.

## Strategia di indicizzazione per un monorepo {#indexing-strategy-for-a-monorepo}

La reindicizzazione è incrementale per impostazione predefinita (con cache basata su manifest), quindi un
semplice `omnitron kb index` dopo una serie di modifiche è economico — collegalo
a un hook pre-commit oppure eseguilo manualmente quando hai modificato
superfici pubbliche. Per CI / letture in produzione:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La reindicizzazione completa è idempotente e limitata — in genere richiede pochi minuti
anche su codebase di grandi dimensioni.

La variabile d'ambiente `OMNITRON_ROOT` seleziona la root indicizzata (predefinita `cwd`).
Utile quando si esegue il server MCP al di fuori della directory del
progetto.

## Creazione di strumenti (estendere MCP) {#tool-authoring-extend-mcp}

Gli strumenti si trovano in `apps/omnitron/src/mcp/tool-groups/`. Ogni
gruppo esporta una factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Registrali nel comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

L'interfaccia di definizione degli strumenti è `IMcpToolDef` (in
`apps/omnitron/src/mcp/types.ts`). Le factory dei gruppi di strumenti del daemon
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) accettano un `DaemonClient` tipizzato e risolvono i servizi RPC
di destinazione tramite `await client.service<T>(serviceName)` (solo `createKbTools` accetta
un `kbService: any` a tipizzazione debole). Gli handler restituiscono un oggetto
o una stringa raw — `McpBridge` esegue `JSON.stringify` e li incapsula
nell'envelope `{ content: [...] }`; non costruire quell'envelope
manualmente altrimenti effettuerai una doppia codifica.

Il campo `description` è **ciò che l'agente legge per decidere
se invocare lo strumento**. Rendilo specifico.

## Best practice per strumenti invocabili da agenti {#best-practices-for-agent-callable-tools}

- **Operazioni atomiche.** Uno strumento, un risultato — non accorpare
  "deploy + scale + restart" in un unico strumento.
- **Idempotenza dove possibile.** Gli agenti riprovano in caso di errori
  transitori; gli strumenti non idempotenti causano bug di doppia esecuzione (double-spend).
- **Schemi di input rigorosi.** JSON schema con vincoli `required` ed
  `enum` — riduce le modalità di errore dell'agente.
- **Errori descrittivi.** Quando uno strumento fallisce, restituisci un messaggio
  chiaro affinché l'agente possa recuperare (ad es., "App not found.
  Available: api, worker, scheduler.").
- **Pattern read-then-write.** Esponi un `list` / `status` per
  ogni `do` — gli agenti verificano prima di agire.
- **Limita gli effetti collaterali pericolosi.** Gli strumenti che mutano o sovrascrivono
  dati persistenti (`backup.restore`, `stack.stop`) devono richiedere
  flag di conferma espliciti o digest revisionati.

## Modello di autenticazione {#auth-model}

Il server MCP **eredita la fiducia del socket Unix locale**. Il comando
`kb mcp` non accetta flag di connessione — crea sempre un
client daemon locale (`createDaemonClient()`) che comunica con
`~/.omnitron/daemon.sock`. Se il processo dell'agente può raggiungere quel
socket, viene eseguito come amministratore (stesso modello della CLI). Un processo
diverso in esecuzione con un utente di sistema operativo diverso → daemon diverso →
ambito diverso.

> **Al momento non esiste alcun trasporto MCP remoto/TCP.** `kb mcp` non dispone delle
> opzioni `--daemon-url` o `--token`; il server non può puntare a un
> daemon remoto. Per controllare un host remoto, esegui il server MCP **su
> quell'host** (tramite una sessione SSH o all'interno del relativo container) in modo che
> raggiunga il socket locale lì presente, e limita di conseguenza l'accesso dell'agente
> a livello di sistema operativo.

Allinea i poteri dell'agente al suo ambito previsto. Poiché l'accesso al socket
locale equivale di fatto ai privilegi di amministratore, il controllo più efficace consiste nel decidere *dove*
eseguire il server MCP e *quale* daemon dell'host può raggiungere.

## Flussi di lavoro comuni degli agenti {#common-agent-workflows}

### "Cosa fa X?" {#what-does-x-do}

1. `kb.repo_map` → orientamento
2. `kb.query "X"` → trova le voci pertinenti
3. `kb.get_api "X"` o `kb.get_module "X"` → dettagli
4. L'agente risponde in base ai risultati

### "La piattaforma è in salute?" {#is-the-platform-healthy}

1. `apps.status` → panoramica del daemon
2. `health.check` → stato di salute composito
3. `metrics.get` → aggregato CPU/memoria
4. `apps.logs` → filtro sugli errori recenti
5. L'agente riassume

### "Risolvi questo deploy fallito" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (e `stack.status` per lo stato attivo dello stack) → cosa è fallito
2. `apps.logs <appName> --level error --grep deploy` → contesto
3. `kb.get_gotchas <appName>` → problemi noti
4. `apps.inspect <appName>` → stato attivo
5. L'agente propone una correzione; l'operatore conferma

### "Crea lo scaffold di una nuova app" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → scaffold canonico
2. `kb.get_module "<related-app>"` → esempio simile
3. L'agente genera i file; l'operatore revisiona

## Costi e latenza {#cost-and-latency}

- **Le chiamate ai tool** verso il daemon sono sostanzialmente gratuite (RPC su
  socket Unix).
- **Le query sulla KB** con ricerca semantica caricano i modelli di embedding —
  l'avvio a freddo aggiunge 1-2 s; le query successive richiedono meno di un secondo.
- **Il server MCP in sé** è leggero (~50-100 MB residenti).

Eseguilo come processo companion persistente della sessione dell'agente;
riavviarlo a ogni prompt aggiunge una latenza percettibile.

## Anti-pattern {#anti-patterns}

- **Eseguire il server MCP accanto al socket di un daemon di produzione**
  senza pensarci. L'accesso tramite socket locale è di tipo admin — mantieni il
  server su host di sviluppo/staging, oppure proteggi i tool distruttivi dietro una
  conferma dell'operatore, poiché al momento non esiste uno scoping dei ruoli per singolo token
  per la superficie MCP.
- **Saltare `kb index`** nella CI prima della code review basata su MCP.
  Una KB obsoleta porta gli agenti a sbagliare con sicurezza.
- **Tool che eseguono più azioni in modo atomico.** L'agente
  non può riprovare in caso di successi parziali; il daemon finisce in uno
  stato applicato a metà.
- **Tool che mutano lo stato senza prima elencarlo.** Gli agenti lavorano meglio
  quando possono vedere lo stato corrente prima di agire.
- **Tool generici del tipo "esegui SQL" / "esegui comando".** Ampio raggio
  d'impatto, difficili da sottoporre ad audit, difficili da usare correttamente per l'agente.
  I tool ristretti e specifici di dominio risultano vincenti.

## Vedi anche {#see-also}

- [CLI / Knowledge base](./cli.md#knowledge-base-mcp)
- [Configurazione](./configuration.md) — configurazione del daemon
- [Daemon / Flusso di autenticazione](./daemon.md#auth-flow) — modello di trust del socket Unix locale
- [Best practice](./best-practices.md)
