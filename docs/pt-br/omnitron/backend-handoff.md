---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um owner residente mantém os processos das aplicações."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo proprietário das aplicações. `omnitron backend upgrade` substitui o backend enquanto o owner residente mantém os PIDs das aplicações, pools, rotas da topologia local, watchers e captura de logs em disco. As requisições da CLI e do Console pausam durante a substituição e reconectam em seguida; isso não significa disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços de SO separados para o owner de execução e para o guardian do backend. Um layout legado de serviço único é recusado: desvincular (detach) um processo filho não estabelece propriedade independente de serviço. A substituição do owner ou de seu runtime Node ainda exige uma janela de manutenção das aplicações.

Para uma introdução visual à terminologia de owner, guardian, topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar supervisão local, Console e stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas; veja [atualizações locais do runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio de seu supervisor local | Mantém o owner e os processos das aplicações. A frota não pode atualizar seu controlador iniciador. |
| Substituir backends gerenciados remotos | `fleet rollout` ou Console **Nodes → Managed backend updates** | Usa builds selados e um recibo único, compartilhado e durável entre a CLI e o Console. |
| Fazer bootstrap de um guardian independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o owner selecionados. |
| Substituir o bundle de workspace de um host acoplado | `fleet upgrade` ou Console **Advanced · workspace source bundle upgrades** | Usa o contrato legado host/app e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um owner independente ainda exige
uma janela de manutenção das aplicações. Nem um plano de frota nem uma atualização do guardian
transferem a propriedade das aplicações para um novo processo owner.

Para uma atualização local do runtime, a integridade de cada aplicação registrada por `prepare` permanece
como o piso de aceitação durante `apply` e a aceitação final. Uma nova verificação com integridade pior
recusa a atualização antes da admissão ou de alterações nos processos e mantém o plano
revisado intacto. Uma integridade melhor por si só não altera o digest da revisão. Verificações de geração,
configuração, papel do runtime e infraestrutura continuam aplicáveis; uma rotação de worker
ainda pode invalidar a geração ou o inventário revisado.

A aceitação final cobre todos os papéis, prontidão das aplicações, watches de código-fonte, inicializações
retidas, Console e infraestrutura nativa sob um único prazo de observação.
A prontidão transitória de inicialização difere de propriedade conflitante e de um resultado
desconhecido. Uma observação com tempo esgotado ou perdida preserva o recibo não confirmado; use
`runtime update reconcile <digest>` para aceitar um candidato em serviço totalmente observado
sem outra reinicialização. Veja [atualizações locais do runtime](./cli.md#local-runtime-updates)
para a decisão de recuperação e os comandos.

A instalação do serviço nativo retorna antes que o RPC do backend esteja pronto. Durante a
observação de inicialização revisada, `status` em JSON informa `DAEMON_UNAVAILABLE` e uma
ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros
permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e
identidades conflitantes interrompem a aceitação. RPC ausente nunca é tratado como sucesso
ou permissão para iniciar outro owner.

Na `main` atual, a inicialização a frio é responsável pela criação do Console por meio do mesmo serviço
de ciclo de vida que os comandos explícitos da CLI. O plano revisado seleciona o Console de destino
para uma atualização e o Console anterior exato para restauração, inclusive quando o
backend de recuperação temporário tem outra versão. Um Console anteriormente desabilitado
permanece desabilitado. A atualização do runtime observa esse resultado em vez de iniciar um
`webapp start` concorrente. Transferências (handoffs) a quente do backend mantêm o Console em serviço.
Quando a recuperação precisa de ativos do Console de uma release diferente, o inicializador a frio
deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o
artefato retido do Console antes de parar o candidato; um inicializador mais antigo sem suporte
deixa o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage`
compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em
serviço. Essa CLI pode recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No
macOS, um caminho de recuperação restrito verifica de forma independente um owner candidato
vazio, ocioso e não reivindicado, seu guardian, o artefato selecionado e evidências de processos nativos.
Ele registra esse owner em retirada antes de parar seus serviços e, em seguida, usa a
restauração do plano original. Um backend ativo, aplicação, worker, operação pendente
ou identidade de processo desconhecida recusa esse caminho. O recibo nunca é
editado manualmente, e as verificações normais de recuperação de backend em serviço permanecem ativas.

A admissão de backup da atualização local segue o recibo nativo durável durante a substituição
e a restauração do backend. Os agendamentos são retomados após a persistência de um recibo terminal,
sem uma notificação de liberação separada. Operações de backup desconhecidas
mantêm suas reivindicações de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione os
papéis de runtime observados de forma independente;
preparar ou instalar um artefato por si só não o ativa.

## Compatibilidade do owner {#owner-compatibility}

Um envelope RPC compatível não implica comportamento de ciclo de vida compatível. Um backend
selado declara os contratos de owner que exige; o owner anuncia os
contratos que implementa. O contrato `stackControl@1` atual inclui intenção durável
de stack, cercas de admissão (admission fences) e encerramento confirmado de processos.
A admissão de parada e inicialização de stack cobre o mesmo prefixo completo de stack, incluindo
aplicações retidas com nomes aninhados legados. Watch e recuperação não podem reiniciar
essa aplicação enquanto sua stack pai estiver cercada.

O contrato opcional `executionScopes@1` do owner reutiliza esse mecanismo durável para
`{ project, stack, application? }`. As operações privadas do Netron
`inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação
à sua geração de inicialização e à revisão da stack pai. Uma cerca de filho sobrevive a uma
reinicialização do owner; habilitar o pai não pode limpá-la. Retomar o filho exige
sua revisão de intenção observada. A recuperação de stack instalada recusa um filho
cercado separadamente antes de iniciar qualquer processo. Owners mais antigos são recusados antes de alterações de RPC
ou de estado de recuperação.

Esse contrato é uma primitiva do owner. A operação pública nomeada `stop` ainda
controla a execução atual sem confirmar essa cerca durável de filho; ela não deve
ser usada para prometer exclusão após recuperação de inicialização. Também não há seletor no Console ou
na CLI para alternar uma aplicação entre sua árvore de trabalho e uma release.
Ativá-lo exige uma transição de owner, independentemente de uma atualização de backend.
Antes de fazer downgrade do owner, reconcilie explicitamente as cercas de filhos: um owner legado
não as entende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização explícita de
stack local reconcilie o grafo completo de aplicações de uma stack parada, seja
sua fonte uma release selecionada ou a configuração de desenvolvimento registrada. O
owner valida a revisão pai atual, cada geração retida e a
ausência de manipuladores de processos ativos. Ele revoga watches de código-fonte obsoletos e aposenta
apenas registros ausentes no grafo selecionado. Logs, arquivos de release,
infraestrutura e outras stacks permanecem intactos. Parada e reconciliação compartilham
uma mesma fronteira de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de release SQLite existente por trás da cerca
durável de parada. Uma gravação com falha, resposta perdida ou falha de watcher deixa a stack cercada
para inspeção e nova tentativa ou rollback explícitos. Inicialização/retomada automática nunca
aposenta registros retidos. Esse contrato é opcional para a transferência (handoff) do backend;
owners mais antigos continuam oferecendo suporte à composição inalterada da stack e recusam uma alteração
de grafo antes que o controlador altere a seleção. Atualizar o próprio owner
ainda precisa de uma janela de manutenção das aplicações. Veja
[como alterar as aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes
de planejar a ativação. Ela valida a identidade do owner e os contratos da instância
selecionada antes de delegar para um guardian ou drenar o backend. A verificação é executada
novamente antes de preparar uma transferência (handoff), e o candidato verifica de forma independente seu
owner antes de assumir o controle. Um owner mais antigo sem declaração de capacidade
não pode atender a um novo requisito. Uma incompatibilidade de versão também é recusada; um número
de versão maior não é considerado compatível com versões anteriores.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente
significa que o backend não informa esses contratos; um objeto vazio significa que seu
owner não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência,
não a compatibilidade com todo backend futuro. Se um contrato obrigatório estiver ausente,
mantenha o backend atual em execução e prepare uma transição controlada de owner com
inventário de aplicações, orçamentos de prontidão e rollback. Nunca contorne a recusa
substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A verificação preliminar (preflight) do candidato tem prazo de 30 segundos. Falhas preservam um código
estruturado `BACKEND_PREFLIGHT_*` com o hash do runtime, PID filho, tempo decorrido, última
fase de carregamento informada, status de saída e stderr limitado. O JSON da CLI retém os mesmos
detalhes de erro transportados sobre o Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica:
a admissão ainda exige uma resposta de protocolo bem-sucedida. Um tempo esgotado com fase
`not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma
causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em serviço
e em seu guardian. `--check --json` retorna uma admissão somente leitura contendo a
identidade do controlador, o digest da configuração efetiva e as tentativas exatas de backup.
Ela pode inspecionar um backup conhecido de propriedade própria enquanto a recuperação estiver `pending`; não
publica um certificado de prontidão, não cancela trabalho nem autoriza a retirada. Resultados
desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Uma execução isolada de `backend upgrade` é uma operação imediata: ela obtém uma nova
admissão naquela invocação. Um `--check` separado é inspeção, não uma aprovação
salva. Planos de frota e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão de compare-and-set do diário
de operações de backup. Uma tentativa revisada concluída é observada sem repetição. Uma nova
tentativa ou revisão ativa alterada exige um novo plano. Após a drenagem, o
controlador congela seu checkpoint e compara o registro, as definições efetivas,
as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão
de owner e o inventário de aplicações com a revisão.
O candidato verifica a infraestrutura nativa em relação a esse exato checkpoint congelado
antes da retirada. Uma confirmação de prepare perdida não é repetida: inspecione o
tíquete e o checkpoint originais antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente seus workers. Esses forks e threads ativos não podem ser transferidos para outro processo pai sem alterar seu ciclo de vida. **A primeira transição exige uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer coisa.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projetos, o inventário em execução e o build anterior. Mescle o seguinte na configuração existente do daemon; não substitua suas definições de autenticação ou acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o maior socket gerado deve caber em até 100 bytes). Checkpoints e sockets usam `0600`. A configuração deve ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Comece a partir de um artefato de backend selado e verifique a saúde da aplicação, a prontidão, os PIDs filhos, a associação ao pool e a integridade do runtime registrado. Os workers de bootstrap da aplicação usam o adaptador do Omnitron e a instância do Titan instalados na aplicação, preservando a identidade de DI independentemente da árvore de dependências do backend. Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Build e selagem {#build-and-seal}

Compile e teste em um checkout separado ou diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento de dependências de runtime instalado e o executável atual do Node para uma nova árvore pertencente à conta da instância, reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam explicitamente pacotes de workspace compilados; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes de selar em vez de modificar um artefato já instalado.

Use o executável do Node e a CLI do artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto o candidato quanto o rollback no armazenamento permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável do Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado de forma transacional em `runtime/state.db`, usando o armazenamento de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release do inicializador fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores concorrentes; o lease de um instalador morto pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon seja inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o inicializador fica no diretório `runtime/bin` dessa instância e preserva o caminho da instância. Ele segue a release selecionada e usa o próprio Node dessa release. Os fluxos normais de inicialização em segundo plano e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível resulta em erro, nunca em fallback implícito para um checkout de código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização, mantendo o processo do daemon em execução. Um inicializador que encaminha para o runtime selecionado aguarda esse processo e preserva seu código de saída. A qualificação da CLI nativa cobre a inicialização em segundo plano, a inicialização instalada em primeiro plano e o encaminhamento a partir de outro runtime, incluindo o desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o proprietário da execução estiverem parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou proprietário em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um proprietário ativo com aplicações existentes ainda requer recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida antes da aposentadoria; o seletor só confirma após as verificações de prontidão pública e de identidade da aplicação. Se o coordenador morrer ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e reconhecer um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do proprietário permanece inalterado. Os diagnósticos administrativos e a recuperação permanecem acessíveis por meio do inicializador estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada torna-se o bootstrap de recuperação; um candidato que falhou não pode substituí-la. Um rollback legado posterior mantém essa release de gerenciamento capaz.

`execution/active-backend.json` continua sendo um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há exclusão automática de releases: mantenha as releases selecionada, de rollback e do inicializador, bem como todo artefato ainda usado por um proprietário ou aplicação. Em particular, instalar um backend permanente não realoca um proprietário já em execução a partir de seu artefato original.

## Substituir o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições. A ativação repete a validação antes da aposentadoria. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do esquema mestre requer o plano separado e exato descrito abaixo. Uma substituição também inspeciona o diário de migrações existente por meio do executor Kysera compartilhado do Omnitron antes de abrir a entrada pública. Migrações pendentes, alteradas ou desconhecidas não aprovadas recusam a prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem checksums permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não ignora a verificação de compatibilidade do artefato.

A substituição prossegue através destes limites:

1. Rejeite sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drene chamadas RPC admitidas, operações de propriedades, tarefas do Netron e a reconciliação de infraestrutura até suas respostas.
2. Verifique e instale os artefatos candidato e de rollback; valide a identidade e as especificações nativas dos contêineres. Capture a titularidade do projeto, o backoff de novas tentativas, a configuração de monitoramento e as identidades das aplicações em um checkpoint privado.
3. Pause a coleta de métricas e a avaliação de alertas. Conclua a coleta de quaisquer amostras de filhos já solicitadas e persista o lote aceito. Aguarde a conclusão do trabalho de alertas já em andamento. Assim que essas etapas forem bem-sucedidas, registre a nova concessão do controlador antes de permitir sua primeira mutação. O proprietário verifica o epoch em gravações e confirmações.
4. Aposente apenas os serviços do backend. O proprietário continua executando as aplicações e capturando os logs.
5. Inicie o candidato e adote a infraestrutura existente. Abra o RPC público e retome a coleta de métricas assim que o candidato estiver pronto.
6. Verifique a prontidão pública, a identidade do proprietário, o epoch, os PIDs das aplicações, os horários de início e as contagens de reinicialização. Só então conclua a aposentadoria.

**Se o handoff atingir o tempo limite antes da aposentadoria.** O backend em serviço retoma a coleta.
Verifique `omnitron --json backend installation` para ver se há uma ativação inacabada e
`omnitron --json status` para conferir as gerações do proprietário e das aplicações.
`omnitron --json metrics` mostra a última gravação confirmada, as amostras na fila e
a contagem descartada neste processo.

Um backend em serviço compilado a partir de `0f4b697b` ou de um descendente informa o que estava
aguardando no prazo limite de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma gravação no banco de dados após o envio de um alerta.
`pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos relatavam um único timeout de métricas para todas essas esperas.

Um pool pode substituir um worker após o handoff de acordo com sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, relacione o ID do worker no log do proprietário ao seu motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Um candidato com falha é interrompido e o artefato anterior é iniciado sob um novo epoch. O rollback não reutiliza uma concessão antiga. A falha em comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de tentar adivinhar quais processos encerrar ou reiniciar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e de seu erro; o candidato a verifica novamente e preserva a falha. Um daemon do Docker indisponível não constitui evidência de ausência. Um contêiner anteriormente observado que esteja ausente, uma identidade ou especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusam a transferência. O handoff não repara a infraestrutura nem torna saudável um serviço que falhou.

### Verificar um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam as montagens na ordem retornada pelo Docker.
Durante o handoff, o candidato verifica cada contêiner mantido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o recibo
anterior completo com as mesmas observações em sua ordem original.
Ele não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor passa a usar comparações canônicas. Ele mantém a aprovação
original para recuperação e verifica os recursos novamente no retorno. Se alguma evidência
obrigatória estiver ausente, o handoff é interrompido. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução, por si só, não comprova qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário de recuperação privado ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar o registro de controle de propriedade, ele invalida de forma durável o certificado anterior; uma falha na gravação recusa a mutação. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend ocioso lê seu proprietário, o registro de projetos e os registros de infraestrutura sem drenar o ingresso, provisionar contêineres ou pausar aplicações. Ele publica apenas uma geração estável, sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Snapshots inalterados não são reescritos. `execution.recovery` relata `pending`, `ready` ou `unavailable` com o motivo; uma operação pendente não é uma falha de integridade da aplicação.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que sofreu falha a partir de seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado não verificado ou diferente, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicações registrado. A adoção da infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão com fencing e usa o mesmo caminho de substituição validado de uma atualização planejada; ela nunca reexecuta a inicialização de aplicações nem migrações.

Uma falha durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo uma reinicialização de aplicação após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo relatado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação de runtime registra o checkpoint explícito de transferência para `omnitron backend recover /absolute/private/handoff-ID.json`.

O diário por si só não instala um supervisor de sistema operacional nem promete recuperação contra falhas do proprietário ou do host. O modo não gerenciado ainda precisa de um operador ou controlador externo para invocar a recuperação após comprovar que o backend não está mais em execução.

## Supervisão independente do sistema operacional {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem interromper processos nem carregar serviços do sistema operacional. O plano contém a configuração privada de runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige seu certificado de recuperação atual e obtém o ambiente desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando a concessão de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca interrompe processos nem ignora a validação de recuperação. A instalação mantém o ambiente preparado durante a pausa em vez de substituí-lo pelos valores do shell que executa a instalação. Um owner ativo não gerenciado não pode alterar diretamente a titularidade do serviço do sistema operacional: conclua um desligamento inicial controlado antes de executar `omnitron service install`. A instalação recusa um backend ou owner em execução em vez de interrompê-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um owner instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador comum de artefatos confere seus bytes selados, a compatibilidade nativa e as capacidades de execução em relação ao backend selecionado. O plano registra ambos os hashes e gera cada função a partir de seu próprio executável; a instalação exige os mesmos hashes do owner e do backend selecionado, além do mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação nem de esquema de dados: qualifique esses aspectos separadamente, incluindo quaisquer limitações de monitoramento de código-fonte.

Após interromper a instância, repita `omnitron service install --prepare` para revisar um owner instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura, a instância, o diretório de execução, o escopo de serviço e as identidades nativas de função do plano salvo. Ela copia exatamente o ambiente privado salvo, incluindo seus segredos, mesmo quando o shell que executa a preparação não possui as variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando alterações nas seleções de owner ou backend até que uma preparação explícita tenha registrado essas vinculações.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as units do systemd estejam inativas e sem nenhum job na fila, e verifica novamente as evidências de processo antes de gravar os arquivos ativos. Resultados desconhecidos nas consultas ao sistema operacional recusam a instalação. Para uma janela planejada de owner, exija primeiro um certificado de recuperação pronto, um guardian pronto sem operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes que um handoff termine.

Para uma janela de manutenção do owner, revise e interrompa cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com seu digest de revisão. Isso preserva bancos de dados, caches, outros contêineres da stack, a titularidade e os releases selecionados, enquanto desabilita de forma durável a retomada da aplicação e impede inicializações pelo watcher e por recuperação. Confirme o encerramento dos processos e cada recibo por nó antes de desligar os serviços nativos do owner. Não substitua por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres preservados, por si só, não comprovam segurança na recuperação da aplicação ou do esquema de dados; qualifique separadamente os releases exatos e a recuperação de domínio. Depois que o novo owner for verificado, inicie explicitamente os releases revisados e verifique a integridade deles. Uma reinicialização do backend ou do owner não deve desfazer silenciosamente a parada de manutenção.

O owner é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço daemon existente executa um guardian, que detém todas as gerações do backend. Ele usa as mesmas funções de substituição e recuperação certificada que a CLI. Atualizações e recuperações pela CLI delegam por meio de seu socket Unix privado, de modo que um sucessor iniciado via shell não consiga escapar da supervisão do sistema operacional. A identidade de controle privada do backend selecionado determina o diretório base de sua instância antes da busca do supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do journal certificado e verifica seu diretório de execução. Um guardian recusa a atualização ou a recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de integridade do guardian não representa uma operação de operador. Um comando pode reservar a admissão enquanto essa inspeção somente leitura é concluída, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento são recusados. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado depois, e `operationPending` inclui o comando reservado. A correção reside no guardian: substituir apenas o backend não atualiza o comportamento de admissão de um guardian mais antigo.

Antes de aceitar o owner gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo-pai guardian e, no Linux, cgroups separados para owner e backend. Sinalizadores de configuração ou de ambiente, por si só, não conseguem estabelecer isolamento. Os pontos de entrada do serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardian; o owner e os processos da aplicação permanecem em seu serviço separado.

Se um backend morrer, o guardian o restaurará apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardian morrer, o sistema operacional o reiniciará e as mesmas verificações de titularidade serão aplicadas. As novas tentativas de recuperação usam backoff limitado e preservam o motivo quando o estado não puder ser comprovado. `omnitron service status` lê os diagnósticos do guardian mesmo enquanto o backend estiver indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço owner deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo owner não pode presumir que todos os processos de seu antecessor desapareceram. Um recibo durável distingue um desligamento limpo, uma nova inicialização do host e uma titularidade incerta. Reconcilie os processos sobreviventes antes da recuperação do owner; alterar apenas o recibo não constitui reconciliação. Um `omnitron down` normal interrompe ambos os serviços e as aplicações, e `omnitron up` os inicia novamente. Reinicializações apenas do backend pelo sistema operacional mantêm as aplicações quando há um checkpoint certificado disponível.

Para o escopo de sistema, faça a preparação como o proprietário da instância não root usando `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador que instale os arquivos de unit revisados nos caminhos informados. As units de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para as diretivas de ambiente da unit. O registro privado de supervisão preserva os valores de ambiente necessários ao runtime; as definições de unit carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém seus processos de aplicação. Sua primeira transição para serviços independentes do sistema exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** preservam o owner, os PIDs das aplicações e as vinculações de dependências do runtime. Substituir o próprio owner ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas daquele nó. Antes de interromper qualquer coisa, valide os leitores de bootstrap das aplicações, a integridade operacional, as permissões do socket privado, a identidade do supervisor nativo e o ambiente salvo. Salve a configuração antiga, as definições de unit, os registros de projeto e backups online do SQLite; prepare as novas units de owner e backend e um procedimento concreto de rollback em paralelo à instalação em execução.

Uma substituição do owner também exige verificações de recuperação a frio da aplicação em ambas as direções. Execute a admissão comum de releases considerando os registros reais de projeto, as entradas de configuração e os arquivos selecionados para o candidato e para o rollback. O handle de inicialização retido de uma aplicação em execução não comprova que um novo owner conseguirá carregar seu release após a alteração dessas entradas. Verificações bem-sucedidas de handoff do backend, por si só, não qualificam essa recuperação. Resolva divergências de declaração antes da janela; não ignore a verificação de digest durante a recuperação.

Processos-filhos de bootstrap e pools usam o `cwd` declarado da aplicação, recorrendo ao diretório do projeto quando omitido. Arquivos persistentes pertencem a esse local ou a um diretório de dados explicitamente configurado, nunca ao runtime selado do owner. Valide esse limite com processos-filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta da instância existente, o diretório home e as vinculações de dependências das aplicações. Alterar uma instalação legada pertencente ao root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por administrador de uma instância existente pertencente ao root deve preservar explicitamente essa identidade e os caminhos de controle privados; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite a observação de arquivos, interrompa as aplicações de forma graciosa, verifique se seus processos foram encerrados e, então, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o owner antes do backend. Confirme o inventário original de aplicações, a integridade operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de avançar para outro nó.

Planeje separadamente a inicialização do processo e a prontidão de domínio. Um processador de fluxos pode estar online enquanto reconstrói uma janela completa de observação; uma conexão saudável ou um PID em execução não é evidência de que suas saídas sejam utilizáveis. Defina o orçamento de aceitação com base nos requisitos reais de dados da carga de trabalho, na latência de inicialização e na cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto completo na fronteira. Um tempo limite genérico de integridade de quatro minutos forçaria um rollback desnecessário e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro obsoleto quando a integridade de domínio for o verdadeiro bloqueio. Preserve o resultado original de integridade e retenha as saídas dependentes até que ela seja aprovada. Nunca fabrique completude, não reproduza uma previsão perdida nem reinicie repetidamente um coletor saudável para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação do rollback. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão de dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

O rollback restaura a titularidade do serviço, a configuração e o runtime preservado. Ele deve primeiro comprovar que o novo owner e seus processos de aplicação foram interrompidos. Mantenha os logs recém-gravados, as confirmações de replicação e os dados das aplicações: não restaure um snapshot do SQLite anterior à transição sobre eles. Preserve o runtime e os journals de execução da transição que falhou para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio de seu runtime selecionado, de seu processo-pai guardian nativo e de cgroups separados para owner e backend. Uma seleção obsoleta ou um processo incompatível é recusado. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de interromper ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os pacotes de framework ainda referenciados pelas aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera sua operação de esquema. A verificação de compatibilidade compartilhada usada pela seleção a frio e pela substituição de backend aceita essa alteração apenas quando todos os arquivos e pastas de migração permanecem inalterados e a sintaxe executável do registro é idêntica após a remoção dessas propriedades literais de checksum. Nomes, ordem, vínculos importados de `up`/`down` e referências de migração SQL devem permanecer inalterados. Entradas dinâmicas, corpos modificados, hooks, instruções extras e a substituição de um checksum já declarado são recusados. A inspeção analisa os registros sem importá-los nem executar o código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A CLI candidata explica essa limitação antes de drenar qualquer coisa. Use a [transição existente do guardian](#updating-the-guardian) para instalar um guardian com `migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário de execução e os processos da aplicação. Em seguida, repita `backend upgrade --check` e a transição de backend revisada. Isso não exige a substituição do proprietário; outras alterações de capacidade do proprietário continuam sendo uma operação de manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa verificação de compatibilidade. Checksums históricos nulos permanecem desconhecidos, incluindo seus horários originais de execução. O rollback para um registro mais antigo pode remover declarações de checksum, mas nunca remove os checksums gravados no banco de dados. Esse runtime mais antigo pode não conseguir verificar essas declarações; ele não deve ser reportado como uma nova prova de integridade. Alterações em SQL/esquema ainda exigem o plano de esquema separado descrito abaixo.

## Expansão de esquema compatível {#compatible-schema-expansion}

Alterações de esquema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo (advisory lock) do Kysera usado pelas migrações normais do Omnitron.

Se o inicializador ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Apenas instalar um artefato não o seleciona nem atualiza o inicializador em execução. Após a ativação bem-sucedida do backend, o inicializador estável passa a usar o release selecionado.

Antes de preparar, ative uma ponte de compatibilidade que ofereça suporte ao protocolo de expansão de esquema 1, mantendo o registro de migração existente. Para serviços independentes, atualize o guardian para um release que compreenda planos de esquema. Ambas as etapas preservam o proprietário de execução e os processos da aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo nem executá-lo como backend. A partir do Omnitron 0.4.13, ela usa a mesma revisão recente de propriedade do handoff de backend: um backup conhecido e de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. A aplicação do esquema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do esquema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário mantido. Ele não contém nenhuma senha de banco de dados. Apenas migrações explicitamente declaradas como expansões retrocompatíveis na política revisada do candidato são qualificadas. Um novo nome de arquivo por si só é insuficiente. A política publicada da versão 0.4.13 abrange resultados de recibos de replicação, histórico de métricas, concessões (leases) de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração down destrutiva para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de rollback mantido em relação ao esquema expandido e à sua projeção de DTO pública.

A aplicação verifica novamente a instância ativa e a seleção. Ela publica de forma durável o recibo exato de compatibilidade **antes** de executar a DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueio no banco de dados é limitada a cinco segundos por bloqueio e as instruções individuais a sessenta segundos; um banco de dados bloqueado produz um erro, não uma espera ilimitada pelo esquema. Uma interrupção do coordenador pode deixar um plano aprovado: execute novamente o mesmo comando `apply`. As adições já confirmadas (committed) são reconhecidas por seus checksums gravados e não são reproduzidas novamente. Alterações de histórico não relacionadas, desvios (drift), definições ausentes ou um banco de dados diferente interrompem a operação.

O diário (journal) do daemon agora armazena novos checksums de conteúdo por meio da coluna anulável de checksum do Kysera. Nomes existentes, carimbos de data/hora e checksums legados desconhecidos permanecem inalterados; isso não atesta código-fonte antigo retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu bloqueio existente. A identidade do diário implantado e do bloqueio é mantida.

Um runtime de compatibilidade aceita o histórico futuro de migrações apenas quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos originais de migração, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio após a confirmação de uma migração caso o coordenador morra antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode fazer rollback de migrações das quais não é proprietário.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona a migração PostgreSQL `018_host_storage_alert` no master e a migração `002_host_storage_alert` nos nós SQLite. Antes da expansão, execute um backend compatível que consiga distinguir alertas gerados localmente de eventos recebidos de um nó autenticado. O Omnitron verifica o gravador mantido e o corpo exato da migração. Um evento anterior cuja origem não possa ser estabelecida permanece no histórico como não verificado. O master vincula o novo esquema a ambos os runtimes selados em seu recibo local. Um nó SQLite aplica sua migração na inicialização e pode retornar àquele backend compatível com seu histórico local intacto. [Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte mantida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O esquema permanece expandido. Tanto o upgrade quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambos os releases selados enquanto o rollback continuar sendo necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando a mesma evidência aplicada:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário original de rollback permanece fixado; um candidato corrigido deve manter a árvore completa de migrações de master e de nó do alvo. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicados. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir de forma independente um backend mais antigo, mesmo quando seu esquema SQL é compatível.

Após um rollback em nível de aplicação, o esquema aditivo pode já estar confirmado. Para um candidato corrigido com **definições de migração idênticas**, prepare um novo vínculo a partir do plano aplicado e mantido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados, a ordem do registro, os corpos de migração, os checksums e o histórico completo de execução. Ela mantém a linha de base original; checksums legados desconhecidos permanecem desconhecidos. A aplicação do novo vínculo obtém o mesmo bloqueio de migração e não executa nenhuma DDL quando a expansão revisada já está concluída. Um plano inacabado deve ser retomado primeiro; uma nova migração, um histórico alterado ou um runtime de rollback estranho são recusados. O plano original e o recibo permanecem disponíveis para auditoria e rollback.

Atualmente, esse fluxo de trabalho abrange expansões PostgreSQL do master. Transições SQLite de nós locais, alterações destrutivas de esquema, alterações de ordem e edições em corpos de migração implantados exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de esquema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

`omnitron backend guardian` gerencia o guardian de forma independente da seleção de backend e do owner de execução. Para serviços de usuário suportados e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, não o seu subdiretório
`packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o
instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime. O
rollback revisado usa o artefato registrado de cada papel quando essas versões diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e
verifica novamente o backend selecionado, o owner, o inventário, as operações pendentes, a unidade nativa
e o limite de parada no Linux sem iniciar a transição. Revise `phase: prepared`
e `checked: true` antes da aprovação. Um plano concluído retorna seu recibo anterior
com `checked: false`, o que não constitui uma nova verificação de prontidão. O comando apply realiza as
verificações novamente sob a concessão de instalação.

Depois de revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o launcher instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do owner e das aplicações, e salva um plano privado. Ela não interrompe serviços. O registro contém a configuração de supervisão e a unidade originais para recuperação; não publique seu conteúdo.

O backend em serviço fornece seu caminho de socket público por meio de seu serviço
de controle privado autenticado. A leitura dessa configuração não requer um certificado de
recuperação. Com `backupHandoffProtocol: 1`, o plano também registra as tentativas exatas
de backup de propriedade local que a transição pode cancelar. A preparação e
`--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos e operações
sem propriedade local confirmada continuam sendo bloqueios.

O comando apply passa as referências revisadas para o handoff comum do backend. Uma tentativa
que já foi concluída é observada sem repetição; uma tentativa ativa nova ou alterada
exige um novo plano. Após drenar os backups aprovados, o backend obtém seu
checkpoint estrito e registra uma intenção de ativação. Só então o Omnitron interrompe
o job nativo do guardian no sistema operacional, substitui sua unidade e configuração privada, e
inicia o novo guardian. A versão existente do backend é restaurada com uma nova
época de controlador. Os processos do owner e das aplicações permanecem em seu job
separado. As requisições da CLI e do Console ficam em pausa enquanto o controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanece como `preparing`. Continuar o
mesmo plano deve observar o ticket original do controlador; ele nunca repete uma
preparação não confirmada nem infere sucesso a partir de uma resposta ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação somente leitura
recusar um inventário alterado antes da desativação, prepare um novo plano e revise suas
novas evidências de PID e de inventário. Preserve o recibo antigo. Uma alteração após o
início da transição requer a inspeção de sua fase e checkpoint originais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para obter o estado atual. Para retornar a um guardian anterior, prepare um novo plano para o runtime selado retido correspondente. Nenhuma migração de banco de dados é realizada, e as verificações de compatibilidade do backend candidato permanecem em vigor.

A substituição do guardian suporta serviços de usuário do launchd/systemd e serviços de sistema Linux
pertencentes ao root com uma unidade carregada que possa ser interrompida de forma independente. Para o escopo de sistema,
a preparação verifica a unidade instalada, seu executável, a propagação de parada, os hooks
e os drop-ins. O apply verifica novamente essas propriedades e preserva a conta,
o ambiente e o diretório de trabalho da unidade. Prepare e revise um plano de guardian separado
para instalações anteriores ao handoff de frota cercado. Atualizar o runtime do owner de execução ainda requer uma janela de manutenção das aplicações.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend
registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo
e os PIDs esperados/observados separadamente de um estado de grupo congelado ou ambíguo.
Uma inspeção de integridade pode iniciar brevemente outro processo no grupo raiz.
Durante a preparação, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas
quando ambos os processos originais estão presentes. Ele verifica os mesmos tempos de vida dos processos
e aceita o plano somente depois que o processo extra sai. Se a recusa persistir,
inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um
estado de grupo ambíguo falha na inspeção. A revisão e o apply verificam o escopo atual
imediatamente, incluindo a verificação antes de interromper a unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode repetir um PID
durante uma leitura. O leitor normaliza a ordenação e as entradas repetidas, mantendo a
rejeição estrita de processos adicionais ou ausentes. Tempos de vida dos processos, identidades
dos executáveis e pertencimento ao cgroup são verificados duas vezes de forma independente; a normalização
não dispensa essas verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma vez após 250 ms. Isso
evita amostrar repetidamente uma drenagem curta de métricas na mesma fase de um período
compartilhado de cinco segundos. Um owner ocupado nunca é certificado: a geração do controlador,
as operações em andamento e a revisão de propriedade ainda precisam concordar. Um estado persistentemente ocupado
permanece como `pending`, e interromper o monitor cancela a nova tentativa agendada.

## Limites de desligamento do owner {#owner-shutdown-boundaries}

A atualização de um owner é uma operação de manutenção separada de um handoff de backend.
Drene as aplicações por meio do serviço privado de controle do owner, verifique se seus PIDs
foram encerrados, solicite o desligamento gracioso do owner e aguarde o recibo limpo
e durável antes de descarregar ou substituir o serviço nativo. Um timeout configura uma
transição falha; não inicie um segundo owner nem avance para o próximo host.

Novas unidades systemd de owner usam `SendSIGKILL=no`, mantendo seu cgroup e
`Restart=no`. Um timeout de parada deixa processos não resolvidos para recuperação explícita;
ele não autoriza um encerramento forçado. Unidades já instaladas mantêm suas configurações
antigas até uma atualização de unidade revisada. O launchd mantém seu timeout finito do sistema operacional:
conclua o desligamento gracioso privado antes de descarregar seu job, em vez de
definir um timeout infinito de desligamento do sistema.

O owner registra estágios de desligamento (`watchers`, `applications`, `processes`, `state`,
`logs`, `rpc`, `storage`, `complete`). Erros ao interromper aplicações não ignoram a tentativa
final de encerramento do gerenciador de processos. Qualquer falha em uma etapa de parada de aplicação, drenagem do gerenciador,
encerramento ou persistência impede um recibo limpo; chamadas repetidas de desligamento
mantêm esse resultado de falha. Os tempos de vida dos PIDs nativos e os grupos de processos vazios ainda precisam
ser verificados de forma independente. O método público `stopAll` da aplicação mantém o gerenciador utilizável;
apenas o ciclo de vida do owner executa seu desligamento terminal. Preserve um recibo não limpo e o journal nativo. A recuperação requer
comprovação sobre o tempo de vida registrado do owner, o inventário de aplicações interrompidas e os grupos
de processos vazios no sistema operacional; alterar apenas um recibo nunca é comprovação. Retenha essas evidências
e o recibo original ao registrar uma reconciliação explícita.

A reconciliação explícita de falhas oferece suporte ao launchd no macOS e a serviços de sistema systemd
no Linux. A CLI sela a observação nativa antes de uma drenagem aprovada
separadamente e, em seguida, a verifica novamente antes de emitir uma confirmação de uso único.
A preparação exige que todas as identidades registradas de owners anteriores tenham encerramento comprovado
e que não haja socket de owner ativo. Um backend/guardian sobrevivente e seu socket permanecem no
inventário selado; eles não impedem a preparação de um plano revisável. Eles precisam
ser interrompidos, juntamente com todos os processos e sockets de aplicações registrados, antes da
confirmação. A preparação nunca autoriza uma drenagem nem inicia um novo owner.
O owner substituto verifica as mesmas evidências sob um bloqueio de kernel com descritor
herdado (`lockf` no macOS, `flock` no Linux). A saída do processo auxiliar mantém o bloqueio retido
pelo Node; a morte do processo o libera sem exclusão de arquivos de bloqueio obsoletos. O recibo
não limpo original permanece intacto, e um registro de consumo durável impede a repetição
em caso de publicação interrompida da confirmação.

As evidências no macOS vinculam o domínio do launchd e o UUID da sessão de boot, identidades de criação de PID,
descendentes observados, grupos de processos retidos e sockets Unix do diretório de execução.
Isso inclui workers que não são Node. As cercas de host e de tempo de vida de processo compartilham o estável
`kern.bootsessionuuid`; a alteração do texto legado de `kern.boottime` nunca é evidência de uma
reinicialização. Um recibo legado sujo é preservado e pode ser vinculado ao UUID atual
apenas por reconciliação selada explícita. Recibos legados de desligamento limpo permanecem
válidos para inicialização comum; a montagem de logs mantém escritores legados ativos incomparáveis.
Os nascimentos de processos são coletados em UTC por meio de um contrato de identidade compartilhado para recuperação de logs,
evidências nativas do owner e coordenação de rollout. Uma identidade legada em horário local
permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário do observador
não pode comprovar a morte do processo nem liberar uma cerca de atualização. Novos planos de recuperação do macOS
usam o protocolo 2, portanto ferramentas de recuperação anteriores os recusam em vez de interpretar incorretamente
a identidade em UTC. Use a ferramenta de recuperação e o owner atuais para esse plano; um
owner legado exige um procedimento de recuperação compatível revisado separadamente.
Os journals de rollout mantêm um campo legado de nascimento nulo ao lado do tempo de vida canônico
para que backends mais antigos mantenham conservadoramente um escritor ativo durante o rollback.
Ao contrário dos cgroups do Linux, os grupos de processos não podem revelar
um processo não registrado que se desvinculou e mudou de processo pai antes da observação. Forneça o
conjunto completo registrado e audite a drenagem de forma independente; observações nativas incompletas
recusam a recuperação. A recuperação nunca envia sinais a processos nem adota seus
handles. Consulte o [procedimento de recuperação via CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unidade launchd gerada pelo Omnitron atual mantém o stdout estruturado junto
com o stderr; o systemd usa o journal nativo. Consulte
[journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals)
para caminhos e limites de retenção. Unidades launchd geradas anteriormente ainda podem
conter `StandardOutPath=/dev/null`.

Para uma correção apenas de logging, mantenha exatamente o mesmo runtime do owner, executável Node,
argumentos, ambiente e política de reinicialização. Faça backup da unidade instalada e altere
apenas o destino de stdout. Prepare o rollback antes de descarregar o job:
alterar um plist em disco por si só não corrige o stdout do owner em execução.
Interrompa o backend e o owner de forma graciosa, verifique o recibo de desligamento limpo do owner,
recarregue o job corrigido e, em seguida, restaure o backend e o inventário exato de
aplicações. Confirme que novos registros JSON e o stderr chegam ao destino. Se a inicialização
ou a integridade das aplicações falhar, interrompa os jobs candidatos de forma graciosa e recarregue a
unidade salva com o mesmo runtime fixado. Preserve bancos de dados e dados de experimentos;
não restaure um snapshot antigo de banco de dados sobre novas gravações. Um desligamento incerto do
owner requer reconciliação, não um segundo owner automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após a quebra de um socket privado. Toda conexão verifica novamente a propriedade e as permissões do socket e, em seguida, confirma a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com um prazo de requisição de quatro segundos; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambas são resolvidas após o sucesso da operação correspondente.

Requisições de observação concorrentes compartilham a mesma operação pendente. A ativação do replay aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente só porque uma sondagem periódica já está em andamento. Uma falha de gravação ou confirmação ainda deixa registros no journal do proprietário e gera o diagnóstico de entrega; a conclusão isolada de uma observação não é prova de entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP da frota se reconectam na próxima chamada após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` continuam utilizáveis: cada chamada resolve o serviço na conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes de `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Principais separados ou conexões de propriedade independente exigem instâncias separadas do Netron com IDs únicos.

Handshakes de transporte binário têm um tempo de vida limitado. A desconexão rejeita imediatamente uma conexão inacabada; parar o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia proveniente de uma conexão prévia não exclui um peer de reposição com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Trata-se de um resultado desconhecido, não de um timeout de requisição. **Ela nunca é reproduzida novamente de forma automática:** a ausência de resposta não prova que uma mutação não tenha sido efetivada. Inspecione o ID da operação ou o estado atual antes de decidir se deve reenviar. Streams ao vivo e referências pertencentes à conexão antiga precisam ser reabertos pelo respectivo consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho já admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals/outboxes retêm os IDs originais até que um commit no banco de dados seja confirmado, de modo que confirmações perdidas possam ser reenviadas com segurança. Consulte [captura, persistência e replay](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ao vivo e manipuladores de eventos arbitrários não adquirem entrega durável por meio de uma reconexão de transporte.

Atualize os consumidores de longa duração para este cliente antes de depender da substituição do backend. Atualizar o backend não substitui código de cliente já carregado em outro processo; consumidores mais antigos que retêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência de forma independente do backend, especialmente para aplicações com verificações de integridade de runtime registradas.

## Sondagens de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos de socket Unix antigos antes de considerar a remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita o fechamento imediato antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da gravação. Um fechamento esperado antes do handshake é um evento de depuração; uma falha de gravação em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de gravação de transporte: uma RPC de aplicação com falha exige sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem a configuração resolvida e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Necessidade de status somente leitura enquanto o RPC público está fora do ar | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não se retirou | `omnitron backend abort /absolute/private/handoff-ID.json` o retoma |
| O backend se retirou ou o candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| O sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, confirma esse processo existente |
| Retenção `prepared` de usuário macOS gerenciado após a origem restaurada publicar `ready` e encerrar | `omnitron --json backend recover --certified-source --check`, e depois `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação na mesma versão |
| O marcador do backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não se retirou |
| O proprietário morreu, o inventário mudou ou o checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| O commit do journal é incerto | A recuperação lê a concessão durável antes de preparar outra época |

Checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reproduzidos novamente após alterações não relacionadas de configuração ou de aplicação.

Para instalações gerenciadas de usuário no macOS em que o backend anterior foi encerrado enquanto o proprietário permaneceu em `prepared`, a recuperação de origem preparada exige um guardian substituto que anuncie `preparedSourceRecoveryProtocol: 1`. A substituição do guardian verifica tanto o PID encerrado quanto a supervisão do launchd descarregada entre `bootout` e `bootstrap`, e registra `started` antes de `bootstrap` para que a retomada de uma etapa interrompida nunca emita chamadas duplicadas de `bootout` ou `bootstrap`. Sob uma retenção durável, o guardian cancela apenas o tíquete original exato não confirmado e solicita um único tíquete de substituição com seu `controllerId` persistido, em vez de tentar reenviar uma confirmação perdida.

Ao verificar a infraestrutura recuperada em uma transferência `preparedSource`, uma sondagem de integridade do Docker travada por timeout (`exitCode: -1`) só pode ser substituída por uma sondagem posterior bem-sucedida (`exitCode: 0`) para o mesmo ID de contêiner, `startedAt`, estado em execução/saudável e timestamps estritamente crescentes. `omnitron backend installation --recovery` separa as verificações de ambiente das verificações de gravador e informa categorias exatas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Durante a continuação com `--certified-source`, a rotação do pool de workers só é permitida quando a composição das aplicações, as gerações, os watches e as contagens de workers correspondem e a adoção da infraestrutura nativa é verificada novamente.

## Diagnóstico e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` informa o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueios. A ausência de conexão com o proprietário torna desconhecido o estado das aplicações. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` informa `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos fica indisponível mesmo antes que uma requisição com falha retorne. `omnitron backend status` usa o endpoint independente de status de controle caso o inventário de aplicações não possa ser lido. Configurações do Console → Geral exibe as mesmas informações de conexão e o PID do guardian de supervisão independente; sua barra de status rotula as contagens de aplicações retidas como obsoletas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, sondagens de rotina de status e verificações de transferência trocam identidades de processo, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê o final do registro sob demanda. Durante uma atualização contínua, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` continua lendo os registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário/backend capturam registros completos de aplicações em um journal SQLite privado e, em seguida, confirmam IDs e conteúdos exatos apenas após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não consegue corrigir isso. Observações ao vivo não confirmadas podem ser reproduzidas novamente após a substituição, e o transbordamento do buffer continua sendo um diagnóstico visível. Use [status de ingestão](./observability.md#interpreting-diagnostics) e recibos de replicação para avaliar a entrega durável de forma independente do buffer ao vivo.

Papéis humanos de visualizador, operador e administrador, além da identidade explícita de observador da malha, podem ler o status do backend. A ativação de artefato exige o socket Unix de administrador local. Administradores HTTP não conseguem obter esse endereço de controle privado. O Netron aplica a política de método para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta autenticada via HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local das aplicações permanece no proprietário. Os transportes públicos do backend se reconectam durante uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório de estado do daemon isolado para testes ou para uma instância configurada separadamente. Contêineres do Console têm um nome específico da instância e um rótulo de propriedade; a instância padrão mantém `omnitron-nginx`. Um contêiner legado deve comprovar a propriedade por meio da sua montagem de configuração antes de poder ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Caminhos de aplicação e infraestrutura da stack não são remapeados; ainda são necessários listeners distintos e configuração de infraestrutura separada. Não altere a variável `HOME` do shell para isolar um daemon.

## Atualizar uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador autônomo pode distribuir e ativar um backend do Omnitron em até
128 servidores Linux remotos registrados com supervisão independente via systemd. Todos
os alvos devem ter uma chave de host SSH fixada, um execution owner íntegro e um guardian
que anuncie `kernelHandoff@1`. O controlador atualiza os servidores na ordem
solicitada e verifica cada transferência antes de contatar o próximo servidor para ativação.
Os processos de aplicação permanecem com seu owner existente.

O planejamento da frota executa o comando comum `backend upgrade --check` do candidato em cada
nó. Portanto, a CLI, o Console e uma atualização local usam os mesmos contratos de owner,
escopo atestado de banco de dados e regras de compatibilidade de migração. Um worker autônomo
verifica seu registro SQLite; um controlador ou um worker inscrito também verifica o
registro PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de
verificá-los. Alterações reais de esquema ainda exigem a transição separada do banco de dados;
a frota não aplica migrações nem contorna uma recusa do guardian. O supervisor
revalida as identidades do candidato e das instâncias ativas ao aplicar o plano revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da janela
de manutenção. Execute o fixture do repositório em um host nativo isolado ou use o
fluxo de trabalho **Qualify a managed backend handoff** com os commits completos em serviço e candidato
e a versão exata de Node de destino. A publicação no GitHub e no npm não é obrigatória
para qualificação a partir de fontes locais verificadas. O resultado deve identificar os
artefatos exatos e os papéis de runtime testados; um teste apenas em contêiner não qualifica
a supervisão nativa de serviços. O teste inicia uma aplicação, substitui o guardian,
verifica a identidade do owner e exercita uma atualização e reversão de backend enquanto verifica
requisições e logs da aplicação.
O cenário nativo completo atualiza o guardian primeiro e, em seguida, verifica a substituição e a reversão do backend sob esse guardian, a recuperação de falhas e a reversão do guardian com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardian original e qualifica apenas essa operação mais restrita.

O mesmo fixture nativo também qualifica uma substituição de execution owner com
`--owner-roundtrip`. Ele verifica se o escopo revisado contém exatamente sua
aplicação contadora privada e nenhum contêiner próprio, e então usa a
parada comum da stack vinculada ao digest. A mesma operação funciona com o backend antigo retido
e com o candidato; esse fixture não qualifica a extensão separada de retenção de
infraestrutura. Ele confirma o encerramento limpo do owner antigo, seleciona o candidato
por meio da CLI pública e reinicia os serviços de teste exclusivos do sistema operacional. A stack deve permanecer
parada até uma inicialização explícita. O fixture repete a sequência para a reversão,
compara exatamente o diário de migrações existente e verifica se cada
processo de teste registrado foi encerrado. O diário do produtor é comparado com as linhas de log
duráveis no SQLite ao longo de ambas as trocas de owner: timestamps e texto multilinhas devem corresponder,
sem perdas nem duplicatas. Cada serviço privado de owner/guardian no Linux é limitado
a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Esse cenário exige uma pausa da aplicação em uma instalação
real; uma transferência de backend bem-sucedida não qualifica a substituição de owner.

O execution owner, o guardian e o backend em serviço podem usar três runtimes
diferentes. Observe cada papel de forma independente e qualifique a combinação exata com
`--initial-guardian` e `--initial-backend`; ambos assumem por padrão o artefato do owner
quando omitidos. A reversão restaura cada papel original. Por exemplo, a partir da
raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma stack de desenvolvimento e um release de aplicação fixado na
mesma substituição de owner, adicione `--application-sdk <installed-package>` e
`--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA a partir do
release revisado da aplicação. Antes de criar os serviços, o fixture verifica o
nome do pacote instalado, o selo de build limpo e o commit. O resultado registra o
commit do framework da aplicação junto ao commit e ao hash do artefato do execution owner.
Isso dá suporte a um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata do Node.
O fixture usa dados privados de aplicação e jobs exclusivos do launchd/systemd. O Linux
exige permissão para criar seus serviços de sistema isolados. A qualificação nativa no GitHub
inclui substituição e reversão de owner com as versões anterior
e candidata selecionadas; um owner em serviço versionado separadamente ainda precisa ter sua
combinação exata de papéis verificada antes da ativação.

Para um projeto que precisa de um controlador MASTER, use o mesmo fixture com
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Esse é um modo separado de
`--owner-roundtrip` e `--backend-only`. O arquivo JSON deve pertencer ao usuário, ser um arquivo regular,
ter permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um
banco de dados PostgreSQL de loopback separado e passe sua URL como `OMNITRON_DATABASE_URL`.
O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()`
para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna
`{ success: true }` somente após a aprovação de suas asserções. O fixture comum controla o
ciclo de vida nativo do owner/guardian e a limpeza; o cenário não deve iniciar outro
daemon anônimo nem duplicar migrações. Fixtures externos de banco de dados/armazenamento continuam sendo
responsabilidade de quem chama. Um `DOCKER_HOST` Unix explícito é encaminhado ao
runtime nativo com os seletores conflitantes de contexto/TLS do Docker limpos.

Os arquivos de unidade do sistema operacional do fixture são criados de forma exclusiva e rastreados por identidade, conteúdo
e permissões. Um plano de guardian verificado autoriza apenas sua substituição exata;
a limpeza recusa um arquivo substituído. Isso protege serviços não relacionados mesmo quando a
configuração ou a transição é interrompida. Essas são ferramentas isoladas de qualificação,
não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade com falha registra sua fase de transição, resultados e durações separados de HTTP e owner-RPC, identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido do fixture. A aplicação também relata gravações lentas da evidência de log esperada pelo fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sondas mesmo quando uma fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa de artefatos. Uma falha de processo filho é relatada imediatamente em vez de ser repetida como prontidão. Os prazos limite das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida são bem-sucedidas; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a
instalação única. A transferência da frota só começa depois que o guardian oferece suporte ao
protocolo. O primeiro runtime de gerenciamento deve ser instalado por meio de um caminho
nativo qualificado separadamente, em vez de pedir a um guardian mais antigo que execute uma
transferência de frota sem suporte.

### Publicar o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux distinta
e versão exata do Node na frota. Importe os diretórios selados na
conta de daemon do controlador. Um pipeline de release pode executar essa etapa uma vez por
variante. Vários servidores podem reutilizar uma única compilação.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a versão do Node,
o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem de bytes. Uma importação repetida
da mesma compilação é segura. Um runtime diferente para o mesmo commit e destino
exige a resolução da discrepância de compilação. O publicador pode admitir arquiteturas
estrangeiras sem executar o binário Node contido. Apenas o publicador local
pode fornecer caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo antes da extração e restaura as permissões de cada arquivo regular validado antes de verificar o hash do runtime selado. Os bits de execução permanecem idênticos mesmo quando o serviço usa `umask 077`; o receptor não altera a máscara global do processo. Bits de modo especiais, entradas graváveis por grupo/outros, links fora da estrutura validada do arquivo e alterações de propriedade são recusados. A distribuição não altera o runtime selecionado nem inicia um backend.

### Distribuir, revisar e ativar {#distribute-review-and-activate}

Para um canário seguido de produção, substitua pelo commit real de 40 caracteres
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

Com `--stage`, o controlador corresponde cada runtime em serviço a uma variante exata
do catálogo, transfere-o pela conexão SSH inscrita e solicita à instalação receptora
que o verifique e armazene. O staging preserva a seleção ativa.
Omita `--stage` para inspecionar compilações já instaladas por meio de
`omnitron backend install <runtime>`. Um único alvo bloqueado impede a ativação
de todo o plano. Um plano bem-sucedido registra o artefato exato de reversão,
o candidato, a revisão da seleção atual, o PID do backend, o owner e o inventário de aplicações.
Ele também vincula o digest da configuração efetiva e os IDs e revisões exatos das operações
de backup. A CLI e o Console mostram essas permissões de cancelamento antes da aplicação;
arquivos de backup concluídos são retidos.

No Console, abra **Nodes → Managed backend updates → Plan update**. Escolha um commit do
catálogo e selecione os servidores na ordem de canário, ou escolha explicitamente **All
registered remote nodes**. Uma seleção vazia não autoriza toda a frota.
Habilite **Stage from controller catalog** se a distribuição for necessária. Revise os
resultados por servidor e escolha **Apply reviewed plan**. O parâmetro `?rollout=<plan-id>` na URL de Nodes e `fleet rollout status
<plan-id>` referem-se à mesma operação persistida. A CLI e o Console mostram o estado geral
do lote e o resultado de cada alvo. Se a preparação estiver bloqueada, inspecione o alvo afetado no Console ou seu `data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O motivo descreve a verificação que falhou. Por exemplo, se o guardian relatar uma operação em andamento, inspecione essa operação antes de preparar um novo plano. O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace
relata uma operação legada separada.
Após cada transferência bem-sucedida, o controlador verifica a prontidão da aplicação e a
identidade do owner e prossegue para o próximo servidor. Se o seu procedimento de aceitação
também exigir que uma marca d'água de replicação avance, que uma transação pública
seja bem-sucedida ou que um operador inspecione o resultado, use um plano para o canário.
Conclua essa verificação antes de enviar um segundo plano para os servidores restantes.
Sessões administrativas podem preparar, iniciar e reconciliar um rollout. O acesso de leitura
permite que operadores e visualizadores acompanhem o progresso. Cada operação no servidor verifica novamente a
autoridade do administrador iniciador.

Uma rotação saudável do pool pode alterar um PID ou um digest de inventário após a qualificação.
Se o despacho ainda não tiver começado, crie um novo plano e revise suas identidades atualizadas.
Guarde o recibo original para auditoria. Uma recusa por estado obsoleto não é evidência de que uma
ativação ocorreu ou de que uma reversão foi executada. Após o despacho, inspecione o ID
original. Acompanhe uma operação que ainda esteja em execução e reconcilie um resultado incerto
antes de criar outro plano.

A recuperação automática segue a concessão de controlador comprovada do sucessor e preserva
a configuração revisada. Sua lista de cancelamento fica vazia: a reversão não pode cancelar
backups iniciados após a revisão original. Uma nova tentativa ativa deve terminar antes que a
reversão possa drenar. Planos históricos sem admissão de backup revisada permanecem
legíveis, mas não podem ser ativados; prepare um novo plano para o protocolo atual.

### Reverta um nó aceito {#reverse-an-accepted-node}

Reverta um destino íntegro e aceito com sucesso usando um novo ID de plano. Especifique exatamente um nó e utilize o commit de origem completo anterior dele. O runtime retido já está instalado; portanto, omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme que há exatamente um destino pronto e que a identidade e o PID do proprietário estão inalterados. O campo `previous` deve corresponder ao runtime aceito. O campo `candidate` deve corresponder ao SHA-256 completo salvo para aquele nó no recibo de avanço. O JSON expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver degradado, interrompa novas atualizações e inspecione a seleção, o proprietário e o inventário. Reconcilie primeiro um recibo incerto. A reconciliação observa o resultado sem revertê-lo. Um plano de reversão recusado exige um procedimento de recuperação com fencing revisado separadamente.

### Acompanhe um lote ou recupere uma transferência interrompida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a CLI aguarda a qualificação antes de enviar a identidade revisada. Use `--json` para automação e `--request-id <uuid>` quando um chamador precisar de planejamento idempotente. O mesmo ID vincula o commit solicitado, a seleção de nós e a escolha de staging. Fechar um cliente após o envio mantém o trabalho aceito no controlador.

Em caso de falha de ativação, o controlador interrompe o despacho para os nós seguintes e registra o resultado observado. Antes do despacho, uma recusa mantém a instância em exercício no lugar. Um destino com status `failed` pode indicar que o runtime inicial, o PID e a revisão de seleção permaneceram inalterados. Um destino `rolled-back` exige evidência de ativação seguida pelo retorno ao runtime anterior fixado. Apenas observar o artefato anterior não comprova uma reversão.

Um candidato confirmado com falha de prontidão pode ser devolvido quando o guardian ainda verifica a propriedade. Os nós que obtiveram êxito anteriormente mantêm suas versões aceitas. Portanto, um lote pode ficar com status `failed` enquanto um destino anterior está `succeeded` e os destinos posteriores nunca chegaram a ser despachados. A CLI e o Console preservam esses resultados por destino, incluindo o resultado autoritativo da reconciliação enquanto uma leitura de acompanhamento estiver indisponível.

Um recibo `uncertain` pós-despacho bloqueia uma nova implantação até que a reconciliação verifique evidências em tempo real. A reconciliação observa o nó sem repetir a transferência nem reparar uma aplicação não íntegra. Se a identidade não puder ser comprovada, a operação permanece incerta. Após revisar um resultado terminal, crie um novo plano para os nós restantes.

Clusters multicontrolador eleitos exigem fencing no lado do destinatário entre líderes; esse fluxo de trabalho recusa o despacho nessa configuração. Atualizar o proprietário da execução, alterar versões do Node ou aplicar alterações de esquema exige, cada qual, uma transição qualificada separadamente. O contêiner local do Console segue o procedimento de publicação do seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do arquivo de serviço revisado, inclusive sob uma umask de processo restritiva. Ela grava um arquivo regular temporário exclusivo, faz o flush dele, verifica novamente a identidade e o conteúdo originais e, em seguida, substitui o arquivo atomicamente e faz o flush do seu diretório. Um link simbólico em qualquer um dos caminhos ou uma alteração concorrente recusa a substituição em vez de seguir o link.
