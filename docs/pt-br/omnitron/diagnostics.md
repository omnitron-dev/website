---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnósticos operacionais"
description: "Interprete um achado de diagnóstico, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Diagnósticos operacionais {#operational-diagnostics}

Um diagnóstico deve informar o que falhou, o que foi observado e o que pode
restaurar o serviço. O Omnitron usa o mesmo contrato de achados em comandos, na
saúde do runtime e nos adaptadores de notificação. A captura não significa
recuperação, e a aceitação pelo broker não garante que uma pessoa recebeu a
mensagem.

O `doctor` verifica o esquema interno completo do banco de dados, incluindo a
tabela `metrics_samples` do Titan. A verificação de tipos dos testes padrão
confirma que a lista de tabelas obrigatórias cobre tanto as tabelas herdadas de
módulos quanto as tabelas do próprio Omnitron. A ausência da tabela de métricas
é um achado de banco de dados, não um gráfico vazio saudável.

## Investigar uma falha {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

O comando `doctor --volumes-only` inspeciona os volumes montados do host sob
demanda (agrupando por impressão digital do socket, dispositivo e ID do sistema
de arquivos, e sinalizando `capacityVaries`, `infra.minio-capacity`,
`infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`),
`--compare-volumes <file>` compara um snapshot de volume salvo
(`infra.volume-comparison`) e `--storage-job <file>` (mutuamente exclusivo com
`--compare-volumes`) valida um JSON local de `StorageJobPolicy` em relação a uma
leitura de `OmnitronInfra.observeStorage()` sem reservar espaço nem verificar
gravações (`data.jobCoverage`, `writeVerified: false`, gerando o achado
`infra.storage-job` quando a cobertura está incompleta; `data.complete` continua
refletindo apenas as verificações integradas).

Os diagnósticos de nó do Console exibem os mesmos indicadores de saúde da CLI. O
indicador `runtime-diagnostics` mantém falhas de runtime não resolvidas. Expanda
**Evidências e recuperação** para ver causas, contagens de ocorrências e
próximos passos; o link para os logs preserva o nó selecionado. Ao trocar de nó,
as leituras do nó anterior são limpas imediatamente. A caixa de diálogo exibe um
estado de carregamento até que o nó selecionado responda, e uma requisição mais
antiga não pode substituir uma verificação mais recente.

| Fronteira de falha | Evidências e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização produzem diagnósticos estruturados e com dados sensíveis ocultados |
| Tarefas agendadas | Limpeza de sessões, métricas, avaliação de alertas, heartbeat da frota, rotação de logs e replicação mantêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Falhas em migrações, ausência de registro no agendador, telemetria, traces e eleição de líder permanecem visíveis no estado de saúde |
| Banco de dados | Rejeição de consultas, causas aninhadas, códigos do driver, falhas de transação/rollback e integridade de migrações permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas em observadores comuns e curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a saúde sem reenviar mensagens já entregues |
| Entrega de alertas | A outbox de alertas existente mantém transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue mensagens enfileiradas, duplicadas, consumidor indisponível e falha na publicação |

A saúde do runtime é uma projeção limitada deste processo de daemon, e não um
segundo armazenamento persistente de eventos. Ela mantém no máximo 100 códigos
de diagnóstico ativos e contabiliza repetições. O log do daemon é o registro
persistente. Registros descartados são reportados como perda de cobertura da
projeção; reiniciar o processo limpa apenas o estado local, não o log. Falhas
não tratadas não são declaradas recuperadas automaticamente. Tarefas periódicas
limpam o próprio achado somente após a próxima execução bem-sucedida.

A fronteira de emergência de stderr usa gravações síncronas nativas. Um disco
cheio, pipe fechado ou descritor sem permissão de escrita não pode emitir um erro
de stream não tratado e encerrar o proprietário enquanto ele relata outra falha.
Falhas de gravação mantêm sua contagem, último erro e timestamp na saúde de
`runtime-diagnostics`, mesmo após a resolução do achado original. Esses registros
permanecem em memória limitada; se o armazenamento estiver indisponível, eles não
são gravados de forma durável. A próxima tentativa de saída bem-sucedida limpa o
erro de saída atual, mas a contagem de falhas é mantida. A saúde dos sinks de
log do Titan e o journal durável de logs relatam suas próprias falhas
assíncronas e confirmações de commit; aceitar uma chamada de log não comprova
persistência.

