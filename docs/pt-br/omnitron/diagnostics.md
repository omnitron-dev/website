---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnósticos operacionais"
description: "Interprete um achado de diagnóstico, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Diagnósticos operacionais {#operational-diagnostics}

Um diagnóstico deve dizer o que falhou, o que foi observado e o que pode restaurar o serviço. O Omnitron usa o mesmo contrato de achados em comandos, integridade de runtime e adaptadores de notificação. Capturar não significa recuperar, e a aceitação pelo broker não significa que uma pessoa recebeu a mensagem.

O `doctor` verifica o esquema completo do banco de dados interno, incluindo a tabela `metrics_samples` do Titan. A verificação de tipos padrão dos testes confirma que a lista de tabelas obrigatórias abrange tanto as tabelas herdadas de módulos quanto as tabelas próprias do Omnitron. Uma tabela de métricas ausente é um achado de banco de dados, não um gráfico vazio e íntegro.

## Investigue uma falha {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspeciona sob demanda volumes montados no host (agrupando por impressão digital do socket, dispositivo e ID do sistema de arquivos, sinalizando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`), enquanto `--compare-volumes <file>` compara as diferenças em relação a um snapshot de volume salvo (`infra.volume-comparison`).

Os diagnósticos de nó do Console exibem os mesmos indicadores de integridade da CLI. O indicador `runtime-diagnostics` mantém falhas de runtime não resolvidas. Expanda **Evidências e recuperação** para ver causas, contagens de ocorrências e próximos passos; o link de log preserva o nó selecionado. Trocar de nó limpa imediatamente as leituras do nó anterior. A caixa de diálogo exibe um estado de carregamento até que o nó selecionado responda, e uma requisição mais antiga não pode substituir uma verificação mais recente.

| Limite de falha | Evidência e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização geram diagnósticos estruturados e com dados sensíveis omitidos |
| Tarefas agendadas | Limpeza de sessões, métricas, avaliação de alertas, heartbeat da frota, rotação de logs e replicação mantêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Migrações com falha, registro ausente no agendador, telemetria, traces e eleição de líder permanecem visíveis na integridade |
| Banco de dados | Rejeição de consulta, causas aninhadas, códigos de driver, falhas de transação/rollback e integridade de migrações permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas regulares e curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a integridade sem reenviar mensagens já entregues |
| Entrega de alertas | A outbox de alertas existente mantém transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue publicação na fila, duplicada, consumidor indisponível e publicação com falha |

A integridade de runtime é uma projeção limitada deste processo de daemon, não um segundo repositório persistente de eventos. Ela mantém no máximo 100 códigos de diagnóstico ativos e conta repetições. O log do daemon é o registro persistente. Registros descartados são relatados como perda de cobertura da projeção; reiniciar limpa o estado local do processo, não o log. Falhas não tratadas não são declaradas recuperadas automaticamente. Tarefas periódicas limpam seu próprio achado apenas após a próxima execução bem-sucedida.

O limite de emergência de stderr usa escritas síncronas nativas. Um disco cheio, pipe fechado ou descritor sem permissão de escrita não pode emitir um erro de stream não tratado e encerrar o processo responsável enquanto ele relata outra falha. Escritas com falha mantêm sua contagem, último erro e timestamp na integridade `runtime-diagnostics`, mesmo após a resolução do achado original. Esses registros permanecem em memória limitada; armazenamento indisponível significa que eles não são gravados de forma durável. A próxima tentativa de saída bem-sucedida limpa o erro de saída atual, enquanto a contagem de falhas permanece. A integridade do sink de logs do Titan e do diário durável de logs relata suas próprias falhas assíncronas e confirmações de commit; aceitar uma chamada de log não comprova persistência.

O monitor de processo observa exceções sem substituir a política de encerramento do Titan. Uma exceção fatal não se torna segura apenas por ser registrada em log. Um status íntegro também não comprova a corretude da aplicação: registre verificações de integridade de domínio e monitore sua cobertura. Daemons mais antigos sem o indicador de runtime aparecem como cobertura não examinada no `doctor`.

## Um host em execução com disco com falha {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a requisições após perder um lado de um espelho de dois discos. O disco restante atende leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação de integridade bem-sucedida da aplicação não consegue informar quantas cópias dos dados restam.

