---
id: "pt-br/omnitron/automation"
slug: "/pt-br/docs/omnitron/automation"
title: "Automação Xec"
description: "Crie, revise, execute e inspecione pipelines Xec delimitados pelo Console e pela CLI."
locale: "pt-br"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Automação Xec {#xec-automation}

Use **Pipelines** no Console para criar uma automação, revisar sua origem e seus destinos, executá-la com parâmetros e inspecionar cada etapa. As definições pertencem ao daemon. Desde a versão 0.4.13, selecionar um projeto ou stack exibe definições cujas etapas de release ou implantação têm esse item como destino. As execuções usam os destinos capturados no momento da admissão. O workspace do Omnitron inclui definições somente de shell e execuções mais antigas sem destinos registrados. O backend verifica a autorização do operador em cada operação. A CLI chama o mesmo serviço `OmnitronPipelines`. O Omnitron é responsável pela autoridade, pelo estado persistente de execução e pela apresentação; o `@xec-sh/ops` é responsável pelo grafo de execução, pelas novas tentativas e pelo cancelamento; e o `@xec-sh/core` é responsável pela execução de processos locais e via SSH.

Este executor destina-se a administradores confiáveis. Um processo filho separado impede que um script bloqueie o event loop JavaScript do daemon, mas **não** isola em sandbox seu sistema de arquivos, sua rede ou seus privilégios no sistema operacional. Não forneça a um agente não confiável o socket local do daemon nem este executor. Consulte o [design de integração de agentes](./agents.md).

No Omnitron 0.4.15, o editor de dependências do Console permite conectar etapas do pipeline e revisar suas predecessoras usando o teclado. Ele salva as mesmas arestas `dependsOn` que a CLI lê, e o servidor valida o grafo antes de salvá-lo. Os critérios de aceitação para operações adicionais de fluxo de trabalho e esperas duráveis estão no [contrato de runtime de fluxo de trabalho](./workflow-runtime.md).

Para eventos de espaço em disco, limites, notificações locais e repasse de uma tarefa a um membro do Studio, abra **Flows**. Um fluxo pode solicitar revisão ou iniciar um pipeline somente de release já aprovado. [Fluxos de eventos](./flows.md)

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` contém um objeto JSON, por exemplo `{"label":"candidate"}`. Mantenha arquivos de parâmetros privados fora do controle de versão. Os valores dos parâmetros trafegam como dados e são representados como `[provided]` no histórico de execuções. Isso não torna segura a impressão ou cópia deliberada de um segredo.

Todos os comandos de pipeline oferecem suporte à flag global `--json` ou a `OMNITRON_OUTPUT=json`. Solicitações bem-sucedidas emitem um objeto `{ok: true, data: ...}` na saída padrão (stdout); falhas de solicitação emitem `{ok: false, error: ...}` na saída de erro (stderr). Uma consulta de status para uma execução que falhou, foi cancelada ou foi interrompida ainda retorna seu registro, com código de saída 1.

Para atualizar uma automação existente sem substituir sua identidade ou seu histórico de execuções, primeiro revise sua definição e sua `revision` em `omnitron --json pipeline list` e, em seguida, execute:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

A atualização compara essa revisão dentro de uma transação de banco de dados. Se outro editor alterou a definição, o salvamento falha sem sobrescrever o trabalho dele. O Console envia a revisão carregada quando seu editor foi aberto e mantém seu rascunho em caso de conflito. Reabra a definição atual e concilie ambas as edições antes de salvar novamente. Dê preferência a IDs quando os nomes forem ambíguos.

## Solicitações duráveis {#durable-requests}

**Disponível a partir do Omnitron 0.4.13.**
Atualize o controlador e seus clientes em conjunto antes de usar esses comandos.
Os novos clientes exigem `prepareRun` e `startRun`; eles não recorrem silenciosamente
ao endpoint de execução não idempotente de um daemon mais antigo.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Use `omnitron pipeline start` para admitir uma solicitação salva. Gere e guarde o
UUID antes do envio. A preparação salva uma solicitação em
`awaiting-review`, vinculada à revisão da definição e a um compromisso privado com chave
para seus parâmetros. Ela não executa comandos nem ocupa nenhum worker. Leia
`review.digest` desse registro, revise a definição e, então, inicie o mesmo ID
com esse digest e os mesmos parâmetros. Os valores dos parâmetros são informados novamente;
eles não são copiados para o registro de admissão. Outro administrador pode aprová-la;
o recibo diferencia `triggeredBy` de `startedBy`.

O Console usa a mesma sequência: **Executar → Preparar solicitação → Executar automação**.
Fechar a caixa de diálogo mantém a solicitação pendente no histórico. Reabra-a com
**Revisar solicitação** ou cancele-a sem iniciar trabalho. O MCP expõe as mesmas
operações `pipeline.prepare`, `pipeline.start` e `pipeline.status`. Essas
continuam sendo ferramentas administrativas, não uma sandbox para agentes não confiáveis.

Uma atualização condicional no banco de dados reivindica a solicitação uma única vez. Se uma resposta for perdida, consulte
seu ID ou repita `start` com o mesmo digest e os mesmos parâmetros. Um recibo concluído
permanece recuperável após a reinicialização do daemon. Repetir uma solicitação com
outro pipeline, outra revisão ou outro conjunto de parâmetros é rejeitado. Uma definição editada
invalida uma revisão ainda não iniciada; prepare uma nova solicitação para a nova definição.

Projetos de release registrados têm um limite de duas execuções dentro do limite de oito execuções
do daemon. Pipelines de shell e TypeScript sem escopo compartilham uma cota separada de duas execuções.
Uma revisão em espera não ocupa nenhum slot, permitindo que outro projeto termine de forma independente.
A rejeição por capacidade mantém a solicitação original aguardando revisão; ela não
cria um comando substituto nem enfileira silenciosamente uma tarefa ilimitada.

## Continuar um grafo interrompido {#continue-an-interrupted-graph}

A branch de desenvolvimento `main` retém de forma privada a definição exata admitida. Alterar a
automação editável não altera uma execução existente. Após uma interrupção:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` inspeciona as evidências no receptor; `omnitron pipeline resume` continua um checkpoint revisado.
`recovery` lista as etapas `completed`, `pending` e `blocked`. Leia seu
`digest` atual antes de retomar. Etapas confirmadas nunca são executadas novamente. Etapas sem um
registro de envio persistido continuam no grafo Xec existente. Operações iniciadas de shell,
TypeScript e entrada compilada com efeitos desconhecidos bloqueiam a continuação;
não existe uma operação insegura de "forçar sucesso". A reconciliação é somente leitura no
receptor e atualiza apenas as evidências locais. Forneça os parâmetros originais;
o compromisso privado salvo rejeita valores diferentes. Repetir a mesma retomada
retorna o recibo existente. Um checkpoint desatualizado é rejeitado.

O Console expõe **Inspecionar recibos remotos** e **Continuar etapas restantes** nos
detalhes de execução. O MCP usa `pipeline.reconcile` e `pipeline.resume` com as mesmas
verificações de revisão e autoridade. Trata-se de recuperação em fronteira de etapa, não de retomada de
pilhas JavaScript ou scripts arbitrários no meio do caminho. O histórico de definições não congela
um diretório de trabalho arbitrário. Etapas de release seladas mantêm sua verificação separada de payload.
A deduplicação termina quando o histórico terminal é excluído.

## Reconciliar uma implantação remota {#reconcile-a-remote-deployment}

Uma etapa de implantação invoca o ciclo de vida comum de stack do ProjectService, incluindo
suas verificações de release, bloqueios e transporte de nó. Obtenha o digest do manifesto de release
e uma revisão de preservação no fluxo normal da stack antes de salvar esta etapa:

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

Substitua ambos os placeholders de digest por valores revisados. O destino deve ser uma stack remota
ou de cluster. Sobrescritas de shell, ambiente, diretório de trabalho e novas tentativas são
proibidas: a implantação nativa controla esses mecanismos. Use o editor JSON Avançado
ou `pipeline save`; o editor visual preserva o destino.

Antes do envio, a execução persiste o conjunto esperado de nó/aplicação/artefato.
Após uma resposta perdida, a reconciliação lê recibos recentes de **lançamento verificado** (**verified-launch**)
de todas as réplicas esperadas. Ela verifica os releases de produtor e consumidor, manifesto,
artefato, evidências da árvore instalada e estado ativo da aplicação. Réplicas ausentes,
posicionamentos alterados, payloads modificados e nós inacessíveis permanecem não confirmados.
O release selecionado e os arquivos em disco, por si sós, não confirmam uma implantação em execução.

Uma observação correspondente tem base `observed-target`: o release desejado está agora
em execução, mas isso não prova qual solicitação causou seu lançamento nem que efeitos
de negócio arbitrários tiveram sucesso. A reconciliação nunca reimplanta. Assim que todos os recibos
corresponderem, revise o novo digest de recuperação e continue as etapas dependentes. O cancelamento
interrompe as etapas posteriores e aguarda a conclusão de uma operação nativa já enviada;
ele não reverte a implantação. Envio via outbox entre controladores, reconciliação arbitrária
de conectores e efeitos de negócio exactly-once permanecem fora do escopo.

## Etapas e destinos {#steps-and-targets}

| Campo | Significado |
| --- | --- |
| `name` | Chave única do grafo, com 1–80 letras, dígitos, `_`, `.` ou `-` |
| `kind` | `shell` por padrão; `xec` para TypeScript; `release` para uma entrada compilada fixada; `deploy` para uma stack remota revisada |
| `run` | Código shell ou script TypeScript; ausente para etapas release/deploy |
| `target` | Release: projeto, stack, aplicação, artefato e entrada; deploy: projeto, stack, ID do release, manifesto e revisão de preservação |
| `args` | Somente etapa release: strings literais de argumento |
| `cwd` | Diretório de trabalho existente; importações de módulos são resolvidas em relação a ele |
| `nodeId` | ID do nó registrado; a omissão ou `local` seleciona a máquina local |
| `dependsOn` | Nomes das etapas que devem ser concluídas primeiro |
| `timeout` | Prazo limite da etapa em milissegundos; padrão de cinco minutos, máximo de 24 horas |
| `retries` | Tentativas adicionais, de 0 a 5; use apenas com operações repetíveis |
| `env` | Entradas explícitas de ambiente |
| `condition` | Uma pequena expressão de parâmetro, como `params.enabled` ou `params.stage == 'test'` |

Um script Xec recebe `params`, `$` para comandos locais e `$target` para o destino selecionado. O TypeScript é executado em um processo filho local; selecionar um nó remoto não move esse interpretador para o nó. Use `$target` para comandos remotos. O servidor resolve as credenciais SSH a partir do registro de nós e do vault e exige uma chave de host confiável. O navegador nunca recebe credenciais.

Etapas de shell recebem os parâmetros como JSON em `OMNITRON_PARAMS`. A substituição de código-fonte `{{parameter}}` é rejeitada. Condições sem suporte e gatilhos cron/webhook são rejeitados em vez de serem ignorados silenciosamente; esta versão oferece suporte a gatilhos manuais. O Xec valida o grafo completo de dependências antes que qualquer etapa seja executada.

A partir do Omnitron 0.3.5 com Xec Ops 0.11.4, etapas de shell via SSH recebem o ambiente declarado e `OMNITRON_PARAMS`. Callbacks locais ainda podem ler o ambiente do controlador. Configure credenciais e caminhos no nó que os possui.

## Execute uma release fixada {#execute-a-pinned-release}

Use `kind: 'release'` quando uma operação precisar executar um membro compilado de uma release instalada da aplicação. A definição fixa um artefato produtor e um ponto de entrada relativo ao pacote. O Omnitron verifica a instalação selecionada e usa o Node do proprietário de execução residente por meio do executor Xec existente. A definição não contém nenhum caminho físico de instalação nem caminho de interpretador.

Um chamador em execução no seu ponto de entrada compilado e registrado pode obter a identidade do produtor por meio da API pública de runtime:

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

`artifact` registra `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` e `frameworkCommit`. Um artefato importado mantém seu produtor; a execução registra separadamente a release consumidora selecionada. O ponto de entrada deve ser um membro JavaScript compilado físico do mesmo closure verificado. Os argumentos são elementos literais de array; os parâmetros permanecem em JSON dentro de `OMNITRON_PARAMS`.

Prepare e selecione a release pelo ciclo de vida comum da stack antes de admitir o pipeline. A admissão verifica novamente a instalação, a identidade de origem, a release selecionada, a declaração, o ambiente e a vinculação nativa ao proprietário antes de cada tentativa. Ela não instala nem prepara um artefato ausente, não provisiona infraestrutura, não altera a seleção de release e não inicia a aplicação. Esse contrato oferece suporte a stacks locais com proprietários independentes; alvos de release remotos são recusados. Ele mantém o proprietário admitido durante a execução. A verificação completa repetida pode ser custosa para closures grandes.

Use os comandos comuns de salvar e executar pipelines ou o editor JSON avançado do Console. Ao salvar, o alvo e os argumentos são preservados. Alterar o proprietário pode mudar a instalação física verificada sem modificar a definição lógica, o ID ou o histórico; já a troca para outro produtor exige uma atualização revisada explicitamente. As informações da execução exibem, por tentativa, o artefato, a árvore instalada, o executável, o alvo, o tempo de vida do proprietário nativo, o ID do processo e a impressão digital do ambiente. Os valores das variáveis de ambiente não são copiados para essa evidência.

A etapa de release não pode definir `PATH`, `NODE_OPTIONS` nem `NODE_PATH`. A aplicação verificada fornece suas opções do Node restritas a recursos. Controles de carregador `LD_*` e `DYLD_*` herdados ou declarados são recusados; os caminhos de bibliotecas do Linux são derivados apenas do closure verificado. `cwd` deve ser um diretório físico absoluto, e as saídas da aplicação devem ficar fora da instalação imutável.

## Revisão e autoridade {#review-and-authority}

Todo método público de pipeline exige `admin`. A invocação revalida a sessão humana, incluindo o papel atual da conta. Mutações sensíveis devem gravar uma intenção de auditoria antes de entrar em vigor; uma falha na gravação da auditoria nega a operação. O socket Unix exclusivo do proprietário continua sendo uma interface administrativa autorizada pelo sistema operacional.

A revisão da execução mostra a origem, o nome e o ID do alvo, o diretório de trabalho, as dependências, as novas tentativas, a condição e o ambiente. Expanda cada etapa antes de admiti-la.

A definição carrega uma `revision` SHA-256. O Console envia a revisão exibida para conferência; a CLI busca a definição selecionada imediatamente antes da admissão. Chamadores diretos de RPC e MCP devem fornecer `expectedRevision` tanto para execução quanto para atualizações. Se a origem, os alvos, o ambiente ou outros campos armazenados da definição tiverem mudado, a admissão falha antes de inserir uma execução. Trata-se de controle de concorrência otimista, não de um fluxo separado de aprovação por múltiplas pessoas.

O histórico por etapa registra um resumo criptográfico da definição admitida, o ID do alvo, o ator, as tentativas, os tempos, o desfecho e saídas stdout/stderr limitadas. Novas admissões retêm de forma privada a definição serializada para recuperação nos limites entre etapas. Elas não arquivam diretórios de trabalho arbitrários nem resolvem efeitos externos desconhecidos.

## Atualização de integrações existentes {#upgrading-existing-integrations}

Revise as definições salvas e seus chamadores ao atualizar o contrato de pipeline:

- Os nomes das etapas são identificadores estáveis de 1 a 80 letras, dígitos, sublinhados, pontos ou hifens. Atualize as referências de dependência ao renomear uma etapa.
- Chamadores diretos de RPC buscam a definição e enviam sua `revision` como `expectedRevision`. Antes de atualizar, exija `conditionalUpdates: true` nessa resposta; daemons mais antigos ignoram campos extras da requisição e não conseguem impor uma pré-condição de atualização. Um operador recorrente deve fixar a revisão revisada e interromper o despacho após um conflito até que a alteração seja avaliada; ele não deve aceitar automaticamente uma definição mais recente.
- Substitua a interpolação de código-fonte por parâmetros de dados e remova descritores de gatilho sem suporte. Agendadores externos existentes podem continuar despachando execuções manuais.
- Novas integrações vinculadas a release usam `kind: 'release'` e uma identidade de artefato produtor. O proprietário resolve o executável físico. Definições de shell existentes que comparam caminhos absolutos ou valores de `PATH` gerados precisam de um chamador revisado separadamente e de uma atualização condicional explícita da definição; este contrato do framework não as reescreve automaticamente.

Valide as definições atualizadas antes de habilitar o despacho recorrente. Registrar novamente uma definição é uma ação separada da execução de suas etapas de implantação ou publicação.

Uma aplicação recorrente fixada não fixa automaticamente os programas iniciados por etapas de shell. Empacote os pontos de entrada únicos junto com a aplicação e use um alvo de release para esses membros compilados. Mantenha os diretórios de dados mutáveis separados. O despachante deve exigir o alvo, os argumentos, o ambiente e a revisão analisados. Mudar para outro produtor exige uma atualização condicional explícita da definição; ele não deve aceitar silenciosamente um pipeline alterado nem compilar um utilitário a partir de um checkout de desenvolvimento durante uma execução em produção.

## Progresso e falhas {#progress-and-failure}

O Console exibe o estado individual de cada etapa, o tempo decorrido, a contagem de tentativas, os códigos de saída e a saída gerada. Abra uma execução para ver mais detalhes; a tabela de histórico busca resumos sem baixar a saída de todas as execuções. Uma falha de atualização é exibida como dados desatualizados. Em janelas estreitas, os detalhes usam toda a área de visualização e códigos ou saídas longos permanecem dentro de sua área de rolagem.

`omnitron pipeline cancel <run-id>` registra primeiro `cancelling`, sinaliza o trabalho ativo e aguarda o término do executor antes de retornar um estado terminal. Etapas dependentes não são iniciadas após o cancelamento. Uma reinicialização do daemon marca execuções inacabadas como `interrupted`; ela nunca reproduz operações automaticamente. Inspecione os efeitos externos antes de tentar novamente uma execução interrompida.

Tentativas de release mantêm evidências de execução `prepared`, `started`, `completed` ou `unconfirmed`. Se a execução tiver começado, mas sua vinculação ou conclusão durável não puder ser confirmada, a tentativa fica como `unconfirmed` e novas tentativas automáticas são recusadas. A recuperação marca tentativas inacabadas no estado prepared/started como unconfirmed, preservando as tentativas concluídas. A ausência de confirmação de criação do processo não prova que nenhum efeito ocorreu. Inspecione os efeitos antes de executar novamente de forma explícita. A prova do proprietário é uma observação, não uma concessão de processo do sistema operacional nem uma garantia de execução exatamente uma vez.

Grupos de processos locais e canais SSH do Xec participam do cancelamento. Um comando que desanexa deliberadamente um processo remoto pode sobreviver ao seu canal SSH; o fechamento do canal não prova que todos os efeitos colaterais remotos cessaram. Use jobs gerenciados do Omnitron ou um playbook explicitamente reversível para serviços de longa duração.

## Propriedade de SSH e efeitos incertos {#ssh-ownership-and-uncertain-effects}

O Omnitron detém a autorização, as identidades de nós confiáveis, o estado durável das operações, a auditoria e a apresentação. O Xec detém a autenticação SSH, a verificação de host, o reuso de conexões, os canais, o SFTP, o encaminhamento e o cancelamento. As aplicações devem usar a API do Xec e seus tipos públicos em vez de importar sua biblioteca de transporte ou adicionar um pool paralelo de conexões.

O Xec 0.12 distingue `outcome-unknown` de uma falha conhecida de comando: perder uma resposta após o despacho não prova se uma operação foi executada ou não. O limite de execução recusa a repetição automática e expõe `recoverable: false`. Inspecione o efeito remoto ou concilie um recibo de operação antes de tentar novamente de forma explícita. Uma interrupção de SFTP pode deixar um destino parcial; auxiliares de upload/download não são transações atômicas de implantação. O modelo de operação durável do Omnitron deve preservar essa distinção tanto na CLI quanto no Console.

O [checklist de lançamento](./release-readiness.md) distingue este candidato de origem verificado do comportamento da frota instalada. A publicação de dependências e a ativação coordenada permanecem como etapas separadas. As aplicações existentes não precisam de uma dependência direta de transporte SSH.

## Limites de recursos {#resource-bounds}

| Recurso | Limite |
| --- | --- |
| Etapas por definição | 32 |
| Execuções ativas por daemon | 8 |
| Etapas simultâneas por execução | 4 |
| Código-fonte por etapa | 128 KiB |
| Parâmetros | 64 valores JSON escalares, 16 KiB no total |
| stdout/stderr retidos | 32 KiB por fluxo e etapa |
| Requisição de histórico | No máximo 200 resumos |

A persistência de saída é limitada por taxa e aguardada, aplicando contrapressão em vez de iniciar gravações ilimitadas no banco de dados. O fluxo SSH do Xec respeita a contrapressão de escrita e evita uma segunda captura ilimitada. O histórico informa explicitamente o truncamento. Valores conhecidos de parâmetros/credenciais e blocos de chaves privadas são ocultados; a ocultação é feita no melhor esforço e não substitui o isolamento de segredos.

O daemon expõe contadores de execução com rótulos limitados e histogramas de duração por meio do caminho existente de métricas do Titan. Código, parâmetros de usuário e IDs de execução não são rótulos de métrica. Consulte [Observabilidade](./observability.md) para consultar sinais e [Acesso ao Console](./access.md) para ver as permissões efetivas.
