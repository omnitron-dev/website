---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnósticos operacionais"
description: "Interprete uma ocorrência de diagnóstico, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# Diagnósticos operacionais {#operational-diagnostics}

Um diagnóstico precisa indicar o que falhou, o que foi observado e o que pode
restabelecer o serviço. O Omnitron adota o mesmo contrato de ocorrências nos
comandos, na saúde do runtime e nos adaptadores de notificação. A captura não
significa recuperação, e a aceitação pelo broker não significa que uma pessoa
recebeu a mensagem.

O `doctor` verifica todo o esquema interno do banco de dados, incluindo a
tabela `metrics_samples` do Titan. A checagem de tipos padrão dos testes
confirma que a lista de tabelas obrigatórias abrange tanto as tabelas herdadas
de módulos quanto as tabelas próprias do Omnitron. A ausência da tabela de
métricas é uma ocorrência de banco de dados, não um gráfico vazio saudável.

## Investigar uma falha {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` inspeciona os volumes montados no host sob demanda
(agrupando por impressão digital do socket, dispositivo e ID do sistema de
arquivos, e sinalizando `capacityVaries`, `infra.minio-capacity`,
`infra.storage-reserve`, `infra.volume-capacity` e `infra.health-probe`),
enquanto `--compare-volumes <file>` compara um snapshot de volumes salvo
(`infra.volume-comparison`).

O diagnóstico de nós do Console exibe os mesmos indicadores de saúde da CLI. O
indicador `runtime-diagnostics` retém falhas de runtime ainda não resolvidas.
Expanda **Evidências e recuperação** para ver as causas, a contagem de
ocorrências e os próximos passos; o link de logs preserva o nó selecionado.
Trocar de nó limpa imediatamente as leituras do nó anterior. A caixa de diálogo
mostra o estado de carregamento até que o nó selecionado responda, e uma
requisição mais antiga não pode substituir uma verificação mais recente.

| Fronteira de falha | Evidências e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização geram diagnósticos estruturados e com dados sensíveis ocultados |
| Tarefas agendadas | Limpeza de sessões, métricas, avaliação de alertas, heartbeat da frota, rotação de logs e replicação mantêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Migrações com falha, ausência de registro no agendador, telemetria, traces e eleição de líder permanecem visíveis na saúde |
| Banco de dados | Rejeição de consulta, causas aninhadas, códigos do driver, falhas de transação/rollback e integridade de migrações permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas regulares e com curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a saúde sem reenviar mensagens já entregues |
| Entrega de alertas | A outbox de alertas existente retém transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue publicação na fila, duplicada, com consumidor indisponível e com falha |

A saúde do runtime é uma projeção limitada deste processo do daemon, e não um
segundo repositório persistente de eventos. Ela mantém no máximo 100 códigos de
diagnóstico ativos e conta as repetições. O log do daemon é o registro
persistente. Registros descartados são reportados como perda de cobertura da
projeção; reiniciar limpa o estado local do processo, não o log. Falhas não
tratadas não são declaradas recuperadas automaticamente. Tarefas periódicas
limpam sua própria ocorrência apenas após a próxima execução bem-sucedida.

A fronteira de emergência de stderr usa gravações síncronas nativas. Um disco
cheio, um pipe fechado ou um descritor sem permissão de escrita não pode emitir
um erro de stream não tratado e encerrar o processo responsável enquanto ele
relata outra falha. Gravações com falha retêm a contagem, o último erro e o
timestamp na saúde de `runtime-diagnostics`, mesmo após a resolução da
ocorrência original. Esses registros permanecem em memória limitada; se o
armazenamento estiver indisponível, eles não são gravados de forma durável. A
próxima tentativa bem-sucedida de saída limpa o erro de saída atual, enquanto a
contagem de falhas permanece. A saúde do sink do logger do Titan e o journal
durável de logs reportam suas próprias falhas assíncronas e confirmações de
commit; aceitar uma chamada de log não comprova persistência.

