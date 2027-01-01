---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnóstico operacional"
description: "Interprete um achado de diagnóstico, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Diagnóstico operacional {#operational-diagnostics}

Um diagnóstico deve informar o que falhou, o que foi observado e o que pode
restaurar o serviço. O Omnitron usa o mesmo contrato de achados em comandos,
integridade do runtime e adaptadores de notificação. Capturar não significa
recuperação, e o aceite pelo broker não significa que uma pessoa recebeu a
mensagem.

`doctor` verifica o esquema completo do banco de dados interno, incluindo a
tabela `metrics_samples` do Titan. A verificação normal de tipos nos testes
confirma que a lista de tabelas obrigatórias cobre tanto as tabelas herdadas de
módulos quanto as tabelas próprias do Omnitron. Uma tabela de métricas ausente
é um achado de banco de dados, não um gráfico vazio saudável.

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

`doctor --volumes-only` inspeciona volumes montados no host sob demanda
(agrupando por fingerprint do socket, dispositivo e ID do sistema de arquivos,
e sinalizando `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` e `infra.health-probe`), enquanto
`--compare-volumes <file>` compara um snapshot de volumes salvo
(`infra.volume-comparison`).

Os diagnósticos de nó no Console exibem os mesmos indicadores de integridade
que a CLI. O indicador `runtime-diagnostics` retém falhas de runtime não
resolvidas. Expanda **Evidências e recuperação** para ver causas, contagens de
ocorrências e próximos passos; o link de logs preserva o nó selecionado. Ao
trocar de nó, as leituras do nó anterior são limpas imediatamente. O diálogo
exibe um estado de carregamento até que o nó selecionado responda, e uma
requisição mais antiga não pode substituir uma verificação mais recente.

| Fronteira de falha | Evidência e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização produzem diagnósticos estruturados com dados sensíveis ocultados |
| Trabalho agendado | Limpeza de sessões, métricas, avaliação de alertas, heartbeat da frota, rotação de logs e replicação retêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Migrações com falha, ausência de registro no agendador, telemetria, traces e eleição de líder permanecem visíveis na integridade |
| Banco de dados | Rejeição de consulta, causas aninhadas, códigos do driver, falhas de transação/rollback e integridade de migração permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas regulares e com curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a integridade sem reenviar mensagens já entregues |
| Entrega de alertas | O outbox de alertas existente retém transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue publicações enfileiradas, duplicadas, com consumidor indisponível e com falha |

A integridade do runtime é uma projeção limitada deste processo do daemon, não
um segundo armazenamento persistente de eventos. Ela mantém no máximo 100
códigos de diagnóstico ativos e contabiliza repetições. O log do daemon é o
registro persistente. Registros descartados são relatados como perda de
cobertura da projeção; reiniciar limpa o estado local do processo, não o log.
Falhas não tratadas não são declaradas recuperadas automaticamente. Tarefas
periódicas limpam o próprio achado somente após a próxima execução
bem-sucedida.

A fronteira de emergência de stderr usa escritas síncronas nativas. Um disco
cheio, um pipe fechado ou um descritor sem permissão de escrita não pode emitir
um erro de stream não tratado e encerrar o proprietário enquanto ele relata
outra falha. Escritas com falha retêm sua contagem, o último erro e o timestamp
na integridade de `runtime-diagnostics`, mesmo após a resolução do achado
original. Esses registros permanecem em memória limitada; armazenamento
indisponível significa que eles não são gravados de forma durável. A próxima
tentativa de saída bem-sucedida limpa o erro de saída atual, enquanto a
contagem de falhas permanece. A integridade do sink do logger do Titan e o
diário durável de logs relatam suas próprias falhas assíncronas e confirmações
de commit; aceitar uma chamada de log não prova persistência.

O monitor de processo observa exceções sem substituir a política de encerramento
do Titan. Registrar uma exceção fatal em log não a torna segura. Um status
saudável também não prova a correção da aplicação: registre verificações de
integridade de domínio e monitore sua cobertura. Daemons mais antigos sem o
indicador de runtime aparecem como cobertura não examinada em `doctor`.

## Um host em execução com disco com falha {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a requisições depois de perder um lado de um espelho de dois discos. O disco restante atende leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação bem-sucedida de integridade da aplicação não diz quantas cópias dos dados permanecem.

