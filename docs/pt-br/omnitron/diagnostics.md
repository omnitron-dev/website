---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnósticos operacionais"
description: "Interprete uma ocorrência diagnóstica, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Diagnósticos operacionais {#operational-diagnostics}

Um diagnóstico deve indicar o que falhou, o que foi observado e o que pode restaurar o serviço. O Omnitron usa o mesmo contrato de ocorrência diagnóstica em comandos, na integridade do runtime e nos adaptadores de notificação. Registrar não significa recuperar, e a aceitação pelo broker não significa que uma pessoa recebeu a mensagem.

`doctor` verifica todo o esquema interno do banco de dados, incluindo a tabela `metrics_samples` do Titan. A checagem de tipos padrão dos testes verifica se a lista de tabelas obrigatórias cobre tanto as tabelas herdadas dos módulos quanto as tabelas próprias do Omnitron. Uma tabela de métricas ausente é uma ocorrência de banco de dados, não um gráfico vazio e saudável.

## Investigue uma falha {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

O diagnóstico de nós do Console exibe os mesmos indicadores de integridade que a CLI. O indicador `runtime-diagnostics` retém falhas de runtime não resolvidas. Expanda **Evidências e recuperação** para ver as causas, a contagem de ocorrências e os próximos passos; o link de log preserva o nó selecionado. Trocar de nó limpa imediatamente as leituras do nó anterior. A caixa de diálogo exibe o estado de carregamento até que o nó selecionado responda, e uma requisição mais antiga não pode substituir uma verificação mais recente.

| Fronteira de falha | Evidência e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização geram diagnósticos estruturados e com dados sensíveis ocultados |
| Tarefas agendadas | Limpeza de sessão, métricas, avaliação de alertas, heartbeat da frota, rotação de logs e replicação mantêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Migrações com falha, registro ausente no agendador, telemetria, traces e eleição de líder permanecem visíveis na integridade |
| Banco de dados | Rejeição de consultas, causas aninhadas, códigos do driver, falhas de transação/rollback e integridade de migrações permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas em observadores comuns e curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a integridade sem reenviar mensagens já entregues |
| Entrega de alertas | A outbox de alertas existente retém transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue entre publicação em fila, duplicada, consumidor indisponível e publicação com falha |

A integridade do runtime é uma projeção limitada deste processo do daemon, não um segundo armazenamento persistente de eventos. Ela mantém no máximo 100 códigos de diagnóstico ativos e conta as repetições. O log do daemon é o registro persistente. Registros descartados são reportados como perda de cobertura da projeção; reiniciar limpa o estado local do processo, não o log. Falhas não tratadas não são declaradas recuperadas automaticamente. Tarefas periódicas limpam sua própria ocorrência somente após a próxima execução bem-sucedida.

O limite emergencial de stderr usa gravações síncronas nativas. Um disco cheio, um pipe fechado ou um descritor sem permissão de gravação não pode emitir um erro de stream não tratado e encerrar o proprietário enquanto ele está reportando outra falha. Gravações com falha mantêm sua contagem, o último erro e o carimbo de data/hora na integridade `runtime-diagnostics`, mesmo após a resolução da ocorrência original. Esses registros permanecem em memória limitada; a indisponibilidade de armazenamento significa que eles não são gravados de forma durável. A próxima tentativa de saída bem-sucedida limpa o erro de saída atual, enquanto a contagem de falhas permanece. A integridade do sink do logger do Titan e o diário durável de logs reportam suas próprias falhas assíncronas e confirmações de commit; aceitar uma chamada de log não comprova persistência.

O monitor de processos observa exceções sem substituir a política de encerramento do Titan. Uma exceção fatal não se torna segura apenas por ser registrada no log. Um status saudável também não comprova a corretude da aplicação: registre verificações de integridade de domínio e monitore sua cobertura. Daemons mais antigos sem o indicador de runtime aparecem como cobertura não examinada no `doctor`.

## Um host em execução com disco com falha {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a requisições após perder um lado de um espelho de dois discos. O disco restante atende leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação de integridade de aplicação bem-sucedida não consegue dizer quantas cópias dos dados restam.