O monitor de processos observa exceções sem substituir a política de
encerramento do Titan. Registrar uma exceção fatal em log não a torna segura.
Um status saudável também não comprova que a aplicação está correta: registre
verificações de saúde de domínio e monitore sua cobertura. Daemons mais antigos
sem o indicador de runtime aparecem como cobertura não examinada no `doctor`.

## Host em execução com falha de disco {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a requisições depois de perder um dos lados de um espelho de dois discos. O disco restante atende leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação bem-sucedida de saúde da aplicação não consegue informar quantas cópias dos dados permanecem disponíveis.

Cada daemon Linux lê o próprio inventário de armazenamento do kernel a cada intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação do operador |
| --- | --- |
| `md0` reporta `degraded=1` e um dos dois membros em sincronia | O espelho perdeu redundância. |
| `nvme1` reporta `state=dead` | O Linux não consegue mais usar essa controladora. |
| `nvme1n1` reporta `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que reportou o problema. Com permissão de leitura do sistema, **Inspecionar armazenamento** leva você diretamente à aba **Armazenamento** daquele host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha do kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para distinguir uma unidade com defeito de problemas no slot, na controladora ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não pode confirmar a recuperação. Assim que o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega as transições críticas por meio do sink de alertas configurado. O controlador exibe o incidente quando o nó sincroniza. Atualize primeiro o controlador e, em seguida, os nós monitorados. Daemons mais antigos podem reportar espaço livre sem reportar a saúde do hardware.

## Processo, saúde e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console exibem o ciclo de vida do processo
separadamente da saúde da aplicação. **Em execução** indica que os processos
esperados foram observados online; isso não comprova que suas verificações de
domínio foram aprovadas. **Saudável**, **Aviso de saúde**, **Não saudável** e
**Saúde desconhecida** descrevem essas verificações. Uma aplicação interrompida
propositalmente registra saúde como **Não em execução**, em vez de simular uma
falha de checagem.

A visualização detalhada da stack mantém a aplicação, o nó físico e as
verificações com falha ou aviso. Uma réplica saudável não pode ocultar uma
réplica não observada em outro nó. Medições ausentes e leituras com falha do
proprietário ou do nó permanecem como desconhecidas. Leitores locais simultâneos
da stack compartilham uma única observação do proprietário, e um processo
substituído durante essa leitura não pode herdar a saúde do processo anterior.
A CLI e o Console usam a mesma leitura por meio de `stackHealthReading` e
`healthLabel` em `@omnitron-dev/omnitron/stack-reading`.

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
execução futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico de stack do Console
inspecionam a autoridade de provisionamento antes de verificar os serviços
inferidos. Para a propriedade de infraestrutura `controller` e `external`,
**Propriedade da infraestrutura** explica quem é responsável pelo
provisionamento/migrações e **Conexões da aplicação** permanece como
**desconhecido** até que o alcance do endpoint, as credenciais e o esquema
tenham sido efetivamente verificados. O nó não cria bancos de dados ou
contêineres substitutos para deixar essa leitura verde. Declarações de
infraestrutura conflitantes ou a ausência de vinculação de origem do controlador
bloqueiam o diagnóstico com um motivo de configuração. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnósticos**. Ambos usam a
mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível via
SSH e uma sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e release exibem **Inventário observado** ou **Inventário indisponível**.
O segundo estado significa que o controlador não conseguiu ler a propriedade das aplicações; isso não
prova que o host ou o transporte estejam offline. A topologia mantém esse nó como
**desconhecido**, e `stack status` reporta seu inventário como **não observado**. Use os
diagnósticos do nó para distinguir uma falha de conexão de um proprietário de processo
indisponível; a replicação pode continuar ativa enquanto o inventário de aplicações estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat obsoleto | A acessibilidade atual é desconhecida; um ping bem-sucedido antigo não representa integridade atual |
| Recuperando o atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo reporta confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou há 60 segundos |
| Replicação com falha | Inspecione o erro reportado de leitura, ingestão ou confirmação; as entradas na fila continuam pendentes |
| Replicação desconhecida | Não há conexão autenticada recente nem leitura de replicação atualizada disponível |

O mestre normalmente busca dados a cada 15 segundos. **Sincronizado** significa uma fila vazia.
**Acompanhando** exige tanto uma confirmação recente quanto uma entrada pendente mais antiga
com menos de 60 segundos. Uma confirmação recente por si só não comprova isso: um backlog grande
e antigo ainda pode estar recuperando o atraso. Nós mais antigos sem evidência da idade da fila exibem
**entrega ativa, idade da fila indisponível**, em vez de um estado verde de sincronização.
O detalhe de diagnóstico inclui `oldestPendingAgeMs`, `lastSyncAgeMs` local do nó
(para evitar desalinhamento de relógio) e `deliveryRatePerSecond` em uma janela móvel
de 60 segundos, incluindo o tempo ocioso. Apenas linhas recém-confirmadas contribuem; confirmações
duplicadas não atualizam o progresso. Falhas de leitura no banco de dados se propagam como
indisponíveis, nunca como fila vazia. O campo legado `connected` do escravo
representa seu canal opcional de push e não é evidência sobre a replicação controlada pelo
mestre. Uma requisição de status que falhou é exibida como **indisponível**, com o respectivo motivo.

O relay de telemetria opcional tem sua própria observação explícita, interpretada
de forma idêntica pela CLI e pelo Console por meio de `relayReading(data)`, de
`@omnitron-dev/omnitron/relay-reading`. Um controlador que usa
um agregador de banco de dados local reporta **banco de dados local** sem exigir um transporte
remoto. Um relay parado, destino ausente, falha de transporte ou entradas descartadas
permanecem visíveis. Os workers reportam **não aplicável** porque seus logs e
métricas usam a caixa de saída durável de replicação; inspecione as evidências de confirmação
acima. Essa é uma resposta explícita do nó, nunca uma inferência a partir de um erro de serviço
ausente. Nós mais antigos sem esse contrato, falhas de autenticação e falhas de leitura
permanecem como **indisponível**, com um motivo, sem contadores fabricados de perda zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Eventos de desconexão do Netron e falhas de heartbeat acionam reconexão com backoff
de 5 segundos a 2 minutos. A limpeza do par e do túnel SSH ocorre de forma independente e
tem um prazo combinado de cinco segundos, para que um fechamento travado não desative as novas tentativas.
Uma conexão substituta se autentica novamente. `authenticated` se torna verdadeiro apenas
depois que esse par aceita a credencial de serviço, e é redefinido na desconexão. Respostas do par antigo não podem
sobrescrever o estado da nova conexão nem confirmar novo trabalho. Operações RPC não são reexecutadas
implicitamente; apenas operações idempotentes explicitamente elegíveis para nova tentativa repetem a execução.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses timestamps descrevem
observações, não garantias entre verificações periódicas. O Console atualiza uma janela de diagnóstico
aberta a cada cinco segundos e pausa as requisições enquanto ela estiver oculta ou ocupada.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas via `script` declaram `readiness` em sua entrada de ecossistema.
Sem isso, elas permanecem `degraded` com `readiness_not_configured`:
`online` por si só não comprova prontidão. Aplicações com bootstrap nativo usam
`hooks.onHealthCheck`; sondas HTTP opcionais podem complementar esse veredito.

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
e, opcionalmente, compara campos JSON exatos de nível superior. Isso verifica um contrato
declarado, não todas as operações de negócio. Use `/` sem `expect` para um frontend;
use campos de domínio para um serviço. As respostas são limitadas a 64 KiB; os diagnósticos
nunca incluem corpos de resposta nem strings de consulta de URL. Credenciais na URL são recusadas.

Para um worker clássico em segundo plano, declare uma sonda `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Reporte **após trabalho real concluído**, e não em um temporizador independente desse trabalho:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

