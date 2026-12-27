---
id: "pt-br/omnitron/diagnostics"
slug: "/pt-br/docs/omnitron/diagnostics"
title: "Diagnóstico operacional"
description: "Interprete uma ocorrência de diagnóstico, rastreie suas evidências e verifique a recuperação na CLI ou no Console."
locale: "pt-br"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# Diagnóstico operacional {#operational-diagnostics}

Um diagnóstico deve indicar o que falhou, o que foi observado e o que pode restaurar o serviço. O Omnitron usa o mesmo contrato de ocorrência em comandos, na integridade do runtime e nos adaptadores de notificação. A captura não significa recuperação, e a aceitação pelo broker não significa que uma pessoa recebeu a mensagem.

O comando `doctor` verifica o esquema completo do banco de dados interno, incluindo a tabela `metrics_samples` do Titan. A verificação de tipos normal dos testes confirma que a lista de tabelas obrigatórias cobre tanto as tabelas herdadas de módulos quanto as tabelas próprias do Omnitron. Uma tabela de métricas ausente é uma ocorrência de banco de dados, não um gráfico vazio e saudável.

## Investigar uma falha {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

O diagnóstico de nós do Console exibe os mesmos indicadores de integridade da CLI. O indicador `runtime-diagnostics` mantém as falhas de runtime não resolvidas. Expanda **Evidências e recuperação** para ver causas, contagens de ocorrências e próximos passos; o link de log preserva o nó selecionado. Ao trocar de nó, as leituras do nó anterior são limpas imediatamente. A caixa de diálogo exibe o estado de carregamento até que o nó selecionado responda, e uma solicitação mais antiga não pode substituir uma verificação mais recente.

| Limite de falha | Evidências e resposta |
| --- | --- |
| Processo da aplicação | O Titan classifica erros operacionais e controla o encerramento; o Omnitron supervisiona o estado do processo e captura os logs |
| Processo do daemon | Rejeições não tratadas, exceções não capturadas e falhas de inicialização produzem diagnósticos estruturados e com dados sensíveis ocultados |
| Tarefas agendadas | A limpeza de sessões, as métricas, a avaliação de alertas, o heartbeat da frota, a rotação de logs e a replicação mantêm o estado de falha até uma execução bem-sucedida |
| Dependências de inicialização | Migrações com falha, registro ausente no agendador, telemetria, traces e eleição de líder permanecem visíveis na integridade |
| Banco de dados | Rejeição de consultas, causas aninhadas, códigos do driver, falhas de transação/rollback e integridade das migrações permanecem distinguíveis |
| Observadores de eventos | Falhas assíncronas em observadores regulares e curinga chegam ao chamador; falhas em observadores do ciclo de vida de notificações degradam a integridade sem reenviar mensagens já entregues |
| Entrega de alertas | A caixa de saída de alertas existente mantém as transições pendentes e registra falhas de entrega, incluindo consumidores ausentes |
| Transporte de notificações | O adaptador de diagnóstico distingue estados na fila, duplicados, consumidor indisponível e falha de publicação |

A integridade do runtime é uma projeção limitada deste processo do daemon, não um segundo repositório persistente de eventos. Ela mantém no máximo 100 códigos de diagnóstico ativos e contabiliza repetições. O log do daemon é o registro persistente. Registros descartados são informados como perda de cobertura da projeção; reiniciar limpa o estado local do processo, não o log. Falhas não tratadas não são declaradas automaticamente como recuperadas. As tarefas periódicas limpam a própria ocorrência somente após a próxima execução bem-sucedida.

O limite de emergência do stderr usa gravações síncronas nativas. Um disco cheio, um pipe fechado ou um descritor sem permissão de gravação não pode emitir um erro de stream não tratado e encerrar o proprietário enquanto ele relata outra falha. Gravações com falha mantêm sua contagem, o último erro e o carimbo de data/hora na integridade de `runtime-diagnostics`, mesmo depois de a ocorrência original ser resolvida. Esses registros permanecem em memória limitada; armazenamento indisponível significa que eles não são gravados de forma durável. A próxima tentativa de saída bem-sucedida limpa o erro de saída atual, enquanto a contagem de falhas é preservada. A integridade do sink de logs do Titan e o diário durável de logs relatam suas próprias falhas assíncronas e confirmações de commit; aceitar uma chamada de log não comprova persistência.

