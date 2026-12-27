---
sidebar_position: 2
id: "pt-br/comparison"
slug: "/pt-br/docs/comparison"
title: "vs alternativas"
description: "Avalie a arquitetura do Omnitron em relação aos requisitos de uma aplicação existente."
locale: "pt-br"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# vs alternativas {#vs-alternatives}

Use os requisitos da aplicação para comparar stacks. Os contratos abaixo descrevem o próprio Omnitron; eles não estabelecem a origem do seu design nem uma relação histórica com outro projeto. APIs semelhantes não são evidência de derivação.

Se você estiver migrando de uma dessas alternativas, os [guias de migração](./titan/migrations) cobrem os aspectos mecânicos. Esta página trata de **adequação**.

## Visão geral {#the-big-picture}

O Omnitron é organizado em torno de responsabilidades distintas:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

O Titan compõe provedores e hooks de ciclo de vida da aplicação. O Netron expõe métodos de serviço por meio de transportes configurados. O Omnitron gerencia processos da aplicação e fornece APIs operacionais. Uma aplicação Titan pode ser executada sem o daemon do Omnitron. Consulte a [arquitetura](./foundations/architecture.md) para ver os limites entre pacotes.

## vs NestJS {#vs-nestjs}

Ao avaliar uma aplicação que usa NestJS, mapeie explicitamente seus contratos para o Titan em vez de presumir que decoradores com nomes semelhantes sejam compatíveis.

| Aspecto | Contrato do Omnitron | Verificação de migração |
| --- | --- | --- |
| Injeção | Tokens, provedores e escopos do Nexus | Visibilidade de provedores e contexto de requisição |
| Composição da aplicação | Módulos e fábricas dinâmicas do Titan | Ordem de inicialização e encerramento |
| Exposição de serviços | Serviços e métodos públicos do Netron | Contrato do cliente, transporte e autenticação |
| Validação | Decoradores e schemas de validação do Titan | Validação de entrada/saída e tradução de erros |
| Infraestrutura | [Módulos Titan](./titan/modules) opt-in | Opções reais, adaptadores e posse das conexões |
| Operações | Daemon opcional do Omnitron | Configuração de processos e requisitos de implantação |

Nenhum ranking de consumo de recursos ou vazão é implícito. Meça a mesma carga de trabalho com as dependências, transportes e configurações de produção que a aplicação utilizará.

### Escolha NestJS quando… {#pick-nestjs-when}

Manter uma aplicação NestJS existente pode evitar uma migração quando o comportamento atual já atende aos requisitos. Faça o inventário das integrações e dos procedimentos operacionais antes de estimar uma substituição.

### Escolha Omnitron quando… {#pick-omnitron-when}

Avalie o Titan quando a aplicação precisar dos seus contratos de módulos/DI, do modelo de serviços do Netron ou do controle de processos do Omnitron. Exercite um endpoint representativo e seu caminho de inicialização/encerramento antes de migrar o restante.

→ Migração: [a partir do NestJS](./titan/migrations/from-nestjs.md)

## vs tRPC {#vs-trpc}

Para um projeto que usa tRPC, compare o contrato de serviço e os requisitos do cliente. Clientes Netron usam interfaces de serviço TypeScript compartilhadas; configuração de transporte, autenticação e serialização permanecem partes explícitas da aplicação.

| Aspecto | Caminho Netron/Titan a avaliar |
| --- | --- |
| Contrato | Interfaces de serviço compartilhadas e métodos públicos |
| Transportes | Implementações HTTP, WebSocket, TCP e Unix; verifique o recurso necessário no transporte selecionado |
| Streaming | Chamadas de streaming suportadas e comportamento de cancelamento |
| Autenticação | Autenticação configurada no Netron mais autorização da aplicação |
| Clientes React | Provedores, hooks e cache de consultas do `netron-react` |
| Composição no servidor | Netron autônomo ou serviços gerenciados pelo Titan |

Consulte [Netron](./titan/netron.md) e [integração com React](./frontend/netron/react.md). Essas são escolhas arquiteturais, não garantias de compatibilidade com as APIs do tRPC.

### Escolha tRPC quando… {#pick-trpc-when}

Para uma aplicação tRPC existente, avalie se alterar a fronteira RPC resolve um requisito concreto. Inclua hooks de cliente, middlewares, contratos de erro e assinaturas no custo da migração.

### Escolha Omnitron quando… {#pick-omnitron-when-1}

Avalie o Netron quando seu modelo de serviços ou o transporte exigido se encaixar na aplicação. Adicione o Titan para DI e gerenciamento de ciclo de vida e, em seguida, selecione módulos de infraestrutura pelo comportamento que eles implementam. O daemon do Omnitron é uma escolha operacional separada.

## vs Fastify / Express / Hono {#vs-fastify--express--hono}