O monitor de processos observa exceções sem substituir a política de
encerramento do Titan. Uma exceção fatal não se torna segura apenas por ser
registrada em log. Um status saudável também não comprova que a aplicação está
correta: registre verificações de saúde de domínio e monitore sua cobertura.
Daemons mais antigos sem o indicador de runtime aparecem como cobertura não
examinada no `doctor`.

## Host em execução com falha de disco {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a requisições após perder um dos lados de um espelho de dois discos. O disco restante atende leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação de saúde bem-sucedida da aplicação não consegue informar quantas cópias dos dados ainda restam.

Cada daemon Linux lê o próprio inventário de armazenamento do kernel no intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação do operador |
| --- | --- |
| `md0` relata `degraded=1` e um de dois membros sincronizado | O espelho perdeu redundância. |
| `nvme1` relata `state=dead` | O Linux não consegue mais usar essa controladora. |
| `nvme1n1` relata `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que reportou o problema. Com permissão de leitura do sistema, **Inspecionar armazenamento** leva você diretamente à aba **Armazenamento** daquele host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha de kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para distinguir uma unidade defeituosa de problemas no slot, na controladora ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não pode confirmar a recuperação. Assim que o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega as transições críticas por meio do sink de alertas configurado. O controlador exibe o incidente quando o nó sincroniza. Atualize primeiro o controlador e depois os nós monitorados. Daemons mais antigos podem informar espaço livre sem reportar a saúde do hardware.

## Processo, saúde e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console mostram o ciclo de vida do processo
separadamente da saúde da aplicação. **Em execução** indica que os processos
esperados foram observados online; isso não comprova que suas verificações de
domínio passaram. **Saudável**, **Alerta de saúde**, **Não saudável** e **Saúde
desconhecida** descrevem essas verificações. Uma aplicação parada de forma
intencional apresenta o estado **Não está em execução**, em vez de simular um
erro de checagem.

A exibição detalhada mantém a aplicação, o nó físico e as verificações com erro
ou alerta. Uma réplica saudável não pode ocultar uma réplica não observada em
outro nó. Medições ausentes e leituras malsucedidas do proprietário ou do nó
permanecem como desconhecidas. Leitores locais concorrentes da stack compartilham
uma única observação do proprietário, e um processo substituído durante essa
leitura não pode herdar a saúde do processo anterior. A CLI e o Console usam a
mesma leitura por meio de `stackHealthReading` e `healthLabel` de
`@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Pré-requisitos de inicialização** (`stack diagnose`) é uma verificação prévia
separada e somente leitura: ela explica o que a inicialização exigiria ou
alteraria. Ela não inicia aplicações e não pode estabelecer a saúde de uma
inicialização futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico de stack do Console
inspecionam a autoridade de provisionamento antes de verificar serviços
inferidos. Para propriedade de infraestrutura `controller` e `external`,
**Propriedade da infraestrutura** explica quem é responsável pelo
provisionamento e pelas migrações, e **Conexões da aplicação** permanece como
**desconhecido** até que a conectividade do endpoint, as credenciais e o esquema
tenham sido realmente verificados. O nó não cria bancos de dados ou contêineres
substitutos para deixar essa leitura verde. Declarações de infraestrutura
conflitantes ou a ausência de vinculação à origem do controlador bloqueiam o
diagnóstico com um motivo de configuração. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnósticos**. Ambos usam a
mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível por
SSH e uma sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e de release informam **Inventário observado** ou
**Inventário indisponível**. A segunda opção significa que o controlador não
conseguiu ler a propriedade das aplicações; isso não prova que o host ou o
transporte estejam offline. A topologia mantém esse nó como **desconhecido**, e
`stack status` reporta seu inventário como **não observado**. Use os diagnósticos
do nó para distinguir uma falha de conexão de um proprietário de processo
indisponível; a replicação pode continuar ativa enquanto o inventário de
aplicações estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat desatualizado | A acessibilidade atual é desconhecida; um ping antigo bem-sucedido não comprova saúde atual |
| Recuperando atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo informa confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou nos últimos 60 segundos |
| Falha na replicação | Inspecione o erro informado de leitura, ingestão ou confirmação; as entradas na fila permanecem pendentes |
| Replicação desconhecida | Não há conexão autenticada recente nem leitura atualizada de replicação disponível |

