---
sidebar_position: 3
id: "pt-br/getting-started/project-structure"
slug: "/pt-br/docs/getting-started/project-structure"
title: "Estrutura do projeto"
description: "Organize uma aplicação Titan, seus contratos de serviço, clientes e testes em um workspace de projeto."
locale: "pt-br"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Estrutura do projeto {#project-structure}

Um layout de referência para um projeto baseado em Titan. O próprio monorepo do Omnitron segue este formato; projetos consumidores não precisam ser um monorepo para usar as mesmas convenções.

## Layout de aplicação única {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Módulo raiz que importa o restante
  - `main.ts` — Chamada a `Application.create` + inicialização
- `tsconfig.json`
- `package.json`
:::

## Layout de monorepo {#monorepo-layout}

Para projetos com múltiplos serviços, espelhe o monorepo do Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Serviço Titan exposto via HTTP/WS
  - `worker/` — Serviço Titan exposto apenas via TCP
  - `web/` — Frontend React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Interfaces de serviço compartilhadas por todas as aplicações
  - `shared-modules/` — Módulos Titan reutilizáveis
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Compartilhamento de tipos de serviço {#sharing-service-types}

As interfaces de serviço devem ficar em um pacote compartilhado para que tanto a implementação do servidor quanto a chamada `queryInterface<T>()` do cliente vejam o mesmo tipo:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

A classe do servidor implementa o contrato; o cliente parametriza `queryInterface<UsersContract>()` com ele.

## Configuração {#configuration}

O `ConfigModule` do Titan lê de qualquer combinação de arquivos, variáveis de ambiente e sobrescritas validadas por schema. Um projeto típico:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Padrões que se aplicam em todos os ambientes
  - `development.yaml` — Sobrescritas de desenvolvimento local
  - `production.yaml` — Sobrescritas de produção
- `src/`
  - `app.module.ts` — Módulo raiz e registro da configuração
:::

Consulte [ConfigModule](../titan/modules/config.mdx) para fontes de configuração, validação e precedência.

## Convenções {#conventions}

- **Um módulo por contexto delimitado.** Agrupe serviços, repositórios e schemas por domínio, não por camada.
- **Contratos em um pacote compartilhado.** Mantenha arquivos `*.contract.ts` livres de importações de runtime para que o bundle do navegador não puxe o código do servidor.
- **Um `main.ts` por aplicação.** O arquivo raiz inicializa `Application.create`; ele deve ser o único ponto de entrada que executa efeitos colaterais no momento da importação.