O monitor de processos observa exceções sem substituir a política de encerramento do Titan. Uma exceção fatal não se torna segura apenas por ser registrada no log. Um status saudável também não comprova a corretude da aplicação: registre verificações de integridade de domínio e monitore sua cobertura. Daemons mais antigos sem o indicador de runtime aparecem como cobertura não examinada no `doctor`.

## Host em execução com disco com falha {#host-storage-health}

*Disponível a partir do Omnitron 0.4.15.*

Um servidor pode continuar respondendo a solicitações depois de perder um lado de um espelho de dois discos. O disco restante atende a leituras e gravações, mas outra falha pode tirar o array do ar. Um gráfico de espaço livre ou uma verificação bem-sucedida de integridade da aplicação não consegue informar quantas cópias dos dados restam.

Cada daemon Linux lê o próprio inventário de armazenamento do kernel no intervalo de monitoramento. A regra integrada **Armazenamento Linux degradado** abre um alerta crítico na primeira falha confirmada. Para um espelho RAID1, essas três observações podem aparecer no mesmo incidente.

| Observação do kernel | Interpretação operacional |
| --- | --- |
| `md0` relata `degraded=1` e um de dois membros sincronizado | O espelho perdeu redundância. |
| `nvme1` relata `state=dead` | O Linux não consegue mais usar esse controlador. |
| `nvme1n1` relata `sectors=0` | O namespace atualmente não expõe capacidade utilizável. |

Abra **Alertas** para identificar o nó que emitiu o relatório. Com acesso de leitura do sistema, **Inspecionar armazenamento** leva você diretamente à guia **Armazenamento** desse host. Use `omnitron --json system --node <node-id>` para obter os mesmos dados pela malha autenticada. Uma falha do kernel identifica os dispositivos afetados. Um técnico de hardware pode usar essas observações para diferenciar uma unidade com falha de problemas no slot, no controlador ou na fonte de alimentação.

Amostras repetidas atualizam o mesmo incidente. Um nó desconectado, um dispositivo ilegível ou um espelho ainda em reconstrução não consegue confirmar a recuperação. Quando o daemon observa a restauração dos dispositivos afetados ou de seus espelhos associados, ele registra uma transição de resolução. O daemon de origem entrega as transições críticas por meio do sink de alertas configurado. O controlador exibe o incidente quando o nó é sincronizado. Atualize primeiro o controlador e, em seguida, os nós monitorados. Daemons mais antigos podem informar o espaço livre sem informar a integridade do hardware.

## Processo, integridade e pré-requisitos de inicialização {#process-health-and-start-prerequisites}

`stack list`, `stack status` e o Console mostram o ciclo de vida do processo separadamente da integridade da aplicação. **Em execução** significa que os processos esperados foram observados online; isso não comprova que suas verificações de domínio foram aprovadas. **Saudável**, **Aviso de integridade**, **Não saudável** e **Integridade desconhecida** descrevem essas verificações. Uma aplicação parada intencionalmente exibe integridade **Não em execução**, em vez de uma falha fictícia de checagem.

Na visualização da stack, são preservados a aplicação, o nó físico e as verificações com falha ou aviso. Uma réplica saudável não pode ocultar uma réplica não observada em outro nó. Medições ausentes e leituras com falha do proprietário/nó permanecem como desconhecidas. Leitores locais simultâneos da stack compartilham uma única observação do proprietário, e um processo substituído durante essa leitura não pode herdar a integridade do processo anterior. A CLI e o Console usam a mesma leitura.

**Pré-requisitos de inicialização** (`stack diagnose`) é uma verificação prévia separada e somente leitura: ela explica o que a inicialização exigiria ou alteraria. Ela não inicia aplicações e não pode estabelecer a integridade de uma inicialização futura.