O master normalmente executa pull a cada 15 segundos. **Sincronizado** significa
que a fila está vazia. **Acompanhando** exige tanto uma confirmação recente
quanto que a entrada pendente mais antiga tenha menos de 60 segundos. Uma
confirmação recente por si só não comprova isso: um grande backlog antigo ainda
pode estar recuperando o atraso. Nós mais antigos sem evidência de idade da fila
exibem **entrega ativa, idade da fila indisponível**, em vez de um estado verde
de sincronização. O detalhe do diagnóstico inclui `oldestPendingAgeMs`,
`lastSyncAgeMs` local do nó (para evitar dessincronização de relógio) e
`deliveryRatePerSecond` em uma janela móvel de 60 segundos, incluindo o tempo
ocioso. Apenas linhas recém-confirmadas contribuem; confirmações duplicadas não
atualizam o progresso. Falhas de leitura do banco de dados são propagadas como
indisponíveis, nunca como uma fila vazia. O campo legado `connected` do slave
representa seu canal de push opcional e não é evidência sobre a replicação
conduzida pelo master. Uma solicitação de status com falha é exibida como
**indisponível**, com o respectivo motivo.

O relay de telemetria opcional possui sua própria observação explícita,
interpretada de forma idêntica pela CLI e pelo Console por meio de
`relayReading(data)` de `@omnitron-dev/omnitron/relay-reading`. Um controlador
que utiliza um agregador de banco de dados local informa **banco de dados local**
sem exigir um transporte remoto. Um relay parado, destino ausente, falha de
transporte ou entradas descartadas permanecem visíveis. Os workers informam
**não aplicável** porque seus logs e métricas usam a outbox durável de
replicação; inspecione as evidências de confirmação acima. Essa é uma resposta
explícita do nó, nunca uma inferência a partir de um erro de serviço ausente.
Nós mais antigos sem esse contrato, falhas de autenticação e falhas de leitura
permanecem como **indisponível** com um motivo, sem contadores fictícios de perda
zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Eventos de desconexão do Netron e falhas de heartbeat acionam reconexão com
backoff de 5 segundos a 2 minutos. A limpeza do peer e do túnel SSH é executada
de forma independente e tem um prazo combinado de cinco segundos, para que um
encerramento travado não impeça novas tentativas. Uma conexão substituta faz a
autenticação novamente. `authenticated` só passa a ser verdadeiro depois que
esse peer aceita a credencial de serviço e é redefinido na desconexão. Respostas
do peer antigo não podem sobrescrever seu estado nem confirmar novo trabalho.
Operações RPC não são reexecutadas implicitamente; apenas operações idempotentes
explicitamente passíveis de nova tentativa optam por retentativa.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses timestamps descrevem
observações, não garantias entre consultas. O Console atualiza uma caixa de
diálogo de diagnóstico aberta a cada cinco segundos e pausa as solicitações
enquanto ela estiver oculta ou ocupada.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas por meio de `script` declaram `readiness` em sua entrada de
ecosystem. Sem isso, elas permanecem como `degraded` com
`readiness_not_configured`: `online` por si só não comprova prontidão. Aplicações
com bootstrap nativo usam `hooks.onHealthCheck`; sondas HTTP opcionais podem
complementar esse veredito.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Uma sonda HTTP exige o status esperado (200 por padrão), recusa redirecionamentos
e, opcionalmente, compara campos JSON exatos de nível superior. Isso verifica um
contrato declarado, não todas as operações de negócio. Use `/` sem `expect` para
um frontend; use campos de domínio para um serviço. As respostas são limitadas a
64 KiB; os diagnósticos nunca incluem corpos de resposta nem query strings de
URL. Credenciais em URLs são recusadas.