Cada daemon Linux lê seu próprio inventário de armazenamento do kernel no intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação do operador |
| --- | --- |
| `md0` relata `degraded=1` e um de dois membros em sincronia | O espelho perdeu redundância. |
| `nvme1` relata `state=dead` | O Linux não consegue mais usar esse controlador. |
| `nvme1n1` relata `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que emitiu o relatório. Com acesso de leitura do sistema, **Inspecionar armazenamento** leva você diretamente à aba **Armazenamento** daquele host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha de kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para distinguir uma unidade defeituosa de problemas no slot, no controlador ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não podem confirmar a recuperação. Assim que o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega transições críticas por meio do sink de alertas configurado. O controlador exibe o incidente quando o nó sincroniza. Atualize primeiro o controlador e, em seguida, os nós monitorados. Daemons mais antigos podem relatar espaço livre sem relatar a integridade do hardware.

## Processo, integridade e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console exibem o ciclo de vida do processo separadamente da integridade da aplicação. **Em execução** significa que os processos esperados foram observados online; isso não comprova que suas verificações de domínio foram aprovadas. **Íntegro**, **Aviso de integridade**, **Não íntegro** e **Integridade desconhecida** descrevem essas verificações. Uma aplicação parada deliberadamente apresenta a integridade **Não em execução**, em vez de uma falha fictícia de checagem.

A visão detalhada da stack mantém a aplicação, o nó físico e as verificações com falha ou aviso. Uma réplica íntegra não pode ocultar uma réplica não observada em outro nó. Medições ausentes e leituras com falha do responsável ou do nó permanecem desconhecidas. Leitores locais concorrentes da stack compartilham uma única observação do responsável, e um processo substituído durante essa leitura não pode herdar a integridade do processo anterior. A CLI e o Console usam a mesma leitura via `stackHealthReading` e `healthLabel` de `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Pré-requisitos de inicialização** (`stack diagnose`) é uma verificação prévia separada e somente leitura: ela explica o que a inicialização exigiria ou alteraria. Ela não inicia aplicações e não pode estabelecer a integridade de uma execução futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico de stack do Console inspecionam a autoridade de provisionamento antes de verificar os serviços inferidos. Para propriedade de infraestrutura `controller` e `external`, **Propriedade da infraestrutura** explica quem detém o provisionamento e as migrações, e **Conexões da aplicação** permanece **desconhecido** até que a acessibilidade do endpoint, as credenciais e o esquema tenham sido efetivamente verificados. O nó não cria bancos de dados ou contêineres substitutos para tornar essa leitura verde. Declarações de infraestrutura conflitantes ou uma vinculação de origem do controlador ausente bloqueiam o diagnóstico com um motivo de configuração. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnósticos**. Ambos usam a
mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível via
SSH e uma sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e de release exibem **Inventário observado** ou
**Inventário indisponível**. O segundo caso significa que o controlador não
conseguiu ler a propriedade da aplicação; isso não comprova que o host ou o
transporte estejam offline. A topologia preserva esse nó como **desconhecido**, e
`stack status` relata o inventário como **não observado**. Use o diagnóstico do
nó para distinguir uma falha de conexão de um proprietário de processo
indisponível; a replicação pode continuar ativa enquanto o inventário de
aplicações estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat obsoleto | A acessibilidade atual é desconhecida; um ping bem-sucedido antigo não representa a integridade atual |
| Recuperando o atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo relata confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou nos últimos 60 segundos |
| Replicação com falha | Inspecione o erro relatado de leitura, ingestão ou confirmação; as entradas na fila permanecem pendentes |
| Replicação desconhecida | Não há conexão autenticada recente nem leitura atualizada de replicação disponível |

O master normalmente faz a coleta a cada 15 segundos. **Em sincronia** significa
fila vazia. **Em dia** exige tanto uma confirmação recente quanto uma entrada
pendente mais antiga com menos de 60 segundos. Uma confirmação recente por si só
não comprova isso: um grande acúmulo antigo ainda pode estar recuperando o
atraso. Nós mais antigos sem evidência da idade da fila exibem **entrega ativa,
idade da fila indisponível**, em vez de um estado verde de sincronia. Os
detalhes do diagnóstico incluem `oldestPendingAgeMs`, `lastSyncAgeMs` local do nó
(para evitar desvios de relógio) e `deliveryRatePerSecond` em uma janela móvel
de 60 segundos, incluindo o tempo ocioso. Apenas linhas recém-confirmadas
contribuem; confirmações duplicadas não atualizam o progresso. Falhas de leitura
no banco de dados são propagadas como indisponibilidade, nunca como fila vazia.
O campo legado `connected` do slave representa seu canal opcional de push e não
serve como evidência sobre a replicação conduzida pelo master. Uma solicitação
de status com falha é exibida como **indisponível**, com o respectivo motivo.

