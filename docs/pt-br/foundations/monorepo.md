---
sidebar_position: 3
id: "pt-br/foundations/monorepo"
slug: "/pt-br/docs/foundations/monorepo"
title: "Estrutura do Monorepo"
description: "Localize o supervisor, pacotes públicos, tarefas de build e testes no repositório-fonte do Omnitron."
locale: "pt-br"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Estrutura do Monorepo {#monorepo-layout}

A árvore de código-fonte do Omnitron está em <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI e plano de controle
    - `webapp/` — Console, registrado como seu próprio workspace
- `packages/`
  - `titan/` — Ciclo de vida da aplicação, injeção de dependências e núcleo do Netron
  - `titan-auth/` — Autenticação
  - `titan-cache/` — Cache
  - `titan-database/` — Integração com Kysely e migrações
  - `titan-discovery/` — Descoberta de serviços
  - `titan-events/` — Barramento de eventos
  - `titan-health/` — Indicadores de saúde
  - `titan-lock/` — Bloqueios distribuídos
  - `titan-lumen/` — Serviços de documentos autorizados e autoria durável
  - `titan-mailer/` — Envio de e-mails
  - `titan-metrics/` — Coleta e persistência de métricas
  - `titan-notifications/` — Canais de notificação
  - `titan-pm/` — Gerenciamento de processos
  - `titan-ratelimit/` — Limitação de taxa
  - `titan-redis/` — Integração com Redis
  - `titan-scheduler/` — Tarefas agendadas
  - `titan-storage/` — Contratos e adaptadores de armazenamento
  - `titan-telemetry-relay/` — Entrega durável de telemetria
  - `prism/` — Componentes React compartilhados e design system
  - `lumen/` — Builds de documentação, CLI e geração de sites estáticos
  - `lumen-ast/` — Compilador de documentos e saída em HTML, Markdown e Typst
  - `lumen-ui/` — Navegação de documentos e componentes interativos
  - `lumen-migrate/` — Ferramentas de migração de documentação
  - `netron-browser/` — Cliente RPC para navegador
  - `netron-http-core/` — Contratos compartilhados de transporte HTTP
  - `netron-protocol/` — Protocolo de rede compartilhado
  - `netron-react/` — Integração RPC com React
  - `access/` — Primitivas compartilhadas de controle de acesso
  - `common/` — Utilitários compartilhados
  - `cuid/` — Identificadores únicos
  - `eventemitter/` — Eventos síncronos e assíncronos
  - `msgpack/` — Serialização MessagePack
  - `testing/` — Auxiliares de teste e adaptadores de runtime
  - `kb/` — Ferramentas de base de conhecimento
- `tools/` — Ferramentas internas do repositório (como `tools/lint`)
- `.xec/` — Comandos de repositório e release
- `pnpm-workspace.yaml` — Políticas de workspace e dependências
- `turbo.json` — Configuração do grafo de tarefas e cache
- `package.json` — Pontos de entrada do repositório
:::

## Limites dos workspaces {#workspace-boundaries}

`pnpm-workspace.yaml` declara quatro globs de workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

O console web é registrado explicitamente porque reside dentro da árvore
da aplicação `omnitron`, mas é um workspace próprio.

## Orquestração de builds {#build-orchestration}

O Xec orquestra a qualificação e as releases do repositório. O Turbo fornece o
grafo de tarefas dos pacotes e o cache de build declarados em `turbo.json`. Os scripts dos pacotes
continuam disponíveis para desenvolvimento focado:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Independência dos pacotes {#package-independence}

Cada pacote em `packages/` é distribuído de forma independente. Quem consome importa
apenas o que precisa; nada em `@omnitron-dev/titan` importa
`@omnitron-dev/prism` ou vice-versa.

Os módulos do Titan declaram suas próprias dependências e requisitos de peer. Selecione
as integrações de que uma aplicação precisa; por exemplo, `titan-cache` não
requer `titan-database`. Consulte o manifesto de cada pacote para ver seu contrato exato.