Para um worker clássico em segundo plano, declare uma sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Reporte **após trabalho real concluído**, e não em um temporizador independente
desse trabalho:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Falhas devem publicar `unhealthy` com verificações com falha nomeadas e uma
dica de recuperação. Um relatório inicial `degraded` pode explicar que o
primeiro ciclo ainda está pendente. Aguarde cada gravação; o auxiliar substitui
atomicamente um arquivo com permissão 0600. Ele não executa nenhuma ação fora do
supervisor quando nenhum caminho de relatório está configurado. Não existe
heartbeat saudável automático. Defina o limite de atualidade para cobrir o
trabalho real mais o intervalo ocioso normal; um relatório ausente,
desatualizado, malformado ou com horário futuro faz a prontidão falhar.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da
aplicação) e um novo `OMNITRON_RUN_ID` para cada inicialização clássica.
Wrappers devem herdar essas variáveis. Um relatório de uma inicialização
anterior é rejeitado. Outras linguagens podem publicar atomicamente o mesmo
contrato JSON em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o horário Unix em milissegundos na conclusão; use o horário real,
não o deste exemplo. Os relatórios aceitam de 1 a 32 verificações nomeadas e no
máximo 64 KiB. Links simbólicos e arquivos especiais são recusados. Uma falha
geral não pode ser ocultada por verificações aprovadas. Workers com bootstrap
usam o hook de saúde do Titan em vez de arquivos de heartbeat.

As medições são acionadas sob demanda pelos leitores de saúde. Leituras
concorrentes compartilham a mesma sonda; os resultados ficam em cache por
`intervalMs` (padrão de 5 segundos). Uma alteração de configuração ou uma nova
inicialização invalida esse cache. Transições de estado geram eventos de log do
daemon `application.readiness.changed`. O comando `health` da CLI, as sondas
`health-check` declaradas e o Console utilizam essas mesmas medições. Após
adicionar uma declaração de heartbeat, reinicie o worker correspondente para
receber as variáveis do canal.

### Releases imutáveis {#immutable-releases}

Um operador pode adicionar prontidão HTTP sem editar uma release instalada. No
arquivo `~/.omnitron/config.json` do nó, `applicationReadiness` mapeia nomes
qualificados exatos de aplicações para o mesmo contrato de sonda. Por exemplo:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Mescle este campo na configuração existente do daemon; não substitua outras
configurações. Uma reinicialização controlada do daemon ativa essa definição.
Curingas e injeção de heartbeat são recusados. Esse recurso atua como fallback
quando a aplicação não possui declaração de prontidão; uma declaração própria da
aplicação tem precedência. A saúde de domínio nativa é sempre mantida. Uma nova
release da aplicação deve declarar seu próprio contrato, permitindo que esse
fallback do operador seja removido durante o rollout normal.

## Estado de contêineres e intenção da stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Contêineres de
uma stack local habilitada ou em execução são obrigatórios: contêineres ausentes
ou parados fazem a verificação de saúde falhar. Healthchecks com status não
saudável ou iniciando permanecem visíveis. Um contêiner parado de forma limpa de
uma stack local conhecida e desabilitada é informado como intencionalmente
inativo; seu healthcheck antigo com falha não é tratado como uma falha atual.
Isso nunca inicia, exclui nem recria contêineres. Um contêiner parado omitido
do **inventário atual do reconciliador** de sua stack ativa é informado como
descontinuado. Apenas um nome de stack correspondente não comprova a
descontinuação. Um contêiner descontinuado ainda em execução permanece como
aviso, e contêineres obrigatórios ausentes continuam gerando falha.

Propriedade desconhecida é um aviso, não prova de que um contêiner seja
desnecessário. Configuração não carregada, stacks não registradas e leituras com
falha do estado desejado permanecem explícitas. Inspecione a configuração do
projeto, a inicialização da stack e os logs do contêiner antes de alterar a
intenção. A indisponibilidade do Docker faz o indicador falhar mesmo quando um
estado em cache do reconciliador informava prontidão. Todos os motivos de falha
simultâneos são mantidos.

