---
sidebar_position: 2
id: "pt-br/omnitron/architecture"
slug: "/pt-br/docs/omnitron/architecture"
title: "Arquitetura"
description: "Guia ilustrado de um nó Omnitron, seu owner e guardian, gerenciamento de frota privada, fluxos de dados e limites de atualização."
locale: "pt-br"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# Dentro de um nó. Em toda a sua frota. {#inside-a-node-across-your-fleet}

Um **nó** é uma máquina executando uma instância do Omnitron. Uma **stack** é um
conjunto selecionado de aplicações e infraestrutura para um projeto. Sua estação de trabalho pode
gerenciar suas próprias stacks e nós remotos; um servidor de gerenciamento dedicado pode fazer
o mesmo sem depender de um laptop aberto.

O plano de controle pertence à sua instalação. Nenhuma nuvem operada pelo Omnitron é
necessária entre você e essas máquinas. Veja [privacidade e propriedade](../foundations/privacy.md)
para saber para onde vão os dados operacionais, e o [mapa completo da stack](../foundations/architecture.md)
para entender como Titan, Netron, Prism e Lumen se encaixam ao redor do supervisor.

## Um nó, três funções distintas {#component-map}

No **modo residente**, o backend aceita solicitações de gerenciamento, o owner
supervisiona as aplicações e o guardian supervisiona o backend. Separar
essas funções permite que uma atualização compatível do backend preserve os processos
de aplicação em execução.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

O cilindro de estado agrupa vários armazenamentos; ele não é uma transação compartilhada única.
Cada componente mantém seus próprios registros duráveis. Docker, PostgreSQL e os dados
das aplicações têm seus próprios ciclos de vida.

| Componente | Função em linguagem simples | Não significa |
| --- | --- | --- |
| **Backend** | Recebe comandos, verifica autoridade, gerencia projetos, releases e diagnósticos | O processo que deve ser pai de todas as aplicações |
| **Owner** | Mantém os processos de aplicação, workers, pools e observadores de desenvolvimento | Uma conta de administrador ou o proprietário de um projeto |
| **Guardian** | Mantém a geração selecionada do backend supervisionada e coordena sua substituição | Uma segunda máquina ou um cluster de alta disponibilidade |
| **Gerenciador de serviços do SO** | Supervisiona o owner e o guardian de forma independente no host | Proteção contra a perda do host ou de seu disco |
| **Console** | Exibe as observações do backend e envia solicitações autorizadas | Uma fonte independente do estado da aplicação |

O **modo acoplado** padrão mantém a execução no processo do backend. Ele não
possui a substituição do backend com preservação das aplicações presente no modo residente. Habilitar
o modo residente inicialmente requer a reinicialização das aplicações. A supervisão
residente gerenciada atualmente tem como alvo macOS e Linux. Leia o
[contrato de transferência](./backend-handoff.md) antes de escolher um caminho de atualização.

## Explore os limites de falha {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="pt-br" />

Estes são cenários explicativos, não uma conexão ativa com suas máquinas.
Uma conexão de controle perdida significa **desconhecido**, não parado. Substituir o owner
é uma operação separada de substituir apenas o backend e exige uma
janela de manutenção das aplicações.

## Leia o cartão de execução no Console {#console-execution-card}

Para um cartão como `Owner PID 12871 · epoch 134 · active`:

| Campo | Significado | Como usar |
| --- | --- | --- |
| **Owner PID** | O ID do processo do owner naquela máquina | Diagnosticar esse processo; um PID sozinho não é uma identidade durável |
| **Epoch** | Uma geração da concessão de autoridade local entre owner e controlador | Distinguir uma autoridade antiga da concessão atualmente aceita; não é uma versão de pacote nem um contador de reinicializações da aplicação |
| **Active** | A fase dessa concessão de controle de execução | Não prova que todas as aplicações estão saudáveis |
| **Supervisão independente do SO** | O owner e o guardian possuem supervisão separada de serviço no host | Uma reinicialização do backend não precisa derrubar a árvore de processos da aplicação |
| **Guardian PID** | O processo local que supervisiona as gerações do backend | Diagnosticar a supervisão do backend separadamente da supervisão das aplicações |
| **Última observação do owner** | Quando o backend obteve uma observação do owner pela última vez | Avaliar a atualidade; uma observação desatualizada não é evidência de que os processos pararam |

Os nomes de aplicações e stacks são escolhidos por seus projetos. Eles não são papéis
extras neste diagrama. A saúde da aplicação, a confirmação de release e a conectividade
do controlador são observações separadas.

