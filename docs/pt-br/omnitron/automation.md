---
id: "pt-br/omnitron/automation"
slug: "/pt-br/docs/omnitron/automation"
title: "Automação Xec"
description: "Crie, revise, execute e inspecione pipelines Xec delimitados pelo Console e pela CLI."
locale: "pt-br"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Automação Xec {#xec-automation}

Use **Pipelines** no Console para criar uma automação, revisar seu código-fonte e alvos, executá-la com parâmetros e inspecionar cada etapa. As definições pertencem ao daemon. Desde a versão 0.4.13, selecionar um projeto ou stack exibe as definições cujas etapas de release ou deploy têm esse projeto ou stack como alvo. As execuções usam os alvos capturados na admissão. O workspace do Omnitron inclui definições somente shell e execuções mais antigas sem alvos registrados. O backend verifica a autorização do operador em cada operação. A CLI chama o mesmo serviço `OmnitronPipelines`. O Omnitron é responsável pela autoridade, pelo estado persistente das execuções e pela apresentação; `@xec-sh/ops` é responsável pelo grafo de execução, novas tentativas e cancelamento; `@xec-sh/core` é responsável pela execução de processos locais e via SSH.

Este executor é destinado a administradores confiáveis. Um processo filho separado impede que um script bloqueie o event loop JavaScript do daemon, mas **não** isola seu sistema de arquivos, rede ou privilégios do sistema operacional. Não forneça o socket do daemon local nem este executor a um agente não confiável. Consulte o [design de integração de agentes](./agents.md).

No Omnitron 0.4.15, o editor de dependências do Console permite conectar etapas do pipeline e revisar suas predecessoras pelo teclado. Ele salva as mesmas arestas `dependsOn` que a CLI lê, e o servidor valida o grafo antes de salvá-lo. Os critérios de aceitação para operações adicionais de workflow e esperas duráveis estão no [contrato de runtime de workflow](./workflow-runtime.md).

Para eventos de espaço em disco, limites, notificações locais e encaminhamento de uma tarefa para um membro do Studio, abra **Flows**. Um fluxo pode solicitar revisão ou iniciar um pipeline somente de release já aprovado. [Fluxos de eventos](./flows.md)

## Primeira automação {#first-automation}

Salve isto como `inspect.json`, substituindo o diretório de trabalho por um diretório de projeto existente:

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
`omnitron pipeline qualify-recovery <verifier> <input>` para verificação de backups
e qualificação de recuperação em migrações.

`parameters.json` contém um objeto JSON, por exemplo `{"label":"candidate"}`. Mantenha arquivos privados de parâmetros fora do controle de versão. Os valores dos parâmetros trafegam como dados e são representados como `[provided]` no histórico de execuções. Isso não torna segura a impressão ou cópia deliberada de um segredo.

Todo comando de pipeline suporta a flag global `--json` ou `OMNITRON_OUTPUT=json`. Solicitações bem-sucedidas emitem um objeto `{ok: true, data: ...}` na saída padrão (`stdout`); falhas de solicitação emitem `{ok: false, error: ...}` na saída de erro (`stderr`). Uma solicitação de status para uma execução com falha, cancelada ou interrompida ainda retorna seu registro, com código de saída 1.

Para atualizar uma automação existente sem substituir sua identidade ou histórico de execuções, primeiro revise sua definição e `revision` em `omnitron --json pipeline list` e, em seguida, execute:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

A atualização compara essa revisão dentro de uma transação de banco de dados. Se outro editor tiver alterado a definição, o salvamento falha sem sobrescrever o trabalho dele. O Console envia a revisão carregada quando o editor foi aberto e mantém seu rascunho em caso de conflito. Reabra a definição atual e concilie ambas as edições antes de salvar novamente. Prefira usar IDs quando os nomes forem ambíguos.

## Solicitações duráveis {#durable-requests}

**Disponível a partir do Omnitron 0.4.13.**
Atualize o controlador e seus clientes juntos antes de usar estes comandos.
Os novos clientes exigem `prepareRun` e `startRun`; eles não fazem fallback silencioso
para o endpoint de execução não idempotente de um daemon mais antigo.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Use `omnitron pipeline start` para admitir uma solicitação salva. Gere e retenha o
UUID antes do envio. A preparação salva uma solicitação em
`awaiting-review`, vinculada à revisão da definição e a um compromisso privado com chave
sobre seus parâmetros. Ela não executa comandos nem ocupa nenhum worker. Leia
`review.digest` desse registro, revise a definição e depois inicie o mesmo ID
com esse digest e os mesmos parâmetros. Os valores dos parâmetros são fornecidos novamente;
eles não são copiados para o registro de admissão. Outro administrador pode aprová-la;
o recibo distingue `triggeredBy` de `startedBy`.

O Console usa a mesma sequência: **Executar → Preparar solicitação → Executar automação**.
Fechar a caixa de diálogo mantém a solicitação pendente no histórico. Reabra-a com
**Revisar solicitação**, ou cancele-a sem iniciar trabalho. O MCP expõe as mesmas
operações `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Essas
continuam sendo ferramentas administrativas, não um sandbox para agentes não confiáveis.

Uma atualização condicional no banco de dados reivindica uma solicitação uma única vez. Se uma resposta for perdida, consulte
seu ID ou repita `start` com o mesmo digest e parâmetros. Um recibo concluído
permanece recuperável após a reinicialização do daemon. Repetir uma solicitação com
outro pipeline, revisão ou conjunto de parâmetros é rejeitado. Uma definição editada
invalida uma revisão não iniciada; prepare uma nova solicitação para a nova definição.

Projetos de release registrados têm um limite de duas execuções dentro do limite de oito execuções
do daemon. Pipelines shell e TypeScript sem escopo compartilham uma cota separada de duas execuções.
Uma revisão em espera não ocupa slot, portanto outro projeto pode concluir de forma independente.
A rejeição por capacidade mantém a solicitação original aguardando revisão; ela não
cria um comando substituto nem enfileira silenciosamente uma tarefa sem limites.

## Continuar um grafo interrompido {#continue-an-interrupted-graph}

O Omnitron retém a definição exata admitida de forma privada. Alterar a
automação editável não altera uma execução existente. Após uma interrupção:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspeciona as evidências no receptor; `omnitron pipeline resume` continua um checkpoint revisado.
`recovery` lista etapas `completed`, `pending` e `blocked`. Leia seu
`digest` atual antes de retomar. Etapas confirmadas nunca são executadas novamente. Etapas sem um
registro de despacho persistido continuam no grafo Xec existente. Operações iniciadas de shell,
TypeScript e compiled-entry com efeitos desconhecidos bloqueiam a continuação;
não existe uma operação insegura de "forçar sucesso". A reconciliação é somente leitura no
receptor e atualiza apenas as evidências locais. Forneça os parâmetros originais;
o compromisso privado salvo rejeita valores diferentes. Repetir a mesma retomada
retorna seu recibo existente. Um checkpoint obsoleto é rejeitado.

O Console expõe **Inspecionar recibos remotos** e **Continuar etapas restantes** nos
detalhes da execução. O MCP usa `pipeline.reconcile` e `pipeline.resume` com as mesmas
verificações de revisão e autoridade. Essa é uma recuperação no limite de etapa, não uma retomada de
pilhas JavaScript ou scripts arbitrários no meio da execução. O histórico de definições não congela
um diretório de trabalho arbitrário. Etapas de release seladas mantêm sua verificação separada de
payload. A deduplicação termina quando o histórico terminal é excluído.

## Reconciliar um deploy remoto {#reconcile-a-remote-deployment}

Uma etapa de deploy invoca o ciclo de vida comum de stack do ProjectService, incluindo
suas verificações de release, bloqueios e transporte de nó. Obtenha o digest do manifesto do release
e uma análise de preservação no fluxo de trabalho normal da stack antes de salvar esta etapa:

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

Substitua ambos os placeholders de digest por valores analisados. O alvo deve ser uma stack
remota ou em cluster. Sobrescritas de shell, ambiente, diretório de trabalho e novas tentativas são
proibidas: o deploy nativo é dono dessas mecânicas. Use o editor JSON avançado
ou `pipeline save`; o editor visual preserva o alvo.

Antes do despacho, a execução persiste seu conjunto esperado de nó/aplicação/artefato.
Após uma resposta perdida, a reconciliação lê recibos novos de **verified-launch**
de cada réplica esperada. Ela verifica releases de produtor e consumidor, manifesto,
artefato, evidências da árvore instalada e estado ao vivo da aplicação. Réplicas ausentes,
posicionamentos alterados, payloads modificados e nós inacessíveis permanecem não confirmados.
O release selecionado e arquivos em disco por si sós não podem confirmar um deploy em execução.

Uma observação correspondente tem base `observed-target`: o release desejado está agora
em execução, mas isso não prova qual solicitação causou sua inicialização nem que efeitos
de negócio arbitrários tenham sido bem-sucedidos. A reconciliação nunca faz redeploy. Quando cada recibo
corresponder, revise o novo digest de recuperação e continue as etapas dependentes. O cancelamento
interrompe etapas posteriores e aguarda a estabilização de uma operação nativa já despachada;
ele não reverte o deploy. Despacho outbox entre controladores, reconciliação arbitrária
de conectores e efeitos de negócio exatamente-uma-vez permanecem fora do escopo.

## Etapas e alvos {#steps-and-targets}

| Campo | Significado |
| --- | --- |
| `name` | Chave única no grafo, 1–80 letras, dígitos, `_`, `.` ou `-` |
| `kind` | `shell` por padrão; `xec` para TypeScript; `release` para um ponto de entrada compilado fixado; `deploy` para uma stack remota analisada; `build-issuer` como etapa 0 de um workflow de build fixado (seguida por etapas locais `xec` dependentes sem novas tentativas) |
| `run` | Código shell ou script TypeScript; ausente em etapas release/deploy |
| `target` | Release: projeto, stack, aplicação, artefato e ponto de entrada; deploy: projeto, stack, ID do release, manifesto e análise de preservação |
| `args` | Somente etapa release: strings literais de argumento |
| `cwd` | Diretório de trabalho existente; importações de módulo resolvem relativamente a ele |
| `nodeId` | ID de nó registrado; omissão ou `local` seleciona a máquina local |
| `dependsOn` | Nomes das etapas que devem concluir primeiro |
| `timeout` | Prazo limite da etapa em milissegundos; padrão de cinco minutos, máximo de 24 horas |
| `retries` | Tentativas adicionais, 0–5; use apenas com operações repetíveis |
| `env` | Entradas explícitas de ambiente |
| `condition` | Uma pequena expressão de parâmetro, como `params.enabled` ou `params.stage == 'test'` |

Um script Xec recebe `params`, `$` para comandos locais e `$target` para o alvo selecionado. O TypeScript é executado em um processo filho local; selecionar um nó remoto não move esse interpretador para o nó. Use `$target` para comandos remotos. O servidor resolve credenciais SSH a partir do registro de nós e do cofre, e exige uma chave de host confiável. O navegador nunca recebe credenciais.

Etapas shell recebem parâmetros como JSON em `OMNITRON_PARAMS`. A substituição de código-fonte `{{parameter}}` é rejeitada. Condições não suportadas e gatilhos cron/webhook são rejeitados em vez de ignorados silenciosamente; esta versão suporta gatilhos manuais. O Xec valida o grafo completo de dependências antes que qualquer etapa seja executada.

A partir do Omnitron 0.3.5 com Xec Ops 0.11.4, etapas shell via SSH recebem seu ambiente declarado e `OMNITRON_PARAMS`. Callbacks locais ainda podem ler o ambiente do controlador. Configure credenciais e caminhos no nó que os possui.

## Execute uma release fixada {#execute-a-pinned-release}

Use `kind: 'release'` quando uma operação precisar executar um membro compilado de uma release de aplicativo instalada. A definição fixa um artefato produtor e um ponto de entrada relativo ao pacote. O Omnitron verifica a instalação selecionada e utiliza o Node do proprietário de execução residente por meio do executor Xec existente. A definição não contém nenhum caminho físico de instalação nem caminho de interpretador.

Um chamador em execução em seu ponto de entrada de inicialização compilado e registrado pode obter a identidade do produtor por meio da API pública de runtime:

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

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` e `frameworkCommit`. Um artefato importado mantém seu produtor; a execução registra separadamente a release consumidora selecionada. O ponto de entrada deve ser um membro JavaScript compilado físico do mesmo fechamento verificado. Os argumentos são elementos literais de array; os parâmetros permanecem em JSON em `OMNITRON_PARAMS`.

Prepare e selecione a release por meio do ciclo de vida normal da stack antes de admitir o pipeline. A admissão verifica novamente a instalação, a identidade de origem, a release selecionada, a declaração, o ambiente e o vínculo com o proprietário nativo antes de cada tentativa. Ela não instala nem prepara um artefato ausente, não provisiona infraestrutura, não altera a seleção de release e não inicia o aplicativo. Esse contrato oferece suporte a stacks locais com propriedade independente; alvos de release remotos são recusados. Ele mantém o proprietário admitido durante a execução. A verificação completa repetida pode ser custosa para fechamentos grandes.

Use os comandos normais de salvar e executar do pipeline ou o editor JSON Avançado do Console. Salvar preserva o alvo e os argumentos. Alterar o proprietário pode mudar a instalação física verificada sem alterar a definição lógica, o ID ou o histórico; escolher outro produtor requer uma atualização intencional após revisão. As informações da execução exibem, por tentativa, o artefato, a árvore instalada, o executável, o alvo, o tempo de vida do proprietário nativo, o ID do processo e a impressão digital do ambiente. Os valores das variáveis de ambiente não são copiados para essa evidência.

A etapa de release não pode definir `PATH`, `NODE_OPTIONS` ou `NODE_PATH`. O aplicativo verificado fornece suas opções do Node apenas para recursos. Controles de carregador `LD_*` e `DYLD_*` herdados ou declarados são recusados; os caminhos de biblioteca do Linux são derivados apenas do fechamento verificado. `cwd` deve ser um diretório físico absoluto, e a saída do aplicativo deve ficar fora da instalação imutável.

## Revisão e autoridade {#review-and-authority}

Todo método público de pipeline exige `admin`. A invocação revalida a sessão humana, incluindo o papel atual da conta. Mutações sensíveis devem gravar uma intenção de auditoria antes de entrar em vigor; uma falha na gravação da auditoria nega a operação. O socket Unix exclusivo do proprietário continua sendo uma interface administrativa autorizada pelo sistema operacional.

A revisão da execução mostra código-fonte, nome e ID do alvo, diretório de trabalho, dependências, tentativas de repetição, condição e ambiente. Expanda cada etapa antes de admiti-la.

A definição carrega um `revision` SHA-256. O Console envia a revisão exibida para conferência; a CLI busca a definição selecionada imediatamente antes da admissão. Chamadores diretos de RPC e MCP devem fornecer `expectedRevision` tanto para execução quanto para atualizações. Se o código-fonte, os alvos, o ambiente ou outros campos armazenados da definição tiverem sido alterados, a admissão falha antes de inserir uma execução. Isso é controle de concorrência otimista, e não um fluxo separado de aprovação por múltiplas pessoas.

O histórico por etapa registra um digest da definição admitida, o ID do alvo, o ator, as tentativas, os tempos, o resultado e saídas stdout/stderr limitadas. Novas admissões retêm de forma privada a definição serializada para recuperação na fronteira entre etapas. Elas não arquivam diretórios de trabalho arbitrários nem resolvem efeitos externos desconhecidos.

## Atualização de integrações existentes {#upgrading-existing-integrations}

Revise as definições salvas e seus chamadores ao atualizar o contrato de pipeline:

- Os nomes das etapas são identificadores estáveis de 1 a 80 letras, dígitos, sublinhados, pontos ou hifens. Atualize as referências de dependência ao renomear uma etapa.
- Chamadores diretos de RPC buscam a definição e enviam seu `revision` como `expectedRevision`. Antes de atualizar, exija `conditionalUpdates: true` nessa resposta; daemons mais antigos ignoram campos extras na requisição e não conseguem impor uma pré-condição de atualização. Um operador recorrente deve fixar a revisão conferida e interromper o despacho após um conflito até que o operador analise a mudança; ele não deve aceitar automaticamente uma definição mais nova.
- Substitua a interpolação no código-fonte por parâmetros de dados e remova descritores de gatilho sem suporte. Agendadores externos existentes podem continuar despachando execuções manuais.
- Novas integrações vinculadas a release usam `kind: 'release'` e uma identidade de artefato produtor. O proprietário resolve o executável físico. Definições de shell existentes que comparam caminhos absolutos ou valores de `PATH` gerados precisam de um chamador avaliado separadamente e de uma atualização condicional dedicada da definição; este contrato de framework não as reescreve automaticamente.

Valide as definições atualizadas antes de habilitar o despacho recorrente. Registrar novamente uma definição é uma operação separada da execução de suas etapas de implantação ou publicação.

Um aplicativo recorrente fixado não fixa automaticamente os programas iniciados por etapas de shell. Empacote pontos de entrada únicos com o aplicativo e use um alvo de release para esses membros compilados. Mantenha os diretórios de dados mutáveis separados. O despachante deve exigir o alvo, os argumentos, o ambiente e a revisão conferidos. Mudar para outro produtor requer uma atualização condicional dedicada da definição; ele não deve aceitar silenciosamente um pipeline alterado nem compilar um auxiliar a partir de um checkout de desenvolvimento durante uma execução de produção.

## Progresso e falhas {#progress-and-failure}

O Console mostra os estados individuais das etapas, o tempo decorrido, a contagem de tentativas, os códigos de saída e a saída gerada. Abra uma execução para ver mais informações; a tabela de histórico busca resumos sem baixar a saída de cada execução. Uma atualização com falha é exibida como dados desatualizados. Em janelas estreitas, as informações usam toda a área de visualização e códigos ou saídas longas permanecem dentro de sua área de rolagem.

`omnitron pipeline cancel <run-id>` primeiro registra `cancelling`, sinaliza o trabalho ativo e aguarda o encerramento do executor antes de retornar um estado terminal. Etapas dependentes não são iniciadas após o cancelamento. Uma reinicialização do daemon marca execuções inacabadas como `interrupted`; ela nunca reproduz operações automaticamente. Inspecione os efeitos externos antes de tentar executar novamente uma execução interrompida.

Tentativas de release retêm evidências de execução `prepared`, `started`, `completed` ou `unconfirmed`. Se a execução tiver começado, mas seu vínculo ou conclusão durável não puderem ser confirmados, a tentativa fica como `unconfirmed` e novas tentativas automáticas são recusadas. A recuperação marca tentativas inacabadas nos estados prepared/started como não confirmadas, preservando as tentativas concluídas. A ausência de confirmação de inicialização do processo não prova que nenhum efeito tenha ocorrido. Inspecione os efeitos antes de executar novamente de forma intencional. A prova do proprietário é uma observação, não uma concessão de processo do sistema operacional nem uma promessa de execução exatamente uma vez.

Grupos de processos locais e canais SSH do Xec participam do cancelamento. Um comando que desanexa deliberadamente um processo remoto pode sobreviver ao seu canal SSH; o fechamento do canal não prova que todo efeito colateral remoto tenha cessado. Use jobs gerenciados do Omnitron ou um playbook claramente reversível para serviços de longa duração.

## Propriedade de SSH e efeitos incertos {#ssh-ownership-and-uncertain-effects}

O Omnitron é responsável pela autorização, identidades de nós confiáveis, estado durável da operação, auditoria e apresentação. O Xec é responsável pela autenticação SSH, verificação de host, reutilização de conexões, canais, SFTP, encaminhamento e cancelamento. Os aplicativos devem usar a API e os tipos públicos do Xec em vez de importar sua biblioteca de transporte ou adicionar um pool de conexões paralelo.

O Xec 0.12 distingue `outcome-unknown` de uma falha de comando conhecida: perder uma resposta após o despacho não prova se uma operação foi executada. A fronteira de execução recusa a repetição automática e expõe `recoverable: false`. Inspecione o efeito remoto ou concilie um recibo de operação antes de tentar novamente de forma intencional. Uma interrupção de SFTP pode deixar um destino parcial; auxiliares de upload/download não são transações atômicas de implantação. O modelo de operação durável do Omnitron deve preservar essa distinção tanto na CLI quanto no Console.

A [lista de verificação de release](./release-readiness.md) distingue este candidato de código-fonte verificado do comportamento da frota instalada. A publicação de dependências e a ativação coordenada permanecem etapas separadas. Aplicativos existentes não precisam de uma dependência direta de transporte SSH.

## Limites de recursos {#resource-bounds}

| Recurso | Limite |
| --- | --- |
| Etapas por definição | 32 |
| Execuções ativas por daemon | 8 |
| Etapas simultâneas por execução | 4 |
| Código-fonte por etapa | 128 KiB |
| Parâmetros | 64 valores JSON escalares, 16 KiB no total |
| stdout/stderr retido | 32 KiB por fluxo e etapa |
| Solicitação de histórico | No máximo 200 resumos |

A persistência de saída é limitada em taxa e aguardada, aplicando contrapressão em vez de iniciar gravações ilimitadas no banco de dados. O stream SSH do Xec respeita a contrapressão de escrita e evita uma segunda captura ilimitada. O histórico informa o truncamento de forma clara. Valores conhecidos de parâmetros e credenciais e blocos de chave privada são ocultados; a ocultação é de melhor esforço e não substitui o isolamento de segredos.

O daemon expõe contadores de execução com rótulos limitados e histogramas de duração por meio do caminho de métricas existente do Titan. Código, parâmetros de usuário e IDs de execução não são rótulos de métricas. Consulte [Observabilidade](./observability.md) para consultar sinais e [Acesso ao Console](./access.md) para permissões efetivas.