## Prontidão de domínio {#domain-readiness}

Estado do processo e prontidão respondem a perguntas diferentes. `online`
significa que o processo supervisionado está em execução. Um worker com um event
loop funcional ainda pode estar incapaz de confirmar dados ou concluir sua
operação de negócio.

Implemente `hooks.onHealthCheck(app)` no bootstrap e retorne o contrato público
`AppHealthAnswer`:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Nomeie a dependência ou o stream com falha. Inclua o código de erro estável, a
condição observada, o efeito sobre o serviço e a próxima verificação útil.
Retorne essas informações em `checks[].message`; um objeto `details` privado não
é encaminhado como verificação de diagnóstico. O daemon adiciona como prefixo os
nomes da aplicação e do processo e leva essas mesmas mensagens para
`omnitron health <app>` e para a visualização de saúde da aplicação no Console.

- Verifique o trabalho concluído e a atualidade dos dados, não apenas a
  conectividade. O Redis pode responder a `PING` enquanto rejeita gravações por
  OOM; um coletor pode receber eventos sem confirmar nenhum deles.
- Contabilize todos os streams obrigatórios. Resultados ausentes, ciclos
  desatualizados e respostas ilegíveis não devem se tornar saudáveis por meio de
  uma lista vazia ou de um status padrão.
- Mantenha o veredito de falha de um worker ao adaptar um formato de saúde mais
  antigo. Não o promova só porque o adaptador não consegue identificar a causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan.
  Inclua a identidade do recurso e as evidências, suprima verificações saudáveis
  inalteradas e evite segredos e payloads brutos de requisição.
- Restaure o estado saudável apenas depois que o trabalho obrigatório for
  concluído com sucesso. Reconectar uma fonte pode deixar uma janela de dados
  incompleta por vários minutos; mantenha essa explicação até que a janela possa
  ser usada. Não apague evidências de falha nem crie dados ausentes fictícios.

Para consolidar verificações de domínio já concluídas em um único
`AppHealthAnswer` sem repetir as sondas (mantendo falhas não críticas
toleradas), use `aggregateAppHealth(checks, { running, nonCritical })` exportado
por `@omnitron-dev/omnitron/health`.