## Propriedade da infraestrutura da stack {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` e o diagnóstico de stack do Console inspecionam a autoridade de provisionamento antes de verificar serviços inferidos. Para a propriedade de infraestrutura `controller` e `external`, **Propriedade da infraestrutura** explica quem é responsável pelo provisionamento e pelas migrações, e **Conexões da aplicação** permanece como **desconhecida** até que a acessibilidade do endpoint, as credenciais e o esquema tenham sido de fato verificados. O nó não cria bancos de dados ou contêineres substitutos para deixar essa leitura verde. Declarações de infraestrutura conflitantes ou uma associação de origem ausente no controlador bloqueiam o diagnóstico com um motivo de configuração. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership).

## Conexão RPC e replicação {#rpc-connection-and-replication}

Execute `omnitron node check <id>` ou abra **Nós → Diagnóstico**. Ambos usam a mesma leitura de conexão. Uma aplicação em execução, uma máquina acessível via SSH e uma sessão RPC autenticada em funcionamento são observações distintas.

As visualizações de stack e release informam **Inventário observado** ou **Inventário indisponível**. O segundo caso significa que o controlador não conseguiu ler a propriedade da aplicação; isso não comprova que o host ou o transporte estejam offline. A topologia preserva esse nó como **desconhecido**, e `stack status` informa seu inventário como **não observado**. Use o diagnóstico do nó para distinguir falha de conexão de um proprietário de processo indisponível; a replicação pode permanecer ativa enquanto o inventário da aplicação estiver indisponível.

| Observação | Significado e próximo passo |
| --- | --- |
| Conectado diretamente / via SSH | Heartbeat RPC recente e credencial de serviço verificada; verifique a replicação separadamente |
| Abrindo / autenticando | O estabelecimento da conexão está em andamento |
| Desconectado / tentando novamente | Leia o erro de transporte, o erro de limpeza, o horário da próxima tentativa e o número da tentativa |
| Heartbeat obsoleto | A acessibilidade atual é desconhecida; um ping bem-sucedido antigo não representa integridade atual |
| Recuperando o atraso | A entrega está ativa, mas a entrada pendente mais antiga tem pelo menos 60 segundos |
| Entrega ativa, idade indisponível | Um nó mais antigo relata confirmações, mas não consegue comprovar a idade da fila; atualize-o para verificar o atraso |
| Replicação atrasada | Há entradas aguardando e nenhuma confirmação chegou há 60 segundos |
| Falha na replicação | Inspecione o erro de leitura, ingestão ou confirmação relatado; as entradas na fila permanecem pendentes |
| Replicação desconhecida | Não há conexão autenticada recente nem leitura atualizada da replicação disponível |

O master normalmente faz pull a cada 15 segundos. **Sincronizado** significa fila vazia. **Em dia** exige tanto uma confirmação recente quanto uma entrada pendente mais antiga com menos de 60 segundos. Uma confirmação recente por si só não comprova isso: um backlog grande e antigo ainda pode estar recuperando o atraso. Nós mais antigos sem evidência de idade da fila exibem **entrega ativa, idade da fila indisponível**, em vez de um estado verde de sincronização. Os detalhes do diagnóstico incluem `oldestPendingAgeMs`, `lastSyncAgeMs` local do nó (para evitar dessincronização de relógio) e `deliveryRatePerSecond` em uma janela móvel de 60 segundos, incluindo o tempo ocioso. Apenas linhas recém-confirmadas contribuem; confirmações duplicadas não atualizam o progresso. Falhas de leitura no banco de dados se propagam como indisponíveis, nunca como uma fila vazia. O campo legado `connected` do slave representa seu canal push opcional e não é evidência sobre a replicação conduzida pelo master. Uma solicitação de status com falha é exibida como **indisponível**, com o respectivo motivo.

