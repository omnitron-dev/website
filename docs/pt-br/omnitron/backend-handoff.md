---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um proprietário residente mantém os processos de aplicação."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo que é proprietário das aplicações. `omnitron backend upgrade` substitui o backend enquanto o proprietário residente mantém PIDs de aplicação, pools, rotas de topologia local, watchers e captura de logs em disco. As requisições da CLI e do Console ficam pausadas durante a substituição e se reconectam depois; não se trata de disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços de SO separados para o proprietário de execução e o guardião do backend. Um layout legado de serviço único é recusado: desanexar um processo filho não estabelece propriedade de serviço independente. Substituir o proprietário ou o seu runtime Node ainda exige uma janela de manutenção das aplicações.

Para uma introdução visual à terminologia de proprietário, guardião, topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar a supervisão local, o Console e as stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas nele; consulte [atualizações locais de runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio de seu supervisor local | Mantém os processos do proprietário e das aplicações. A frota não pode atualizar seu controlador iniciador. |
| Substituir backends remotos gerenciados | `fleet rollout` ou Console **Nós → Atualizações gerenciadas de backend** | Usa builds selados e um único recibo durável compartilhado entre a CLI e o Console. |
| Inicializar um guardião independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o proprietário selecionados. |
| Substituir o pacote de código-fonte do workspace de um host acoplado | `fleet upgrade` ou Console **Avançado · atualizações de pacotes de código-fonte do workspace** | Usa o contrato legado entre host e aplicação e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um proprietário independente ainda exige uma janela de manutenção das aplicações. Nem um plano de frota nem uma atualização do guardião transfere a propriedade das aplicações para um novo processo proprietário.

Para uma atualização local de runtime, a saúde de cada aplicação registrada por `prepare` permanece como o piso de aceitação durante `apply` e na aceitação final. Uma nova verificação com saúde pior recusa a atualização antes da admissão ou de alterações em processos e mantém o plano revisado intacto. Uma saúde melhor, por si só, não altera o digest de revisão. As verificações de geração, configuração, função de runtime e infraestrutura continuam sendo aplicadas; uma rotação de worker ainda pode invalidar a geração ou o inventário revisado.

A aceitação final abrange todas as funções, a prontidão das aplicações, os monitoramentos de código-fonte, as inicializações mantidas, o Console e a infraestrutura nativa sob um único prazo de observação. A prontidão transitória de inicialização difere de uma propriedade conflitante e de um resultado desconhecido. Uma observação que expirou ou foi perdida preserva o recibo não confirmado; use `runtime update reconcile <digest>` para aceitar um candidato em operação totalmente observado sem outra reinicialização. Consulte [atualizações locais de runtime](./cli.md#local-runtime-updates) para a decisão de recuperação e os comandos.

A instalação nativa do serviço retorna antes que o RPC do backend esteja pronto. Durante a observação de inicialização revisada, o `status` em JSON informa `DAEMON_UNAVAILABLE` e uma ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e identidades conflitantes interrompem a aceitação. A ausência de RPC nunca é tratada como sucesso ou como permissão para iniciar outro proprietário.

Na branch `main` atual, a inicialização a frio é responsável pela criação do Console por meio do mesmo serviço de ciclo de vida usado pelos comandos explícitos da CLI. O plano revisado seleciona o Console de destino para uma atualização e o Console anterior exato para a restauração, inclusive quando o backend temporário de recuperação estiver em outra versão. Um Console anteriormente desabilitado permanece desabilitado. A atualização de runtime observa esse resultado em vez de iniciar um `webapp start` concorrente. Transferências a quente do backend mantêm o Console em operação. Quando a recuperação precisa de ativos do Console de uma release diferente, o inicializador a frio deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o artefato retido do Console antes de interromper o candidato; um inicializador mais antigo sem suporte deixa o recibo e os processos disponíveis para inspeção.

A recuperação também precisa funcionar quando o backend nunca ficou pronto. `xec update local-stage` compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em operação. Essa CLI pode recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No macOS, um caminho restrito de recuperação verifica de forma independente um proprietário candidato vazio, ocioso e não reivindicado, seu guardião, o artefato selecionado e as evidências nativas de processo. Ele registra esse proprietário em encerramento antes de parar seus serviços e, em seguida, usa a restauração do plano original. A presença de um backend, aplicação ou worker ativo, de uma operação pendente ou de uma identidade de processo desconhecida recusa esse caminho. O recibo nunca é editado manualmente, e as verificações normais de recuperação de um backend em operação continuam valendo.

A admissão de backups durante uma atualização local acompanha o recibo nativo durável ao longo da substituição e da restauração do backend. Os agendamentos são retomados depois que um recibo terminal é persistido, sem uma notificação de liberação separada. Operações de backup desconhecidas mantêm suas reservas de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa este contrato e inspecione as funções de runtime observadas de forma independente; apenas preparar ou instalar um artefato não o ativa.

## Compatibilidade do proprietário {#owner-compatibility}

Um envelope RPC compatível não implica comportamento compatível de ciclo de vida. Um backend selado declara os contratos de proprietário que exige; o proprietário anuncia os contratos que implementa. O contrato `stackControl@1` atual inclui intenção durável de stack, cercas (fences) de admissão e encerramento confirmado de processos. A parada de stack e a admissão de inicialização abrangem o mesmo prefixo completo de stack, incluindo aplicações mantidas com nomes aninhados legados. O monitoramento e a recuperação não podem reiniciar uma aplicação desse tipo enquanto sua stack pai estiver cercada.

O contrato opcional de proprietário `executionScopes@1` reutiliza esse mecanismo durável para `{ project, stack, application? }`. As operações privadas do Netron `inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação à sua geração de inicialização e à revisão da stack pai. Uma cerca filha sobrevive à reinicialização do proprietário; habilitar a stack pai não pode removê-la. Retomar a aplicação filha exige sua revisão de intenção observada. A recuperação de stacks instaladas recusa uma aplicação filha cercada separadamente antes de iniciar qualquer processo. Proprietários mais antigos são recusados antes de qualquer alteração de RPC ou de estado de recuperação.

Este contrato é uma primitiva do proprietário. A operação pública nomeada `stop` ainda controla a execução atual sem confirmar essa cerca filha durável; ela não deve ser usada para prometer exclusão após a recuperação de inicialização. Também não existe seletor no Console ou na CLI para alternar uma aplicação entre sua árvore de trabalho e uma release. Ativá-lo exige uma transição do proprietário, independentemente de uma atualização do backend. Antes de fazer downgrade do proprietário, reconcilie explicitamente as cercas filhas: um proprietário legado não as compreende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização local explícita de stack reconcilie o grafo completo de aplicações de uma stack parada, seja sua origem uma release selecionada ou a configuração de desenvolvimento registrada. O proprietário valida a revisão atual da stack pai, cada geração mantida e a ausência de handles de processo ativos. Ele revoga monitoramentos de código-fonte obsoletos e remove apenas os registros ausentes no grafo selecionado. Logs, arquivos de release, infraestrutura e outras stacks permanecem intactos. A parada e a reconciliação compartilham um único limite de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção existente de release no SQLite por trás da cerca durável de parada. Uma falha de gravação, resposta perdida ou falha no watcher deixa a stack cercada para inspeção e nova tentativa ou reversão explícita. A inicialização ou retomada automática nunca remove registros mantidos. Este contrato é opcional para a transferência do backend; proprietários mais antigos continuam oferecendo suporte a membros inalterados da stack e recusam uma alteração no grafo antes que o controlador altere a seleção. Atualizar o próprio proprietário ainda exige uma janela de manutenção das aplicações. Consulte [alterando as aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de planejar a ativação. Ela valida a identidade e os contratos do proprietário da instância selecionada antes de delegar a um guardião ou drenar o backend. A verificação é executada novamente antes de preparar uma transferência, e o candidato verifica seu proprietário de forma independente antes de assumir o controle. Um proprietário mais antigo sem declaração de capacidades não pode atender a um novo requisito. Uma incompatibilidade de versão também é recusada; não se pressupõe que um número de versão maior seja compatível com versões anteriores.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente significa que o backend não informa esses contratos; um objeto vazio significa que seu proprietário não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência, e não compatibilidade com todo backend futuro. Se um contrato obrigatório estiver ausente, mantenha o backend atual em execução e prepare uma transição controlada do proprietário com inventário de aplicações, orçamentos de prontidão e reversão. Nunca contorne a recusa substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A verificação prévia (preflight) do candidato tem um prazo de 30 segundos. As falhas preservam um código estruturado `BACKEND_PREFLIGHT_*` com o hash do runtime, o PID do processo filho, o tempo decorrido, a última fase de carregamento informada, o status de saída e o stderr limitado. O JSON da CLI mantém os mesmos detalhes de erro transportados pelo Netron. Uma mensagem de progresso de carregamento tem finalidade apenas diagnóstica: a admissão ainda exige uma resposta de protocolo bem-sucedida. Um tempo limite esgotado com fase `not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em operação e em seu guardião. `--check --json` retorna uma admissão somente leitura contendo a identidade do controlador, o digest da configuração efetiva e as tentativas exatas de backup. Ela pode inspecionar um backup próprio conhecido enquanto a recuperação estiver em `pending`; ela não publica um certificado de prontidão, não cancela trabalho nem autoriza o encerramento. Resultados desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Um `backend upgrade` autônomo é uma operação imediata: ele obtém uma nova admissão nessa própria invocação. Um `--check` separado é uma inspeção, não uma aprovação salva. Planos de frota e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão compare-and-set do diário de operações de backup. Uma tentativa revisada já concluída é observada sem repetição. Uma nova tentativa ou uma revisão ativa alterada exige um novo plano. Após a drenagem, o controlador congela seu checkpoint e compara o registro, as definições efetivas, as declarações de infraestrutura resolvidas e os IDs nativos, o ambiente de execução, a concessão do proprietário e o inventário de aplicações com a revisão. O candidato verifica a infraestrutura nativa em relação a esse checkpoint exato congelado antes do encerramento. Uma confirmação de preparação perdida não é tentada novamente: inspecione o ticket e o checkpoint originais antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend controla diretamente seus workers. Esses forks e threads ativos não podem ser transferidos para outro processo pai sem alterar seu ciclo de vida. **A primeira transição exige uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer coisa.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projetos, o inventário em execução e o build anterior. Mescle o conteúdo a seguir na configuração existente do daemon; não substitua suas configurações de autenticação ou de acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o socket gerado mais longo deve caber em até 100 bytes). Checkpoints e sockets usam `0600`. A configuração deve ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Inicie a partir de um artefato selado do backend e verifique a saúde, a prontidão, os PIDs filhos, a participação no pool e a integridade do runtime registrado da aplicação. Os workers de bootstrap da aplicação usam o adaptador Omnitron e a instância Titan instalados pela própria aplicação, preservando a identidade de injeção de dependência (DI) de forma independente da árvore de dependências do backend. Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Build e selagem {#build-and-seal}

Compile e teste em um checkout separado ou em um diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento instalado de dependências de runtime e o executável Node atual para uma nova árvore pertencente à conta da instância (copiando pacotes numerados com concorrência de 4 vias, preservando o binário do Node 22 e recusando mesclar em um diretório raiz existente), reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam pacotes do workspace compilados explicitamente; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes da selagem em vez de modificar um artefato já instalado.

Use o executável Node e a CLI do artefato ao iniciar essa release:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto o artefato candidato quanto o de rollback no armazenamento permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma release em execução. O executável Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e da execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado de forma transacional em `runtime/state.db`, usando o repositório de estado existente do daemon com durabilidade completa do SQLite. Ele registra a release atual, a release anterior, a revisão do seletor e uma release de launcher fixada separadamente. Uma concessão (lease) exclusiva de instalação impede atualizadores ou seletores concorrentes; a concessão de um instalador morto pode ser recuperada. A inicialização a frio compartilha essa concessão até que o daemon seja inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher fica no diretório `runtime/bin` dessa instância e mantém o caminho da instância. Ele segue a release selecionada e usa o próprio Node dessa release. Os fluxos normais de inicialização desacoplada (detached) e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível gera erro, nunca um fallback implícito para um checkout do código-fonte.

A inicialização em primeiro plano libera a concessão de instalação após a inicialização, mantendo o processo do daemon em execução. Um launcher que encaminha a execução para o runtime selecionado aguarda esse processo e preserva seu código de saída. A qualificação nativa da CLI cobre a inicialização desacoplada, a inicialização instalada em primeiro plano e o encaminhamento a partir de outro runtime, incluindo desligamento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o proprietário de execução estão parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou proprietário em execução, uma ativação não concluída e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma release não reproduz um checkpoint de transferência antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um proprietário ativo com aplicações existentes ainda exige recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida de forma durável antes da desativação; o seletor confirma (commit) apenas após as verificações públicas de prontidão e de identidade das aplicações. Se o coordenador morrer ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e confirmar um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e que o inventário do proprietário permanece inalterado. Os diagnósticos administrativos e a recuperação permanecem acessíveis por meio do launcher estável durante esse estado. Após uma ativação bem-sucedida, a release de gerenciamento comprovada torna-se o bootstrap de recuperação; um candidato com falha não pode substituí-la. Um rollback legado posterior mantém essa release de gerenciamento capacitada.

`execution/active-backend.json` permanece como um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há exclusão automática de releases: mantenha as releases selecionada, de rollback e de launcher, além de todos os artefatos ainda usados por um proprietário ou uma aplicação. Em particular, instalar um backend permanente não realoca um proprietário já em execução a partir do seu artefato original.

## Substituir o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições.
Sempre que houver infraestrutura preservada (incluindo gerações retidas de gateway de checkouts de projeto), a substituição verifica a adoção **tanto** do candidato quanto do rollback antes de delegar a um guardian existente e novamente em relação ao checkpoint congelado antes da desativação, distinguindo recusas de contêiner e de nó par por meio de códigos tipados de problema (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check` também informa `directPairRestartProtocol: 1` quando há suporte à substituição direta a frio A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para aplicações gerenciadas pelo controlador de serviço de usuário que precisam de uma nova entrega ou inspeção de recibo antes de uma troca de proprietário. A ativação repete a validação antes da desativação. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do esquema mestre exige o plano separado e exato descrito abaixo. Uma substituição também inspeciona o diário de migrações existente por meio do executor Kysera compartilhado do Omnitron antes de abrir a entrada pública. Migrações pendentes, alteradas ou desconhecidas e não aprovadas recusam a prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem checksums permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não ignora a verificação de compatibilidade do artefato.

A substituição avança por estas etapas:

1. Rejeitar sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drenar chamadas RPC admitidas, operações de propriedade, tarefas Netron e reconciliação de infraestrutura até suas respostas.
2. Verificar e instalar os artefatos candidato e de rollback; validar a identidade e as especificações nativas dos contêineres. Capturar a propriedade dos projetos, o backoff de novas tentativas, a configuração de monitoramento e as identidades das aplicações em um checkpoint privado.
3. Pausar a coleta de métricas e a avaliação de alertas. Concluir a coleta de quaisquer amostras filhas solicitadas e persistir o lote aceito. Aguardar o encerramento do trabalho de alerta já em andamento. Assim que essas etapas tiverem sucesso, registrar a nova concessão do controlador antes de permitir sua primeira mutação. O proprietário verifica a época (epoch) em gravações e confirmações.
4. Desativar apenas os serviços do backend. O proprietário continua executando as aplicações e capturando logs.
5. Iniciar o candidato e adotar a infraestrutura existente. Abrir o RPC público e retomar a coleta de métricas assim que o candidato estiver pronto.
6. Verificar a prontidão pública, a identidade do proprietário, a época, os PIDs das aplicações, os horários de inicialização e as contagens de reinicialização. Somente então concluir a desativação.

**Se a transferência atingir o tempo limite antes da desativação.** O backend ativo retoma a coleta.
Verifique `omnitron --json backend installation` para ver se há uma ativação inacabada e
`omnitron --json status` para consultar as gerações do proprietário e das aplicações.
`omnitron --json metrics` mostra a última gravação confirmada, as amostras na fila e
a contagem descartada neste processo.

Um backend em execução compilado a partir de `0f4b697b` ou de um descendente informa pelo que estava
aguardando no prazo de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma gravação no banco de dados após o envio de um
alerta. `pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos informavam um único tempo limite de métricas para todas essas esperas.

Um pool pode substituir um worker após a transferência de acordo com sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, associe o ID do worker no log do proprietário ao seu motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Um candidato com falha é interrompido e o artefato anterior é iniciado sob uma nova época. O rollback não reutiliza uma concessão antiga. Uma falha em comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de adivinhar quais processos encerrar ou reiniciar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e do seu erro; o candidato verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não é evidência de ausência. Um contêiner ausente que tenha sido observado anteriormente, uma identidade/especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusam a transferência. A transferência não repara a infraestrutura nem torna saudável um serviço com falha.

### Verificar um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam montagens na ordem retornada pelo Docker.
Durante a transferência, o candidato verifica cada contêiner retido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o recibo anterior
completo com as mesmas observações na ordem original.
Ele não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor passa a usar comparações canônicas. Ele mantém a
aprovação original para recuperação e verifica os recursos novamente no retorno. Se faltar
alguma evidência obrigatória, a transferência é interrompida. Um arquivo de gateway alterado exige uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um contêiner
em execução, por si só, não basta para comprovar qual configuração seus workers carregaram.

## Recuperação após uma queda do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário privado de recuperação ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar os registros de propriedade, ele invalida de forma durável o certificado anterior; se a gravação falhar, a mutação é recusada. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend ocioso lê os dados de controle do proprietário, o registro de projetos e os registros de infraestrutura sem drenar o tráfego de entrada, provisionar contêineres ou pausar aplicações. Ele publica apenas uma geração estável, sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH, transferências, pipelines e builds ativos impedem a certificação. Snapshots inalterados não são regravados. `execution.recovery` informa `pending`, `ready` ou `unavailable` junto com o motivo; uma operação pendente não é uma falha de saúde da aplicação.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend após uma queda usando seu certificado atual. O comando recusa um controlador ativo, uma ativação inacabada, um artefato selecionado não verificado ou diferente, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicações registrado. A adoção de infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão protegida por fencing e usa o mesmo caminho de substituição validado de uma atualização planejada; ela nunca reexecuta a inicialização nem as migrações das aplicações.

Uma queda durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo uma reinicialização de aplicação após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo informado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação de runtime registra o checkpoint explícito de transferência para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionais específicos de recuperação e atualização:

- **Reversão de candidato certificado:** se um backend candidato já publicou seu
  próprio certificado de recuperação antes de uma verificação final de inventário falhar, visualize previamente e
  aplique a reversão com
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Recuperação a frio do estado atual:** depois que um gravador revisado encerrar sob uma
  retenção `unconfirmed`, inspecione `omnitron backend installation --recovery`
  (`userServiceBinding`) e revise a recuperação com
  `omnitron backend recover --current-state --check` seguido de
  `--review <digest>`.
- **Checkpoint do guardian e atualização pré-verificada:** prepare uma substituição do guardian
  a partir de um checkpoint de recuperação existente com
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  ou execute uma atualização vinculada a um arquivo de verificação salvo com
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Relatório de progresso, revalidação e sincronização local automatizada:** defina
  `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por nova linha em
  stderr durante `omnitron --json runtime update`. Para um escopo de
  desenvolvimento local inalterado, use `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (aguarda até 60s
  de cada lado por certificados de recuperação `pending` transitórios com
  `code: 'execution-busy'` durante encerramento/inicialização; reutiliza um runtime
  instalado verificado e um plano preparado correspondente de um `--dry-run` anterior, compila o
  controlador de forma incremental via Turbo enquanto resolve o verificador do controlador
  a partir do seu próprio pacote e respeita `OMNITRON_DEV_BUILD_ENV` para variáveis de
  ambiente do compilador explicitamente incluídas na lista de permissão),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) ao fazer a ponte com um backend local anterior
  que antecede a recuperação de reinicialização do gateway de checkout, ou
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` para atualizações
  de host (incluindo transferências residentes `kind: 'user'` do gerenciador de usuário do Linux
  preparadas com `xec host-operator --user-pair`, nas quais `verifyManagedBoot` comprova novamente
  recibos instalados, executáveis, infraestrutura e árvores de release entre
  reinicializações residentes).
- **Compatibilidade de reversão do Studio e do Flows:** antes de reverter um controlador
  para uma release selada mais antiga, verifique `shared/controller-journal-formats.json`
  (`studioProviders: 1`) e drene ou isole com fencing os turnos ativos de equipe do Studio,
  sessões simultâneas de adaptador e transferências de fluxos entre pares; um controlador mais
  antigo que antecede um formato de diário não pode reabrir com segurança registros mais recentes
  de salas ou de transferências de fluxos.

O diário por si só não instala um supervisor do sistema operacional nem promete recuperação em caso de falha do proprietário/host. O modo não gerenciado ainda exige que um operador ou controlador externo invoque a recuperação após comprovar que o backend não está mais em execução.

## Supervisão independente pelo sistema operacional {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem encerrar processos nem carregar serviços do sistema operacional. O plano contém a configuração privada de runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige seu certificado de recuperação atual e obtém o ambiente desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando o lease de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca encerra processos nem contorna a validação de recuperação. A instalação preserva o ambiente preparado durante a pausa em vez de substituí-lo pelos valores do shell que realiza a instalação. Um proprietário ativo não gerenciado não pode alterar a propriedade do serviço do sistema operacional no local: conclua um desligamento inicial controlado antes de `omnitron service install`. A instalação recusa um backend ou proprietário em execução em vez de encerrá-los implicitamente.

O plano padrão fixa ambas as funções no runtime selecionado. Para preparar um proprietário instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador comum de artefatos confere seus bytes selados, a compatibilidade nativa e as capacidades de execução em relação ao backend selecionado. O plano registra ambos os hashes e renderiza cada função a partir do seu próprio executável; a instalação exige os mesmos hashes do proprietário e do backend selecionado, além do mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação ou de esquema de dados: qualifique-os separadamente, incluindo quaisquer limitações de observação de código-fonte.

Após encerrar a instância, repita `omnitron service install --prepare` para revisar um proprietário instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura do plano salvo, a instância, o diretório de execução, o escopo de serviço e as identidades nativas das funções. Ela copia o ambiente privado salvo exatamente como está, incluindo seus segredos, mesmo quando o shell que executa a preparação não possui as variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de proprietário ou de backend até que uma preparação explícita tenha registrado esses vínculos.

A preparação e a instalação compartilham o bloqueio de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as unidades do systemd estejam inativas sem nenhum job na fila, e verifica novamente as evidências de processo antes de gravar os arquivos ativos. Resultados desconhecidos de consultas ao sistema operacional levam à recusa da instalação. Para uma janela planejada do proprietário, exija primeiro um certificado de recuperação pronto, um guardião pronto sem operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes que uma transferência seja concluída.

Para uma janela de manutenção do proprietário, revise e encerre cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com o seu digest de revisão. Isso mantém bancos de dados, caches, outros contêineres da stack, a propriedade e as releases selecionadas, ao mesmo tempo em que desabilita de forma durável a retomada de aplicações e bloqueia inicializações por observadores ou por recuperação. Confirme o encerramento dos processos e cada recibo por nó antes de desligar os serviços nativos do proprietário. Não substitua esse comando por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres mantidos, por si só, não comprovam a segurança da recuperação da aplicação ou do esquema de dados; qualifique as releases exatas e a recuperação do domínio separadamente. Após verificar o novo proprietário, inicie explicitamente as releases revisadas e verifique a integridade delas. Uma reinicialização do backend ou do proprietário não deve desfazer silenciosamente a parada de manutenção.

O proprietário é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço daemon existente executa um guardião, que é o responsável por todas as gerações do backend. Ele usa as mesmas funções de substituição e de recuperação certificada da CLI. Atualizações e recuperações pela CLI são delegadas por meio de seu socket Unix privado, de modo que um sucessor iniciado via shell não consiga escapar da supervisão do sistema operacional. A identidade privada de controle do backend selecionado determina o diretório base de sua instância antes da busca pelo supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância do ponto de verificação validado ou do journal certificado e confere seu diretório de execução. Um guardião recusa a atualização ou a recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de integridade do guardião não representa uma operação de operador. Um comando pode reservar admissão enquanto essa inspeção somente leitura termina, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento é recusado. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo limite expirou nunca é executado posteriormente, e `operationPending` inclui o comando reservado. A correção fica no guardião: substituir apenas o backend não atualiza o comportamento de admissão de um guardião mais antigo.

Antes de aceitar o proprietário gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo pai guardião e, no Linux, os cgroups separados do proprietário e do backend. Flags de configuração ou de ambiente, por si só, não estabelecem isolamento. Os pontos de entrada de serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos a backend permanecem no grupo de processos do guardião; os processos do proprietário e das aplicações permanecem em seu serviço separado.

Se um backend cair, o guardião o restaura apenas a partir de um ponto de verificação certificado ou de uma ativação interrompida registrada. Se o guardião cair, o sistema operacional o reinicia e as mesmas verificações de propriedade se aplicam. As novas tentativas de recuperação usam backoff limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardião mesmo enquanto o backend está indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço do proprietário deliberadamente não é reiniciado após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo proprietário não pode presumir que todos os processos do seu antecessor desapareceram. Um recibo durável distingue um desligamento limpo, uma nova inicialização do host e uma propriedade incerta. Reconcilie os processos sobreviventes antes da recuperação do proprietário; alterar apenas o recibo não constitui reconciliação. O comando normal `omnitron down` encerra os dois serviços e as aplicações, e `omnitron up` os inicia novamente. Reinicializações do sistema operacional apenas do backend mantêm as aplicações em execução quando há um ponto de verificação certificado disponível.

Para o escopo de sistema, faça a preparação como o proprietário não root da instância com `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador para instalar os arquivos de unidade revisados nos caminhos informados. As unidades de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para diretivas de ambiente da unidade. O registro privado de supervisão mantém os valores necessários do ambiente de runtime; as definições de unidade carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém a propriedade de seus processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** mantêm o proprietário, os PIDs das aplicações e os vínculos de dependências de runtime. A substituição do próprio proprietário continua exigindo uma janela de manutenção.

Prepare uma cópia selada usando o executável do Node e as dependências instaladas daquele nó. Antes de encerrar qualquer coisa, valide seus leitores de bootstrap de aplicação, a integridade operacional, as permissões do socket privado, a identidade nativa do supervisor e o ambiente salvo. Salve a configuração antiga, as definições de unidade, os registros de projeto e backups online do SQLite; prepare as novas unidades de proprietário e de backend e um procedimento concreto de reversão em paralelo à instalação em execução.

Uma substituição do proprietário também exige verificações de recuperação a frio das aplicações em ambas as direções. Execute a admissão comum de release considerando os registros reais de projeto, as entradas de configuração e os arquivos selecionados para o candidato e para a reversão. O handle de inicialização mantido por uma aplicação em execução não comprova que um novo proprietário consiga carregar sua release após a alteração dessas entradas. Verificações bem-sucedidas apenas da transferência do backend não qualificam essa recuperação. Resolva desvios de declaração antes da janela; não contorne a verificação de digest durante a recuperação.

Processos filhos de bootstrap e pools usam o `cwd` declarado pela aplicação, recorrendo ao diretório do projeto como fallback. Arquivos persistentes pertencem a esse local ou a um diretório de dados configurado explicitamente, nunca ao runtime selado do proprietário. Valide esse limite com processos filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta da instância existente, seu diretório home e os vínculos de dependências das aplicações. Mudar uma instalação legada de propriedade do root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por administrador de uma instância existente pertencente ao root deve preservar explicitamente essa identidade e os caminhos privados de controle; ela não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite a observação de arquivos, encerre as aplicações de forma graciosa, verifique se seus processos foram encerrados e, então, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o proprietário antes do backend. Confirme o inventário original de aplicações, a integridade operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de avançar para outro nó.

Planeje a inicialização de processos e a prontidão de domínio separadamente. Um processador de streams pode estar online enquanto reconstrói uma janela completa de observação; uma conexão saudável ou um PID em execução não é evidência de que suas saídas sejam utilizáveis. Defina o orçamento de aceitação a partir dos requisitos reais de dados da carga de trabalho, da latência de inicialização e da cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto inteiro no limite. Um tempo limite genérico de integridade de quatro minutos forçaria uma reversão desnecessária e criaria uma segunda lacuna nessa entrada.

Registre a verificação pendente mais recente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro obsoleto quando a integridade de domínio for o bloqueio real. Preserve o resultado original de integridade e retenha as saídas dependentes até que a verificação seja aprovada. Nunca fabrique completude, não reproduza uma previsão perdida nem reinicie repetidamente um coletor saudável para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação de reversão. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão de dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

A reversão restaura a propriedade dos serviços, a configuração e o runtime preservado. Ela deve primeiro comprovar que o novo proprietário e seus processos de aplicação foram encerrados. Mantenha os logs recém-gravados, as confirmações de replicação e os dados das aplicações: não restaure um snapshot do SQLite anterior à transição sobre eles. Preserve o runtime e os journals de execução da transição com falha para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio de seu runtime selecionado, de seu processo pai guardião nativo e dos cgroups separados do proprietário e do backend. Uma seleção obsoleta ou um processo incompatível é recusado. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de encerrar ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os bundles de framework que ainda estejam sendo referenciados por aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera
sua operação de esquema. A verificação de compatibilidade compartilhada usada pela seleção a frio e pela
substituição do backend admite essa alteração somente quando todos os arquivos e
pastas de migração permanecem inalterados e a sintaxe executável do registro é idêntica após
a remoção dessas propriedades literais de checksum. Nomes, ordem, vínculos `up`/`down` importados
e referências de migração SQL devem permanecer inalterados. Entradas dinâmicas,
corpos alterados, hooks, instruções extras e a substituição de um checksum já declarado
são recusados. A inspeção analisa os registros sem importá-los nem
executar código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A
CLI candidata explica essa limitação antes de drenar qualquer coisa. Use a
[transição existente do guardian](#updating-the-guardian) para instalar um guardian com
`migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário de execução
e os processos de aplicação. Em seguida, repita `backend upgrade --check` e a
transição revisada do backend. Isso não exige a substituição do proprietário; outras
alterações de capacidade do proprietário continuam sendo uma operação de manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por esta verificação de compatibilidade.
Checksums nulos históricos permanecem desconhecidos, incluindo seus horários originais de execução.
O rollback para um registro mais antigo pode remover declarações de checksum, mas nunca remove
os checksums gravados no banco de dados. Esse runtime mais antigo pode não conseguir verificar
essas declarações; ele não deve ser reportado como uma nova prova de integridade. Alterações em
SQL/esquema ainda exigem o plano de esquema separado abaixo.

## Expansão compatível de esquema {#compatible-schema-expansion}

Alterações de esquema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo (advisory lock) do Kysera usado pelas migrações normais do Omnitron.

Se o inicializador ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Instalar um artefato por si só não o seleciona nem atualiza o inicializador em execução. Após a ativação bem-sucedida do backend, o inicializador estável usa a release selecionada.

Antes de preparar, ative uma ponte de compatibilidade compatível com o protocolo de expansão de esquema 1, mantendo o registro de migrações existente. Para serviços independentes, atualize o guardian para uma release que compreenda planos de esquema. Ambas as etapas preservam o proprietário de execução e os processos de aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo nem executá-lo como backend. A partir do Omnitron 0.4.13, ela usa a mesma revisão atualizada de propriedade que a transferência de backend: um backup conhecido e de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. A aplicação do esquema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, a identidade real do banco de dados e do esquema PostgreSQL, os corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário retido. Ele não contém senha de banco de dados. Somente migrações explicitamente declaradas como expansões retrocompatíveis na política revisada do candidato se qualificam. Um novo nome de arquivo por si só não é suficiente. A política publicada da versão 0.4.13 abrange resultados de recibos de replicação, histórico de métricas, concessões (leases) de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração destrutiva de reversão (down) para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de rollback retido em relação ao esquema expandido e à sua projeção pública de DTO.

A aplicação verifica novamente a instância ativa e a seleção. Ela publica de forma durável o recibo exato de compatibilidade **antes** de executar qualquer DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueios no banco de dados é limitada a cinco segundos por bloqueio e instruções individuais a sessenta segundos; um banco de dados bloqueado gera um erro, não uma espera ilimitada pelo esquema. Uma interrupção do coordenador pode deixar um plano aprovado: execute novamente o mesmo comando `apply`. As adições confirmadas são reconhecidas pelos checksums registrados e não são reaplicadas. Alterações não relacionadas no histórico, desvios (drift), definições ausentes ou um banco de dados diferente interrompem a operação.

O diário (journal) do daemon agora armazena novos checksums de conteúdo por meio da coluna anulável de checksum do Kysera. Nomes existentes, carimbos de data/hora e checksums legados desconhecidos permanecem inalterados; isso não atesta retroativamente o código-fonte antigo. A inspeção somente leitura nunca cria a coluna. Durante a configuração das migrações, o Kysera a adiciona enquanto mantém seu bloqueio existente. O diário implantado e a identidade do bloqueio são mantidos.

Um runtime de compatibilidade aceita o histórico de migrações futuras somente quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos originais de migração, à identidade do banco de dados e a cada checksum futuro observado. Isso também oferece suporte a uma reinicialização a frio depois que uma migração é confirmada, mas o coordenador é encerrado antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações que não lhe pertencem.

Em compilações que contêm `d52ccdde`, o alerta **Armazenamento Linux degradado** adiciona
a migração PostgreSQL `018_host_storage_alert` no master e a migração
`002_host_storage_alert` nos nós SQLite. Antes da expansão, execute um backend
compatível capaz de distinguir alertas gerados localmente de eventos recebidos de
um nó autenticado. O Omnitron verifica o gravador retido e o corpo exato da
migração. Um evento anterior cuja origem não pode ser estabelecida permanece no
histórico como não verificado. O master vincula o novo esquema a ambos os runtimes selados
no recibo local. Um nó SQLite aplica sua migração na inicialização e pode
retornar a esse backend compatível com o histórico local intacto.
[Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte retida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O esquema permanece expandido. Tanto a atualização quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambas as releases seladas enquanto o rollback ainda for necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário original de rollback permanece fixado; um candidato corrigido deve manter a árvore completa de migrações do master e dos nós do destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam sendo aplicados. Outros formatos persistidos, como um backup desconhecido revisado, podem impedir de forma independente um backend mais antigo mesmo quando seu esquema SQL é compatível.

Após um rollback em nível de aplicação, o esquema aditivo pode já estar confirmado.
Para um candidato corrigido com **definições de migração idênticas**, prepare um novo
vínculo a partir do plano aplicado e retido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados, a ordem
do registro, os corpos de migração, os checksums e o histórico completo de execução. Ela mantém a
linha de base original; checksums legados desconhecidos permanecem desconhecidos. Aplicar o novo
vínculo adquire o mesmo bloqueio de migração e não executa nenhuma DDL quando a
expansão revisada já está concluída. Um plano inacabado deve ser retomado primeiro; uma nova
migração, um histórico alterado ou um runtime de rollback externo são recusados. O plano
original e o recibo permanecem disponíveis para auditoria e rollback.

Atualmente, este fluxo de trabalho abrange expansões PostgreSQL do master. Transições SQLite de nós locais, alterações destrutivas de esquema, mudanças de ordem e edições em corpos de migração implantados exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de esquema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

O comando `omnitron backend guardian` gerencia o guardian de forma independente da seleção de backend e do owner de execução. Para serviços de usuário suportados e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, não seu subdiretório
`packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o
instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime.
O rollback revisado usa o artefato registrado de cada papel quando essas versões diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e
verifica novamente o backend selecionado, o owner, o inventário, as operações pendentes,
a unidade nativa e o limite de parada do Linux sem iniciar a transição. Revise
`phase: prepared` e `checked: true` antes da aprovação. Um plano concluído retorna seu
recibo anterior com `checked: false`, o que não constitui uma nova verificação de
prontidão. A aplicação executa as verificações novamente sob o lease de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o launcher instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do owner e das aplicações e salva um plano privado. Ela não para serviços. O registro contém a configuração original de supervisão e a unidade para recuperação; não publique seu conteúdo.

O backend em serviço fornece o caminho de seu socket público por meio de seu serviço
de controle privado autenticado. Ler essa configuração não exige um certificado de
recuperação. Com `backupHandoffProtocol: 1`, o plano também registra as tentativas de
backup exatas de propriedade local que a transição pode cancelar. A preparação e
`--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos
e operações sem propriedade local confirmada continuam sendo bloqueios.

A aplicação passa as referências revisadas para o handoff comum do backend. Antes da
preparação, e novamente em relação ao checkpoint congelado antes de aposentar o
guardian antigo, a transição revalida o artefato do backend selecionado e o contrato
de adoção. Uma tentativa que já foi concluída é observada sem repetição; uma tentativa
ativa nova ou alterada exige um novo plano. Após drenar os backups aprovados, o backend
obtém seu checkpoint estrito e registra uma intenção de ativação. Somente então o
Omnitron para o job nativo do sistema operacional do guardian, substitui sua unidade e
configuração privada e inicia o novo guardian. A versão existente do backend é
restaurada com uma nova época de controlador. Os processos do owner e das aplicações
permanecem em seu job separado. As requisições da CLI e do Console ficam pausadas
enquanto o controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanece em `preparing` com um
`prepareBinding` SHA-256 persistido que fixa o ID do plano, o hash do runtime, o PID,
a revisão de seleção, a concessão do controlador e os digests de configuração (limpo
em caso de aborto). Continuar o mesmo plano deve observar seu tíquete original do
controlador e o vínculo correspondente; ele nunca repete uma preparação não confirmada
nem infere sucesso a partir de uma resposta ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação
somente leitura recusar um inventário alterado antes da aposentadoria, prepare um
novo plano e revise seu novo PID e as evidências de inventário. Preserve o recibo
antigo. Uma alteração após o início da transição exige a inspeção de sua fase e
checkpoint originais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um owner diferente, inventário de aplicações alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para consultar o estado atual. Para retornar a um guardian anterior, prepare um novo plano para seu runtime selado retido. Nenhuma migração de banco de dados é executada e as verificações de compatibilidade de candidatos do backend permanecem em vigor.

A substituição do guardian suporta serviços de usuário launchd/systemd e serviços de
sistema Linux pertencentes ao root com uma unidade carregada e que possa ser parada de
forma independente. Para o escopo de sistema, a preparação verifica a unidade
instalada, seu executável, a propagação de parada, os hooks e os drop-ins. A aplicação
verifica novamente essas propriedades e preserva a conta, o ambiente e o diretório de
trabalho da unidade. Prepare e revise um plano separado do guardian para instalações
anteriores ao handoff de frota com barreira. Atualizar o runtime do owner de execução
ainda exige uma janela de manutenção das aplicações.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend
registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo e os PIDs
esperados/observados separadamente do estado congelado ou ambíguo do grupo. Uma
inspeção de integridade pode iniciar brevemente outro processo no grupo raiz. Durante
a preparação, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas
quando ambos os processos originais estão presentes. Ele verifica os mesmos tempos de
vida dos processos e aceita o plano somente depois que o processo extra sai. Se a
recusa persistir, inspecione os PIDs relatados. Um processo ausente, um descendente
ocupado ou um estado de grupo ambíguo faz a inspeção falhar. A revisão e a aplicação
verificam o escopo atual imediatamente, incluindo a verificação antes de parar a
unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode
repetir um PID durante uma leitura. O leitor normaliza a ordenação e as entradas
repetidas, mantendo a rejeição estrita de processos adicionais ou ausentes. Os tempos
de vida dos processos, as identidades dos executáveis e a associação ao cgroup são
verificados duas vezes de forma independente; a normalização não dispensa essas
verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de checkpoint de recuperação tenta novamente um snapshot ocupado uma vez
após 250 ms. Isso evita amostrar repetidamente uma drenagem curta de métricas na
mesma fase de um período compartilhado de cinco segundos. Um owner ocupado nunca é
certificado: a geração do controlador, as operações em voo e a revisão de propriedade
ainda devem concordar. Um estado persistentemente ocupado permanece `pending`, e parar
o monitor cancela a nova tentativa agendada.

## Limites de encerramento do owner {#owner-shutdown-boundaries}

Uma atualização do owner é uma operação de manutenção separada de um handoff do
backend. Drene as aplicações por meio do serviço de controle privado do owner,
verifique se seus PIDs saíram, solicite o encerramento gracioso do owner e aguarde seu
recibo limpo durável antes de descarregar ou substituir o serviço nativo. Um tempo
limite esgotado é uma transição falha; não inicie um segundo owner nem continue para o
próximo host.

Novas unidades systemd do owner usam `SendSIGKILL=no`, mantendo seu cgroup e
`Restart=no`. Um tempo limite de parada deixa processos não resolvidos para
recuperação explícita; ele não autoriza um encerramento forçado. As unidades já
instaladas mantêm suas configurações antigas até uma atualização revisada da unidade.
O launchd mantém seu tempo limite finito do sistema operacional: conclua o
encerramento gracioso privado antes de descarregar seu job, em vez de definir um
tempo limite infinito de encerramento do sistema.

O owner registra os estágios de encerramento (`watchers`, `applications`, `processes`,
`state`, `logs`, `rpc`, `storage`, `complete`). Erros ao parar aplicações não pulam a
tentativa final de encerramento do gerenciador de processos. Qualquer falha na parada
de aplicações, na drenagem do gerenciador, no encerramento ou na etapa de persistência
impede um recibo limpo; chamadas repetidas de encerramento mantêm esse resultado com
falha. Os tempos de vida nativos dos PIDs e os grupos de processos vazios ainda devem
ser verificados de forma independente. O método público `stopAll` da aplicação deixa o
gerenciador utilizável; somente o owner/ciclo de vida executa seu encerramento
terminal. Preserve um recibo não limpo e o journal nativo. A recuperação exige prova
sobre o tempo de vida registrado do owner, o inventário de aplicações paradas e os
grupos de processos vazios do sistema operacional; alterar apenas um recibo nunca é
prova. Retenha essas evidências e o recibo original ao registrar uma reconciliação
explícita.

A reconciliação explícita de falha suporta launchd no macOS e serviços de sistema
systemd no Linux. A CLI sela a observação nativa antes de uma drenagem aprovada
separadamente e a verifica novamente antes de emitir uma confirmação de uso único. A
preparação exige que todas as identidades registradas do owner anterior estejam
comprovadamente encerradas e que não haja socket ativo do owner. Um backend/guardian
remanescente e seu socket permanecem no inventário selado; eles não impedem a
preparação de um plano revisável. Eles devem ser parados, juntamente com todos os
processos e sockets registrados das aplicações, antes da confirmação. A preparação
nunca autoriza uma drenagem nem inicia um novo owner. O owner substituto verifica as
mesmas evidências sob um bloqueio de kernel de descritor herdado (`lockf` no macOS,
`flock` no Linux). A saída do auxiliar deixa o bloqueio mantido pelo Node; a morte do
processo o libera sem a exclusão de arquivos de bloqueio obsoletos. O recibo original
não limpo permanece intacto, e um registro durável de consumo impede repetição em
caso de publicação interrompida da confirmação.

As evidências do macOS vinculam o domínio launchd e o UUID da sessão de inicialização,
identidades de criação dos PIDs, descendentes observados, grupos de processos retidos
e sockets Unix do diretório de execução. Elas incluem workers que não são Node. As
barreiras de host e de tempo de vida do processo compartilham o `kern.bootsessionuuid`
estável; alterações no texto legado de `kern.boottime` nunca são evidência de
reinicialização. Um recibo legado sujo é preservado e só pode ser vinculado ao UUID
atual por meio de reconciliação selada explícita. Recibos legados de encerramento
limpo permanecem válidos para inicialização comum; a montagem de logs mantém
gravadores legados ativos não comparáveis. Os horários de criação dos processos são
coletados em UTC por meio de um único contrato de identidade compartilhado para
recuperação de logs, evidências nativas do owner e coordenação de rollout. Uma
identidade legada em horário local permanece ambígua enquanto seu PID estiver ativo;
alterar o fuso horário do observador não pode comprovar a morte do processo nem
liberar uma barreira de atualização. Novos planos de recuperação do macOS usam o
protocolo 2, portanto ferramentas de recuperação anteriores os recusam em vez de
interpretar incorretamente a identidade UTC. Use a ferramenta de recuperação e o owner
atuais para esse plano; um owner legado exige um procedimento de recuperação
compatível revisado separadamente. Os journals de rollout mantêm um campo legado de
criação nulo junto ao tempo de vida canônico para que backends mais antigos mantenham
conservadoramente um gravador ativo durante o rollback. Diferentemente dos cgroups do
Linux, os grupos de processos não podem revelar um processo não registrado que se
desacoplou e foi adotado por outro processo pai antes da observação. Forneça a coorte
completa registrada e audite a drenagem de forma independente; observações nativas
incompletas recusam a recuperação. A recuperação nunca envia sinais aos processos nem
adota seus handles. Consulte o
[procedimento de recuperação pela CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do owner {#changing-owner-log-routing}

Uma unidade launchd gerada pela versão atual do Omnitron preserva stdout estruturado
juntamente com stderr; o systemd usa o journal nativo. Consulte
[journals do owner e do supervisor](./observability.md#owner-and-supervisor-journals)
para caminhos e limites de retenção. Unidades launchd geradas anteriormente ainda
podem conter `StandardOutPath=/dev/null`.

Para uma correção apenas de logging, mantenha exatamente o runtime do owner, o
executável Node, os argumentos, o ambiente e a política de reinicialização. Faça
backup da unidade instalada e altere somente o destino de stdout. Prepare o rollback
antes de descarregar o job: alterar apenas um plist em disco não corrige o stdout do
owner ativo. Pare o backend e o owner de forma graciosa, verifique o recibo de
encerramento limpo do owner, recarregue o job corrigido e depois restaure o backend e o
inventário exato de aplicações. Confirme que novos registros JSON e stderr chegam ao
destino. Se a inicialização ou a integridade das aplicações falhar, pare os jobs
candidatos de forma graciosa e recarregue a unidade salva com o mesmo runtime fixado.
Preserve bancos de dados e dados de experimentos; não restaure um snapshot obsoleto de
banco de dados sobre novas gravações. Um encerramento incerto do owner exige
reconciliação, não um segundo owner automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após o rompimento de um socket privado. Cada conexão verifica novamente a propriedade e as permissões do socket e, em seguida, confirma a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com prazo de requisição de quatro segundos; uma requisição lenta de monitoramento não pode acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambos são resolvidos depois que a operação correspondente é concluída com êxito.

Requisições simultâneas de observação compartilham a mesma operação pendente. A ativação da reprodução aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente porque uma sondagem periódica já está em andamento. Uma falha de gravação ou confirmação ainda deixa registros no diário do proprietário e gera o diagnóstico de entrega; a conclusão de uma observação por si só não comprova a entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP de frota se reconectam na próxima chamada após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` continuam utilizáveis: cada chamada resolve o serviço em relação à conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou simultâneas a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Entidades principais separadas ou conexões com propriedade independente exigem instâncias separadas do Netron com IDs únicos.

Handshakes de transporte binário têm tempo de vida limitado. A desconexão rejeita imediatamente uma conexão não concluída; interromper o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia de uma conexão anterior não pode excluir o peer substituto com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Trata-se de um resultado desconhecido, não de um timeout de requisição. **Ela nunca é reproduzida automaticamente:** uma resposta ausente não comprova que uma mutação não foi confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve reenviá-la. Streams ao vivo e referências pertencentes à conexão antiga precisam ser reabertos por seu consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas usa um protocolo separado: diários/caixas de saída retêm os IDs originais até que um commit no banco de dados seja confirmado, de modo que confirmações perdidas possam ser reproduzidas com segurança. Consulte [captura, persistência e reprodução](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ao vivo e manipuladores de eventos arbitrários não adquirem entrega durável por meio de uma reconexão de transporte.

Atualize os consumidores de longa duração para este cliente antes de depender da substituição do backend. Atualizar o backend não substitui o código do cliente já carregado em outro processo; consumidores mais antigos que mantêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência independentemente do backend, especialmente para aplicações com verificações de integridade de runtime registradas.

## Sondas de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos antigos de socket Unix antes de considerar sua remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita fechar a conexão imediatamente antes que uma aplicação mantida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da gravação. Um fechamento esperado antes do handshake é um evento de depuração; uma falha de gravação em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de gravação de transporte: uma falha em uma RPC de aplicação exige sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: ele inclui a configuração resolvida e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Necessidade de status somente leitura enquanto a RPC pública estiver indisponível | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não foi desativado | `omnitron backend abort /absolute/private/handoff-ID.json` retoma o backend original |
| Backend desativado ou falha no candidato; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| O sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, confirma esse processo existente |
| Retenção `prepared` em instalação gerenciada de usuário no macOS após a origem restaurada publicar `ready` e encerrar | `omnitron --json backend recover --certified-source --check`, seguido de `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação na mesma versão |
| O marcador do backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione o processo ou aborte uma preparação que ainda não foi desativada |
| O proprietário morreu, o inventário mudou ou o checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| O commit no diário é incerto | A recuperação lê a concessão durável antes de preparar outra época |

Os checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reproduzidos após alterações não relacionadas de configuração ou de aplicação.

Em instalações gerenciadas de usuário no macOS em que o backend anterior encerrou enquanto o proprietário permaneceu em `prepared`, a recuperação de origem preparada exige um guardião substituto que anuncie `preparedSourceRecoveryProtocol: 1`. A substituição do guardião verifica tanto o PID encerrado quanto o descarregamento da supervisão do launchd entre `bootout` e `bootstrap`, e registra `started` antes de `bootstrap` para que retomar uma etapa interrompida nunca emita chamadas duplicadas de `bootout` ou `bootstrap`. Sob uma retenção durável, o guardião cancela apenas o ticket original exato ainda não confirmado e solicita um único ticket substituto com seu `controllerId` persistido, em vez de repetir uma confirmação perdida.

Ao verificar a infraestrutura recuperada em uma transferência `preparedSource`, uma sonda de integridade congelada do Docker com tempo limite esgotado (`exitCode: -1`) só pode ser substituída por uma sonda posterior aprovada (`exitCode: 0`) quando o ID do contêiner, `startedAt` e o estado em execução/saudável forem idênticos e os timestamps avançarem estritamente. `omnitron backend installation --recovery` separa verificações de ambiente de verificações de gravador e informa as categorias exatas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Durante a continuação com `--certified-source`, a rotação do pool de workers é permitida apenas quando a composição das aplicações, as gerações, os observadores e as contagens de workers coincidirem e a adoção nativa da infraestrutura for verificada novamente.

## Diagnósticos e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` informa o PID/identidade do proprietário, época do controlador, fase, idade da observação e bloqueios. A ausência de conexão com o proprietário torna o estado das aplicações desconhecido. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` informa `connected`, `unavailable` ou `owner-changed`, o timestamp da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos é considerada indisponível mesmo antes que uma requisição com falha retorne. `omnitron backend status` usa o endpoint independente de status de controle caso o inventário de aplicações não possa ser lido. Configurações do Console → Geral exibe as mesmas informações de conexão e o PID do guardião de supervisão independente; sua barra de status marca as contagens de aplicações retidas como obsoletas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, sondagens rotineiras de status e verificações de transferência trocam identidades de processo, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê seu trecho final sob demanda. Durante uma atualização gradual, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` continua lendo os registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário/backend capturam registros completos da aplicação em um diário SQLite privado e, em seguida, confirmam os IDs e o conteúdo exatos somente após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não pode corrigi-lo. Observações ao vivo não confirmadas podem ser reproduzidas após a substituição, e o estouro de buffer continua sendo um diagnóstico visível. Use o [status de ingestão](./observability.md#interpreting-diagnostics) e os recibos de replicação para avaliar a entrega durável independentemente do buffer ao vivo.

As funções humanas de visualizador, operador e administrador, além da identidade explícita de observador da malha, podem ler o status do backend. A ativação de artefatos exige o socket Unix de administrador local. Administradores HTTP não podem obter esse endereço privado de controle. O Netron aplica a política de métodos para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta autenticada em HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local de aplicações permanece no proprietário. Os transportes públicos do backend se reconectam durante uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório isolado de estado do daemon para testes ou para uma instância configurada separadamente. Os contêineres do Console têm um nome específico da instância e um rótulo de propriedade; a instância padrão mantém `omnitron-nginx`. Um contêiner legado precisa comprovar propriedade por meio de sua montagem de configuração antes de poder ser substituído ou interrompido. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Os caminhos de aplicação e a infraestrutura de stack não são remapeados; listeners distintos e configuração própria de infraestrutura ainda são necessários. Não altere o `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador autônomo pode distribuir e ativar um backend Omnitron em até
128 servidores Linux remotos registrados com supervisão independente do systemd. Todos
os alvos devem ter uma chave de host SSH fixada, um proprietário de execução saudável e um guardião
que anuncie `kernelHandoff@1`. O controlador atualiza os servidores na ordem
solicitada e verifica cada transferência antes de contatar o próximo servidor para ativação.
Os processos de aplicação permanecem com o proprietário existente.

O planejamento de frota executa o `backend upgrade --check` padrão do candidato em cada
nó. A CLI, o Console e uma atualização local usam, portanto, os mesmos contratos de proprietário,
escopo atestado de banco de dados e regras de compatibilidade de migração. Um worker autônomo
verifica seu registro SQLite; um controlador ou worker inscrito também verifica o
registro PostgreSQL. Metadados de checksum compatíveis exigem um guardião que consiga
verificá-los. Alterações reais de esquema ainda exigem a transição separada de banco de dados;
a frota não aplica migrações nem contorna uma recusa do guardião. O supervisor
revalida as identidades do candidato e as identidades ativas ao aplicar o plano revisado.

Para um guardião mais antigo, qualifique sua transição em Linux nativo antes da janela
de manutenção. Execute a fixture do repositório em um host nativo isolado ou use o
fluxo de trabalho **Qualify a managed backend handoff** com os commits completos em execução e candidato
e a versão exata de Node de destino. A publicação no GitHub e no npm não é necessária
para qualificação a partir de fontes locais verificadas. O resultado deve identificar exatamente os
artefatos e papéis de runtime testados; um teste apenas em contêiner não qualifica
a supervisão nativa de serviços. O teste inicia uma aplicação, substitui o guardião,
verifica a identidade do proprietário e exercita uma atualização e um rollback do backend enquanto verifica
requisições e logs da aplicação.
O cenário nativo completo atualiza o guardião primeiro e, em seguida, verifica a substituição e o rollback do backend sob esse guardião, a recuperação após falha e o rollback do guardião com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardião original e qualifica apenas essa operação mais restrita.

A mesma fixture nativa também qualifica uma substituição do proprietário de execução com
`--owner-roundtrip`. Ela verifica se o escopo revisado contém exatamente sua
aplicação privada de contador e nenhum contêiner próprio, e então usa a parada
padrão da stack vinculada ao digest. A mesma operação funciona com o backend antigo mantido
e o candidato; esta fixture não qualifica a extensão separada de retenção
de infraestrutura. Ela confirma o encerramento limpo do proprietário antigo, seleciona o candidato
pela CLI pública e reinicia serviços exclusivos de teste do sistema operacional. A stack deve permanecer
parada até uma inicialização explícita. A fixture repete a sequência para o rollback,
compara exatamente o diário de migrações existente e verifica se todos os processos
de teste registrados foram encerrados. O diário do produtor é comparado com linhas duráveis
de log no SQLite em ambas as trocas de proprietário: os timestamps e o texto multilinha devem coincidir,
sem perdas nem duplicatas. Cada serviço privado de proprietário/guardião no Linux é limitado
a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes.
Este cenário exige uma pausa da aplicação em uma instalação
real; uma transferência de backend bem-sucedida não qualifica a substituição do proprietário.

O proprietário de execução, o guardião e o backend em execução podem usar três
runtimes diferentes. Observe cada papel de forma independente e qualifique a combinação exata com
`--initial-guardian` e `--initial-backend`; ambos assumem o artefato do proprietário por padrão
quando omitidos. O rollback restaura cada papel original. Por exemplo, a partir da
raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma stack de desenvolvimento e uma release fixada da aplicação na
mesma substituição de proprietário, adicione `--application-sdk <installed-package>` e
`--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA da
release revisada da aplicação. Antes de criar serviços, a fixture verifica o
nome do pacote instalado, o carimbo de build limpo e o commit. O resultado registra o
commit do framework da aplicação junto com o commit e o hash do artefato do
proprietário de execução. Isso oferece suporte a um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata do Node.
A fixture usa dados privados da aplicação e jobs exclusivos do launchd/systemd. O Linux
exige permissão para criar seus serviços isolados do sistema. A qualificação nativa do GitHub
inclui a substituição e o rollback do proprietário com as versões anterior
e candidata selecionadas; um proprietário em execução versionado separadamente ainda precisa ter sua
combinação exata de papéis verificada antes da ativação.

Para um projeto que precise de um controlador MASTER, use a mesma fixture com
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Este é um modo separado de
`--owner-roundtrip` e `--backend-only`. O arquivo JSON deve pertencer ao usuário atual, ser um arquivo regular,
ter permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um banco
de dados PostgreSQL de loopback separado e passe sua URL como `OMNITRON_DATABASE_URL`.
O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()`
para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna
`{ success: true }` somente após suas asserções passarem. A fixture comum gerencia o
ciclo de vida nativo do proprietário/guardião e a limpeza; o cenário não deve iniciar outro
daemon anônimo nem duplicar migrações. Fixtures externas de banco de dados/armazenamento continuam
sob responsabilidade de quem chama. Um `DOCKER_HOST` Unix explícito é encaminhado ao
runtime nativo com seletores concorrentes de contexto/TLS do Docker limpos.

Os arquivos de unidade do sistema operacional da fixture são criados de forma exclusiva e rastreados por identidade, conteúdo
e permissões. Um plano verificado do guardião autoriza apenas sua substituição exata;
a limpeza recusa um arquivo substituído. Isso protege serviços não relacionados mesmo quando
a configuração ou a transição é interrompida. Estas são ferramentas isoladas de qualificação,
não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade com falha registra sua fase de transição, resultados e durações separados de HTTP e RPC do proprietário, identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido da fixture. A aplicação também relata gravações lentas da evidência de log esperada da fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sonda mesmo quando uma fase posterior falha. O coordenador interrompido mantém seu stdout, stderr e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa dos artefatos. Uma falha de processo filho é relatada imediatamente em vez de ser repetida como verificação de prontidão. Os prazos das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida são bem-sucedidas; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardião](#updating-the-guardian) para a
instalação única. A transferência de frota começa somente depois que o guardião oferece suporte ao
protocolo. O primeiro runtime de gerenciamento deve ser instalado por um caminho
nativo qualificado separadamente, em vez de solicitar que um guardião mais antigo execute uma
transferência de frota não suportada.

### Publique o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit limpo do Git para cada arquitetura Linux
distinta e versão exata do Node presente na frota. Importe os diretórios selados
usando a conta de daemon do controlador. Um pipeline de release pode executar
essa etapa uma vez por variante. Vários servidores podem reutilizar a mesma
compilação.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma e a versão do Node
de destino, o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem
de bytes. Importar repetidamente a mesma compilação é seguro. Um runtime
diferente para o mesmo commit e destino exige resolver a divergência de
compilação. O publicador consegue admitir arquiteturas externas sem executar o
binário do Node contido no pacote. Apenas o publicador local pode fornecer
caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo compactado antes da extração e
restaura as permissões de cada arquivo regular validado antes de verificar o
hash do runtime selado. Os bits de execução permanecem idênticos mesmo quando o
serviço usa `umask 077`; o receptor não altera a máscara de todo o processo.
Bits especiais de permissão, entradas graváveis pelo grupo ou por outros
usuários, links fora da estrutura validada do arquivo compactado e alterações
de propriedade são recusados. A distribuição não altera o runtime selecionado
nem inicia um backend.

### Distribua, revise e ative {#distribute-review-and-activate}

Para uma implantação canário seguida de produção, substitua pelo commit real de
40 caracteres e pelos nomes dos nós registrados. Sem argumentos de nó, o
controlador seleciona todos os nós remotos registrados em ordem de nome. O
controlador local tem seu próprio procedimento de transferência.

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
exata do catálogo, transfere-a pela conexão SSH cadastrada e solicita que a
instalação receptora a verifique e armazene. O staging preserva a seleção ativa.
Omita `--stage` para inspecionar compilações já instaladas via
`omnitron backend install <runtime>`. Um único destino bloqueado impede a
ativação de todo o plano. Um plano bem-sucedido registra o artefato exato de
reversão, o candidato, a revisão atual da seleção
(`preflightSelectionRevision`, exibida por `fleet rollout status` e mostrada no
Console em **Detalhes do proprietário e da reversão**), o PID do backend, o
proprietário e o inventário da aplicação. Ele também vincula o digest da
configuração efetiva e os IDs e revisões exatos das operações de backup. A CLI e
o Console exibem essas permissões de cancelamento antes da aplicação; os
arquivos de backup concluídos são retidos. Se uma transição de sistema Linux de
schema 5 não tentada tiver sido concluída de forma independente por uma
instalação direta, reconcilie-a com
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
e descarte uma entrada obsoleta `pending: 'prepare'` do diário com
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

No Console, abra **Nós → Atualizações gerenciadas do backend → Planejar atualização**.
Escolha um commit do catálogo e selecione os servidores na ordem do canário, ou
escolha explicitamente **Todos os nós remotos registrados**. Uma seleção vazia
não autoriza a frota inteira. Ative **Fazer staging a partir do catálogo do controlador**
se a distribuição for necessária. Revise os resultados por servidor e escolha
**Aplicar plano revisado**. O parâmetro `?rollout=<plan-id>` da URL de Nós e
`fleet rollout status <plan-id>` referem-se à mesma operação persistida. A CLI
e o Console exibem o estado geral do lote e o resultado de cada destino. Se a
preparação estiver bloqueada, inspecione o destino afetado no Console ou o campo
`data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O
motivo descreve a verificação que falhou. Por exemplo, se o guardião relatar
uma operação em andamento, inspecione essa operação antes de preparar um novo
plano. O recibo original permanece disponível sob seu ID.

O painel avançado do pacote de código-fonte do workspace relata uma operação
legada separada. Após cada transferência bem-sucedida, o controlador verifica a
prontidão da aplicação e a identidade do proprietário e continua para o próximo
servidor. Se o seu procedimento de aceitação também exigir o avanço de uma marca
d'água de replicação, o sucesso de uma transação pública ou a inspeção do
resultado por um operador, use um plano para o canário. Conclua essa verificação
antes de enviar um segundo plano para os servidores restantes. Sessões
administrativas podem preparar, iniciar e reconciliar um rollout. O acesso de
leitura permite que operadores e visualizadores acompanhem o progresso. Cada
operação de servidor verifica novamente a autoridade do administrador que a
iniciou.

Uma rotação saudável do pool pode alterar um PID ou um digest de inventário após
a qualificação. Se o despacho ainda não tiver começado, crie um novo plano e
revise suas novas identidades. Mantenha o recibo original para auditoria. Uma
recusa por dados desatualizados não comprova que uma ativação aconteceu nem que
uma reversão foi executada. Após o despacho, inspecione o ID original. Acompanhe
uma operação que ainda esteja em execução e reconcilie um resultado incerto
antes de criar outro plano.

A recuperação automática segue a concessão comprovada do controlador ao sucessor
e preserva a configuração revisada. Sua lista de cancelamento é vazia: a
reversão não pode cancelar backups iniciados após a revisão original. Uma nova
tentativa ativa deve ser concluída antes que a reversão possa drenar. Planos
históricos sem admissão de backup revisada permanecem legíveis, mas não podem
ser ativados; prepare um novo plano para o protocolo atual.

### Reverta um nó aceito {#reverse-an-accepted-node}

Reverta um destino saudável e aceito com sucesso usando um novo ID de plano.
Informe exatamente um nó e use o commit completo de origem anterior. Seu runtime
retido já está instalado, portanto omita `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Inspecione o JSON antes de aplicar. Confirme que há exatamente um destino pronto
e que a identidade do proprietário e o PID permanecem inalterados. O campo
`previous` deve corresponder ao runtime aceito. O campo `candidate` deve
corresponder ao SHA-256 completo salvo para esse nó no recibo de avanço. O JSON
expõe os hashes completos.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Se a prontidão tiver sido degradada, interrompa novas atualizações e inspecione
a seleção, o proprietário e o inventário. Reconcilie primeiro um recibo incerto.
A reconciliação observa o resultado sem revertê-lo. Um plano de reversão
recusado exige um procedimento de recuperação com fencing revisado
separadamente.

### Acompanhe um lote ou recupere uma transferência interrompida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a
CLI aguarda a qualificação antes de enviar a identidade revisada. Use `--json`
para automação e `--request-id <uuid>` quando um chamador precisar de
planejamento idempotente. O mesmo ID vincula o commit solicitado, a seleção de nós
e a opção de staging. Fechar um cliente após o envio mantém o trabalho aceito no
controlador.

Em caso de falha na ativação, o controlador interrompe o despacho dos nós
seguintes e registra o resultado observado. Antes do despacho, uma recusa mantém
a versão atual em execução. Um destino `failed` pode indicar um runtime
original, PID e revisão de seleção inalterados. Um destino `rolled-back` exige
evidência de ativação seguida de retorno ao runtime anterior fixado. Apenas
observar o artefato anterior não comprova uma reversão.

Um candidato confirmado cuja prontidão falhou pode ser devolvido quando o
guardião ainda verifica a propriedade. Os nós concluídos com sucesso
anteriormente mantêm suas versões aceitas. Um lote pode, portanto, ficar em
`failed` enquanto um destino anterior está em `succeeded` e os destinos seguintes
nunca foram despachados. A CLI e o Console mantêm esses resultados por destino,
incluindo o resultado autoritativo da reconciliação enquanto uma leitura de
acompanhamento estiver indisponível.

Um recibo `uncertain` pós-despacho bloqueia um novo rollout até que a
reconciliação verifique evidências em tempo real. A reconciliação observa o nó
sem repetir a transferência nem reparar uma aplicação não saudável. Se a
identidade não puder ser comprovada, a operação permanece incerta. Após revisar
um resultado terminal, crie um novo plano para os nós restantes.

Clusters com múltiplos controladores eleitos exigem fencing no lado do receptor
entre líderes; esse fluxo recusa o despacho nessa configuração. Atualizar o
proprietário de execução, alterar versões do Node ou aplicar mudanças de schema
exige, cada um, uma transição qualificada separadamente. O contêiner local do
Console segue o procedimento de publicação do seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do
arquivo de serviço revisado, inclusive sob uma umask de processo restritiva. Ela
grava um arquivo regular temporário exclusivo, sincroniza seus dados em disco,
verifica novamente a identidade e o conteúdo originais e, em seguida, substitui
o arquivo de forma atômica e sincroniza seu diretório. Um link simbólico em
qualquer um dos caminhos ou uma alteração simultânea recusa a substituição em
vez de seguir o link.