As falhas devem publicar `unhealthy` com verificações com falha nomeadas e uma dica de recuperação.
Um relatório inicial `degraded` pode explicar que o primeiro ciclo ainda está pendente.
Aguarde cada gravação; o auxiliar substitui atomicamente um arquivo com permissão 0600. Ele não faz nada
fora do supervisor quando nenhum caminho de relatório está configurado. Não existe heartbeat saudável
automático. Defina o limite de atualidade para cobrir o trabalho real mais o intervalo ocioso
normal; um relatório ausente, obsoleto, malformado ou com data futura falha na prontidão.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da aplicação)
e um novo `OMNITRON_RUN_ID` a cada inicialização clássica. Wrappers devem herdar essas
variáveis. Um relatório de uma inicialização anterior é rejeitado. Outras linguagens podem
publicar atomicamente o mesmo contrato JSON em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o tempo Unix em milissegundos no momento da conclusão; use o horário real,
não este exemplo. Os relatórios aceitam de 1 a 32 verificações nomeadas e no máximo 64 KiB. Links simbólicos
e arquivos especiais são recusados. Uma falha geral não pode ser ocultada por verificações
aprovadas. Workers com bootstrap usam o hook de integridade do Titan em vez de arquivos de heartbeat.

As medições são acionadas sob demanda pelos leitores de integridade. Leituras concorrentes compartilham uma
sonda; os resultados ficam em cache por `intervalMs` (padrão de 5 segundos). Uma alteração de
configuração ou nova inicialização invalida esse cache. Transições de estado geram
eventos de log `application.readiness.changed` no daemon. O comando `health` da CLI, as sondas
`health-check` declaradas e o Console usam essas mesmas medições. Após adicionar uma
declaração de heartbeat, reinicie o worker para receber as variáveis do canal.