Compare o contrato HTTP de que a aplicação precisa com o contrato de métodos de serviço do Netron. Uma API orientada a rotas e uma interface de métodos RPC têm requisitos diferentes de cliente, autenticação e tratamento de erros.

O Omnitron não estabelece uma vantagem de vazão ou tamanho de bundle sobre esses projetos. Use um benchmark reproduzível com as mesmas configurações de roteamento, validação, serialização e conexão antes de fazer uma afirmação de desempenho.

### Escolha o servidor HTTP quando… {#pick-the-http-server-when}

Mantenha a fronteira HTTP atual quando suas rotas e middlewares já implementam o contrato necessário. Considere clientes externos que dependem de caminhos, códigos de status, cabeçalhos e formatos de corpo.

### Escolha Omnitron quando… {#pick-omnitron-when-2}

Avalie uma fronteira de serviço Netron quando os clientes puderem consumir métodos RPC tipados. O Titan pode gerenciar os provedores e o ciclo de vida do serviço. Teste comportamentos HTTP personalizados separadamente onde a aplicação ainda precisar deles.

## vs PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

O Omnitron fornece supervisão de processos e APIs RPC operacionais. Sua configuração, ciclo de vida da aplicação e controles de acesso devem ser avaliados em relação ao gerenciador de implantação existente; responsabilidades semelhantes de gerenciamento de processos não implicam uma origem de design compartilhada.

Verifique política de reinicialização, prazos de encerramento, entrega de variáveis de ambiente, tratamento de logs, limites de recursos, persistência e recuperação de falhas no caminho real de implantação. A presença de uma opção em um tipo não comprova sua aplicação em tempo de execução.

### Escolha PM2 quando… {#pick-pm2-when}

Se uma implantação atualmente usa PM2, faça o inventário de suas definições de processo e comportamento de reinicialização antes de substituí-las. Confirme que uma implantação com Omnitron preserva as garantias operacionais específicas das quais a aplicação depende.

### Escolha systemd quando… {#pick-systemd-when}

Para implantações gerenciadas pelo systemd, considere ordenação de serviços, credenciais, permissões e políticas no nível do host. Supervisão de aplicação e gerenciamento de serviços do sistema operacional são responsabilidades separadas que podem coexistir.

### Escolha Docker Compose / k8s quando… {#pick-docker-compose--k8s-when}

Para implantações baseadas em contêineres, mantenha explícitos os requisitos de rede, volumes e orquestração de contêineres. Verifique como o proprietário de processos do Omnitron e o orquestrador de contêineres interagem durante inicialização, reinicialização e encerramento.

### Escolha Omnitron quando… {#pick-omnitron-when-3}

Avalie o Omnitron quando as aplicações precisarem de seus recursos de registro, controle de processos, inspeção e APIs operacionais. Execute o caminho normal de implantação e recuperação; uma chamada RPC direta bem-sucedida por si só não valida a supervisão.

## vs a "stack TypeScript moderna" típica {#vs-the-typical-modern-typescript-stack}

Mapeie cada responsabilidade da aplicação de forma independente:

| Responsabilidade | Pacote ou integração mantida pela aplicação |
| --- | --- |
| DI e ciclo de vida | Nexus e Titan |
| RPC de serviços | Netron |
| Estado de cliente React | `netron-react` |
| Componentes de UI | Prism |
| Integração com banco de dados | `titan-database`, Kysely e Kysera |
| Verificação JWT/tokens de recurso | `titan-auth`; fluxos de login/sessão/OAuth exigem código da aplicação |
| Infraestrutura | Módulos Titan selecionados e seus adaptadores configurados |
| Operações de processos | Daemon do Omnitron e clientes |

A composição de pacotes não conecta automaticamente autenticação, invalidação de cache, endpoints de saúde ou backends externos de telemetria. Revise cada limite de integração no [mapa de módulos](./titan/modules/module-map.mdx).

## Tradeoffs honestos {#honest-tradeoffs}

Usar esses pacotes introduz contratos que a aplicação precisa assumir: interfaces de serviço, visibilidade de DI, comportamento de transporte e limpeza no ciclo de vida. Podem ser necessários adaptadores para bancos de dados existentes, provedores de notificação ou destinos de telemetria.

Consulte as páginas dos módulos para ver o comportamento implementado e as lacunas conhecidas. Não há garantia ampla de que toda opção declarada esteja ativa, todo backend seja durável ou todo decorador seja conectado automaticamente. Desempenho, consumo de recursos e adequação à implantação exigem evidências da aplicação pretendida.

## Veja também {#see-also}

- [Migração / a partir do NestJS](./titan/migrations/from-nestjs.md)
- [Migração / a partir do Express](./titan/migrations/from-express.md)
- [Migração / a partir do prom-client](./titan/migrations/from-prom-client.md)
- [Princípios](./foundations/principles.md) — por que esta stack tem essa forma
- [Arquitetura](./foundations/architecture.md) — a composição de camadas