## De uma estação de trabalho a uma frota privada {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Estas são opções de posicionamento, não uma instrução para criar dois controladores
concorrentes. Escolha uma topologia de controlador e uma política de autoridade. Um controlador
em uma DMZ precisa de rotas explícitas de firewall até os nós inscritos; colocar um host
em uma DMZ não cria, por si só, um limite de segurança.

O **Fleet** fornece inventário e operações remotas. A **coordenação de cluster**
fornece opcionalmente um lease de autoridade respaldado por PostgreSQL. Nenhum dos dois move
automaticamente um banco de dados, migra processos em execução para outro host ou torna todas as
operações seguras sob partição de rede. Cada operação precisa de verificações de autoridade no lado
do destinatário e de um resultado observado. O [guia de cluster](./cluster.md)
descreve os contratos implementados.

Fechar um navegador ou perder a conexão com uma estação de trabalho não interrompe por si só
as aplicações residentes em um nó remoto. O gerenciamento e as observações ao vivo exigem
que a conexão retorne. As aplicações também permanecem sujeitas às suas próprias dependências de dados
e de rede.

## Acompanhe uma solicitação de inicialização {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

O orquestrador resolve o grafo de aplicações selecionado e inicia seus
processos. O modo de desenvolvimento pode compilar códigos-fonte e observar alterações; uma release
selecionada executa seu artefato retido. Um fork bem-sucedido, uma verificação de saúde aprovada
e uma release confirmada são afirmações diferentes. Use as observações resultantes
em vez de tratar um comando enviado como sucesso.

## Conexões com o nó {#the-three-planes}

O Netron fornece os contratos RPC. Os transportes e a identidade do chamador determinam
como um cliente os alcança; um serviço RPC de aplicação e a API de gerenciamento
têm limites de autoridade separados.

### Socket de gerenciamento local {#1-management-plane--unixomnitrondaemonsock}

O caminho de gerenciamento local normalmente é `~/.omnitron/daemon.sock`. Suas permissões
no sistema de arquivos restringem o acesso à conta da instância. O acesso ao socket local é
privilegiado; não o compartilhe com um processo não confiável apenas porque esse
processo é local.

### RPC remoto {#2-public-tcp-plane--tcp00009700}

O listener TCP configurado atende clientes remotos autenticados. A configuração
padrão de host é `127.0.0.1`; uma implantação remota utilizável precisa de um listener
e de uma política de rede intencionais. Autenticação RPC não é criptografia de transporte:
configure a rede segura ou o transporte adequado para a implantação.

### RPC de navegador {#3-http--ws-plane--http00009800}

Na configuração padrão do Console hospedado, o nginx serve o pacote web e faz proxy
das solicitações HTTP e WebSocket do Netron para o backend. Com `httpPort: 9800`, o
Console público fica em `9800` e as portas de ponte do backend são `9801` e `9802`.
Use o [guia de configuração](./configuration.md) para o host e as portas selecionadas;
esses números não prescrevem exposição pública na Internet.

### Autenticação e papéis {#auth-model--three-roles}

Os papéis `viewer`, `operator` e `admin` do daemon controlam os métodos de gerenciamento.
Os endpoints de autenticação têm sua própria política. As mesmas verificações de backend se aplicam
quer a solicitação tenha origem na CLI, no Console ou em um adaptador de agente. Veja
[autenticação e RBAC](./auth-rbac.md).

## Iniciar, substituir e recuperar {#daemon-lifecycle}

Uma inicialização residente estabelece o owner, o guardian e o backend selecionado,
reconcilia a intenção durável do projeto e observa as aplicações. Uma transferência
compatível do backend verifica o candidato, registra um checkpoint, transfere o controle
e verifica a recuperação enquanto o owner permanece ativo.

Uma **atualização do owner** para e recria o host de execução das aplicações. Seu
plano deve nomear as stacks a reiniciar, aquelas a manter paradas, a infraestrutura
a reter e os artefatos anteriores necessários para recuperação. Um rollback do backend
não pode desfazer uma migração de banco de dados da aplicação. Uma falha completa do host exige
restaurar o host e seus dados duráveis, não apenas reconectar o Console.

### Identidade de processo {#pid-manager}

Arquivos PID e registros privados de runtime identificam processos locais. As operações
também se vinculam à identidade do owner, à geração de autoridade e às evidências de runtime. Um
PID reutilizado não deve ser tratado como prova de que o processo anterior sobreviveu.

### Estado durável {#state-store--statejson}