### Releases imutáveis {#immutable-releases}

Um operador pode adicionar prontidão HTTP sem editar uma release instalada. No
arquivo `~/.omnitron/config.json` do nó, `applicationReadiness` mapeia nomes exatos
qualificados de aplicação para o mesmo contrato de sonda. Por exemplo:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Mescle esse campo à configuração existente do daemon; não substitua outras
definições. Uma reinicialização controlada do daemon ativa essa alteração. Curingas e
injeção de heartbeat são recusados. Esse é um fallback quando a aplicação não tem declaração
de prontidão; uma declaração própria da aplicação tem precedência. A integridade nativa
de domínio é sempre preservada. Uma nova release da aplicação deve declarar seu próprio
contrato, permitindo remover esse fallback do operador durante a implantação normal.

## Estado de contêineres e intenção da stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Contêineres de uma
stack local habilitada ou em execução são obrigatórios: contêineres ausentes ou parados
falham na verificação de integridade. Healthchecks não saudáveis ou iniciando continuam visíveis. Um
contêiner parado de forma limpa de uma stack local conhecida e desabilitada é reportado como intencionalmente inativo;
seu healthcheck antigo com falha não é tratado como uma falha atual. Isso nunca
inicia, exclui nem recria contêineres. Um contêiner parado omitido do **inventário atual do reconciliador**
de sua stack ativa é reportado como descontinuado. Apenas a correspondência do
nome da stack não comprova a descontinuação. Um contêiner descontinuado ainda em execução
continua gerando um aviso, e contêineres obrigatórios ausentes continuam gerando falha.

Propriedade desconhecida é um aviso, não uma prova de que o contêiner é desnecessário.
Configurações não carregadas, stacks não registradas e falhas na leitura do estado desejado permanecem
explícitas. Inspecione a configuração do projeto, a inicialização da stack e os logs dos contêineres antes
de alterar a intenção. A indisponibilidade do Docker faz o indicador falhar mesmo quando um estado em cache
do reconciliador alegava prontidão. Todos os motivos simultâneos de falha são preservados.