O relay de telemetria opcional tem sua própria observação explícita,
interpretada de forma idêntica pela CLI e pelo Console por meio de
`relayReading(data)`, de `@omnitron-dev/omnitron/relay-reading`. Um controlador
que usa um agregador de banco de dados local relata **banco de dados local** sem
exigir transporte remoto. Um relay parado, destino ausente, falha de transporte
ou entradas descartadas permanecem visíveis. Workers relatam **não aplicável**
porque seus logs e métricas usam a outbox durável de replicação; inspecione as
evidências de confirmação acima. Essa é uma resposta explícita do nó, nunca uma
inferência feita a partir de um erro de serviço ausente. Nós mais antigos sem
esse contrato, falhas de autenticação e falhas de leitura permanecem como
**indisponível**, com o motivo, sem contadores fictícios de perda zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Eventos de desconexão do Netron e falhas de heartbeat acionam a reconexão com
backoff de 5 segundos a 2 minutos. A limpeza do peer e a do túnel SSH executam
de forma independente e compartilham um prazo combinado de cinco segundos, para
que um fechamento travado não impeça novas tentativas. Uma conexão substituta
realiza a autenticação novamente. `authenticated` só passa a ser verdadeiro
depois que esse peer aceita a credencial de serviço e é redefinido ao
desconectar. Respostas do peer antigo não podem sobrescrever o estado nem
confirmar novo trabalho. Operações RPC não são reexecutadas implicitamente;
apenas operações idempotentes e explicitamente repetíveis optam por nova
tentativa.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses carimbos de data e
hora descrevem observações, não garantias entre consultas. O Console atualiza
uma caixa de diálogo de diagnóstico aberta a cada cinco segundos e pausa as
solicitações enquanto ela está oculta ou ocupada.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas via `script` declaram `readiness` em sua entrada de
ecossistema. Sem essa declaração, elas permanecem como `degraded` com
`readiness_not_configured`: `online` por si só não comprova prontidão.
Aplicações com bootstrap nativo usam `hooks.onHealthCheck`; sondas HTTP
opcionais podem complementar esse veredito.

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
e, opcionalmente, compara campos JSON exatos no nível superior. Isso verifica um
contrato declarado, não todas as operações de negócio. Use `/` sem `expect` para
um frontend; use campos de domínio para um serviço. As respostas são limitadas a
64 KiB; os diagnósticos nunca incluem corpos de resposta nem query strings da
URL. Credenciais na URL são recusadas.

Para um worker clássico em segundo plano, declare uma sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Relate o estado **após trabalho real concluído**, e não em um temporizador
independente desse trabalho:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Falhas devem publicar `unhealthy` com verificações nomeadas que falharam e uma
dica de recuperação. Um relatório inicial `degraded` pode explicar que o
primeiro ciclo ainda está pendente. Aguarde a conclusão de cada gravação; o
auxiliar substitui de forma atômica um arquivo com permissão 0600. Ele não faz
nada fora do supervisor quando nenhum caminho de relatório está configurado. Não
existe heartbeat saudável automático. Defina o limite de atualidade para cobrir o
trabalho real mais seu intervalo normal de ociosidade; um relatório ausente,
obsoleto, malformado ou com data futura reprova a prontidão.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da
aplicação) e um novo `OMNITRON_RUN_ID` para cada inicialização clássica. Os
wrappers devem herdar essas variáveis. Um relatório de uma inicialização anterior
é rejeitado. Outras linguagens podem publicar de forma atômica o mesmo contrato
JSON em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o horário Unix em milissegundos no momento da conclusão; use o
horário real, não o deste exemplo. Os relatórios aceitam de 1 a 32 verificações
nomeadas e no máximo 64 KiB. Links simbólicos e arquivos especiais são recusados.
Uma falha geral não pode ser ocultada por verificações aprovadas. Workers com
bootstrap usam o hook de integridade do Titan em vez de arquivos de heartbeat.

As medições são disparadas sob demanda pelos leitores de integridade. Leituras
simultâneas compartilham a mesma sonda; os resultados ficam em cache por
`intervalMs` (5 segundos por padrão). Alterações na configuração ou uma nova
inicialização invalidam esse cache. Transições de estado geram eventos
`application.readiness.changed` no log do daemon. O comando `health` da CLI, as
sondas `health-check` declaradas e o Console usam essas mesmas medições. Após
adicionar uma declaração de heartbeat, reinicie o worker para que ele receba as
variáveis do canal.