Cada daemon Linux lê seu próprio inventário de armazenamento do kernel no intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação do operador |
| --- | --- |
| `md0` relata `degraded=1` e um de dois membros em sincronia | O espelho perdeu redundância. |
| `nvme1` relata `state=dead` | O Linux não consegue mais usar esse controlador. |
| `nvme1n1` relata `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que está relatando o problema. Com acesso de leitura ao sistema, **Inspecionar armazenamento** leva você diretamente à aba **Armazenamento** desse host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha do kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para distinguir uma unidade com falha de problemas no slot, no controlador ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não podem confirmar recuperação. Assim que o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega transições críticas pelo seu sink de alertas configurado. O controlador exibe o incidente quando o nó sincroniza. Atualize o controlador primeiro e, em seguida, os nós monitorados. Daemons mais antigos podem relatar espaço livre sem relatar a integridade do hardware.

## Processo, integridade e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console mostram o ciclo de vida dos processos
separadamente da integridade da aplicação. **Em execução** significa que os
processos esperados foram observados online; isso não prova que suas
verificações de domínio passaram. **Saudável**, **Aviso de integridade**,
**Não saudável** e **Integridade desconhecida** descrevem essas verificações.
Uma aplicação parada deliberadamente tem integridade **Não está em execução**,
em vez de uma falha de sonda sintética.

Os detalhes da stack preservam a aplicação, o nó físico e as verificações com
falha ou aviso. Uma réplica saudável não pode ocultar uma réplica não observada
em outro nó. Medições ausentes e leituras com falha do proprietário/nó
permanecem desconhecidas. Leitores locais concorrentes da stack compartilham uma
única observação do proprietário, e um processo substituído durante essa
leitura não pode herdar a integridade do processo anterior. A CLI e o Console
usam a mesma leitura por meio de `stackHealthReading` e `healthLabel` de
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
separada e somente leitura: ela explica o que iniciar a stack exigiria ou
alteraria. Ela não inicia aplicações e não pode estabelecer a integridade de
uma execução futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico da stack no Console
inspecionam a autoridade de provisionamento antes de verificar serviços
inferidos. Para propriedade de infraestrutura `controller` e `external`,
**Propriedade da infraestrutura** explica quem é responsável por
provisionamento/migrações e **Conexões da aplicação** permanecem **desconhecidas**
até que a acessibilidade do endpoint, as credenciais e o esquema tenham sido de
fato verificados. O nó não cria bancos de dados ou contêineres substitutos para
deixar essa leitura verde. Declarações de infraestrutura conflitantes ou um
vínculo ausente com a origem do controlador bloqueiam o diagnóstico com um
motivo de configuração. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnósticos**. Ambos usam a
mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível por SSH e uma
sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e de release informam **Inventário observado** ou **Inventário indisponível**.
O segundo caso significa que o controlador não conseguiu ler a propriedade das aplicações; isso não
prova que o host ou o transporte estejam offline. A topologia preserva esse nó como
**desconhecido**, e `stack status` informa seu inventário como **não observado**. Use os
diagnósticos do nó para distinguir uma falha de conexão de um proprietário de processo
indisponível; a replicação pode permanecer ativa enquanto o inventário de aplicações estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat desatualizado | A alcançabilidade atual é desconhecida; um ping bem-sucedido antigo não representa a saúde atual |
| Recuperando o atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo reporta confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou nos últimos 60 segundos |
| Replicação com falha | Inspecione o erro informado de leitura, ingestão ou confirmação; as entradas enfileiradas permanecem pendentes |
| Replicação desconhecida | Não há conexão autenticada recente nem leitura atualizada da replicação disponível |

O master normalmente faz pull a cada 15 segundos. **Sincronizado** significa fila vazia.
**Acompanhando** exige tanto uma confirmação recente quanto uma entrada pendente mais antiga
com menos de 60 segundos. Uma confirmação recente por si só não comprova isso: um grande acúmulo
antigo ainda pode estar recuperando o atraso. Nós mais antigos sem evidência de idade da fila exibem
**entrega ativa, idade da fila indisponível**, em vez de um estado verde de sincronização.
O detalhe do diagnóstico inclui `oldestPendingAgeMs`, `lastSyncAgeMs` local do nó
(para evitar dessincronia de relógio) e `deliveryRatePerSecond` em uma janela móvel de 60 segundos,
incluindo o tempo ocioso. Apenas linhas recém-confirmadas contribuem; confirmações duplicadas
não atualizam o progresso. Falhas de leitura no banco de dados se propagam como
indisponíveis, nunca como uma fila vazia. O campo legado `connected` do slave
representa seu canal push opcional e não serve como evidência sobre a replicação
conduzida pelo master. Uma solicitação de status com falha é exibida como **indisponível**, com o respectivo motivo.

O relay opcional de telemetria tem sua própria observação explícita, interpretada
de forma idêntica pela CLI e pelo Console por meio de `relayReading(data)` de
`@omnitron-dev/omnitron/relay-reading`. Um controlador que usa um
agregador de banco de dados local informa **banco de dados local** sem exigir um transporte
remoto. Um relay parado, destino ausente, falha de transporte ou entradas descartadas
permanecem visíveis. Os workers informam **não aplicável** porque seus logs e
métricas usam o outbox durável de replicação; inspecione acima as evidências de confirmação
dele. Essa é uma resposta explícita do nó, nunca uma inferência a partir de um erro de serviço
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

Eventos de desconexão do Netron e falhas de heartbeat disparam a reconexão com backoff
de 5 segundos a 2 minutos. A limpeza do peer e do túnel SSH é executada de forma independente e
tem um prazo combinado de cinco segundos, para que um fechamento travado não desative as novas tentativas.
Uma conexão substituta se autentica novamente. `authenticated` só se torna verdadeiro
depois que esse peer aceita a credencial de serviço e é redefinido na desconexão. Respostas do peer antigo não podem
sobrescrever seu estado nem confirmar novos trabalhos. Operações RPC não são repetidas
implicitamente; apenas operações idempotentes explicitamente elegíveis para nova tentativa aderem ao retry.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses timestamps descrevem
observações, não garantias entre consultas. O Console atualiza um diálogo de diagnóstico
aberto a cada cinco segundos e pausa as requisições enquanto estiver oculto ou ocupado.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas via `script` declaram `readiness` em sua entrada de
ecosystem. Sem isso, permanecem como `degraded` com `readiness_not_configured`:
`online` por si só não comprova prontidão. Aplicações com bootstrap nativo usam
`hooks.onHealthCheck`; sondagens HTTP opcionais podem complementar esse veredito.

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

Uma sondagem HTTP exige o status esperado (200 por padrão), recusa redirecionamentos
e, opcionalmente, valida campos JSON exatos no nível raiz. Isso verifica um contrato
declarado, não todas as operações de negócio. Use `/` sem `expect` para um frontend;
use campos de domínio para um serviço. As respostas são limitadas a 64 KiB; os diagnósticos
nunca incluem corpos de resposta nem strings de consulta de URL. Credenciais na URL são recusadas.

Para um worker clássico em segundo plano, declare uma sondagem `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Reporte **após trabalho real concluído**, não em um temporizador independente desse trabalho:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Falhas devem publicar `unhealthy` com verificações nomeadas que falharam e uma dica de recuperação.
Um relatório inicial `degraded` pode explicar que o primeiro ciclo ainda está pendente.
Aguarde cada gravação; o helper substitui atomicamente um arquivo com permissão 0600. Ele não faz nada
fora do supervisor quando nenhum caminho de relatório está configurado. Não existe heartbeat
saudável automático. Defina o limite de atualidade para cobrir o trabalho real mais o intervalo ocioso
normal; um relatório ausente, desatualizado, malformado ou com timestamp futuro falha na verificação de prontidão.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da aplicação)
e um novo `OMNITRON_RUN_ID` para cada inicialização clássica. Wrappers devem herdar essas
variáveis. Um relatório de uma inicialização anterior é rejeitado. Outras linguagens podem
publicar atomicamente o mesmo contrato JSON em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o horário Unix em milissegundos no momento da conclusão; use o horário real,
não este exemplo. Os relatórios aceitam de 1 a 32 verificações nomeadas e no máximo 64 KiB. Links simbólicos
e arquivos especiais são recusados. Uma falha geral não pode ser ocultada por verificações aprovadas.
Workers com bootstrap usam o hook de saúde do Titan em vez de arquivos de heartbeat.

