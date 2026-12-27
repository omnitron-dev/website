---
sidebar_position: 15
id: "it/omnitron/mcp"
slug: "/it/docs/omnitron/mcp"
title: "MCP + Base di conoscenza"
description: "Integrazione di agenti IA tramite Model Context Protocol — strumenti kb e di gestione."
locale: "it"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + base di conoscenza {#mcp-knowledge-base}

Omnitron include un server Model Context Protocol che espone
**due superfici** agli agenti IA (Claude, assistenti IDE, bot CI,
agenti di code review):

1. **Base di conoscenza (Knowledge base)** — ricerca semantica + full-text
   nell'intera codebase, oltre all'accesso strutturato a superfici API,
   moduli, pattern e insidie note (gotcha).
2. **Piano di gestione** — app, infrastruttura, monitoraggio, segreti,
   backup, deploy e pipeline tramite il catalogo di strumenti MCP implementato.
   Le operazioni solo CLI restano solo CLI.

Verificato rispetto a `apps/omnitron/src/mcp/` e
`apps/omnitron/src/commands/kb.ts`.

L'attuale server di gestione su stdio si connette tramite il socket Unix amministrativo del proprietario del daemon. È adatto solo per un host locale attendibile per l'agente. Il filtraggio degli strumenti visibili in quell'host non equivale a una delega lato server. Consulta [Agenti e operazioni delegate](./agents.md) prima di integrare un agente in una Console multiutente.

## Avvio del server {#starting-the-server}

```bash
omnitron kb mcp
```

Tutto qui. Il server viene eseguito su stdio (il formato wire di MCP) e
resta in esecuzione finché il client non chiude lo stream. La configurazione
dell'host dell'agente in genere lo collega in questo modo:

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

| Gruppo di strumenti | Requisiti | Quando non disponibile |
| ------------------- | --------- | ---------------------- |
| `kb.*` | KB indicizzata (`omnitron kb index`) | "Esegui prima `omnitron kb index`" |
| `apps.*` | Daemon in esecuzione | "Esegui `omnitron up` per avviare il daemon" |
| `infra.*` | Daemon in esecuzione | (lo stesso) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon in esecuzione | (lo stesso) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon in esecuzione | (lo stesso) |

Quando una dipendenza non è disponibile, i nomi degli strumenti corrispondenti restano visibili come stub **UNAVAILABLE**. Invocarne uno restituisce un errore che spiega come avviare il daemon o indicizzare la KB. I dati mancanti non vengono presentati come un risultato vuoto riuscito.

## Strumenti KB {#kb-tools}

| Strumento | Scopo |
| --------- | ----- |
| `kb.query` | Ricerca ibrida semantica + full-text sulla conoscenza del codice. Domande aperte. |
| `kb.get_api` | Superficie API di una classe / interfaccia / tipo — firme, decoratori, membri, ereditarietà |
| `kb.get_module` | Informazioni sul modulo: panoramica, specifiche, dipendenze, dipendenti, gotcha |
| `kb.repo_map` | Mappa architetturale compressa (2-5K token). **Inizia da qui per orientarti.** |
| `kb.get_pattern` | Un singolo pattern di sviluppo con nome e relativo codice |
| `kb.list_patterns` | Tutti i pattern disponibili |
| `kb.get_gotchas` | Insidie note e avvisi critici (essenziale prima di modificare codice poco familiare) |
| `kb.search_symbols` | Cerca classi / interfacce / tipi per nome o tipo |
| `kb.dependencies` | Grafo delle dipendenze per un modulo — dipendenze + dipendenti |
| `kb.index` | Avvia una reindicizzazione (incrementale o completa) dall'agente |
| `kb.status` | Stato dell'indice, conteggio delle voci, timestamp dell'ultima indicizzazione |

In genere gli agenti partono da `kb.repo_map` (orientamento), poi usano
`kb.query` (ricerca) e infine `kb.get_api` (verifica della firma) prima di
apportare modifiche.

## Strumenti di gestione — app {#management-tools--apps}

| Strumento | Effetto |
| --------- | ------- |
| `apps.list` | Inventario delle app gestite |
| `apps.start` | Avvia un'app per nome |
| `apps.stop` | Arresta un'app (graceful + force opzionale) |
| `apps.restart` | Arresto + avvio |
| `apps.status` | Panoramica dell'intero daemon |
| `apps.logs` | Visualizza la coda dei log (righe + livello + grep) |
| `apps.scale` | Ridimensiona il pool `process` esplicito in `name` a `count` istanze fino al riavvio |
| `apps.inspect` | Diagnostica approfondita per un'app |

`apps.scale` richiede tutti e tre i campi: `name`, `process` e un intero
positivo `count`. Modifica solo un pool dichiarato esistente; le applicazioni
classiche e i singleton rifiutano l'operazione. Il `ProcessInfoDto.processes`
restituito contiene la dimensione osservata del pool selezionato. La configurazione
resta invariata, il riavvio ripristina la dimensione iniziale e il ridimensionamento
automatico può regolarla successivamente. Il proprietario corrente deve supportare
`processPoolResize@1`; un aggiornamento del solo backend non aggiorna tale proprietario.
Se l'esito di una RPC è sconosciuto, ispeziona il processo prima di riprovare.

## Strumenti di gestione — infrastruttura {#management-tools--infra}

| Strumento | Effetto |
| --------- | ------- |
| `infra.status` | Stato completo dell'infrastruttura: container, immagini, porte, salute |
| `infra.containers` | Inventario dei container gestiti |
| `infra.connection` | Host / porta / credenziali risolti per un servizio logico |
| `infra.start` / `infra.stop` | Avvia o arresta un singolo container gestito |
| `infra.logs` | Visualizza la coda dei log di un container |
| `infra.log_stats` | Contatori di ingestione dei log (archiviati, scartati, bufferizzati) |

> Non esistono `infra.psql` né `infra.redis`. Entrambi erano elencati qui
> ed entrambi invocavano RPC che non esistono; non esiste alcun servizio che
> esegua un'istruzione SQL arbitraria o un comando Redis, e aggiungerne uno
> raggiungibile da chiunque comunichi con l'agente è una decisione che spetta
> a un operatore, non una lacuna da colmare. Usa `omnitron infra psql`
> sull'host, dove il raggio d'azione è limitato alla persona che digita il comando.
>
> Anche il provisioning (`infra.up` / `infra.down`) è solo CLI:
> avvia e arresta i container per un intero stack, operazione che non è
> opportuno delegare a un agente per impostazione predefinita.

## Strumenti di gestione — monitoraggio {#management-tools--monitoring}

| Strumento | Effetto |
| --------- | ------- |
| `monitoring.snapshot` | Metriche delimitate, riepilogo degli avvisi ed evidenze di perdita in ingestione; le sorgenti parziali sono esplicite |
| `metrics.series` | Nomi espliciti di app/metriche e una finestra storica delimitata |
| `alerts.active` | Legge fino a 100 avvisi attivi senza confermarli (acknowledge) |
| `health.check` | Probe attive per una singola app, o per l'intera piattaforma quando `app` è omesso |
| `metrics.get` | Istantanea aggregata delle metriche |
| `metrics.app` | Metriche per singola app |
| `logs.query` | Log archiviati. Il filtro full-text è `search`; paginazione con `limit` / `offset` |
| `logs.tail` | Le voci più recenti, dalla meno recente alla più recente — interroga periodicamente per quasi-tempo reale |
| `logs.stats` | Conteggi esatti dei record archiviati; può scansionare un archivio esteso, quindi evita il polling frequente |

## Strumenti di gestione — control plane {#management-tools--control-plane}

| Strumento | Effetto |
| --------- | ------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Ciclo di vita dello stack |
| `project.list` / `project.scan` / `project.apps` | Registro dei progetti |
| `secret.list` / `secret.get` / `secret.set` | Gestione dei segreti |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Backup del database |
| `deploy.history` | Record storici conservati delle operazioni sulle app; esegui il deploy tramite `stack.start` con una `release` esplicita |
| `fleet.status` / `fleet.summary` | Nodi della fleet e conteggi |
| `k8s.pods` / `k8s.scale` | Pod Kubernetes + scalabilità |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Automazione Xec per amministratori; `run` richiede `expectedRevision` dalla definizione esaminata |

Non offerti, e volutamente: `stack.create` (la creazione dello stack avviene tramite
`omnitron stack create`, e sbagliarla lascia l'infrastruttura in uno stato
bloccato), `deploy.build`, `cluster.status`,
`fleet.health` e i due strumenti `webapp.*` — la console è
gestita da un comando CLI che esegue Docker localmente, senza alcun
servizio dietro di esso.

Usa la risposta di `tools/list` registrata come catalogo live. Dipende dai servizi daemon e KB disponibili per questo processo. Gli handler tipizzati invocano i metodi RPC esistenti invece di dare per scontato che ogni comando CLI abbia un endpoint di servizio.

Consulta [evidenze di monitoraggio delimitate](./observability.md#bounded-queries-and-agent-evidence) e [automazione Xec](./automation.md) per limiti, autorità e comportamento di annullamento.

## Ciclo di vita dell'indice KB {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

L'indice risiede in `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbols** — classi, interfacce, tipi, funzioni, enum
- **Modules** — pacchetti con panoramica, dipendenze, gotcha
- **Patterns** — ricette di sviluppo canoniche
- **Gotchas** — insidie note per modulo
- **Docs** — documentazione markdown estesa indicizzata insieme ai simboli

La ricerca ibrida combina:
- BM25 full-text su nomi + documentazione
- Embedding semantici (quando disponibili) per richieste in stile
  "domanda aperta"

Entrambi gli indici si aggiornano durante `omnitron kb index`.

## Strategia di indicizzazione per un monorepo {#indexing-strategy-for-a-monorepo}

La reindicizzazione è incrementale per impostazione predefinita (con cache nel manifest), quindi un
semplice `omnitron kb index` dopo un blocco di modifiche è economico — collegalo
a un hook di pre-commit o eseguilo manualmente quando hai modificato
superfici pubbliche. Per letture in CI / produzione:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

La reindicizzazione completa è idempotente e delimitata — in genere richiede minuti
anche su codebase di grandi dimensioni.

La variabile d'ambiente `OMNITRON_ROOT` seleziona la root indicizzata (predefinita `cwd`).
Utile quando si esegue il server MCP dall'esterno della directory del
progetto.

## Creazione di strumenti (estendere MCP) {#tool-authoring-extend-mcp}

Gli strumenti risiedono in `apps/omnitron/src/mcp/tool-groups/`. Ciascun
gruppo esporta una factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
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
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Registralo nel comando `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

L'interfaccia di definizione degli strumenti è `IMcpToolDef` (in
`apps/omnitron/src/mcp/types.ts`); le factory dei gruppi esistenti
(`createKbTools`, `createAppsTools`, …) accettano tutte il relativo
client/servizio come `any` tipizzato in modo lasco. Gli handler restituiscono un oggetto
grezzo o una stringa — `McpBridge` esegue `JSON.stringify` e lo avvolge
nella busta `{ content: [...] }`; non costruire tale busta
manualmente o eseguirai una doppia codifica.

Il campo `description` è **ciò che l'agente legge per decidere
se invocare lo strumento**. Rendilo specifico.

## Best practice per strumenti invocabili dagli agenti {#best-practices-for-agent-callable-tools}

- **Operazioni atomiche.** Uno strumento, un risultato — non accorpare
  "deploy + scale + restart" in un unico strumento.
- **Idempotenti ove possibile.** Gli agenti riprovano in caso di errori
  transitori; gli strumenti non idempotenti causano bug di doppia esecuzione.
- **Schemi di input rigorosi.** Schema JSON con vincoli `required` ed
  `enum` — restringe le modalità di errore dell'agente.
- **Errori descrittivi.** Quando uno strumento fallisce, restituisci un messaggio
  chiaro affinché l'agente possa recuperare (ad es., "App not found.
  Available: api, worker, scheduler.").
- **Pattern lettura-poi-scrittura.** Esponi un `list` / `status` per
  ogni `do` — gli agenti verificano prima di agire.
- **Limita gli effetti collaterali pericolosi.** Gli strumenti che distruggono dati
  (`infra.down --volumes`, `backup.restore`) dovrebbero richiedere
  flag di conferma espliciti.

## Modello di autenticazione {#auth-model}

Il server MCP **eredita la fiducia del socket Unix locale**. Il
comando `kb mcp` non accetta flag di connessione — crea sempre un
client daemon locale (`createDaemonClient()`) che comunica con
`~/.omnitron/daemon.sock`. Se il processo dell'agente può raggiungere quel
socket, viene eseguito come amministratore (stesso modello della CLI). Un processo
diverso eseguito come un altro utente del sistema operativo → daemon diverso →
ambito diverso.

> **Al momento non esiste alcun trasporto MCP remoto/TCP.** `kb mcp` non dispone
> di opzioni `--daemon-url` o `--token`; il server non può puntare a un
> daemon remoto. Per pilotare un host remoto, esegui il server MCP **su
> quell'host** (tramite una sessione SSH o all'interno del suo container) in modo che
> raggiunga il socket locale lì presente, e limita di conseguenza l'accesso
> dell'agente a livello di sistema operativo.

Allinea i privilegi dell'agente all'ambito previsto. Poiché l'accesso tramite
socket locale equivale di fatto ai privilegi di amministratore, il controllo più efficace è *dove*
esegui il server MCP e *quale* daemon dell'host può raggiungere.

## Flussi di lavoro comuni degli agenti {#common-agent-workflows}

### "Cosa fa X?" {#what-does-x-do}

1. `kb.repo_map` → orientamento
2. `kb.query "X"` → trova le voci pertinenti
3. `kb.get_api "X"` o `kb.get_module "X"` → dettagli
4. L'agente risponde in base ai risultati

### "La piattaforma è in salute?" {#is-the-platform-healthy}

1. `apps.status` → panoramica del daemon
2. `health.check` → salute composita
3. `metrics.get` → aggregato CPU/memoria
4. `apps.logs` → filtro degli errori recenti
5. L'agente riepiloga

### "Risolvi questo deploy fallito" {#fix-this-failing-deploy}

1. `deploy.status <runId>` → cosa è fallito
2. `apps.logs <appName> --level error --grep deploy` → contesto
3. `kb.get_gotchas <appName>` → problemi noti
4. `apps.inspect <appName>` → stato live
5. L'agente propone una correzione; l'operatore conferma

### "Crea lo scaffolding di una nuova app" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → scaffolding canonico
2. `kb.get_module "<related-app>"` → esempio simile
3. L'agente genera i file; l'operatore verifica

## Costi e latenza {#cost-and-latency}

- **Le chiamate ai tool** verso il daemon sono sostanzialmente
  gratuite (RPC su socket Unix).
- **Le query alla KB** con ricerca semantica caricano modelli di
  embedding — l'avvio a freddo aggiunge 1-2s; le query successive
  impiegano meno di un secondo.
- **Il server MCP stesso** è leggero (~50-100 MB in memoria residente).

Eseguilo come processo persistente accanto alla sessione del tuo
agente; riavviarlo a ogni prompt introduce una latenza evidente.

## Anti-pattern {#anti-patterns}

- **Eseguire il server MCP accanto al socket di un daemon di produzione**
  senza pensarci. L'accesso tramite socket locale ha privilegi di
  amministratore — mantieni il server su host di dev/staging, oppure
  proteggi i tool distruttivi richiedendo la conferma dell'operatore,
  poiché al momento non esiste uno scoping dei ruoli per singolo token
  per la superficie MCP.
- **Saltare `kb index`** in CI prima della code review basata su MCP.
  Una KB obsoleta porta gli agenti a sbagliare con sicurezza.
- **Tool che eseguono più azioni in modo atomico.** L'agente
  non può riprovare in caso di successo parziale; il daemon finisce
  in uno stato applicato a metà.
- **Tool che modificano lo stato senza prima elencarlo.** Gli agenti
  lavorano meglio quando possono vedere lo stato attuale prima di agire.
- **Tool generici "esegui SQL" / "esegui comando".** Raggio d'impatto
  ampio, difficili da sottoporre ad audit, difficili da usare
  correttamente per l'agente. Vincono i tool ristretti e specifici per
  dominio.

## Vedi anche {#see-also}

- [CLI / Knowledge base](./cli.md#knowledge-base-mcp)
- [Configurazione](./configuration.md) — configurazione del daemon
- [Daemon / Flusso di autenticazione](./daemon.md#auth-flow) — modello di trust del socket Unix locale
- [Best practice](./best-practices.md)
