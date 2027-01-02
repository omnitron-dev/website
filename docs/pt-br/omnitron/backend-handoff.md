---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um proprietário residente mantém os processos das aplicações."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo proprietário das aplicações. `omnitron backend upgrade` substitui o backend enquanto o proprietário residente mantém os PIDs das aplicações, pools, rotas de topologia local, observadores e a captura de logs em disco. As requisições da CLI e do Console pausam durante a substituição e se reconectam em seguida; isso não constitui disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços de sistema operacional separados para o proprietário de execução e o guardião do backend. Um layout legado de serviço único é recusado: desanexar um processo filho não estabelece propriedade independente de serviço. A substituição do proprietário ou de seu runtime Node ainda exige uma janela de manutenção das aplicações.

Para uma introdução visual ao proprietário, guardião, topologia de nós e terminologia do Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar a supervisão local, o Console e as stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas; consulte [atualizações locais do runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio de seu supervisor local | Mantém o proprietário e os processos das aplicações. O fleet não pode atualizar o seu controlador iniciador. |
| Substituir backends gerenciados remotos | `fleet rollout` ou **Nodes → Managed backend updates** no Console | Usa builds selados e um único recibo durável compartilhado entre a CLI e o Console. |
| Inicializar um guardião independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o proprietário selecionados. |
| Substituir o pacote de workspace de um host acoplado | `fleet upgrade` ou **Advanced · workspace source bundle upgrades** no Console | Usa o contrato legado entre host e aplicação e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um proprietário independente ainda exige uma janela de manutenção das aplicações. Nem um plano de fleet nem uma atualização do guardião transferem a propriedade das aplicações para um novo processo proprietário.

Para uma atualização local do runtime, a integridade de cada aplicação registrada por `prepare` permanece como o piso de aceitação durante `apply` e na aceitação final; a verificação do artefato de runtime para rollback ocorre em paralelo com as revisões do SDK do consumidor e dos observadores de código-fonte, de modo que os artefatos retidos permaneçam verificados sem serializar a inspeção. Uma nova verificação que detecte integridade pior recusa a atualização antes da admissão ou de alterações de processo e mantém intacto o plano revisado. Uma melhora isolada na integridade não altera o digest da revisão. As verificações de geração, configuração, função de runtime e infraestrutura continuam aplicáveis; uma rotação de worker ainda pode invalidar a geração ou o inventário revisados.

A aceitação final abrange todas as funções, a prontidão das aplicações, os observadores de código-fonte, as inicializações retidas, o Console e a infraestrutura nativa sob um único prazo de observação. A prontidão transitória de inicialização difere de uma propriedade conflitante e de um resultado desconhecido. Uma observação expirada ou perdida preserva o recibo não confirmado; use `runtime update reconcile <digest>` para aceitar um candidato em atendimento totalmente observado sem outro reinício. Consulte [atualizações locais do runtime](./cli.md#local-runtime-updates) para a decisão e os comandos de recuperação.

A instalação do serviço nativo retorna antes que a RPC do backend esteja pronta. Durante a observação de inicialização revisada, o `status` em JSON relata `DAEMON_UNAVAILABLE` e uma ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e identidades conflitantes interrompem a aceitação. A ausência de RPC nunca é tratada como sucesso ou permissão para iniciar outro proprietário.

Na `main` atual, a inicialização a frio é responsável pela criação do Console por meio do mesmo serviço de ciclo de vida usado pelos comandos explícitos da CLI. O plano revisado seleciona o Console de destino para uma atualização e exatamente o Console anterior para restauração, inclusive quando o backend temporário de recuperação possui outra versão. Um Console anteriormente desativado permanece desativado. A atualização do runtime observa esse resultado em vez de iniciar um `webapp start` concorrente. Transferências a quente do backend mantêm o Console em atendimento. Quando a recuperação precisa de recursos do Console de uma versão diferente, o inicializador a frio deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o artefato do Console retido antes de parar o candidato; um inicializador mais antigo sem suporte deixa o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage` compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em atendimento. Essa CLI pode recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No macOS, um caminho estrito de recuperação verifica de forma independente um proprietário candidato vazio, ocioso e não reivindicado, seu guardião, o artefato selecionado e as evidências de processo nativas. Ele registra esse proprietário em encerramento antes de parar seus serviços e, em seguida, utiliza a restauração do plano original. Um backend ativo, aplicação, worker, operação pendente ou identidade de processo desconhecida recusa esse caminho. O recibo nunca é editado manualmente, e as verificações normais de recuperação com backend em atendimento permanecem ativas.

A admissão de backup em atualizações locais segue o recibo nativo durável durante a substituição e a restauração do backend. Os agendamentos são retomados após a persistência de um recibo terminal, sem uma notificação de liberação separada. Operações de backup desconhecidas mantêm suas reivindicações de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione as funções de runtime observadas de forma independente; apenas preparar ou instalar um artefato não o ativa.

## Compatibilidade do proprietário {#owner-compatibility}

Um envelope RPC compatível não implica comportamento de ciclo de vida compatível. Um backend selado declara os contratos de proprietário que exige; o proprietário anuncia os contratos que implementa. O contrato `stackControl@1` atual inclui intenção durável de stack, barreiras de admissão e encerramento confirmado de processos. A parada de stack e a admissão de inicialização cobrem o mesmo prefixo completo de stack, incluindo aplicações retidas com nomes aninhados legados. O observador e a recuperação não podem reiniciar tal aplicação enquanto sua stack pai estiver bloqueada pela barreira.

O contrato opcional de proprietário `executionScopes@1` reutiliza esse mecanismo durável para `{ project, stack, application? }`. As operações privadas do Netron `inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação à sua geração de inicialização e à revisão da stack pai. Uma barreira filha sobrevive a um reinício do proprietário; habilitar o pai não pode removê-la. Retomar o filho exige a revisão de intenção observada. A recuperação de stack instalada recusa um filho bloqueado separadamente antes de iniciar qualquer processo. Proprietários mais antigos são recusados antes de qualquer alteração de RPC ou de estado de recuperação.

Esse contrato é uma primitiva do proprietário. A operação pública nomeada `stop` continua controlando a execução atual sem gravar essa barreira filha durável; ela não deve ser usada para prometer exclusão após a recuperação na inicialização. Também não há seletor no Console ou na CLI para alternar uma aplicação entre sua árvore de trabalho e uma release. Ativá-lo requer uma transição de proprietário, independentemente de uma atualização do backend. Antes de fazer downgrade do proprietário, reconcilie as barreiras filhas explicitamente: um proprietário legado não as compreende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização local explícita de stack reconcilie o grafo completo de aplicações de uma stack parada, seja sua origem uma release selecionada ou a configuração de desenvolvimento registrada. O proprietário valida a revisão pai atual, cada geração retida e a ausência de handles de processo ativos. Ele revoga observadores de código-fonte obsoletos e aposenta apenas os registros ausentes no grafo selecionado. Logs, arquivos de release, infraestrutura e outras stacks permanecem intactos. A parada e a reconciliação compartilham um único limite de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de release existente no SQLite sob a barreira de parada durável. Uma falha de escrita, resposta perdida ou falha de observador deixa a stack bloqueada para inspeção e nova tentativa explícita ou rollback. A inicialização ou retomada automática nunca aposenta registros retidos. Esse contrato é opcional para a transferência do backend; proprietários mais antigos continuam oferecendo suporte a membros inalterados da stack e recusam uma alteração no grafo antes que o controlador altere a seleção. Atualizar o próprio proprietário ainda exige uma janela de manutenção das aplicações. Consulte [alteração das aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de planejar a ativação. Ela valida a identidade do proprietário e os contratos da instância selecionada antes de delegar a um guardião ou drenar o backend. A verificação é executada novamente antes de preparar uma transferência, e o candidato verifica de forma independente seu proprietário antes de assumir o controle. Um proprietário mais antigo sem declaração de capacidade não consegue atender a um novo requisito. Uma incompatibilidade de versão também é recusada; um número de versão maior não é assumido como retrocompatível.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente significa que o backend não relata esses contratos; um objeto vazio significa que seu proprietário não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência, não a compatibilidade com todos os backends futuros. Se um contrato obrigatório estiver ausente, mantenha o backend atual em execução e prepare uma transição controlada de proprietário com inventário de aplicações, orçamentos de prontidão e rollback. Nunca contorne a recusa substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A pré-verificação do candidato tem um prazo de 30 segundos. As falhas preservam um código estruturado `BACKEND_PREFLIGHT_*` com o hash do runtime, o PID filho, o tempo decorrido, a última fase de carregamento relatada, o status de saída e o stderr limitado. O JSON da CLI retém os mesmos detalhes de erro transportados pelo Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica: a admissão ainda exige uma resposta de protocolo bem-sucedida. Um tempo limite atingido com fase `not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em atendimento e em seu guardião. `--check --json` retorna uma admissão somente leitura contendo a identidade do controlador, o digest da configuração efetiva e as tentativas exatas de backup. Ela pode inspecionar um backup próprio conhecido enquanto a recuperação estiver `pending`; ela não publica um certificado de prontidão, não cancela trabalho nem autoriza o encerramento. Resultados desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Um `backend upgrade` autônomo é uma operação imediata: ele obtém uma nova admissão nessa invocação. Um `--check` separado é uma inspeção, não uma aprovação salva. Planos de fleet e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão compare-and-set do diário de operações de backup. Uma tentativa revisada concluída é observada sem repetição. Uma nova tentativa ou uma revisão ativa alterada exige um novo plano. Após a drenagem, o controlador congela seu ponto de verificação e compara o registro, as definições efetivas, as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão de proprietário e o inventário de aplicações com a revisão. O candidato verifica a infraestrutura nativa em relação a esse ponto de verificação congelado exato antes do encerramento. Uma confirmação de preparação perdida não é tentada novamente: inspecione o tíquete original e o ponto de verificação antes de prosseguir.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente a posse dos seus workers. Esses forks e threads ativos não podem ser transferidos para outro processo pai sem alterar o ciclo de vida deles. **A primeira transição requer uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer componente.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projeto, o inventário em execução e o build anterior. Mescle o trecho a seguir na configuração existente do daemon; não substitua suas definições de autenticação ou de acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o maior socket gerado deve caber em até 100 bytes). Checkpoints e sockets usam `0600`. A configuração deve ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Parta de um artefato de backend selado e verifique a saúde, a prontidão, os PIDs filhos, a participação no pool e a integridade do runtime registrado da aplicação. Os workers de bootstrap da aplicação utilizam o adaptador Omnitron e a instância Titan instalados na própria aplicação, preservando a identidade de DI de forma independente da árvore de dependências do backend (entradas de módulo de classe também recebem o construtor exato de `RootModule` carregado em `afterCreate(app, RootModule)`, e owners confiáveis anexam executores de armazenamento dedicados de reivindicação única via `@omnitron-dev/omnitron/storage-bootstrap`). Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Build e selagem {#build-and-seal}

Compile e teste em um checkout separado ou em um diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento de dependências de runtime instalado e o executável atual do Node para uma nova árvore de propriedade da conta da instância (copiando pacotes numerados com concorrência de 4 vias enquanto preserva o binário do Node 22 e recusa a mesclagem em um diretório raiz existente), reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam explicitamente pacotes do workspace compilados; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes de selar em vez de modificar um artefato já instalado.

Use o executável do Node e a CLI do artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto a release candidata quanto a de rollback no repositório permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável do Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado de forma transacional em `runtime/state.db`, usando o armazenamento de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release do launcher fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores concorrentes; o lease de um instalador encerrado pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon tenha sido inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher fica no diretório `runtime/bin` dessa instância e retém o caminho da instância. Ele acompanha a release selecionada e usa o próprio Node dessa release. Os fluxos normais de inicialização em segundo plano (detached) e em primeiro plano (foreground) também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível resulta em erro, nunca em fallback implícito para um checkout do código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização, mantendo o processo do daemon em execução. Um launcher que encaminha a execução para o runtime selecionado aguarda esse processo e preserva o seu código de saída. A qualificação da CLI nativa cobre inicialização detached, inicialização instalada em primeiro plano e encaminhamento a partir de outro runtime, incluindo desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o execution owner estão parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou owner em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz novamente um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um owner ativo com aplicações existentes ainda requer recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida antes da aposentadoria do processo anterior; o seletor só é confirmado após as verificações de prontidão pública e de identidade da aplicação. Se o coordenador falhar ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e confirmar um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do owner permanece inalterado. Diagnósticos administrativos e recuperação continuam acessíveis por meio do launcher estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada torna-se o bootstrap de recuperação; uma candidata que falhou não pode substituí-la. Um rollback posterior para uma versão legado preserva essa release de gerenciamento capaz.

`execution/active-backend.json` permanece como um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há exclusão automática de releases: mantenha as releases selecionada, de rollback e do launcher, além de todo artefato ainda utilizado por um owner ou uma aplicação. Em particular, instalar um backend permanente não realoca um owner já em execução a partir do seu artefato original.

## Substitua o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições.
Sempre que houver infraestrutura preservada (incluindo gerações retidas de
gateway de checkout de projeto), a substituição verifica a adoção **tanto** do
candidato quanto do rollback antes de delegar para um guardian existente e
novamente em relação ao checkpoint congelado antes do encerramento, distinguindo
recusas de contêiner e de peer por meio de códigos de problema tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante
a aceitação pós-inicialização em uma alocação em execução inalterada e
totalmente correspondente, `probe-pending` (sonda nativa obsoleta ou com falha
em uma geração ainda saudável) adia a aceitação dentro do prazo de observação em
vez de falhar imediatamente. `omnitron backend select <sha256> --check`
também oferece suporte a `--check-return <selected-sha256>` (incompatível com
`--schema-plan`) para verificar runtimes de implantação e de retorno, migrações
bidirecionais e prévias de infraestrutura de inicialização a frio ao vivo em uma
única inspeção somente leitura (`returnCheck`), além de relatar
`directPairRestartProtocol: 1` quando há suporte à substituição direta a frio
A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para
aplicativos gerenciados por controlador de serviço de usuário que precisam de
uma nova entrega ou inspeção de recibo antes de uma troca de proprietário.
`omnitron --json backend install` relata `receiverRetentionProtocol: 1` em
instalações administrativas de receptor e emite `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) quando as verificações de reserva pré-cópia
recusam antes da cópia. A ativação repete a validação antes do encerramento.
Arquivos de migração de banco de dados alterados são recusados por padrão. Uma
expansão compatível do esquema mestre exige o plano exato e separado descrito
abaixo. Uma substituição também inspeciona o diário de migrações existente por
meio do executor Kysera compartilhado do Omnitron antes de abrir o ingresso
público. Migrações pendentes, alteradas ou desconhecidas e não aprovadas recusam
a prontidão; essa verificação nunca cria histórico nem aplica migrações.
Registros legados sem checksums permanecem explicitamente não verificados por
`omnitron migrate verify --daemon`. Aplicar uma migração separadamente não
ignora a verificação de compatibilidade do artefato.

A substituição avança através destes limites:

1. Rejeita sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drena chamadas RPC admitidas, operações de propriedade, tarefas Netron e reconciliação de infraestrutura até suas respostas.
2. Verifica e instala os artefatos candidato e de rollback; valida a identidade e as especificações nativas dos contêineres. Captura a propriedade dos projetos, o backoff de novas tentativas, a configuração de monitoramento e as identidades dos aplicativos em um checkpoint privado.
3. Pausa a coleta de métricas e a avaliação de alertas. Conclui a coleta de quaisquer amostras filhas solicitadas e persiste o lote aceito. Aguarda a conclusão do trabalho de alertas já em andamento. Assim que essas etapas forem bem-sucedidas, registra a nova concessão do controlador antes de permitir sua primeira mutação. O proprietário verifica a época em gravações e confirmações.
4. Encerra apenas os serviços de backend. O proprietário continua executando os aplicativos e capturando logs.
5. Inicia o candidato e adota a infraestrutura existente. Abre o RPC público e retoma a coleta de métricas assim que o candidato estiver pronto.
6. Verifica a prontidão pública, a identidade do proprietário, a época, os PIDs dos aplicativos, os horários de início e as contagens de reinicialização. Só então conclui o encerramento.

**Se a transferência atingir o tempo limite antes do encerramento.** O backend em serviço retoma a coleta.
Verifique `omnitron --json backend installation` para confirmar se há uma ativação inacabada e
`omnitron --json status` para ver as gerações do proprietário e dos aplicativos.
`omnitron --json metrics` mostra a última gravação confirmada, as amostras na fila e
a contagem descartada neste processo.

Um backend em serviço compilado a partir de `0f4b697b` ou de um descendente informa o que estava
aguardando no prazo de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma gravação no banco de dados após o envio de um alerta.
`pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos relatavam um único tempo limite de métricas para todas essas esperas.

Um pool pode substituir um worker após a transferência de acordo com sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, associe o ID do worker no log do proprietário ao seu motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Um candidato com falha é interrompido e o artefato anterior é iniciado sob uma nova época. O rollback não reutiliza uma concessão antiga. Uma falha ao comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de tentar adivinhar quais processos encerrar ou reinicializar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e de seu erro; o candidato verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não constitui evidência de ausência. Um contêiner observado anteriormente que esteja ausente, uma identidade ou especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusa a transferência. A transferência não repara a infraestrutura nem torna saudável um serviço com falha.

### Verifique um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam as montagens na ordem retornada pelo Docker.
Durante a transferência, o candidato verifica cada contêiner retido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o recibo anterior completo
com as mesmas observações em sua ordem original. Ele não pode misturar formatos de
comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor passa a usar comparações canônicas. Ele mantém a
aprovação original para recuperação e verifica os recursos novamente no retorno. Se alguma
evidência obrigatória estiver ausente, a transferência é interrompida. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução por si só não comprova qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário privado de recuperação ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar os registros contábeis de propriedade, ele invalida de forma durável o certificado anterior; uma gravação com falha recusa a mutação. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend ocioso lê seu proprietário, o registro de projetos e os registros contábeis de infraestrutura sem drenar o ingresso, provisionar contêineres ou pausar aplicativos. Ele publica apenas uma geração estável sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Snapshots inalterados não são regravados. `execution.recovery` relata `pending`, `ready` ou `unavailable` junto com o motivo; uma operação pendente não é uma falha de integridade do aplicativo.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que falhou a partir de seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado diferente ou não verificado, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicativos registrado. A adoção de infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão isolada por fencing e utiliza o mesmo caminho de substituição validado de uma atualização planejada; ela nunca reproduz novamente a inicialização de aplicativos nem migrações.

Uma falha durante uma mutação pode deixar a recuperação não certificada. Um inventário de processos alterado, incluindo uma reinicialização de aplicativo após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo relatado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação do runtime registrará o checkpoint explícito de transferência para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles direcionados adicionais de recuperação e atualização:

- **Rollback de candidato certificado:** se um backend candidato já tiver publicado seu
  próprio certificado de recuperação antes de uma verificação final de inventário falhar,
  visualize e aplique o rollback com
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Recuperação a frio do estado atual:** depois que um gravador revisado sair sob uma
  retenção `unconfirmed`, inspecione `omnitron backend installation --recovery`
  (`userServiceBinding`) e revise a recuperação com
  `omnitron backend recover --current-state --check` seguido por
  `--review <digest>`.
- **Checkpoint do guardian e atualização pré-verificada:** prepare uma substituição do
  guardian a partir de um checkpoint de recuperação existente com
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  ou execute uma atualização vinculada a um arquivo de verificação salvo com
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Relato de progresso, revalidação e sincronização local automatizada:** defina
  `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progresso delimitados por
  quebra de linha no stderr durante `omnitron --json runtime update`. Para um escopo de
  desenvolvimento local inalterado, use `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (aguarda até 60s
  em cada lado por certificados de recuperação `pending` transitórios com
  `code: 'execution-busy'` durante o desligamento/inicialização; reutiliza um runtime
  instalado verificado e o plano preparado correspondente de um `--dry-run` anterior,
  verifica qualquer transferência `stack-reattest` (`scopedReview`) aceita separadamente
  para um commit limpo de consumidor alterado via `omnitron --json sdk status --project-dir <root> --stack <stack>`
  antes da preparação e novamente antes da ativação, compila o controlador de forma
  incremental via Turbo enquanto resolve o verificador do controlador a partir de seu
  próprio pacote, respeita `OMNITRON_DEV_BUILD_ENV` para variáveis de ambiente do
  compilador explicitamente permitidas e, após a aceitação, delega a limpeza a um worker
  em segundo plano desanexado registrado em `runtime/accepted-cleanup.json`, liberando
  referências de função obsoletas em `runtime/local-updates/` somente ao longo de uma
  cadeia ininterrupta de transferências de proprietário aceitas, relatando motivos de
  retenção estruturados em `policy` / `reasons` e encerrando referências do Console
  substituídas após a verificação),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) ao fazer a ponte com um backend local
  anterior que precede a recuperação de reinicialização do gateway de checkout, ou
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` para atualizações
  de host (incluindo transferências residentes de gerenciador de usuário Linux `kind: 'user'`
  preparadas com `xec host-operator --user-pair`, em que `verifyManagedBoot` recomprova
  recibos instalados, executáveis, infraestrutura e árvores de release entre reinicializações
  residentes; após atualizações a frio confirmadas no escopo de sistema ou de usuário no
  Linux, o controlador envia automaticamente uma concessão de retenção separada para
  encerrar runtimes substituídos após verificar todos os quatro armazenamentos SQLite locais
  e auditar `node.runtime.retention`).
- **Compatibilidade de rollback do Studio e do Flows:** antes de reverter um controlador
  para uma versão selada mais antiga, verifique `shared/controller-journal-formats.json`
  (`studioProviders: 1`) e drene ou isole turnos ativos de equipes do Studio, sessões
  simultâneas de adaptadores e transferências de fluxos entre peers; um controlador mais
  antigo anterior a um formato de diário não consegue reabrir com segurança registros mais
  novos de salas ou de transferências de fluxos.

O diário em si não instala um supervisor do sistema operacional nem promete recuperação de falhas do proprietário ou do host. O modo não gerenciado ainda exige que um operador ou controlador externo invoque a recuperação após comprovar que o backend foi encerrado.

## Supervisão independente pelo sistema operacional {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem interromper processos nem carregar serviços do sistema operacional. O plano contém a configuração privada de runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige o seu certificado de recuperação atual e obtém o ambiente desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando a concessão de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca interrompe processos nem ignora a validação de recuperação. A instalação retém o ambiente preparado ao longo da pausa em vez de substituí-lo pelos valores do shell que está executando a instalação. Um proprietário ativo não gerenciado não pode alterar a propriedade do serviço do sistema operacional no local: conclua um desligamento inicial controlado antes de executar `omnitron service install`. A instalação recusa um backend ou proprietário em execução em vez de interrompê-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um
proprietário instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`.
O verificador comum de artefatos confere seus bytes selados, a compatibilidade nativa e
os recursos de execução em relação ao backend selecionado. O plano registra ambos os hashes
e renderiza cada função a partir do seu próprio executável; a instalação exige os mesmos hashes do proprietário
e do backend selecionado, além do mesmo escopo de serviço. Isso permite uma combinação de
recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação ou de esquema de dados:
qualifique-os separadamente, incluindo quaisquer limitações de monitoramento de código-fonte.

Após interromper a instância, repita `omnitron service install --prepare` para
revisar um proprietário instalado diferente ou um backend recém-selecionado. A preparação valida
a estrutura, a instância, o diretório de execução, o escopo de serviço e as identidades nativas
de função do plano salvo. Ela copia exatamente o ambiente privado salvo, incluindo seus
segredos, mesmo quando o shell de preparação não possui as variáveis correspondentes. Um registro salvo
inválido é recusado; a preparação não o substitui pelos padrões do shell.
Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de proprietário
ou backend até que uma preparação explícita tenha registrado essas vinculações.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também
exige que os jobs do launchd estejam descarregados, ou que as unidades do systemd estejam inativas sem nenhum job
na fila, e verifica novamente as evidências de processo antes de gravar os arquivos ativos. Resultados desconhecidos de consulta
ao sistema operacional recusam a instalação. Para uma janela planejada do proprietário, exija primeiro um
certificado de recuperação pronto, um guardião pronto sem nenhuma operação pendente e uma seleção de
runtime estabilizada; um certificado pode ficar pronto antes que uma transferência seja concluída.

Para uma janela de manutenção do proprietário, revise e interrompa cada stack de aplicação com
`stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o
mesmo modo com o respectivo digest de revisão. Isso mantém bancos de dados, caches, outros contêineres
da stack, a titularidade e as versões selecionadas, enquanto desabilita de forma durável a retomada
da aplicação e isola as inicializações de watcher e de recuperação. Confirme o encerramento dos processos e cada
recibo por nó antes de desligar os serviços nativos do proprietário. Não substitua por uma
parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível.
Contêineres mantidos por si só não comprovam a segurança de recuperação da aplicação ou do esquema de dados;
qualifique separadamente as versões exatas e a recuperação de domínio. Depois que o novo proprietário for
verificado, inicie explicitamente as versões revisadas e verifique sua integridade. Uma reinicialização do backend
ou do proprietário não deve desfazer silenciosamente a parada de manutenção.

O proprietário é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço de daemon existente executa um guardião, que detém todas as gerações do backend. Ele utiliza as mesmas funções de substituição e recuperação certificada que a CLI. As atualizações e recuperações pela CLI delegam por meio do seu socket Unix privado, de modo que um sucessor iniciado via shell não possa escapar à supervisão do sistema operacional. A identidade de controle privada do backend selecionado determina o diretório base da sua instância antes da busca pelo supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do diário certificado e verifica seu diretório de execução. Um guardião recusa a atualização ou recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de integridade do guardião não representa uma operação de operador. Um comando pode reservar admissão enquanto essa inspeção somente leitura é concluída, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento é recusado. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado posteriormente, e `operationPending` inclui o comando reservado. A correção reside no guardião: substituir apenas o backend não consegue atualizar o comportamento de admissão de um guardião mais antigo.

Antes de aceitar o proprietário gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo-pai guardião e, no Linux, cgroups separados para proprietário e backend. Flags de configuração ou de ambiente por si sós não podem estabelecer isolamento. Os pontos de entrada do serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardião; o proprietário e os processos das aplicações permanecem em seu serviço separado.

Se um backend morrer, o guardião o restaura apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardião morrer, o sistema operacional o reinicia e as mesmas verificações de titularidade são aplicadas. As novas tentativas de recuperação utilizam backoff limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardião mesmo enquanto o backend está indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço do proprietário deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo proprietário não pode presumir que todos os processos do seu antecessor desapareceram. Um recibo durável distingue entre desligamento limpo, uma nova inicialização do host e titularidade incerta. Reconcilie os processos sobreviventes antes da recuperação do proprietário; alterar apenas o recibo não constitui reconciliação. Um `omnitron down` normal interrompe tanto os serviços quanto as aplicações, e `omnitron up` os inicia novamente. Reinicializações apenas do backend pelo sistema operacional mantêm as aplicações quando um checkpoint certificado está disponível.

Para o escopo de sistema, prepare como o proprietário não root da instância com `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador que instale os arquivos de unidade revisados nos caminhos informados. As unidades de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para as diretivas de ambiente da unidade. O registro privado de supervisão retém os valores necessários do ambiente de runtime; as definições de unidade carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém seus processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes de **backend** mantêm o proprietário, os PIDs das aplicações e as vinculações de dependências do runtime. A substituição do próprio proprietário ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas daquele nó. Antes de interromper qualquer coisa, valide seus leitores de bootstrap das aplicações, integridade operacional, permissões do socket privado, identidade do supervisor nativo e ambiente salvo. Salve a configuração antiga, as definições de unidade, os registros de projetos e backups online do SQLite; prepare as novas unidades de proprietário/backend e um procedimento concreto de rollback em paralelo à instalação em execução.

Uma substituição do proprietário também exige verificações de recuperação a frio das aplicações em ambas as
direções. Execute a admissão comum de versão considerando os registros reais de projetos,
as entradas de configuração e os arquivos selecionados para o candidato e para o
rollback. O identificador de inicialização mantido por uma aplicação em execução não comprova que um
novo proprietário conseguirá carregar sua versão depois que essas entradas mudarem. Verificações bem-sucedidas
de transferência do backend por si sós não qualificam essa recuperação. Resolva qualquer divergência de declaração
antes da janela; não ignore a verificação de digest durante a recuperação.

Processos filhos de bootstrap e pools utilizam o `cwd` declarado pela aplicação, recorrendo
ao diretório do projeto quando não definido. Arquivos persistentes pertencem a esse local ou a um
diretório de dados configurado explicitamente, nunca ao runtime selado do proprietário. Valide esse
limite com processos filhos reais; um hash de pacote inalterado não justifica
gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta da instância existente, seu diretório base e as vinculações de dependências das aplicações. Alterar uma instalação legada pertencente a root para outra conta é uma migração separada: isso pode afetar arquivos de aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por um administrador de uma instância existente pertencente a root deve reter explicitamente essa identidade e os caminhos de controle privados; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite o monitoramento de arquivos, interrompa as aplicações de forma graciosa, verifique se seus processos foram encerrados e, em seguida, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o proprietário antes do backend. Confirme o inventário original de aplicações, a integridade operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de prosseguir para outro nó.

Planeje a inicialização de processos e a prontidão de domínio separadamente. Um processador de streams pode estar
online enquanto reconstrói uma janela de observação completa; uma conexão íntegra
ou um PID em execução não é evidência de que suas saídas sejam utilizáveis. Defina o orçamento de aceitação
com base nos requisitos reais de dados da carga de trabalho, na latência de inicialização e na cadência de
amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir um minuto completo adicional
na fronteira. Um tempo limite genérico de integridade de quatro minutos forçaria um rollback
desnecessário e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma
conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não
relate esse erro obsoleto quando a integridade de domínio for o bloqueador real. Preserve o
resultado original de integridade e retenha saídas dependentes até que ele seja aprovado. Nunca
fabrique completude, reproduza uma previsão perdida nem reinicie repetidamente um coletor
íntegro para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão
na verificação de rollback. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão dos dados
estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o
registro de manutenção.

O rollback restaura a titularidade do serviço, a configuração e o runtime retido. Ele deve primeiro comprovar que o novo proprietário e seus processos de aplicação foram interrompidos. Mantenha os logs recém-gravados, as confirmações de replicação e os dados das aplicações: não restaure um snapshot do SQLite anterior à transição sobre eles. Retenha os diários de runtime e de execução da transição que falhou para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio do seu runtime selecionado, do processo-pai guardião nativo e dos cgroups separados de proprietário/backend. Uma seleção obsoleta ou um processo incompatível é recusado. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de interromper ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os pacotes de framework ainda referenciados pelas aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera
sua operação de esquema. A verificação de compatibilidade compartilhada usada pela seleção a frio e pela
substituição de backend só aceita essa mudança quando todos os arquivos e
pastas de migração permanecem inalterados e a sintaxe executável do registro é idêntica após
a remoção dessas propriedades literais de checksum. Nomes, ordem, vínculos `up`/`down` importados
e referências de migração SQL devem permanecer inalterados. Entradas dinâmicas,
corpos alterados, hooks, instruções extras e a substituição de um checksum já declarado
são recusados. A inspeção analisa os registros sem importá-los nem
executar código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A
CLI candidata explica essa limitação antes de drenar qualquer coisa. Use a
[transição de guardian existente](#updating-the-guardian) para instalar um guardian com
`migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário de execução
e os processos da aplicação. Em seguida, repita `backend upgrade --check` e a
transição de backend revisada. Isso não exige a substituição do proprietário; outras
alterações de capacidade do proprietário continuam sendo uma operação de manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa verificação de compatibilidade.
Checksums históricos nulos permanecem desconhecidos, incluindo seus horários de execução originais.
O rollback para um registro mais antigo pode remover declarações de checksum, mas nunca remove
checksums gravados do banco de dados. Esse runtime mais antigo pode ser incapaz de verificar
essas declarações; ele não deve ser relatado como nova prova de integridade. Alterações em
SQL/esquema ainda exigem o plano de esquema separado descrito abaixo.

## Expansão de esquema compatível {#compatible-schema-expansion}

Alterações de esquema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo do Kysera usado pelas migrações normais do Omnitron.

Se o launcher ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar um artefato por si só não o seleciona nem atualiza o launcher em execução. Após a ativação bem-sucedida do backend, o launcher estável passa a usar a release selecionada.

Antes de preparar, ative uma ponte de compatibilidade que dê suporte ao protocolo de expansão de esquema 1 enquanto mantém o registro de migrações existente. Para serviços independentes, atualize o guardian para uma release que compreenda planos de esquema. Ambas as etapas preservam o proprietário de execução e os processos da aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo nem executá-lo como backend. A partir do Omnitron 0.4.13, ela usa a mesma revisão recente de propriedade do handoff de backend: um backup conhecido de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. A aplicação do esquema ainda exige um certificado de recuperação ocioso atual; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do esquema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário mantido. Ele não contém senha do banco de dados. Apenas migrações explicitamente declaradas como expansões retrocompatíveis na política revisada do candidato são qualificadas. Um novo nome de arquivo por si só não é suficiente. A política publicada na versão 0.4.13 abrange resultados de recibo de replicação, histórico de métricas, concessões de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração down destrutiva para apagar solicitações revisadas ou o histórico de recuperação. Qualifique o runtime de rollback mantido em relação ao esquema expandido e à sua projeção pública de DTO.

A aplicação verifica novamente a instância ativa e a seleção. Ela publica de forma durável o recibo de compatibilidade exato **antes** de executar DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueio do banco de dados é limitada a cinco segundos por bloqueio e as instruções individuais a sessenta segundos; um banco de dados bloqueado gera um erro, não uma espera ilimitada pelo esquema. Uma interrupção do coordenador pode deixar um plano aprovado pendente: execute novamente o mesmo comando `apply`. Adições já confirmadas são reconhecidas por seus checksums gravados e não são reproduzidas novamente. Alterações de histórico não relacionadas, divergências, definições ausentes ou um banco de dados diferente interrompem a operação.

O diário do daemon agora armazena novos checksums de conteúdo por meio da coluna de checksum anulável do Kysera. Nomes existentes, timestamps e checksums legados desconhecidos permanecem inalterados; isso não atesta código-fonte antigo retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu bloqueio existente. O diário implantado e a identidade do bloqueio são preservados.

Um runtime de compatibilidade só aceita histórico de migração futuro quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos de migração originais, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio após a confirmação de uma migração caso o coordenador morra antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações que não lhe pertencem.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona
a migração PostgreSQL `018_host_storage_alert` no master e a migração
`002_host_storage_alert` em nós SQLite. Antes da expansão, execute um backend compatível
que consiga distinguir alertas gerados localmente de eventos recebidos de
um nó autenticado. O Omnitron verifica o gravador mantido e o corpo exato
da migração. Um evento anterior cuja origem não possa ser estabelecida permanece no
histórico como não verificado. O master vincula o novo esquema a ambos os runtimes selados
em seu recibo local. Um nó SQLite aplica sua migração na inicialização e pode
retornar àquele backend compatível com seu histórico local intacto.
[Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte mantida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O esquema permanece expandido. Tanto o upgrade quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambas as releases seladas enquanto o rollback continuar sendo necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário de rollback original permanece fixado; um candidato corrigido deve manter a árvore completa de migrações do master e dos nós do destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicáveis. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir de forma independente um backend mais antigo mesmo quando seu esquema SQL é compatível.

Após um rollback no nível da aplicação, o esquema aditivo já pode estar confirmado.
Para um candidato corrigido com **definições de migração idênticas**, prepare um novo
vínculo a partir do plano aplicado e mantido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados, a ordem do
registro, os corpos de migração, os checksums e o histórico completo de execução. Ela mantém a
linha de base original; checksums legados desconhecidos permanecem desconhecidos. Aplicar o novo
vínculo adquire o mesmo bloqueio de migração e não executa nenhuma DDL quando a expansão
revisada já está concluída. Um plano inacabado deve ser retomado primeiro; uma nova
migração, histórico alterado ou runtime de rollback estranho é recusado. O plano
original e o recibo permanecem disponíveis para auditoria e rollback.

Esse fluxo de trabalho cobre atualmente expansões PostgreSQL no master. Transições locais de SQLite em nós, alterações destrutivas de esquema, mudanças de ordem e edições em corpos de migração já implantados exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de esquema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

`omnitron backend guardian` gerencia o guardian de forma independente da seleção de backend e do execution owner. Para serviços de usuário compatíveis e serviços de sistema Linux pertencentes ao root qualificados, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, e não o subdiretório
`packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`;
o instalador do guardian resolve seus próprios arquivos a partir do manifesto do
runtime. O rollback revisado usa o artefato registrado de cada função quando essas
versões diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado
e verifica novamente o backend selecionado, o owner, o inventário, as operações
pendentes, a unidade nativa e o limite de parada no Linux sem iniciar a
transição. Revise `phase: prepared` e `checked: true` antes da aprovação. Um
plano concluído retorna seu recibo anterior com `checked: false`, o que não é
uma nova verificação de prontidão. A aplicação realiza as verificações novamente
sob o lease de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o inicializador instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do owner/aplicação, e salva um plano privado. Ela não interrompe serviços. O registro contém a configuração de supervisão e a unidade originais para recuperação; não publique seu conteúdo.

O backend em execução fornece o caminho do seu socket público por meio do seu
serviço de controle privado autenticado. Ler essa configuração não exige um
certificado de recuperação. Com `backupHandoffProtocol: 1`, o plano também
registra exatamente as tentativas de backup de propriedade local que a transição
pode cancelar. A preparação e `--check` apenas inspecionam essas operações.
Restaurações, resultados desconhecidos e operações sem propriedade local
confirmada continuam sendo bloqueadores.

A aplicação passa as referências revisadas para o handoff comum do backend.
Antes de preparar, e novamente em relação ao checkpoint congelado antes de
desativar o guardian antigo, a transição revalida o artefato de backend
selecionado e o contrato de adoção. Uma tentativa que já foi concluída é
observada sem repetição; uma tentativa ativa nova ou alterada exige um novo
plano. Após drenar os backups aprovados, o backend obtém seu checkpoint estrito e
registra uma intenção de ativação. Só então o Omnitron interrompe o job nativo
do guardian no sistema operacional, substitui sua unidade e configuração privada
e inicia o novo guardian. A versão existente do backend é restaurada com uma
nova época de controlador. Os processos do owner e das aplicações permanecem em
seu job separado. As requisições da CLI e do Console ficam em pausa enquanto o
controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanece em `preparing` com um
`prepareBinding` SHA-256 persistido fixando o ID do plano, o hash do runtime, o
PID, a revisão de seleção, a concessão do controlador e os resumos (digests) de
configuração (limpos em caso de aborto). Continuar o mesmo plano deve observar
seu ticket de controlador original e a vinculação correspondente; ele nunca
repete uma preparação não confirmada nem infere sucesso a partir de uma resposta
ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a
verificação somente leitura recusar um inventário alterado antes da desativação,
prepare um novo plano e revise seu novo PID e as evidências de inventário.
Preserve o recibo antigo. Uma alteração após o início da transição exige a
inspeção da sua fase e checkpoint originais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para ver o estado atual. Para retornar a um guardian anterior, prepare um novo plano para o seu runtime selado retido. Nenhuma migração de banco de dados é executada, e as verificações de compatibilidade do candidato de backend permanecem em vigor.

A substituição do guardian é compatível com serviços launchd/systemd de usuário
e serviços de sistema Linux pertencentes ao root com uma unidade carregada e
interrompível de forma independente. Para o escopo de sistema, a preparação
verifica a unidade instalada, seu executável, a propagação de parada, os hooks e
os drop-ins. A etapa de aplicação verifica novamente essas propriedades e
preserva a conta, o ambiente e o diretório de trabalho da unidade. Prepare e
revise um plano de guardian separado para instalações anteriores ao handoff de
frota cercado (fenced). Atualizar o runtime do execution owner ainda exige uma
janela de manutenção das aplicações.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o
backend registrados, sem descendentes ocupados. Uma recusa relata o grupo
relativo e os PIDs esperados/observados separadamente de um estado de grupo
congelado ou ambíguo. Uma inspeção de integridade pode iniciar brevemente outro
processo no grupo raiz. Durante a preparação e na verificação do limite de parada
pós-drenagem em `applySupervisorTransition`, o Omnitron pode aguardar até 1,5
segundo entre inspeções completas quando ambos os processos originais estão
presentes (`observeServiceFence` com um callback `revalidate`). Ele verifica os
mesmos tempos de vida dos processos e revalida o inventário do owner, o registro
de inicialização, o plano de transição, a seleção e a ativação após o encerramento
do processo filho transitório antes de parar a unidade do guardian (nunca
repetindo preparação, ativação ou desativação). Se a recusa persistir,
inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um
estado de grupo ambíguo falha na inspeção. A revisão e a aplicação verificam o
escopo atual imediatamente, incluindo a verificação antes de parar a unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode
repetir um PID durante uma leitura. O leitor normaliza a ordenação e as entradas
repetidas, mantendo a rejeição estrita de processos adicionais ou ausentes. Os
tempos de vida dos processos, as identidades dos executáveis e a associação ao
cgroup são verificados duas vezes de forma independente; a normalização não
dispensa essas verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma
vez após 250 ms. Isso evita amostrar repetidamente uma drenagem curta de
métricas na mesma fase de um período compartilhado de cinco segundos. Um owner
ocupado nunca é certificado: a geração do controlador, as operações em andamento
e a revisão de propriedade ainda precisam concordar. Um estado persistentemente
ocupado permanece em `pending`, e parar o monitor cancela a nova tentativa
agendada.

## Limites de encerramento do owner {#owner-shutdown-boundaries}

Uma atualização do owner é uma operação de manutenção separada de um handoff de
backend. Drene as aplicações por meio do serviço de controle privado do owner,
verifique se seus PIDs foram encerrados, solicite o encerramento gracioso do
owner e aguarde seu recibo limpo e durável antes de descarregar ou substituir o
serviço nativo. Um timeout configura uma transição com falha; não inicie um
segundo owner nem prossiga para o próximo host.

Novas unidades systemd do owner usam `SendSIGKILL=no` enquanto mantêm seu cgroup
e `Restart=no`. Um timeout de parada deixa processos não resolvidos para
recuperação explícita; ele não autoriza um encerramento forçado (kill). Unidades
já instaladas mantêm suas configurações antigas até uma atualização de unidade
revisada. O launchd mantém seu timeout finito do sistema operacional: conclua o
encerramento gracioso privado antes de descarregar seu job, em vez de definir um
timeout infinito de encerramento do sistema.

O owner registra os estágios de encerramento (`watchers`, `applications`,
`processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Erros na parada de
aplicações não ignoram a tentativa final de encerramento do gerenciador de
processos. Qualquer falha na parada de aplicação, drenagem do gerenciador,
encerramento ou etapa de persistência impede um recibo limpo; chamadas repetidas
de encerramento mantêm esse resultado de falha. Os tempos de vida dos PIDs
nativos e os grupos de processos vazios ainda devem ser verificados de forma
independente. O `stopAll` público de aplicações mantém o gerenciador utilizável;
apenas o owner/ciclo de vida executa seu encerramento terminal. Preserve um recibo
não limpo e o journal nativo. A recuperação exige comprovação sobre o tempo de
vida registrado do owner, o inventário de aplicações paradas e os grupos de
processos vazios no sistema operacional; alterar apenas um recibo nunca serve
como prova. Mantenha essas evidências e o recibo original ao registrar uma
reconciliação explícita.

A reconciliação explícita de falhas é compatível com launchd no macOS e serviços
de sistema systemd no Linux. A CLI sela a observação nativa antes de uma drenagem
aprovada separadamente e, em seguida, verifica-a novamente antes de emitir uma
confirmação de uso único. A preparação exige que todas as identidades registradas
de owners anteriores tenham comprovação de encerramento e que não haja nenhum
socket de owner ativo. Um backend/guardian sobrevivente e seu socket permanecem
no inventário selado; eles não impedem a preparação de um plano revisável. Eles
devem ser parados, juntamente com todos os processos e sockets de aplicações
registrados, antes da confirmação. A preparação nunca autoriza uma drenagem nem
inicia um novo owner. O próximo owner verifica as mesmas evidências sob uma
trava de kernel com descritor herdado (`lockf` no macOS, `flock` no Linux). A
saída do auxiliar mantém a trava retida pelo Node; a morte do processo a libera
sem exclusão obsoleta de arquivo de trava. O recibo não limpo original permanece
intacto, e um registro durável de consumo impede repetição em caso de publicação
interrompida da confirmação.

As evidências do macOS vinculam o domínio do launchd e o UUID da sessão de
inicialização, as identidades de nascimento dos PIDs, os descendentes
observados, os grupos de processos retidos e os sockets Unix do diretório de
execução. Isso inclui workers que não são Node. As cercas de host e de tempo de
vida do processo compartilham o estável `kern.bootsessionuuid`; alterações no
texto legado de `kern.boottime` nunca são evidência de uma reinicialização. Um
recibo legado sujo é preservado e só pode ser vinculado ao UUID atual por meio de
reconciliação selada explícita. Recibos limpos de encerramento legado permanecem
válidos para inicialização comum; a montagem de logs mantém escritores legados
ativos incomparáveis. Os nascimentos de processos são coletados em UTC por meio
de um contrato de identidade compartilhado para recuperação de logs, evidências
nativas do owner e coordenação de rollout. Uma identidade legada em horário
local permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário
do observador não pode comprovar a morte do processo nem liberar uma cerca de
atualização. Novos planos de recuperação do macOS usam o protocolo 2, portanto
ferramentas de recuperação anteriores os recusam em vez de interpretar
incorretamente a identidade em UTC. Use a ferramenta de recuperação e o owner
atuais para esse plano; um owner legado exige um procedimento de recuperação
compatível revisado separadamente. Os journals de rollout mantêm um campo legado
de nascimento nulo ao lado do tempo de vida canônico para que backends mais
antigos mantenham conservadoramente um escritor ativo durante o rollback. Ao
contrário dos cgroups do Linux, os grupos de processos não conseguem revelar um
processo não registrado que se desanexou e foi reparentado antes da observação.
Forneça a coorte registrada completa e audite a drenagem de forma independente;
observações nativas incompletas recusam a recuperação. A recuperação nunca envia
sinais aos processos nem adota seus identificadores. Consulte o
[procedimento de recuperação da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unidade launchd gerada pelo Omnitron atual preserva o stdout estruturado
junto com o stderr; o systemd usa o journal nativo. Consulte
[journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals)
para obter caminhos e limites de retenção. Unidades launchd geradas anteriormente
ainda podem conter `StandardOutPath=/dev/null`.

Para uma correção apenas de logging, mantenha exatamente o mesmo runtime do
owner, executável do Node, argumentos, ambiente e política de reinicialização.
Faça backup da unidade instalada e altere apenas seu destino de stdout. Prepare
o rollback antes de descarregar o job: alterar apenas um arquivo plist em disco
não corrige o stdout do owner em execução. Pare o backend e o owner
graciosamente, verifique o recibo limpo de encerramento do owner, recarregue o
job corrigido e, em seguida, restaure o backend e o inventário exato de
aplicações. Confirme se novos registros JSON e stderr chegam ao destino. Se a
inicialização ou a integridade das aplicações falhar, pare os jobs candidatos
graciosamente e recarregue a unidade salva com o mesmo runtime fixado. Preserve
os bancos de dados e os dados de experimentos; não restaure um snapshot antigo
de banco de dados sobre novas gravações. Um encerramento incerto do owner exige
reconciliação, e não um segundo owner automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após o rompimento de um socket privado. Cada conexão verifica novamente a propriedade e as permissões do socket e, em seguida, confirma a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com um prazo de requisição de quatro segundos; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambos são resolvidos depois que a operação correspondente é concluída com êxito.

Requisições de observação concorrentes compartilham a mesma operação pendente. A ativação da repetição aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente porque uma sondagem periódica já está em andamento. Uma falha de gravação ou confirmação ainda deixa registros no journal do proprietário e gera o diagnóstico de entrega; a conclusão de uma observação por si só não comprova uma entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP de frota reconectam-se na chamada seguinte após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` permanecem utilizáveis: cada chamada resolve o serviço na conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Entidades principais separadas ou conexões com propriedade independente exigem instâncias separadas do Netron com IDs exclusivos.

Os handshakes de transporte binário têm tempo de vida limitado. A desconexão rejeita imediatamente uma conexão inacabada; parar o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia vinda de uma sessão prévia não consegue descartar um peer de reposição que possua a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Trata-se de um desfecho desconhecido, não de um timeout de requisição. **Ela nunca é repetida automaticamente:** a ausência de resposta não comprova que uma mutação não foi confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve reenviar. Streams ativos e referências pertencentes à conexão antiga precisam ser reabertos por seu consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals/outboxes retêm os IDs originais até que um commit no banco de dados seja confirmado, de modo que confirmações perdidas possam ser repetidas com segurança. Consulte [captura, persistência e repetição](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ativos e manipuladores de eventos arbitrários não adquirem entrega durável a partir de uma reconexão de transporte.

Atualize os consumidores de longa duração para este cliente antes de contar com a substituição do backend. Atualizar o backend não substitui o código de cliente já carregado em outro processo; consumidores mais antigos que mantêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência independentemente do backend, especialmente em aplicações com verificações de integridade de runtime registradas.

## Sondagens de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos de socket Unix antigos antes de considerar sua remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita o fechamento imediato antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da gravação. Um fechamento esperado antes do handshake é um evento de depuração; uma falha de gravação em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de gravação de transporte: uma RPC de aplicação com falha requer sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem a configuração resolvida e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Necessidade de status somente leitura enquanto o RPC público está fora do ar | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` relata a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não se retirou | `omnitron backend abort /absolute/private/handoff-ID.json` o retoma |
| Backend retirado ou candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| O sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, reconhece esse processo existente |
| Retenção `prepared` de usuário gerenciado no macOS após a origem restaurada publicar `ready` e encerrar | `omnitron --json backend recover --certified-source --check`, depois `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação da mesma versão |
| O marcador do backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não se retirou |
| O proprietário morreu, o inventário mudou ou o checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| O commit no journal é incerto | A recuperação lê a concessão durável antes de preparar outra época |

Checkpoints de recuperação descrevem uma substituição específica, não um backup atualizado continuamente do estado do projeto. Eles não devem ser repetidos após alterações não relacionadas de configuração ou de aplicações.

Para instalações gerenciadas de usuário no macOS em que o backend anterior foi encerrado enquanto o proprietário permaneceu em `prepared`, a recuperação a partir da origem preparada exige um guardião substituto que anuncie `preparedSourceRecoveryProtocol: 1`. A substituição do guardião verifica tanto o PID encerrado quanto a supervisão do launchd descarregada entre `bootout` e `bootstrap`, e registra `started` antes de `bootstrap` para que a retomada de uma etapa interrompida nunca emita chamadas duplicadas de `bootout` ou `bootstrap`. Sob uma retenção durável, o guardião cancela apenas o tíquete original exato não confirmado e solicita um tíquete substituto com seu `controllerId` persistido, em vez de tentar novamente uma confirmação perdida.

Ao verificar infraestrutura recuperada em uma transferência `preparedSource`, uma sondagem de integridade do Docker congelada por timeout (`exitCode: -1`) só pode ser substituída por uma sondagem posterior bem-sucedida (`exitCode: 0`) para o mesmo ID de contêiner, `startedAt`, estado em execução/íntegro e timestamps estritamente crescentes. `omnitron backend installation --recovery` separa verificações de ambiente de verificações de gravador e relata categorias exatas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Durante a continuação `--certified-source`, a rotação do pool de workers só é permitida quando a composição de aplicações, gerações, observações e contagens de workers correspondem e a adoção de infraestrutura nativa é reverificada.

## Diagnóstico e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` relata o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueadores. Uma conexão ausente com o proprietário torna o estado das aplicações desconhecido. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` relata `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos é considerada indisponível mesmo antes de uma requisição com falha retornar. `omnitron backend status` usa o endpoint independente de status de controle se o inventário de aplicações não puder ser lido. Configurações → Geral no Console mostra as mesmas informações de conexão e o PID do guardião de supervisão independente; sua barra de status rotula as contagens de aplicações retidas como obsoletas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, sondagens rotineiras de status e verificações de transferência trocam identidades de processo, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê o final de seu fluxo sob demanda. Durante uma atualização gradual, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` ainda lê os registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário e backend capturam registros completos da aplicação em um journal SQLite privado e confirmam os IDs exatos e o conteúdo somente após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não consegue corrigir isso. Observações ao vivo não confirmadas podem ser repetidas após a substituição, e o estouro do buffer permanece como um diagnóstico visível. Use o [status de ingestão](./observability.md#interpreting-diagnostics) e os recibos de replicação para avaliar a entrega durável de forma independente do buffer ao vivo.

Os papéis humanos de visualizador, operador e administrador, além da identidade explícita de observador de malha, podem ler o status do backend. A ativação de artefatos exige o socket Unix local de administrador. Administradores HTTP não conseguem obter esse endereço privado de controle. O Netron aplica a política de métodos para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta conectada em HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local das aplicações permanece no proprietário. Os transportes públicos do backend se reconectam ao longo de uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório de estado isolado do daemon para testes ou uma instância configurada separadamente. Contêineres do Console têm um nome específico da instância e um rótulo de propriedade; a instância padrão mantém `omnitron-nginx`. Um contêiner legado precisa comprovar propriedade por meio de sua montagem de configuração antes de poder ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Caminhos de aplicação e infraestrutura de stack não são remapeados; listeners distintos e configuração de infraestrutura ainda são necessários. Não altere a variável `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador autônomo pode distribuir e ativar um backend Omnitron em até
128 servidores Linux remotos registrados com supervisão systemd independente. Todos os
destinos precisam ter uma chave de host SSH fixada, um execution owner íntegro e um guardian
que anuncie `kernelHandoff@1`. O controlador atualiza os servidores na ordem solicitada
e verifica cada transição antes de contatar o próximo servidor para ativação.
Os processos de aplicação permanecem com o owner existente.

O planejamento da frota executa o comando comum `backend upgrade --check` do candidato em cada
nó. Portanto, a CLI, o Console e uma atualização local usam os mesmos contratos de owner,
escopo de banco de dados atestado e regras de compatibilidade de migração. Um worker autônomo
verifica seu registro SQLite; um controlador ou worker inscrito também verifica o
registro PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de
verificá-los. Alterações reais de esquema continuam exigindo a transição de banco de dados separada;
a frota não aplica migrações nem ignora uma recusa do guardian. O supervisor
revalida as identidades do candidato e em execução ao aplicar o plano revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da janela
de manutenção. Execute a fixture do repositório em um host nativo isolado ou use o
workflow **Qualify a managed backend handoff** com os commits completos em execução e candidato
e a versão exata de Node de destino. A publicação no GitHub e no npm não é necessária
para qualificação a partir de fontes locais verificadas. O resultado deve identificar os
artefatos exatos e os papéis de runtime em teste; um teste apenas em contêiner não qualifica
a supervisão de serviços nativos. O teste inicia uma aplicação, substitui o guardian,
verifica a identidade do owner e exercita uma atualização e rollback do backend enquanto verifica
as requisições e os logs da aplicação.
O cenário nativo completo atualiza o guardian primeiro e depois verifica a substituição e o rollback do backend sob esse guardian, a recuperação após falha e o rollback do guardian com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardian original e qualifica apenas essa operação mais restrita.

A mesma fixture nativa também qualifica uma substituição do execution owner com
`--owner-roundtrip`. Ela verifica se o footprint revisado contém exatamente sua
aplicação privada de contador e nenhum contêiner próprio, e então usa a parada comum de stack
vinculada a digest. A mesma operação funciona com o backend antigo retido
e o candidato; essa fixture não qualifica a extensão separada de retenção de infraestrutura.
Ela confirma o desligamento limpo do owner antigo, seleciona o candidato
por meio da CLI pública e reinicia os serviços de teste exclusivos do sistema operacional. O stack deve permanecer
parado até um início explícito. A fixture repete a sequência para rollback,
compara exatamente o journal de migração existente e verifica se todos os processos
de teste registrados foram encerrados. O journal do produtor é comparado com as linhas duráveis de log em SQLite
nas duas trocas de owner: timestamps e textos multilinhas devem corresponder,
sem perdas nem duplicatas. Cada serviço privado de owner/guardian no Linux é limitado
a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Esse cenário exige uma pausa da aplicação em uma instalação
real; uma transição de backend bem-sucedida não qualifica a substituição do owner.

O execution owner, o guardian e o backend em execução podem usar três runtimes
diferentes. Observe cada papel de forma independente e qualifique a combinação exata com
`--initial-guardian` e `--initial-backend`; ambos assumem o artefato do owner como padrão
quando omitidos. O rollback restaura cada papel original. Por exemplo, na
raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar um stack de desenvolvimento e uma release fixada da aplicação pela
mesma substituição de owner, adicione `--application-sdk <installed-package>` e
`--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA a partir da
release revisada da aplicação. Antes de criar os serviços, a fixture verifica o
nome do pacote instalado, o selo de build limpo e o commit. O resultado registra o
commit do framework da aplicação junto ao commit do execution owner e ao hash do
artefato. Isso dá suporte a um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata de Node.
A fixture usa dados privados de aplicação e jobs launchd/systemd exclusivos. O Linux
requer permissão para criar seus serviços de sistema isolados. A qualificação nativa no GitHub
inclui substituição e rollback do owner com as versões anterior e candidata
selecionadas; um owner em execução versionado separadamente ainda precisa ter sua
combinação exata de papéis verificada antes da ativação.

Para um projeto que precise de um controlador MASTER, use a mesma fixture com
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Esse é um modo separado de
`--owner-roundtrip` e `--backend-only`. O arquivo JSON deve ser de sua propriedade, regular,
ter permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um banco de dados
PostgreSQL de loopback separado e passe sua URL em `OMNITRON_DATABASE_URL`.
O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()`
para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna
`{ success: true }` apenas depois que suas asserções forem aprovadas. A fixture comum é responsável pelo
ciclo de vida nativo de owner/guardian e pela limpeza; o cenário não deve iniciar outro
daemon anônimo nem duplicar migrações. Fixtures externas de banco de dados/armazenamento continuam
sob responsabilidade de quem chama. Um `DOCKER_HOST` Unix explícito é encaminhado ao
runtime nativo com os seletores concorrentes de contexto/TLS do Docker limpos.

Os arquivos de unidade do sistema operacional da fixture são criados exclusivamente e rastreados por identidade, conteúdo
e permissões. Um plano verificado de guardian autoriza apenas sua substituição exata;
a limpeza recusa qualquer arquivo trocado. Isso protege serviços não relacionados mesmo quando
a configuração ou a transição é interrompida. Essas são ferramentas isoladas de qualificação,
não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade com falha registra sua fase de transição, resultados e durações separados de HTTP e owner-RPC, identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido da fixture. A aplicação também relata gravações lentas da evidência de log esperada pela fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sondas mesmo quando uma fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa de artefatos. Uma falha de processo filho é relatada imediatamente em vez de ser tentada novamente como prontidão. Os prazos limite das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida têm sucesso; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a
instalação única. A transição em frota começa apenas depois que o guardian suporta o
protocolo. O primeiro runtime de gerenciamento deve ser instalado por um caminho nativo
qualificado separadamente, em vez de solicitar que um guardian mais antigo execute uma
transição em frota sem suporte.

### Publicar o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux distinta
e versão exata do Node na frota. Importe os diretórios selados na conta de daemon
do controlador. Um pipeline de lançamento pode executar esta etapa uma vez por
variante. Vários servidores podem reutilizar um único build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a versão do Node,
o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem de bytes. A importação repetida
do mesmo build é segura. Um runtime diferente para o mesmo commit e destino
exige resolver a discrepância do build. O publicador pode admitir arquiteturas
estrangeiras sem executar o binário do Node ali contido. Somente o publicador
local pode fornecer caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo compactado antes da extração e restaura as permissões de cada arquivo regular validado antes de verificar o hash do runtime selado. Os bits de execução permanecem idênticos mesmo quando o serviço usa `umask 077`; o receptor não altera a máscara global do processo. Bits de modo especial, entradas graváveis por grupo ou outros usuários, links fora da estrutura validada do arquivo compactado e alterações de propriedade são recusados. A distribuição não altera o runtime selecionado nem inicia um backend.

### Distribuir, revisar e ativar {#distribute-review-and-activate}

Para uma implantação canário seguida de produção, substitua pelo commit real de 40 caracteres
e pelos nomes dos nós registrados. Sem argumentos de nó, o controlador seleciona todos os
nós remotos registrados em ordem de nome. O controlador local tem seu próprio procedimento de
transferência.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para um lote qualificado em uma janela agendada, a distribuição, a qualificação e a
ativação podem ser solicitadas em um único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Com `--stage`, o controlador associa cada runtime em atendimento a uma variante exata
do catálogo, transfere-o pela conexão SSH registrada e solicita à instalação
receptora que o verifique e armazene. O staging preserva a seleção ativa.
Omita `--stage` para inspecionar builds já instalados por meio de
`omnitron backend install <runtime>`. Um único alvo bloqueado impede a ativação
de todo o plano. Um plano bem-sucedido registra o artefato exato de reversão,
o candidato, a revisão de seleção atual (`preflightSelectionRevision`, exibida por
`fleet rollout status` e mostrada no Console em **Owner and rollback details**),
o PID do backend, o proprietário e o inventário de aplicações.
Ele também vincula o digest da configuração efetiva e os IDs e revisões exatos
das operações de backup. A CLI e o Console exibem essas permissões de cancelamento antes da aplicação;
os arquivos compactados de backup concluídos são retidos. Se uma transição de sistema Linux schema-5 ainda não tentada
tiver sido concluída de forma independente por uma instalação direta, concilie-a com
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
e desative uma entrada de diário obsoleta `pending: 'prepare'` com
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

No Console, abra **Nodes → Managed backend updates → Plan update**. Escolha um commit do
catálogo e selecione os servidores na ordem canário, ou escolha explicitamente **All
registered remote nodes**. Uma seleção vazia não autoriza toda a frota.
Habilite **Stage from controller catalog** se a distribuição for necessária. Revise os
resultados por servidor e escolha **Apply reviewed plan**. O parâmetro `?rollout=<plan-id>` da URL de Nodes e `fleet rollout status
<plan-id>` referem-se à mesma operação persistida. A CLI e o Console exibem o estado geral
do lote e o resultado de cada alvo. Se a preparação estiver bloqueada, inspecione o alvo afetado no Console ou o campo `data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O motivo indica a verificação que falhou. Por exemplo, se o guardião relatar uma operação em andamento, inspecione essa operação antes de preparar um novo plano. O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace
relata uma operação legada separada.
Após cada transferência bem-sucedida, o controlador verifica a prontidão das aplicações e
a identidade do proprietário e prossegue para o próximo servidor. Se o seu procedimento de aceitação
também exigir que uma marca d'água de replicação avance, que uma transação pública seja
bem-sucedida ou que um operador inspecione o resultado, use um plano para o canário.
Conclua essa verificação antes de enviar um segundo plano para os servidores restantes.
Sessões administrativas podem preparar, iniciar e conciliar um rollout. O acesso de leitura
permite que operadores e visualizadores acompanhem o progresso. Cada operação de servidor verifica novamente a
autoridade do administrador iniciador.

Uma rotação saudável de pool pode alterar um PID ou digest de inventário após a qualificação.
Se o despacho ainda não tiver começado, crie um novo plano e revise suas novas identidades.
Mantenha o recibo original para auditoria. Uma recusa por obsolescência não é evidência de que uma
ativação ocorreu ou de que a reversão foi executada. Após o despacho, inspecione o ID
original. Acompanhe uma operação que ainda esteja em execução e concilie um resultado incerto
antes de criar outro plano.

A recuperação automática segue a concessão comprovada do controlador do sucessor e preserva
a configuração revisada. Sua lista de cancelamento está vazia: a reversão não pode cancelar
backups iniciados após a revisão original. Uma nova tentativa ativa deve terminar antes que
a reversão possa drenar. Planos históricos sem admissão de backup revisada permanecem
legíveis, mas não podem ser ativados; prepare um novo plano para o protocolo atual.

### Reverter um nó aceito {#reverse-an-accepted-node}

Reverta um alvo saudável aceito com sucesso usando um novo ID de plano. Nomeie exatamente
um nó e use seu commit de origem completo anterior. O runtime retido dele já está
instalado, portanto omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme exatamente um alvo pronto e a identidade do
proprietário e o PID inalterados. O campo `previous` deve corresponder ao runtime aceito. O campo
`candidate` deve corresponder ao SHA-256 completo salvo para esse nó no recibo de avanço.
O JSON expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver degradado, interrompa novas atualizações e inspecione a seleção, o proprietário e
o inventário. Concilie um recibo incerto primeiro. A conciliação observa o
resultado sem revertê-lo. Um plano de reversão recusado exige um procedimento de
recuperação isolado (fenced) revisado separadamente.

### Acompanhar um lote ou recuperar uma transferência interrompida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a CLI
aguarda a qualificação antes de enviar a identidade revisada. Use `--json`
para automação e `--request-id <uuid>` quando um chamador precisar de planejamento idempotente.
O mesmo ID vincula o commit solicitado, a seleção de nós e a escolha de staging.
Fechar um cliente após o envio mantém o trabalho aceito no controlador.

Em caso de falha na ativação, o controlador interrompe o despacho para os nós posteriores e registra
o resultado observado. Antes do despacho, uma recusa mantém o incumbente em execução.
Um alvo `failed` pode indicar runtime original, PID e revisão de seleção
inalterados. Um alvo `rolled-back` exige evidência de ativação seguida de retorno
ao runtime anterior fixado. Apenas observar o artefato anterior não
comprova uma reversão.

Um candidato confirmado com falha de prontidão pode ser devolvido quando o guardião
ainda verifica a propriedade. Nós previamente bem-sucedidos mantêm suas versões
aceitas. Portanto, um lote pode ficar com status `failed` enquanto um alvo anterior está
`succeeded` e alvos posteriores nunca foram despachados. A CLI e o Console mantêm esses
resultados por alvo, incluindo o resultado autoritativo da conciliação enquanto uma
leitura de acompanhamento estiver indisponível.

Um recibo `uncertain` após o despacho bloqueia um novo rollout até que a conciliação
verifique evidências em tempo real. A conciliação observa o nó sem reexecutar a
transferência nem reparar uma aplicação não saudável. Se a identidade não puder ser comprovada, a
operação permanece incerta. Após revisar um resultado terminal, crie um novo plano
para quaisquer nós restantes.

Clusters multicontrolador eleitos exigem isolamento (fencing) do lado do receptor entre líderes;
este fluxo de trabalho recusa o despacho nessa configuração. Atualizar o proprietário de
execução, alterar versões do Node ou aplicar alterações de esquema exige, cada uma, uma
transição qualificada separadamente. O contêiner local do Console segue o procedimento de
publicação do seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do arquivo de serviço revisado,
inclusive sob uma umask de processo restritiva. Ela grava um arquivo regular temporário
exclusivo, descarrega o buffer (flush), verifica novamente a identidade e o conteúdo originais e, em seguida,
substitui atomicamente o arquivo e sincroniza seu diretório. Um symlink em qualquer um dos caminhos
ou uma alteração simultânea recusa a substituição em vez de seguir o link.
