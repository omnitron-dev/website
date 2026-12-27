---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um owner residente mantém os processos das aplicações."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo que detém as aplicações. `omnitron backend upgrade` substitui o backend enquanto o owner residente mantém os PIDs das aplicações, pools, rotas de topologia local, watchers e captura de logs em disco. As requisições da CLI e do Console pausam durante a substituição e se reconectam depois; não se trata de disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços de sistema operacional separados para o owner de execução e o guardian do backend. Um layout legado de serviço único é recusado: desvincular um processo filho não estabelece posse independente do serviço. Substituir o owner ou seu runtime Node ainda exige uma janela de manutenção das aplicações.

Para uma introdução visual sobre a terminologia de owner, guardian, topologia de nós e
Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar a supervisão local, o Console e as stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas nele; consulte [atualizações locais de runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio do seu supervisor local | Mantém o owner e os processos das aplicações. O fleet não consegue atualizar seu controlador iniciador. |
| Substituir backends gerenciados remotos | `fleet rollout` ou no Console **Nodes → Managed backend updates** | Usa builds selados e um único recibo compartilhado e durável entre a CLI e o Console. |
| Inicializar um guardian independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o owner selecionados. |
| Substituir o pacote de workspace de um host acoplado | `fleet upgrade` ou no Console **Advanced · workspace source bundle upgrades** | Usa o contrato legado de host/app e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o fluxo de backend gerenciado. |

A primeira transição de um daemon acoplado para um owner independente ainda exige
uma janela de manutenção das aplicações. Nem um plano de fleet nem uma atualização de guardian
transferem a posse das aplicações para um novo processo owner.

Para uma atualização local de runtime, a integridade de cada aplicação registrada por `prepare` permanece
como o piso de aceitação durante `apply` e na aceitação final. Se uma nova verificação detectar
integridade inferior, a atualização é recusada antes da admissão ou de alterações em processos e mantém o plano
revisado intacto. Uma integridade melhor, por si só, não altera o digest da revisão. As verificações de geração,
configuração, papel de runtime e infraestrutura continuam valendo; uma rotação de
worker ainda pode invalidar a geração ou o inventário revisados.

A aceitação final abrange todos os papéis, a prontidão das aplicações, os watches de origem, as inicializações
retidas, o Console e a infraestrutura nativa sob um único prazo de observação.
A prontidão transitória de inicialização difere de posse conflitante e de um resultado
desconhecido. Uma observação que expirou ou foi perdida preserva o recibo não confirmado; use
`runtime update reconcile <digest>` para aceitar um candidato em operação totalmente observado
sem outro reinício. Consulte [atualizações locais de runtime](./cli.md#local-runtime-updates)
para ver a decisão e os comandos de recuperação.

A instalação nativa do serviço retorna antes que o RPC do backend esteja pronto. Durante a
observação revisada de inicialização, o `status` em JSON informa `DAEMON_UNAVAILABLE` e uma
ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros
permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e
identidades conflitantes interrompem a aceitação. A ausência de RPC nunca é tratada como sucesso
nem como permissão para iniciar outro owner.

Na branch `main` atual, a inicialização a frio assume a criação do Console por meio do mesmo serviço de ciclo de vida
usado pelos comandos explícitos da CLI. O plano revisado seleciona o Console de destino
para uma atualização e exatamente o Console anterior para restauração, inclusive quando o
backend temporário de recuperação tem outra versão. Um Console anteriormente desabilitado
permanece desabilitado. A atualização de runtime observa esse resultado em vez de iniciar um
`webapp start` concorrente. As transferências a quente do backend mantêm o Console em execução.
Quando a recuperação precisa de ativos do Console de uma versão diferente, o inicializador a frio
deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o
artefato retido do Console antes de parar o candidato; um inicializador mais antigo sem suporte
deixa o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage`
compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em
operação. Essa CLI consegue recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No
macOS, um caminho estrito de recuperação verifica de forma independente um owner candidato vazio, ocioso e não reivindicado,
seu guardian, o artefato selecionado e as evidências nativas de processo.
Ele registra esse owner em retirada antes de parar seus serviços e, em seguida, utiliza a
restauração do plano original. Um backend ativo, aplicação, worker, operação pendente
ou identidade de processo desconhecida recusa esse caminho. O recibo nunca é
editado manualmente, e as verificações normais de recuperação com backend em operação continuam válidas.

A admissão de backup da atualização local segue o recibo nativo durável durante a
substituição e a restauração do backend. Os agendamentos são retomados depois que um recibo terminal é
persistido, sem uma notificação de liberação separada. Operações de backup desconhecidas
mantêm suas reivindicações de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione os
papéis de runtime observados de forma independente;
apenas preparar ou instalar um artefato não o ativa.

## Compatibilidade do owner {#owner-compatibility}

Um envelope RPC compatível não implica um comportamento de ciclo de vida compatível. Um backend
selado declara os contratos de owner de que precisa; o owner anuncia os
contratos que implementa. O contrato `stackControl@1` atual inclui intenção
durável de stack, barreiras de admissão e encerramento confirmado de processos.
A parada da stack e a admissão de inicialização cobrem o mesmo prefixo completo da stack, incluindo
aplicações retidas com nomes aninhados legados. O watch e a recuperação não podem reiniciar
uma aplicação desse tipo enquanto sua stack pai estiver bloqueada pela barreira.

O contrato opcional de owner `executionScopes@1` reutiliza esse mecanismo durável para
`{ project, stack, application? }`. As operações privadas do Netron
`inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação
à sua geração de inicialização e à revisão da stack pai. Uma barreira filha sobrevive a um
reinício do owner; habilitar o pai não a limpa. Retomar a filha exige
sua revisão de intenção observada. A recuperação de stacks instaladas recusa uma filha
bloqueada separadamente antes de iniciar qualquer processo. Owners mais antigos são recusados antes de alterações de RPC
ou de estado de recuperação.

Esse contrato é uma primitiva do owner. A operação pública nomeada `stop` ainda
controla a execução atual sem confirmar essa barreira filha durável; ela não deve
ser usada para prometer exclusão após a recuperação na inicialização. Também não há seletor no Console ou na
CLI para alternar uma única aplicação entre sua árvore de trabalho e uma release.
Ativá-lo exige uma transição de owner, independentemente de uma atualização de backend.
Antes de fazer downgrade do owner, reconcilie explicitamente as barreiras filhas: um owner legado
não as compreende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização explícita de
stack local reconcilie o grafo completo de aplicações de uma stack parada, seja
sua origem uma release selecionada ou a configuração de desenvolvimento registrada. O
owner valida a revisão pai atual, cada geração retida e a
ausência de handles de processos ativos. Ele revoga watches de origem obsoletos e retira
apenas registros ausentes do grafo selecionado. Logs, arquivos de release,
infraestrutura e outras stacks permanecem intactos. A parada e a reconciliação compartilham
um único limite de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de release SQLite existente por trás da barreira durável
de parada. Uma falha de escrita, resposta perdida ou falha no watcher deixa a stack bloqueada
para inspeção e nova tentativa ou reversão explícita. A inicialização ou retomada automática nunca
retira registros retidos. Esse contrato é opcional para a transferência do backend;
owners mais antigos continuam suportando a composição inalterada da stack e recusam uma mudança de
grafo antes que o controlador altere a seleção. Atualizar o próprio owner
ainda exige uma janela de manutenção das aplicações. Consulte
[alteração das aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de
planejar a ativação. Ela valida a identidade e os contratos do owner da instância selecionada
antes de delegar para um guardian ou drenar o backend. A verificação é executada
novamente antes de preparar uma transferência, e o candidato verifica seu
owner de forma independente antes de assumir o controle. Um owner mais antigo sem declaração de capacidades
não pode atender a um novo requisito. Uma incompatibilidade de versão também é recusada; um número
de versão maior não é presumido como retrocompatível.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente
significa que o backend não relata esses contratos; um objeto vazio significa que seu
owner não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência,
não a compatibilidade com todos os backends futuros. Se um contrato obrigatório estiver ausente,
mantenha o backend atual em execução e prepare uma transição controlada do owner com
inventário de aplicações, orçamentos de prontidão e reversão. Nunca contorne a recusa
substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A verificação prévia (preflight) do candidato tem um prazo de 30 segundos. As falhas preservam um código estruturado
`BACKEND_PREFLIGHT_*` com o hash do runtime, PID filho, tempo decorrido, última
fase de carregamento informada, status de saída e stderr limitado. O JSON da CLI retém os mesmos
detalhes de erro transportados pelo Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica:
a admissão ainda exige uma resposta bem-sucedida do protocolo. Um tempo limite atingido com fase
`not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma
causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em operação
e em seu guardian. `--check --json` retorna uma admissão somente leitura contendo a
identidade do controlador, o digest da configuração efetiva e as tentativas exatas de backup.
Ele pode inspecionar um backup próprio conhecido enquanto a recuperação está em `pending`; ele não
publica um certificado de prontidão, não cancela trabalho nem autoriza a desativação do processo antigo. Resultados
desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Um `backend upgrade` autônomo é uma operação imediata: ele obtém uma nova
admissão nessa invocação. Um `--check` separado é uma inspeção, não uma aprovação
salva. Planos de fleet e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão compare-and-set do diário de operações de backup.
Uma tentativa revisada já concluída é observada sem repetição. Uma nova
tentativa ou uma revisão ativa alterada exige um novo plano. Após a drenagem, o
controlador congela seu checkpoint e compara o registro, as definições efetivas,
as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão
do owner e o inventário de aplicações com a revisão.
O candidato verifica a infraestrutura nativa em relação a esse checkpoint exato congelado
antes da desativação do antecessor. Uma confirmação de preparação perdida não é tentada novamente: inspecione o
ticket e o checkpoint originais antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente a posse dos seus workers. Esses forks e threads ativos não podem ser transferidos para outro processo pai sem alterar o ciclo de vida deles. **A primeira transição exige uma reinicialização controlada das aplicações.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer coisa.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projetos, o inventário em execução e o build anterior. Mescle o seguinte trecho à configuração existente do daemon; não substitua as configurações de autenticação ou de acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o maior socket gerado precisa caber em até 100 bytes). Checkpoints e sockets usam permissão `0600`. A configuração deve ser serializável; hooks executáveis pertencem aos módulos de bootstrap das aplicações.

Parta de um artefato de backend selado e verifique a saúde das aplicações, a prontidão, os PIDs filhos, a participação nos pools e a integridade do runtime registrado. Os workers de bootstrap da aplicação usam o adaptador Omnitron e a instância Titan instalados na própria aplicação, preservando a identidade de DI de forma independente da árvore de dependências do backend. Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Build e selagem {#build-and-seal}

Compile e teste em um checkout separado ou em um diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento de dependências de runtime instalado e o executável atual do Node para uma nova árvore pertencente à conta da instância, reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam pacotes do workspace compilados explicitamente; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes da selagem em vez de modificar um artefato já instalado.

Use o executável do Node e a CLI do próprio artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto o candidato quanto o rollback no armazenamento permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável do Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado de forma transacional em `runtime/state.db`, usando o armazenamento de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release do launcher fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores simultâneos; o lease de um instalador morto pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon tenha sido inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher fica no diretório `runtime/bin` dessa instância e preserva o caminho da instância. Ele segue a release selecionada e usa o próprio Node dessa release. Os caminhos normais de inicialização em segundo plano (detached) e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível resulta em erro, nunca em fallback implícito para um checkout de código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização, mantendo o processo do daemon em execução. Um launcher que encaminha para o runtime selecionado aguarda esse processo e preserva seu código de saída. A qualificação nativa da CLI cobre inicialização em segundo plano, inicialização instalada em primeiro plano e encaminhamento a partir de outro runtime, incluindo desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o execution owner estiverem parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou owner em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um owner ativo com aplicações existentes ainda exige recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida de forma durável antes do encerramento do antecessor; o seletor só é confirmado após as verificações de prontidão pública e de identidade das aplicações. Se o coordenador morrer ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e confirmar um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do owner permanece inalterado. Diagnósticos administrativos e recuperação continuam acessíveis pelo launcher estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada torna-se o bootstrap de recuperação; um candidato com falha não pode substituí-la. Um rollback legado posterior mantém essa release de gerenciamento capaz.

`execution/active-backend.json` continua sendo um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há remoção automática de releases: retenha as releases selecionada, de rollback e do launcher, além de todo artefato ainda utilizado por um owner ou aplicação. Em particular, instalar um backend permanente não realoca um owner já em execução a partir de seu artefato original.

## Substitua o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições. A ativação repete a validação antes do encerramento do antecessor. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do schema principal exige o plano separado e exato descrito abaixo. Uma substituição também inspeciona o histórico de migrações existente por meio do runner Kysera compartilhado do Omnitron antes de abrir o acesso público. Migrações pendentes, alteradas ou desconhecidas não aprovadas recusam a prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem checksums permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não ignora a verificação de compatibilidade do artefato.

A substituição avança por meio destas etapas:

1. Rejeite sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drene chamadas RPC admitidas, operações de propriedades, tarefas Netron e a reconciliação de infraestrutura até o envio de suas respostas.
2. Verifique e instale os artefatos candidato e de rollback; valide a identidade e as especificações nativas dos contêineres. Capture a posse dos projetos, o backoff de novas tentativas, a configuração de monitoramento e as identidades das aplicações em um checkpoint privado.
3. Pause a coleta de métricas e a avaliação de alertas. Conclua a coleta de quaisquer amostras de processos filhos já solicitadas e persista o lote aceito. Aguarde a estabilização do trabalho de alertas já em andamento. Assim que essas etapas tiverem sucesso, registre a nova concessão do controlador antes de permitir sua primeira mutação. O owner verifica a época em escritas e confirmações.
4. Encerre apenas os serviços do backend. O owner continua executando as aplicações e capturando logs.
5. Inicie o candidato e adote a infraestrutura existente. Abra o RPC público e retome a coleta de métricas assim que o candidato estiver pronto.
6. Verifique a prontidão pública, a identidade do owner, a época, os PIDs das aplicações, os horários de início e as contagens de reinicialização. Somente então conclua o encerramento do antecessor.

**Se o handoff atingir o tempo limite antes do encerramento.** O backend em serviço retoma a coleta.
Verifique `omnitron --json backend installation` para identificar uma ativação inacabada e
`omnitron --json status` para conferir as gerações do owner e das aplicações.
`omnitron --json metrics` mostra a última escrita confirmada, as amostras na fila e
a contagem descartada neste processo.

Um backend em serviço compilado a partir de `0f4b697b` ou de um descendente informa o que estava
aguardando no limite de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma escrita no banco de dados após o envio
de um alerta. `pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos relatavam um único timeout de métricas para todas essas esperas.

Um pool pode substituir um worker após o handoff sob sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma mudança posterior de PID, associe o ID do worker no log do owner ao respectivo motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Um candidato com falha é interrompido e o artefato anterior é iniciado sob uma nova época. O rollback não reutiliza uma concessão antiga. Uma falha ao comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de tentar adivinhar quais processos encerrar ou reiniciar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e do seu erro; o candidato verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não é evidência de ausência. Um contêiner anteriormente observado que esteja ausente, uma identidade ou especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusam a transferência. O handoff não repara a infraestrutura nem torna saudável um serviço com falha.

### Verifique um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam as montagens na ordem retornada pelo Docker.
Durante o handoff, o candidato verifica cada contêiner mantido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o recibo anterior
completo com as mesmas observações em sua ordem original.
Ele não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor passa a usar comparações canônicas. Ele mantém a
aprovação original para recuperação e verifica os recursos novamente no retorno. Se alguma
evidência obrigatória estiver ausente, o handoff é interrompido. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução, por si só, não comprova qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário de recuperação privado ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar os registros de propriedade, ele invalida de forma durável o certificado anterior; uma falha de escrita recusa a mutação. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend ocioso lê os registros de proprietário, de projetos e de infraestrutura sem drenar o ingresso, provisionar contêineres ou pausar aplicações. Ele publica apenas uma geração estável sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Snapshots inalterados não são reescritos. `execution.recovery` informa `pending`, `ready` ou `unavailable` junto com o motivo; uma operação pendente não é uma falha de saúde da aplicação.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que falhou a partir do seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado não verificado ou diferente, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicações registrado. A adoção de infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão com fencing e utiliza o mesmo caminho de substituição validado de uma atualização planejada; ela nunca reproduz novamente a inicialização das aplicações nem as migrações.

Uma falha durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo uma reinicialização de aplicação após a emissão do certificado, também exige reconciliação em vez de adoção automática. Use o motivo informado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação do runtime registra o checkpoint explícito de transferência para `omnitron backend recover /absolute/private/handoff-ID.json`.

O diário, por si só, não instala um supervisor do sistema operacional nem promete recuperação diante de uma falha do proprietário ou do host. O modo não gerenciado ainda precisa que um operador ou controlador externo invoque a recuperação após comprovar que o backend não está mais em execução.

## Supervisão independente pelo sistema operacional {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano passível de revisão em `runtime/supervision-plan` sem interromper processos nem carregar serviços do sistema operacional. O plano contém a configuração privada do runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige o certificado de recuperação atual e obtém o ambiente a partir desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando a concessão de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca interrompe processos nem ignora a validação de recuperação. A instalação retém o ambiente preparado durante a pausa em vez de substituí-lo pelos valores do shell que está instalando. Um proprietário ativo não gerenciado não pode alterar a propriedade do serviço do sistema operacional no local: conclua um desligamento inicial controlado antes de executar `omnitron service install`. A instalação recusa um backend ou proprietário em execução em vez de interrompê-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um proprietário instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador de artefatos comum confere seus bytes selados, a compatibilidade nativa e os recursos de execução em relação ao backend selecionado. O plano registra ambos os hashes e renderiza cada função a partir de seu próprio executável; a instalação exige os mesmos hashes do proprietário e do backend selecionado, além do mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação nem de esquema de dados: qualifique-os separadamente, incluindo quaisquer limitações de monitoramento de código-fonte.

Após parar a instância, repita `omnitron service install --prepare` para revisar um proprietário instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura do plano salvo, a instância, o diretório de execução, o escopo de serviço e as identidades nativas das funções. Ela copia o ambiente privado salvo exatamente como está, incluindo seus segredos, mesmo quando o shell usado na preparação não possui variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de proprietário ou backend até que uma preparação explícita tenha registrado esses vínculos.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as units do systemd estejam inativas sem nenhum job na fila, e verifica novamente as evidências de processo antes de gravar os arquivos ativos. Resultados desconhecidos de consultas ao sistema operacional recusam a instalação. Para uma janela planejada do proprietário, exija primeiro um certificado de recuperação pronto, um guardião pronto sem nenhuma operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes da conclusão de uma transferência.

Para uma janela de manutenção do proprietário, revise e pare cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com seu digest de revisão. Isso retém bancos de dados, caches, outros contêineres da stack, a propriedade e os releases selecionados, enquanto desabilita de forma durável a retomada da aplicação e bloqueia inicializações de observador/recuperação. Confirme o encerramento dos processos e cada recibo por nó antes de desligar os serviços nativos do proprietário. Não substitua por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres retidos por si só não comprovam a segurança da recuperação da aplicação ou do esquema de dados; qualifique separadamente os releases exatos e a recuperação do domínio. Após a verificação do novo proprietário, inicie explicitamente os releases revisados e verifique a integridade deles. Uma reinicialização do backend ou do proprietário não deve desfazer silenciosamente a parada de manutenção.

O proprietário é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço de daemon existente executa um guardião, que detém todas as gerações de backend. Ele usa as mesmas funções de substituição e recuperação certificada que a CLI. As atualizações e a recuperação via CLI delegam através de seu socket Unix privado, de modo que um sucessor iniciado pelo shell não consegue escapar da supervisão do sistema operacional. A identidade de controle privada do backend selecionado determina o diretório base de sua instância antes da busca pelo supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do journal certificado e verifica seu diretório de execução. Um guardião recusa a atualização ou a recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de integridade do guardião não representa uma operação de operador. Um comando pode reservar a admissão enquanto essa inspeção somente leitura é concluída, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento são recusados. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado posteriormente, e `operationPending` inclui o comando reservado. A correção reside no guardião: substituir apenas o backend não atualiza o comportamento de admissão de um guardião mais antigo.

Antes de aceitar o proprietário gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo pai guardião e, no Linux, cgroups separados para proprietário e backend. Sinalizadores de configuração ou de ambiente por si só não estabelecem isolamento. Os pontos de entrada de serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardião; o proprietário e os processos de aplicação permanecem em seu serviço separado.

Se um backend morrer, o guardião o restaurará apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardião morrer, o sistema operacional o reiniciará e as mesmas verificações de propriedade serão aplicadas. As novas tentativas de recuperação usam backoff limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardião mesmo enquanto o backend estiver indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço do proprietário deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo proprietário não pode presumir que todos os processos de seu antecessor desapareceram. Um recibo durável distingue entre desligamento limpo, uma nova inicialização do host e propriedade incerta. Reconcilie os processos sobreviventes antes da recuperação do proprietário; alterar apenas o recibo não constitui reconciliação. Um `omnitron down` normal para ambos os serviços e as aplicações, e `omnitron up` os inicia novamente. Reinicializações do sistema operacional restritas ao backend retêm as aplicações quando há um checkpoint certificado disponível.

Para o escopo de sistema, prepare como o proprietário não root da instância usando `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador que instale os arquivos de unit revisados nos caminhos informados. As units de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para as diretivas de ambiente da unit. O registro privado de supervisão retém os valores de ambiente necessários ao runtime; as definições de unit carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém seus processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** retêm o proprietário, os PIDs das aplicações e os vínculos de dependência do runtime. A substituição do próprio proprietário ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas daquele nó. Antes de parar qualquer coisa, valide os leitores de bootstrap das aplicações, a integridade operacional, as permissões do socket privado, a identidade do supervisor nativo e o ambiente salvo. Salve a configuração antiga, as definições de unit, os registros de projeto e os backups online do SQLite; prepare as novas units de proprietário e backend e um procedimento concreto de rollback em paralelo à instalação em execução.

Uma substituição do proprietário também exige verificações de recuperação a frio das aplicações em ambas as direções. Execute a admissão comum de releases contra os registros de projeto reais, as entradas de configuração e os arquivos selecionados para o candidato e para o rollback. O identificador de inicialização retido de uma aplicação em execução não comprova que um novo proprietário consiga carregar seu release depois que essas entradas mudam. Verificações bem-sucedidas de transferência de backend por si só não qualificam essa recuperação. Resolva desvios de declaração antes da janela; não ignore a verificação de digest durante a recuperação.

Os processos filhos e pools de bootstrap usam o `cwd` declarado da aplicação, recorrendo ao diretório do projeto como alternativa. Arquivos persistentes pertencem a esse local ou a um diretório de dados explicitamente configurado, nunca ao runtime selado do proprietário. Valide esse limite com processos filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta da instância existente, o diretório base e os vínculos de dependência das aplicações. Alterar uma instalação legada pertencente ao root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por administrador de uma instância existente pertencente ao root deve reter explicitamente essa identidade e os caminhos de controle privados; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite o monitoramento de arquivos, pare as aplicações de forma graciosa, verifique se seus processos foram encerrados e, em seguida, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o proprietário antes do backend. Confirme o inventário original de aplicações, a integridade operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de prosseguir para outro nó.

Planeje separadamente a inicialização do processo e a prontidão de domínio. Um processador de fluxos pode estar online enquanto reconstrói uma janela de observação completa; uma conexão saudável ou um PID em execução não são evidência de que suas saídas sejam utilizáveis. Defina o orçamento de aceitação com base nos requisitos reais de dados da carga de trabalho, na latência de inicialização e na cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto completo no limite da janela. Um tempo limite de integridade genérico de quatro minutos forçaria um rollback desnecessário e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro desatualizado quando a integridade de domínio for o real bloqueio. Preserve o resultado original de integridade e retenha as saídas dependentes até que ele seja aprovado. Nunca fabrique completude, não reproduza uma previsão perdida nem reinicie repetidamente um coletor saudável para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação de rollback. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão de dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

O rollback restaura a propriedade dos serviços, a configuração e o runtime retido. Ele deve primeiro comprovar que o novo proprietário e seus processos de aplicação foram parados. Mantenha os logs recém-gravados, as confirmações de replicação e os dados da aplicação: não restaure um snapshot do SQLite anterior à transição sobre eles. Retenha o runtime e os journals de execução da transição que falhou para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio de seu runtime selecionado, de seu processo pai guardião nativo e de cgroups separados de proprietário e backend. Uma seleção desatualizada ou um processo incompatível são recusados. O fluxo acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de parar ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os pacotes de framework ainda referenciados pelas aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera
sua operação de esquema. A verificação de compatibilidade compartilhada usada pela
seleção a frio e pela substituição de backend admite essa alteração somente quando
todos os arquivos e pastas de migração permanecem inalterados e a sintaxe
executável do registro é idêntica após a remoção dessas propriedades literais de
checksum. Nomes, ordem, vinculações importadas de `up`/`down` e referências de
migração SQL devem permanecer inalterados. Entradas dinâmicas, corpos alterados,
hooks, instruções extras e a substituição de um checksum já declarado são
recusados. A inspeção analisa os registros sem importá-los nem executar código
de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A CLI
candidata explica essa limitação antes de drenar qualquer coisa. Use a
[transição de guardian existente](#updating-the-guardian) para instalar um guardian
com `migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário
de execução e os processos da aplicação. Em seguida, repita `backend upgrade --check`
e a transição de backend revisada. Isso não exige a substituição do proprietário;
outras alterações de capacidade do proprietário continuam sendo uma operação de
manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa
verificação de compatibilidade. Checksums nulos históricos permanecem desconhecidos,
incluindo seus horários originais de execução. A reversão para um registro mais
antigo pode remover declarações de checksum, mas nunca remove checksums gravados
do banco de dados. Esse runtime mais antigo pode ser incapaz de verificar essas
declarações; ele não deve ser reportado como uma nova prova de integridade.
Alterações de SQL ou de esquema ainda exigem o plano de esquema separado abaixo.

## Expansão de esquema compatível {#compatible-schema-expansion}

Alterações de esquema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo do Kysera usado pelas migrações normais do Omnitron.

Se o launcher ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Apenas instalar um artefato não o seleciona nem atualiza o launcher em execução. Após a ativação bem-sucedida do backend, o launcher estável passa a usar a release selecionada.

Antes de preparar, ative uma ponte de compatibilidade que suporte o protocolo de expansão de esquema 1 mantendo o registro de migrações existente. Para serviços independentes, atualize o guardian para uma release que compreenda planos de esquema. Ambas as etapas preservam o proprietário de execução e os processos da aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo nem executá-lo como backend. A partir do Omnitron 0.4.13, ela utiliza a mesma revisão recente de propriedade da transferência de backend: um backup conhecido de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. A aplicação do esquema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do esquema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário retido. Ele não contém nenhuma senha de banco de dados. Apenas migrações declaradas explicitamente como expansões retrocompatíveis na política revisada do candidato são qualificadas. Um novo nome de arquivo por si só é insuficiente. A política publicada da versão 0.4.13 cobre resultados de recibos de replicação, histórico de métricas, concessões de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Uma reversão de runtime mantém colunas aditivas e seus dados. Ela não deve executar uma migração down destrutiva para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de reversão retido em relação ao esquema expandido e à sua projeção de DTO pública.

A aplicação verifica novamente a instância ativa e a seleção. Ela publica de forma durável o recibo exato de compatibilidade **antes** de executar a DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueio de banco de dados é limitada a cinco segundos por bloqueio e instruções individuais a sessenta segundos; um banco de dados bloqueado produz um erro, não uma espera ilimitada de esquema. Uma interrupção do coordenador pode deixar um plano aprovado: execute novamente o mesmo comando `apply`. Adições confirmadas são reconhecidas por seus checksums gravados e não são reproduzidas novamente. Alterações de histórico não relacionadas, desvios, definições ausentes ou um banco de dados diferente interrompem a operação.

O diário do daemon agora armazena novos checksums de conteúdo por meio da coluna anulável de checksum do Kysera. Nomes existentes, carimbos de data/hora e checksums legados desconhecidos permanecem inalterados; isso não atesta fontes antigas retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu bloqueio existente. O diário implantado e a identidade do bloqueio são mantidos.

Um runtime de compatibilidade aceita o histórico de migrações futuras somente quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos originais de migração, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio após uma migração ser confirmada, mas o coordenador encerrar antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações das quais não é proprietário.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona a
migração PostgreSQL `018_host_storage_alert` no master e a migração
`002_host_storage_alert` nos nós SQLite. Antes da expansão, execute um backend
compatível capaz de distinguir alertas gerados localmente de eventos recebidos de
um nó autenticado. O Omnitron verifica o gravador retido e o corpo exato da
migração. Um evento anterior cuja origem não possa ser estabelecida permanece no
histórico como não verificado. O master vincula o novo esquema a ambos os runtimes
selados em seu recibo local. Um nó SQLite aplica sua migração na inicialização e
pode retornar a esse backend compatível com seu histórico local intacto.
[Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte retida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O esquema permanece expandido. Tanto a atualização quanto a reversão revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambas as releases seladas enquanto a reversão continuar sendo necessária.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário de reversão original permanece fixado; um candidato corrigido deve manter a árvore completa de migrações do master e dos nós de destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicáveis. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir de forma independente um backend mais antigo, mesmo quando seu esquema SQL for compatível.

Após uma reversão em nível de aplicação, o esquema aditivo já pode estar confirmado.
Para um candidato corrigido com **definições de migração idênticas**, prepare uma
nova vinculação a partir do plano aplicado retido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados,
a ordem do registro, os corpos de migração, os checksums e o histórico completo de
execução. Ela mantém a linha de base original; checksums legados desconhecidos
permanecem desconhecidos. A aplicação da nova vinculação adquire o mesmo bloqueio de
migração e não executa nenhuma DDL quando a expansão revisada já está concluída.
Um plano inacabado deve ser retomado primeiro; uma nova migração, histórico alterado
ou runtime de reversão externo é recusado. O plano original e o recibo permanecem
disponíveis para auditoria e reversão.

Esse fluxo de trabalho atualmente cobre expansões de PostgreSQL no master. Transições de SQLite em nós locais, alterações destrutivas de esquema, alterações de ordem e edições em corpos de migração implantados exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de esquema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

`omnitron backend guardian` gerencia o guardian de forma independente da seleção de backend e do owner de execução. Para serviços de usuário compatíveis e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, e não o seu subdiretório `packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime. O rollback revisado usa o artefato registrado de cada função quando essas versões diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e verifica novamente o backend selecionado, o owner, o inventário, as operações pendentes, a unidade nativa e o limite de parada do Linux sem iniciar a transição. Revise `phase: prepared` e `checked: true` antes da aprovação. Um plano concluído retorna seu recibo anterior com `checked: false`, o que não constitui uma nova verificação de prontidão. A etapa de aplicação realiza as verificações novamente sob a concessão de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o launcher instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do owner e das aplicações, e salva um plano privado. Ela não interrompe serviços. O registro contém a configuração de supervisão e a unidade iniciais para recuperação; não publique seu conteúdo.

O backend em serviço fornece seu caminho de socket público por meio de seu serviço de controle privado autenticado. A leitura dessa configuração não exige um certificado de recuperação. Com `backupHandoffProtocol: 1`, o plano também registra exatamente as tentativas de backup de propriedade local que a transição pode cancelar. A preparação e `--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos e operações sem propriedade local confirmada continuam sendo bloqueadores.

A aplicação repassa as referências revisadas para o handoff comum do backend. Uma tentativa que já foi concluída é observada sem repetição; uma tentativa ativa nova ou alterada exige um novo plano. Após drenar os backups aprovados, o backend obtém seu checkpoint estrito e registra uma intenção de ativação. Só então o Omnitron interrompe o job nativo do sistema operacional do guardian, substitui sua unidade e sua configuração privada e inicia o novo guardian. A versão existente do backend é restaurada com uma nova época de controlador. Os processos do owner e das aplicações permanecem em seu job separado. As solicitações da CLI e do Console ficam pausadas enquanto o controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanecerá em `preparing`. A continuação do mesmo plano deve observar o ticket inicial do controlador; ela nunca repete uma preparação não confirmada nem infere sucesso a partir de uma resposta ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação somente leitura recusar um inventário alterado antes da desativação, prepare um novo plano e revise suas novas evidências de PID e inventário. Preserve o recibo antigo. Uma alteração após o início da transição exige a inspeção de sua fase e do checkpoint iniciais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo inicial sem iniciar outro processo; use `omnitron backend status` para obter o estado atual. Para retornar a um guardian anterior, prepare um novo plano para o runtime selado retido dele. Nenhuma migração de banco de dados é executada, e as verificações de compatibilidade do candidato de backend permanecem em vigor.

A substituição do guardian oferece suporte a serviços de usuário do launchd/systemd e a serviços de sistema Linux pertencentes ao root com uma unidade carregada que possa ser interrompida de forma independente. Para o escopo de sistema, a preparação verifica a unidade instalada, seu executável, a propagação de parada, os hooks e os drop-ins. A etapa de aplicação verifica novamente essas propriedades e preserva a conta, o ambiente e o diretório de trabalho da unidade. Prepare e revise um plano de guardian separado para instalações anteriores ao handoff cercado de frota. Atualizar o runtime do owner de execução ainda exige uma janela de manutenção da aplicação.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo e os PIDs esperados/observados separadamente do estado de grupo congelado ou ambíguo. Uma inspeção de integridade pode iniciar brevemente outro processo no grupo raiz. Durante a preparação, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas quando ambos os processos originais estiverem presentes. Ele verifica os mesmos tempos de vida dos processos e aceita o plano somente depois que o processo extra sair. Se a recusa persistir, inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um estado de grupo ambíguo reprova a inspeção. A revisão e a aplicação verificam o escopo atual imediatamente, incluindo a verificação antes de interromper a unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode repetir um PID durante uma leitura. O leitor normaliza a ordenação e as entradas repetidas, mantendo a rejeição estrita de processos adicionais ou ausentes. Os tempos de vida dos processos, as identidades dos executáveis e a associação ao cgroup são verificados de forma independente duas vezes; a normalização não dispensa essas verificações. Consulte a [interface do cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma vez após 250 ms. Isso evita amostrar repetidamente uma drenagem curta de métricas na mesma fase de um período compartilhado de cinco segundos. Um owner ocupado nunca é certificado: a geração do controlador, as operações em andamento e a revisão de propriedade ainda precisam concordar. Um estado persistentemente ocupado permanece como `pending`, e interromper o monitor cancela a nova tentativa agendada.

## Limites de encerramento do owner {#owner-shutdown-boundaries}

Uma atualização do owner é uma operação de manutenção separada de um handoff de backend. Drene as aplicações por meio do serviço de controle privado do owner, verifique se seus PIDs foram encerrados, solicite o encerramento gracioso do owner e aguarde seu recibo limpo e durável antes de descarregar ou substituir o serviço nativo. Um tempo limite excedido é uma transição com falha; não inicie um segundo owner nem avance para o próximo host.

Novas unidades de owner no systemd usam `SendSIGKILL=no` enquanto mantêm seu cgroup e `Restart=no`. Um tempo limite de parada deixa processos não resolvidos para recuperação explícita; ele não autoriza um encerramento forçado. Unidades já instaladas mantêm suas configurações antigas até uma atualização de unidade revisada. O launchd mantém seu tempo limite finito do sistema operacional: conclua o encerramento gracioso privado antes de descarregar seu job, em vez de definir um tempo limite infinito de encerramento do sistema.

O owner registra as etapas de encerramento (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Erros ao interromper aplicações não ignoram a tentativa final de encerramento do gerenciador de processos. Qualquer falha ao interromper uma aplicação, drenar o gerenciador, encerrar processos ou persistir estado impede a emissão de um recibo limpo; chamadas repetidas de encerramento preservam esse resultado de falha. Os tempos de vida dos PIDs nativos e os grupos de processos vazios ainda precisam ser verificados de forma independente. A chamada pública `stopAll` de aplicações mantém o gerenciador utilizável; apenas o owner/ciclo de vida executa seu encerramento terminal. Preserve um recibo não limpo e o journal nativo. A recuperação exige comprovação sobre o tempo de vida registrado do owner, o inventário de aplicações interrompidas e os grupos de processos vazios do sistema operacional; alterar apenas um recibo nunca constitui prova. Mantenha essas evidências e o recibo inicial ao registrar uma reconciliação explícita.

A reconciliação explícita após falha oferece suporte ao launchd no macOS e a serviços de sistema do systemd no Linux. A CLI sela a observação nativa antes de uma drenagem aprovada separadamente e, em seguida, verifica-a novamente antes de emitir uma confirmação de uso único. A preparação exige que todas as identidades registradas do owner anterior sejam comprovadamente encerradas e que não haja nenhum socket ativo do owner. Um backend/guardian sobrevivente e seu socket permanecem no inventário selado; eles não impedem a preparação de um plano revisável. Eles devem ser interrompidos, juntamente com todos os processos e sockets de aplicações registrados, antes da confirmação. A preparação nunca autoriza uma drenagem nem inicia um novo owner. O owner substituto verifica as mesmas evidências sob um bloqueio de kernel por descritor herdado (`lockf` no macOS, `flock` no Linux). A saída do auxiliar mantém o bloqueio retido pelo Node; a morte do processo o libera sem exigir a remoção de arquivos de bloqueio obsoletos. O recibo não limpo inicial permanece intacto, e um registro durável de consumo impede a repetição em publicações de confirmação interrompidas.

As evidências no macOS vinculam o domínio do launchd e o UUID da sessão de inicialização, as identidades de criação de PID, os descendentes observados, os grupos de processos retidos e os sockets Unix do diretório de execução. Isso inclui workers que não são Node. As cercas de host e de tempo de vida de processo compartilham o `kern.bootsessionuuid` estável; alterações no texto legado de `kern.boottime` nunca são evidência de reinicialização. Um recibo legado sujo é preservado e só pode ser vinculado ao UUID atual por meio de reconciliação selada explícita. Recibos legados de encerramento limpo permanecem válidos para inicialização comum; a montagem de logs mantém gravadores legados ativos que não são comparáveis. As criações de processos são coletadas em UTC por meio de um contrato único de identidade compartilhado entre recuperação de logs, evidências nativas do owner e coordenação de implantação. Uma identidade legada em horário local permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário do observador não pode provar o encerramento do processo nem liberar uma cerca de atualização. Novos planos de recuperação no macOS usam o protocolo 2, de modo que ferramentas de recuperação anteriores os recusam em vez de interpretar incorretamente a identidade UTC. Use a ferramenta de recuperação e o owner atuais para esse tipo de plano; um owner legado exige um procedimento de recuperação compatível revisado separadamente. Os journals de implantação mantêm um campo legado nulo de criação junto ao tempo de vida canônico para que backends mais antigos mantenham conservadoramente um gravador ativo durante o rollback. Diferentemente dos cgroups do Linux, os grupos de processos não conseguem revelar um processo não registrado que se desanexou e mudou de processo pai antes da observação. Forneça a coorte registrada completa e audite a drenagem de forma independente; observações nativas incompletas recusam a recuperação. A recuperação nunca envia sinais a processos nem adota seus descritores. Consulte o [procedimento de recuperação da CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unidade do launchd gerada pelo Omnitron atual mantém a saída stdout estruturada junto com stderr; o systemd usa o journal nativo. Consulte os [journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals) para caminhos e limites de retenção. Unidades do launchd geradas anteriormente ainda podem conter `StandardOutPath=/dev/null`.

Para uma correção restrita apenas ao registro de logs, mantenha exatamente o mesmo runtime do owner, executável do Node, argumentos, ambiente e política de reinicialização. Faça backup da unidade instalada e altere apenas o destino de stdout. Prepare o rollback antes de descarregar o job: alterar apenas um arquivo plist em disco não corrige o stdout do owner ativo. Interrompa o backend e o owner de forma graciosa, verifique o recibo de encerramento limpo do owner, recarregue o job corrigido e, em seguida, restaure o backend e o inventário exato de aplicações. Confirme se novos registros JSON e stderr chegam ao destino. Se a inicialização ou a integridade das aplicações falhar, interrompa os jobs candidatos de forma graciosa e recarregue a unidade salva com o mesmo runtime fixado. Preserve os bancos de dados e os dados de experimentos; não restaure um snapshot de banco de dados desatualizado sobre gravações novas. Um encerramento incerto do owner exige reconciliação, e não um segundo owner automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após o rompimento de um socket privado. Toda conexão verifica novamente a propriedade e as permissões do socket e, em seguida, valida a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com um prazo de quatro segundos por requisição; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambos são resolvidos depois que a operação correspondente é concluída com sucesso.

Requisições de observação concorrentes compartilham a mesma operação pendente. Ativar o replay aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente só porque uma sondagem periódica já está em execução. Uma falha de gravação ou de confirmação ainda deixa registros no journal do proprietário e aciona o diagnóstico de entrega; a conclusão isolada de uma observação não comprova entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP da frota se reconectam na próxima chamada após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` continuam utilizáveis: cada chamada resolve o serviço na conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Entidades principais separadas ou conexões com proprietários independentes exigem instâncias separadas do Netron com IDs exclusivos.

Handshakes de transporte binário têm tempo de vida limitado. Uma desconexão rejeita imediatamente uma conexão inacabada; interromper o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia vinda de uma sessão prévia não consegue excluir o par de substituição com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Trata-se de um desfecho desconhecido, não de um timeout de requisição. **Ela nunca é reenviada automaticamente:** a ausência de resposta não comprova que uma mutação não foi confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve despachar novamente. Streams ativos e referências pertencentes à conexão antiga precisam ser reabertos pelo consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita com `SHUTTING_DOWN` enquanto o trabalho já admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals e outboxes mantêm os IDs originais até que um commit no banco de dados seja confirmado, permitindo que confirmações perdidas sejam reprocessadas com segurança. Veja [captura, persistência e replay](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ativos e handlers de eventos arbitrários não adquirem entrega durável apenas com uma reconexão de transporte.

Atualize os consumidores de longa duração para esse cliente antes de depender da substituição do backend. Atualizar o backend não substitui o código de cliente já carregado em outro processo; consumidores mais antigos que mantêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência de forma independente do backend, especialmente para aplicações com verificações de integridade de runtime registradas.

## Sondagens curtas de socket {#short-lived-socket-probes}

O Titan PM verifica arquivos antigos de socket Unix antes de considerar a remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um limite de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita fechar imediatamente antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação ainda não enviada quando a conexão é fechada e observa o resultado da escrita. Um fechamento esperado antes do handshake é um evento de debug; uma falha de escrita em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de escrita de transporte: uma RPC de aplicação que falhou exige sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem configuração resolvida e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Preparado, o backend original ainda não se retirou | `omnitron backend abort /absolute/private/handoff-ID.json` o retoma |
| O backend se retirou ou o candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| O sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, reconhece esse processo existente |
| O marcador do backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não se retirou |
| O proprietário morreu, o inventário mudou ou o checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| O commit no journal é incerto | A recuperação lê a concessão durável antes de preparar outra época |

Checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reexecutados após alterações não relacionadas de configuração ou de aplicação.

## Diagnósticos e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` informa o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueios. A ausência de conexão com o proprietário torna o estado das aplicações desconhecido. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` informa `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos fica indisponível mesmo antes que uma requisição com falha retorne. `omnitron backend status` usa o endpoint independente de status de controle se o inventário de aplicações não puder ser lido. Em Settings → General do Console, são exibidas as mesmas informações de conexão e o PID do guardian de supervisão independente; sua barra de status marca as contagens de aplicações retidas como obsoletas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, sondagens rotineiras de status e verificações de transferência trocam identidades de processo, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê sua parte final sob demanda. Durante uma atualização contínua, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` continua lendo os registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário e backend capturam registros completos das aplicações em um journal SQLite privado e confirmam os IDs exatos e o conteúdo somente após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não consegue corrigir isso. Observações ao vivo não confirmadas podem ser reenviadas após a substituição, e o estouro de buffer continua sendo um diagnóstico visível. Use [status de ingestão](./observability.md#interpreting-diagnostics) e recibos de replicação para avaliar a entrega durável independentemente do buffer ao vivo.

Perfis humanos de visualizador, operador e administrador, além da identidade explícita de observador de mesh, podem ler o status do backend. A ativação de artefatos exige o socket Unix local de administrador. Administradores via HTTP não conseguem obter esse endereço privado de controle. O Netron aplica a política de métodos para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta autenticada via HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local das aplicações permanece no proprietário. Transportes públicos do backend se reconectam durante uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório isolado de estado do daemon para testes ou para uma instância configurada separadamente. Contêineres do Console têm um nome específico da instância e um rótulo de propriedade; a instância padrão mantém `omnitron-nginx`. Um contêiner legado precisa comprovar propriedade por meio de sua montagem de configuração antes de poder ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Caminhos de aplicação e infraestrutura da stack não são remapeados; listeners distintos e configuração de infraestrutura ainda são necessários. Não altere o `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador standalone pode distribuir e ativar um backend Omnitron em até 128 servidores Linux remotos registrados com supervisão systemd independente. Todos os alvos devem ter uma chave de host SSH fixada, um proprietário de execução saudável e um guardian anunciando `kernelHandoff@1`. O controlador atualiza os servidores na ordem solicitada e verifica cada handoff antes de contatar o próximo servidor para ativação. Os processos da aplicação permanecem com seu proprietário existente.

O planejamento de frota executa o comando `backend upgrade --check` padrão do candidato em cada nó. Portanto, a CLI, o Console e uma atualização local usam os mesmos contratos de proprietário, escopo de banco de dados atestado e regras de compatibilidade de migração. Um worker standalone verifica seu registro SQLite; um controlador ou worker inscrito também verifica o registro PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de verificá-los. Alterações reais de esquema ainda exigem a transição separada do banco de dados; a frota não aplica migrações nem contorna uma recusa do guardian. O supervisor revalida as identidades do candidato e em execução ao aplicar o plano revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da janela de manutenção. Execute a fixture do repositório em um host nativo isolado ou use o fluxo de trabalho **Qualificar um handoff de backend gerenciado** com os commits completos em serviço e candidato e a versão exata de destino do Node. A publicação no GitHub e no npm não é necessária para qualificação a partir de fontes locais verificadas. O resultado deve identificar exatamente os artefatos e papéis de runtime testados; um teste apenas em contêiner não qualifica a supervisão nativa de serviços. O teste inicia uma aplicação, substitui o guardian, verifica a identidade do proprietário e exercita uma atualização e um rollback de backend enquanto verifica as requisições e os logs da aplicação.
O cenário nativo completo atualiza primeiro o guardian, depois verifica a substituição e o rollback do backend sob esse guardian, a recuperação de falhas e o rollback do guardian com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardian original e qualifica apenas essa operação mais restrita.

A mesma fixture nativa também qualifica uma substituição do proprietário de execução com `--owner-roundtrip`. Ela verifica se o footprint revisado contém exatamente sua aplicação de contador privada e nenhum contêiner próprio e, em seguida, usa a parada padrão de pilha vinculada a digest. A mesma operação funciona com o backend antigo retido e com o candidato; essa fixture não qualifica a extensão separada de retenção de infraestrutura. Ela confirma o desligamento limpo do proprietário antigo, seleciona o candidato por meio da CLI pública e reinicia serviços de SO de teste exclusivos. A pilha deve permanecer parada até uma inicialização explícita. A fixture repete a sequência para o rollback, compara exatamente o diário de migração existente e verifica se todos os processos de teste registrados foram encerrados. O diário do produtor é comparado com as linhas de log duráveis no SQLite em ambas as trocas de proprietário: os timestamps e o texto multilinha devem corresponder, sem perdas nem duplicatas. Cada serviço Linux privado de proprietário/guardian é limitado a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Esse cenário exige uma pausa da aplicação em uma instalação real; um handoff de backend bem-sucedido não qualifica a substituição do proprietário.

O proprietário de execução, o guardian e o backend em serviço podem usar três runtimes diferentes. Observe cada papel de forma independente e qualifique a combinação exata com `--initial-guardian` e `--initial-backend`; ambos assumem o artefato do proprietário por padrão quando omitidos. O rollback restaura cada papel original. Por exemplo, a partir da raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma pilha de desenvolvimento e um release fixado da aplicação através da mesma substituição de proprietário, adicione `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA a partir do release revisado da aplicação. Antes de criar os serviços, a fixture verifica o nome do pacote instalado, o selo de build limpo e o commit. O resultado registra o commit do framework da aplicação junto ao commit do proprietário de execução e ao hash do artefato. Isso oferece suporte a um SDK de aplicação lançado independentemente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata do Node. A fixture usa dados privados da aplicação e tarefas launchd/systemd exclusivas. O Linux exige permissão para criar seus serviços de sistema isolados. A qualificação nativa no GitHub inclui substituição e rollback do proprietário com as versões anterior e candidata selecionadas; um proprietário em serviço versionado separadamente ainda precisa ter sua combinação exata de papéis verificada antes da ativação.

Para um projeto que precise de um controlador MASTER, use a mesma fixture com `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Esse é um modo separado de `--owner-roundtrip` e `--backend-only`. O arquivo JSON deve pertencer ao usuário, ser um arquivo regular, ter permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um banco de dados PostgreSQL de loopback separado e passe sua URL em `OMNITRON_DATABASE_URL`. O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()` para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna `{ success: true }` somente após todas as suas asserções passarem. A fixture comum controla o ciclo de vida nativo de proprietário/guardian e a limpeza; o cenário não deve iniciar outro daemon anônimo nem duplicar migrações. Fixtures externas de banco de dados/armazenamento continuam sendo responsabilidade de quem chama. Um `DOCKER_HOST` Unix explícito é encaminhado para o runtime nativo com os seletores conflitantes de contexto/TLS do Docker limpos.

Os arquivos de unidade do SO da fixture são criados de forma exclusiva e rastreados por identidade, conteúdo e permissões. Um plano verificado do guardian autoriza apenas sua substituição exata; a limpeza recusa um arquivo substituído. Isso protege serviços não relacionados mesmo quando a configuração ou a transição é interrompida. Essas são ferramentas isoladas de qualificação, não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade com falha registra sua fase de transição, os resultados e durações separados de HTTP e owner-RPC, as identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido da fixture. A aplicação também relata gravações lentas da evidência de log esperada pela fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sondas mesmo quando uma fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa do artefato. Uma falha de processo filho é relatada imediatamente em vez de ser repetida como prontidão. Os prazos das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida têm sucesso; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a instalação única. O handoff de frota só começa depois que o guardian suporta o protocolo. O primeiro runtime de gerenciamento deve ser instalado por meio de um caminho nativo qualificado separadamente, em vez de solicitar a um guardian mais antigo que execute um handoff de frota sem suporte.

### Publique o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux distinta e versão exata do Node na frota. Importe os diretórios selados na conta de daemon do controlador. Um pipeline de release pode executar essa etapa uma vez por variante. Vários servidores podem reutilizar uma única compilação.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a versão do Node, o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem de bytes. Uma importação repetida da mesma compilação é segura. Um runtime diferente para o mesmo commit e alvo exige a resolução da discrepância de compilação. O publicador pode admitir arquiteturas estrangeiras sem executar o binário Node contido. Somente o publicador local pode fornecer caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo compactado antes da extração e restaura as permissões de cada arquivo regular validado antes de verificar o hash do runtime selado. Os bits de execução permanecem idênticos mesmo quando o serviço usa `umask 077`; o receptor não altera a máscara de todo o processo. Bits de modo especiais, entradas graváveis por grupo/outros, links fora da estrutura validada do arquivo compactado e alterações de propriedade são recusados. A distribuição não altera o runtime selecionado nem inicia um backend.

### Distribua, revise e ative {#distribute-review-and-activate}

Para um canário seguido de produção, substitua pelo commit real de 40 caracteres e pelos nomes dos nós registrados. Sem argumentos de nó, o controlador seleciona todos os nós remotos registrados em ordem de nome. O controlador local tem seu próprio procedimento de handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para um lote qualificado em uma janela agendada, a distribuição, a qualificação e a ativação podem ser solicitadas com um único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Com `--stage`, o controlador corresponde cada runtime em serviço a uma variante exata do catálogo, transfere-o pela conexão SSH inscrita e solicita à instalação receptora que o verifique e armazene. A preparação preserva a seleção ativa. Omita `--stage` para inspecionar compilações já instaladas por meio de `omnitron backend install <runtime>`. Um único alvo bloqueado impede a ativação de todo o plano. Um plano bem-sucedido registra exatamente o artefato de rollback, o candidato, a revisão da seleção atual, o PID do backend, o proprietário e o inventário da aplicação. Ele também vincula o digest da configuração efetiva e os IDs e revisões exatos da operação de backup. A CLI e o Console exibem essas permissões de cancelamento antes da aplicação; os arquivos de backup concluídos são retidos.

No Console, abra **Nodes → Atualizações de backend gerenciado → Planejar atualização**. Escolha um commit do catálogo e selecione os servidores na ordem de canário, ou escolha explicitamente **Todos os nós remotos registrados**. Uma seleção vazia não autoriza toda a frota. Habilite **Preparar a partir do catálogo do controlador** se a distribuição for necessária. Revise os resultados por servidor e escolha **Aplicar plano revisado**. O parâmetro `?rollout=<plan-id>` da URL de Nodes e `fleet rollout status <plan-id>` referem-se à mesma operação persistida. A CLI e o Console mostram o estado geral do lote e o resultado de cada alvo. Se a preparação estiver bloqueada, inspecione o alvo afetado no Console ou seu `data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O motivo descreve a verificação que falhou. Por exemplo, se o guardian relatar uma operação em andamento, inspecione essa operação antes de preparar um novo plano. O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace relata uma operação legada separada.
Após cada handoff bem-sucedido, o controlador verifica a prontidão da aplicação e a identidade do proprietário e prossegue para o próximo servidor. Se o seu procedimento de aceitação também exigir o avanço de uma marca d'água de replicação, o sucesso de uma transação pública ou a inspeção do resultado por um operador, use um plano para o canário. Conclua essa verificação antes de enviar um segundo plano para os servidores restantes. Sessões administrativas podem preparar, iniciar e reconciliar uma implantação. O acesso de leitura permite que operadores e visualizadores acompanhem o progresso. Cada operação de servidor verifica novamente a autoridade do administrador que a iniciou.

Uma rotação saudável de pool pode alterar um PID ou digest de inventário após a qualificação. Se o despacho não tiver começado, crie um novo plano e revise suas novas identidades. Mantenha o recibo original para auditoria. Uma recusa por obsolescência não é evidência de que uma ativação ocorreu ou de que o rollback foi executado. Após o despacho, inspecione o ID original. Acompanhe uma operação que ainda esteja em execução e reconcilie um resultado incerto antes de criar outro plano.

A recuperação automática segue a concessão de controlador comprovada do sucessor e preserva a configuração revisada. Sua lista de cancelamento está vazia: o rollback não pode cancelar backups iniciados após a revisão original. Uma nova tentativa ativa deve terminar antes que o rollback possa drenar. Planos históricos sem admissão de backup revisada permanecem legíveis, mas não podem ser ativados; prepare um novo plano para o protocolo atual.

### Reverter um nó aceito {#reverse-an-accepted-node}

Reverta um destino saudável aceito com sucesso usando um novo ID de plano. Especifique exatamente um nó e utilize seu commit de origem completo anterior. Como o runtime retido já está instalado, omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme que há exatamente um destino pronto e que a identidade e o PID do proprietário permanecem inalterados. O campo `previous` deve corresponder ao runtime aceito. O campo `candidate` deve corresponder ao SHA-256 completo salvo para aquele nó no recibo de avanço. O JSON expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver degradado, interrompa novas atualizações e inspecione a seleção, o proprietário e o inventário. Reconcilie primeiro um recibo incerto. A reconciliação observa o resultado sem revertê-lo. Um plano reverso recusado requer um procedimento de recuperação com fencing revisado separadamente.

### Acompanhar um lote ou recuperar uma transferência interrompida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a CLI aguarda a qualificação antes de enviar a identidade revisada. Use `--json` para automação e `--request-id <uuid>` quando um chamador precisar de planejamento idempotente. O mesmo ID vincula o commit solicitado, a seleção de nós e a escolha de staging. Fechar um cliente após o envio mantém o trabalho aceito no controlador.

Em caso de falha na ativação, o controlador para de despachar os nós seguintes e registra o resultado observado. Antes do despacho, uma recusa mantém a instância atual em execução. Um destino com status `failed` pode indicar que o runtime inicial, o PID e a revisão de seleção permaneceram inalterados. Um destino com status `rolled-back` exige evidência de ativação seguida pelo retorno ao runtime anterior fixado. Apenas observar o artefato anterior não comprova um rollback.

Um candidato confirmado com falha de prontidão pode ser devolvido quando o guardião ainda verifica a titularidade. Nós bem-sucedidos anteriormente mantêm suas versões aceitas. Portanto, um lote pode ter status `failed` enquanto um destino anterior está como `succeeded` e os destinos seguintes nunca foram despachados. A CLI e o Console mantêm esses resultados por destino, incluindo o resultado autoritativo da reconciliação enquanto uma leitura de acompanhamento estiver indisponível.

Um recibo `uncertain` pós-despacho bloqueia uma nova implantação até que a reconciliação verifique evidências em tempo real. A reconciliação observa o nó sem repetir a transferência nem reparar uma aplicação não saudável. Se a identidade não puder ser comprovada, a operação permanece incerta. Após revisar um resultado terminal, crie um novo plano para quaisquer nós restantes.

Clusters multicontrolador com eleição exigem fencing no lado do destinatário entre líderes; esse fluxo de trabalho recusa o despacho nessa configuração. Atualizar o proprietário de execução, alterar versões do Node ou aplicar mudanças de esquema exige, em cada caso, uma transição qualificada separadamente. O contêiner local do Console segue o procedimento de publicação do seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do arquivo de serviço revisado, inclusive sob uma umask de processo restritiva. Ela grava um arquivo regular temporário exclusivo, descarrega seus buffers em disco, verifica novamente a identidade e o conteúdo originais e, em seguida, substitui o arquivo atomicamente e sincroniza seu diretório. Um symlink em qualquer um dos caminhos ou uma alteração concorrente recusa a substituição em vez de seguir o link.