O relay opcional de telemetria tem sua própria observação explícita. Um controlador que usa um agregador de banco de dados local informa **banco de dados local** sem exigir um transporte remoto. Um relay parado, destino ausente, falha de transporte ou entradas descartadas permanecem visíveis. Workers informam **não aplicável** porque seus logs e métricas usam a caixa de saída durável de replicação; inspecione suas evidências de confirmação acima. Essa é uma resposta explícita do nó, nunca uma inferência a partir de um erro de serviço ausente. Nós mais antigos sem esse contrato, falhas de autenticação e falhas de leitura permanecem como **indisponível** com um motivo, sem contadores fictícios de perda zero.

Eventos de desconexão do Netron e falhas de heartbeat acionam a reconexão com backoff de 5 segundos a 2 minutos. A limpeza do peer e do túnel SSH ocorre de forma independente e tem um prazo combinado de cinco segundos, de modo que um fechamento travado não desative as tentativas de reconexão. Uma conexão substituta se autentica novamente. `authenticated` só passa a ser verdadeiro depois que esse peer aceita a credencial de serviço e é redefinido na desconexão. Respostas do peer antigo não podem sobrescrever seu estado nem confirmar novos trabalhos. Operações RPC não são reexecutadas implicitamente; apenas operações idempotentes e explicitamente repetíveis optam pela nova tentativa.

`OmnitronNodes.getMeshStatus()` inclui `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` e `lastPullAt`. Esses carimbos de data/hora descrevem observações, não garantias entre consultas periódicas. O Console atualiza uma caixa de diálogo de diagnóstico aberta a cada cinco segundos e pausa as solicitações enquanto ela está oculta ou ocupada.

## Serviços clássicos e trabalho concluído {#classic-services-and-completed-work}

Aplicações iniciadas por meio de `script` declaram `readiness` em sua entrada
de ecosystem. Sem isso, elas permanecem em `degraded` com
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
e, opcionalmente, compara campos JSON exatos no nível superior. Isso verifica um
contrato declarado, não todas as operações de negócio. Use `/` sem `expect` para
um frontend; use campos de domínio para um serviço. As respostas são limitadas a
64 KiB; os diagnósticos nunca incluem corpos de resposta nem query strings de
URL. Credenciais em URL são recusadas.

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

Falhas devem publicar `unhealthy` com verificações nomeadas que falharam e uma
dica de recuperação. Um relatório inicial `degraded` pode explicar que o
primeiro ciclo ainda está pendente. Aguarde cada gravação; o helper substitui
atomicamente um arquivo com modo 0600. Ele é uma operação nula (no-op) fora do
supervisor quando nenhum caminho de relatório está configurado. Não há heartbeat
saudável automático. Defina o limite de atualidade para cobrir o trabalho real
mais o intervalo normal de ociosidade; um relatório ausente, desatualizado,
malformado ou com horário futuro reprova a prontidão.

