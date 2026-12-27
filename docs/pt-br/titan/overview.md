---
sidebar_position: 1
id: "pt-br/titan/overview"
slug: "/pt-br/docs/titan/overview"
title: "Framework Titan"
description: "Um framework backend TypeScript componível — DI, ciclo de vida, validação e um plano RPC agnóstico de transporte."
locale: "pt-br"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Framework Titan {#titan-framework}

O Titan é **o framework de backend**. Ele é executado dentro da sua aplicação Node.js
e pode iniciar diretamente com `node dist/main.js`. Instale suas dependências de
runtime e forneça a configuração e a infraestrutura exigidas pelos módulos
escolhidos. A implantação em produção também exige os próprios procedimentos de
prontidão, segurança, migração de dados e recuperação da aplicação; consulte
[prontidão para produção](../deployment/production-readiness.md).

> **O Titan é autossuficiente.** O [Omnitron](../omnitron/overview.md)
> é uma camada opcional separada por cima — útil para frotas com múltiplas aplicações,
> console web, provisionamento declarativo de infraestrutura e servidor MCP para
> agentes de IA. Para um único serviço de backend, você não precisa dele. Consulte
> [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) para ver
> os limites exatos.

Ele é intencionalmente pequeno no núcleo e amplo na superfície —
um kernel de aplicação focado aliado a um extenso catálogo de módulos
opcionais.

## O que é o Titan {#what-titan-is}

Um framework de backend oferece quatro recursos que, de outra forma, você construiria manualmente:

1. **Uma forma de declarar a estrutura** — quais serviços existem, como dependem
   uns dos outros, quando iniciam e param.
2. **Uma forma de expô-los** — pela rede, protegidos por autenticação,
   com observabilidade integrada.
3. **Uma forma de operar** — configuração, logging, saúde, métricas,
   traces e tarefas agendadas.
4. **Uma forma de se recuperar** — erros tipados, encerramento gracioso, retentativas,
   circuit breakers e locks.

O Titan fornece todos os quatro com um núcleo deliberadamente mínimo (a
`Application`, o `Container`, o `Lifecycle`) e uma biblioteca de módulos
que se compõem no runtime que você realmente deseja.

## O que o Titan não é {#what-titan-is-not}

- **Não é um runtime "faz-tudo".** Os módulos são pacotes de workspace instaláveis
  separadamente. Você pode executar uma aplicação Titan com apenas um deles.
- **Não é isento de opiniões.** O Titan tem opiniões fortes sobre explicitude:
  providers declarados e responsabilidade explícita de ciclo de vida. O contexto de requisição
  usa AsyncLocalStorage onde as APIs de transporte e autenticação exigem.
- **Não é uma API de decorators intercambiável.** O Nexus fornece a injeção de dependência
  do Titan; o Titan e o Netron definem seus próprios contratos de módulo, ciclo de vida e
  serviço. Verifique esses limites ao migrar uma aplicação existente.
  O [guia de migração do NestJS](./migrations/from-nestjs.md) mapeia as APIs;
  semelhanças não estabelecem a procedência de seu design. Consulte
  [compatibilidade](../reference/compatibility.md) para suporte de runtime.

## O modelo mental {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

O kernel da Application é responsável pelo container, pelo ciclo de vida e pelo barramento
de eventos. Os módulos registram providers no container. Os serviços são providers
que também se registram no Netron. O Netron os expõe por meio de
transportes. O middleware envolve cada chamada.

É isso. Todo o resto — os módulos opcionais do ecossistema, os decorators de
validação, os utilitários de resiliência — é construído sobre essas quatro
primitivas.

## O que esta seção cobre {#what-this-section-covers}

Esta é a seção de referência para o próprio Titan. Ela é densa, técnica
e pressupõe que você leu a
[introdução](../intro.md) e concluiu o
[guia de início rápido](../getting-started/quickstart.md).

| Área                                                          | Quando ler                                            |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [Conceitos](./concepts/design-principles.md)                  | Antes de projetar um novo sistema baseado no Titan    |
| [Aplicação](./application/bootstrap.md)                       | Quando você inicia, para ou supervisiona uma aplicação |
| [Módulos](./modules-system/defining-modules.md)               | Quando você organiza serviços em unidades reutilizáveis |
| [Injeção de Dependência](./di/overview.md)                    | Quando você precisa controlar como as coisas são construídas |
| [Decorators](./decorators/index.md)                           | Referência para cada decorator que o framework fornece |
| [Validação](./validation/overview.md)                         | Quando entradas cruzam uma fronteira de confiança     |
| [Erros](./errors/overview.md)                                 | Quando você precisa de falhas tipadas e classificáveis |
| [Netron RPC](./netron.md)                                     | Quando você expõe serviços pela rede                  |
| [Configuração](./configuration/overview.md)                   | Quando o runtime precisa ler configurações            |
| [Logging](./logging/overview.md)                              | Quando você precisa de logs estruturados e cientes de contexto |
| [Tracing](./tracing.md)                                       | Quando você correlaciona trabalho entre serviços      |
| [Resiliência](./resilience/overview.md)                       | Quando você se protege contra falhas parciais         |
| [Testes](./testing/overview.md)                               | Quando você escreve testes rápidos e determinísticos  |
| [Boas Práticas](./best-practices/structuring-services.md)     | Quando você quer que a equipe convirja em convenções  |
| [Catálogo de Módulos](./modules/index.mdx)                    | Módulos públicos e suas integrações                   |

## Versionamento e fronteiras públicas {#versioning-and-public-boundaries}

O Titan está em versão pré-1.0. Use os pontos de entrada declarados dos pacotes, fixe as versões e verifique
as atualizações em relação aos contratos que sua aplicação consome. Uma versão minor
pode alterar um contrato público. Consulte [compatibilidade](../reference/compatibility.md).

O [índice da API](../reference/api-index.mdx) deriva caminhos de importação a partir dos manifestos
dos pacotes e símbolos a partir das exportações TypeScript. Arquivos-fonte que não são
alcançáveis por meio desses pontos de entrada são detalhes de implementação. Uma anotação no código-fonte
por si só não torna uma importação profunda arbitrária suportada.

Continue lendo: [Princípios de Design](./concepts/design-principles.md).
