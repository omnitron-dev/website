---
sidebar_position: 4
id: "it/foundations/titan-vs-omnitron"
slug: "/it/docs/foundations/titan-vs-omnitron"
title: "Titan contro Omnitron"
description: "Titan funziona in modo autonomo. Omnitron è una piattaforma di livello superiore opzionale costruita sopra di esso."
locale: "it"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan contro Omnitron {#titan-vs-omnitron}

Si tratta di **due livelli distinti**. La maggior parte dei progetti utilizza **Titan da solo** — è un framework backend completo. **Omnitron è opzionale (opt-in)** — una piattaforma di livello superiore che supervisiona, distribuisce e gestisce insieme molte applicazioni Titan.

Questa pagina traccia il confine con precisione, così sai cosa installare e cosa tralasciare.

## In sintesi {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = il runtime.** Costruisci un backend, esponi RPC, eseguilo.

**Omnitron = l'operatore.** Supervisiona molti backend, fornisce l'interfaccia operatore (UI / CLI / superficie per agenti).

## Titan da solo (senza Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` è **un framework backend autonomo**. Puoi costruire un servizio di produzione completo usando solo Titan + i moduli di cui hai bisogno. Nessun demone, nessun runtime aggiuntivo, nessun sovraccarico operativo — solo un processo Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Eseguilo con:

```bash
node dist/main.js
```

Ottieni **tutto**:

| Funzionalità | Da dove proviene |
| ------------ | ---------------- |
| DI basata su decoratori | core di Titan |
| **Netron RPC lato server** con tutti e 4 i trasporti (HTTP/WS/TCP/Unix) | core di Titan (subpath exports: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware auth lato server (JWT, contesto RLS, rate-limit) | core di Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routing lato server multi-backend | core di Titan (`titan/netron/multi-backend`) |
| Sistema di moduli | core di Titan |
| Hook del ciclo di vita (`onInit` / `onStart` / `onStop` / `onDestroy`) | core di Titan |
| Graceful shutdown | core di Titan |
| Validazione | core di Titan + zod |
| Errori tipizzati sul wire | core di Titan |
| Logging strutturato | `LoggerModule` (integrato) |
| Configurazione validata da schema | `ConfigModule` (integrato) |
| Autenticazione JWT + JWKS | `titan-auth` |
| Database + RLS + migrazioni | `titan-database` |
| Cache multi-livello | `titan-cache` |
| Cron / intervalli / timeout | `titan-scheduler` |
| Probe di salute per k8s | `titan-health` |
| Lock distribuiti | `titan-lock` |
| Rate limiting | `titan-ratelimit` |
| Pool di worker / gestione dei processi | `titan-pm` |
| Registro metriche, storico ed esportazione testuale opzionale | `titan-metrics` |
| Canali di notifica e contratti di estensione | `titan-notifications` |
| Service discovery | `titan-discovery` |
| Event bus in-process | `titan-events` |
| Autenticazione browser cross-tab | `netron-browser` + `AuthenticationClient` |
| Hook React per RPC | `netron-react` |
| Design system UI | `prism` |

**Questo è uno stack completo.** Eseguilo sotto qualsiasi supervisore di processi: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan è semplicemente un processo Node.

## Cosa aggiunge Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` è **una piattaforma opzionale di livello superiore** che **utilizza Titan internamente** (è essa stessa un'app Titan) e **supervisiona altre app Titan**.

Aggiunge, **in aggiunta a** ciò che Titan già ti offre:

| Capacità | Cosa fa |
| -------- | ------- |
| **Supervisione** | In modalità residente, l'owner gestisce le applicazioni e il guardian supervisiona il backend. [Confini dei ruoli](../omnitron/architecture.md#component-map) |
| **Ciclo di vita multi-app** | `omnitron up` avvia una flotta di app Titan con ordinamento dichiarativo (`dependsOn`) |
| **75+ sottocomandi CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` per qualsiasi app |
| **Console web (Omnitron Console)** | UI React + Vite + Prism: dashboard, log, metriche, trace, vista flotta, MCP — su `http://localhost:9800` |
| **20+ servizi RPC di gestione** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastruttura dichiarativa** | `omnitronConfig` per app dichiara Postgres/Redis/S3/custom-daemons; il reconciler effettua il provisioning tramite Docker (dev) o hook bare-metal (prod) |
| **Modello Progetto + Stack** | Molti progetti × molti ambienti (dev/staging/prod) supervisionati fianco a fianco |
| **Modalità cluster** | Multi-nodo con elezione del leader Raft semplificata + replica dello stato |
| **Flotta (Fleet)** | Inventario di demoni remoti + operazioni cross-node |
| **Hot reload in dev** | Il file watcher ricompila + riavvia le app al salvataggio |
| **Aggregazione dei log per app** | Rotazione, retention, query strutturate — `omnitron logs api -f -g error -l warn` |
| **Stato persistente** | Una release selezionata e gli arresti amministrativi sopravvivono al riavvio del demone. [Gestione degli stack](../omnitron/cli.md#stack-management) |
| **Archivio segreti cifrato** | `omnitron secret set/get/list/delete` con cifratura at-rest |
| **Servizio di backup** | `omnitron backup create/restore` per i database gestiti |
| **Flussi di deployment** | [Visualizza l'anteprima e verifica una release](../deployment/index.md#preview-the-change) per uno stack registrato |
| **Pipeline CI/CD** | Definizione + esecuzione di pipeline di prima classe |
| **Integrazione Kubernetes** | `omnitron k8s pods/deploy scale` dalla stessa CLI |
| **Inventario nodi + monitoraggio della salute** | Health check basati su SSH, barre di uptime a 90 giorni |
| **Server MCP per agenti AI** | `omnitron kb mcp` espone ~40 tool tipizzati agli agenti |
| **Knowledge base** | Ricerca ibrida full-text + semantica della codebase |
| **API gateway** | Gateway OpenResty opzionale con modalità di manutenzione Lua |
| **Servizi nascosti Tor** | Esposizione opzionale `.onion` per le superfici dell'operatore |

Non è "Titan con extra" — è una piattaforma separata che si dà il caso *usi* Titan come substrato di runtime.

## Quando hai bisogno di Omnitron {#when-you-need-omnitron}

Scegli Omnitron quando si applica **una qualsiasi** di queste condizioni:

- **≥ 2 app Titan** da avviare, arrestare e ispezionare insieme.
- **Multi-ambiente** — stack dev / staging / prod sullo stesso host senza orchestrazione di container.
- **Flotta multi-nodo** — coordinare app su più macchine da un'unica superficie operatore.
- **Console web** — vuoi una UI per le operazioni, non solo una CLI.
- **Infrastruttura dichiarativa** — `omnitronConfig: { database: true, redis: true, s3: true }` e non pensi più al provisioning.
- **Integrazione con agenti AI** — `omnitron kb mcp` per permettere agli agenti di pilotare la piattaforma.
- **RBAC a livello operatore** — tre ruoli (viewer / operator / admin) sopra l'autenticazione utente della tua app.

## Quando non ti serve {#when-you-dont}

Omnitron è **eccessivo** per:

- **Singola app Titan** in esecuzione su una sola macchina — `node dist/main.js` è sufficiente.
- **Già containerizzato** — se Docker Compose / Kubernetes / Fly è il tuo supervisore, la supervisione di Omnitron si sovrappone. Esegui le app Titan direttamente nei container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Il demone Omnitron presuppone Node + socket Unix; non si adatta a questi runtime.
- **Microservizio monoscopo** — un team, un servizio, un deploy. Il sovraccarico del framework non si ripaga.
- **Progetti più piccoli (≤ 2 app, singolo team)** — Titan + il tuo process manager preferito è più semplice.

## Percorsi di migrazione {#migration-paths}

### Inizia solo con Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Aggiungi Omnitron in seguito {#add-omnitron-later}

La stessa app Titan **viene eseguita senza modifiche** sotto Omnitron. Aggiungi semplicemente la configurazione dell'ecosistema:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Converti `main.ts` in `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Esegui:

```bash
omnitron up                      # starts daemon + api
```

Il codice sorgente dell'app Titan — `@Service`, `@Module`, `@Public`, logica di business, moduli — **non cambia**. Gli stessi endpoint Netron funzionano; i client continuano a funzionare senza modifiche.

### Rimuovi Omnitron in seguito {#drop-omnitron-later}

Altrettanto semplice al contrario: sostituisci `omnitron up` con `node dist/main.js` (usando l'avvio originale in stile `main.ts`) oppure con il tuo orchestratore di container. Titan continua a funzionare.

## Confronto dei costi {#cost-comparison}

| Aspetto | Solo Titan | Titan + Omnitron |
| ------- | ---------- | ---------------- |
| Dimensione del bundle a runtime | ~5–15 MB residenti per app | + demone ~50 MB |
| Tempo di avvio | Secondi (dipende dai moduli) | + demone ~1–2 s |
| Curva di apprendimento operatore | Leggere la documentazione Titan | Leggere Titan + CLI di Omnitron |
| Superficie operativa | Process manager + hosting DB/Redis | Demone + UI operativa |
| Hot-reload in sviluppo | `tsx watch` / `nodemon` | Integrato in `omnitron up` |
| Aggregazione dei log | stdout → log shipper | Ring buffer + rotazione integrati |
| Supervisione multi-app | Il tuo orchestratore di container | Integrata |
| Gestione della configurazione | `omnitron.config.ts` non necessario | `omnitron.config.ts` dichiara l'ecosistema |

## Cosa copre la documentazione per ciascuno {#what-the-docs-cover-for-each}

| Sezione | Livello |
| ------- | ------- |
| [Panoramica su Titan](../titan/overview.md) | Core di Titan |
| [Moduli Titan](../titan/modules) | I pacchetti di moduli ufficiali — tutti utilizzabili senza Omnitron |
| [Frontend / Netron](../frontend/netron) | Lato browser; funziona sia che il backend sia solo Titan oppure supervisionato da Omnitron |
| [Panoramica su Omnitron](../omnitron/overview.md) | Specifico per Omnitron |
| [CLI di Omnitron](../omnitron/cli.md) | I 75+ comandi — rilevanti solo se usi Omnitron |
| [Guide al deployment](../deployment) | Entrambi i livelli — percorsi di installazione per solo Titan e supervisionato da Omnitron |
| [Tutorial](../tutorial) | Costruisce con Titan; l'ultimo passaggio aggiunge Docker (senza Omnitron) |

## Numeri reali {#real-numbers}

Un piccolo progetto (un'app Titan, un singolo Postgres, due rotte HTTP):

| Configurazione | RAM | Tempo di avvio | Righe di configurazione |
| -------------- | --- | -------------- | ----------------------- |
| Solo Titan, `node dist/main.js` | ~80 MB | 1,5 s | ~15 righe (`main.ts`) |
| Titan + demone Omnitron | ~130 MB (80 + 50 demone) | 2,5 s | + 20 righe (`omnitron.config.ts` + `bootstrap.ts`) |

Per 1 app: il rapporto è sfavorevole. Per 5 app: stesso demone, ~150 MB totali contro 5 × 80 = 400 MB se la supervisione di ciascuna app fosse duplicata.

## In breve (TL;DR) {#tldr}

**Titan è il framework. Probabilmente ti serve.**

**Omnitron è la piattaforma. Probabilmente non ti serve — finché non ne avrai bisogno.**

| Hai… | Usa |
| ---- | --- |
| Una app Titan | Solo Titan + il tuo process manager |
| 2–5 app Titan in un unico repo | Titan + (PM2 o Docker Compose o Omnitron) |
| Multi-ambiente / multi-nodo | Omnitron |
| Bisogno di UI operativa + CLI + MCP per agenti | Omnitron |
| Edge / serverless | Solo Titan (Omnitron non è adatto) |
| Massima scala possibile | Titan + Kubernetes (Omnitron opzionale dentro k8s) |

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — come si compone Titan
- [Principi](./principles.md) — le regole alla base di entrambi i livelli
- [Confronto](../comparison.md) — come si confronta l'intero stack con le alternative
- [Panoramica su Omnitron](../omnitron/overview.md) — se hai deciso che vuoi Omnitron
- [Deployment](../deployment) — come distribuire in entrambi i modi