O Omnitron passa `OMNITRON_HEALTH_FILE` (resolvido em relação ao `cwd` da
aplicação) e um novo `OMNITRON_RUN_ID` para cada inicialização clássica.
Wrappers devem herdar essas variáveis. Um relatório de uma inicialização
anterior é rejeitado. Outras linguagens podem publicar atomicamente o mesmo
contrato JSON em UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` é o tempo Unix em milissegundos no momento da conclusão; use o
horário real, não este exemplo. Os relatórios aceitam de 1 a 32 verificações
nomeadas e no máximo 64 KiB. Links simbólicos e arquivos especiais são
recusados. Uma falha geral não pode ser ocultada por verificações aprovadas.
Workers com bootstrap usam o hook de saúde do Titan em vez de arquivos de
heartbeat.

As medições são acionadas sob demanda pelos leitores de saúde. Leituras
concorrentes compartilham uma sonda; os resultados ficam em cache por
`intervalMs` (5 segundos por padrão). Uma alteração de configuração ou nova
inicialização invalida esse cache. Transições de estado geram eventos de log do
daemon `application.readiness.changed`. O comando `health` da CLI, as sondas
`health-check` declaradas e o Console usam essas mesmas medições. Após adicionar
uma declaração de heartbeat, reinicie o worker para receber as variáveis do
canal.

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

Mescle este campo à configuração existente do daemon; não substitua outras
definições. Uma reinicialização controlada do daemon ativa essa configuração.
Curingas e injeção de heartbeat são recusados. Esse é um fallback quando a
aplicação não possui declaração de prontidão; uma declaração pertencente à
própria aplicação tem precedência. A saúde de domínio nativa é sempre
preservada. Uma nova release da aplicação deve declarar seu próprio contrato,
permitindo que esse fallback do operador seja removido durante o rollout normal.

## Estado de contêineres e intenção da stack {#container-state-and-stack-intent}

O indicador do Docker lê o Docker e o registro local de stacks. Contêineres de
uma stack local habilitada ou em execução são obrigatórios: contêineres ausentes
ou parados reprovam a saúde. Healthchecks com status não saudável ou em
inicialização permanecem visíveis. Um contêiner parado de forma limpa de uma
stack local conhecida e desabilitada é reportado como intencionalmente inativo;
seu healthcheck antigo com falha não é tratado como uma falha atual. Isso nunca
inicia, exclui nem recria contêineres. Um contêiner parado omitido do
**inventário atual do reconciliador** de sua stack ativa é reportado como
descontinuado. Apenas um nome de stack correspondente não comprova a
descontinuação. Um contêiner descontinuado ainda em execução permanece como um
aviso, e contêineres obrigatórios ausentes continuam gerando falha.

Propriedade desconhecida é um aviso, não prova de que um contêiner é
desnecessário. Configurações não carregadas, stacks não registradas e falhas na
leitura do estado desejado permanecem explícitas. Inspecione a configuração do
projeto, a inicialização da stack e os logs dos contêineres antes de alterar a
intenção. A indisponibilidade do Docker reprova o indicador mesmo quando um
estado em cache do reconciliador afirmava prontidão. Todos os motivos de falha
simultâneos são mantidos.

## Prontidão de domínio {#domain-readiness}

Estado do processo e prontidão respondem a perguntas diferentes. `online`
significa que o processo supervisionado está em execução. Um worker com um event
loop funcional ainda pode ser incapaz de confirmar dados ou concluir sua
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
é encaminhado como verificações de diagnóstico. O daemon prefixa os nomes da
aplicação/processo e leva as mesmas mensagens para `omnitron health <app>` e
para a visualização de saúde da aplicação no Console.

- Verifique trabalho concluído com sucesso e atualidade, não apenas
  conectividade. O Redis pode responder a `PING` enquanto rejeita gravações com
  OOM; um coletor pode receber eventos sem confirmar nenhum deles.
- Contabilize todos os streams obrigatórios. Resultados ausentes, ciclos
  desatualizados e respostas ilegíveis não devem se tornar saudáveis por meio de
  uma lista vazia ou de um status padrão.
- Preserve o veredito de falha de um worker ao adaptar um formato de saúde mais
  antigo. Não o promova a saudável só porque o adaptador não consegue
  identificar a causa.
- Registre transições de falha e recuperação com o logger estruturado do Titan.
  Inclua a identidade do recurso e as evidências, suprima consultas saudáveis
  sem alterações e evite segredos e payloads brutos de requisição.
- Restaure o estado saudável apenas depois que o trabalho necessário for concluído
  com sucesso. Reconectar uma fonte pode deixar uma janela de dados incompleta
  por vários minutos; mantenha essa explicação até que a janela esteja
  utilizável. Não apague evidências de falha nem invente dados ausentes.

Para experimentos registrados, posicione os adaptadores de diagnóstico fora dos
artefatos imutáveis do worker. Verifique os artefatos fixados antes e depois da
ativação e reinicie apenas o worker afetado. A recuperação operacional não deve
criar silenciosamente uma nova implementação sob uma identidade de experimento
existente.

## Supervisione a manutenção com o mesmo contrato de saúde {#supervise-maintenance-with-the-same-health-contract}

Declare a manutenção de infraestrutura como uma aplicação de ecosystem quando
ela precisar de um ciclo de vida independente. Use o Titan Scheduler para
intervalos, prevenção de sobreposição e encerramento. Retorne verificações
nomeadas por meio de `onHealthCheck`, para que a CLI e o Console reportem a
mesma política, a última tentativa concluída, a capacidade da dependência e a
ação de recuperação. Apenas um tick do agendador não comprova que a operação foi
bem-sucedida.

Para um pipeline durável de streams, uma política de limpeza segura exige tanto
um limite de idade quanto confirmação por todos os grupos de consumidores.
Inspecione as posições dos grupos e as entradas pendentes atomicamente junto com
a exclusão; um limite calculado por uma observação anterior já pode estar
desatualizado. Recuse a limpeza quando o consumidor de journal obrigatório
estiver ausente. Limite o trabalho por ciclo e tente novamente recalculando o
limite após uma resposta perdida. Configure um componente de manutenção
reutilizável em modo de observação por padrão; torne a exclusão ativa uma
política explícita de implantação.

A recuperação de capacidade deve permanecer possível quando gravações normais são
rejeitadas. Por exemplo, o corte (trimming) inline de streams anexado a `XADD`
não consegue liberar memória quando o Redis rejeita toda a gravação com OOM.
Teste a limpeza independente sob essa falha real, bem como com entradas
pendentes, backlog não lido, múltiplos consumidores e criação de consumidores
entre a observação e a execução. Um indicador de capacidade deve ler o orçamento
de gravação e preservar a falha até que o trabalho útil seja retomado.

Registre transições de estado e resumos limitados de trabalho, não cada
consulta bem-sucedida. Exiba o modo somente observação e a limpeza bloqueada
como prontidão degradada, com o motivo pelo qual os dados foram retidos.
Mantenha a manutenção separada de artefatos imutáveis da aplicação quando
alterações na política operacional não puderem alterar a implementação
registrada de um experimento. Documente também os próprios limites de retenção
do produtor; uma proteção de manutenção não pode prometer garantias mais fortes
do que o pipeline inteiro.

## Um contrato independente de transporte {#one-transport-independent-contract}

Importe de `@omnitron-dev/omnitron/diagnostics`, ou de
`@omnitron-dev/titan/diagnostics` em uma aplicação Titan independente.

- `DiagnosticFinding`: `id` estável, severidade, título, evidência e solução
  opcional.
- `DiagnosticEvent`: uma constatação (finding) mais `eventId`, timestamp, origem,
  estado emitida/resolvida e identificadores opcionais de correlação/recurso.
- `DiagnosticSink.deliver(event)`: retorna um recibo de enfileiramento/duplicata
  ou rejeita.
- `describeError`: formatação limitada e segura contra ciclos para causas
  aninhadas, incluindo `AggregateError` e códigos de driver de banco de dados.
  `describeError(error, 0, sensitiveValues)` também oculta valores de
  credenciais fornecidos antes de truncar mensagens ou causas aninhadas; use-o
  quando um erro de subprocesso puder incluir credenciais como argumentos
  posicionais.
- `sanitizeDiagnostic`: valida o contrato, aplica lista de permissão (allowlist)
  aos campos, oculta formas comuns de credenciais e limita texto e evidências
  antes da entrega.

Envie apenas fatos operacionais. A ocultação de credenciais é uma camada de
defesa, não permissão para incluir corpos de requisição, dados pessoais,
literais SQL ou metadados arbitrários. Stacks brutos, cabeçalhos e objetos de
payload não são encaminhados pelo adaptador.

## Adaptador opcional de notificações do Titan {#optional-titan-notification-adapter}

Integrações específicas para mensageiros ficam deliberadamente separadas. A
ponte universal usa um transporte `titan-notifications` configurado, com sua
fila, política de novas tentativas e DLQ. Ela não cria um mecanismo concorrente
de entrega e não envia nada até ser explicitamente conectada e invocada.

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
urgente/alta. A deduplicação usa a identidade do evento e a transição com uma
janela de transporte de 24 horas. Reutilize a mesma identidade em novas
tentativas. Entregas fora dessa janela podem duplicar, e os receptores devem
permanecer idempotentes. Um recibo de enfileiramento confirma apenas o broker.
A confirmação do consumidor, as novas tentativas e o tratamento de DLQ
determinam a entrega subsequente; não há garantia ponta a ponta de entrega
exatamente uma vez.

`DiagnosticDeliveryError` significa ausência de consumidor ou publicação não
confirmada. Um stream com falha rejeita todo o fan-out, mesmo que outros
streams o tenham aceito. Tente novamente com a mesma identidade de evento:
streams confirmados deduplicam a nova tentativa, enquanto streams com falha
podem aceitá-la. Falhas do Redis e confirmações inválidas nunca contam como
duplicatas. As causas de transporte são preservadas com ocultação de
credenciais, incluindo a falha de um observador de erro junto com a publicação.
Isso permite que um produtor durável existente mantenha seu registro pendente
até que todos os streams correspondentes confirmem o evento.

Chaves de deduplicação explícitas preservam a pontuação por meio de codificação
percentual (percent encoding). Durante a atualização, chaves anteriormente
alteradas por substituição de sublinhados iniciam uma nova janela de
deduplicação no broker. A idempotência do consumidor deve cobrir novas
tentativas que atravessem esse limite de implantação.

## Conecte o outbox de alertas existente do Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` converte o payload de
`monitoring.alertSink` no contrato compartilhado. Chame-o a partir do método
exposto configurado como seu sink de alertas. Ele preserva identidades estáveis
entre novas tentativas e produz identidades de evento separadas para disparo e
resolução.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Atualmente, o outbox de alertas entrega transições de alertas críticos aos sinks
configurados. Esse adaptador não encaminha automaticamente todas as linhas de
log nem constatações de runtime. Seu timestamp registra o recebimento no
adaptador; a identidade original do alerta permanece disponível para correlação.
Roteamento para mensageiros, credenciais, política de destinatários e
escalonamento são responsabilidades do consumidor, a serem adicionadas
separadamente.