Cada daemon Linux lê seu próprio inventário de armazenamento do kernel no intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação do operador |
| --- | --- |
| `md0` reporta `degraded=1` e um dos dois membros em sincronia | O espelho perdeu redundância. |
| `nvme1` reporta `state=dead` | O Linux não consegue mais usar essa controladora. |
| `nvme1n1` reporta `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que reportou o problema. Com acesso de leitura do sistema, **Inspecionar armazenamento** leva você diretamente à aba **Armazenamento** daquele host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha do kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para distinguir uma unidade com defeito de problemas no slot, na controladora ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não podem confirmar recuperação. Assim que o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega transições críticas por meio do sink de alertas configurado. O controlador exibe o incidente quando o nó é sincronizado. Atualize o controlador primeiro e, em seguida, os nós monitorados. Daemons mais antigos podem reportar espaço livre sem reportar a integridade do hardware.

## Processo, integridade e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console exibem o ciclo de vida do processo separadamente da integridade da aplicação. **Em execução** significa que os processos esperados foram observados online; isso não comprova que suas verificações de domínio passaram. **Saudável**, **Aviso de integridade**, **Não saudável** e **Integridade desconhecida** descrevem essas verificações. Uma aplicação interrompida de forma deliberada apresenta integridade **Não em execução**, em vez de simular um erro de checagem.

O detalhamento da stack mantém a aplicação, o nó físico e as verificações em estado de aviso ou erro. Uma réplica saudável não pode ocultar uma réplica não observada em outro nó. Medições ausentes e leituras com falha no proprietário ou no nó permanecem como desconhecidas. Leitores locais simultâneos de stack compartilham uma única observação do proprietário, e um processo substituído durante essa leitura não pode herdar a integridade do processo anterior. A CLI e o Console usam a mesma leitura por meio de `stackHealthReading` e `healthLabel` de `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Pré-requisitos de inicialização** (`stack diagnose`) é uma verificação prévia separada e somente leitura: explica o que a inicialização exigiria ou alteraria. Ela não inicia aplicações e não consegue estabelecer a integridade de uma execução futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico de stack do Console inspecionam a autoridade de provisionamento antes de verificar serviços inferidos. Para propriedade de infraestrutura `controller` e `external`, **Propriedade da infraestrutura** explica quem detém o provisionamento e as migrações, e **Conexões da aplicação** permanece **desconhecidas** até que a acessibilidade do endpoint, as credenciais e o esquema tenham sido efetivamente verificados. O nó não cria bancos de dados nem contêineres substitutos para deixar essa leitura verde. Declarações de infraestrutura conflitantes ou uma vinculação de origem do controlador ausente bloqueiam o diagnóstico com um motivo de configuração. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnósticos**. Ambos usam a mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível via SSH e uma sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e de release reportam **Inventário observado** ou **Inventário indisponível**. A segunda opção significa que o controlador não conseguiu ler a propriedade da aplicação; isso não comprova que o host ou o transporte estejam offline. A topologia preserva esse nó como **desconhecido**, e `stack status` reporta seu inventário como **não observado**. Use o diagnóstico do nó para distinguir falha de conexão de um proprietário de processo indisponível; a replicação pode continuar ativa enquanto o inventário da aplicação estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat desatualizado | A acessibilidade atual é desconhecida; um ping bem-sucedido antigo não representa a integridade atual |
| Recuperando atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo reporta confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou nos últimos 60 segundos |
| Falha na replicação | Inspecione o erro reportado de leitura, ingestão ou confirmação; as entradas enfileiradas permanecem pendentes |
| Replicação desconhecida | Nenhuma conexão autenticada recente ou leitura atualizada de replicação está disponível |