### Releases imutáveis {#immutable-releases}

Um operador pode adicionar prontidão HTTP sem editar um release instalado. No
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

Mescle esse campo na configuração existente do daemon; não substitua as demais
definições. Uma reinicialização controlada do daemon ativa essa alteração.
Curingas e injeção de heartbeat são recusados. Esse mecanismo atua como fallback
quando a aplicação não tem declaração de prontidão; uma declaração própria da
aplicação tem precedência. A integridade nativa de domínio é sempre preservada.
Um novo release da aplicação deve declarar o próprio contrato, permitindo que
esse fallback do operador seja removido durante a implantação normal.

## Estado dos contêineres e intenção da stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Contêineres de
uma stack local habilitada ou em execução são obrigatórios: contêineres ausentes
ou parados reprovam a verificação de integridade. Healthchecks não saudáveis ou
em inicialização permanecem visíveis. Um contêiner parado corretamente de uma
stack local conhecida e desabilitada é relatado como intencionalmente inativo;
seu antigo healthcheck com falha não é tratado como uma falha atual. Isso nunca
inicia, exclui ou recria contêineres. Um contêiner parado omitido do **inventário
atual do reconciliador** de sua stack ativa é relatado como desativado. Um nome
de stack correspondente por si só não comprova a desativação. Um contêiner
desativado que ainda esteja em execução permanece como aviso, e contêineres
obrigatórios ausentes continuam falhando.

Propriedade desconhecida é um aviso, não prova de que um contêiner é
desnecessário. Configuração não carregada, stacks não registradas e falhas de
leitura do estado desejado permanecem explícitas. Inspecione a configuração do
projeto, a inicialização da stack e os logs dos contêineres antes de alterar a
intenção. A indisponibilidade do Docker reprova o indicador mesmo quando um estado
em cache do reconciliador afirmava prontidão. Todos os motivos simultâneos de
falha são mantidos.

## Prontidão de domínio {#domain-readiness}

O estado do processo e a prontidão respondem a perguntas diferentes. `online`
significa que o processo supervisionado está em execução. Um worker com o event
loop funcionando ainda pode estar incapaz de confirmar dados ou concluir sua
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

Nomeie a dependência ou o fluxo que falhou. Inclua o código de erro estável, a
condição observada, o impacto no serviço e a próxima verificação útil. Retorne
essas informações em `checks[].message`; um objeto `details` privado não é
encaminhado como verificação de diagnóstico. O daemon adiciona como prefixo os
nomes da aplicação e do processo e leva as mesmas mensagens para
`omnitron health <app>` e para a visualização de integridade da aplicação no
Console.

- Teste trabalho bem-sucedido e atualidade, não apenas conectividade. O Redis
  pode responder `PING` enquanto rejeita gravações com OOM; um coletor pode
  receber eventos sem confirmar nenhum deles.
- Considere todos os fluxos obrigatórios. Resultados ausentes, ciclos obsoletos e
  respostas ilegíveis não devem virar saudáveis por meio de uma lista vazia ou de
  um status padrão.
- Preserve o veredito de falha do worker ao adaptar um formato antigo de
  integridade. Não o promova apenas porque o adaptador não consegue identificar a
  causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan.
  Inclua a identidade do recurso e as evidências, suprima consultas saudáveis
  inalteradas e evite segredos e payloads brutos de requisição.
- Restaure o estado saudável apenas após o trabalho obrigatório ser concluído com
  êxito. Reconectar uma fonte pode deixar uma janela de dados incompleta por
  vários minutos; mantenha essa explicação até que a janela esteja utilizável.
  Não apague evidências de falha nem fabrique dados ausentes.

Para consolidar verificações de domínio já concluídas em um único
`AppHealthAnswer` sem repetir sondas (preservando falhas não críticas toleradas),
use `aggregateAppHealth(checks, { running, nonCritical })`, exportada por
`@omnitron-dev/omnitron/health`.

Para verificar tabelas, colunas e chaves estrangeiras obrigatórias do PostgreSQL
durante a inicialização sem incluir o runtime do daemon do Omnitron, importe o
verificador independente de esquema de `@omnitron-dev/omnitron/readiness`
(reexportado por `@omnitron-dev/titan-database/readiness`):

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

