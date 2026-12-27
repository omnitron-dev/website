---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Cada serviço RPC exposto pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a contagem de métodos públicos da [fonte indexada](../reference/api-index.mdx) abaixo. Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um par registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique novamente esta página a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout separado do código-fonte do Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de saúde importado do Titan e, em seguida, compara-os com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Controle de acesso por papel (típico) |
| ------- | ---------------------- | ------- | ------------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); admin Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (leitura) + operator (mutação) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (leitura) + admin (mutação) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (histórico) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (inscrição, cancelamento de inscrição, estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Leituras de viewer e alterações de inventário de operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operadores visualizam grafos e enviam propostas de sala. Administradores gerenciam ativações e entregas. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o recibo do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sonda de par e recibo. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventário de viewer, controle de contêineres de operator, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de log e estatísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventário de viewer, operações de bundle de operator, reparo, simulações e transições de sistema de admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Leituras e revisões de viewer, inicia/para de operator, administrador gerencia registros, recarregamentos locais de gateway e protocolo de destinatário de credencial de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário de viewer, prévia de teste de operator, logs, build e atestação, poda e substituições de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância pelo socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala de operator, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação apenas para máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Estatísticas autenticadas de relay |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação em cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Controle de acesso por papel |
| ------- | ---------------------- | ------- | ---------------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de administrador |

Mais o supervisor principal:

| Arquivo | ID do serviço | Métodos | Controle de acesso por papel |
| ------- | ------------- | ------- | ---------------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papel e importa o serviço de saúde do Titan:

| Arquivo | ID do serviço | Métodos | Controle de acesso por papel |
| ------- | ------------- | ------- | ---------------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de viewer/plano de controle (incluindo `getStorageStatus`); `flush` de operator/plano de controle; `cleanup` e `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos, 5 métodos detalhados exigem acesso de leitura ao plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção, e não será
renomeado: o ID é a própria forma versionada do Netron, declarada por
`@omnitron-dev/titan-health` para toda aplicação que importa o
módulo, portanto não cabe ao Omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra os IDs que possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` ao lado dos próprios serviços do daemon.
Um nome nessa lista não é evidência de um serviço do daemon, e sua ausência
desta página não é evidência de uma lacuna.

Consulte serviços por meio do mecanismo de interface padrão do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a webapp fazem exatamente isso nos bastidores. Interfaces de cliente
tipadas são publicadas no subcaminho `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); outros serviços podem ser consultados
sem tipagem via `queryInterface(serviceId)`.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para tipos completos de
parâmetros e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos em `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta + entrega para limites definidos pelo operador (métrica
excede valor, app travou N vezes etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Define uma nova regra |
| `updateRule({id, updates})` | Atualiza parcialmente uma regra |
| `deleteRule({id})` | Remove uma regra |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alerta disparados |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como reconhecido |
| `getActiveAlerts()` | Alertas atualmente ativos e não resolvidos |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuário, gerenciamento de sessão, emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Inicia uma sessão; retorna JWT + ID da sessão |
| `validateToken({token})` | Verifica um JWT; retorna declarações (claims) |
| `validateSession({sessionId})` | Verifica um ID de sessão |
| `refreshSession({sessionId})` | Renova a expiração da sessão |
| `signOut({sessionId})` | Encerra a sessão |
| `getActiveSessions()` | Lista as próprias sessões ativas do chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID de sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
sua própria identidade (sem restrição para admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de banco de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup único de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Faz backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo estado fora do banco de dados |
| `listBackups({database?})` | Lista backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de um backup |
| `deleteBackup({backupId})` | Remove um arquivo de backup |
| `setSchedule({database, cron})` | Configura backups recorrentes |
| `getSchedule({database})` | Lê o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamento, próximas execuções e cobertura de stack |
| `removeSchedule({database})` | Remove um agendamento |
| `listOperations()` | Recibos de backup e restauração pendentes, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Lê um recibo de operação retido, ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicita o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspeciona evidências de execução retidas após a perda de propriedade do backend; nunca reproduz o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra a decisão de um administrador de permitir um novo backup, preservando o resultado desconhecido e a restrição de restauração; disponível a partir da 0.4.13 |

Acionado pelos comandos `omnitron backup`. As leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda mutação exige `admin`.

Um ID de operação identifica uma tentativa;
reutilizá-lo não executa o backup ou a restauração novamente. Leia o recibo mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada, e não
desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reproduzir uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade aos registros legados de operação por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo da stack |
| `getHistory({app?, limit?})` | Registros legados de operação retidos; rótulos não são evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefato por aplicação está instalado |

Rótulos históricos de estratégia são retidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron entre Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Varre o Docker local |
| `discoverNodes({hosts})` | Varre via SSH os hosts informados |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. A aplicação web se inscreve aqui para
atualizações em tempo real da interface.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerra a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Todos os três métodos admitem visualizadores. A publicação é interna ao daemon.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operações de frota entre nós: registrar nós, drenar e definir papéis.

| Método | Efeito |
| ------ | ------ |
| `listNodes()` | Todos os nós registrados |
| `getNode({nodeId})` | Inspeciona um nó |
| `getSummary()` | Saúde agregada / contagens |
| `registerNode(registration)` | Adiciona um nó à frota |
| `removeNode({nodeId})` | Remove |
| `setRole({nodeId, role})` | Promove / rebaixa um nó |
| `drainNode({nodeId})` | Drena cargas de trabalho de um nó |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
mutações (`registerNode`, `removeNode`, `setRole`, `drainNode`)
exigem `operator`. O agendador registra a disponibilidade local em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas de saúde ativas — executa verificações HTTP / TCP / BD sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda uma aplicação |
| `checkApps()` | Sonda todas as aplicações |
| `checkInfrastructure()` | Sonda Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de saúde da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingresso de propriedade do host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, env, redes) |
| `listContainers()` | Todos os contêineres gerenciados |
| `getConnectionInfo({service})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, tail?})` | Exibe as linhas finais dos logs de um contêiner |
| `startContainer({container})` | Inicia um contêiner gerenciado |
| `stopContainer({container})` | Para um contêiner gerenciado |
| `removeContainer({container})` | Remove um contêiner gerenciado |
| `reviewStack` | Inspeciona a infraestrutura de uma stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconcilia ou inspeciona a infraestrutura no host executor |
| `observeHostStartup` | Consulta unidades de host selecionadas sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verifica e seleciona o módulo Lua revisado em um gateway retido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configura a propriedade de ingresso ou lê o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeciona a alteração proposta e valida as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publica ou remove o ingresso de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura um proprietário ou reverte uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recupera uma publicação de ingresso interrompida |

Visualizadores podem ler inventário e logs. Iniciar, parar e remover contêineres
exige um operador ou administrador. Detalhes de conexão, provisionamento, inspeção de
host e seleção de gateway admitem operadores, administradores e máquinas
autenticadas. Configuração de ingresso, reversão de tomada de controle e recuperação exigem `admin`
ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista pods |
| `getPod({name, namespace?})` | Um pod |
| `deletePod({name, namespace?})` | Exclui pod |
| `getPodLogs({name, namespace?, tail?})` | Exibe os logs finais |
| `listDeployments({namespace?})` | Lista deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escala |
| `restartDeployment({name, namespace?})` | Reinicialização gradual |
| `listServices({namespace?})` | Lista serviços |
| `execInPod({pod, command, namespace?})` | Executa comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta + streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra logs |
| `getLogStats()` | Tamanho dos logs por aplicação + estatísticas de rotação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais nova (padrão 100) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` é uma
consulta periódica — ele retorna uma página encerrando no momento atual, sem manter uma
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de saúde ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para a ordem das operações.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malha e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de pacote | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulado de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação de estágio passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação de sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout de backend gerenciado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo da barra de disponibilidade (uptime-bar) que a aplicação web usa para desenhar
barras de disponibilidade em verde/amarelo/vermelho.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação com Xec e shell, compartilhada por Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato de execução durável. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações devem registrar uma intenção de auditoria antes de surtir efeito.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Define um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substitui condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id})` | Lê um pipeline, sua revisão e capacidade de atualização condicional |
| `listPipelines()` | Lista todas as definições registradas |
| `listWorkspace({project, stack?, limit?})` | Retorna as definições e resumos históricos de execução para o workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Remove um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindica a solicitação revisada uma vez ou recupera seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continua o ponto de verificação revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspeciona recibos de lançamento remoto sem despacho, retendo a convergência do alvo ou o desfecho desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e inicia por meio do mesmo contrato estável de ID de execução |
| `cancelRun({runId})` | Solicita cancelamento e aguarda a execução pertencente |
| `getRunStatus({runId})` | Uma execução com saída por etapa limitada e diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resumos históricos limitados; exclui saída das etapas e parâmetros |

Consulte [Automação com Xec](./automation.md) para limites de execução, análise de revisão, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade de artefato do produtor e entrada compilada relativa ao pacote. O proprietário residente verificado fornece o executável. Registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é restrito a `admin`: ele captura declarações de bootstrap em processos filhos limitados e persiste o último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As operações de `viewer` `getTopology` e `getTopologyWorkspace` relatam a origem da declaração, o horário da captura e avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declaração](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita para `viewer`. Ela compara hashes de arquivos retidos e contagens de bytes com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Sua contraparte de nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades de serviço de cluster autenticadas. Ambas são somente leitura, limitadas e ausentes da sondagem de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação para `viewer`. Ela retorna verificações de pré-requisitos com carimbo de data/hora, alterações planejadas e cobertura explicitamente não verificada sem provisionar nem importar bootstraps de aplicação. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que Start; o relatório mantém os nomes públicos de projeto e stack. Leitores concorrentes compartilham uma inspeção em andamento. Consulte [prontidão antes da inicialização](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, propriedade de infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| --------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações e topologia do projeto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriedade de infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração de host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas de stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e transferência no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posicionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` é restrito a `admin`. Sem `review`, ele gera uma prévia de recarregamento de gateway da árvore de trabalho local para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres em comparação ao checkout montado e ao contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar o digest SHA-256 de 64 caracteres retornado em `review` aplica essa transição exata e audita `project.infrastructure.reload-gateway` sem registrar caminhos locais, conteúdos de arquivo ou observações de worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos restritos a `admin`) coordenam a recuperação revisada após uma recusa de upload direto para o gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em atendimento e a evidência de recusa sob um lease de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` executa uma única nova tentativa somente estática sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera a localização registrada preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitados e o namespace do workspace. O nome base do diretório não constitui uma solicitação de renomeação. Pare os stacks em execução ou em inicialização antes de apontar o projeto para um diretório de release diferente. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Use um diretório de release imutável para atualizações; caso contrário, um link simbólico `current` mutável pode fazer com que as definições de processo e as identidades dos pacotes instalados entrem em desacordo.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. Mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Quando omitido ou `false`, os contêineres do stack são removidos após a parada das aplicações; `true` os mantém juntamente com sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` preserva o modo selecionado entre recarregamentos de página e de backend. A retenção preserva a seleção de release, mas desativa a inicialização automática das aplicações, assim como uma parada completa. Ela não adiciona um caminho de execução exclusivo para administradores nem concede permissão de mutação a um `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografa e lê um segredo |
| `set({key, value})` | Criptografa e armazena |
| `delete({key})` | Remove |
| `list()` | Lista chaves (valores ocultos) |

Sempre restrito ao papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço a serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Coleta dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileira um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Lê evidências do worker para o ticket original. Ambos os métodos de simulação exigem `service_role`. |
| `ackDrained({ids})` | Confirma o que o chamador assumiu de forma durável |
| `getSyncStatus()` | Estado atual de sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lê uma página limitada de métricas históricas retidas; identidade de administrador ou serviço |
| `acknowledgeReconciliation({proofs})` | Liquida evidências retidas em relação a provas de banco de dados vinculadas ao payload (somente identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote drenado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão em malha (mesh) autenticada do master para coletar lotes de `drainBuffer` de cada slave. O master ingere um lote antes de chamar `ackDrained`; entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione entradas pendentes, a última confirmação, a acessibilidade do nó e os logs da malha ao diagnosticar a replicação. Uma leitura indisponível significa estado desconhecido, não uma fila vazia.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário de host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU do host, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução. Uma leitura atualizada aguarda uma coleta compartilhada quando o snapshot em cache expirou. |

A aplicação web usa isso para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` retorna estatísticas de retransmissão para leitores autorizados e pares de máquina no master. Workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e métricas. Um controlador confirma os dados efetivados (committed). Consulte [evidências de replicação](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos relatam sua participação. Um controlador inscrito relata adicionalmente seu lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade do lease, líder observado e contagem de pares |
| `stepDown()` | Rebaixa localmente e libera a época deste controlador |
| `isLeader()` | Se este nó detém um lease recente confirmado |

Todas as leituras exigem `viewer`/`operator`/`admin` ou uma identidade de serviço do plano de controle. O rebaixamento (`stepDown`) exige um administrador. Os antigos métodos anônimos de voto e heartbeat foram removidos. Uma observação de lease não atua como cerca (fence) para efeitos remotos; consulte [coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de rastreamento distribuído.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Envia um único span |
| `ingestBatch({spans})` | Envia vários |
| `getTrace({traceId})` | Um trace |
| `queryTraces(filter)` | Filtra por serviço / duração / status / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas de serviço |

## Resumo de papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalonamento |
| `admin`     | somente `admin`                    | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Métodos no mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo; `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado (`@Public({ auth: true })`), operando sobre a própria identidade do chamador — não restrito a `admin`.
- `OmnitronProject.listProjects` exige `viewer`; `OmnitronProject.startStack` exige `operator`; `OmnitronProject.deleteStack` exige `admin`.

## Consultando um serviço a partir do seu código {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

O mesmo código funciona com um daemon remoto trocando a URL
(`tcp://server:9700`).

## Antipadrões {#anti-patterns}

- **Chamar métodos de mutação no plano TCP público sem RBAC.**
  Métodos no nível de operador alteram o estado da aplicação — exponha-os apenas
  atrás da autenticação adequada.
- **Chamadas de longa duração em RPC.** Alguns métodos (deploy,
  restauração de backup) podem levar minutos — prefira padrões fire-and-forget
  (iniciar a execução; consultar o status periodicamente) em vez de manter uma RPC aberta por muito tempo.
- **Enviar telemetria não autenticada para o daemon.** Workers gerenciados retêm entradas de replicação em sua caixa de saída (outbox). Monitore a entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura interna de comunicação
  entre daemons. O formato pode mudar entre versões sem
  aviso prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Os operadores podem usar `previewTests` para inspecionar uma seleção de testes na
revisão de projeto solicitada antes de iniciar um build. A execução do build e o estado dos artefatos são separados do histórico
de deploys. Veja [Releases e verificação](./releases.md) para conhecer o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova de que nenhuma
operação ocorreu. A trilha de auditoria registra quem solicitou alterações no plano de controle
e seus resultados.

## Administração do Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Veja [Acesso ao Console](./access.md) para transações, auditoria e revogação.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Veja [Workspace SSH](./terminal.md) para propriedade, verificação de host e E/S binária limitada. Ambos os serviços são registrados em um master; eles não são APIs de gerenciamento de usuários da aplicação.


## Serviços de workspace de arquivos {#file-workspace-services}

| Arquivo | ID do serviço | Métodos | Restrição de função |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade de serviço autenticada na malha |

`OmnitronFiles` é a API de administrador exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo de arquivo tipado v1 apenas para pares de serviço autenticados do plano de controle. Ele implementa acesso ao sistema operacional, staging privado e recibos de escrita duráveis. Ele não é um proxy RPC de navegador ou aplicação. Veja [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência no destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina autenticada.
`stopStack` e `resumeInstalledStack` as coordenam em nome de um operador.
Os nós verificam a propriedade e a admissão antes de aplicar um efeito. Seus recibos
duráveis ficam disponíveis para o controlador após uma interrupção de transporte.

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos mapeia diretamente para um método aqui
- [Console](./console.md) — o aplicativo web usa os mesmos serviços