As medições são orientadas pela demanda dos leitores de saúde. Leituras concorrentes compartilham uma
sondagem; os resultados ficam em cache por `intervalMs` (padrão de 5 segundos). Uma alteração na
configuração ou uma nova inicialização invalida esse cache. Transições de estado geram eventos de log do daemon
`application.readiness.changed`. O comando `health` da CLI, as sondagens declaradas em
`health-check` e o Console usam essas mesmas medições. Depois de adicionar uma
declaração de heartbeat, reinicie o worker para receber as variáveis do canal.

### Releases imutáveis {#immutable-releases}

Um operador pode adicionar prontidão HTTP sem editar uma release instalada. No arquivo
`~/.omnitron/config.json` do nó, `applicationReadiness` mapeia nomes exatos e qualificados de aplicação
para o mesmo contrato de sondagem. Por exemplo:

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
definições. Uma reinicialização controlada do daemon ativa essa alteração. Curingas e injeção de heartbeat
são recusados. Esse recurso atua como fallback quando a aplicação não possui declaração de prontidão;
uma declaração pertencente à própria aplicação tem precedência. A saúde de domínio nativa
é sempre preservada. Uma nova release da aplicação deve declarar seu próprio
contrato, permitindo que esse fallback do operador seja removido durante o rollout normal.