O master normalmente faz pull a cada 15 segundos. **Sincronizado** significa uma fila vazia. **Em dia** exige tanto uma confirmação recente quanto uma entrada pendente mais antiga com menos de 60 segundos. Uma confirmação recente por si só não comprova isso: um grande acúmulo antigo ainda pode estar recuperando o atraso. Nós mais antigos sem evidência da idade da fila exibem **entrega ativa, idade da fila indisponível**, em vez de um estado verde de sincronia. O detalhe do diagnóstico inclui `oldestPendingAgeMs`, `lastSyncAgeMs` local do nó (para evitar dessincronização de relógio) e `deliveryRatePerSecond` em uma janela móvel de 60 segundos, incluindo tempo ocioso. Apenas linhas recém-confirmadas contribuem; confirmações duplicadas não atualizam o progresso. Falhas de leitura no banco de dados se propagam como indisponíveis, nunca como uma fila vazia. O campo legado `connected` do slave representa seu canal opcional de push e não é evidência sobre a replicação conduzida pelo master. Uma requisição de status com falha é exibida como **indisponível**, com seu motivo.

O relay opcional de telemetria tem sua própria observação explícita, interpretada de forma idêntica pela CLI e pelo Console por meio de `relayReading(data)` de `@omnitron-dev/omnitron/relay-reading`. Um controlador que usa um agregador de banco de dados local reporta **banco de dados local** sem exigir um transporte remoto. Um relay parado, destino ausente, falha de transporte ou entradas descartadas permanecem visíveis. Workers reportam **não aplicável** porque seus logs e métricas usam a outbox durável de replicação; inspecione acima as evidências de confirmação dela. Esta é uma resposta explícita do nó, nunca uma inferência a partir de um erro de serviço ausente. Nós mais antigos sem esse contrato, autenticação com falha e leituras com falha permanecem como **indisponível** com um motivo, sem contadores fictícios de perda zero.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Eventos de desconexão do Netron e falhas de heartbeat acionam reconexão com backoff de 5 segundos a 2 minutos. A limpeza do peer e do túnel SSH ocorre de forma independente e tem um prazo combinado de cinco segundos, para que um fechamento travado não desabilite as tentativas. Uma conexão substituta se autentica novamente. `authenticated` só passa a ser verdadeiro depois que esse peer aceita a credencial de serviço e é redefinido na desconexão. Respostas do peer antigo não podem sobrescrever seu estado nem confirmar novo trabalho. Operações RPC não são reexecutadas implicitamente; apenas operações explicitamente retentáveis e idempotentes optam por novas tentativas.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses carimbos de data/hora descrevem observações, não garantias entre verificações periódicas. O Console atualiza uma caixa de diálogo de diagnóstico aberta a cada cinco segundos e pausa as requisições enquanto estiver oculto ou ocupado.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas via `script` declaram `readiness` em sua entrada de
ecossistema. Sem isso, elas permanecem como `degraded` com
`readiness_not_configured`: apenas `online` não comprova prontidão. Aplicações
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

Reporte **após trabalho real concluído**, não em um temporizador independente
desse trabalho:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Falhas devem publicar `unhealthy` com verificações com falha nomeadas e uma
dica de recuperação. Um relatório inicial `degraded` pode explicar que o primeiro
ciclo ainda está pendente. Aguarde cada escrita; o helper substitui atomicamente
um arquivo com modo 0600. Ele é um no-op fora do supervisor quando nenhum caminho
de relatório está configurado. Não existe heartbeat saudável automático. Defina
o limite de atualidade para cobrir o trabalho real mais seu intervalo normal de
ociosidade; um relatório ausente, desatualizado, malformado ou com carimbo no
futuro reprova a prontidão.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da
aplicação) e um novo `OMNITRON_RUN_ID` a cada inicialização clássica. Wrappers
devem herdar essas variáveis. Um relatório de uma inicialização anterior é
rejeitado. Outras linguagens podem publicar atomicamente o mesmo contrato JSON
em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o tempo Unix em milissegundos no momento da conclusão; use o
horário real, não este exemplo. Os relatórios aceitam de 1 a 32 verificações
nomeadas e no máximo 64 KiB. Links simbólicos e arquivos especiais são recusados.
Uma falha geral não pode ser ocultada por verificações aprovadas. Workers com
bootstrap usam o hook de saúde do Titan em vez de arquivos de heartbeat.