## Prontidão de domínio {#domain-readiness}

O estado do processo e a prontidão respondem a perguntas diferentes. `online` significa que o
processo supervisionado está em execução. Um worker com um event loop funcional ainda pode estar
incapaz de confirmar dados ou concluir sua operação de negócio.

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

Nomeie a dependência ou o stream com falha. Inclua o código de erro estável, a condição
observada, o efeito sobre o serviço e a próxima verificação útil. Retorne essas informações em
`checks[].message`; um objeto `details` privado não é encaminhado como verificações de
diagnóstico. O daemon prefixa os nomes da aplicação e do processo e leva as mesmas
mensagens para `omnitron health <app>` e para a visualização de integridade da aplicação no Console.

- Verifique o trabalho bem-sucedido e a atualidade, não apenas a conectividade. O Redis pode responder
  a `PING` enquanto rejeita gravações com OOM; um coletor pode receber eventos sem
  confirmar nenhum deles.
- Contabilize cada stream obrigatório. Resultados ausentes, ciclos obsoletos e respostas
  ilegíveis não devem se tornar saudáveis por meio de uma lista vazia ou de um status padrão.
- Preserve o veredito de falha de um worker ao adaptar um formato antigo de integridade. Não o
  promova a saudável apenas porque o adaptador não consegue identificar a causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan. Inclua a
  identidade do recurso e as evidências, suprima consultas saudáveis inalteradas e evite
  segredos e payloads brutos de requisição.
- Restaure a integridade somente depois que o trabalho obrigatório for bem-sucedido. Reconectar uma fonte
  pode deixar uma janela de dados incompleta por vários minutos; mantenha essa explicação
  até que a janela esteja utilizável. Não apague evidências de falha nem invente dados ausentes.

Para consolidar verificações de domínio já concluídas em um único `AppHealthAnswer` sem
repetir sondas (preservando falhas não críticas toleradas), use
`aggregateAppHealth(checks, { running, nonCritical })`, exportado de
`@omnitron-dev/omnitron/health`.

Para verificar tabelas, colunas e chaves estrangeiras obrigatórias do PostgreSQL durante a inicialização
sem importar o runtime do daemon do Omnitron, importe o verificador autônomo de esquema
de `@omnitron-dev/omnitron/readiness` (reexportado de
`@omnitron-dev/titan-database/readiness`):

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

Para experimentos registrados, coloque os adaptadores de diagnóstico fora dos artefatos imutáveis
dos workers. Verifique os artefatos fixados antes e depois da ativação e reinicie
apenas o worker afetado. A recuperação operacional não deve criar silenciosamente uma nova
implementação sob uma identidade de experimento existente.

## Supervisione a manutenção com o mesmo contrato de saúde {#supervise-maintenance-with-the-same-health-contract}

Declare a manutenção de infraestrutura como uma aplicação do ecossistema quando ela precisar de um
ciclo de vida independente. Use o Titan Scheduler para intervalos, prevenção de sobreposição e
encerramento. Retorne verificações nomeadas por meio de `onHealthCheck`, para que a CLI e o Console
relatem a mesma política, a última tentativa concluída, a capacidade de dependência e a ação de
recuperação. Um disparo do agendador por si só não comprova que a operação foi bem-sucedida.

Em um pipeline de streams durável, uma política de limpeza segura precisa tanto de um limite de idade
quanto da confirmação por todos os grupos de consumidores. Inspecione as posições dos grupos e as entradas
pendentes atomicamente com a exclusão; um limite calculado em uma observação anterior já pode estar
desatualizado. Recuse a limpeza quando o consumidor de journal obrigatório estiver ausente. Limite o
trabalho por ciclo e tente novamente recalculando o limite após uma resposta perdida. Defina o modo de
observação como padrão em um componente de manutenção reutilizável; torne a exclusão ativa uma política
explícita de implantação.

