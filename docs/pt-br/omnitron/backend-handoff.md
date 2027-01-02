---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um proprietário residente mantém os processos de aplicação."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo que detém a propriedade das aplicações. `omnitron backend upgrade` substitui o backend enquanto o proprietário residente mantém os PIDs das aplicações, pools, rotas de topologia local, watchers e a captura de logs em disco. As requisições da CLI e do Console são pausadas durante a substituição e reconectadas em seguida; isso não representa disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços de SO separados para o proprietário de execução e o guardião do backend. Um layout legado de serviço único é recusado: desanexar um processo filho não estabelece propriedade de serviço independente. Substituir o proprietário ou seu runtime Node ainda exige uma janela de manutenção das aplicações.

Para uma introdução visual à terminologia de proprietário, guardião, topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar supervisão local, Console e stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar suas aplicações listadas; consulte [atualizações locais de runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio do seu supervisor local | Mantém o proprietário e os processos de aplicação. O fleet não pode atualizar o controlador que o iniciou. |
| Substituir backends gerenciados remotos | `fleet rollout` ou Console **Nodes → Managed backend updates** | Usa builds selados e um único recibo compartilhado e durável entre a CLI e o Console. |
| Fazer bootstrap de um guardião independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o proprietário selecionados. |
| Substituir o pacote de workspace de um host acoplado | `fleet upgrade` ou Console **Advanced · workspace source bundle upgrades** | Usa o contrato legado de host/aplicação e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um proprietário independente ainda exige uma janela de manutenção das aplicações. Nem um plano de fleet nem uma atualização do guardião transferem a propriedade das aplicações para um novo processo proprietário.

Para uma atualização local de runtime, a integridade de cada aplicação registrada pelo `prepare` permanece como o piso mínimo de aceitação durante o `apply` e a aceitação final. Uma nova verificação com integridade pior recusa a atualização antes da admissão ou de alterações nos processos e mantém o plano revisado intacto. Uma integridade melhor, por si só, não altera o digest da revisão. As verificações de geração, configuração, papéis de runtime e infraestrutura continuam valendo; uma rotação de worker ainda pode invalidar a geração ou o inventário revisado.

A aceitação final abrange todos os papéis, a prontidão das aplicações, os watchers de código-fonte, as inicializações retidas, o Console e a infraestrutura nativa sob um único prazo de observação. A prontidão transitória de inicialização difere de uma propriedade conflitante e de um resultado desconhecido. Uma observação com tempo esgotado ou perdida preserva o recibo não confirmado; use `runtime update reconcile <digest>` para aceitar um candidato em atendimento totalmente observado sem outro reinício. Consulte [atualizações locais de runtime](./cli.md#local-runtime-updates) para a decisão e os comandos de recuperação.

A instalação do serviço nativo retorna antes que o RPC do backend esteja pronto. Durante a observação de inicialização revisada, o `status` em JSON informa `DAEMON_UNAVAILABLE` e uma ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e identidades conflitantes interrompem a aceitação. A ausência de RPC nunca é tratada como sucesso nem como permissão para iniciar outro proprietário.

Na branch `main` atual, a inicialização a frio detém a criação do Console por meio do mesmo serviço de ciclo de vida usado pelos comandos explícitos da CLI. O plano revisado seleciona o Console de destino para uma atualização e exatamente o Console anterior para restauração, inclusive quando o backend temporário de recuperação possui outra versão. Um Console previamente desabilitado permanece desabilitado. A atualização de runtime observa esse resultado em vez de iniciar um `webapp start` concorrente. As transferências a quente do backend mantêm o Console em atendimento. Quando a recuperação precisa de ativos do Console de uma versão diferente, o inicializador a frio deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o artefato do Console retido antes de interromper o candidato; um inicializador mais antigo sem suporte deixa o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage` compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em atendimento. Essa CLI consegue recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No macOS, um caminho estrito de recuperação verifica de forma independente um proprietário candidato vazio, ocioso e não reivindicado, seu guardião, o artefato selecionado e as evidências nativas de processo. Ele registra esse proprietário em encerramento antes de parar seus serviços e, em seguida, utiliza a restauração do plano original. Um backend ativo, uma aplicação, um worker, uma operação pendente ou uma identidade de processo desconhecida recusam esse caminho. O recibo nunca é editado manualmente, e as verificações normais de recuperação com backend em atendimento permanecem ativas.

A admissão de backup da atualização local segue o recibo nativo durável durante a substituição e a restauração do backend. Os agendamentos são retomados depois que um recibo terminal é persistido, sem uma notificação de liberação separada. Operações de backup desconhecidas mantêm suas reivindicações de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione os papéis de runtime observados de forma independente; preparar ou instalar um artefato por si só não o ativa.

## Compatibilidade do proprietário {#owner-compatibility}

Um envelope RPC compatível não implica comportamento de ciclo de vida compatível. Um backend selado declara os contratos de proprietário que exige; o proprietário anuncia os contratos que implementa. O contrato `stackControl@1` atual inclui intenção durável de stack, barreiras de admissão e encerramento confirmado de processos. A parada da stack e a admissão de inicialização cobrem o mesmo prefixo completo da stack, incluindo aplicações retidas com nomes legados aninhados. O watch e a recuperação não podem reiniciar uma aplicação desse tipo enquanto sua stack pai estiver bloqueada pela barreira.

O contrato opcional de proprietário `executionScopes@1` reutiliza esse mecanismo durável para `{ project, stack, application? }`. As operações privadas do Netron `inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação à sua geração de inicialização e à revisão da stack pai. Uma barreira de filho sobrevive ao reinício do proprietário; habilitar o pai não pode removê-la. Retomar o filho exige sua revisão de intenção observada. A recuperação de stack instalada recusa um filho bloqueado separadamente antes de iniciar qualquer processo. Proprietários mais antigos são recusados antes de alterações de RPC ou de estado de recuperação.

Esse contrato é uma primitiva do proprietário. A operação pública nomeada `stop` continua controlando a execução atual sem gravar essa barreira durável de filho; ela não deve ser usada para prometer exclusão após a recuperação na inicialização. Também não há seletor no Console ou na CLI para alternar uma aplicação entre sua árvore de trabalho e um release. Ativar esse recurso exige uma transição de proprietário, independentemente de uma atualização de backend. Antes de fazer downgrade do proprietário, reconcilie explicitamente as barreiras de filhos: um proprietário legado não as compreende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização explícita de stack local reconcilie o grafo completo de aplicações de uma stack parada, seja sua origem um release selecionado ou a configuração de desenvolvimento registrada. O proprietário valida a revisão atual do pai, cada geração retida e a ausência de identificadores de processos ativos. Ele revoga watchers de código-fonte obsoletos e aposenta apenas os registros ausentes no grafo selecionado. Logs, arquivos de release, infraestrutura e outras stacks permanecem intactos. A parada e a reconciliação compartilham um único limite de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de release SQLite existente por trás da barreira durável de parada. Uma falha de gravação, resposta perdida ou falha de watcher deixa a stack bloqueada para inspeção e nova tentativa ou reversão explícitas. A inicialização/retomada automática nunca aposenta registros retidos. Esse contrato é opcional para a transferência do backend; proprietários mais antigos continuam dando suporte a uma composição de stack inalterada e recusam uma alteração no grafo antes que o controlador mude a seleção. Atualizar o próprio proprietário ainda precisa de uma janela de manutenção das aplicações. Consulte [alterando as aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de planejar a ativação. Ela valida a identidade e os contratos do proprietário da instância selecionada antes de delegar a um guardião ou drenar o backend. A verificação é executada novamente antes de preparar uma transferência, e o candidato verifica seu proprietário de forma independente antes de assumir o controle. Um proprietário mais antigo sem declaração de capacidades não pode satisfazer um novo requisito. Uma incompatibilidade de versão também é recusada; não se presume que um número de versão maior seja compatível com versões anteriores.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente significa que o backend não relata esses contratos; um objeto vazio significa que seu proprietário não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência, não a compatibilidade com qualquer backend futuro. Se um contrato obrigatório estiver ausente, mantenha o backend atual em execução e prepare uma transição controlada de proprietário com inventário de aplicações, orçamentos de prontidão e reversão. Nunca contorne a recusa substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A verificação prévia (preflight) do candidato tem um prazo de 30 segundos. As falhas preservam um código `BACKEND_PREFLIGHT_*` estruturado com o hash do runtime, PID do processo filho, tempo decorrido, última fase de carregamento informada, status de saída e saída de erro (stderr) limitada. O JSON da CLI mantém os mesmos detalhes de erro transportados pelo Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica: a admissão ainda exige uma resposta de protocolo bem-sucedida. Um tempo esgotado com a fase `not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em atendimento e em seu guardião. `--check --json` retorna uma admissão somente leitura contendo a identidade do controlador, o digest da configuração efetiva e as tentativas exatas de backup. Ele pode inspecionar um backup conhecido de sua propriedade enquanto a recuperação estiver `pending`; não publica um certificado de prontidão, não cancela trabalho nem autoriza o encerramento. Resultados desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Um `backend upgrade` autônomo é uma operação imediata: ele obtém uma nova admissão nessa invocação. Um `--check` separado é apenas uma inspeção, não uma aprovação salva. Planos de fleet e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão compare-and-set do diário de operações de backup. Uma tentativa revisada concluída é observada sem repetição. Uma nova tentativa ou uma revisão ativa alterada exige um novo plano. Após a drenagem, o controlador congela seu checkpoint e compara o registro, as definições efetivas, as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão de proprietário e o inventário de aplicações com a revisão. O candidato verifica a infraestrutura nativa em relação a esse exato checkpoint congelado antes do encerramento. Uma confirmação de preparação perdida não é repetida: inspecione o ticket original e o checkpoint antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente seus workers. Esses forks e threads ativos não podem ser transferidos para outro processo pai sem alterar seu ciclo de vida. **A primeira transição exige uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer processo.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projeto, o inventário em execução e o build anterior. Mescle o trecho a seguir na configuração existente do daemon; não substitua suas definições de autenticação ou acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o maior socket gerado deve caber em 100 bytes). Checkpoints e sockets usam `0600`. A configuração precisa ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Parta de um artefato de backend selado e verifique a saúde da aplicação, a prontidão, os PIDs filhos, a associação ao pool e a integridade do runtime registrado. Os workers de bootstrap da aplicação utilizam o adaptador do Omnitron e a instância do Titan instalados na aplicação, preservando a identidade de DI de forma independente da árvore de dependências do backend (entradas de módulo de classe também recebem o construtor exato do `RootModule` carregado em `afterCreate(app, RootModule)`, e proprietários confiáveis anexam executores de armazenamento dedicados de reivindicação única via `@omnitron-dev/omnitron/storage-bootstrap`). Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Build e selagem {#build-and-seal}

Compile e teste em um checkout separado ou diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento de dependências de runtime instalado e o executável atual do Node para uma nova árvore pertencente à conta da instância (copiando pacotes numerados com concorrência de 4 vias, preservando o binário do Node 22 e recusando-se a mesclar em um diretório raiz existente), reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam pacotes do workspace compilados explicitamente; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes de selar, em vez de modificar um artefato já instalado.

Use o executável do Node e a CLI do próprio artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto o candidato quanto o rollback no armazenamento permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável do Node copiado, o backend e o fechamento de dependências são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado transacionalmente em `runtime/state.db`, usando o armazenamento de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release do launcher fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores concorrentes; o lease de um instalador morto pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon tenha sido inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher reside no diretório `runtime/bin` dessa instância e preserva o caminho da instância. Ele segue a release selecionada e utiliza o próprio Node dessa release. Os caminhos normais de inicialização em segundo plano e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível gera erro, nunca um fallback implícito para um checkout do código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização, mantendo o processo do daemon em execução. Um launcher que encaminha para o runtime selecionado aguarda esse processo e preserva seu código de saída. A qualificação da CLI nativa cobre a inicialização em segundo plano, a inicialização instalada em primeiro plano e o encaminhamento a partir de outro runtime, incluindo desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o proprietário de execução estiverem parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou proprietário em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um proprietário ativo com aplicações existentes ainda exige recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida antes da desativação; o seletor só confirma após as verificações públicas de prontidão e de identidade da aplicação. Se o coordenador morrer ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e confirmar um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do proprietário permanece inalterado. O diagnóstico administrativo e a recuperação permanecem acessíveis por meio do launcher estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada torna-se o bootstrap de recuperação; um candidato com falha não pode substituí-la. Um rollback legado posterior mantém essa release de gerenciamento capaz.

`execution/active-backend.json` continua sendo um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há remoção automática de releases: mantenha as releases selecionada, de rollback e do launcher, além de todo artefato ainda utilizado por um proprietário ou aplicação. Em particular, instalar um backend permanente não realoca um proprietário já em execução a partir de seu artefato original.

## Substitua o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto os artefatos candidatos quanto os de rollback sem drenar requisições.
Sempre que houver infraestrutura preservada (incluindo gerações retidas do
gateway de checkout do projeto), a substituição verifica **ambas** as adoções
— do candidato e de rollback — antes de delegar a um guardian existente e
novamente contra o checkpoint congelado antes do encerramento, distinguindo
recusas de contêiner e de peer por meio de códigos de problema tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Durante
a aceitação pós-inicialização em uma alocação em execução inalterada e totalmente
correspondente, `probe-pending` (sonda nativa obsoleta ou com falha em uma
geração ainda saudável) adia a aceitação dentro do prazo de observação em vez
de falhar imediatamente. `omnitron backend select <sha256> --check`
também oferece suporte a `--check-return <selected-sha256>` (incompatível com
`--schema-plan`) para verificar runtimes de implantação e retorno,
migrações bidirecionais e prévias ao vivo de infraestrutura de inicialização a
frio em uma única inspeção somente leitura (`returnCheck`), e informa
`directPairRestartProtocol: 1` quando há suporte à substituição direta a
frio A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`)
para aplicativos gerenciados por controlador de serviço do usuário que precisam de
uma nova entrega ou inspeção de recibo antes de uma troca de proprietário.
`omnitron --json backend install` informa `receiverRetentionProtocol: 1`
em instalações administrativas de receptor e emite `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) quando as verificações de reserva pré-cópia
recusam antes de copiar. A ativação repete a validação antes do encerramento. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do esquema mestre requer o plano separado e exato descrito abaixo. Uma substituição também inspeciona o diário de migrações existente por meio do executor compartilhado Kysera do Omnitron antes de abrir o ingresso público. Migrações pendentes, alteradas ou desconhecidas não aprovadas recusam a prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem somas de verificação permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não ignora a verificação de compatibilidade do artefato.

A substituição avança através destes limites:

1. Rejeitar sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drenar chamadas RPC admitidas, operações de propriedade, tarefas do Netron e reconciliação de infraestrutura até suas respostas.
2. Verificar e instalar os artefatos candidato e de rollback; validar a identidade nativa e as especificações dos contêineres. Capturar propriedade do projeto, backoff de novas tentativas, configuração de monitoramento e identidades dos aplicativos em um checkpoint privado.
3. Pausar a coleta de métricas e a avaliação de alertas. Concluir a coleta de quaisquer amostras filhas solicitadas e persistir o lote aceito. Aguardar o término do processamento de alertas já em andamento. Quando essas etapas forem bem-sucedidas, registrar a nova concessão do controlador antes de permitir sua primeira mutação. O proprietário verifica a época em gravações e confirmações.
4. Encerrar apenas os serviços de backend. O proprietário continua executando os aplicativos e capturando logs.
5. Iniciar o candidato e adotar a infraestrutura existente. Abrir o RPC público e retomar a coleta de métricas assim que o candidato estiver pronto.
6. Verificar a prontidão pública, a identidade do proprietário, a época, os PIDs dos aplicativos, os horários de início e as contagens de reinicialização. Só então concluir o encerramento.

**Se o handoff atingir o tempo limite antes do encerramento.** O backend em atendimento retoma a coleta.
Verifique `omnitron --json backend installation` para encontrar uma ativação inacabada e
`omnitron --json status` para as gerações do proprietário e dos aplicativos.
`omnitron --json metrics` mostra a última gravação confirmada, as amostras em fila e
a contagem descartada neste processo.

Um backend em atendimento compilado a partir de `0f4b697b` ou de um descendente informa o que estava
aguardando no prazo de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma gravação no banco de dados após o envio
de um alerta. `pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos informavam um único tempo limite de métricas para todas essas esperas.

Um pool pode substituir um worker após o handoff sob sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, associe o ID do worker no log do proprietário ao respectivo motivo de reciclagem (por exemplo, `max_lifetime`) e ao código de saída.

Um candidato com falha é interrompido e o artefato anterior é iniciado sob uma nova época. O rollback não reutiliza uma concessão antiga. Uma falha ao comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de tentar adivinhar quais processos encerrar ou reinicializar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e de seu erro; o candidato verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não é evidência de ausência. Um contêiner previamente observado ausente, identidade/especificação de contêiner alterada ou checkpoint legado sem essa evidência ainda recusa a transferência. O handoff não repara infraestrutura nem torna saudável um serviço com falha.

### Verifique um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam montagens na ordem retornada pelo Docker.
Durante o handoff, o candidato verifica cada contêiner retido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o recibo anterior
completo com as mesmas observações em sua ordem original.
Ele não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor passa a usar comparações canônicas. Ele mantém a
aprovação original para recuperação e verifica os recursos novamente no retorno. Se faltar
alguma evidência exigida, o handoff é interrompido. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução por si só não consegue comprovar qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário privado de recuperação ao lado do soquete do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar os registros de propriedade, ele invalida de forma durável o certificado anterior; uma gravação com falha recusa a mutação. O último instantâneo permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend ocioso lê seu proprietário, o registro de projetos e os registros de infraestrutura sem drenar o ingresso, provisionar contêineres nem pausar aplicativos. Ele publica apenas uma geração estável sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Instantâneos inalterados não são regravados. `execution.recovery` informa `pending`, `ready` ou `unavailable` com o motivo; uma operação pendente não é uma falha de integridade do aplicativo.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que falhou a partir do seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado diferente ou não verificado, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicativos registrado. A adoção de infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão cercada e usa o mesmo caminho validado de substituição de uma atualização planejada; ela nunca reproduz a inicialização de aplicativos nem migrações.

Uma falha durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo uma reinicialização de aplicativo após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo informado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação do runtime registra o checkpoint explícito de handoff para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionais direcionados de recuperação e atualização:

- **Rollback de candidato certificado:** se um backend candidato já tiver publicado seu
  próprio certificado de recuperação antes de uma verificação final de inventário falhar, visualize e
  aplique o rollback com
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Recuperação a frio do estado atual:** após um gravador revisado encerrar sob uma
  retenção `unconfirmed`, inspecione `omnitron backend installation --recovery`
  (`userServiceBinding`) e revise a recuperação com
  `omnitron backend recover --current-state --check` seguido por
  `--review <digest>`.
- **Checkpoint de guardian e atualização pré-verificada:** prepare uma substituição de guardian
  a partir de um checkpoint de recuperação existente com
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  ou execute uma atualização vinculada a um arquivo de verificação salvo com
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Relatório de progresso, revalidação e sincronização local automatizada:** defina
  `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progresso delimitados por quebra de linha no
  stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento local
  inalterado, use `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (aguarda até 60s
  de cada lado por certificados de recuperação `pending` transitórios com
  `code: 'execution-busy'` durante o desligamento/inicialização; reutiliza um runtime
  instalado verificado e o plano preparado correspondente de um `--dry-run` anterior, compila o
  controlador de forma incremental via Turbo enquanto resolve o verificador do controlador
  a partir de seu próprio pacote, respeita `OMNITRON_DEV_BUILD_ENV` para variáveis de ambiente
  do compilador explicitamente permitidas e, após a aceitação, delega a limpeza
  a um worker em segundo plano desanexado registrado em `runtime/accepted-cleanup.json`
  enquanto libera referências de função obsoletas em `runtime/local-updates/` apenas
  ao longo de uma cadeia ininterrupta de handoffs de proprietário aceitos),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) ao fazer a ponte de um backend local anterior
  que antecede a recuperação de reinicialização do gateway de checkout, ou
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` para atualizações
  de host (incluindo handoffs residentes `kind: 'user'` do gerenciador de usuário do Linux preparados
  com `xec host-operator --user-pair`, onde `verifyManagedBoot` comprova novamente
  recibos instalados, executáveis, infraestrutura e árvores de release entre
  reinicializações residentes).
- **Compatibilidade de rollback do Studio e do Flows:** antes de reverter um controlador
  para uma release selada mais antiga, verifique `shared/controller-journal-formats.json`
  (`studioProviders: 1`) e drene ou cerque turnos ativos de equipe do Studio, sessões
  simultâneas de adaptador e transferências de fluxo entre peers; um controlador mais antigo que antecede um
  formato de diário não consegue reabrir com segurança registros mais novos de sala ou de transferência de fluxo.

O diário por si só não instala um supervisor do sistema operacional nem promete recuperação em caso de falha do proprietário/host. O modo não gerenciado ainda precisa de um operador ou controlador externo para invocar a recuperação após comprovar que o backend está inativo.

## Supervisão independente pelo sistema operacional {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem parar processos nem carregar serviços do sistema operacional. O plano contém a configuração privada do runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige seu certificado de recuperação atual e obtém o ambiente desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando a concessão de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca interrompe processos nem ignora a validação de recuperação. A instalação retém o ambiente preparado durante a pausa em vez de substituí-lo pelos valores do shell que executa a instalação. Um proprietário ativo não gerenciado não pode alterar a titularidade de serviço do sistema operacional diretamente: conclua um desligamento inicial controlado antes de executar `omnitron service install`. A instalação recusa um backend ou proprietário em execução em vez de pará-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um proprietário instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador de artefatos comum verifica seus bytes selados, a compatibilidade nativa e os recursos de execução em relação ao backend selecionado. O plano registra ambos os hashes e gera cada função a partir do seu próprio executável; a instalação exige os mesmos hashes de proprietário e de backend selecionado, bem como o mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação nem de esquema de dados: qualifique-os separadamente, incluindo quaisquer limitações de observação de código-fonte.

Após parar a instância, repita `omnitron service install --prepare` para revisar um proprietário instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura do plano salvo, a instância, o diretório de execução, o escopo de serviço e as identidades nativas das funções. Ela copia o ambiente privado salvo exatamente como está, incluindo seus segredos, mesmo quando o shell que executa a preparação não possui as variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de proprietário ou backend até que uma preparação explícita tenha registrado esses vínculos.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as unidades do systemd estejam inativas sem nenhum job na fila, e verifica novamente as evidências de processo antes de gravar arquivos ativos. Resultados desconhecidos de consultas ao sistema operacional recusam a instalação. Para uma janela planejada do proprietário, exija primeiro um certificado de recuperação pronto, um guardião pronto sem nenhuma operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes da conclusão de uma transferência.

Para uma janela de manutenção do proprietário, revise e pare cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com o respectivo resumo de revisão. Isso preserva bancos de dados, caches, outros contêineres da stack, a titularidade e as releases selecionadas, enquanto desabilita de forma durável a retomada da aplicação e bloqueia inícios de observadores e de recuperação. Confirme o encerramento dos processos e cada recibo por nó antes de desligar os serviços nativos do proprietário. Não substitua por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres preservados por si sós não comprovam segurança na recuperação da aplicação ou do esquema de dados; qualifique separadamente as releases exatas e a recuperação de domínio. Depois que o novo proprietário for verificado, inicie explicitamente as releases revisadas e verifique sua integridade. Uma reinicialização do backend ou do proprietário não deve desfazer silenciosamente a parada de manutenção.

O proprietário é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço daemon existente executa um guardião, que detém todas as gerações de backend. Ele usa as mesmas funções de substituição e recuperação certificada que a CLI. As atualizações e a recuperação pela CLI delegam por meio de seu socket Unix privado, de modo que um sucessor iniciado via shell não possa escapar da supervisão do sistema operacional. A identidade de controle privada do backend selecionado determina o diretório base da sua instância antes da busca do supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do diário certificado e verifica seu diretório de execução. Um guardião recusa a atualização ou recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de integridade do guardião não representa uma operação de operador. Um comando pode reservar admissão enquanto essa inspeção somente leitura é concluída, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento são recusados. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado posteriormente, e `operationPending` inclui o comando reservado. A correção reside no guardião: substituir apenas o backend não atualiza o comportamento de admissão de um guardião mais antigo.

Antes de aceitar o proprietário gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo pai guardião e, no Linux, cgroups separados para proprietário e backend. Sinalizadores de configuração ou de ambiente por si sós não podem estabelecer isolamento. Os pontos de entrada do serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardião; os processos do proprietário e das aplicações permanecem em seu serviço separado.

Se um backend morrer, o guardião o restaura apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardião morrer, o sistema operacional o reinicia e as mesmas verificações de titularidade se aplicam. As novas tentativas de recuperação usam recuo limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardião mesmo enquanto o backend está indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço do proprietário deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo proprietário não pode presumir que todos os processos do seu antecessor desapareceram. Um recibo durável distingue um desligamento limpo, uma nova inicialização do host e uma titularidade incerta. Reconcilie os processos sobreviventes antes da recuperação do proprietário; alterar apenas o recibo não constitui reconciliação. O comando normal `omnitron down` para tanto os serviços quanto as aplicações, e `omnitron up` os inicia novamente. Reinicializações do sistema operacional restritas ao backend preservam as aplicações quando há um checkpoint certificado disponível.

Para o escopo de sistema, faça a preparação como o proprietário não root da instância com `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador para instalar os arquivos de unidade revisados nos caminhos informados. As unidades de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para diretivas de ambiente da unidade. O registro privado de supervisão retém os valores de ambiente necessários ao runtime; as definições de unidade carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém seus próprios processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** preservam o proprietário, os PIDs das aplicações e os vínculos de dependência do runtime. A substituição do próprio proprietário ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas daquele nó. Antes de parar qualquer coisa, valide seus leitores de bootstrap da aplicação, a saúde operacional, as permissões de socket privado, a identidade nativa do supervisor e o ambiente salvo. Salve a configuração antiga, as definições de unidade, os registros de projeto e backups on-line do SQLite; prepare as novas unidades de proprietário/backend e um procedimento concreto de reversão em paralelo com a instalação em execução.

A substituição de um proprietário também exige verificações de recuperação a frio das aplicações em ambas as direções. Execute a admissão de release comum em relação aos registros de projeto reais, às entradas de configuração e aos arquivos selecionados para o candidato e para a reversão. O identificador de inicialização retido por uma aplicação em execução não prova que um novo proprietário consiga carregar sua release depois que essas entradas mudam. Verificações bem-sucedidas de transferência de backend por si sós não qualificam essa recuperação. Resolva desvios de declaração antes da janela; não ignore a verificação de resumo criptográfico durante a recuperação.

Os processos filhos de bootstrap e os pools usam o `cwd` declarado da aplicação, recorrendo ao diretório do projeto como alternativa. Arquivos persistentes pertencem a esse local ou a um diretório de dados explicitamente configurado, nunca ao runtime selado do proprietário. Valide esse limite com processos filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta da instância existente, seu diretório base e os vínculos de dependência das aplicações. Alterar uma instalação legada pertencente a root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por administrador de uma instância existente pertencente a root deve reter explicitamente essa identidade e os caminhos de controle privados; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite a observação de arquivos, pare as aplicações normalmente, verifique se seus processos foram encerrados e, em seguida, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o proprietário antes do backend. Confirme o inventário original de aplicações, a saúde operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de prosseguir para outro nó.

Planeje a inicialização dos processos e a prontidão de domínio separadamente. Um processador de fluxo pode estar on-line enquanto reconstrói uma janela completa de observação; uma conexão íntegra ou um PID em execução não são evidência de que suas saídas estejam utilizáveis. Defina o orçamento de aceitação com base nos requisitos reais de dados da carga de trabalho, na latência de inicialização e na cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto inteiro na fronteira. Um tempo limite de integridade genérico de quatro minutos forçaria uma reversão desnecessária e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro obsoleto quando a integridade do domínio for o bloqueio real. Preserve o resultado original de integridade e retenha as saídas dependentes até que ele seja aprovado. Nunca fabrique completude, reproduza uma previsão perdida nem reinicie repetidamente um coletor íntegro para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação de reversão. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão dos dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

A reversão restaura a titularidade do serviço, a configuração e o runtime preservado. Ela deve primeiro comprovar que o novo proprietário e seus processos de aplicação foram parados. Mantenha logs recém-gravados, confirmações de replicação e dados da aplicação: não restaure um snapshot do SQLite anterior à transição sobre eles. Preserve o runtime e os diários de execução da transição com falha para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio do seu runtime selecionado, do processo pai guardião nativo e dos cgroups separados para proprietário e backend. Uma seleção obsoleta ou um processo incompatível são recusados. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de parar ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os pacotes de framework que ainda estiverem referenciados por aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera
sua operação de schema. A verificação de compatibilidade compartilhada usada pela seleção a frio e pela
substituição de backend admite essa alteração somente quando todos os arquivos e
pastas de migração permanecem inalterados e a sintaxe executável do registro é idêntica após
a remoção dessas propriedades literais de checksum. Nomes, ordem, vínculos `up`/`down`
importados e referências de migração SQL devem permanecer inalterados. Entradas dinâmicas,
corpos alterados, hooks, instruções extras e a substituição de um checksum já declarado
são recusados. A inspeção analisa os registros sem importá-los nem
executar código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A
CLI candidata explica essa limitação antes de drenar qualquer coisa. Use a
[transição de guardian existente](#updating-the-guardian) para instalar um guardian com
`migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário de execução
e os processos de aplicação. Em seguida, repita `backend upgrade --check` e a
transição de backend revisada. Isso não exige uma substituição de proprietário; outras
alterações de capacidade do proprietário permanecem como uma operação de manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa verificação de compatibilidade.
Checksums históricos nulos permanecem desconhecidos, incluindo seus horários originais de execução.
O rollback para um registro mais antigo pode remover declarações de checksum, mas nunca remove
checksums gravados do banco de dados. Esse runtime mais antigo pode ser incapaz de verificar
essas declarações; ele não deve ser reportado como uma nova prova de integridade. SQL ou schema
alterados ainda exigem o plano de schema separado abaixo.

## Expansão compatível de schema {#compatible-schema-expansion}

Alterações de schema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo do Kysera que as migrações normais do Omnitron.

Se o launcher ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar um artefato por si só não o seleciona nem atualiza o launcher em execução. Após a ativação bem-sucedida do backend, o launcher estável passa a usar o release selecionado.

Antes de preparar, ative uma ponte de compatibilidade que ofereça suporte ao protocolo de expansão de schema 1 enquanto mantém o registro de migrações existente. Para serviços independentes, atualize o guardian para um release que entenda planos de schema. Ambas as etapas preservam o proprietário de execução e os processos de aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo ou executá-lo como o backend. A partir do Omnitron 0.4.13, ela usa a mesma revisão recente de propriedade do handoff de backend: um backup conhecido e de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. Aplicar o schema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do schema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário retido. Ele não contém nenhuma senha do banco de dados. Apenas migrações explicitamente declaradas como expansões retrocompatíveis na política revisada do candidato se qualificam. Um novo nome de arquivo por si só é insuficiente. A política publicada da versão 0.4.13 cobre resultados de recibo de replicação, histórico de métricas, concessões de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração down destrutiva para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de rollback retido em relação ao schema expandido e à sua projeção de DTO pública.

A etapa de aplicação verifica novamente a instância ativa e a seleção. Ele publica de forma durável o recibo de compatibilidade exato **antes** de executar a DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueio do banco de dados é limitada a cinco segundos por bloqueio e as instruções individuais a sessenta segundos; um banco de dados bloqueado produz um erro, não uma espera ilimitada pelo schema. Uma interrupção do coordenador pode deixar um plano aprovado: execute novamente o mesmo comando `apply`. As adições confirmadas são reconhecidas por seus checksums gravados e não são reproduzidas novamente. Alterações não relacionadas no histórico, desvio, definições ausentes ou um banco de dados diferente interrompem a operação.

O diário do daemon agora armazena novos checksums de conteúdo por meio da coluna de checksum anulável do Kysera. Nomes existentes, carimbos de data/hora e checksums legados desconhecidos permanecem inalterados; isso não atesta código-fonte antigo retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu bloqueio existente. O diário implantado e a identidade do bloqueio são mantidos.

Um runtime de compatibilidade aceita histórico de migrações futuras somente quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos de migração originais, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio após a confirmação de uma migração caso o coordenador falhe antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações das quais não é proprietário.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona
a migração PostgreSQL `018_host_storage_alert` no master e a migração
`002_host_storage_alert` em nós SQLite. Antes da expansão, execute um backend
compatível que consiga distinguir alertas gerados localmente de eventos recebidos de
um nó autenticado. O Omnitron verifica o gravador retido e o corpo exato
da migração. Um evento anterior cuja origem não possa ser estabelecida permanece no
histórico como não verificado. O master vincula o novo schema a ambos os runtimes selados
em seu recibo local. Um nó SQLite aplica sua migração na inicialização e pode
retornar a esse backend compatível com seu histórico local intacto.
[Diagnósticos de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte retida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O schema permanece expandido. Tanto o upgrade quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambos os releases selados enquanto o rollback continuar sendo necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário original de rollback permanece fixado; um candidato corrigido deve manter a árvore completa de migrações do master e dos nós de destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicados. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir independentemente um backend mais antigo mesmo quando seu schema SQL for compatível.

Após um rollback em nível de aplicação, o schema aditivo pode já estar confirmado.
Para um candidato corrigido com **definições de migração idênticas**, prepare um novo
vínculo a partir do plano retido e aplicado:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados, a ordem do
registro, os corpos de migração, os checksums e o histórico completo de execução. Ela mantém a
linha de base original; checksums legados desconhecidos permanecem desconhecidos. A aplicação do novo
vínculo obtém o mesmo bloqueio de migração e não executa nenhuma DDL quando a expansão
revisada já está concluída. Um plano inacabado deve ser retomado primeiro; uma nova
migração, histórico alterado ou runtime de rollback estranho é recusado. O plano
e o recibo originais permanecem disponíveis para auditoria e rollback.

Esse fluxo de trabalho atualmente cobre expansões de PostgreSQL no master. Transições locais de SQLite em nós, alterações destrutivas de schema, alterações de ordem e edições em corpos de migração implantados precisam de um rollout separado. Nenhum endpoint público do Console pode executar planos de schema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

`omnitron backend guardian` gerencia o guardian independentemente da seleção do backend e do execution owner. Para serviços de usuário suportados e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, e não o seu subdiretório `packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime. O rollback revisado usa o artefato registrado de cada papel quando essas releases diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e verifica novamente o backend selecionado, o owner, o inventário, as operações pendentes, a unit nativa e o limite de parada do Linux sem iniciar a transição. Revise `phase: prepared` e `checked: true` antes da aprovação. Um plano concluído retorna seu recibo anterior com `checked: false`, o que não é uma verificação recente de prontidão. A etapa de apply realiza as verificações novamente sob o lease de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o launcher instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unit carregado e as identidades atuais do owner e das aplicações, e salva um plano privado. Ela não para os serviços. O registro contém a configuração original de supervisão e a unit para recuperação; não publique o seu conteúdo.

O backend em serviço fornece o caminho do seu socket público por meio do seu serviço de controle privado autenticado. Ler essa configuração não requer um certificado de recuperação. Com `backupHandoffProtocol: 1`, o plano também registra exatamente as tentativas de backup de propriedade local que a transição pode cancelar. A preparação e o `--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos e operações sem propriedade local confirmada continuam sendo bloqueadores.

A etapa de apply passa as referências revisadas para o handoff comum do backend. Antes de preparar e novamente em relação ao checkpoint congelado antes de aposentar o guardian antigo, a transição revalida o artefato de backend selecionado e o contrato de adoção. Uma tentativa que já terminou é observada sem repetição; uma tentativa ativa nova ou alterada exige um novo plano. Após drenar os backups aprovados, o backend obtém seu checkpoint estrito e registra uma intenção de ativação. Só então o Omnitron para o job nativo de SO do guardian, substitui sua unit e configuração privada e inicia o novo guardian. A release existente do backend é restaurada com uma nova época de controlador. Os processos do owner e das aplicações permanecem em seu job separado. As requisições da CLI e do Console ficam em pausa enquanto o controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanece em `preparing` com um `prepareBinding` SHA-256 persistido que fixa o ID do plano, o hash do runtime, o PID, a revisão da seleção, a concessão do controlador e os digests de configuração (limpos em caso de aborto). Continuar o mesmo plano deve observar o ticket original do controlador e o binding correspondente; ele nunca repete uma preparação não confirmada nem infere sucesso a partir de uma resposta ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação somente leitura recusar um inventário alterado antes da aposentadoria, prepare um novo plano e revise seu novo PID e as novas evidências de inventário. Preserve o recibo antigo. Uma alteração após o início da transição exige a inspeção de sua fase e checkpoint originais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa units alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para consultar o estado atual. Para retornar a um guardian anterior, prepare um novo plano para o seu runtime selado retido. Nenhuma migração de banco de dados é executada, e as verificações de compatibilidade do candidato de backend permanecem em vigor.

A substituição do guardian oferece suporte a serviços de usuário launchd/systemd e a serviços de sistema Linux pertencentes ao root com uma unit carregada que possa ser parada de forma independente. Para o escopo de sistema, a preparação verifica a unit instalada, seu executável, a propagação de parada, os hooks e os drop-ins. A etapa de apply verifica novamente essas propriedades e preserva a conta, o ambiente e o diretório de trabalho da unit. Prepare e revise um plano de guardian separado para instalações anteriores ao handoff de frota cercado (fenced). Atualizar o runtime do execution owner ainda requer uma janela de manutenção das aplicações.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo e os PIDs esperados/observados separadamente de um estado de grupo congelado ou ambíguo. Uma inspeção de saúde pode iniciar brevemente outro processo no grupo raiz. Durante a preparação e na verificação de limite de parada pós-drenagem em `applySupervisorTransition`, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas quando ambos os processos originais estiverem presentes (`observeServiceFence` com um callback `revalidate`). Ele verifica os mesmos tempos de vida dos processos e revalida o inventário do owner, o registro de boot, o plano de transição, a seleção e a ativação após a saída do filho transitório antes de parar a unit do guardian (nunca repetindo preparação, ativação ou aposentadoria). Se a recusa persistir, inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um estado de grupo ambíguo reprova a inspeção. A revisão e a aplicação verificam o escopo atual imediatamente, incluindo a verificação antes de parar a unit.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode repetir um PID durante uma leitura. O leitor normaliza a ordenação e as entradas repetidas mantendo a rejeição estrita de processos adicionais ou ausentes. Tempos de vida de processos, identidades de executáveis e associação ao cgroup são verificados independentemente duas vezes; a normalização não dispensa essas verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma vez após 250 ms. Isso evita amostrar repetidamente uma drenagem curta de métricas na mesma fase de um período compartilhado de cinco segundos. Um owner ocupado nunca é certificado: a geração do controlador, as operações em andamento e a revisão de propriedade ainda precisam concordar. Um estado persistentemente ocupado permanece em `pending`, e parar o monitor cancela a nova tentativa agendada.

## Limites de encerramento do owner {#owner-shutdown-boundaries}

Uma atualização do owner é uma operação de manutenção separada de um handoff do backend. Drene as aplicações por meio do serviço de controle privado do owner, verifique se seus PIDs encerraram, solicite o encerramento gracioso do owner e aguarde o recibo limpo e durável antes de descarregar ou substituir o serviço nativo. Um timeout é uma transição com falha; não inicie um segundo owner nem continue para o próximo host.

As novas units systemd do owner usam `SendSIGKILL=no` mantendo seu cgroup e `Restart=no`. Um timeout de parada deixa processos não resolvidos para recuperação explícita; ele não autoriza um encerramento forçado (forced kill). As units já instaladas mantêm suas configurações antigas até uma atualização de unit revisada. O launchd mantém seu timeout finito de SO: conclua o encerramento gracioso privado antes de descarregar o job, em vez de definir um timeout infinito de encerramento do sistema.

O owner registra as etapas de encerramento (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Erros ao parar aplicações não pulam a tentativa final de encerramento do gerenciador de processos. Qualquer etapa com falha de parada de aplicação, drenagem do gerenciador, encerramento ou persistência impede um recibo limpo; chamadas repetidas de encerramento preservam esse resultado com falha. Os tempos de vida dos PIDs nativos e os grupos de processos vazios ainda devem ser verificados de forma independente. O `stopAll` público de aplicações deixa o gerenciador utilizável; apenas o owner/ciclo de vida executa seu encerramento terminal. Preserve um recibo não limpo e o journal nativo. A recuperação exige comprovação sobre o tempo de vida registrado do owner, o inventário de aplicações paradas e os grupos de processos vazios no SO; alterar um recibo por si só nunca é prova. Retenha essas evidências e o recibo original ao registrar uma reconciliação explícita.

A reconciliação explícita de falhas oferece suporte ao launchd no macOS e a serviços de sistema systemd no Linux. A CLI sela a observação nativa antes de uma drenagem aprovada separadamente e a verifica novamente antes de emitir uma confirmação de uso único. A preparação exige que todas as identidades registradas do owner anterior sejam comprovadamente encerradas e que não haja nenhum socket ativo do owner. Um backend/guardian sobrevivente e seu socket permanecem no inventário selado; eles não impedem a preparação de um plano revisável. Eles precisam ser parados, juntamente com todos os processos e sockets de aplicações registrados, antes da confirmação. A preparação nunca autoriza uma drenagem nem inicia um novo owner. O owner substituto verifica as mesmas evidências sob um bloqueio de kernel por descritor herdado (`lockf` no macOS, `flock` no Linux). A saída do helper mantém o bloqueio retido pelo Node; a morte do processo o libera sem exclusão de arquivos de bloqueio obsoletos. O recibo não limpo original permanece intacto, e um registro de consumo durável impede a repetição durante uma publicação de confirmação interrompida.

As evidências do macOS vinculam o domínio do launchd e o UUID da sessão de boot, as identidades de nascimento de PID, os descendentes observados, os grupos de processos retidos e os sockets Unix do diretório de execução. Elas incluem workers que não são Node. As cercas de host e de tempo de vida do processo compartilham o `kern.bootsessionuuid` estável; a alteração do texto legado `kern.boottime` nunca é evidência de reinicialização. Um recibo legado sujo é preservado e pode ser vinculado ao UUID atual apenas por reconciliação selada explícita. Recibos legados de encerramento limpo permanecem válidos para a inicialização comum; a montagem de logs mantém escritores legados ativos incomparáveis. Os nascimentos de processos são coletados em UTC por meio de um único contrato de identidade compartilhado para recuperação de logs, evidências nativas do owner e coordenação de rollout. Uma identidade legada em horário local permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário do observador não pode comprovar a morte do processo nem liberar uma cerca de atualização. Novos planos de recuperação do macOS usam o protocolo 2, portanto ferramentas de recuperação anteriores os recusam em vez de interpretar incorretamente a identidade UTC. Use a ferramenta de recuperação e o owner atuais para esse plano; um owner legado exige um procedimento de recuperação compatível revisado separadamente. Os journals de rollout retêm um campo de nascimento legado nulo ao lado do tempo de vida canônico para que backends mais antigos mantenham conservadoramente um escritor ativo durante o rollback. Diferentemente dos cgroups do Linux, os grupos de processos não conseguem revelar um processo não registrado que se desconectou e mudou de pai antes da observação. Forneça a coorte registrada completa e audite a drenagem de forma independente; observações nativas incompletas recusam a recuperação. A recuperação nunca envia sinais a processos nem adota seus handles. Consulte o [procedimento de recuperação da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unit do launchd gerada pelo Omnitron atual retém o stdout estruturado juntamente com o stderr; o systemd usa o journal nativo. Consulte [journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals) para caminhos e limites de retenção. Units do launchd geradas anteriormente ainda podem conter `StandardOutPath=/dev/null`.

Para uma correção apenas de logging, mantenha exatamente o runtime do owner, o executável do Node, os argumentos, o ambiente e a política de reinicialização. Faça backup da unit instalada e altere apenas o destino do seu stdout. Prepare o rollback antes de descarregar o job: alterar apenas um plist em disco não repara o stdout do owner ativo. Pare o backend e o owner graciosamente, verifique o recibo de encerramento limpo do owner, recarregue o job corrigido e, em seguida, restaure o backend e o inventário exato de aplicações. Confirme que os novos registros JSON e o stderr chegam ao destino. Se a inicialização ou a saúde das aplicações falhar, pare os jobs candidatos graciosamente e recarregue a unit salva com o mesmo runtime fixado. Preserve os bancos de dados e os dados de experimentos; não restaure um snapshot de banco de dados desatualizado sobre novas gravações. Um encerramento incerto do owner exige reconciliação, e não um segundo owner automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após a quebra de um socket privado. Cada conexão verifica novamente a propriedade e as permissões do socket e, em seguida, valida a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com um prazo de requisição de quatro segundos; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambos são resolvidos depois que a operação correspondente é concluída com êxito.

Requisições de observação concorrentes compartilham a mesma operação pendente. A ativação da reprodução aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente só porque uma sondagem periódica já está em execução. Uma falha na escrita ou na confirmação ainda mantém registros no journal do proprietário e gera o diagnóstico de entrega; a conclusão de uma observação por si só não comprova uma entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP da frota se reconectam na próxima chamada após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` continuam utilizáveis: cada chamada resolve o serviço na conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Entidades principais separadas ou conexões com propriedade independente exigem instâncias separadas do Netron com IDs únicos.

Os handshakes de transporte binário têm um tempo de vida limitado. Uma desconexão rejeita imediatamente uma conexão inacabada; parar o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia de uma conexão prévia não apaga o peer que a substituiu com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Esse é um resultado desconhecido, não um timeout de requisição. **Ele nunca é reproduzido automaticamente:** uma resposta ausente não prova que uma mutação não foi confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve reenviar. Streams ao vivo e referências pertencentes à conexão antiga devem ser reabertos pelo seu consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho já admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals/outboxes retêm os IDs originais até que um commit no banco de dados seja confirmado, permitindo que confirmações perdidas sejam reproduzidas com segurança. Consulte [captura, persistência e reprodução](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ao vivo e manipuladores de eventos arbitrários não adquirem entrega durável a partir de uma reconexão de transporte.

Atualize os consumidores de longa duração para esse cliente antes de depender da substituição do backend. Atualizar o backend não substitui o código cliente já carregado em outro processo; consumidores mais antigos que retêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência de forma independente do backend, especialmente para aplicações com verificações de integridade de runtime registradas.

## Sondas de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos de socket Unix antigos antes de considerar a remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita o fechamento imediato antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da escrita. Um fechamento esperado antes do handshake é um evento de depuração; uma falha de escrita em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de escrita de transporte: uma RPC de aplicação que falhou requer sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem configurações resolvidas e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Precisa de status somente leitura enquanto o RPC público está fora do ar | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não se retirou | `omnitron backend abort /absolute/private/handoff-ID.json` o retoma |
| O backend se retirou ou o candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| O sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, confirma esse processo existente |
| Retenção `prepared` em instalação gerenciada de usuário no macOS depois que a origem restaurada publicou `ready` e encerrou | `omnitron --json backend recover --certified-source --check`, seguido de `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação na mesma versão |
| O marcador do backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não se retirou |
| O proprietário morreu, o inventário mudou ou o checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| O commit do journal está incerto | A recuperação lê a concessão durável antes de preparar outra época |

Os checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reproduzidos após alterações não relacionadas na configuração ou nas aplicações.

Para instalações gerenciadas de usuário no macOS em que o backend anterior foi encerrado enquanto o proprietário permaneceu em `prepared`, a recuperação de origem preparada exige um guardião substituto que anuncie `preparedSourceRecoveryProtocol: 1`. A substituição do guardião verifica tanto o PID encerrado quanto o descarregamento da supervisão do launchd entre `bootout` e `bootstrap`, e registra `started` antes de `bootstrap` para que a retomada de uma etapa interrompida nunca emita chamadas `bootout` ou `bootstrap` duplicadas. Sob uma retenção durável, o guardião cancela apenas o tíquete original exato não confirmado e solicita um único tíquete substituto com seu `controllerId` persistido, em vez de tentar reenviar uma confirmação perdida.

Ao verificar a infraestrutura recuperada em uma transferência `preparedSource`, uma sonda de saúde do Docker congelada que atingiu o tempo limite (`exitCode: -1`) só pode ser substituída por uma sonda posterior bem-sucedida (`exitCode: 0`) para o mesmo ID de contêiner, mesmo `startedAt`, estado em execução/saudável e timestamps estritamente crescentes. `omnitron backend installation --recovery` separa as verificações de ambiente das verificações de gravação e informa as categorias exatas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Durante a continuação `--certified-source`, a rotação do pool de workers é permitida apenas quando a associação de aplicações, gerações, observações e contagens de workers coincidem e a adoção da infraestrutura nativa é verificada novamente.

## Diagnóstico e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` informa o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueadores. A ausência de conexão com o proprietário torna o estado das aplicações desconhecido. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` informa `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos é considerada indisponível mesmo antes que uma requisição com falha retorne. `omnitron backend status` usa o endpoint independente de status de controle se o inventário de aplicações não puder ser lido. Em Console, Settings → General exibe as mesmas informações de conexão e o PID do guardião de supervisão independente; sua barra de status rotula as contagens de aplicações retidas como obsoletas e verifica a alcançabilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, as sondagens de status de rotina e as verificações de transferência trocam identidades de processos, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê seu final sob demanda. Durante uma atualização contínua, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` continua lendo os registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário/backend capturam registros completos das aplicações em um journal SQLite privado e, em seguida, confirmam IDs e conteúdos exatos somente após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não consegue corrigir isso. Observações ao vivo não confirmadas podem ser reproduzidas após a substituição, e o transbordamento do buffer permanece como um diagnóstico visível. Use [status de ingestão](./observability.md#interpreting-diagnostics) e os recibos de replicação para avaliar a entrega durável de forma independente do buffer ao vivo.

Os papéis humanos de visualizador, operador e administrador, além da identidade explícita de observador de malha, podem ler o status do backend. A ativação de artefatos exige o socket Unix local de administrador. Administradores via HTTP não conseguem obter esse endereço privado de controle. O Netron aplica a política de método para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta autenticada em HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local das aplicações permanece no proprietário. Os transportes públicos do backend se reconectam durante uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório de estado isolado do daemon para testes ou para uma instância configurada separadamente. Os contêineres do Console têm um nome e um rótulo de propriedade específicos da instância; a instância padrão mantém `omnitron-nginx`. Um contêiner legado deve comprovar a propriedade por meio de sua montagem de configuração antes que possa ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Os caminhos das aplicações e a infraestrutura da stack não são remapeados; ainda são necessários listeners distintos e configuração de infraestrutura separada. Não altere a variável `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador autônomo pode distribuir e ativar um backend Omnitron em até
128 servidores Linux remotos registrados com supervisão systemd independente. Todos os
destinos precisam ter uma chave de host SSH fixada, um execution owner saudável e um guardian
anunciando `kernelHandoff@1`. O controlador atualiza os servidores na ordem
solicitada e verifica cada transição antes de contatar o próximo servidor para ativação.
Os processos da aplicação permanecem com o owner existente.

O planejamento da frota executa o comando comum `backend upgrade --check` do candidato em cada
nó. Assim, a CLI, o Console e uma atualização local usam os mesmos contratos de owner,
o mesmo escopo de banco de dados atestado e as mesmas regras de compatibilidade de migração. Um worker autônomo
verifica seu registro SQLite; um controlador ou worker inscrito também verifica o
registro PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de
verificá-los. Alterações reais de esquema ainda exigem a transição separada do banco de dados;
a frota não aplica migrações nem ignora uma recusa do guardian. O supervisor
revalida as identidades do candidato e em execução ao aplicar o plano revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da janela de
manutenção. Execute a fixture do repositório em um host nativo isolado ou use o fluxo de trabalho
**Qualify a managed backend handoff** com os commits completos de atendimento e candidato
e a versão exata do Node de destino. Publicações no GitHub e no npm não são necessárias
para qualificação a partir de fontes locais verificadas. O resultado deve identificar exatamente os
artefatos e os papéis de runtime em teste; um teste apenas em contêiner não qualifica
a supervisão nativa de serviços. O teste inicia uma aplicação, substitui o guardian,
verifica a identidade do owner e exercita uma atualização e um rollback do backend enquanto verifica
as requisições e os logs da aplicação.
O cenário nativo completo atualiza primeiro o guardian e, em seguida, verifica a substituição e o rollback do backend sob esse guardian, a recuperação após falha e o rollback do guardian com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardian inicial e qualifica apenas essa operação mais restrita.

A mesma fixture nativa também qualifica uma substituição do execution owner com
`--owner-roundtrip`. Ela verifica se o footprint revisado contém exatamente sua
aplicação contadora privada e nenhum contêiner próprio e, em seguida, usa a parada de stack comum
vinculada ao digest. A mesma operação funciona com o backend antigo retido
e o candidato; esta fixture não qualifica a extensão separada de retenção de
infraestrutura. Ela confirma o encerramento limpo do owner antigo, seleciona o candidato
pela CLI pública e reinicia serviços de sistema operacional de teste exclusivos. A stack deve permanecer
parada até uma inicialização explícita. A fixture repete a sequência para o rollback,
compara exatamente o journal de migração existente e verifica se cada processo de teste
registrado foi encerrado. O journal do produtor é comparado com as linhas de log duráveis do SQLite
nas duas trocas de owner: timestamps e texto multilinhas devem corresponder,
sem perdas nem duplicatas. Cada serviço privado de owner/guardian no Linux é limitado
a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Esse cenário exige uma pausa da aplicação em uma instalação real;
uma transição de backend bem-sucedida não qualifica a substituição do owner.

O execution owner, o guardian e o backend de atendimento podem usar três runtimes
diferentes. Observe cada papel de forma independente e qualifique a combinação exata com
`--initial-guardian` e `--initial-backend`; ambos usam por padrão o artefato do owner
quando omitidos. O rollback restaura cada papel inicial. Por exemplo, a partir da
raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma stack de desenvolvimento e uma release fixada da aplicação pela
mesma substituição de owner, adicione `--application-sdk <installed-package>` e
`--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA da
release revisada da aplicação. Antes de criar os serviços, a fixture verifica o
nome do pacote instalado, o selo de build limpo e o commit. O resultado registra o
commit do framework da aplicação junto ao commit do execution owner e ao hash do
artefato. Isso dá suporte a um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata do Node.
A fixture usa dados privados da aplicação e jobs exclusivos de launchd/systemd. O Linux
exige permissão para criar seus serviços de sistema isolados. A qualificação nativa no GitHub
inclui substituição e rollback do owner com as versões anterior e candidata
selecionadas; um owner de atendimento versionado separadamente ainda precisa ter sua
combinação exata de papéis verificada antes da ativação.

Para um projeto que precise de um controlador MASTER, use a mesma fixture com
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Esse é um modo separado de
`--owner-roundtrip` e `--backend-only`. O arquivo JSON deve pertencer ao usuário atual, ser um arquivo regular,
ter permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um banco de dados
PostgreSQL de loopback separado e passe sua URL em `OMNITRON_DATABASE_URL`.
O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()`
para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna
`{ success: true }` somente depois que suas asserções passarem. A fixture comum gerencia o
ciclo de vida e a limpeza nativos de owner/guardian; o cenário não deve iniciar outro
daemon anônimo nem duplicar migrações. Fixtures externas de banco de dados ou armazenamento continuam sendo
responsabilidade de quem chama. Uma variável Unix `DOCKER_HOST` explícita é encaminhada ao
runtime nativo com seletores concorrentes de contexto/TLS do Docker limpos.

Os arquivos de unidade do sistema operacional da fixture são criados de forma exclusiva e rastreados por identidade, conteúdo
e permissões. Um plano verificado de guardian autoriza apenas sua substituição exata;
a limpeza recusa um arquivo substituído. Isso protege serviços não relacionados mesmo quando
a configuração ou a transição é interrompida. Essas são ferramentas isoladas de qualificação,
não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade que falha registra sua fase de transição, resultados e durações separados de HTTP e owner-RPC, identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido da fixture. A aplicação também relata gravações lentas da evidência de log esperada pela fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sondas mesmo quando uma fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa do artefato. Uma falha de processo filho é relatada imediatamente em vez de ser repetida como prontidão. Os prazos limite das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida são bem-sucedidas; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a
instalação única. A transição da frota só começa depois que o guardian suporta o
protocolo. O primeiro runtime de gerenciamento deve ser instalado por um caminho nativo
qualificado separadamente, em vez de solicitar a um guardian mais antigo que execute uma
transição de frota sem suporte.

### Publique o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux distinta
e versão exata do Node na frota. Importe os diretórios selados na conta de daemon
do controlador. Um pipeline de release pode executar essa etapa uma vez por
variante. Vários servidores podem reutilizar um único build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a versão do Node,
o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem de bytes. A importação repetida
do mesmo build é segura. Um runtime diferente para o mesmo commit e destino
exige a resolução da discrepância de build. O publicador consegue admitir arquiteturas
estrangeiras sem executar o binário do Node contido nele. Somente o publicador local
pode fornecer caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo antes da extração e restaura as permissões de cada arquivo regular validado antes de verificar o hash do runtime selado. Os bits executáveis permanecem idênticos mesmo quando o serviço usa `umask 077`; o receptor não altera a máscara de todo o processo. Bits de modo especiais, entradas graváveis por grupo ou outros usuários, links fora da estrutura validada do arquivo e alterações de propriedade são recusados. A distribuição não altera o runtime selecionado nem inicia um backend.

### Distribua, revise e ative {#distribute-review-and-activate}

Para um canary seguido de produção, substitua pelo commit real de 40 caracteres
e pelos nomes dos nós registrados. Sem argumentos de nó, o controlador seleciona todos
os nós remotos registrados em ordem alfabética de nome. O controlador local tem seu próprio
procedimento de handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para um lote qualificado em uma janela agendada, distribuição, qualificação e
ativação podem ser solicitadas em um único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Com `--stage`, o controlador associa cada runtime em serviço a uma variante exata
do catálogo, transfere-o pela conexão SSH registrada e solicita que a instalação
receptora o verifique e armazene. O staging preserva a seleção ativa.
Omita `--stage` para inspecionar builds já instalados por meio de
`omnitron backend install <runtime>`. Um único destino bloqueado impede a ativação
de todo o plano. Um plano bem-sucedido registra o artefato de rollback exato,
o candidato, a revisão de seleção atual (`preflightSelectionRevision`, exibida por
`fleet rollout status` e mostrada no Console em **Detalhes do proprietário e do rollback**),
o PID do backend, o proprietário e o inventário da aplicação.
Ele também vincula o digest da configuração efetiva e os IDs e revisões exatos
das operações de backup. A CLI e o Console exibem essas permissões de cancelamento antes da aplicação;
arquivos de backup concluídos são retidos. Se uma transição de sistema Linux schema-5 não tentada
tiver sido concluída de forma independente por uma instalação direta, reconcilie-a com
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
e encerre uma entrada de journal obsoleta `pending: 'prepare'` com
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

No Console, abra **Nós → Atualizações gerenciadas de backend → Planejar atualização**. Escolha um commit
do catálogo e selecione os servidores na ordem canary, ou escolha explicitamente **Todos os
nós remotos registrados**. Uma seleção vazia não autoriza a frota inteira.
Habilite **Fazer staging a partir do catálogo do controlador** se a distribuição for necessária. Revise os
resultados por servidor e escolha **Aplicar plano revisado**. O parâmetro `?rollout=<plan-id>` da URL de Nós e `fleet rollout status
<plan-id>` referem-se à mesma operação persistida. A CLI e o Console mostram o estado geral
do lote e o resultado de cada destino. Se a preparação estiver bloqueada, inspecione o destino afetado no Console ou o campo `data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O motivo descreve a verificação que falhou. Por exemplo, se o guardian relatar uma operação em andamento, inspecione essa operação antes de preparar um novo plano. O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace
relata uma operação legada separada.
Após cada handoff bem-sucedido, o controlador verifica a prontidão da aplicação e
a identidade do proprietário e prossegue para o próximo servidor. Se o seu procedimento
de aceitação também exigir que uma marca d'água de replicação avance, que uma transação pública
tenha sucesso ou que um operador inspecione o resultado, use um plano para o canary.
Conclua essa verificação antes de enviar um segundo plano para os servidores restantes.
Sessões administrativas podem preparar, iniciar e reconciliar um rollout. O acesso de leitura
permite que operadores e visualizadores acompanhem o progresso. Cada operação no servidor verifica novamente a
autoridade do administrador iniciador.

Uma rotação saudável de pool pode alterar um PID ou um digest de inventário após a qualificação.
Se o despacho não tiver começado, crie um novo plano e revise suas novas identidades.
Mantenha o recibo original para auditoria. Uma recusa por dados obsoletos não é evidência de que uma
ativação ocorreu ou de que o rollback foi executado. Após o despacho, inspecione o ID
original. Acompanhe uma operação que ainda esteja em execução e reconcilie um resultado incerto
antes de criar outro plano.

A recuperação automática segue a concessão comprovada do controlador do sucessor e preserva
a configuração revisada. Sua lista de cancelamento fica vazia: o rollback não consegue cancelar
backups iniciados após a revisão original. Uma nova tentativa ativa precisa terminar antes que
o rollback possa drenar. Planos históricos sem admissão de backup revisada permanecem
legíveis, mas não podem ser ativados; prepare um novo plano para o protocolo atual.

### Reverta um nó aceito {#reverse-an-accepted-node}

Reverta um destino saudável aceito com sucesso usando um novo ID de plano. Informe exatamente
um nó e use seu commit de origem completo anterior. O runtime retido já está
instalado, portanto omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme exatamente um destino pronto e a identidade
do proprietário e o PID inalterados. Seu campo `previous` deve corresponder ao runtime aceito. Seu
campo `candidate` deve corresponder ao SHA-256 completo salvo para esse nó no recibo de avanço.
O JSON expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver degradado, interrompa novas atualizações e inspecione a seleção, o proprietário e
o inventário. Reconcilie primeiro um recibo incerto. A reconciliação observa o
resultado sem revertê-lo. Um plano de reversão recusado exige um procedimento de recuperação
isolado (fenced) revisado separadamente.

### Acompanhe um lote ou recupere um handoff interrompido {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a CLI
aguarda a qualificação antes de enviar a identidade revisada. Use `--json`
para automação e `--request-id <uuid>` quando um chamador precisar de planejamento idempotente.
O mesmo ID vincula o commit solicitado, a seleção de nós e a escolha de staging.
Fechar um cliente após o envio deixa o trabalho aceito no controlador.

Em caso de falha na ativação, o controlador para de despachar os nós posteriores e registra
o resultado observado. Antes do despacho, uma recusa mantém o incumbente em execução.
Um destino com resultado `failed` pode indicar que o runtime de origem, o PID e a revisão de seleção
permaneceram inalterados. Um destino `rolled-back` exige evidência de ativação seguida de retorno
ao runtime anterior fixado. Apenas ver o artefato anterior não
prova um rollback.

Um candidato confirmado com falha de prontidão pode ser devolvido quando o guardian
ainda verifica a propriedade. Nós bem-sucedidos anteriormente mantêm suas versões
aceitas. Um lote pode, portanto, estar como `failed` enquanto um destino anterior está como
`succeeded` e destinos posteriores nunca foram despachados. A CLI e o Console mantêm esses
resultados por destino, incluindo o resultado autoritativo de reconciliação enquanto uma
leitura de acompanhamento estiver indisponível.

Um recibo `uncertain` pós-despacho bloqueia um novo rollout até que a reconciliação
verifique as evidências ao vivo. A reconciliação observa o nó sem repetir o
handoff nem reparar uma aplicação não saudável. Se a identidade não puder ser comprovada, a
operação permanece incerta. Após revisar um resultado terminal, crie um novo plano
para quaisquer nós restantes.

Clusters multicontroladores eleitos exigem isolamento (fencing) do lado do receptor entre líderes;
esse fluxo de trabalho recusa o despacho nessa configuração. Atualizar o proprietário
de execução, alterar versões do Node ou aplicar alterações de esquema exige, cada um, uma
transição qualificada separadamente. O contêiner local do Console segue o
procedimento de publicação de seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do arquivo de serviço revisado,
inclusive sob uma umask de processo restritiva. Ela grava um arquivo regular temporário
exclusivo, faz o flush dele, verifica novamente a identidade e o conteúdo originais e, em seguida,
substitui atomicamente o arquivo e faz o flush de seu diretório. Um symlink em qualquer um dos caminhos
ou uma alteração concorrente recusa a substituição em vez de seguir o link.