As medições são orientadas à demanda pelos leitores de saúde. Leituras
concorrentes compartilham uma sonda; os resultados ficam em cache por
`intervalMs` (5 segundos por padrão). Uma alteração de configuração ou uma nova
inicialização invalida esse cache. Transições de estado geram eventos
`application.readiness.changed` no log do daemon. O comando `health` da CLI, as
sondas `health-check` declaradas e o Console usam essas mesmas medições. Depois
de adicionar uma declaração de heartbeat, reinicie o respectivo worker para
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
definições. Uma reinicialização controlada do daemon ativa essa configuração.
Curingas e injeção de heartbeat são recusados. Trata-se de um fallback quando a
aplicação não possui declaração de prontidão; uma declaração pertencente à
própria aplicação tem precedência. A saúde de domínio nativa é sempre
preservada. Uma nova release da aplicação deve declarar seu próprio contrato,
permitindo que esse fallback do operador seja removido durante o rollout normal.

## Estado de contêineres e intenção da stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Os contêineres
de uma stack local habilitada ou em execução são obrigatórios: contêineres
ausentes ou parados reprovam a verificação de saúde. Healthchecks em estado não
saudável ou em inicialização permanecem visíveis. Um contêiner encerrado de
forma limpa pertencente a uma stack local conhecida e desabilitada é reportado
como intencionalmente inativo; seu antigo healthcheck com falha não é tratado
como uma falha atual. Isso nunca inicia, remove nem recria contêineres. Um
contêiner parado omitido do **inventário atual do reconciliador** de sua stack
ativa é reportado como descontinuado. Apenas o nome da stack correspondente não
comprova descontinuação. Um contêiner descontinuado ainda em execução permanece
como aviso, e contêineres obrigatórios ausentes continuam falhando.

Propriedade desconhecida é um aviso, não prova de que um contêiner é
desnecessário. Configuração não carregada, stacks não registradas e falhas na
leitura do estado desejado permanecem explícitas. Inspecione a configuração do
projeto, a inicialização da stack e os logs dos contêineres antes de alterar a
intenção. A indisponibilidade do Docker reprova o indicador mesmo quando um
estado em cache do reconciliador indicava prontidão. Todos os motivos de falha
simultâneos são preservados.

## Prontidão de domínio {#domain-readiness}

Estado do processo e prontidão respondem a perguntas diferentes. `online`
significa que o processo supervisionado está em execução. Um worker com um event
loop funcionando ainda pode ser incapaz de gravar dados ou concluir sua operação
de negócio.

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
Retorne essas informações em `checks[].message`; um objeto privado `details` não
é encaminhado como verificações de diagnóstico. O daemon prefixa os nomes da
aplicação e do processo e leva as mesmas mensagens para `omnitron health <app>`
e para a visualização de saúde da aplicação no Console.

- Verifique o trabalho concluído com sucesso e a atualidade dos dados, não
  apenas a conectividade. O Redis pode responder a `PING` enquanto rejeita
  escritas com OOM; um coletor pode receber eventos sem confirmar nenhum deles.
- Contabilize todos os streams obrigatórios. Resultados ausentes, ciclos
  desatualizados e respostas ilegíveis não podem se tornar saudáveis por meio
  de uma lista vazia ou de um status padrão.
- Preserve o veredito de falha de um worker ao adaptar um formato de saúde mais
  antigo. Não o promova a saudável porque o adaptador não consegue identificar
  a causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan.
  Inclua a identidade do recurso e as evidências, suprima verificações
  saudáveis sem alteração e evite segredos e payloads brutos de requisição.
- Restaure o estado saudável apenas depois que o trabalho obrigatório for
  concluído com sucesso. Reconectar uma fonte pode deixar uma janela de dados
  incompleta por vários minutos; mantenha essa explicação até que a janela
  esteja utilizável. Não apague evidências de falha nem invente dados ausentes.

Para verificar tabelas, colunas e chaves estrangeiras obrigatórias do PostgreSQL
durante a inicialização sem incluir o runtime do daemon do Omnitron, importe o
verificador de esquema independente de `@omnitron-dev/omnitron/readiness`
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

Para experimentos registrados, coloque os adaptadores de diagnóstico fora dos
artefatos imutáveis do worker. Verifique os artefatos fixados antes e depois da
ativação e reinicie apenas o worker afetado. A recuperação operacional não deve
criar silenciosamente uma nova implementação sob uma identidade de experimento
existente.