A recuperação de capacidade deve continuar possível quando gravações normais são rejeitadas. Por
exemplo, o corte inline do stream anexado a `XADD` não consegue liberar memória quando o Redis
rejeita toda a gravação com OOM. Teste a limpeza independente sob essa falha real, bem como com
entradas pendentes, backlog não lido, múltiplos consumidores e criação de consumidores entre a
observação e a execução. Um indicador de capacidade deve ler o orçamento de gravação e preservar a
falha até que o trabalho útil seja retomado.

Registre transições de estado e resumos limitados de trabalho, não cada consulta bem-sucedida.
Exiba o modo somente de observação e a limpeza bloqueada como prontidão degradada, com o motivo
pelo qual os dados foram retidos. Mantenha a manutenção separada dos artefatos imutáveis da aplicação
quando alterar a política operacional não puder modificar a implementação registrada de um experimento.
Documente também os próprios limites de retenção do produtor; uma proteção de manutenção não pode
prometer garantias mais fortes do que todo o pipeline.

## Um único contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics` ou de
`@omnitron-dev/titan/diagnostics` em uma aplicação Titan autônoma.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e solução opcional.
- `DiagnosticEvent`: uma constatação somada a `eventId`, carimbo de data/hora, origem, estado
  emitido/resolvido e identificadores opcionais de correlação/recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo de enfileiramento/duplicação ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos de causas aninhadas, incluindo
  `AggregateError` e códigos de driver de banco de dados. `describeError(error, 0, sensitiveValues)`
  também oculta valores de credenciais fornecidos antes de truncar mensagens ou causas aninhadas;
  use-o quando um erro de subprocesso puder incluir credenciais como argumentos posicionais.
- `sanitizeDiagnostic`: valida o contrato, mantém apenas os campos permitidos, oculta formas comuns
  de credenciais e limita texto/evidências antes da entrega.

Envie apenas fatos operacionais. A ocultação de credenciais é uma defesa, não permissão para
incluir corpos de requisição, dados pessoais, literais SQL ou metadados arbitrários. Rastreamentos
de pilha brutos, cabeçalhos e objetos de payload não são encaminhados pelo adaptador.

## Adaptador opcional de notificações do Titan {#optional-titan-notification-adapter}

As integrações específicas de mensageiros ficam deliberadamente separadas. A ponte universal
usa um transporte `titan-notifications` configurado, com sua fila, política de novas tentativas e
DLQ. Ela não cria um mecanismo de entrega concorrente e não envia nada até ser explicitamente
conectada e invocada.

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
`diagnostics.operational`; eventos críticos/de erro solicitam prioridade urgente/alta.
A deduplicação usa a identidade e a transição do evento com uma janela de transporte de 24 horas.
Reutilize a mesma identidade nas novas tentativas. Entregas fora dessa janela podem duplicar, e os
receptores devem permanecer idempotentes. Um recibo de enfileiramento confirma apenas o recebimento
pelo broker. A confirmação do consumidor, as novas tentativas e o tratamento de DLQ determinam a
entrega subsequente; não se reivindica nenhuma garantia ponta a ponta de entrega exatamente única.

`DiagnosticDeliveryError` significa ausência de consumidor ou publicação não confirmada. Um
stream com falha rejeita toda a distribuição (fan-out), mesmo que outros streams a tenham aceito.
Tente novamente com a mesma identidade de evento: os streams confirmados deduplicam a nova tentativa,
enquanto os streams com falha podem aceitá-la. Falhas do Redis e confirmações inválidas nunca contam
como duplicatas. As causas de transporte são mantidas com ocultação de credenciais, incluindo quando
um observador de erros falha junto com a publicação. Isso permite que um produtor durável existente
mantenha seu registro pendente até que todos os streams correspondentes confirmem o evento.