O estado de controle é respaldado por SQLite. O arquivo `data/daemon-state.db` do backend armazena
registros e intenções; a execução residente tem seu próprio `execution/state.db`.
O seletor de runtime tem um `runtime/state.db` separado. A entrega de logs usa
journals separados. A antiga configuração `state.json` é um caminho de importação para estado
legado, não o modelo de armazenamento autoritativo atual.

A intenção persistida indica o que deve ser executado. As observações de processo indicam o que foi
realmente visto. Uma observação salva não pode provar que um processo está ativo agora.
Não exclua o estado armazenado para lidar com um desfecho incerto.

### Trabalho agendado {#daemon-scheduler}

Diagnósticos agendados, backups e reconciliação têm seus próprios custos de execução
e recursos. A admissão de atualização verifica operações pendentes antes de
aposentar seu controlador. Trabalhos de longa duração precisam de execução limitada e de um
resultado registrado; um temporizador periódico por si só não é agendamento durável.

## A infraestrutura mantém um ciclo de vida separado {#infrastructure-subsystem}

O backend resolve os recursos declarados e chama seu provedor de
infraestrutura. O Docker gerencia contêineres e volumes; um banco de dados gerencia seus próprios
registros duráveis. O owner da aplicação gerencia a execução da aplicação.

Uma reinicialização revisada da aplicação pode reter os contêineres e dados existentes.
Uma alteração na declaração de infraestrutura pode exigir uma atualização separada de contêiner.
Verifique a identidade nativa dos recursos, a retenção de volumes e a recuperação de backup no
plano, em vez de presumir que todas as reinicializações têm o mesmo efeito. Veja
[infraestrutura](./infrastructure.md) e [prontidão de release](./release-readiness.md).

## Serviços de operação e Console {#built-in-rpc-services}

Os serviços de projeto, release, backup, arquivo, terminal e monitoramento expõem operações
com escopo definido no backend. A [referência de serviços](./services-reference.md) lista
seus contratos de métodos; a disponibilidade depende do papel e da configuração do daemon.

### Hospedagem do Console {#webapp-host}

O Console é um cliente Prism/React. Seu frontend pode ser substituído de forma independente
de uma release de aplicação, mas o contrato entre frontend e backend deve permanecer
compatível. Suas tabelas e cartões de saúde mostram as observações do backend, incluindo
se essas observações estão atualizadas.

## Acompanhe os dados operacionais {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Os consumidores de entrega confirmam seu próprio progresso. Os registros devem permanecer até que os
consumidores obrigatórios confirmem a entrega. Um coletor desconectado pode, portanto,
deixar uma fila acumulada e consumir espaço em disco. Esses são dados operacionais sob sua
política de armazenamento, não um feed obrigatório de telemetria de fornecedor.

### Métricas {#data-flow--metrics-aggregation}

As observações de processo entram no histórico local e em uma outbox de replicação. O
controlador coleta os registros pendentes e persiste o histórico resultante. Um gráfico
deve distinguir amostras ausentes de um zero saudável. O
[guia de observabilidade](./observability.md) aborda coleta, retenção e diagnósticos de armazenamento.

### Autoridade de cluster {#data-flow--leader-election-cluster-mode}

Quando habilitado, o PostgreSQL serializa a aquisição e a renovação do lease do
controlador. Seu epoch pertence à autoridade do cluster e é distinto do epoch local
do owner mostrado no Console. Destinatários compatíveis validam a autoridade antes de
executar efeitos protegidos. Isso não é um quórum de consenso independente nem uma
garantia geral de failover automático. Veja
[autoridade e isolamento de efeitos](./cluster.md#authority-and-effect-fencing).

### Armazenamento de controle e armazenamento de aplicação {#database-and-diagnostics-boundaries}

Um banco de dados do plano de controle armazena operações e observações. Um banco de dados de aplicação
armazena os registros daquela aplicação. Selecione o projeto e a stack ao
diagnosticar um banco de dados; um banco de dados do controlador verde não garante que um
banco de dados do projeto esteja acessível, saudável ou com backup em dia.

## Juntando as peças {#putting-it-together}

Comece pela [configuração](./configuration.md) e pelo
[modelo de projeto/stack](./projects.md) e, em seguida, escolha um
[fluxo de trabalho de releases](./releases.md). Use [substituição de backend](./backend-handoff.md)
para atualizações do controlador e seu procedimento separado de transição do owner quando o
host de execução precisar mudar. O [design resiliente do plano de controle](./resilient-control-plane.md)
marca propostas e lacunas de capacidade explicitamente; ele não é uma lista de garantias
já fornecidas por todas as instalações.
