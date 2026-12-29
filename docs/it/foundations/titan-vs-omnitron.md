---
sidebar_position: 4
id: "it/foundations/titan-vs-omnitron"
slug: "/it/docs/foundations/titan-vs-omnitron"
title: "Titan e Omnitron a confronto"
description: "Titan viene eseguito in modalità standalone. Omnitron è una piattaforma opzionale di livello superiore costruita al di sopra di esso."
locale: "it"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan e Omnitron a confronto {#titan-vs-omnitron}

Si tratta di **due livelli distinti**. La maggior parte dei progetti usa **Titan
da solo**: è un framework backend completo. **Omnitron è
opzionale (opt-in)**: una piattaforma di livello superiore che supervisiona, distribuisce
e gestisce insieme molte applicazioni Titan.

Questa pagina traccia con precisione il confine tra i due, così sai esattamente cosa installare
e cosa tralasciare.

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

**Omnitron = l'operatore.** Supervisiona molti backend, fornisce
l'interfaccia operatore (UI / CLI / superficie per agenti).

## Titan da solo (senza Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` è **un framework backend autonomo**.
Puoi costruire un servizio di produzione completo usando solo Titan e
i moduli che ti servono. Nessun daemon, nessun runtime aggiuntivo, nessun overhead
operativo: solo un processo Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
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

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Esegui con:

```bash
node dist/main.js
```

Ottieni **tutto**:

| Funzionalità | Da dove proviene |
| ------------ | ---------------- |
| DI basata su decorator | core di Titan |
| **RPC Netron lato server** con tutti e 4 i trasporti (HTTP/WS/TCP/Unix) | core di Titan (subpath export: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware di autenticazione lato server (JWT, contesto RLS, rate-limit) | core di Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routing lato server multi-backend | core di Titan (`titan/netron/multi-backend`) |
| Sistema a moduli | core di Titan |
| Hook del ciclo di vita (`onInit` / `onStart` / `onStop` / `onDestroy`) | core di Titan |
| Arresto controllato (graceful shutdown) | core di Titan |
| Validazione | core di Titan + zod |
| Errori tipizzati sul trasporto | core di Titan |
| Logging strutturato | `LoggerModule` (integrato) |
| Configurazione validata da schema | `ConfigModule` (integrato) |
| Autenticazione JWT + JWKS | `titan-auth` |
| Database + RLS + migrazioni | `titan-database` |
| Cache multi-livello | `titan-cache` |
| Cron / intervalli / timeout | `titan-scheduler` |
| Probe di health per k8s | `titan-health` |
| Lock distribuiti | `titan-lock` |
| Rate limiting | `titan-ratelimit` |
| Pool di worker / gestione dei processi | `titan-pm` |
| Registro delle metriche, storico ed esportazione testuale opzionale | `titan-metrics` |
| Canali di notifica e contratti di estensione | `titan-notifications` |
| Service discovery | `titan-discovery` |
| Event bus in-process | `titan-events` |
| Client Redis gestito | `titan-redis` |
| Object storage locale e S3 | `titan-storage` |
| Mailer SMTP e outbox SQL | `titan-mailer` |
| Servizi documentali e adattatore MCP | `titan-lumen` |
| Relay di telemetria basato su WAL | `titan-telemetry-relay` |
| Autenticazione browser cross-tab | `netron-browser` + `AuthenticationClient` |
| Hook React per RPC | `netron-react` |
| Design system UI | `prism` |

**Questo è uno stack completo.** Eseguilo sotto qualsiasi supervisore
di processi: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan è semplicemente un processo Node.

## Cosa aggiunge Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` è **una piattaforma opzionale di livello
superiore** che **usa Titan internamente** (è essa stessa un'app
Titan) e **supervisiona altre app Titan**.

Aggiunge, **oltre a** ciò che Titan ti offre già:

| Capacità | Cosa fa |
| -------- | ------- |
| **Supervisione** | In modalità residente, l'owner gestisce le applicazioni e il guardian supervisiona il backend. [Confini dei ruoli](../omnitron/architecture.md#component-map) |
| **Ciclo di vita multi-app** | `omnitron up` avvia una flotta di app Titan con ordinamento dichiarativo (`dependsOn`) |
| **Oltre 75 sottocomandi CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` per qualsiasi app |
| **Console web (Omnitron Console)** | UI React + Vite + Prism: dashboard, log, metriche, trace, vista flotta, MCP — su `http://localhost:9800` |
| **Oltre 20 servizi RPC di gestione** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastruttura dichiarativa** | `omnitronConfig` per ogni app dichiara Postgres/Redis/S3/daemon personalizzati; il reconciler effettua il provisioning tramite Docker (dev) o hook bare-metal (prod) |
| **Modello Progetto + Stack** | Più progetti × più ambienti (dev/staging/prod) supervisionati fianco a fianco |
| **Modalità cluster** | Multi-nodo con leader election basata su lease PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + replica dello stato |
| **Flotta** | Inventario dei daemon remoti + operazioni cross-nodo |
| **Hot reload in dev** | Il file watcher ricompila e riavvia le app al salvataggio |
| **Aggregazione dei log per app** | Rotazione, retention, query strutturate — `omnitron logs api -f -g error -l warn` |
| **Stato persistente** | Una release selezionata e gli arresti amministrativi sopravvivono al riavvio del daemon. [Gestione dello stack](../omnitron/cli.md#stack-management) |
| **Archivio cifrato dei segreti** | `omnitron secret set/get/list/delete` con cifratura at-rest |
| **Servizio di backup** | `omnitron backup create/restore` per i database gestiti |
| **Flussi di deployment** | [Anteprima e verifica di una release](../deployment/index.md#preview-the-change) per uno stack registrato |
| **Pipeline CI/CD** | Definizione ed esecuzione di pipeline come funzionalità nativa |
| **Integrazione Kubernetes** | `omnitron k8s pods/deploy scale` dalla stessa CLI |
| **Inventario nodi + monitoraggio health** | Controlli di health via SSH, barre di uptime a 90 giorni |
| **Server MCP per agenti AI** | `omnitron kb mcp` espone agli agenti 60 tool tipizzati (49 tool del daemon + 11 tool della KB) |
| **Knowledge base** | Ricerca ibrida full-text e semantica sulla codebase |
| **API gateway** | Gateway OpenResty opzionale con modalità di manutenzione in Lua |
| **Servizi nascosti Tor** | Esposizione `.onion` opzionale per le superfici operatore |

Non è «Titan con qualche extra» — è una piattaforma separata che,
per inciso, *usa* Titan come proprio substrato di runtime.

## Quando serve Omnitron {#when-you-need-omnitron}

Scegli Omnitron quando si verifica **una qualsiasi** di queste condizioni:

- **≥ 2 app Titan** da avviare, arrestare e ispezionare insieme.
- **Multi-ambiente** — stack dev / staging / prod sullo
  stesso host senza orchestrazione di container.
- **Flotta multi-nodo** — coordinamento di app su più macchine da
  un'unica interfaccia operatore.
- **Console web** — vuoi una UI per le operazioni, non solo una CLI.
- **Infrastruttura dichiarativa** — `omnitronConfig: { database: true,
  redis: true, s3: true }` e non ti preoccupi più del provisioning.
- **Integrazione con agenti AI** — `omnitron kb mcp` per consentire agli agenti
  di pilotare la piattaforma.
- **RBAC a livello operatore** — tre ruoli (viewer / operator /
  admin) sopra l'autenticazione utente della tua app.

## Quando non serve {#when-you-dont}

Omnitron è **eccessivo** per:

- **Singola app Titan** in esecuzione su una sola macchina — `node dist/main.js`
  è più che sufficiente.
- **Ambiente già containerizzato** — se Docker Compose / Kubernetes /
  Fly è già il tuo supervisore, la supervisione di Omnitron si sovrappone. Esegui
  le app Titan direttamente nei container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Il daemon Omnitron presuppone Node + socket Unix;
  non è adatto a questi runtime.
- **Microservizio monoscopo** — un team, un servizio, un
  deploy. L'overhead della piattaforma non si ripaga.
- **Progetti più piccoli (≤ 2 app, singolo team)** — Titan + il tuo
  gestore di processi preferito è più semplice.

## Percorsi di migrazione {#migration-paths}

### Iniziare con Titan da solo {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Aggiungere Omnitron in seguito {#add-omnitron-later}

La stessa app Titan **viene eseguita senza modifiche** sotto Omnitron. Aggiungi
semplicemente la configurazione dell'ecosistema:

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

Il codice sorgente dell'app Titan — `@Service`, `@Module`, `@Public`,
logica di business, moduli — **non cambia**. Gli stessi endpoint Netron
funzionano; i client continuano a funzionare senza modifiche.

### Rimuovere Omnitron in seguito {#drop-omnitron-later}

Altrettanto semplice in senso inverso: sostituisci `omnitron up` con `node
dist/main.js` (usando l'avvio originale in stile `main.ts`) oppure con
il tuo orchestratore di container. Titan continua a funzionare.

## Confronto dei costi {#cost-comparison}

| Aspetto | Titan da solo | Titan + Omnitron |
| ------- | ------------- | ---------------- |
| Dimensione a runtime | ~5–15 MB residenti per app | + daemon ~50 MB |
| Tempo di avvio | Secondi (dipende dai moduli) | + daemon ~1–2 s |
| Curva di apprendimento per l'operatore | Leggi la documentazione di Titan | Leggi la documentazione di Titan + la CLI di Omnitron |
| Superficie operativa | Gestore di processi + hosting DB/Redis | Daemon + UI operativa |
| Hot-reload in dev | `tsx watch` / `nodemon` | Integrato in `omnitron up` |
| Aggregazione dei log | stdout → log shipper | Ring buffer + rotazione integrati |
| Supervisione multi-app | Il tuo orchestratore di container | Integrata |
| Gestione della configurazione | `omnitron.config.ts` non necessario | `omnitron.config.ts` dichiara l'ecosistema |

## Cosa copre la documentazione per ciascuno {#what-the-docs-cover-for-each}

| Sezione | Livello |
| ------- | ------- |
| [Panoramica di Titan](../titan/overview.md) | Core di Titan |
| [Moduli di Titan](../titan/modules) | I pacchetti modulo ufficiali — tutti utilizzabili senza Omnitron |
| [Frontend / Netron](../frontend/netron) | Lato browser; funziona sia che il backend sia Titan da solo sia supervisionato da Omnitron |
| [Panoramica di Omnitron](../omnitron/overview.md) | Specifico di Omnitron |
| [CLI di Omnitron](../omnitron/cli.md) | Gli oltre 75 comandi — rilevanti solo se usi Omnitron |
| [Guide al deployment](../deployment) | Entrambi i livelli — percorsi di installazione per Titan da solo e supervisionato da Omnitron |
| [Tutorial](../tutorial) | Costruisce con Titan; l'ultimo passo distribuisce con Docker Compose e usa `@omnitron-dev/omnitron/migration` per le migrazioni standalone (senza daemon Omnitron) |

## Numeri reali {#real-numbers}

Baseline indicativa per un piccolo progetto (un'app Titan, un singolo Postgres, due
rotte HTTP — misura il tuo carico di lavoro e il tuo hardware prima del dimensionamento):

| Configurazione | RAM indicativa | Tempo di avvio indicativo | Righe di configurazione |
| -------------- | -------------- | ------------------------- | ----------------------- |
| Titan da solo, `node dist/main.js` | ~80 MB | ~1,5 s | ~15 righe (`main.ts`) |
| Titan + daemon Omnitron | ~130 MB (app + daemon) | ~2,5 s | + 20 righe (`omnitron.config.ts` + `bootstrap.ts`) |

Per una singola app, l'overhead del daemon è evidente; su più app sullo
stesso host, un unico daemon supervisiona tutte le app insieme invece di duplicare
la supervisione per ciascun servizio.

## In breve (TL;DR) {#tldr}

**Titan è il framework. Probabilmente ti serve.**

**Omnitron è la piattaforma. Probabilmente non ti serve — finché non ti servirà.**

| Se hai… | Usa |
| ------- | --- |
| Una sola app Titan | Titan da solo + il tuo gestore di processi |
| 2–5 app Titan in un unico repo | Titan + (PM2 o Docker Compose oppure Omnitron) |
| Multi-ambiente / multi-nodo | Omnitron |
| Necessità di UI operativa + CLI + MCP per agenti | Omnitron |
| Edge / serverless | Titan da solo (Omnitron non è adatto) |
| Scala massima possibile | Titan + Kubernetes (Omnitron opzionale dentro k8s) |

## Vedi anche {#see-also}

- [Architettura](./architecture.md) — come si compone Titan
- [Principi](./principles.md) — le regole alla base di entrambi i livelli
- [Confronto](../comparison.md) — come l'intero stack si confronta con le alternative
- [Panoramica di Omnitron](../omnitron/overview.md) — se hai deciso che vuoi Omnitron
- [Deployment](../deployment) — come distribuire in entrambi i casi