Declare a manutenção de infraestrutura como uma aplicação do ecossistema quando
ela precisar de um ciclo de vida independente. Use o Titan Scheduler para
intervalos, prevenção de sobreposição e encerramento. Retorne verificações
nomeadas por meio de `onHealthCheck`, para que a CLI e o Console relatem a mesma
política, a última tentativa concluída, a capacidade das dependências e a ação de
recuperação. Um ciclo do agendador por si só não comprova que a operação foi
concluída com sucesso.

Para um pipeline de streams durável, uma política de limpeza segura precisa
tanto de um limite de idade quanto da confirmação de todos os grupos de
consumidores. Inspecione as posições dos grupos e as entradas pendentes de forma
atômica com a exclusão; um limite calculado por uma observação anterior já pode
estar desatualizado. Recuse a limpeza quando o consumidor obrigatório do journal
estiver ausente. Limite o trabalho por ciclo e faça novas tentativas recalculando
o limite após uma resposta perdida. Configure componentes de manutenção
reutilizáveis para operar em modo de observação por padrão; torne a exclusão
ativa uma política explícita de implantação.

A recuperação de capacidade precisa permanecer possível quando gravações normais
são rejeitadas. Por exemplo, o corte em linha do stream acoplado ao `XADD` não
consegue liberar memória quando o Redis rejeita toda a gravação com OOM. Teste a
limpeza independente sob essa falha real, além de entradas pendentes, backlog
não lido, múltiplos consumidores e criação de consumidor entre a observação e a
execução. Um indicador de capacidade deve ler o orçamento de gravação e preservar
a falha até que o trabalho útil seja retomado.

Registre em log as transições de estado e resumos limitados de trabalho, não
cada consulta bem-sucedida. Exiba o modo somente observação e a limpeza
bloqueada como prontidão degradada, com o motivo pelo qual os dados foram
retidos. Mantenha a manutenção separada de artefatos imutáveis da aplicação
quando a alteração da política operacional não puder modificar a implementação
registrada de um experimento. Documente também os próprios limites de retenção
do produtor; uma proteção de manutenção não pode prometer garantias mais fortes
do que todo o pipeline.

## Um contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics`, ou de
`@omnitron-dev/titan/diagnostics` em uma aplicação Titan independente.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e remediação opcional.
- `DiagnosticEvent`: um achado acrescido de `eventId`, carimbo de data/hora, origem, estado
  acionado/resolvido e identificadores opcionais de correlação/recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo de enfileiramento/duplicata ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos de causas aninhadas, incluindo
  `AggregateError` e códigos de driver de banco de dados. `describeError(error, 0, sensitiveValues)`
  também oculta os valores de credenciais fornecidos antes de truncar mensagens ou causas aninhadas;
  use-o quando um erro de subprocesso puder incluir credenciais como argumentos posicionais.
- `sanitizeDiagnostic`: valida o contrato, aplica lista de permissões aos campos, oculta formas
  comuns de credenciais e limita texto/evidência antes da entrega.

Envie apenas fatos operacionais. A ocultação de credenciais é uma defesa, não
uma permissão para incluir corpos de requisição, dados pessoais, literais SQL ou
metadados arbitrários. Stacks brutas, cabeçalhos e objetos de payload não são
encaminhados pelo adaptador.

## Adaptador opcional de notificação do Titan {#optional-titan-notification-adapter}

Integrações específicas de mensageiros são deliberadamente separadas. A ponte
universal usa um transporte `titan-notifications` configurado, com sua fila,
política de novas tentativas e DLQ. Ela não cria um mecanismo de entrega
concorrente e não envia nada até ser explicitamente conectada e invocada.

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

Registre um consumidor antes de publicar. As mensagens usam o tipo
`operational.diagnostic` e os metadados `schemaVersion: 1`. O canal padrão é
`diagnostics.operational`; eventos críticos/de erro solicitam prioridade
urgente/alta. A deduplicação usa a identidade e a transição do evento com uma
janela de transporte de 24 horas. Reutilize a mesma identidade nas novas
tentativas. A entrega fora dessa janela pode duplicar mensagens, e os receptores
precisam permanecer idempotentes. Um recibo de enfileiramento confirma apenas o
broker. A confirmação do consumidor, as novas tentativas e o tratamento de DLQ
determinam a entrega subsequente; não há garantia de entrega exatamente uma vez
de ponta a ponta.