## Estado de contêineres e intenção de stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Contêineres de uma
stack local habilitada ou em execução são obrigatórios: contêineres ausentes ou parados reprovam na verificação de
saúde. Healthchecks com status não saudável ou em inicialização permanecem visíveis. Um contêiner parado de forma limpa
de uma stack local conhecida e desabilitada é reportado como intencionalmente inativo;
seu antigo healthcheck com falha não é tratado como uma falha atual. Isso nunca
inicia, exclui ou recria contêineres. Um contêiner parado omitido do
**inventário atual do reconciliador** de sua stack ativa é reportado como descontinuado. Apenas a correspondência
do nome da stack não comprova a descontinuação. Um contêiner descontinuado ainda em execução
permanece como aviso, e contêineres obrigatórios ausentes continuam falhando.

Propriedade desconhecida é um aviso, não prova de que um contêiner é desnecessário.
Configuração não carregada, stacks não registradas e falhas na leitura do estado desejado permanecem
explícitas. Inspecione a configuração do projeto, a inicialização da stack e os logs do contêiner antes de
alterar a intenção. A indisponibilidade do Docker faz o indicador falhar mesmo quando um estado em cache
do reconciliador indicava prontidão. Todos os motivos simultâneos de falha são preservados.

## Prontidão de domínio {#domain-readiness}

Estado do processo e prontidão respondem a perguntas diferentes. `online` significa que o
processo supervisionado está em execução. Um worker com um event loop funcionando ainda pode ser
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
`checks[].message`; um objeto `details` privado não é encaminhado como verificações de diagnóstico.
O daemon prefixa os nomes da aplicação/processo e leva as mesmas
mensagens para `omnitron health <app>` e para a visualização de saúde da aplicação no Console.

- Teste trabalho concluído com sucesso e atualidade, não apenas conectividade. O Redis pode responder a
  `PING` enquanto rejeita gravações com OOM; um coletor pode receber eventos sem
  confirmar nenhum deles.
- Contabilize cada stream obrigatório. Resultados ausentes, ciclos desatualizados e respostas ilegíveis
  não devem se tornar saudáveis por meio de uma lista vazia ou de um status padrão.
- Preserve o veredito de falha de um worker ao adaptar um formato de saúde mais antigo. Não o
  promova apenas porque o adaptador não consegue identificar a causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan. Inclua a
  identidade do recurso e as evidências, suprima consultas saudáveis inalteradas e evite
  segredos e payloads brutos de requisição.
- Restaure a saúde apenas depois que o trabalho obrigatório for bem-sucedido. Reconectar uma fonte
  pode deixar uma janela de dados incompleta por vários minutos; mantenha essa explicação
  até que a janela esteja utilizável. Não apague evidências de falha nem invente dados ausentes.

Para consolidar verificações de domínio já concluídas em um único `AppHealthAnswer` sem
repetir sondagens (preservando falhas não críticas toleradas), use
`aggregateAppHealth(checks, { running, nonCritical })`, exportado de
`@omnitron-dev/omnitron/health`.

