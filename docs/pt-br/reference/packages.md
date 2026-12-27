---
sidebar_position: 1
id: "pt-br/reference/packages"
slug: "/pt-br/docs/reference/packages"
title: "Índice de Pacotes"
description: "Todos os pacotes distribuídos pelo monorepo, agrupados por função."
locale: "pt-br"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Índice de Pacotes {#package-index}

Estes pacotes vêm do [registro privado do Omnitron](../getting-started/package-registry.md). Configure seu projeto e verifique o acesso de leitura antes de executar os comandos de instalação.

Escolha um pacote de acordo com a parte do sistema que você está construindo. O [índice de API](./api-index.mdx) lista os pontos de entrada públicos e as declarações de símbolos no commit indexado. Para um SDK de código-fonte ou uma aplicação com versões mistas, consulte o [guia de compatibilidade](./compatibility.md) e os [limites de composição](../foundations/composition.md).

## Lado do servidor / Backend {#server-side--backend}

### Framework principal {#core-framework}

| Pacote | O que faz | Obrigatório? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework de backend — DI, módulos, ciclo de vida, **Netron no servidor com todos os 4 transportes (HTTP/WS/TCP/Unix) integrados**, validação, erros | ✓ |

`@omnitron-dev/titan` é **autossuficiente**. O Netron
no lado do servidor — incluindo todos os transportes — vem integrado a ele como exportações de
subcaminho (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Nenhum pacote extra é necessário para o servidor.

### Módulos de backend (opt-in) {#backend-modules-opt-in}

Pacotes instaláveis separadamente a partir do mesmo lançamento do workspace. Instale os
peers declarados e os drivers opcionais para o backend selecionado; não infira compatibilidade
de versão independente a partir da fronteira do pacote.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autenticação JWT (HS256 / RS256 / ES256, JWKS, cache de tokens) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU e adaptador L2 opcional fornecido pelo chamador |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrações + plugin de RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Descoberta de serviços baseada em Redis + heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Barramento de eventos em processo com histórico |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondas de saúde + prontidão (formato k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Bloqueios distribuídos em Redis (scripts Lua, propriedade por UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Serviços de documentação hospedados no Titan, filtragem de acesso, edição ao vivo e adaptador MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Serviço SMTP, templates e worker opcional de outbox SQL durável |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Contadores / gauges / histogramas nativos e armazenamento de séries temporais; exportação em texto opcional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Entrega multicanal + DLQ + mensageria rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Gerenciador de processos / pools de workers / autoescalonamento |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / janela deslizante / janela fixa |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Cliente Redis (clusters, sentinel, instâncias nomeadas) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptadores de objetos locais e S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / intervalo / timeout com persistência |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria store-and-forward (baseada em WAL) |

## Lado do navegador / Frontend {#browser-side--frontend}

| Pacote | Framework | Necessário quando |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Independente de framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Você constrói um cliente de navegador que chama um backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Exclusivo para React** — camada opcional sobre o netron-browser | Seu frontend usa React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Exclusivo para React** — sistema de design MUI v9 | Seu frontend usa React e você quer componentes pré-construídos |

**Matriz de uso:**

| Stack de frontend | Instalar |
| -------------- | ------- |
| Vanilla JS / TypeScript | Apenas `netron-browser` |
| Vue 3 | Apenas `netron-browser` (envolva em `reactive`/`ref`) |
| Svelte | Apenas `netron-browser` (envolva em stores) |
| Solid | Apenas `netron-browser` (envolva em signals) |
| Angular | Apenas `netron-browser` (envolva em serviços / RxJS) |
| Lit | Apenas `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opcional) |
| Web Worker | Apenas `netron-browser` |

## Documentação e publicação (Lumen) {#documentation-and-publishing-lumen}

| Pacote | Função |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Compilador de documentação estática, grafo de corpus, portões de verificação, busca Pagefind e CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser de Markdown/PDX, AST tipada, transformações HTML/Markdown/Typst, destaque de sintaxe, diagramas e contrato MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Layouts de documentação, diálogo de busca localizado e runtime de hidratação seletiva de ilhas |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Migração de conteúdo do Docusaurus e comparação de contratos de rotas/âncoras |

## Supervisor (opt-in) {#supervisor-opt-in}

| Pacote | O que faz |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor de aplicações + CLI + console web + servidor MCP. Opcional. Veja [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitários compartilhados (independentes de framework) {#shared-utilities-framework-agnostic}

Pacotes focados. Usados internamente por tudo o que foi listado
acima; reutilizáveis em projetos fora do Omnitron.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Papéis sem dependências, catálogos de permissões e verificações compiladas |
| [`@omnitron-dev/common`](../utilities/common.md) | Predicados de tipo, auxiliares de promises, ferramentas de objetos, estruturas de dados |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | IDs únicos seguros para URL e resistentes a colisões |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Emissor de eventos assíncrono com execução paralela/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack extensível com tipos nativos do JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework de base de conhecimento (dá suporte a `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitários de testes multi-runtime (Node + Bun + Deno) |

### Pacotes internos compartilhados {#shared-internals}

Existem mais dois pacotes publicados, mas você não instala
nenhum deles: tanto o `titan` quanto o `netron-browser` dependem deles, e
esse é exatamente o objetivo — cada um é uma definição única que antes era um
par de cópias divergindo em cada lado da comunicação.

| Pacote | Finalidade |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pacotes de protocolo, definições de serviço, identificadores e a hierarquia de erros compartilhada. Sem dependências |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitivas HTTP neutras de ambiente — gerenciador de cache, gerenciador de retentativas, construtor de consultas, proxy de requisições configurável |

Suas versões acompanham os pacotes que os consomem; fixe a versão
daqueles, não destes.

Consulte [Protocolo e primitivas HTTP](./protocol.md) para ver esses pacotes e o
[Índice de API](./api-index.mdx) para todos os pontos de entrada declarados.

## Licença {#license}

MIT em todos os pacotes.

## Matrizes de instalação {#install-matrices}

### Apenas serviço de backend {#backend-service-only}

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
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — o que funciona sem o Omnitron
- [Arquitetura](../foundations/architecture.md) — como as camadas se compõem
- [Comparação](../comparison.md) — vs stacks alternativas