`DiagnosticDeliveryError` indica ausência de consumidor ou uma publicação não
confirmada. Um stream com falha rejeita todo o fan-out, mesmo que outros streams
o tenham aceitado. Tente novamente com a mesma identidade de evento: os streams
confirmados deduplicam a nova tentativa, enquanto os streams com falha podem
aceitá-la. Falhas do Redis e confirmações inválidas nunca contam como
duplicatas. As causas de transporte são preservadas com ocultação de
credenciais, inclusive quando um observador de erros falha junto com a
publicação. Isso permite que um produtor durável existente mantenha seu registro
pendente até que todos os streams correspondentes confirmem o evento.

Chaves de deduplicação explícitas preservam a pontuação por meio de codificação
percentual (percent-encoding). Ao atualizar, chaves alteradas anteriormente por
substituição com sublinhado iniciam uma nova janela de deduplicação no broker. A
idempotência do consumidor deve cobrir novas tentativas que atravessem esse
limite de implantação.

## Conecte a outbox de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de
`monitoring.alertSink` para o contrato compartilhado. Chame-o a partir do método
exposto configurado como seu destino de alertas. Ele preserva identidades
estáveis entre novas tentativas e produz identidades de evento distintas para
disparo e resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Atualmente, a outbox de alertas entrega transições de alertas críticos aos
destinos configurados. Este adaptador não encaminha automaticamente todas as
linhas de log ou achados de tempo de execução. Seu carimbo de data/hora registra
o recebimento no adaptador; a identidade original do alerta permanece disponível
para correlação. Roteamento para mensageiros, credenciais, política de
destinatários e escalonamento são responsabilidades que o consumidor deve
adicionar separadamente.

## Lista de verificação para injeção de falhas {#failure-injection-checklist}

Teste acesso negado, banco de dados inacessível, falha de rollback, consumidor
de alertas ausente, manipulador de eventos rejeitado e recuperação após cada
falha transitória. Verifique a causa original, o estado de saúde e o código de
saída e, em seguida, confirme que as novas tentativas não repetem efeitos já
confirmados. [Garantias de migração](migrations.md) descreve os limites de
transação e checksum usados por todas as camadas do framework.


## Esgotamento de armazenamento e propriedade de execução {#storage-exhaustion-and-execution-ownership}

Uma falha de gravação de estado em segundo plano é observada imediatamente e
retida pelo proprietário residente. Ela não se torna uma rejeição de promise não
tratada. Esses snapshots do proprietário relatam gravações pendentes, contagem de
gravações com falha e o erro atual de persistência; `execution.state-persistence`
disponibiliza o mesmo achado na saúde da CLI e do Console. Um snapshot
**completo** ou uma limpeza posterior bem-sucedida pode recuperar a durabilidade
do estado atual. Até lá, o flush de estado do proprietário rejeita e o
encerramento limpo não pode ser certificado.

O indicador de saúde `log-sinks` relata falhas de destinos de backend e lacunas
de bytes. `execution.log-sinks` relata as evidências equivalentes do
proprietário residente. Journals saudáveis continuam recebendo registros quando
outro destino está cheio. Gravações bem-sucedidas posteriores não apagam bytes
anteriores não confirmados ou descartados, e o texto de erro de transportes
personalizados é excluído da resposta de saúde. Inspecione a capacidade dos
destinos e os journals retidos antes de afirmar completude histórica.

Um código de saída zero do backend por si só não comprova um encerramento
intencional da plataforma. Quando o proprietário não está mais ativo, o
supervisor exige um recibo `clean:true` correspondente ao PID observado do
proprietário e à inicialização atual do host antes de encerrar como parado. Um
recibo sujo, ausente ou obsoleto mantém o guardian bloqueado com um motivo de
reconciliação; ele nunca inicia outro proprietário sobre processos de aplicação
remanescentes. Se o próprio arquivo de estado do supervisor não puder ser
gravado, seu status privado retém essa falha de persistência na memória.

Em masters gerenciados com `storageRoots` virtuais, `ControllerMetricsStorage`
protege as reservas do host adiando gravações de métricas do PostgreSQL abaixo
do limite mínimo de reserva de `1/16` (mantendo ativas as varreduras de
retenção) e limitando a taxa de medidores periódicos repetidos (`sampledOut` vs
`droppedSamples`; veja
[proteção de reserva em host virtual](./observability.md#virtual-host-reserve-protection)).
Agendadores em lote confiáveis apoiados por [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
lançam `StorageJournalFullError` (`reason: 'limit' | 'storage'`) quando a cota
ou o limite de slots do journal é atingido, expõem `declineReady` e
`recoverCommitted` em `TrustedJournal` e reconciliam submissões interrompidas
por meio de `reconcile(id)` no handle `bindStorageJob(...)` sem emitir novas
reservas.