## Supervisione a manutenção com o mesmo contrato de saúde {#supervise-maintenance-with-the-same-health-contract}

Declare a manutenção de infraestrutura como uma aplicação de ecossistema quando
ela precisar de um ciclo de vida independente. Use o Titan Scheduler para
intervalos, prevenção de sobreposição e encerramento. Retorne verificações
nomeadas por meio de `onHealthCheck`, para que a CLI e o Console reportem a
mesma política, a última tentativa concluída, a capacidade das dependências e a
ação de recuperação. Apenas um disparo do agendador não comprova que sua
operação foi bem-sucedida.

Para um pipeline de streams duráveis, uma política de limpeza segura precisa
tanto de um limite de idade quanto da confirmação de todos os grupos de
consumidores. Inspecione as posições dos grupos e as entradas pendentes de forma
atômica junto à remoção; um limite calculado em uma observação anterior já pode
estar desatualizado. Recuse a limpeza quando o consumidor de journal obrigatório
estiver ausente. Limite o trabalho por ciclo e tente novamente recalculando o
limite após uma resposta perdida. Defina componentes de manutenção reutilizáveis
em modo de observação por padrão; torne a remoção ativa uma política explícita de
implantação.

A recuperação de capacidade precisa continuar possível quando escritas normais
são rejeitadas. Por exemplo, o truncamento inline de stream acoplado a `XADD`
não consegue liberar memória quando o Redis rejeita toda a escrita com OOM.
Teste a limpeza independente sob essa falha real, além de entradas pendentes,
backlog não lido, múltiplos consumidores e criação de consumidores entre a
observação e a execução. Um indicador de capacidade deve ler o orçamento de
escrita e preservar a falha até que o trabalho útil seja retomado.

Registre em log transições de estado e resumos limitados de trabalho, não cada
verificação bem-sucedida. Exiba o modo somente observação e a limpeza bloqueada
como prontidão degradada, com o motivo pelo qual os dados foram retidos.
Mantenha a manutenção separada de artefatos imutáveis da aplicação quando uma
mudança de política operacional não puder alterar a implementação registrada de
um experimento. Documente também os limites de retenção do próprio produtor; uma
proteção de manutenção não pode prometer garantias mais fortes do que o pipeline
inteiro.

## Um contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics`, ou de
`@omnitron-dev/titan/diagnostics` em uma aplicação Titan independente.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e recomendação opcional.
- `DiagnosticEvent`: um achado mais `eventId`, carimbo de data/hora, origem,
  estado disparado/resolvido e identificadores opcionais de correlação ou
  recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo de enfileirado/duplicado ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos de causas
  aninhadas, incluindo `AggregateError` e códigos de drivers de banco de dados.
  `describeError(error, 0, sensitiveValues)` também oculta os valores de
  credenciais fornecidos antes de truncar mensagens ou causas aninhadas; use-o
  quando o erro de um subprocesso puder incluir credenciais como argumentos
  posicionais.
- `sanitizeDiagnostic`: valida o contrato, aplica uma lista de permissão aos
  campos, oculta formatos comuns de credenciais e limita texto e evidências
  antes da entrega.

Envie apenas fatos operacionais. A ocultação de credenciais é uma camada de
defesa, não permissão para incluir corpos de requisição, dados pessoais,
literais SQL ou metadados arbitrários. Stacks brutas, cabeçalhos e objetos de
payload não são encaminhados pelo adaptador.

## Adaptador opcional de notificações do Titan {#optional-titan-notification-adapter}

Integrações específicas de mensageiros são deliberadamente separadas. A ponte
universal utiliza um transporte `titan-notifications` configurado, com sua fila,
política de novas tentativas e DLQ. Ela não cria nenhum mecanismo concorrente de
entrega e não envia nada até ser explicitamente conectada e invocada.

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
`diagnostics.operational`; eventos críticos ou de erro solicitam prioridade
urgente ou alta. A deduplicação usa a identidade do evento e a transição com uma
janela de transporte de 24 horas. Reutilize a mesma identidade entre novas
tentativas. Entregas fora dessa janela podem duplicar, e os receptores devem
permanecer idempotentes. Um recibo de enfileiramento confirma apenas o broker. A
confirmação do consumidor, as novas tentativas e o tratamento de DLQ determinam
a entrega subsequente; não há garantia de entrega exatamente uma vez de ponta a
ponta.

