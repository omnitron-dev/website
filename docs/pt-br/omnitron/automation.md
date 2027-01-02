---
id: "pt-br/omnitron/automation"
slug: "/pt-br/docs/omnitron/automation"
title: "Automação com Xec"
description: "Crie, revise, execute e inspecione pipelines Xec limitados pelo Console e pela CLI."
locale: "pt-br"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Automação com Xec {#xec-automation}

Use **Pipelines** no Console para criar uma automação, revisar sua origem e alvos, executá-la com parâmetros e inspecionar cada etapa. As definições pertencem ao daemon. Desde a versão 0.4.13, selecionar um projeto ou stack exibe as definições cujas etapas de release ou implantação o têm como alvo. As execuções usam os alvos capturados na admissão. O workspace do Omnitron inclui definições somente shell e execuções antigas sem alvos registrados. O backend verifica a autorização do operador em cada operação. A CLI chama o mesmo serviço `OmnitronPipelines`. O Omnitron é responsável pela autoridade, pelo estado persistente de execução e pela apresentação; o `@xec-sh/ops` é responsável pelo grafo de execução, pelas novas tentativas e pelo cancelamento; e o `@xec-sh/core` é responsável pela execução de processos locais e via SSH.

Este executor é destinado a administradores confiáveis. Um processo filho separado impede que um script bloqueie o event loop JavaScript do daemon, mas **não** isola em sandbox o sistema de arquivos, a rede nem os privilégios do sistema operacional. Não forneça o socket local do daemon nem este executor a um agente não confiável. Consulte o [design de integração de agentes](./agents.md).

No Omnitron 0.4.15, o editor de dependências do Console permite conectar etapas do pipeline e revisar suas predecessoras usando o teclado. Ele salva as mesmas arestas `dependsOn` lidas pela CLI, e o servidor verifica o grafo antes de salvá-lo. Os critérios de aceitação para operações adicionais de fluxo de trabalho e esperas duráveis estão no [contrato de runtime do fluxo de trabalho](./workflow-runtime.md).

Para eventos de espaço em disco, limites, notificações locais e atribuição de uma tarefa a um membro do Studio, abra **Flows**. Um fluxo pode solicitar revisão ou iniciar um pipeline somente de release já aprovado. [Fluxos de eventos](./flows.md)

## Primeira automação {#first-automation}

Salve este arquivo como `inspect.json`, substituindo o diretório de trabalho por um diretório de projeto existente:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Comandos de pipeline especializados adicionais incluem
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` e
`omnitron pipeline qualify-recovery <verifier> <input>` para verificação de backup
e qualificação de recuperação de migração.

`parameters.json` contém um objeto JSON, por exemplo `{"label":"candidate"}`. Mantenha arquivos de parâmetros privados fora do controle de versão. Os valores de parâmetros trafegam como dados e são representados como `[provided]` no histórico de execuções. Isso não torna segura a impressão ou cópia deliberada de um segredo.

Todo comando de pipeline oferece suporte à flag global `--json` ou `OMNITRON_OUTPUT=json`. Requisições bem-sucedidas emitem um objeto `{ok: true, data: ...}` em stdout; falhas de requisição emitem `{ok: false, error: ...}` em stderr. Uma consulta de status para uma execução com falha, cancelada ou interrompida ainda retorna seu registro, com código de saída 1.

Para atualizar uma automação existente sem substituir sua identidade ou histórico de execuções, primeiro revise sua definição e `revision` em `omnitron --json pipeline list` e, em seguida, execute:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

A atualização compara essa revisão dentro de uma transação de banco de dados. Se outro editor tiver alterado a definição, o salvamento falha sem sobrescrever o trabalho dessa pessoa. O Console envia a revisão carregada quando o editor foi aberto e mantém seu rascunho em caso de conflito. Reabra a definição atual e concilie ambas as edições antes de salvar novamente. Prefira usar IDs quando os nomes forem ambíguos.

## Requisições duráveis {#durable-requests}

**Disponível a partir do Omnitron 0.4.13.**
Atualize o controlador e seus clientes em conjunto antes de usar esses comandos.
Os novos clientes exigem `prepareRun` e `startRun`; eles não recorrem
silenciosamente ao endpoint de execução não idempotente de um daemon mais antigo.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Use `omnitron pipeline start` para admitir uma requisição salva. Gere e guarde o
UUID antes do despacho. A preparação salva uma requisição em
`awaiting-review`, vinculada à revisão da definição e a um compromisso privado com chave
para seus parâmetros. Ela não executa comandos nem ocupa um worker. Leia
`review.digest` nesse registro, revise a definição e depois inicie o mesmo ID
com esse digest e os mesmos parâmetros. Os valores dos parâmetros são fornecidos novamente;
eles não são copiados para o registro de admissão. Outro administrador pode aprová-la;
o recibo distingue `triggeredBy` de `startedBy`.

O Console usa a mesma sequência: **Run → Prepare request → Run automation**.
Fechar o diálogo mantém a requisição pendente no histórico. Reabra-a com
**Review request** ou cancele-a sem iniciar o trabalho. O MCP expõe as mesmas
operações `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Essas
continuam sendo ferramentas administrativas, não uma sandbox para agentes não confiáveis.

Uma atualização condicional no banco de dados reivindica uma requisição uma única vez. Se uma resposta se perder, consulte
seu ID ou repita `start` com o mesmo digest e parâmetros. Um recibo concluído
permanece recuperável após a reinicialização do daemon. Repetir uma requisição com
outro pipeline, revisão ou conjunto de parâmetros é rejeitado. Uma definição editada
invalida uma revisão ainda não iniciada; prepare uma nova requisição para a nova definição.

Projetos de release registrados têm um limite de duas execuções dentro do limite de oito execuções
do daemon. Pipelines shell e TypeScript sem escopo compartilham uma cota separada de duas execuções.
Uma revisão em espera não ocupa espaço, portanto outro projeto pode concluir de forma independente.
Uma rejeição por capacidade mantém a requisição original aguardando revisão; ela não
cria um comando substituto nem enfileira silenciosamente uma tarefa ilimitada.

## Continuar um grafo interrompido {#continue-an-interrupted-graph}

O Omnitron retém de forma privada a definição exata admitida. Alterar a
automação editável não altera uma execução existente. Após uma interrupção:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspeciona as evidências do receptor; `omnitron pipeline resume` continua a partir de um checkpoint revisado.
`recovery` lista etapas `completed`, `pending` e `blocked`. Leia seu
`digest` atual antes de retomar. Etapas confirmadas nunca são executadas novamente. Etapas sem um
registro de despacho persistido continuam no grafo Xec existente. Operações iniciadas de shell,
TypeScript e entrada compilada com efeitos desconhecidos bloqueiam a continuação;
não existe uma operação insegura de “forçar sucesso”. A reconciliação é somente leitura no
receptor e atualiza apenas as evidências locais. Forneça os parâmetros originais;
o compromisso privado salvo rejeita valores diferentes. Repetir a mesma retomada
retorna seu recibo existente. Um checkpoint desatualizado é rejeitado.

O Console expõe **Inspect remote receipts** e **Continue remaining steps** nos
detalhes da execução. O MCP usa `pipeline.reconcile` e `pipeline.resume` com as mesmas
verificações de revisão e autoridade. Trata-se de recuperação na fronteira entre etapas, não de retomada de
pilhas JavaScript ou de scripts arbitrários no meio da execução. O histórico de definições não congela
um diretório de trabalho arbitrário. Etapas de release seladas mantêm sua verificação separada de payload.
A deduplicação termina quando o histórico terminal é excluído.

## Reconciliar uma implantação remota {#reconcile-a-remote-deployment}

Uma etapa de implantação invoca o ciclo de vida comum de stack do ProjectService, incluindo
suas verificações de release, bloqueios e transporte de nó. Obtenha o digest do manifesto de release
e uma revisão de preservação do fluxo normal do stack antes de salvar esta etapa:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Substitua ambos os placeholders de digest por valores revisados. O alvo deve ser um stack remoto
ou de cluster. Sobrescritas de shell, ambiente, diretório de trabalho e novas tentativas são
proibidas: a implantação nativa controla esses mecanismos. Use o editor JSON Avançado
ou `pipeline save`; o editor visual preserva o alvo.

Antes do despacho, a execução persiste seu conjunto esperado de nó/aplicação/artefato.
Após uma resposta perdida, a reconciliação lê recibos **verified-launch** recentes
de cada réplica esperada. Ela verifica as releases de produtor e consumidor, o manifesto,
o artefato, as evidências da árvore instalada e o estado da aplicação em execução. Réplicas ausentes,
posicionamentos alterados, payloads modificados e nós inacessíveis permanecem não confirmados.
A release selecionada e os arquivos em disco por si sós não conseguem confirmar uma implantação em execução.

Uma observação correspondente tem base `observed-target`: a release desejada está agora
em execução, mas isso não prova qual requisição causou seu lançamento nem que efeitos
de negócio arbitrários foram bem-sucedidos. A reconciliação nunca reimplanta. Assim que todos os recibos
corresponderem, revise o novo digest de recuperação e continue as etapas dependentes. O cancelamento
interrompe etapas posteriores e aguarda a conclusão de uma operação nativa já despachada;
ele não reverte a implantação. Despacho de outbox entre controladores, reconciliação arbitrária
de conectores e efeitos de negócio exactly-once permanecem fora do escopo.

## Etapas e alvos {#steps-and-targets}

| Campo | Significado |
| --- | --- |
| `name` | Chave única do grafo, de 1 a 80 letras, dígitos, `_`, `.` ou `-` |
| `kind` | `shell` por padrão; `xec` para TypeScript; `release` para uma entrada compilada fixada; `deploy` para um stack remoto revisado; `build-issuer` como etapa 0 de um fluxo de build fixado (seguido por etapas locais `xec` dependentes sem novas tentativas) |
| `run` | Código shell ou script TypeScript; ausente para etapas de release/deploy |
| `target` | Release: projeto, stack, app, artefato e entrada; deploy: projeto, stack, ID da release, manifesto e revisão de preservação |
| `args` | Somente etapa de release: strings literais de argumento |
| `cwd` | Diretório de trabalho existente; importações de módulos são resolvidas em relação a ele |
| `nodeId` | ID do nó registrado; omissão ou `local` seleciona a máquina local |
| `dependsOn` | Nomes das etapas que devem concluir primeiro |
| `timeout` | Prazo da etapa em milissegundos; padrão de cinco minutos, máximo de 24 horas |
| `retries` | Tentativas adicionais, de 0 a 5; use apenas com operações repetíveis |
| `env` | Entradas explícitas de ambiente |
| `condition` | Uma pequena expressão de parâmetro, como `params.enabled` ou `params.stage == 'test'` |

Um script Xec recebe `params`, `$` para comandos locais e `$target` para o alvo selecionado. O TypeScript é executado em um processo filho local; selecionar um nó remoto não move esse interpretador para o nó. Use `$target` para comandos remotos. O servidor resolve credenciais SSH a partir do registro de nós e do vault e exige uma chave de host confiável. O navegador nunca recebe credenciais.

Etapas shell recebem parâmetros como JSON em `OMNITRON_PARAMS`. A substituição de origem `{{parameter}}` é rejeitada. Condições sem suporte e gatilhos cron/webhook são rejeitados em vez de ignorados silenciosamente; esta versão oferece suporte a gatilhos manuais. O Xec valida o grafo completo de dependências antes que qualquer etapa seja executada.

A partir do Omnitron 0.3.5 com Xec Ops 0.11.4, etapas shell via SSH recebem seu ambiente declarado e `OMNITRON_PARAMS`. Callbacks locais ainda podem ler o ambiente do controlador. Configure credenciais e caminhos no nó que os possui.

## Executar uma release fixada {#execute-a-pinned-release}

Use `kind: 'release'` quando uma operação precisar executar um membro compilado de uma
release de aplicação instalada. A definição fixa um artefato produtor e uma entrada
relativa ao pacote. O Omnitron verifica a instalação selecionada e usa o Node do
proprietário de execução residente por meio do executor Xec existente. A definição não
contém nenhum caminho físico de instalação nem caminho de interpretador.

Um chamador executando em sua entrada de inicialização compilada registrada pode obter
a identidade do produtor por meio da API pública de runtime:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`,
`projectCommit` e `frameworkCommit`. Um artefato importado mantém seu produtor;
a execução registra a release consumidora selecionada separadamente. A entrada deve ser
um membro JavaScript físico compilado do mesmo fechamento verificado. Argumentos são
elementos literais de array; parâmetros permanecem em JSON em `OMNITRON_PARAMS`.

Prepare e selecione a release por meio do ciclo de vida normal da stack antes de
admitir o pipeline. A admissão verifica novamente a instalação, a identidade da
origem, a release selecionada, a declaração, o ambiente e a vinculação do
proprietário nativo antes de cada tentativa. Ela não instala nem prepara um artefato
ausente, não provisiona infraestrutura, não altera a seleção de release nem inicia a
aplicação. Esse contrato oferece suporte a stacks locais com propriedade independente;
alvos de release remotos são recusados. Ele mantém o proprietário admitido durante a
execução. A verificação completa repetida pode ser custosa para fechamentos grandes.

Use os comandos normais de salvar/executar do pipeline ou o editor JSON avançado do
Console. Salvar mantém o alvo e os argumentos. Alterar o proprietário pode alterar a
instalação física verificada sem alterar a definição lógica, o ID ou o histórico;
selecionar um produtor diferente exige uma atualização revisada explícita. Os detalhes
da execução mostram, por tentativa, o artefato, a árvore instalada, o executável, o
alvo, o tempo de vida do proprietário nativo, o ID do processo e a impressão digital
do ambiente. Os valores do ambiente não são copiados para essa evidência.

A etapa de release não pode definir `PATH`, `NODE_OPTIONS` ou `NODE_PATH`. A aplicação
verificada fornece suas opções do Node apenas para recursos. Controles de carregador
`LD_*` e `DYLD_*` herdados ou declarados são recusados; os caminhos de bibliotecas
Linux são derivados apenas do fechamento verificado. `cwd` deve ser um diretório
físico absoluto, e a saída da aplicação deve ficar fora da instalação imutável.

## Revisão e autoridade {#review-and-authority}

Todo método público de pipeline exige `admin`. A invocação revalida a sessão humana, incluindo o papel atual da conta. Mutações sensíveis devem gravar uma intenção de auditoria antes de entrar em vigor; uma falha na gravação de auditoria nega a operação. O socket Unix exclusivo do proprietário continua sendo uma interface administrativa autorizada pelo sistema operacional.

A revisão da execução mostra origem, nome e ID do alvo, diretório de trabalho, dependências, novas tentativas, condição e ambiente. Expanda cada etapa antes de admiti-la.

A definição carrega uma `revision` SHA-256. O Console envia a revisão exibida para revisão; a CLI busca a definição selecionada imediatamente antes da admissão. Chamadores diretos de RPC e MCP devem fornecer `expectedRevision` tanto para execução quanto para atualizações. Se a origem, os alvos, o ambiente ou outros campos armazenados da definição tiverem sido alterados, a admissão falha antes de inserir uma execução. Isso é controle de concorrência otimista, não um fluxo separado de aprovação por múltiplas pessoas.

O histórico por etapa registra um resumo criptográfico (digest) da definição admitida, o ID do alvo, o ator, as tentativas, os tempos, o resultado e stdout/stderr limitados. Novas admissões mantêm de forma privada a definição serializada para recuperação na fronteira entre etapas. Elas não arquivam diretórios de trabalho arbitrários nem resolvem efeitos externos desconhecidos.

## Atualização de integrações existentes {#upgrading-existing-integrations}

Revise as definições salvas e seus chamadores ao atualizar o contrato de pipeline:

- Os nomes das etapas são identificadores estáveis de 1 a 80 letras, dígitos, sublinhados, pontos ou hífens. Atualize as referências de dependência ao renomear uma etapa.
- Chamadores diretos de RPC buscam a definição e enviam sua `revision` como `expectedRevision`. Antes de atualizar, exija `conditionalUpdates: true` nessa resposta; daemons mais antigos ignoram campos extras na requisição e não conseguem impor uma pré-condição de atualização. Um operador recorrente deve fixar a revisão revisada e interromper o envio após um conflito até que o operador revise a alteração; ele não deve aceitar automaticamente uma definição mais nova.
- Substitua a interpolação de código-fonte por parâmetros de dados e remova descritores de gatilho sem suporte. Agendadores externos existentes podem continuar despachando execuções manuais.
- Novas integrações vinculadas a release usam `kind: 'release'` e uma identidade de artefato produtor. O proprietário resolve o executável físico. Definições shell existentes que comparam caminhos absolutos ou valores de `PATH` gerados precisam de um chamador revisado separadamente e de uma atualização condicional explícita da definição; este contrato do framework não as reescreve automaticamente.

Valide as definições atualizadas antes de habilitar o envio recorrente. Registrar novamente uma definição é separado de executar suas etapas de implantação ou publicação.

Uma aplicação recorrente fixada não fixa automaticamente os programas iniciados por etapas shell. Empacote pontos de entrada de execução única junto com a aplicação e use um alvo de release para esses membros compilados. Mantenha os diretórios de dados mutáveis separados. O despachante deve exigir o alvo, os argumentos, o ambiente e a revisão revisados. Mudar para outro produtor exige uma atualização condicional explícita da definição; ele não deve aceitar silenciosamente um pipeline alterado nem compilar um auxiliar a partir de um checkout de desenvolvimento durante uma execução em produção.

## Progresso e falhas {#progress-and-failure}

O Console mostra os estados individuais das etapas, o tempo decorrido, a contagem de tentativas, os códigos de saída e a saída. Abra uma execução para ver detalhes; a tabela de histórico busca resumos sem baixar a saída de cada execução. Uma atualização com falha é exibida como dados desatualizados. Em janelas estreitas, os detalhes usam toda a área de visualização e códigos ou saídas longos permanecem dentro da sua área de rolagem.

`omnitron pipeline cancel <run-id>` primeiro registra `cancelling`, sinaliza o trabalho ativo e aguarda o encerramento do executor antes de retornar `{ success, status?, unconfirmed? }`. O cancelamento não desfaz gravações remotas nem prova que um processo remoto desanexado foi interrompido; etapas dependentes não são iniciadas após o cancelamento. Se a resposta RPC de cancelamento for perdida ou falhar, a CLI e o Console conciliam o estado lendo a execução original via `getRunStatus` sem tentar novamente automaticamente (`pipeline cancel` emite `{ runId, outcome: 'unconfirmed', observedStatus }` e encerra com `1`). `pipeline status` e o histórico/detalhes de execução do Console alertam os operadores para verificar o trabalho remoto em execuções com estado `cancelling`, `cancelled` e `interrupted`. Uma reinicialização do daemon marca execuções inacabadas como `interrupted`; ele nunca reproduz operações automaticamente. Inspecione os efeitos externos antes de tentar novamente uma execução interrompida.

Cada etapa remota registra `remoteOutcome: 'unconfirmed'` de forma durável antes do envio, aborta novas tentativas em caso de incerteza ou falha e faz a transição para `remoteOutcome: 'completed'` apenas após uma saída confirmada (`exitCode >= 0`, `exitCode === 0` para `xec`, não abortada e não encerrada por sinal). `pipeline status` imprime `· remote command <unconfirmed|completed>` por etapa. Execuções que contêm qualquer etapa com `remoteOutcome === 'unconfirmed'` forçam o status `interrupted` em builds do emissor, bloqueiam a continuação e a recuperação de etapas (`completedStep`/`recoverableStep`) e retêm os recibos de `releaseBuild` e de confirmação de implantação na CLI, no Console (`Unconfirmed` na atividade de implantação), em `preparationFromRun` e em `deploymentConfirmed`.

Tentativas de release mantêm evidências de execução `prepared`, `started`,
`completed` ou `unconfirmed`. Se a execução começou, mas sua vinculação ou conclusão
durável não puder ser confirmada, a tentativa fica como `unconfirmed` e novas
tentativas automáticas são recusadas. A recuperação marca tentativas
prepared/started inacabadas como não confirmadas enquanto preserva tentativas
concluídas. A ausência de confirmação de inicialização (spawn) não prova que nenhum
efeito ocorreu. Inspecione os efeitos antes de executar novamente de forma
explícita. A prova do proprietário é uma observação, não uma concessão (lease) de
processo do sistema operacional nem uma garantia de execução exatamente uma vez.

Grupos de processos locais e canais SSH do Xec participam do cancelamento. Um comando que desanexa deliberadamente um processo remoto pode sobreviver ao seu canal SSH; o fechamento do canal não é prova de que todo efeito colateral remoto foi interrompido. Use jobs gerenciados do Omnitron ou um playbook explicitamente reversível para serviços de longa duração.

## Propriedade de SSH e efeitos incertos {#ssh-ownership-and-uncertain-effects}

O Omnitron detém a autorização, as identidades confiáveis de nós, o estado durável das
operações, a auditoria e a apresentação. O Xec detém a autenticação SSH, a verificação
de hosts, a reutilização de conexões, os canais, o SFTP, o encaminhamento e o
cancelamento. As aplicações devem usar a API e os tipos públicos do Xec em vez de
importar sua biblioteca de transporte ou adicionar um pool de conexões paralelo.

O Xec 0.12 distingue `outcome-unknown` de uma falha de comando
conhecida: perder uma resposta após o envio não prova se uma operação foi executada.
A fronteira de execução recusa a repetição automática e expõe `recoverable: false`.
Inspecione o efeito remoto ou concilie um recibo de operação antes de tentar novamente
de forma explícita. A interrupção do SFTP pode deixar um destino parcial; auxiliares
de upload e download não são transações atômicas de implantação. O modelo de operação
durável do Omnitron deve preservar essa distinção tanto na CLI quanto no Console.

A [lista de verificação de release](./release-readiness.md) distingue este candidato
de código-fonte verificado do comportamento instalado da frota. A publicação de
dependências e a ativação coordenada permanecem etapas separadas. Aplicações existentes
não precisam de uma dependência direta de transporte SSH.

## Limites de recursos {#resource-bounds}

| Recurso | Limite |
| --- | --- |
| Etapas por definição | 32 |
| Execuções ativas por daemon | 8 |
| Etapas simultâneas por execução | 4 |
| Código-fonte por etapa | 128 KiB |
| Parâmetros | 64 valores escalares JSON, 16 KiB no total |
| stdout/stderr retidos | 32 KiB por fluxo e etapa |
| Requisição de histórico | No máximo 200 resumos |

A persistência de saída é limitada em taxa e aguardada, aplicando contrapressão em vez de iniciar gravações ilimitadas no banco de dados. O fluxo SSH do Xec respeita a contrapressão de escrita e evita uma segunda captura ilimitada. O histórico informa o truncamento explicitamente. Valores conhecidos de parâmetros/credenciais e blocos de chave privada são ocultados; a ocultação é de melhor esforço e não substitui o isolamento de segredos.

O daemon expõe contadores de execução com rótulos limitados e histogramas de duração por meio do caminho existente de métricas do Titan. Código, parâmetros de usuário e IDs de execução não são rótulos de métricas. Consulte [Observabilidade](./observability.md) para consultar sinais e [Acesso ao Console](./access.md) para concessões efetivas.
