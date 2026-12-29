---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um proprietário residente mantém os processos das aplicações."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo que detém as aplicações. `omnitron backend upgrade` substitui o backend enquanto o proprietário residente mantém os PIDs das aplicações, pools, rotas de topologia local, observadores e captura de logs em disco. As requisições da CLI e do Console são pausadas durante a substituição e reconectadas em seguida; isso não significa disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços separados do sistema operacional para o proprietário de execução e o guardião do backend. Um layout legado de serviço único é recusado: desanexar um processo filho não estabelece propriedade independente de serviço. A substituição do proprietário ou de seu runtime Node ainda exige uma janela de manutenção da aplicação.

Para uma introdução visual ao proprietário, ao guardião, à topologia de nós e à terminologia do Console,
comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar a supervisão local, o Console e as stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas; consulte [atualizações locais de runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio de seu supervisor local | Mantém o proprietário e os processos das aplicações. A frota não pode atualizar o controlador que iniciou a operação. |
| Substituir backends remotos gerenciados | `fleet rollout` ou no Console **Nós → Atualizações gerenciadas do backend** | Usa builds selados e um único recibo compartilhado e durável entre a CLI e o Console. |
| Inicializar um guardião independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o proprietário selecionados. |
| Substituir o pacote do workspace de um host acoplado | `fleet upgrade` ou no Console **Avançado · atualizações de pacote de código-fonte do workspace** | Usa o contrato legado de host/aplicação e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um proprietário independente ainda exige
uma janela de manutenção da aplicação. Nem um plano de frota nem uma atualização do guardião
transfere a propriedade das aplicações para um novo processo proprietário.

Para uma atualização local de runtime, a integridade de cada aplicação registrada por `prepare` permanece
o piso de aceitação durante `apply` e até a aceitação final. Uma nova verificação que indique integridade pior
recusa a atualização antes da admissão ou de alterações de processo e mantém o plano
revisado intacto. Uma integridade melhor, por si só, não altera o digest de revisão. As verificações de geração,
configuração, função de runtime e infraestrutura continuam sendo aplicadas; uma rotação
de workers ainda pode invalidar a geração ou o inventário revisado.

A aceitação final cobre todas as funções, prontidão das aplicações, observadores de origem, inicializações
mantidas, Console e infraestrutura nativa sob um único prazo de observação.
A prontidão transitória de inicialização difere de propriedade conflitante e de um resultado
desconhecido. Uma observação expirada ou perdida preserva o recibo não confirmado; use
`runtime update reconcile <digest>` para aceitar um candidato totalmente observado e em atendimento
sem outro reinício. Consulte [atualizações locais de runtime](./cli.md#local-runtime-updates)
para a decisão de recuperação e os comandos.

A instalação nativa do serviço retorna antes que o RPC do backend esteja pronto. Durante a
observação de inicialização revisada, o `status` em JSON informa `DAEMON_UNAVAILABLE` e uma
ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). As três primeiras
permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e
identidades conflitantes interrompem a aceitação. A ausência de RPC nunca é tratada como sucesso
ou permissão para iniciar outro proprietário.

Na `main` atual, a inicialização a frio assume a criação do Console por meio do mesmo serviço de ciclo de vida
que os comandos explícitos da CLI. O plano revisado seleciona o Console de destino
para uma atualização e o Console anterior exato para a restauração, inclusive quando o
backend temporário de recuperação tem outra versão. Um Console anteriormente desabilitado
permanece desabilitado. A atualização de runtime observa esse resultado em vez de iniciar um
`webapp start` concorrente. Transferências a quente do backend mantêm o Console em atendimento.
Quando a recuperação precisa de ativos do Console de uma release diferente, o inicializador a frio
deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o
artefato retido do Console antes de encerrar o candidato; um inicializador mais antigo e sem suporte
mantém o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage`
compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em
atendimento. Essa CLI pode recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No
macOS, um caminho restrito de recuperação verifica de forma independente um proprietário candidato vazio, ocioso e não reivindicado,
seu guardião, o artefato selecionado e evidências nativas de processo.
Ele registra esse proprietário em encerramento antes de parar seus serviços e, em seguida, usa a
restauração do plano original. Um backend ativo, aplicação, worker, operação
pendente ou identidade de processo desconhecida recusa esse caminho. O recibo nunca é
editado manualmente, e as verificações normais de recuperação com backend em atendimento permanecem ativas.

A admissão de backups em atualizações locais acompanha o recibo nativo durável ao longo da substituição
e da restauração do backend. Os agendamentos são retomados após a persistência de um recibo
terminal, sem uma notificação de liberação separada. Operações de backup desconhecidas
mantêm suas reservas de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione as
funções de runtime observadas de forma independente;
preparar ou instalar um artefato por si só não o ativa.

## Compatibilidade do proprietário {#owner-compatibility}

Um envelope RPC compatível não implica comportamento de ciclo de vida compatível. Um backend
selado declara os contratos do proprietário de que necessita; o proprietário anuncia os
contratos que implementa. O contrato atual `stackControl@1` inclui intenção durável
de stack, barreiras de admissão e encerramento confirmado de processos.
A parada de stack e a admissão de inicialização cobrem o mesmo prefixo completo de stack, incluindo
aplicações mantidas com nomes legados aninhados. A observação e a recuperação não podem reiniciar
uma aplicação desse tipo enquanto a stack pai estiver bloqueada por barreira.

O contrato opcional `executionScopes@1` do proprietário reutiliza esse mecanismo durável para
`{ project, stack, application? }`. As operações privadas do Netron
`inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação
à sua geração de inicialização e à revisão da stack pai. Uma barreira de filho sobrevive à
reinicialização do proprietário; habilitar o pai não pode limpá-la. Retomar o filho exige
a revisão de intenção observada. A recuperação de stack instalada recusa um filho bloqueado
separadamente por barreira antes de iniciar qualquer processo. Proprietários mais antigos são recusados antes de RPC
ou alterações no estado de recuperação.

Esse contrato é uma primitiva do proprietário. A operação pública nomeada `stop` ainda
controla a execução atual sem confirmar essa barreira durável de filho; ela não deve
ser usada para prometer exclusão após a recuperação de inicialização. Também não há seletor no Console ou na
CLI para alternar uma única aplicação entre sua árvore de trabalho e uma release.
Ativá-lo exige uma transição de proprietário, independentemente de uma atualização do backend.
Antes de fazer downgrade do proprietário, reconcilie explicitamente as barreiras de filho: um proprietário legado
não as entende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização explícita de
stack local reconcilie o grafo completo de aplicações de uma stack parada, seja
sua origem uma release selecionada ou a configuração de desenvolvimento registrada. O
proprietário valida a revisão pai atual, cada geração retida e a
ausência de identificadores de processo ativos. Ele revoga observadores de origem obsoletos e remove
apenas registros ausentes do grafo selecionado. Logs, arquivos de release,
infraestrutura e outras stacks permanecem intactos. Parada e reconciliação compartilham
um único limite de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de release existente no SQLite por trás da barreira
durável de parada. Uma falha de gravação, resposta perdida ou falha no observador deixa a stack bloqueada por barreira
para inspeção e nova tentativa explícita ou reversão. A inicialização/retomada automática nunca
remove registros retidos. Esse contrato é opcional para transferência do backend;
proprietários mais antigos continuam dando suporte à composição inalterada da stack e recusam uma alteração
no grafo antes que o controlador altere a seleção. Atualizar o próprio proprietário
ainda exige uma janela de manutenção da aplicação. Consulte
[como alterar as aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de
planejar a ativação. Ela valida a identidade e os contratos do proprietário da instância selecionada
antes de delegar para um guardião ou drenar o backend. A verificação é executada
novamente antes de preparar uma transferência, e o candidato verifica de forma independente seu
proprietário antes de assumir o controle. Um proprietário mais antigo sem declaração de capacidade
não pode atender a um novo requisito. Uma incompatibilidade de versão também é recusada; um número
de versão maior não é considerado compatível com versões anteriores.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente
significa que o backend não informa esses contratos; um objeto vazio significa que seu
proprietário não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência,
não a compatibilidade com todos os backends futuros. Se um contrato obrigatório estiver ausente,
mantenha o backend atual em execução e prepare uma transição controlada de proprietário com
inventário de aplicações, orçamentos de prontidão e reversão. Nunca contorne a recusa
substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A pré-verificação do candidato tem um prazo de 30 segundos. Falhas preservam um código estruturado
`BACKEND_PREFLIGHT_*` com o hash do runtime, PID do processo filho, tempo decorrido, última
fase de carregamento relatada, status de saída e stderr limitado. O JSON da CLI preserva os mesmos
detalhes de erro transmitidos pelo Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica:
a admissão ainda exige uma resposta de protocolo bem-sucedida. Um tempo limite atingido com a fase
`not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma
causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em atendimento
e em seu guardião. `--check --json` retorna uma admissão somente leitura contendo a
identidade do controlador, o digest de configuração efetiva e as tentativas exatas de backup.
Ela pode inspecionar um backup conhecido e sob sua propriedade enquanto a recuperação está `pending`; ela não
publica um certificado de prontidão, não cancela trabalhos nem autoriza a retirada. Resultados
desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Uma execução autônoma de `backend upgrade` é uma operação imediata: ela obtém uma nova
admissão nessa invocação. Um `--check` separado é apenas uma inspeção, não uma aprovação
salva. Planos de frota e local-sync mantêm sua admissão revisada entre chamadas.

Aplicar a admissão usa as verificações de revisão compare-and-set do diário de operações de backup.
Uma tentativa revisada concluída é observada sem repetição. Uma nova
tentativa ou revisão ativa alterada exige um novo plano. Após a drenagem, o
controlador congela seu checkpoint e compara o registro, as definições efetivas,
as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão
do proprietário e o inventário de aplicações com a revisão.
O candidato verifica a infraestrutura nativa em relação a esse checkpoint congelado exato
antes da retirada. Uma confirmação de preparação perdida não é repetida: inspecione o
ticket e o checkpoint originais antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente a posse dos seus workers. Esses forks e threads em execução não podem ser transferidos para outro processo pai sem alterar o ciclo de vida deles. **A primeira transição exige uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou parar qualquer coisa.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projetos, o inventário em execução e o build anterior. Mescle o trecho a seguir à configuração existente do daemon; não substitua as definições de autenticação ou de acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ter um caminho curto o suficiente para sockets Unix (o maior socket gerado precisa caber em até 100 bytes). Checkpoints e sockets usam `0600`. A configuração precisa ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Inicie a partir de um artefato de backend selado e verifique a saúde, a prontidão, os PIDs filhos, a participação nos pools e a integridade do runtime registrado da aplicação. Os workers de bootstrap da aplicação usam o adaptador do Omnitron e a instância do Titan instalados na própria aplicação, preservando a identidade de DI de forma independente da árvore de dependências do backend. Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Compilação e selagem {#build-and-seal}

Compile e teste em um checkout separado ou em um diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte precisa estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento completo de dependências de runtime instaladas e o executável atual do Node para uma nova árvore pertencente à conta da instância, reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Os argumentos opcionais `package=compiled-package-directory` selecionam pacotes do workspace compilados explicitamente; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes de selar, em vez de modificar um artefato já instalado.

Use o executável do Node e a CLI do próprio artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto a release candidata quanto a de rollback no armazenamento permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável do Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado de forma transacional em `runtime/state.db`, usando o repositório de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release do launcher fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores concorrentes; o lease de um instalador encerrado pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon tenha sido inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher fica no diretório `runtime/bin` dessa instância e preserva o caminho da instância. Ele segue a release selecionada e usa o Node dessa própria release. Os caminhos normais de inicialização em segundo plano (detached) e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível gera um erro, nunca um fallback implícito para um checkout de código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização enquanto mantém o processo do daemon em execução. Um launcher que encaminha a execução para o runtime selecionado aguarda esse processo e preserva o código de saída dele. A qualificação nativa da CLI cobre inicialização em segundo plano, inicialização instalada em primeiro plano e encaminhamento a partir de outro runtime, incluindo desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o proprietário de execução estiverem parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou proprietário em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um proprietário ativo com aplicações existentes ainda exige recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida de forma durável antes da desativação; o seletor só faz commit após as verificações públicas de prontidão e de identidade das aplicações. Se o coordenador encerrar inesperadamente ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e reconhecer um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do proprietário permanece inalterado. Os diagnósticos administrativos e a recuperação continuam acessíveis pelo launcher estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada se torna o bootstrap de recuperação; uma candidata com falha não pode substituí-la. Um rollback posterior para uma versão legada preserva essa release de gerenciamento capaz de executar a recuperação.

`execution/active-backend.json` continua sendo um recibo de diagnóstico. O banco de dados da instalação é o seletor de inicialização. Não há exclusão automática de releases: mantenha as releases selecionada, de rollback e do launcher, além de todo artefato ainda em uso por um proprietário ou aplicação. Em particular, instalar um backend permanente não realoca um proprietário já em execução do seu artefato original.

## Substitua o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições.
Sempre que houver infraestrutura preservada (incluindo gerações mantidas do gateway de checkouts de projetos), a substituição verifica a adoção **tanto** pela release candidata quanto pela de rollback antes de delegar a um guardian existente e novamente em relação ao checkpoint congelado antes da desativação, distinguindo recusas de contêiner e de nó par por meio de códigos de problema tipados (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`). A ativação repete a validação antes da desativação. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do schema principal exige o plano separado e exato descrito abaixo. Uma substituição também inspeciona o diário de migrações existente por meio do runner Kysera compartilhado do Omnitron antes de abrir a entrada pública. Migrações pendentes, alteradas ou desconhecidas não aprovadas recusam a prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem checksums permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não contorna a verificação de compatibilidade do artefato.

A substituição avança por estas fronteiras:

1. Rejeitar sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drenar chamadas RPC admitidas, operações de propriedade, tarefas do Netron e reconciliação de infraestrutura até suas respectivas respostas.
2. Verificar e instalar os artefatos candidato e de rollback; validar a identidade e as especificações nativas dos contêineres. Capturar a propriedade de projetos, o backoff de novas tentativas, a configuração de monitoramento e as identidades das aplicações em um checkpoint privado.
3. Pausar a coleta periódica de métricas e a avaliação de alertas. Concluir a coleta de quaisquer amostras filhas já solicitadas e persistir o lote aceito. Aguardar a finalização do trabalho de alertas já em andamento. Assim que essas etapas tiverem sucesso, registrar a nova concessão do controlador antes de permitir sua primeira mutação. O proprietário verifica o epoch nas escritas e nas confirmações.
4. Desativar apenas os serviços do backend. O proprietário continua executando as aplicações e capturando logs.
5. Iniciar a release candidata e adotar a infraestrutura existente. Abrir o RPC público e retomar a coleta de métricas assim que a candidata estiver pronta.
6. Verificar a prontidão pública, a identidade do proprietário, o epoch, os PIDs das aplicações, os horários de inicialização e as contagens de reinicialização. Somente então concluir a desativação.

**Se o handoff atingir o tempo limite antes da desativação.** O backend em atendimento retoma a coleta periódica.
Verifique `omnitron --json backend installation` em busca de uma ativação inacabada e
`omnitron --json status` para consultar as gerações do proprietário e das aplicações.
`omnitron --json metrics` mostra a última escrita confirmada, as amostras em fila e
a contagem descartada neste processo.

Um backend em atendimento compilado a partir de `0f4b697b` ou de um descendente informa pelo que estava
esperando ao atingir o prazo limite de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma escrita no banco de dados após o envio de um alerta.
`pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos reportavam um único tempo limite de métricas para todas essas esperas.

Um pool pode substituir um worker após o handoff de acordo com sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, associe o ID do worker no log do proprietário ao seu motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Uma release candidata com falha é interrompida e o artefato anterior é iniciado sob um novo epoch. O rollback não reutiliza uma concessão antiga. Uma falha em comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de tentar adivinhar quais processos encerrar ou reiniciar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e do seu erro; a release candidata verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não é evidência de ausência. Um contêiner anteriormente observado que está ausente, uma identidade ou especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusam a transferência. O handoff não repara a infraestrutura nem torna saudável um serviço com falha.

### Verifique um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam montagens na ordem retornada pelo Docker.
Durante o handoff, a release candidata verifica cada contêiner mantido uma vez. Se a
comparação canônica divergir, a candidata pode comparar o recibo anterior
completo com as mesmas observações na ordem original delas.
Ela não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor usa comparações canônicas. Ele mantém a aprovação
original para recuperação e verifica os recursos novamente ao retornar. Se a evidência
obrigatória estiver ausente, o handoff é interrompido. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução, por si só, não pode comprovar qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário de recuperação privado ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar o registro de propriedade, ele invalida de forma durável o certificado anterior; uma falha de escrita recusa a mutação. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend em repouso lê os registros de proprietário, cadastro de projetos e infraestrutura sem drenar o ingress, provisionar contêineres ou pausar aplicações. Ele publica apenas uma geração estável, sem mutações de execução ou operações de ciclo de vida inacabadas. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Snapshots inalterados não são reescritos. `execution.recovery` reporta `pending`, `ready` ou `unavailable` com o motivo; uma operação pendente não é uma falha de integridade da aplicação.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que falhou a partir de seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado não verificado ou diferente, um cadastro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicações registrado. A adoção de infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão com fencing e usa o mesmo caminho de substituição validado de uma atualização planejada; ela nunca executa novamente a inicialização de aplicações ou migrações.

Uma falha durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo a reinicialização de uma aplicação após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo reportado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação de runtime registra o checkpoint explícito de handoff para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionais direcionados de recuperação e atualização:

- **Reversão de candidato certificado:** se um backend candidato já publicou seu próprio certificado de recuperação antes de uma verificação final de inventário falhar, visualize e aplique a reversão com `omnitron backend recover <checkpoint> --certified-candidate --check` e `--review <sha256>`.
- **Recuperação a frio do estado atual:** após um escritor revisado encerrar sua execução sob uma retenção `unconfirmed`, inspecione `omnitron backend installation --recovery` (`userServiceBinding`) e revise a recuperação com `omnitron backend recover --current-state --check` seguido de `--review <digest>`.
- **Checkpoint do guardian e atualização pré-verificada:** prepare a troca do guardian a partir de um checkpoint de recuperação existente com `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, ou execute uma atualização vinculada a um arquivo de verificação salvo com `omnitron backend upgrade <dist> --from-check <file>`.
- **Relatório de progresso e sincronização local automatizada:** defina `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progresso delimitados por nova linha em stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento local inalterado, use `pnpm exec xec update local-auto --status` e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (ou `pnpm exec xec host-update` para atualizações de host).
- **Compatibilidade de reversão de Studio e Flows:** antes de reverter um controlador para uma versão selada mais antiga, verifique `shared/controller-journal-formats.json` (`studioProviders: 1`) e drene ou aplique fencing nos turnos ativos de equipes do Studio, nas sessões simultâneas de adaptadores e nas transferências de fluxo entre pares; um controlador mais antigo, anterior a um formato de diário, não pode reabrir com segurança registros mais recentes de sala ou de transferência de fluxo.

O diário por si só não instala um supervisor do sistema operacional nem garante recuperação em caso de falha do proprietário/host. O modo não gerenciado ainda exige um operador ou controlador externo para invocar a recuperação após comprovar que o backend não está mais em execução.

## Supervisão independente do SO {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem interromper processos nem carregar serviços do SO. O plano contém a configuração privada do runtime e ambas as definições de serviço. Para um backend em execução, a preparação exige seu certificado de recuperação atual e obtém o ambiente a partir desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando o lease de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca interrompe processos nem ignora a validação de recuperação. A instalação preserva o ambiente preparado durante a pausa, em vez de substituí-lo pelos valores do shell que executa a instalação. Um owner ativo não gerenciado não pode alterar a titularidade de serviços do SO diretamente: conclua um encerramento inicial controlado antes de executar `omnitron service install`. A instalação recusa um backend ou owner em execução em vez de interrompê-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um owner instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador comum de artefatos confere seus bytes selados, a compatibilidade nativa e as capacidades de execução em relação ao backend selecionado. O plano registra ambos os hashes e renderiza cada função a partir do seu próprio executável; a instalação exige os mesmos hashes do owner e do backend selecionado, bem como o mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação ou de esquema de dados: qualifique esses aspectos separadamente, incluindo quaisquer limitações de monitoramento de código-fonte (source-watch).

Após interromper a instância, repita `omnitron service install --prepare` para revisar um owner instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura do plano salvo, a instância, o diretório de execução, o escopo de serviço e as identidades nativas das funções. Ela copia exatamente o ambiente privado salvo, incluindo seus segredos, mesmo quando o shell que executa a preparação não possui as variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de owner ou backend até que uma preparação explícita tenha registrado esses vínculos.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as unidades do systemd estejam inativas sem nenhum job na fila, e verifica novamente as evidências de processos antes de gravar os arquivos ativos. Resultados desconhecidos de consultas ao SO impedem a instalação. Para uma janela planejada do owner, exija primeiro um certificado de recuperação pronto, um guardian pronto sem nenhuma operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes de um handoff terminar.

Para uma janela de manutenção do owner, revise e interrompa cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com o seu digest de revisão. Isso mantém bancos de dados, caches, outros contêineres da stack, a titularidade e as releases selecionadas, enquanto desativa de forma durável a retomada da aplicação e bloqueia (fencing) inicializações de watcher/recuperação. Confirme o encerramento dos processos e cada recibo por nó antes de desligar os serviços nativos do owner. Não substitua isso por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres mantidos por si só não comprovam a segurança da recuperação da aplicação ou do esquema de dados; qualifique separadamente as releases exatas e a recuperação do domínio. Após verificar o novo owner, inicie explicitamente as releases revisadas e verifique sua saúde. Uma reinicialização do backend ou do owner não deve desfazer silenciosamente a parada de manutenção.

O owner é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço daemon existente executa um guardian, que detém a titularidade de todas as gerações do backend. Ele utiliza as mesmas funções de substituição e recuperação certificada que a CLI. As atualizações e recuperações pela CLI são delegadas por meio do seu socket Unix privado, de modo que um sucessor iniciado via shell não consiga escapar da supervisão do SO. A identidade privada de controle do backend selecionado determina o diretório principal da sua instância antes da busca pelo supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do journal certificado e verifica seu diretório de execução. Um guardian recusa a atualização ou recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de saúde do guardian não representa uma operação de operador. Um comando pode reservar admissão enquanto essa inspeção somente leitura é concluída, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um encerramento são recusados. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado posteriormente, e `operationPending` inclui o comando reservado. A correção reside no guardian: substituir apenas o backend não consegue atualizar o comportamento de admissão de um guardian mais antigo.

Antes de aceitar o owner gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo pai guardian e, no Linux, cgroups separados para owner e backend. Sinalizadores de configuração ou de ambiente, por si só, não conseguem estabelecer o isolamento. Os pontos de entrada dos serviços verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardian; o owner e os processos das aplicações permanecem em seu serviço separado.

Se um backend cair, o guardian o restaura apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardian cair, o SO o reinicia e as mesmas verificações de titularidade se aplicam. As novas tentativas de recuperação usam backoff limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardian mesmo enquanto o backend está indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend em execução e não verificado nunca é duplicado ou encerrado automaticamente.

O serviço do owner deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, de modo que um novo owner não pode presumir que todos os processos do seu antecessor desapareceram. Um recibo durável distingue entre encerramento limpo, uma nova inicialização do host e titularidade incerta. Reconcilie os processos sobreviventes antes da recuperação do owner; alterar apenas o recibo não constitui reconciliação. O comando normal `omnitron down` interrompe ambos os serviços e as aplicações, e `omnitron up` os inicia novamente. Reinicializações do SO restritas ao backend mantêm as aplicações em execução quando um checkpoint certificado está disponível.

Para o escopo de sistema, faça a preparação como o proprietário não root da instância usando `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador que instale os arquivos de unidade revisados nos caminhos informados. As unidades de sistema especificam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para as diretivas de ambiente da unidade. O registro privado de supervisão mantém os valores necessários do ambiente do runtime; as definições de unidade carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém a titularidade dos seus processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** mantêm o owner, os PIDs das aplicações e os vínculos de dependências do runtime. A substituição do próprio owner ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas desse nó. Antes de interromper qualquer coisa, valide seus leitores de bootstrap da aplicação, a saúde operacional, as permissões do socket privado, a identidade do supervisor nativo e o ambiente salvo. Salve a configuração antiga, as definições de unidade, os registros de projeto e backups online do SQLite; prepare as novas unidades de owner/backend e um procedimento concreto de reversão (rollback) ao lado da instalação em execução.

Uma substituição do owner também exige verificações de recuperação a frio da aplicação em ambas as direções. Execute a admissão comum de releases em relação aos registros de projeto reais, às entradas de configuração e aos arquivos selecionados tanto para o candidato quanto para o rollback. O handle de inicialização mantido por uma aplicação em execução não comprova que um novo owner conseguirá carregar sua release após a alteração dessas entradas. Verificações bem-sucedidas de handoff do backend, por si só, não qualificam essa recuperação. Resolva desvios de declaração antes da janela; não ignore a verificação de digest durante a recuperação.

Os processos filhos e pools de bootstrap usam o `cwd` declarado da aplicação, recorrendo ao diretório do projeto como alternativa. Arquivos persistentes pertencem a esse local ou a um diretório de dados explicitamente configurado, nunca ao runtime selado do owner. Valide esse limite com processos filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta, o diretório principal e os vínculos de dependências de aplicação da instância existente. Migrar uma instalação legada pertencente a root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e o acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por um administrador de uma instância existente pertencente a root deve preservar explicitamente essa identidade e os caminhos privados de controle; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desative o monitoramento de arquivos, interrompa as aplicações de forma graciosa, verifique se seus processos foram encerrados e, então, desative o daemon antigo. Ative a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o owner antes do backend. Confirme o inventário original de aplicações, a saúde operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de prosseguir para outro nó.

Planeje a inicialização dos processos e a prontidão de domínio separadamente. Um processador de streams pode estar online enquanto reconstrói uma janela de observação completa; uma conexão saudável ou um PID em execução não são evidência de que suas saídas estejam utilizáveis. Defina a margem de aceitação com base nos requisitos reais de dados da carga de trabalho, na latência de inicialização e na cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto completo no limite. Um tempo limite genérico de saúde de quatro minutos forçaria um rollback desnecessário e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro obsoleto quando a saúde do domínio for o verdadeiro bloqueio. Preserve o resultado original de saúde e retenha as saídas dependentes até que ele seja aprovado. Nunca simule completude, reproduza novamente uma previsão perdida ou reinicie repetidamente um coletor saudável para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação de rollback. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão dos dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

O rollback restaura a titularidade dos serviços, a configuração e o runtime mantido. Ele deve primeiro comprovar que o novo owner e seus processos de aplicação foram encerrados. Mantenha os logs recém-gravados, as confirmações de replicação e os dados da aplicação: não restaure um snapshot do SQLite anterior à transição por cima deles. Preserve o runtime e os journals de execução da transição que falhou para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio do seu runtime selecionado, do processo pai guardian nativo e dos cgroups separados de owner e backend. Uma seleção obsoleta ou um processo incompatível são recusados. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de interromper ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os bundles de framework que ainda forem referenciados pelas aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera
sua operação de schema. A verificação de compatibilidade compartilhada usada pela
seleção a frio e pela substituição de backend admite essa alteração somente quando
todos os arquivos e pastas de migração permanecem inalterados e a sintaxe executável
do registro é idêntica após a remoção dessas propriedades literais de checksum.
Nomes, ordem, vínculos `up`/`down` importados e referências a migrações SQL devem
permanecer inalterados. Entradas dinâmicas, corpos alterados, hooks, instruções
extras e a substituição de um checksum já declarado são recusados. A inspeção
analisa sintaticamente os registros sem importá-los nem executar código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A CLI
candidata explica essa limitação antes de drenar qualquer coisa. Use a
[transição existente do guardian](#updating-the-guardian) para instalar um guardian
com `migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário
de execução e os processos da aplicação. Em seguida, repita `backend upgrade --check`
e a transição revisada do backend. Isso não exige a substituição do proprietário;
outras alterações de capacidade do proprietário continuam sendo uma operação de
manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa
verificação de compatibilidade. Checksums nulos históricos permanecem desconhecidos,
incluindo seus horários originais de execução. O rollback para um registro mais
antigo pode remover declarações de checksum, mas nunca remove checksums registrados
do banco de dados. Esse runtime mais antigo pode não conseguir verificar essas
declarações; ele não deve ser reportado como uma nova prova de integridade.
Alterações de SQL/schema ainda exigem o plano de schema separado descrito abaixo.

## Expansão compatível de schema {#compatible-schema-expansion}

Alterações de schema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo lock consultivo do Kysera usado pelas migrações normais do Omnitron.

Se o launcher ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar um artefato por si só não o seleciona nem atualiza o launcher em execução. Após a ativação bem-sucedida do backend, o launcher estável usa a release selecionada.

Antes de preparar, ative uma ponte de compatibilidade que dê suporte ao protocolo de expansão de schema 1 mantendo o registro de migrações existente. Para serviços independentes, atualize o guardian para uma release que reconheça planos de schema. Ambas as etapas preservam o proprietário de execução e os processos da aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo nem executá-lo como backend. A partir do Omnitron 0.4.13, ela usa a mesma revisão recente de propriedade da transferência de backend: um backup conhecido e de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. Aplicar o schema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do schema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário mantido. Ele não contém nenhuma senha de banco de dados. Apenas migrações explicitamente declaradas como expansões retrocompatíveis na política revisada do candidato se qualificam. Apenas um novo nome de arquivo não é suficiente. A política publicada da versão 0.4.13 abrange resultados de recibos de replicação, histórico de métricas, leases de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração down destrutiva para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de rollback mantido em relação ao schema expandido e à sua projeção pública de DTO.

O comando de aplicação verifica novamente a instância ativa e a seleção. Ele publica de forma durável o recibo de compatibilidade exato **antes** de executar a DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de lock no banco de dados é limitada a cinco segundos por lock e instruções individuais a sessenta segundos; um banco de dados bloqueado produz um erro, não uma espera ilimitada pelo schema. Uma interrupção do coordenador pode deixar um plano aprovado: execute novamente o mesmo comando `apply`. Adições confirmadas são reconhecidas pelos seus checksums registrados e não são reexecutadas. Alterações de histórico não relacionadas, divergências, definições ausentes ou um banco de dados diferente interrompem a operação.

O diário do daemon agora armazena novos checksums de conteúdo por meio da coluna de checksum anulável do Kysera. Nomes existentes, timestamps e checksums legados desconhecidos permanecem inalterados; isso não atesta código-fonte antigo retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu lock existente. O diário implantado e a identidade do lock são mantidos.

Um runtime de compatibilidade aceita um histórico de migrações futuras somente quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos originais de migração, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio depois que uma migração é confirmada, mas o coordenador é encerrado antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações que não lhe pertencem.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona a
migração PostgreSQL `018_host_storage_alert` no master e a migração
`002_host_storage_alert` nos nós SQLite. Antes da expansão, execute um backend
compatível capaz de distinguir alertas gerados localmente de eventos recebidos de
um nó autenticado. O Omnitron verifica o escritor mantido e o corpo exato da
migração. Um evento anterior cuja origem não pode ser estabelecida permanece no
histórico como não verificado. O master vincula o novo schema aos dois runtimes
selados em seu recibo local. Um nó SQLite aplica sua migração na inicialização e
pode retornar a esse backend compatível com seu histórico local intacto.
[Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte mantida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O schema permanece expandido. Tanto o upgrade quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambas as releases seladas enquanto o rollback continuar sendo necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário de rollback original permanece fixado; um candidato corrigido deve manter a árvore completa de migrações de master e de nós do destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicados. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir de forma independente um backend mais antigo mesmo quando seu schema SQL é compatível.

Após um rollback em nível de aplicação, o schema aditivo já pode estar confirmado.
Para um candidato corrigido com **definições de migração idênticas**, prepare um novo
vínculo a partir do plano aplicado e mantido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de
dados, a ordem do registro, os corpos das migrações, os checksums e o histórico
completo de execução. Ela mantém a linha de base original; checksums legados
desconhecidos permanecem desconhecidos. Aplicar o novo vínculo adquire o mesmo
lock de migração e não executa nenhuma DDL quando a expansão revisada já está
concluída. Um plano inacabado deve ser retomado primeiro; uma nova migração,
um histórico alterado ou um runtime de rollback externo são recusados. O plano e
o recibo originais permanecem disponíveis para auditoria e rollback.

Atualmente, este fluxo de trabalho abrange expansões PostgreSQL do master. Transições SQLite locais de nós, alterações destrutivas de schema, mudanças de ordem e edições em corpos de migrações implantadas exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de schema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

`omnitron backend guardian` gerencia o guardian de forma independente da seleção de backend e do owner de execução. Para serviços de usuário compatíveis e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, não o subdiretório
`packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o
instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime.
O rollback revisado usa o artefato registrado de cada papel quando essas releases diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e
verifica novamente o backend selecionado, o owner, o inventário, as operações pendentes, a unidade nativa
e o limite de parada do Linux sem iniciar a transição. Revise `phase: prepared`
e `checked: true` antes da aprovação. Um plano concluído retorna seu recibo anterior
com `checked: false`, o que não constitui uma nova verificação de prontidão. A aplicação executa as
verificações novamente sob o lease de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o launcher instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do owner e das aplicações, e salva um plano privado. Ela não interrompe serviços. O registro contém a configuração de supervisão e a unidade originais para recuperação; não publique seu conteúdo.

O backend ativo fornece o caminho do seu socket público por meio do seu
serviço de controle privado autenticado. Ler essa configuração não requer um certificado
de recuperação. Com `backupHandoffProtocol: 1`, o plano também registra as tentativas
exatas de backup de propriedade local que a transição pode cancelar. A preparação e o
`--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos e operações
sem propriedade local confirmada permanecem como bloqueadores.

A aplicação repassa as referências revisadas ao handoff comum de backend. Antes de
preparar e novamente em relação ao checkpoint congelado antes de desativar o guardian
antigo, a transição revalida o artefato do backend selecionado e o contrato de
adoção. Uma tentativa
que já terminou é observada sem reexecução; uma tentativa ativa nova ou alterada
exige um novo plano. Após drenar os backups aprovados, o backend obtém seu
checkpoint estrito e registra uma intenção de ativação. Somente então o Omnitron interrompe
o job nativo do SO do guardian, substitui sua unidade e sua configuração privada, e
inicia o novo guardian. A release existente do backend é restaurada com uma nova
época de controlador. Os processos do owner e das aplicações permanecem em seu job
separado. As requisições da CLI e do Console ficam pausadas enquanto o controle do backend é restaurado.

Se a resposta de preparação for perdida, o plano permanece em `preparing` com um
`prepareBinding` SHA-256 persistido que fixa o ID do plano, o hash do runtime, o PID, a revisão da seleção,
a concessão do controlador e os digests de configuração (limpo ao abortar). Continuar o
mesmo plano exige observar o ticket original do controlador e o vínculo correspondente; o processo
nunca repete uma preparação não confirmada nem infere sucesso a partir de uma resposta
ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação
somente leitura recusar um inventário alterado antes da desativação, prepare um novo plano e revise seu
novo PID e as evidências do inventário. Preserve o recibo antigo. Uma alteração após o
início da transição exige a inspeção da sua fase e do seu checkpoint originais.

O plano pode ser retomado: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para ver o estado atual. Para retornar a um guardian anterior, prepare um novo plano para o runtime selado retido correspondente. Nenhuma migração de banco de dados é realizada, e as verificações de compatibilidade do backend candidato permanecem em vigor.

A substituição do guardian é compatível com serviços launchd/systemd de usuário e serviços de
sistema Linux qualificados pertencentes ao root com uma unidade carregada que possa ser interrompida de forma independente. Para o escopo de sistema,
a preparação verifica a unidade instalada, seu executável, a propagação de parada, os hooks
e os drop-ins. A aplicação verifica novamente essas propriedades e preserva a conta,
o ambiente e o diretório de trabalho da unidade. Prepare e revise um plano de guardian separado
para instalações anteriores ao handoff com fencing da frota. A atualização do runtime do owner de execução ainda exige uma janela de manutenção das aplicações.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend
registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo
e os PIDs esperados/observados separadamente do estado congelado ou ambíguo do grupo.
Uma inspeção de saúde pode iniciar brevemente outro processo no grupo raiz.
Durante a preparação, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas
quando ambos os processos originais estão presentes. Ele verifica os mesmos tempos de vida dos processos
e aceita o plano somente após a saída do processo extra. Se a recusa persistir,
inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um
estado ambíguo do grupo falha na inspeção. A revisão e a aplicação verificam o escopo atual
imediatamente, incluindo a verificação antes de interromper a unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode repetir um PID
durante uma leitura. O leitor normaliza a ordenação e as entradas repetidas enquanto mantém
a rejeição estrita de processos adicionais ou ausentes. Os tempos de vida dos processos, as identidades
dos executáveis e a associação ao cgroup são verificados duas vezes de forma independente; a normalização
não dispensa essas verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma vez após 250 ms. Isso
evita amostrar repetidamente uma drenagem curta de métricas na mesma fase de um período
compartilhado de cinco segundos. Um owner ocupado nunca é certificado: a geração do controlador,
as operações em andamento e a revisão de propriedade ainda precisam concordar. Um estado
persistentemente ocupado permanece em `pending`, e interromper o monitor cancela a nova tentativa agendada.

## Limites de encerramento do owner {#owner-shutdown-boundaries}

A atualização do owner é uma operação de manutenção separada de um handoff de backend.
Drene as aplicações por meio do serviço de controle privado do owner, verifique se os PIDs delas
foram encerrados, solicite o encerramento gracioso do owner e aguarde seu recibo limpo
e durável antes de descarregar ou substituir o serviço nativo. Um timeout representa uma falha na
transição; não inicie um segundo owner nem avance para o próximo host.

Novas unidades systemd do owner usam `SendSIGKILL=no`, mantendo seu cgroup e
`Restart=no`. Um timeout de parada deixa processos não resolvidos para recuperação explícita;
isso não autoriza o encerramento forçado. Unidades existentes já instaladas mantêm suas configurações
antigas até uma atualização revisada da unidade. O launchd mantém o timeout finito do SO:
conclua o encerramento gracioso privado antes de descarregar seu job, em vez de
definir um timeout infinito de encerramento do sistema.

O owner registra as etapas de encerramento (`watchers`, `applications`, `processes`, `state`,
`logs`, `rpc`, `storage`, `complete`). Erros ao interromper aplicações não ignoram a tentativa
final de encerramento do gerenciador de processos. Qualquer falha nas etapas de parada de aplicação, drenagem do gerenciador,
encerramento ou persistência impede a emissão de um recibo limpo; chamadas repetidas de encerramento
mantêm esse resultado com falha. Os tempos de vida nativos dos PIDs e os grupos de processos vazios ainda precisam
ser verificados de forma independente. A operação pública `stopAll` de aplicações deixa o gerenciador utilizável;
somente o owner/ciclo de vida executa seu encerramento terminal. Preserve um recibo não limpo e o journal nativo. A recuperação exige
comprovação sobre o tempo de vida registrado do owner, o inventário de aplicações interrompidas e os grupos
de processos vazios do SO; alterar um recibo por si só nunca é prova. Mantenha essas evidências
e o recibo original ao registrar uma reconciliação explícita.

A reconciliação explícita após falha inesperada oferece suporte ao launchd no macOS e aos serviços
de sistema systemd no Linux. A CLI sela a observação nativa antes de uma drenagem
aprovada separadamente e, em seguida, verifica-a novamente antes de emitir uma confirmação de uso único.
A preparação exige que todas as identidades registradas de owners anteriores tenham comprovação de encerramento
e que não exista um socket ativo do owner. Um backend/guardian remanescente e seu socket permanecem no
inventário selado; eles não impedem a preparação de um plano revisável. Eles devem
ser interrompidos, junto com todos os processos e sockets de aplicações registrados, antes
da confirmação. A preparação nunca autoriza uma drenagem nem inicia um novo owner.
O owner substituto verifica as mesmas evidências sob um bloqueio de kernel de descritor
herdado (`lockf` no macOS, `flock` no Linux). A saída do processo auxiliar mantém o bloqueio retido
pelo Node; a morte do processo o libera sem excluir arquivos de bloqueio obsoletos. O recibo
não limpo original permanece intacto, e um registro durável de consumo impede o replay
caso a publicação da confirmação seja interrompida.

No macOS, as evidências vinculam o domínio do launchd e o UUID da sessão de boot, as identidades de criação dos PIDs,
os descendentes observados, os grupos de processos retidos e os sockets Unix do diretório de execução.
Isso inclui workers que não são Node. As fences de host e de tempo de vida do processo compartilham o
`kern.bootsessionuuid` estável; a alteração do texto legado `kern.boottime` nunca é evidência de uma
reinicialização. Um recibo legado sujo é preservado e só pode ser vinculado ao UUID atual
por meio de reconciliação explícita selada. Recibos legados de encerramento limpo permanecem
válidos para a inicialização comum; a montagem de logs mantém escritores legados ativos que não podem ser comparados.
Os registros de criação de processos são coletados em UTC por meio de um contrato de identidade compartilhado para recuperação
de logs, evidências nativas do owner e coordenação de rollout. Uma identidade legada em horário local
permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário do observador
não comprova a morte do processo nem libera uma fence de atualização. Novos planos de recuperação no macOS
usam o protocolo 2, de modo que ferramentas de recuperação anteriores os recusam em vez de interpretar mal
a identidade UTC. Use a ferramenta de recuperação e o owner atuais para esse tipo de plano; um
owner legado exige um procedimento de recuperação compatível revisado separadamente.
Os journals de rollout mantêm um campo legado nulo de criação ao lado do tempo de vida canônico
para que backends mais antigos mantenham de forma conservadora um escritor ativo durante o rollback.
Diferentemente dos cgroups do Linux, os grupos de processos não conseguem revelar
um processo não registrado que se desanexou e foi readotado por outro processo pai antes da observação. Forneça o
conjunto completo registrado e audite a drenagem de forma independente; observações nativas
incompletas recusam a recuperação. A recuperação nunca envia sinais a processos nem adota seus
handles. Consulte o [procedimento de recuperação pela CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unidade launchd gerada pelo Omnitron atual mantém o stdout estruturado junto
com o stderr; o systemd usa o journal nativo. Consulte
[journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals)
para ver os caminhos e os limites de retenção. Unidades launchd geradas anteriormente ainda podem
conter `StandardOutPath=/dev/null`.

Para uma correção restrita a logs, mantenha exatamente o mesmo runtime do owner, executável Node,
argumentos, ambiente e política de reinicialização. Faça backup da unidade instalada e altere
apenas seu destino de stdout. Prepare o rollback antes de descarregar o job:
alterar apenas um plist no disco não corrige o stdout do owner ativo.
Interrompa o backend e o owner de forma graciosa, verifique o recibo de encerramento limpo do owner,
recarregue o job corrigido e, em seguida, restaure o backend e o inventário exato de
aplicações. Confirme se novos registros JSON e mensagens de stderr chegam ao destino. Se a inicialização
ou a saúde das aplicações falhar, interrompa graciosamente os jobs candidatos e recarregue a
unidade salva com o mesmo runtime fixado. Preserve os bancos de dados e os dados de experimentos;
não restaure um snapshot desatualizado de banco de dados sobre novas gravações. Um encerramento incerto
do owner exige reconciliação, não a inicialização automática de um segundo owner.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após o rompimento de um socket privado. Cada conexão verifica novamente a propriedade e as permissões do socket e, em seguida, confirma a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com prazo de quatro segundos por requisição; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambas são resolvidas após o sucesso da operação correspondente.

Requisições de observação concorrentes compartilham a mesma operação pendente. A ativação do replay aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente apenas porque uma sondagem periódica já está em execução. Uma falha de escrita ou de confirmação ainda deixa registros no journal do proprietário e gera o diagnóstico de entrega; a conclusão de uma observação, por si só, não comprova entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP da frota se reconectam na próxima chamada após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` permanecem utilizáveis: cada chamada resolve o serviço em relação à conexão atual. Netron continua responsável por descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Entidades principais distintas ou conexões com propriedade independente exigem instâncias separadas do Netron com IDs únicos.

Os handshakes do transporte binário têm tempo de vida limitado. A desconexão rejeita imediatamente uma conexão inacabada; interromper o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia de uma conexão anterior não pode excluir o novo peer com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Trata-se de um resultado desconhecido, não de um timeout de requisição. **Ela nunca é reenviada automaticamente:** a ausência de resposta não comprova que uma mutação não tenha sido confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve despachá-la novamente. Streams ao vivo e referências pertencentes à conexão antiga precisam ser reabertos pelo consumidor.

Durante um handoff ordenado, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho já admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals/outboxes retêm os IDs originais até que o commit no banco de dados seja confirmado, permitindo o replay seguro de confirmações perdidas. Consulte [captura, persistência e replay](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ao vivo e manipuladores de eventos arbitrários não adquirem entrega durável por meio de uma reconexão de transporte.

Atualize os consumidores de longa duração para este cliente antes de depender da substituição do backend. Atualizar o backend não substitui código de cliente já carregado em outro processo; consumidores mais antigos que mantêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe a versão dessa dependência de forma independente do backend, especialmente em aplicações com verificações registradas de integridade em tempo de execução.

## Sondagens de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos de socket Unix antigos antes de considerar a remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita o encerramento imediato antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da escrita. Um encerramento esperado antes do handshake é um evento de depuração; uma falha de escrita em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de escrita do transporte: uma falha em uma RPC de aplicação exige sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem configurações resolvidas e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| É necessário obter status somente leitura enquanto o RPC público está indisponível | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` relata a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não saiu de operação | `omnitron backend abort /absolute/private/handoff-ID.json` retoma o backend original |
| Backend retirado de operação ou candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| Sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, reconhece esse processo existente |
| Retenção em `prepared` de usuário gerenciado no macOS após a origem restaurada publicar `ready` e encerrar | `omnitron --json backend recover --certified-source --check` e, em seguida, `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação da mesma release |
| Marcador do backend pertence a um processo ativo não relacionado ou ao backend original ativo | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não saiu de operação |
| Proprietário morreu, inventário mudou ou checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| Commit do journal está incerto | A recuperação lê a concessão durável antes de preparar outra época |

Checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reutilizados após alterações não relacionadas de configuração ou de aplicações.

Em instalações gerenciadas de usuário no macOS nas quais o backend anterior encerrou enquanto o
proprietário permaneceu em `prepared`, a recuperação de origem preparada exige um guardião de
substituição que anuncie `preparedSourceRecoveryProtocol: 1`. A substituição do guardião
verifica tanto o PID encerrado quanto a supervisão descarregada do launchd entre `bootout`
e `bootstrap`, e registra `started` antes de `bootstrap` para que a retomada de uma
etapa interrompida nunca emita chamadas duplicadas de `bootout` ou `bootstrap`. Sob uma
retenção durável, o guardião cancela apenas o tíquete original exato ainda não confirmado e
solicita um único tíquete substituto com seu `controllerId` persistido, em vez de
repetir uma confirmação perdida.

Ao verificar a infraestrutura recuperada em um handoff `preparedSource`, uma sondagem de
integridade congelada do Docker com timeout (`exitCode: -1`) pode ser substituída por uma sondagem
posterior aprovada (`exitCode: 0`) apenas para o mesmo ID de contêiner, `startedAt`,
estado em execução/saudável e timestamps estritamente crescentes. `omnitron backend
installation --recovery` separa verificações de ambiente das verificações de gravador e
relata categorias exatas de `stateMismatch` (`readiness`, `probe-identity`,
`probe-time`, `state` ou `missing`). Durante a continuação `--certified-source`,
a rotação do pool de workers é permitida apenas quando a composição de aplicações, as gerações,
os observadores e a contagem de workers correspondem e a adoção da infraestrutura nativa é reverificada.

## Diagnósticos e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` relata o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueios. A ausência de conexão com o proprietário torna desconhecido o estado das aplicações. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` relata `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos fica indisponível mesmo antes do retorno de uma requisição com falha. `omnitron backend status` usa o endpoint independente de status de controle se não for possível ler o inventário de aplicações. Configurações do Console → Geral exibe as mesmas informações de conexão e o PID do guardião de supervisão independente; sua barra de status rotula as contagens retidas de aplicações como desatualizadas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, sondagens rotineiras de status e
verificações de handoff trocam identidades de processo, integridade e cursores de eventos. Uma requisição
pela saída recente de uma aplicação lê o trecho final sob demanda. Durante uma atualização
gradual, um peer mais antigo continua usando o inventário completo. O comando comum
`omnitron logs` continua lendo os registros capturados, incluindo o histórico retido.

O buffer limitado de observações ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário/backend capturam registros completos das aplicações em um journal SQLite privado e, em seguida, confirmam os IDs e o conteúdo exatos apenas após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não corrige esse problema. Observações ao vivo não confirmadas podem passar por replay após a substituição, e o transbordamento do buffer permanece um diagnóstico visível. Use o [status de ingestão](./observability.md#interpreting-diagnostics) e os recibos de replicação para avaliar a entrega durável de forma independente do buffer ao vivo.

Os papéis humanos de visualizador, operador e administrador, além da identidade explícita de observador da malha, podem ler o status do backend. A ativação de artefatos exige o socket Unix local de administrador. Administradores HTTP não conseguem obter esse endereço privado de controle. Netron aplica a política de método para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta autenticada em HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local de aplicações permanece no proprietário. Os transportes públicos do backend se reconectam durante uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório isolado de estado do daemon para testes ou para uma instância configurada separadamente. Os contêineres do Console têm um nome e um rótulo de propriedade específicos da instância; a instância padrão mantém `omnitron-nginx`. Um contêiner legado precisa comprovar propriedade por meio de seu ponto de montagem de configuração antes de poder ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Caminhos de aplicações e infraestrutura de stack não são remapeados; ainda são necessários listeners distintos e configurações separadas de infraestrutura. Não altere a variável `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador independente pode distribuir e ativar um backend do Omnitron em até
128 servidores Linux remotos registrados com supervisão systemd independente. Todos
os alvos devem ter uma chave de host SSH fixada, um proprietário de execução saudável
e um guardian anunciando `kernelHandoff@1`. O controlador atualiza os servidores na
ordem solicitada e verifica cada handoff antes de contatar o próximo servidor para a
ativação. Os processos das aplicações permanecem com seu proprietário atual.

O planejamento da frota executa o `backend upgrade --check` padrão do candidato
em cada nó. Portanto, a CLI, o Console e uma atualização local usam os mesmos
contratos do proprietário, o mesmo escopo atestado de banco de dados e as mesmas
regras de compatibilidade de migração. Um worker independente verifica seu
registro SQLite; um controlador ou worker inscrito também verifica o registro
PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de
verificá-los. Mudanças reais de esquema ainda exigem a transição separada de
banco de dados; a frota não aplica migrações nem ignora uma recusa do guardian.
O supervisor revalida o candidato e as identidades ativas ao aplicar o plano
revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da
janela de manutenção. Execute a fixture do repositório em um host nativo isolado
ou use o fluxo de trabalho **Qualify a managed backend handoff** com os commits
completos em execução e candidato e a versão exata do Node de destino. A publicação
no GitHub e no npm não é obrigatória para a qualificação a partir de fontes locais
verificadas. O resultado deve identificar exatamente os artefatos e papéis de
runtime testados; um teste apenas em contêiner não qualifica a supervisão nativa
de serviços. O teste inicia uma aplicação, troca o guardian, verifica a identidade
do proprietário e exercita uma atualização e reversão de backend enquanto confere
as requisições e os logs da aplicação.
O cenário nativo completo atualiza o guardian primeiro e, em seguida, verifica a
troca e a reversão de backend sob esse guardian, a recuperação após falha e a
reversão do guardian com um coordenador interrompido. O cenário separado
`--backend-only` mantém deliberadamente o guardian original e qualifica apenas
essa operação mais restrita.

A mesma fixture nativa também qualifica uma troca do proprietário de execução
com `--owner-roundtrip`. Ela verifica que o escopo revisado contém exatamente
sua aplicação privada de contador e nenhum contêiner próprio e, em seguida, usa a
parada padrão da stack vinculada ao digest. A mesma operação funciona com o
backend antigo mantido e o candidato; essa fixture não qualifica a extensão
separada de retenção de infraestrutura. Ela confirma o encerramento limpo do
proprietário antigo, seleciona o candidato pela CLI pública e reinicia serviços
exclusivos de teste do sistema operacional. A stack deve permanecer parada até
uma inicialização explícita. A fixture repete a sequência para a reversão,
compara exatamente o journal de migração existente e verifica se todo processo
de teste registrado foi encerrado. O journal do produtor é comparado com as
linhas duráveis de log no SQLite ao longo de ambas as trocas de proprietário:
os carimbos de data/hora e o texto multilinha devem coincidir, sem perdas nem
duplicatas. Cada serviço privado de proprietário/guardian no Linux é limitado a
2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Esse cenário exige uma pausa da aplicação em uma instalação real; um handoff de
backend bem-sucedido não qualifica a troca do proprietário.

O proprietário de execução, o guardian e o backend em execução podem usar três
runtimes diferentes. Observe cada papel de forma independente e qualifique a
combinação exata com `--initial-guardian` e `--initial-backend`; ambos assumem o
artefato do proprietário por padrão quando omitidos. A reversão restaura cada
papel original. Por exemplo, a partir da raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma stack de desenvolvimento e uma release fixada da aplicação
pela mesma troca do proprietário, adicione
`--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>`
ao comando. Obtenha o SHA da release revisada da aplicação. Antes de criar os
serviços, a fixture verifica o nome do pacote instalado, o carimbo de build limpo
e o commit. O resultado registra o commit do framework da aplicação junto ao
commit e ao hash do artefato do proprietário de execução. Isso oferece suporte a
um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e para sua versão
exata do Node. A fixture usa dados privados da aplicação e tarefas exclusivas
do launchd/systemd. O Linux exige permissão para criar seus serviços isolados de
sistema. A qualificação nativa no GitHub inclui troca e reversão do proprietário
com as versões anterior e candidata selecionadas; um proprietário em execução
versionado separadamente ainda precisa ter sua combinação exata de papéis
verificada antes da ativação.

Para um projeto que precisa de um controlador MASTER, use a mesma fixture com
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`.
Esse é um modo separado de `--owner-roundtrip` e `--backend-only`. O arquivo JSON
deve pertencer ao usuário atual, ser um arquivo regular, ter permissão 0600 e
conter valores explícitos de `port` e `httpPort`. Prepare um banco de dados
PostgreSQL em loopback separado e passe sua URL em `OMNITRON_DATABASE_URL`. O
cenário exporta `managedMasterScenario(context)`, usa `context.createClient()`
para os serviços públicos, registra os PIDs filhos com `context.track(...)` e
retorna `{ success: true }` somente depois que suas asserções forem aprovadas.
A fixture comum controla o ciclo de vida e a limpeza nativos de
proprietário/guardian; o cenário não deve iniciar outro daemon anônimo nem
duplicar migrações. As fixtures externas de banco de dados/armazenamento
continuam sob responsabilidade do chamador. Um `DOCKER_HOST` Unix explícito é
encaminhado ao runtime nativo com os seletores concorrentes de contexto/TLS do
Docker limpos.

Os arquivos de unidade do sistema operacional da fixture são criados de modo
exclusivo e rastreados por identidade, conteúdo e permissões. Um plano
verificado do guardian autoriza apenas a troca exata prevista; a rotina de
limpeza rejeita qualquer arquivo trocado. Isso protege serviços não relacionados
mesmo quando a configuração inicial ou a transição é interrompida. Essas são
ferramentas isoladas de qualificação, não um caminho alternativo de ativação em
produção.

Uma sondagem de disponibilidade com falha registra sua fase de transição, os
resultados e durações separados de HTTP e RPC do proprietário, as identidades de
processo retornadas e o atraso do event loop do observador. Inspecione
`availability-probe-failed` na saída da execução e `probe-failures.jsonl` no
diretório retido da fixture. A aplicação também relata gravações lentas da
evidência de log esperada pela fixture. `availability-final` e o arquivo retido
`availability-summary.json` preservam as contagens de sondagens mesmo quando uma
fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e
erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180
segundos inclui a verificação completa do artefato. Uma falha de processo filho
é relatada imediatamente em vez de ser tentada novamente como prontidão. Os
prazos das sondagens HTTP e RPC permanecem inalterados. Uma falha de
disponibilidade ainda reprova a qualificação mesmo quando as transições de ciclo
de vida são bem-sucedidas; a retenção completa de logs é uma verificação
separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a
instalação única. O handoff de frota começa somente depois que o guardian
oferece suporte ao protocolo. O primeiro runtime de gerenciamento deve ser
instalado por um caminho nativo qualificado separadamente, em vez de solicitar
a um guardian mais antigo que execute um handoff de frota sem suporte.

### Publique o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux
distinta e cada versão exata do Node na frota. Importe os diretórios selados
com a conta de daemon do controlador. Um pipeline de release pode executar essa
etapa uma vez por variante. Vários servidores podem reutilizar um único build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a
versão do Node, o SHA-256 do runtime, o SHA-256 do arquivo compactado e a
contagem de bytes. Uma importação repetida do mesmo build é segura. Um runtime
diferente para o mesmo commit e destino exige resolver a discrepância de build.
O publicador pode aceitar outras arquiteturas sem executar o binário do Node
contido no pacote. Somente o publicador local pode fornecer caminhos do sistema
de arquivos.

O nó receptor valida as entradas do pacote antes da extração e restaura as
permissões de cada arquivo regular validado antes de verificar o hash do runtime
selado. Os bits de execução permanecem idênticos mesmo quando o serviço usa
`umask 077`; o receptor não altera a máscara de todo o processo. Bits de modo
especiais, entradas graváveis por grupo ou outros usuários, links fora da
estrutura validada do pacote e alterações de propriedade são recusados. A
distribuição não altera o runtime selecionado nem inicia um backend.

### Distribua, revise e ative {#distribute-review-and-activate}

Para um canary seguido de produção, informe o commit real de 40 caracteres e os
nomes dos nós registrados. Sem argumentos de nó, o controlador seleciona todos
os nós remotos registrados em ordem de nome. O controlador local tem seu próprio
procedimento de handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para um lote qualificado em uma janela agendada, a distribuição, a qualificação
e a ativação podem ser solicitadas em um único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Com `--stage`, o controlador associa cada runtime em execução a uma variante
exata do catálogo, transfere-a pela conexão SSH inscrita e solicita que a
instalação receptora a verifique e armazene. A etapa de stage preserva a seleção
ativa. Omita `--stage` para inspecionar builds já instalados por meio de
`omnitron backend install <runtime>`. Um único alvo bloqueado impede a ativação
de todo o plano. Um plano bem-sucedido registra exatamente o artefato de
reversão, o candidato, a revisão da seleção atual, o PID do backend, o
proprietário e o inventário de aplicações. Ele também vincula o digest da
configuração efetiva e os IDs e revisões exatos das operações de backup. A CLI e
o Console exibem essas permissões de cancelamento antes da aplicação; os
arquivos de backup concluídos são retidos.

No Console, abra **Nós → Atualizações gerenciadas de backend → Planejar atualização**.
Escolha um commit do catálogo e selecione os servidores na ordem de canary, ou
escolha explicitamente **Todos os nós remotos registrados**. Uma seleção vazia
não autoriza toda a frota. Ative **Preparar a partir do catálogo do controlador**
se a distribuição for necessária. Revise os resultados por servidor e escolha
**Aplicar plano revisado**. O parâmetro `?rollout=<plan-id>` na URL de Nós e o
comando `fleet rollout status <plan-id>` referem-se à mesma operação persistida.
A CLI e o Console exibem o estado geral do lote e o resultado de cada alvo. Se a
preparação for bloqueada, inspecione o alvo afetado no Console ou seu campo
`data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O
motivo descreve a verificação que falhou. Por exemplo, se o guardian relatar uma
operação em andamento, inspecione essa operação antes de preparar um novo plano.
O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace relata uma operação
legada separada.
Após cada handoff bem-sucedido, o controlador verifica a prontidão das
aplicações e a identidade do proprietário e prossegue para o próximo servidor.
Se o seu procedimento de aceitação também exigir que uma marca d'água de
replicação avance, que uma transação pública seja bem-sucedida ou que um
operador inspecione o resultado, use um plano apenas para o canary. Conclua essa
verificação antes de enviar um segundo plano para os servidores restantes.
Sessões administrativas podem preparar, iniciar e reconciliar um rollout. O acesso
de leitura permite que operadores e visualizadores acompanhem o progresso.
Cada operação no servidor verifica novamente a autoridade do administrador que a
iniciou.

Uma rotação saudável do pool pode alterar um PID ou digest de inventário após a
qualificação. Se o despacho ainda não tiver começado, crie um novo plano e
revise suas novas identidades. Mantenha o recibo original para auditoria. Uma
recusa por dados obsoletos não é evidência de que uma ativação ocorreu ou de que
a reversão foi executada. Após o despacho, inspecione o ID original. Acompanhe
uma operação que ainda esteja em execução e reconcilie um resultado incerto
antes de criar outro plano.

A recuperação automática segue a concessão comprovada de controlador do sucessor
e preserva a configuração revisada. Sua lista de cancelamento está vazia: a
reversão não pode cancelar backups iniciados após a revisão original. Uma nova
tentativa ativa deve ser concluída antes que a reversão possa drenar. Planos
históricos sem admissão revisada de backup permanecem legíveis, mas não podem
ser ativados; prepare um novo plano para o protocolo atual.

### Reverter um nó aceito {#reverse-an-accepted-node}

Reverta um destino saudável e aceito com sucesso usando um novo ID de plano.
Indique exatamente um nó e use seu commit completo anterior do código-fonte. O
runtime retido já está instalado, portanto omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme que há exatamente um destino pronto
e que a identidade e o PID do proprietário permanecem inalterados. O campo
`previous` deve corresponder ao runtime aceito. O campo `candidate` deve
corresponder ao SHA-256 completo salvo para esse nó no recibo de avanço. O JSON
expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver se degradado, interrompa novas atualizações e inspecione a
seleção, o proprietário e o inventário. Reconcilie primeiro qualquer recibo
incerto. A reconciliação observa o resultado sem revertê-lo. Um plano de
reversão recusado exige um procedimento de recuperação com isolamento (fencing)
revisado separadamente.

### Acompanhar um lote ou recuperar um handoff interrompido {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a
CLI aguarda a qualificação antes de enviar a identidade revisada. Use `--json`
para automação e `--request-id <uuid>` quando o chamador precisar de um
planejamento idempotente. O mesmo ID vincula o commit solicitado, a seleção de
nós e a escolha de staging. Fechar um cliente após o envio mantém o trabalho
aceito no controlador.

Em caso de falha na ativação, o controlador para de despachar os nós
subsequentes e registra o resultado observado. Antes do despacho, uma recusa
mantém a versão vigente em execução. Um destino `failed` pode descrever o
runtime original, o PID e a revisão de seleção inalterados. Um destino
`rolled-back` exige evidência de ativação seguida pelo retorno ao runtime
anterior fixado. Apenas observar o artefato anterior não comprova um rollback.

Um candidato confirmado com falha de prontidão pode ser devolvido quando o
guardian ainda verifica a propriedade. Nós que tiveram sucesso anteriormente
mantêm suas versões aceitas. Portanto, um lote pode ficar como `failed` enquanto
um destino anterior está como `succeeded` e os destinos posteriores nunca foram
despachados. A CLI e o Console mantêm esses resultados por destino, incluindo o
resultado autoritativo da reconciliação enquanto uma leitura de acompanhamento
estiver indisponível.

Um recibo `uncertain` após o despacho bloqueia uma nova implantação até que a
reconciliação verifique as evidências em tempo real. A reconciliação observa o
nó sem repetir o handoff nem reparar uma aplicação não saudável. Se a identidade
não puder ser comprovada, a operação permanece incerta. Após revisar um resultado
terminal, crie um novo plano para quaisquer nós restantes.

Clusters com múltiplos controladores eleitos exigem isolamento (fencing) no lado
do destinatário entre os líderes; esse fluxo de trabalho recusa o despacho nessa
configuração. Atualizar o proprietário de execução, alterar versões do Node ou
aplicar mudanças de esquema exige, em cada caso, uma transição qualificada
separadamente. O contêiner local do Console segue o procedimento de publicação
do respectivo controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do
arquivo de serviço revisado, inclusive sob uma umask restritiva do processo. Ela
grava um arquivo regular temporário exclusivo, realiza o flush do arquivo,
verifica novamente a identidade e o conteúdo originais e, em seguida, efetua a
troca atômica do arquivo e o flush do diretório. Um symlink em qualquer um dos
caminhos ou uma alteração concorrente recusa a troca, em vez de seguir o link.
