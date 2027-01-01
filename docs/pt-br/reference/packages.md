---
sidebar_position: 1
id: "pt-br/reference/packages"
slug: "/pt-br/docs/reference/packages"
title: "Índice de Pacotes"
description: "Todos os pacotes distribuídos pelo monorepo, agrupados por função."
locale: "pt-br"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Índice de Pacotes {#package-index}

Estes pacotes vêm do [registro privado do Omnitron](../getting-started/package-registry.md). Configure o seu projeto e verifique o acesso de leitura antes de executar os comandos de instalação.

Escolha um pacote de acordo com a parte do sistema que você está construindo. O [índice da API](./api-index.mdx) lista os pontos de entrada públicos e as declarações de símbolos no commit indexado. Para um SDK de código-fonte ou uma aplicação com versões mistas, consulte o [guia de compatibilidade](./compatibility.md) e os [limites de composição](../foundations/composition.md).

## Lado do servidor / Backend {#server-side--backend}

### Framework principal {#core-framework}

| Pacote | O que é | Obrigatório? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework de backend — DI, módulos, ciclo de vida, **Netron no lado do servidor com todos os 4 transportes (HTTP/WS/TCP/Unix) integrados**, validação e erros | ✓ |

O `@omnitron-dev/titan` é **autossuficiente**. O Netron
no lado do servidor — incluindo todos os transportes — já vem embarcado nele como exportações
de subcaminho (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Nenhum pacote extra é necessário para o servidor.

### Módulos de backend (opcionais) {#backend-modules-opt-in}

Pacotes instaláveis separadamente a partir do mesmo release do workspace. Instale as
peer dependencies declaradas e os drivers opcionais para o backend selecionado; não infira
compatibilidade de versão independente a partir do limite do pacote.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autenticação JWT/JWKS (HS256 / RS256 / ES256), presets de shared-session, session-authority e `service-token`, transportes de cookie/bearer token e recuperação de proprietário |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU e adaptador L2 opcional fornecido pelo chamador |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrações + plugin de RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Descoberta de serviços baseada em Redis + heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Barramento de eventos em processo com histórico |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondas de health + readiness (no formato k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Locks distribuídos em Redis (scripts Lua, propriedade por UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Serviços de documentação hospedados no Titan, filtragem de acesso, edição ao vivo e adaptador MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Serviço SMTP, templates e worker opcional de outbox SQL durável |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Contadores / gauges / histogramas nativos e armazenamento de séries temporais; exportação de texto opcional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Entrega multicanal + DLQ + mensageria rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Gerenciador de processos / pools de workers / autoescalonamento |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Cliente Redis (clusters, sentinel, instâncias nomeadas) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptadores de objetos locais e S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout com persistência |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria store-and-forward (baseada em WAL) |

## Lado do navegador / Frontend {#browser-side--frontend}

| Pacote | Framework | Obrigatório quando |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Independente de framework** — JS puro, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Você cria um cliente de navegador que chama um backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Somente React** — camada opcional sobre o netron-browser | Seu frontend usa React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Somente React** — design system MUI v9 | Seu frontend usa React e você quer componentes pré-construídos |

**Matriz de uso:**

| Stack de frontend | Instalar |
| -------------- | ------- |
| JS puro / TypeScript | Somente `netron-browser` |
| Vue 3 | Somente `netron-browser` (envolva em `reactive`/`ref`) |
| Svelte | Somente `netron-browser` (envolva em stores) |
| Solid | Somente `netron-browser` (envolva em signals) |
| Angular | Somente `netron-browser` (envolva em serviços / RxJS) |
| Lit | Somente `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opcional) |
| Web Worker | Somente `netron-browser` |

## Documentação e publicação (Lumen) {#documentation-and-publishing-lumen}

| Pacote | Função |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Compilador estático de documentação, grafo de corpus, gates de verificação, busca Pagefind e CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser de Markdown/PDX, AST tipada, transformações HTML/Markdown/Typst, realce de sintaxe, diagramas e contrato MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Layouts de documentação, diálogo de busca localizado e runtime de hidratação seletiva de ilhas |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migração de conteúdo Docusaurus e comparação de contratos de rotas/âncoras |

## Supervisor (opcional) {#supervisor-opt-in}

| Pacote | O que é |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor de aplicações + CLI + console web + servidor MCP. Opcional. Veja [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitários compartilhados (independentes de framework) {#shared-utilities-framework-agnostic}

Pacotes focados. Usados internamente por tudo
acima; reutilizáveis em projetos fora do Omnitron.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Papéis sem dependências, catálogos de permissões e verificações compiladas |
| [`@omnitron-dev/common`](../utilities/common.md) | Predicados de tipo, auxiliares de promise, ferramentas de objeto e estruturas de dados |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | IDs únicos seguros para URL e resistentes a colisões |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Emissor de eventos assíncrono com parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack extensível com tipos nativos de JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework de base de conhecimento (sustenta `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitários de teste multi-runtime (Node + Bun + Deno) |

### Internos compartilhados {#shared-internals}

Existem mais dois pacotes publicados, mas você não instala
nenhum dos dois: tanto o `titan` quanto o `netron-browser` dependem deles, e
esse é justamente o objetivo — cada um é uma definição única que antes era um
par de cópias divergindo aos poucos em cada lado da rede.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pacotes de rede, definições de serviço, identificadores e a hierarquia de erros compartilhada. Sem dependências |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitivas HTTP neutras ao ambiente — gerenciador de cache, gerenciador de retentativas, construtor de consultas e proxy de requisição configurável |

As versões deles acompanham os pacotes que os consomem; fixe
a versão daqueles, não a destes.

Consulte [Protocolo e primitivas HTTP](./protocol.md) para estes pacotes e o
[índice da API](./api-index.mdx) para todos os pontos de entrada declarados.

## Licença {#license}

MIT em todos os pacotes.

## Matrizes de instalação {#install-matrices}

### Somente serviço de backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + cliente de navegador (qualquer framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plataforma completa supervisionada pelo Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Veja também {#see-also}

- [Instalação](../getting-started/installation.md) — caminhos detalhados de instalação + importações de subcaminho
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — o que roda sem o Omnitron
- [Arquitetura](../foundations/architecture.md) — como as camadas se compõem
- [Comparação](../comparison.md) — em relação a stacks alternativas
