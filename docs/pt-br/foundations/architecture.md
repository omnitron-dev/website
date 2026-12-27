---
sidebar_position: 2
id: "pt-br/foundations/architecture"
slug: "/pt-br/docs/foundations/architecture"
title: "Arquitetura full-stack"
description: "Como o Omnitron combina backend, comunicação, interfaces, documentação e operações em uma infraestrutura que você controla."
locale: "pt-br"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Uma plataforma, da aplicação à operação {#one-platform-from-application-to-operation}

O Omnitron é uma stack completa com fronteiras explícitas. Com a mesma
plataforma, você constrói aplicações, conecta clientes, documenta contratos
e opera processos. Você escolhe onde tudo executa e onde os dados ficam
armazenados. [Privacidade e propriedade](./privacy.md) explica por que esse
é o ponto de partida do design.

## As camadas {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**O Titan executa dentro de uma aplicação. O Omnitron supervisiona aplicações.**
O Netron é o núcleo de comunicação usado nos dois níveis, com serviços e
permissões distintos. A sessão de aplicação de um usuário não concede acesso
à API de gerenciamento. O Lumen publica conhecimento de forma independente;
ler um manual estático não exige um supervisor em execução.

O diagrama de operações mostra a execução residente. A
[arquitetura de nó e frota](../omnitron/architecture.md) detalhada explica
o backend, o owner, o guardian, a supervisão do sistema operacional e as
fronteiras de atualização.

## Uma requisição, de ponta a ponta {#a-request-end-to-end}

1. Uma interface Prism usa o cliente de navegador Netron, diretamente ou por meio de bindings React.
2. O cliente envia uma chamada de serviço para o endpoint HTTP ou WebSocket configurado da aplicação.
3. A fronteira do serviço autentica o chamador, autoriza a operação e valida as entradas de acordo com o contrato registrado da aplicação.
4. O Titan resolve o serviço e suas dependências; o código da aplicação executa o trabalho.
5. O Netron retorna um resultado ou um erro estruturado. Os bindings React atualizam a interface.

Uma interface de serviço TypeScript compartilhada fornece ao chamador tipos
em tempo de compilação. A validação em tempo de execução e a autorização
ainda exigem seus schemas e políticas configurados. Tipos por si só não
validam uma mensagem de rede arbitrária. O
[guia de início rápido](../getting-started/quickstart.md) fornece o registro
executável e a configuração de transporte.

Uma requisição de gerenciamento segue um caminho separado: operador → backend →
owner ou provedor de infraestrutura. Manter esses caminhos distintos permite
que as permissões de aplicação e as permissões de infraestrutura evoluam de
forma independente.

## Responsabilidades dos pacotes {#where-each-package-lives-in-this-picture}

| Camada | Pacote | Responsabilidade |
| --- | --- | --- |
| Runtime da aplicação | `@omnitron-dev/titan` | Módulos, injeção de dependência, ciclo de vida e Netron no lado do servidor |
| Comunicação no navegador | `@omnitron-dev/netron-browser` | Transportes RPC de navegador e contratos de cliente |
| Integração React | `@omnitron-dev/netron-react` | Bindings de query, mutation e subscription |
| Interface | `@omnitron-dev/prism` | Componentes compartilhados, temas, layouts e padrões de interação |
| Conhecimento | `@omnitron-dev/lumen` e pacotes complementares | Compilação de documentos, navegação, busca local, ilhas interativas e exportações |
| Operações | `@omnitron-dev/omnitron` | Projetos, stacks, processos, releases, infraestrutura, CLI, Console e MCP |
| Capacidades | `@omnitron-dev/titan-*` | Módulos opcionais de banco de dados, autenticação, agendamento, métricas e outros |
| Primitivas compartilhadas | Pacotes Common, CUID, eventos, MessagePack e testes | Blocos reutilizáveis usados em toda a plataforma |

O [Xec](https://xec.sh/) fornece a base de execução e automação usada pelos
fluxos de trabalho do Omnitron. A integração de banco de dados do Titan usa o
[Kysera](https://kysera.dev/) para suas abstrações de banco de dados. Esses
projetos relacionados têm suas próprias APIs e fronteiras de release; eles não
exigem um plano de controle hospedado do Omnitron.

## Contratos transversais {#cross-cutting-concerns}

- **Privacidade:** destinos configurados determinam para onde os dados vão;
  executar o plano de controle não exige telemetria de fornecedor nem uma
  conta em nuvem.
- **Segurança:** APIs tipadas, validação de entrada, autenticação e
  autoridade de operação trabalham juntas. Uma rede privada por si só não
  é autorização.
- **Confiabilidade:** propriedade do ciclo de vida, prontidão (readiness),
  estado durável e resultados de recuperação observados têm contratos
  separados. Iniciar um processo não é o mesmo que aceitar uma implantação
  saudável.
- **Reuso:** interfaces de cliente, módulos de servidor, superfícies de
  operador e documentação compartilham os mesmos componentes da plataforma em
  vez de manter implementações independentes de seus contratos.

Use o [mapa do monorepo](./monorepo.md) para localizar implementações e
[Titan vs Omnitron](./titan-vs-omnitron.md) para escolher uma fronteira de
supervisão.