Para verificar tabelas, colunas e chaves estrangeiras obrigatórias do PostgreSQL
durante a inicialização sem incluir o runtime do daemon do Omnitron, importe o
verificador de schema independente de `@omnitron-dev/omnitron/readiness`
(reexportado de `@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

Para experimentos registrados, posicione os adaptadores de diagnóstico fora dos
artefatos imutáveis do worker. Verifique os artefatos fixados antes e depois da
ativação e reinicie apenas o worker afetado. A recuperação operacional não deve
criar silenciosamente uma nova implementação sob uma identidade de experimento
existente.

## Supervisione a manutenção com o mesmo contrato de saúde {#supervise-maintenance-with-the-same-health-contract}

Declare a manutenção de infraestrutura como uma aplicação do ecossistema quando ela precisar de um ciclo de vida independente. Use o Titan Scheduler para intervalos, prevenção de sobreposição e encerramento. Retorne verificações nomeadas por meio de `onHealthCheck`, para que a CLI e o Console relatem a mesma política, a última tentativa concluída, a capacidade das dependências e a ação de recuperação. Um disparo do agendador por si só não comprova que a operação foi bem-sucedida.

Para um pipeline de stream durável, uma política segura de limpeza precisa tanto de um limite de idade quanto da confirmação por todos os grupos de consumidores. Inspecione as posições dos grupos e as entradas pendentes de forma atômica junto com a exclusão; um limite calculado por uma observação anterior já pode estar desatualizado. Recuse a limpeza quando o consumidor de diário obrigatório estiver ausente. Limite o trabalho por ciclo e tente novamente recalculando o limite após uma resposta perdida. Defina um componente de manutenção reutilizável em modo de observação por padrão; torne a exclusão ativa uma política explícita de implantação.

A recuperação de capacidade precisa permanecer possível quando gravações normais são rejeitadas. Por exemplo, o corte em linha do stream acoplado a `XADD` não consegue liberar memória quando o Redis rejeita toda a gravação com OOM. Teste a limpeza independente sob essa falha real, bem como com entradas pendentes, fila não lida, múltiplos consumidores e criação de consumidores entre a observação e a execução. Um indicador de capacidade deve ler o orçamento de gravação e preservar a falha até que o trabalho útil seja retomado.

Registre transições de estado e resumos limitados de trabalho, não cada sondagem bem-sucedida. Exiba o modo somente observação e a limpeza bloqueada como prontidão degradada, com o motivo pelo qual os dados foram retidos. Mantenha a manutenção separada dos artefatos imutáveis da aplicação quando a alteração da política operacional não deve modificar a implementação registrada de um experimento. Documente também os limites de retenção do próprio produtor; uma proteção de manutenção não pode prometer garantias mais fortes do que todo o pipeline.

## Um contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics`, ou de `@omnitron-dev/titan/diagnostics` em uma aplicação Titan independente.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e remediação opcional.
- `DiagnosticEvent`: um achado mais `eventId`, carimbo de data/hora, origem, estado acionado/resolvido e identificadores opcionais de correlação/recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo enfileirado/duplicado ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos de causas aninhadas, incluindo `AggregateError` e códigos de driver de banco de dados. `describeError(error, 0, sensitiveValues)` também oculta os valores de credenciais fornecidos antes de truncar mensagens ou causas aninhadas; use essa função quando um erro de subprocesso puder incluir credenciais como argumentos posicionais.
- `sanitizeDiagnostic`: valida o contrato, aplica uma lista de permissão aos campos, oculta formatos comuns de credenciais e limita texto e evidências antes da entrega.

Envie apenas fatos operacionais. A ocultação de credenciais é uma defesa, não permissão para incluir corpos de requisição, dados pessoais, literais SQL ou metadados arbitrários. Pilhas brutas, cabeçalhos e objetos de payload não são encaminhados pelo adaptador.

## Adaptador opcional de notificações do Titan {#optional-titan-notification-adapter}

Integrações específicas de mensageiros são deliberadamente separadas. A ponte universal usa um transporte `titan-notifications` configurado, com sua fila, política de novas tentativas e DLQ. Ela não cria nenhum mecanismo concorrente de entrega e não envia nada até ser explicitamente conectada e invocada.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Registre um consumidor antes de publicar. As mensagens usam o tipo `operational.diagnostic` e os metadados `schemaVersion: 1`. O canal padrão é `diagnostics.operational`; eventos críticos/de erro solicitam prioridade urgente/alta. A deduplicação usa a identidade e a transição do evento com uma janela de transporte de 24 horas. Reutilize a mesma identidade em novas tentativas. Entregas fora dessa janela podem se duplicar, e os receptores devem permanecer idempotentes. Um recibo enfileirado confirma apenas o broker. A confirmação do consumidor, as novas tentativas e o tratamento de DLQ determinam a entrega subsequente; não há garantia de entrega exatamente uma vez de ponta a ponta.

`DiagnosticDeliveryError` indica ausência de consumidor ou uma publicação não confirmada. Um stream com falha rejeita toda a distribuição (fan-out), mesmo que outros streams a tenham aceito. Tente novamente com a mesma identidade de evento: streams confirmados deduplicam a nova tentativa, enquanto streams que falharam podem aceitá-la. Falhas do Redis e confirmações inválidas nunca contam como duplicatas. As causas de transporte são preservadas com ocultação de credenciais, incluindo quando um observador de erros falha junto com a publicação. Isso permite que um produtor durável existente mantenha seu registro pendente até que todos os streams correspondentes confirmem o evento.

Chaves explícitas de deduplicação preservam a pontuação por meio de codificação percentual (percent-encoding). Durante uma atualização, chaves anteriormente alteradas por substituição por sublinhado iniciam uma nova janela de deduplicação no broker. A idempotência do consumidor deve cobrir novas tentativas que cruzem esse limite de implantação.

## Conecte a caixa de saída de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de `monitoring.alertSink` para o contrato compartilhado. Chame essa função a partir do método exposto configurado como seu destino de alertas. Ela preserva identidades estáveis entre novas tentativas e produz identidades de evento separadas para disparo e resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

A caixa de saída de alertas atualmente entrega transições de alertas críticos aos destinos configurados. Este adaptador não encaminha automaticamente todas as linhas de log nem todos os achados de runtime. Seu carimbo de data/hora registra o recebimento no adaptador; a identidade original do alerta permanece disponível para correlação. Roteamento de mensageiros, credenciais, política de destinatários e escalonamento são responsabilidades do consumidor que devem ser adicionadas separadamente.

## Lista de verificação de injeção de falhas {#failure-injection-checklist}

Teste acesso negado, banco de dados inacessível, falha de reversão (rollback), consumidor de alertas ausente, manipulador de eventos rejeitado e recuperação após cada falha transitória. Verifique a causa original, o estado de saúde e o código de saída e, em seguida, confirme que novas tentativas não repetem efeitos já confirmados. As [garantias de migração](migrations.md) descrevem os limites de transação e soma de verificação usados por todas as camadas do framework.


## Esgotamento de armazenamento e titularidade de execução {#storage-exhaustion-and-execution-ownership}

Uma falha de gravação de estado em segundo plano é observada imediatamente e retida pelo titular residente. Ela não se torna uma rejeição de promise não tratada. Esses snapshots do titular relatam gravações pendentes, contagem de gravações com falha e o erro atual de persistência; `execution.state-persistence` disponibiliza o mesmo achado na saúde da CLI e do Console. Um snapshot **completo** bem-sucedido posterior ou uma limpeza pode recuperar a durabilidade atual do estado. Até lá, a descarga (flush) de estado do titular é rejeitada e um encerramento limpo não pode ser certificado.

O indicador de saúde `log-sinks` relata falhas de destino do backend e lacunas de bytes. `execution.log-sinks` relata as evidências equivalentes do titular residente. Diários saudáveis continuam recebendo registros quando outro destino está cheio. Gravações bem-sucedidas posteriores não apagam bytes anteriores não confirmados ou descartados, e o texto de erro personalizado do transporte é excluído da resposta de saúde. Inspecione a capacidade dos destinos e os diários retidos antes de afirmar completude histórica.

Um código de saída zero do backend por si só não comprova um encerramento intencional da plataforma. Quando o titular não está mais ativo, o supervisor exige um recibo `clean:true` correspondente ao PID do titular observado e à inicialização atual do host antes de sair como parado. Um recibo sujo, ausente ou desatualizado mantém o guardião bloqueado com um motivo de reconciliação; ele nunca inicia outro titular sobre processos de aplicação sobreviventes. Se o próprio arquivo de estado do supervisor não puder ser gravado, seu status privado retém essa falha de persistência na memória.

Em masters gerenciados com `storageRoots` virtuais, `ControllerMetricsStorage` protege as reservas do host adiando gravações de métricas no PostgreSQL abaixo do limite de reserva de `1/16` (mantendo ativas as varreduras de retenção) e limitando a taxa de medidores periódicos repetidos (`sampledOut` vs `droppedSamples`; veja [proteção de reserva de host virtual](./observability.md#virtual-host-reserve-protection)). Agendadores em lote confiáveis apoiados por [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) lançam `StorageJournalFullError` (`reason: 'limit' | 'storage'`) quando a cota do diário ou o limite de slots é atingido, retêm reservas versionadas prontas em caso de recusas por capacidade até a retirada verificada via `declineReady`, expõem `recoverCommitted` além de `readObligation` e `readClaim` somente leitura (para aprovações evidenciadas de `storage-job/2`) em `TrustedJournal`, reconciliam envios interrompidos via `reconcile(id)` no handle `bindStorageJob(...)` sem emitir novas reservas e anexam workers confiáveis dedicados via `@omnitron-dev/omnitron/storage-bootstrap`.