`DiagnosticDeliveryError` significa ausência de consumidor ou publicação não
confirmada. Um stream com falha rejeita todo o fan-out, mesmo que outros streams
o tenham aceitado. Tente novamente com a mesma identidade de evento: streams
confirmados deduplicam a nova tentativa, enquanto streams com falha podem
aceitá-la. Falhas do Redis e confirmações inválidas nunca contam como
duplicatas. As causas do transporte são preservadas com ocultação de
credenciais, incluindo um observador de erro que falhe junto com a publicação.
Isso permite que um produtor durável existente mantenha seu registro pendente
até que todos os streams correspondentes confirmem o evento.

Chaves explícitas de deduplicação preservam pontuação por meio de percent
encoding. Durante uma atualização, chaves anteriormente alteradas pela
substituição por sublinhado iniciam uma nova janela de deduplicação no broker.
A idempotência do consumidor deve cobrir novas tentativas que cruzem esse limite
de implantação.

## Conecte a outbox de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de
`monitoring.alertSink` para o contrato compartilhado. Chame-o a partir do
método exposto configurado como seu sink de alertas. Ele preserva identidades
estáveis entre novas tentativas e produz identidades de evento separadas para
disparo e resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Atualmente, a outbox de alertas entrega transições de alertas críticos para os
sinks configurados. Este adaptador não encaminha automaticamente todas as linhas
de log nem todos os achados de runtime. Seu carimbo de data/hora registra o
recebimento no adaptador; a identidade original do alerta permanece disponível
para correlação. Roteamento de mensageiros, credenciais, política de
destinatários e escalonamento são responsabilidades do consumidor, a serem
adicionadas separadamente.

## Lista de verificação de injeção de falhas {#failure-injection-checklist}

Teste acesso negado, um banco de dados inacessível, uma falha de rollback, um
consumidor de alertas ausente, um manipulador de eventos rejeitado e a
recuperação após cada falha transitória. Verifique a causa original, o estado de
saúde e o código de saída e, em seguida, confirme que novas tentativas não
repetem efeitos já efetivados. [Garantias de migração](migrations.md) descreve
os limites de transação e de soma de verificação usados por todas as camadas do
framework.


## Esgotamento de armazenamento e propriedade da execução {#storage-exhaustion-and-execution-ownership}

Uma falha na gravação de estado em segundo plano é observada imediatamente e
retida pelo proprietário residente. Ela não se torna uma rejeição de promise não
tratada; os snapshots do proprietário informam as gravações pendentes, a contagem
de gravações com falha e o erro de persistência atual;
`execution.state-persistence` disponibiliza o mesmo diagnóstico na saúde da CLI
e do Console. Um snapshot **completo** ou uma limpeza posterior com sucesso pode
recuperar a durabilidade do estado atual. Até lá, o flush de estado do
proprietário é rejeitado e o encerramento limpo não pode ser certificado.

O indicador de saúde `log-sinks` relata falhas de destino no backend e lacunas
de bytes. `execution.log-sinks` relata a evidência equivalente do proprietário
residente. Os diários saudáveis continuam recebendo registros quando outro destino
está cheio. Gravações posteriores bem-sucedidas não apagam bytes anteriores não
confirmados ou descartados, e o texto de erro de transporte personalizado é
excluído da resposta de saúde. Inspecione a capacidade dos sinks e os diários
retidos antes de afirmar que o histórico está completo.

Um código de saída zero do backend, por si só, não comprova um encerramento
intencional da plataforma. Quando o proprietário não está mais em execução, o
supervisor exige um recibo `clean:true` correspondente ao PID do proprietário
observado e à inicialização atual do host antes de sair com o estado parado. Um
recibo sujo, ausente ou obsoleto mantém o guardian bloqueado com um motivo de
reconciliação; ele nunca inicia outro proprietário sobre processos de aplicação
remanescentes. Se o próprio arquivo de estado do supervisor não puder ser
gravado, seu status privado retém essa falha de persistência em memória.
