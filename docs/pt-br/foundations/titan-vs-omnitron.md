---
sidebar_position: 4
id: "pt-br/foundations/titan-vs-omnitron"
slug: "/pt-br/docs/foundations/titan-vs-omnitron"
title: "Titan vs. Omnitron"
description: "O Titan roda de forma independente. O Omnitron é uma plataforma opcional de nível mais alto construída sobre ele."
locale: "pt-br"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan vs. Omnitron {#titan-vs-omnitron}

Estas são **duas camadas distintas**. A maioria dos projetos usa **apenas o Titan** — ele é um framework de backend completo. O **Omnitron é opcional** — uma plataforma de nível mais alto que supervisiona, implanta e opera várias aplicações Titan em conjunto.

Esta página traça a linha divisória com precisão para que você saiba o que instalar e o que dispensar.

## Visão geral rápida {#at-a-glance}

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

**Titan = o runtime.** Construa um backend, exponha RPC, execute-o.

**Omnitron = o operador.** Supervisione vários backends, forneça a interface de operação por UI / CLI / agente.

## Titan sozinho (sem Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` é **um framework de backend autocontido**.
Você pode construir um serviço de produção completo usando apenas o Titan + os módulos de que precisar. Sem daemon, sem runtime adicional, sem sobrecarga operacional — apenas um processo Node.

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

Execute com:

```bash
node dist/main.js
```

Você recebe **tudo**:

| Recurso | De onde vem |
| ------- | ----------- |
| DI com decoradores | núcleo do Titan |
| **Netron RPC no servidor** com todos os 4 transportes (HTTP/WS/TCP/Unix) | núcleo do Titan (exportações de subcaminho: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware de autenticação no servidor (JWT, contexto RLS, rate-limit) | núcleo do Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Roteamento multi-backend no servidor | núcleo do Titan (`titan/netron/multi-backend`) |
| Sistema de módulos | núcleo do Titan |
| Hooks de ciclo de vida (`onInit` / `onStart` / `onStop` / `onDestroy`) | núcleo do Titan |
| Encerramento gracioso | núcleo do Titan |
| Validação | núcleo do Titan + zod |
| Erros tipados pela rede | núcleo do Titan |
| Logging estruturado | `LoggerModule` (integrado) |
| Configuração validada por esquema | `ConfigModule` (integrado) |
| Autenticação JWT + JWKS | `titan-auth` |
| Banco de dados + RLS + migrações | `titan-database` |
| Cache em múltiplas camadas | `titan-cache` |
| Cron / intervalos / timeouts | `titan-scheduler` |
| Sondas de saúde (health probes) para k8s | `titan-health` |
| Travas distribuídas | `titan-lock` |
| Limitação de taxa (rate limiting) | `titan-ratelimit` |
| Pools de workers / gerenciamento de processos | `titan-pm` |
| Registro de métricas, histórico e exportação de texto opcional | `titan-metrics` |
| Canais de notificação e contratos de extensão | `titan-notifications` |
| Descoberta de serviços | `titan-discovery` |
| Barramento de eventos em processo | `titan-events` |
| Cliente Redis gerenciado | `titan-redis` |
| Armazenamento de objetos local e S3 | `titan-storage` |
| Enviador de e-mails SMTP e outbox SQL | `titan-mailer` |
| Serviços de documentação e adaptador MCP | `titan-lumen` |
| Retransmissor de telemetria respaldado por WAL | `titan-telemetry-relay` |
| Autenticação entre abas no navegador | `netron-browser` + `AuthenticationClient` |
| Hooks React para RPC | `netron-react` |
| Sistema de design de UI | `prism` |

**Esta é uma stack completa.** Execute-a sob qualquer supervisor de processos: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — o Titan é apenas um processo Node.

## O que o Omnitron adiciona {#what-omnitron-adds}

`@omnitron-dev/omnitron` é **uma plataforma opcional de nível mais alto** que **usa o Titan internamente** (ele próprio é uma aplicação Titan) e **supervisiona outras aplicações Titan**.

Ele adiciona, **por cima** do que o Titan já oferece:

| Capacidade | O que faz |
| ---------- | --------- |
| **Supervisão** | No modo residente, o owner gerencia as aplicações e o guardian supervisiona o backend. [Limites de responsabilidade](../omnitron/architecture.md#component-map) |
| **Ciclo de vida multiaplicação** | `omnitron up` inicia uma frota de aplicações Titan com ordenação declarativa (`dependsOn`) |
| **Mais de 75 subcomandos de CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` para qualquer aplicação |
| **Console web (Omnitron Console)** | UI em React + Vite + Prism: dashboards, logs, métricas, traces, visão de frota, Agent Studio, fluxos, implantações, backups — em `http://localhost:9800` |
| **Mais de 20 serviços RPC de gerenciamento** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infraestrutura declarativa** | `omnitronConfig` por aplicação declara Postgres/Redis/S3/daemons personalizados; o reconciliador provisiona via Docker (dev) ou hooks bare-metal (prod) |
| **Modelo Projeto + Stack** | Vários projetos × vários ambientes (dev/staging/prod) supervisionados lado a lado |
| **Modo cluster** | Multi-nó com eleição de líder baseada em lease do PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + replicação de estado |
| **Frota (Fleet)** | Inventário de daemons remotos + operações entre nós |
| **Hot reload em dev** | Observador de arquivos recompila e reinicia as aplicações ao salvar |
| **Agregação de logs por aplicação** | Rotação, retenção, consulta estruturada — `omnitron logs api -f -g error -l warn` |
| **Estado persistente** | Uma release selecionada e paradas administrativas sobrevivem à reinicialização de um daemon. [Gerenciamento de stacks](../omnitron/cli.md#stack-management) |
| **Cofre de segredos criptografado** | `omnitron secret set/get/list/delete` com criptografia em repouso |
| **Serviço de backup** | `omnitron backup create/restore` para bancos de dados gerenciados |
| **Fluxos de implantação** | [Pré-visualize e verifique uma release](../deployment/index.md#preview-the-change) para uma stack registrada |
| **Pipelines de CI/CD** | Definição e execução de pipelines como recurso nativo |
| **Integração com Kubernetes** | `omnitron k8s pods/deploy scale` a partir da mesma CLI |
| **Inventário de nós + monitor de saúde** | Verificações de integridade via SSH, barras de disponibilidade de 90 dias |
| **Servidor MCP para agentes de IA** | `omnitron kb mcp` expõe 62 ferramentas tipadas (51 ferramentas do daemon + 11 ferramentas da base de conhecimento) para agentes |
| **Base de conhecimento** | Busca híbrida (texto completo + semântica) na base de código |
| **Gateway de API** | Gateway OpenResty opcional com modo de manutenção em Lua |
| **Serviços ocultos Tor** | Exposição `.onion` opcional para superfícies de operação |

Não é "Titan com extras" — é uma plataforma separada que acontece de *usar* o Titan como seu substrato de runtime.

## Quando você precisa do Omnitron {#when-you-need-omnitron}

Recorra ao Omnitron quando **qualquer** um destes cenários se aplicar:

- **≥ 2 aplicações Titan** para iniciar, parar e inspecionar em conjunto.
- **Multiambiente** — stacks de dev / staging / prod no mesmo host sem orquestração de contêineres.
- **Frota multi-nó** — coordenar aplicações entre máquinas a partir de uma única superfície de operação.
- **Console web** — você quer uma UI para operações, não apenas uma CLI.
- **Infraestrutura declarativa** — `omnitronConfig: { database: true, redis: true, s3: true }` e não se preocupar com provisionamento.
- **Integração com agentes de IA** — `omnitron kb mcp` para que agentes operem a plataforma.
- **RBAC no nível de operador** — três papéis (viewer / operator / admin) acima da autenticação de usuários da sua aplicação.

## Quando você não precisa {#when-you-dont}

O Omnitron é **exagero** para:

- **Aplicação Titan única** rodando em uma máquina — `node dist/main.js` resolve perfeitamente.
- **Já conteinerizado** — se Docker Compose / Kubernetes / Fly já é o seu supervisor, a supervisão do Omnitron se sobrepõe. Execute as aplicações Titan diretamente em contêineres.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. O daemon do Omnitron pressupõe Node + sockets Unix; não se encaixa nesses runtimes.
- **Microsserviço de propósito único** — uma equipe, um serviço, uma implantação. A sobrecarga da plataforma não se paga.
- **Projetos menores (≤ 2 aplicações, equipe única)** — o Titan + seu gerenciador de processos preferido é mais simples.

## Caminhos de migração {#migration-paths}

### Comece apenas com o Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Adicione o Omnitron depois {#add-omnitron-later}

A mesma aplicação Titan **roda sem alterações** sob o Omnitron. Basta adicionar a configuração do ecossistema:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Converta `main.ts` para `bootstrap.ts`:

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

Execute:

```bash
omnitron up                      # starts daemon + api
```

O código-fonte da aplicação Titan — `@Service`, `@Module`, `@Public`, lógica de negócio, módulos — **não muda**. Os mesmos endpoints Netron continuam funcionando; os clientes seguem operando sem modificação.

### Remova o Omnitron depois {#drop-omnitron-later}

Igualmente fácil no sentido inverso: substitua `omnitron up` por `node dist/main.js` (usando a inicialização original no estilo `main.ts`) ou pelo seu orquestrador de contêineres. O Titan continua rodando normalmente.

## Comparação de custos {#cost-comparison}

| Aspecto | Titan sozinho | Titan + Omnitron |
| ------- | ------------- | ---------------- |
| Tamanho do bundle em runtime | ~5–15 MB residentes por aplicação | + daemon ~50 MB |
| Tempo de inicialização | Segundos (depende dos módulos) | + daemon ~1–2 s |
| Curva de aprendizado operacional | Ler a documentação do Titan | Ler a documentação do Titan + CLI do Omnitron |
| Superfície de operações | Gerenciador de processos + hospedagem de DB/Redis | Daemon + UI de operações |
| Hot-reload em dev | `tsx watch` / `nodemon` | Integrado ao `omnitron up` |
| Agregação de logs | stdout → coletor de logs | Buffer circular integrado + rotação |
| Supervisão multiaplicação | Seu orquestrador de contêineres | Integrada |
| Gerenciamento de configuração | `omnitron.config.ts` não é necessário | `omnitron.config.ts` declara o ecossistema |

## O que a documentação cobre para cada um {#what-the-docs-cover-for-each}

| Seção | Camada |
| ----- | ------ |
| [Visão geral do Titan](../titan/overview.md) | Núcleo do Titan |
| [Módulos do Titan](../titan/modules) | Os pacotes oficiais de módulos — todos utilizáveis sem o Omnitron |
| [Frontend / Netron](../frontend/netron) | Lado do navegador; funciona quer o backend seja Titan isolado ou supervisionado pelo Omnitron |
| [Visão geral do Omnitron](../omnitron/overview.md) | Específico do Omnitron |
| [CLI do Omnitron](../omnitron/cli.md) | Os mais de 75 comandos — relevantes apenas se você usar o Omnitron |
| [Guias de implantação](../deployment) | Ambas as camadas — caminhos de instalação para Titan isolado e supervisionado pelo Omnitron |
| [Tutorial](../tutorial) | Constrói com o Titan; o último passo implanta com Docker Compose e usa `@omnitron-dev/omnitron/migration` para migrações independentes (sem daemon do Omnitron) |

## Números reais {#real-numbers}

Linha de base ilustrativa para um projeto pequeno (uma aplicação Titan, um único Postgres, duas rotas HTTP — meça sua própria carga de trabalho e hardware antes de dimensionar):

| Configuração | RAM indicativa | Tempo de boot indicativo | Linhas de configuração |
| ------------ | -------------- | ------------------------ | ---------------------- |
| Titan sozinho, `node dist/main.js` | ~80 MB | ~1,5 s | ~15 linhas (`main.ts`) |
| Titan + daemon do Omnitron | ~130 MB (aplicação + daemon) | ~2,5 s | + 20 linhas (`omnitron.config.ts` + `bootstrap.ts`) |

Para uma única aplicação, a sobrecarga do daemon é perceptível; em várias aplicações no mesmo host, um único daemon supervisiona todas elas em conjunto em vez de duplicar a supervisão por serviço.

## Resumo (TL;DR) {#tldr}

**Titan é o framework. Você provavelmente precisa dele.**

**Omnitron é a plataforma. Você provavelmente não precisa — até o momento em que precisar.**

| Você tem… | Use |
| --------- | --- |
| Uma aplicação Titan | Titan sozinho + seu gerenciador de processos |
| 2–5 aplicações Titan em um repositório | Titan + (PM2 ou Docker Compose ou Omnitron) |
| Multiambiente / multi-nó | Omnitron |
| Precisa de UI de ops + CLI + MCP para agentes | Omnitron |
| Edge / serverless | Titan sozinho (o Omnitron não se encaixa) |
| Maior escala possível | Titan + Kubernetes (Omnitron opcional dentro do k8s) |

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — como o Titan é composto
- [Princípios](./principles.md) — as regras por trás de ambas as camadas
- [Comparação](../comparison.md) — como toda a stack se compara a alternativas
- [Visão geral do Omnitron](../omnitron/overview.md) — se você decidiu que quer o Omnitron
- [Implantação](../deployment) — como entregar de qualquer uma das formas