Chaves de deduplicação explícitas preservam a pontuação por meio de codificação percentual
(percent-encoding). Durante uma atualização, chaves anteriormente alteradas por substituição com
sublinhado iniciam uma nova janela de deduplicação no broker. A idempotência do consumidor deve
cobrir novas tentativas que cruzem esse limite de implantação.

## Conecte a outbox de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de
`monitoring.alertSink` para o contrato compartilhado. Chame-o a partir do método exposto
configurado como seu destino de alertas. Ele preserva identidades estáveis entre novas tentativas e
produz identidades de evento separadas para disparo e resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

A outbox de alertas atualmente entrega transições de alertas críticos para os destinos
configurados. Este adaptador não encaminha automaticamente todas as linhas de log ou constatações
de execução. Seu carimbo de data/hora registra o recebimento no adaptador; a identidade original do
alerta permanece disponível para correlação. Roteamento para mensageiros, credenciais, política de
destinatários e escalonamento são responsabilidades do consumidor, adicionadas separadamente.

## Lista de verificação para injeção de falhas {#failure-injection-checklist}

Teste acesso negado, banco de dados inacessível, falha de rollback, ausência de consumidor de
alertas, handler de eventos rejeitado e recuperação após cada falha transitória. Verifique a causa
original, o estado de saúde e o código de saída e, em seguida, confirme que novas tentativas não
repetem efeitos já confirmados. As [garantias de migração](migrations.md) descrevem os limites de
transação e checksum usados por todas as camadas do framework.


## Esgotamento de armazenamento e propriedade de execução {#storage-exhaustion-and-execution-ownership}

Uma gravação de estado em segundo plano com falha é observada imediatamente e retida pelo
proprietário residente. Ela não se transforma em uma rejeição de promise não tratada. Snapshots
do proprietário relatam gravações pendentes, contagem de gravações com falha e o erro atual de
persistência; `execution.state-persistence` disponibiliza a mesma constatação na saúde da CLI e do
Console. Um snapshot **completo** ou uma limpeza bem-sucedida posteriormente pode recuperar a
durabilidade do estado atual. Até lá, o flush de estado do proprietário é rejeitado e o encerramento
limpo não pode ser certificado.

O indicador de saúde `log-sinks` relata falhas de destino do backend e lacunas de bytes.
`execution.log-sinks` relata a evidência equivalente do proprietário residente. Journals saudáveis
continuam recebendo registros quando outro destino está cheio. Gravações posteriores bem-sucedidas
não apagam bytes anteriores não confirmados ou descartados, e o texto de erro de transportes
personalizados é excluído da resposta de saúde. Inspecione a capacidade dos destinos e os journals
retidos antes de afirmar a completude histórica.

Um código de saída zero do backend por si só não comprova um encerramento intencional da plataforma.
Quando o proprietário não está mais em execução, o supervisor exige um recibo `clean:true`
correspondente ao PID do proprietário observado e à inicialização atual do host antes de encerrar
como parado. Um recibo sujo, ausente ou desatualizado mantém o guardian bloqueado com um motivo de
reconciliação; ele nunca inicia outro proprietário sobre processos de aplicação remanescentes. Se o
próprio arquivo de estado do supervisor não puder ser gravado, seu status privado retém essa falha
de persistência em memória.

Em masters gerenciados com `storageRoots` virtuais, `ControllerMetricsStorage`
protege as reservas do host adiando gravações de métricas no PostgreSQL abaixo do limite de
reserva `1/16` (mantendo ativas as varreduras de retenção) e limitando gauges periódicos repetidos
(`sampledOut` vs `droppedSamples`; veja
[proteção de reserva em host virtual](./observability.md#virtual-host-reserve-protection)).
Agendadores em lote confiáveis apoiados por [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
lançam `StorageJournalFullError` (`reason: 'limit' | 'storage'`) quando a cota do journal
ou o limite de slots é atingido e reconciliam envios interrompidos via
`reconcile(id)` sem emitir novas reservas.
