---
sidebar_position: 1
id: "pt-br/titan/recipes/index"
slug: "/pt-br/docs/titan/recipes"
title: "Receitas"
description: "Composições multimódulo de ponta a ponta para backends comuns."
locale: "pt-br"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Receitas {#recipes}

As páginas individuais de cada módulo cobrem o que cada um faz. Esta seção
mostra como eles se **compõem** — stacks reais para os formatos de backend
mais comuns, com configurações completas de `forRoot` e a integração entre
módulos que os faz funcionar juntos.

Cada receita é lida de cima para baixo: escolha a que corresponde à sua
carga de trabalho, copie o `AppModule`, substitua os valores de ambiente e
coloque em produção.

## Receitas {#recipes-1}

| Receita                                                                      | Caso de uso                                                           |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Stack de serviço de API](./api-service.md)                                  | API pública HTTP / WS: autenticação, banco de dados, cache, limitação de taxa, integridade e métricas |
| [Frota de workers](./worker-fleet.md)                                        | Trabalhos em segundo plano entre pods: gerenciador de processos, trava distribuída, agendador e métricas |
| [Stack de observabilidade](./observability-stack.md)                         | Logs / métricas / rastreamentos / integridade, enviados via relay     |
| [Pipeline de notificações](./notifications-pipeline.md)                      | Produtor → fila → worker → canais, com limite de taxa + preferências  |
| [SaaS multi-tenant](./multi-tenant-saas.md)                                | Banco de dados isolado por RLS, injeção contextual e limites de taxa por tenant |

## Como ler uma receita {#how-to-read-a-recipe}

Toda receita segue a mesma estrutura:

1. **Formato** — que tipo de backend é este e quando adotá-lo.
2. **Diagrama de arquitetura** — os módulos envolvidos e como eles trocam dados.
3. **`AppModule`** — o módulo raiz canônico com todos os `forRoot`
   necessários.
4. **Notas de integração entre módulos** — os detalhes não óbvios: qual
   token do módulo A é consumido pelo módulo B, qual ordem importa e quais
   valores de configuração precisam estar alinhados.
5. **Checklist de produção** — o que verificar antes de publicar.

## Mapa de dependências entre módulos {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Use este mapa para planejar sua stack: comece pela carga de trabalho (API /
worker / notificações) e rastreie as dependências.