Para verificar tabelas, colunas e chaves estrangeiras obrigatórias do PostgreSQL durante a inicialização
sem importar o runtime do daemon do Omnitron, importe o verificador de esquema independente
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

Para experimentos registrados, coloque os adaptadores de diagnóstico fora dos artefatos imutáveis do worker.
Verifique os artefatos fixados antes e depois da ativação e reinicie
apenas o worker afetado. A recuperação operacional não deve criar silenciosamente uma nova
implementação sob uma identidade de experimento existente.

## Supervisione a manutenção com o mesmo contrato de saúde {#supervise-maintenance-with-the-same-health-contract}

Declare a manutenção de infraestrutura como uma aplicação do ecossistema quando
ela precisar de um ciclo de vida independente. Use o Titan Scheduler para
intervalos, prevenção de sobreposição e encerramento. Retorne verificações
nomeadas por meio de `onHealthCheck`, para que a CLI e o Console relatem a mesma
política, a última tentativa concluída, a capacidade das dependências e a ação de
recuperação. Um disparo do agendador por si só não comprova que a operação foi
bem-sucedida.

Em um pipeline de streams durável, uma política de limpeza segura exige tanto um
limite de idade quanto a confirmação de todos os grupos de consumidores.
Inspecione as posições dos grupos e as entradas pendentes de forma atômica junto
com a exclusão; um limite calculado por uma observação anterior já pode estar
desatualizado. Recuse a limpeza quando o consumidor de diário obrigatório
estiver ausente. Limite o trabalho por ciclo e tente novamente recalculando o
limite após uma resposta perdida. Configure por padrão um componente de
manutenção reutilizável no modo de observação; torne a exclusão ativa uma
política explícita de implantação.

A recuperação de capacidade deve continuar possível quando gravações normais
forem rejeitadas. Por exemplo, o corte inline de stream anexado a `XADD` não
consegue liberar memória quando o Redis rejeita toda a gravação com OOM. Teste a
limpeza independente sob essa falha real, além de entradas pendentes, backlog
não lido, múltiplos consumidores e criação de consumidores entre a observação e
a execução. Um indicador de capacidade deve ler o orçamento de gravação e
preservar a falha até que o trabalho útil seja retomado.

Registre nos logs transições de estado e resumos limitados de trabalho, não cada
consulta bem-sucedida. Exiba o modo somente observação e a limpeza bloqueada
como prontidão degradada, com o motivo pelo qual os dados foram retidos.
Mantenha a manutenção separada dos artefatos imutáveis da aplicação quando a
alteração da política operacional não puder modificar a implementação registrada
de um experimento. Documente também os limites de retenção do próprio produtor;
uma proteção de manutenção não pode prometer garantias mais fortes do que todo o
pipeline.

## Um contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics` ou de
`@omnitron-dev/titan/diagnostics` em uma aplicação Titan autônoma.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e ação
  corretiva opcional.
- `DiagnosticEvent`: um achado mais `eventId`, carimbo de data/hora, origem,
  estado acionado/resolvido e identificadores opcionais de correlação/recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo de enfileiramento/duplicata
  ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos de causas
  aninhadas, incluindo `AggregateError` e códigos de driver de banco de dados.
  `describeError(error, 0, sensitiveValues)` também mascara os valores de
  credenciais fornecidos antes de truncar mensagens ou causas aninhadas; use essa
  função quando um erro de subprocesso puder incluir credenciais como argumentos
  posicionais.
- `sanitizeDiagnostic`: valida o contrato, permite apenas os campos autorizados,
  mascara formatos comuns de credenciais e limita o texto e as evidências antes
  da entrega.

Envie apenas fatos operacionais. O mascaramento de credenciais é uma defesa, não
uma permissão para incluir corpos de requisição, dados pessoais, literais SQL ou
metadados arbitrários. Rastreamentos de pilha brutos, cabeçalhos e objetos de
payload não são encaminhados pelo adaptador.

## Adaptador opcional de notificações do Titan {#optional-titan-notification-adapter}

Integrações específicas de mensageria são deliberadamente separadas. A ponte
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
`diagnostics.operational`; eventos críticos ou de erro solicitam prioridade
urgente ou alta. A deduplicação usa a identidade do evento e a transição com uma
janela de transporte de 24 horas. Reutilize a mesma identidade nas novas
tentativas. Entregas fora dessa janela podem duplicar e os receptores devem
permanecer idempotentes. Um recibo de enfileiramento confirma apenas o
recebimento pelo broker. A confirmação do consumidor, as novas tentativas e o
tratamento da DLQ determinam a entrega subsequente; não se reivindica garantia
exactly-once de ponta a ponta.