## Checklist de injeção de falhas {#failure-injection-checklist}

Teste acesso negado, banco de dados inacessível, falha de rollback, consumidor
de alertas ausente, manipulador de eventos rejeitado e a recuperação após cada
falha transitória. Verifique a causa original, o estado de saúde e o código de
saída; em seguida, confirme que as novas tentativas não repetem efeitos já
confirmados. [Garantias de migração](migrations.md) descreve os limites de
transação e checksum utilizados por todas as camadas do framework.


## Esgotamento de armazenamento e propriedade da execução {#storage-exhaustion-and-execution-ownership}

Uma falha na gravação de estado em segundo plano é observada imediatamente e
retida pelo proprietário residente. Ela não se torna uma rejeição de promise não
tratada; os snapshots do proprietário informam gravações pendentes, a contagem
de gravações com falha e o erro de persistência atual;
`execution.state-persistence` disponibiliza essa mesma constatação no estado de
saúde da CLI e do Console. Posteriormente, um snapshot **completo**
bem-sucedido ou uma limpeza bem-sucedida pode recuperar a durabilidade do estado
atual. Até lá, o flush de estado do proprietário é rejeitado e o encerramento
limpo não pode ser certificado.

O indicador de saúde `log-sinks` informa falhas nos destinos do backend e
lacunas de bytes. `execution.log-sinks` informa a evidência equivalente do
proprietário residente. Os journals saudáveis continuam recebendo registros
quando outro destino está cheio. Gravações posteriores bem-sucedidas não apagam
bytes anteriores não confirmados ou descartados, e o texto de erro de transporte
personalizado é excluído da resposta de saúde. Inspecione a capacidade dos sinks
e os journals retidos antes de fazer qualquer afirmação de completude histórica.

Um código de saída zero do backend, por si só, não comprova um encerramento
intencional da plataforma. Quando o proprietário não está mais em execução, o
supervisor exige um recibo `clean:true` que corresponda ao PID do proprietário
observado e à inicialização atual do host antes de encerrar como parado. Um
recibo sujo, ausente ou obsoleto mantém o guardião bloqueado com um motivo de
reconciliação; ele nunca inicia outro proprietário sobre processos de aplicação
remanescentes. Se não for possível gravar o próprio arquivo de estado do
supervisor, seu status privado retém essa falha de persistência em memória.