`DiagnosticDeliveryError` significa ausência de consumidor ou publicação não
confirmada. Um stream com falha rejeita todo o fan-out, mesmo que outros streams
o tenham aceitado. Tente novamente com a mesma identidade de evento: streams
confirmados deduplicam a nova tentativa, enquanto streams com falha podem
aceitá-la. Falhas do Redis e confirmações inválidas nunca contam como
duplicatas. As causas de transporte são preservadas com mascaramento de
credenciais, inclusive quando um observador de erro falha junto com a
publicação. Isso permite que um produtor durável existente mantenha seu registro
pendente até que todos os streams correspondentes confirmem o evento.

Chaves de deduplicação explícitas preservam a pontuação por meio de codificação
percentual (percent encoding). Durante uma atualização, chaves previamente
alteradas por substituição por sublinhado iniciam uma nova janela de
deduplicação no broker. A idempotência do consumidor deve cobrir novas tentativas
que atravessem esse limite de implantação.

## Conecte a outbox de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de
`monitoring.alertSink` para o contrato compartilhado. Chame essa função a partir
do método exposto configurado como seu destino de alertas. Ela preserva
identidades estáveis entre novas tentativas e produz identidades de evento
separadas para disparo e resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

A outbox de alertas atualmente entrega transições de alertas críticos para os
destinos configurados. Este adaptador não encaminha automaticamente todas as
linhas de log nem todos os achados de runtime. Seu carimbo de data/hora registra
o recebimento no adaptador; a identidade original do alerta permanece disponível
para correlação. Roteamento para mensageiros, credenciais, política de
destinatários e escalonamento são responsabilidades do consumidor que devem ser
adicionadas separadamente.

## Lista de verificação de injeção de falhas {#failure-injection-checklist}

Teste acesso negado, banco de dados inacessível, falha de rollback, consumidor
de alertas ausente, manipulador de eventos rejeitado e recuperação após cada
falha transitória. Verifique a causa original, o estado de saúde e o código de
saída e, em seguida, confirme que novas tentativas não repetem efeitos já
efetivados. [Garantias de migração](migrations.md) descrevem os limites de
transação e checksum usados por todas as camadas do framework.


## Esgotamento de armazenamento e propriedade da execução {#storage-exhaustion-and-execution-ownership}

Uma gravação de estado em segundo plano que falha é observada imediatamente e
retida pelo proprietário residente. Essa falha não resulta em uma rejeição
assíncrona sem manipulador; as capturas de estado do proprietário informam as
gravações pendentes, a contagem de gravações com falha e o erro de persistência
atual, enquanto `execution.state-persistence` disponibiliza o mesmo achado na
saúde da CLI e do Console. Uma captura **completa** ou limpeza bem-sucedida
posteriormente pode recuperar a durabilidade do estado atual. Até lá, o flush de
estado do proprietário é rejeitado e o encerramento limpo não pode ser
certificado.

O indicador de saúde `log-sinks` relata falhas nos destinos do backend e
lacunas de bytes. `execution.log-sinks` relata a evidência equivalente do
proprietário residente. Diários saudáveis continuam recebendo registros quando
outro destino está cheio. Gravações bem-sucedidas posteriores não apagam bytes
anteriores não confirmados ou descartados, e textos personalizados de erro de
transporte são excluídos da resposta de saúde. Inspecione a capacidade dos
destinos e os diários retidos antes de fazer qualquer afirmação de completude
histórica.

Um código de saída zero do backend por si só não comprova um encerramento
intencional da plataforma. Quando o proprietário não está mais em execução, o
supervisor exige um recibo `clean:true` correspondente ao PID observado do
proprietário e à inicialização atual do host antes de encerrar como parado. Um
recibo sujo, ausente ou obsoleto mantém o guardião bloqueado com um motivo de
reconciliação; ele nunca inicia outro proprietário sobre processos de aplicação
sobreviventes. Se o próprio arquivo de estado do supervisor não puder ser
gravado, seu status privado retém essa falha de persistência em memória.
