---
id: "pt-br/omnitron/backend-handoff"
slug: "/pt-br/docs/omnitron/backend-handoff"
title: "Substituição do backend"
description: "Substitua um plano de controle enquanto um proprietário residente mantém os processos de aplicação."
locale: "pt-br"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Substituição do backend {#backend-replacement}

A execução residente separa o backend do processo que detém as aplicações. `omnitron backend upgrade` substitui o backend enquanto o proprietário residente mantém PIDs das aplicações, pools, rotas de topologia local, observadores e captura de logs em disco. Requisições da CLI e do Console pausam durante a substituição e reconectam em seguida; isso não garante disponibilidade ininterrupta do plano de controle.

A execução residente é opcional (opt-in) em sistemas POSIX. Ela oferece suporte à operação não gerenciada e a serviços separados do sistema operacional para o proprietário da execução e o guardião do backend. Um layout legado de serviço único é recusado: desanexar um processo filho não estabelece propriedade independente de serviço. Substituir o proprietário ou seu runtime Node ainda exige uma janela de manutenção da aplicação.

Para uma introdução visual à terminologia de proprietário, guardião, topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Escolha o mecanismo de atualização {#choose-the-update-mechanism}

| Finalidade | Ponto de entrada | Limite |
| --- | --- | --- |
| Atualizar a supervisão local, o Console e as stacks registradas | `runtime update prepare` / `apply` | Revisa o plano local completo e pode reiniciar as aplicações listadas; consulte [atualizações locais de runtime](./cli.md#local-runtime-updates). |
| Substituir o backend residente local | `backend upgrade <sealed-dist>` por meio do seu supervisor local | Mantém o proprietário e os processos de aplicação. A frota não pode atualizar seu controlador iniciador. |
| Substituir backends gerenciados remotos | `fleet rollout` ou Console **Nodes → Managed backend updates** | Usa builds selados e um único recibo durável compartilhado entre CLI e Console. |
| Inicializar um guardião independente mais antigo | `backend guardian prepare` nativo e `apply` revisado | Uma janela separada e qualificada antes de usar `kernelHandoff@1`. Mantém o backend e o proprietário selecionados. |
| Substituir o pacote de workspace de um host acoplado | `fleet upgrade` ou Console **Advanced · workspace source bundle upgrades** | Usa o contrato legado de host/aplicação e pode reiniciar aplicações. Hosts supervisionados de forma independente exigem o caminho de backend gerenciado. |

A primeira transição de um daemon acoplado para um proprietário independente ainda exige uma janela de manutenção da aplicação. Nem um plano de frota nem uma atualização do guardião transfere a propriedade da aplicação para um novo processo proprietário.

Em uma atualização local de runtime, a integridade de cada aplicação registrada por `prepare` permanece como o piso de aceitação durante `apply` e até a aceitação final. Uma nova verificação que aponte integridade pior recusa a atualização antes da admissão ou de alterações de processo e mantém o plano revisado intacto. Uma integridade melhor, por si só, não altera o digest da revisão. As verificações de geração, configuração, função de runtime e infraestrutura continuam valendo; uma rotação de worker ainda pode invalidar a geração ou o inventário revisado.

A aceitação final abrange todas as funções, prontidão das aplicações, observadores de código-fonte, inicializações mantidas, Console e infraestrutura nativa sob um único prazo de observação. A prontidão transitória de inicialização difere de propriedade conflitante e de um resultado desconhecido. Uma observação expirada ou perdida preserva o recibo não confirmado; use `runtime update reconcile <digest>` para aceitar um candidato em serviço totalmente observado sem outra reinicialização. Consulte [atualizações locais de runtime](./cli.md#local-runtime-updates) para a decisão e os comandos de recuperação.

A instalação nativa de serviço retorna antes que o RPC do backend esteja pronto. Durante a observação de inicialização revisada, o `status` em JSON relata `DAEMON_UNAVAILABLE` e uma ausência estruturada (`stopped`, `stale`, `silent` ou `unknown`). Os três primeiros permanecem pendentes dentro do prazo compartilhado; falhas de transporte desconhecidas e identidades conflitantes interrompem a aceitação. RPC ausente nunca é tratado como sucesso nem como permissão para iniciar outro proprietário.

Na `main` atual, a inicialização a frio assume a criação do Console por meio do mesmo serviço de ciclo de vida usado pelos comandos explícitos da CLI. O plano revisado seleciona o Console de destino para uma atualização e o Console anterior exato para restauração, inclusive quando o backend temporário de recuperação tem outra versão. Um Console anteriormente desabilitado permanece desabilitado. A atualização de runtime observa esse resultado em vez de iniciar um `webapp start` concorrente. Transferências quentes de backend mantêm o Console em serviço. Quando a recuperação precisa de ativos do Console de uma versão diferente, o inicializador a frio deve anunciar `coldConsoleProtocol: 1`. A recuperação verifica essa capacidade e o artefato retido do Console antes de parar o candidato; um inicializador mais antigo sem suporte deixa o recibo e os processos disponíveis para inspeção.

A recuperação também deve funcionar quando o backend nunca ficou pronto. `xec update local-stage` compila e instala uma CLI de reparo selada sem selecioná-la nem exigir um backend em serviço. Essa CLI pode recuperar um recibo exato mais antigo sem ativar seu próprio runtime. No macOS, um caminho restrito de recuperação verifica de forma independente um proprietário candidato vazio, ocioso e não reivindicado, seu guardião, o artefato selecionado e evidências de processos nativos. Ele registra esse proprietário em retirada antes de parar seus serviços e, em seguida, usa a restauração do plano original. Um backend ativo, aplicação, worker, operação pendente ou identidade de processo desconhecida recusa esse caminho. O recibo nunca é editado manualmente, e as verificações normais de recuperação do backend em serviço permanecem ativas.

A admissão de backup da atualização local acompanha o recibo nativo durável entre a substituição e a restauração do backend. Os agendamentos são retomados depois que um recibo terminal é persistido, sem uma notificação separada de liberação. Operações de backup desconhecidas mantêm suas reivindicações de recursos; uma atualização de runtime concluída não as resolve.

Verifique se a ferramenta de atualização em execução implementa esse contrato e inspecione as funções de runtime observadas de forma independente; apenas preparar ou instalar um artefato não o ativa.

## Compatibilidade do proprietário {#owner-compatibility}

Um envelope RPC compatível não implica comportamento de ciclo de vida compatível. Um backend selado declara os contratos de proprietário que exige; o proprietário anuncia os contratos que implementa. O contrato atual `stackControl@1` inclui intenção durável de stack, barreiras de admissão e encerramento confirmado de processos. A parada de stack e a admissão de inicialização cobrem o mesmo prefixo completo de stack, incluindo aplicações mantidas com nomes aninhados legados. A observação e a recuperação não podem reiniciar tal aplicação enquanto sua stack pai estiver bloqueada pela barreira.

O contrato opcional de proprietário `executionScopes@1` reutiliza esse mecanismo durável para `{ project, stack, application? }`. As operações privadas do Netron `inspectExecution`, `stopExecution` e `enableExecution` vinculam a parada de uma aplicação à sua geração de inicialização e à revisão da stack pai. Uma barreira filha sobrevive a uma reinicialização do proprietário; habilitar o pai não pode removê-la. Retomar o filho exige sua revisão de intenção observada. A recuperação de stack instalada recusa um filho bloqueado separadamente antes de iniciar qualquer processo. Proprietários mais antigos são recusados antes de qualquer alteração de RPC ou de estado de recuperação.

Esse contrato é uma primitiva do proprietário. A operação pública nomeada `stop` ainda controla a execução atual sem gravar essa barreira filha durável; ela não deve ser usada para prometer exclusão após a recuperação na inicialização. Também não há seletor no Console ou na CLI para alternar uma aplicação entre sua árvore de trabalho e uma versão publicada. Ativá-lo exige uma transição de proprietário, independentemente de uma atualização do backend. Antes de fazer downgrade do proprietário, reconcilie as barreiras filhas explicitamente: um proprietário legado não as compreende.

O contrato opcional `stoppedStackReconciliation@1` permite que uma inicialização local explícita de stack reconcilie o grafo completo de aplicações de uma stack parada, seja sua origem uma versão selecionada ou a configuração de desenvolvimento registrada. O proprietário valida a revisão atual do pai, cada geração mantida e a ausência de handles de processo ativos. Ele revoga observadores de código-fonte obsoletos e retira apenas os registros ausentes do grafo selecionado. Logs, arquivos de versão, infraestrutura e outras stacks permanecem intactos. A parada e a reconciliação compartilham uma única fronteira de execução em andamento; uma inicialização paralela não pode reabrir a stack.

O controlador confirma sua seleção de versão existente no SQLite por trás da barreira durável de parada. Uma gravação com falha, resposta perdida ou falha no observador deixa a stack bloqueada pela barreira para inspeção e nova tentativa ou reversão explícita. A inicialização ou retomada automática nunca retira registros mantidos. Esse contrato é opcional para a transferência do backend; proprietários mais antigos continuam oferecendo suporte a membros de stack inalterados e recusam uma alteração no grafo antes que o controlador mude a seleção. Atualizar o proprietário em si ainda exige uma janela de manutenção da aplicação. Consulte [alterando as aplicações de uma stack local](./releases.md#changing-a-local-stacks-applications).

Execute a **CLI do candidato** com `backend upgrade <sealed-dist> --check` antes de planejar a ativação. Isso valida a identidade e os contratos do proprietário da instância selecionada antes de delegar a um guardião ou drenar o backend. A verificação é executada novamente antes de preparar uma transferência, e o candidato verifica seu proprietário de forma independente antes de assumir o controle. Um proprietário mais antigo sem declaração de capacidade não consegue atender a um novo requisito. Uma incompatibilidade de versão também é recusada; não se presume que um número de versão maior seja compatível com versões anteriores.

`backend status --json` expõe `execution.ownerCapabilities`. Um campo ausente significa que o backend não relata esses contratos; um objeto vazio significa que seu proprietário não anunciou nenhum. `handoffSupported: true` descreve o mecanismo de transferência, não compatibilidade com todos os backends futuros. Se um contrato obrigatório estiver ausente, mantenha o backend atual em execução e prepare uma transição controlada de proprietário com inventário de aplicações, orçamentos de prontidão e reversão. Nunca contorne a recusa substituindo os arquivos ativos ou alterando uma capacidade anunciada.

A verificação prévia do candidato tem um prazo de 30 segundos. Falhas preservam um código estruturado `BACKEND_PREFLIGHT_*` com o hash do runtime, PID filho, tempo decorrido, última fase de carregamento relatada, status de saída e saída de erro (stderr) limitada. O JSON da CLI mantém os mesmos detalhes de erro transportados pelo Netron. Uma mensagem de progresso de carregamento é apenas diagnóstica: a admissão ainda exige uma resposta bem-sucedida do protocolo. Um tempo limite esgotado com a fase `not-reported` significa que nenhum progresso válido foi recebido; isso não estabelece uma causa específica nem justifica ativar o candidato.

Uma atualização a quente exige `backendHandoffReviewProtocol: 1` no backend em serviço e em seu guardião. `--check --json` retorna uma admissão somente leitura contendo a identidade do controlador, o digest de configuração efetiva e as tentativas exatas de backup. Ele pode inspecionar um backup próprio conhecido enquanto a recuperação estiver `pending`; ele não publica um certificado de prontidão, não cancela trabalho nem autoriza a retirada. Resultados desconhecidos, restaurações e operações externas ainda bloqueiam a revisão.

Um `backend upgrade` autônomo é uma operação imediata: ele obtém uma nova admissão nessa invocação. Um `--check` separado é uma inspeção, não uma aprovação salva. Planos de frota e de local-sync mantêm sua admissão revisada entre chamadas.

A aplicação da admissão usa as verificações de revisão compare-and-set do diário de operações de backup. Uma tentativa revisada concluída é observada sem repetição. Uma nova tentativa ou uma revisão ativa alterada exige um novo plano. Após a drenagem, o controlador congela seu ponto de verificação (checkpoint) e compara o registro, as definições efetivas, as declarações de infraestrutura resolvidas e IDs nativos, o ambiente de execução, a concessão do proprietário e o inventário de aplicações com a revisão. O candidato verifica a infraestrutura nativa em relação a esse ponto de verificação congelado exato antes da retirada. Uma confirmação de preparação perdida não é tentada novamente: inspecione o tíquete original e o ponto de verificação antes de continuar.

## Primeira transição {#first-transition}

Execute `omnitron backend status --json` antes de planejar uma atualização. `mode: coupled` significa que o backend detém diretamente a posse dos seus workers. Esses forks e threads em execução não podem ser transferidos para outro processo-pai sem alterar seu ciclo de vida. **A primeira transição exige uma reinicialização controlada da aplicação.** O comando de atualização recusa um daemon legado antes de drenar ou interromper qualquer processo.

Durante uma janela de manutenção aprovada, preserve a configuração atual, os registros de projeto, o inventário em execução e o build anterior. Mescle o trecho a seguir na configuração existente do daemon; não substitua as configurações de autenticação ou acesso:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

O diretório deve pertencer ao usuário do daemon, ter permissão `0700` e ser curto o suficiente para caminhos de socket Unix (o socket gerado mais longo deve caber em até 100 bytes). Checkpoints e sockets usam `0600`. A configuração deve ser serializável; hooks executáveis pertencem aos módulos de bootstrap da aplicação.

Comece a partir de um artefato de backend selado e verifique a integridade da aplicação, a prontidão, os PIDs filhos, a associação ao pool e a integridade do runtime registrado. Os workers de bootstrap da aplicação usam o adaptador Omnitron e a instância Titan instalados na aplicação, preservando a identidade de DI de forma independente da árvore de dependências do backend. Um adaptador incompatível ou ausente é recusado com um erro explícito.

## Compilar e selar {#build-and-seal}

Compile e teste em um checkout separado ou diretório de staging. Nunca recompile dependências sob uma aplicação em execução. A árvore de código-fonte deve estar limpa e o backend deve conter um `BUILD.json` válido.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

O freezer copia o fechamento de dependências de runtime instalado e o executável atual do Node para uma nova árvore pertencente à conta da instância, reescreve os links de pacotes dentro do artefato e registra os hashes dos arquivos em `RUNTIME.json`. Ele não executa scripts de instalação, atualizações de pacotes nem operações de rede. Argumentos opcionais `package=compiled-package-directory` selecionam explicitamente pacotes compilados do workspace; suas versões devem corresponder ao grafo instalado. Mantenha o artefato selado atual para rollback. Se o pacote incluir o Console, sua saída completa deve estar presente em `webapp/dist/index.html`; um diretório `webapp` parcial é rejeitado. Pacotes headless omitem esse diretório. Inclua o frontend antes de selar, em vez de modificar um artefato instalado.

Use o executável do Node e a CLI do artefato ao iniciar essa versão:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Instalação permanente e inicialização a frio {#permanent-installation-and-cold-start}

`backend upgrade` instala tanto a versão candidata quanto a de rollback no repositório permanente da instância antes de drenar o backend. Cada diretório é endereçado pelo seu SHA-256 completo em `$OMNITRON_HOME/runtime/releases/`. A cópia nunca move nem reescreve uma versão em execução. O executável do Node, o backend e o fechamento de dependências copiados são revalidados antes da publicação e execução; um diretório existente com conteúdo diferente é recusado.

O seletor de inicialização é armazenado transacionalmente em `runtime/state.db`, usando o armazenamento de estado existente do daemon com durabilidade completa do SQLite. Ele registra a versão atual, a versão anterior, a revisão do seletor e uma versão de launcher fixada separadamente. Um lease exclusivo de instalação impede atualizadores ou seletores concorrentes; o lease de um instalador morto pode ser recuperado. A inicialização a frio compartilha esse lease até que o daemon seja inicializado, eliminando a condição de corrida entre a seleção de versão e o arquivo de PID.

Após a primeira atualização bem-sucedida, use o ponto de entrada estável:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Para um `OMNITRON_HOME` diferente, o launcher fica no diretório `runtime/bin` dessa instância e preserva o caminho da instância. Ele segue a versão selecionada e usa o próprio Node dessa versão. Os fluxos normais de inicialização em segundo plano e em primeiro plano também respeitam o seletor. Um artefato selecionado ausente, modificado ou incompatível gera um erro, nunca um fallback implícito para um checkout do código-fonte.

A inicialização em primeiro plano libera o lease de instalação após a inicialização, mantendo o processo do daemon em execução. Um launcher que encaminha para o runtime selecionado aguarda esse processo e preserva seu código de saída. A qualificação da CLI nativa cobre a inicialização em segundo plano, a inicialização instalada em primeiro plano e o encaminhamento a partir de outro runtime, incluindo encerramento via RPC e uma invocação repetida contra um daemon já em execução.

Para preparar uma instalação enquanto o backend e o execution owner estiverem parados:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` apenas copia e verifica. `select` recusa um backend ou owner em execução, uma ativação inacabada e uma transição de migração incompatível. Use `upgrade` para uma instalação residente em execução. Selecionar uma versão não reproduz novamente um checkpoint de handoff antigo: uma inicialização a frio normal lê o registro de projetos e a configuração atuais. Um owner ativo com aplicações existentes ainda exige recuperação validada em vez de reconciliação na inicialização.

A intenção de ativação é persistida de forma durável antes da retirada; o seletor só confirma após as verificações de prontidão pública e identidade das aplicações. Se o coordenador morrer ou a publicação falhar, a ativação inacabada bloqueia a inicialização a frio. `backend recover` pode verificar e confirmar um sucessor já pronto sem iniciar um segundo controlador; caso contrário, ele restaura o rollback verificado após comprovar que o backend está ausente e o inventário do owner permanece inalterado. O diagnóstico administrativo e a recuperação continuam acessíveis pelo launcher estável durante esse estado. Após uma ativação bem-sucedida, a versão de gerenciamento comprovada torna-se o bootstrap de recuperação; uma candidata com falha não pode substituí-la. Um rollback legado posterior mantém essa versão de gerenciamento capaz.

`execution/active-backend.json` continua sendo um recibo de diagnóstico. O banco de dados de instalação é o seletor de inicialização. Não há exclusão automática de versões: mantenha as versões selecionada, de rollback e do launcher, além de todo artefato ainda usado por um owner ou aplicação. Em particular, instalar um backend permanente não realoca um owner já em execução a partir de seu artefato original.

## Substituir o backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` valida tanto o artefato candidato quanto o de rollback sem drenar requisições. A ativação repete a validação antes da retirada. Arquivos de migração de banco de dados alterados são recusados por padrão. Uma expansão compatível do schema principal exige o plano exato e separado descrito abaixo. Uma substituição também inspeciona o histórico de migrações existente por meio do executor Kysera compartilhado do Omnitron antes de abrir o tráfego público de entrada. Migrações pendentes, alteradas ou desconhecidas não aprovadas recusam prontidão; essa verificação nunca cria histórico nem aplica migrações. Registros legados sem checksums permanecem explicitamente não verificados por `omnitron migrate verify --daemon`. Aplicar uma migração separadamente não contorna a verificação de compatibilidade do artefato.

A substituição avança por estes marcos:

1. Rejeite sessões SSH ativas, transferências de arquivos, pipelines e builds de release. Drene chamadas RPC já admitidas, operações de propriedades, tarefas do Netron e reconciliação de infraestrutura até suas respostas.
2. Verifique e instale os artefatos candidato/rollback; valide a identidade e as especificações nativas dos contêineres. Capture a posse de projetos, o backoff de novas tentativas, a configuração de monitoramento e as identidades das aplicações em um checkpoint privado.
3. Pause a coleta de métricas e a avaliação de alertas. Conclua a coleta de quaisquer amostras filhas solicitadas e persista o lote aceito. Aguarde a conclusão do processamento de alertas já em andamento. Assim que essas etapas tiverem sucesso, registre a nova concessão do controlador antes de permitir sua primeira mutação. O owner verifica a época em escritas e confirmações.
4. Retire apenas os serviços do backend. O owner continua executando as aplicações e capturando os logs.
5. Inicie o candidato e adote a infraestrutura existente. Abra o RPC público e retome a coleta de métricas assim que o candidato estiver pronto.
6. Verifique a prontidão pública, a identidade do owner, a época, os PIDs das aplicações, os horários de início e as contagens de reinicialização. Só então conclua a retirada.

**Se o handoff expirar antes da retirada.** O backend em serviço retoma a coleta.
Verifique `omnitron --json backend installation` para uma ativação inacabada e
`omnitron --json status` para as gerações do owner e das aplicações.
`omnitron --json metrics` mostra a última escrita confirmada, as amostras na fila e
a contagem descartada neste processo.

Um backend em serviço compilado a partir de `0f4b697b` ou de um descendente informa o que estava
aguardando no prazo limite de 30 segundos. Por exemplo, `child metric sampling` identifica uma
coleta pendente, `metric storage flush` identifica a persistência e
`writing the firing delivery receipt` identifica uma escrita no banco de dados após o envio de um alerta.
`pendingSamples` e `writing` mostram a fila de métricas naquele instante.
A persistência de métricas pode terminar enquanto uma notificação ainda está sendo entregue.
Builds mais antigos relatavam um único timeout de métricas para todas essas esperas.

Um pool pode substituir um worker após o handoff de acordo com sua política normal de reciclagem. Compare primeiro o inventário capturado no momento da transferência. Para uma alteração posterior de PID, associe o ID do worker no log do owner ao seu motivo de reciclagem (por exemplo, `max_lifetime`) e ao seu código de saída.

Um candidato com falha é parado e o artefato anterior é iniciado sob uma nova época. O rollback não reutiliza uma concessão antiga. Uma falha ao comprovar a identidade ou a preservação do inventário interrompe a recuperação automática em vez de adivinhar quais processos encerrar ou reinicializar.

Um serviço que falhou antes de criar um contêiner pode transferir seu estado de falha quando a inspeção nativa do Docker confirmar que o contêiner está ausente. O checkpoint vincula essa ausência separadamente do serviço desejado e de seu erro; o candidato verifica isso novamente e preserva a falha. Um daemon do Docker indisponível não constitui evidência de ausência. Um contêiner previamente observado que esteja ausente, uma identidade/especificação de contêiner alterada ou um checkpoint legado sem essa evidência ainda recusam a transferência. O handoff não repara a infraestrutura nem torna saudável um serviço com falha.

### Verificar um recibo de montagem anterior {#historical-mounts}

Alguns backends mais antigos registravam as montagens na ordem retornada pelo Docker.
Durante o handoff, o candidato verifica cada contêiner mantido uma vez. Se a
comparação canônica divergir, o candidato pode comparar o
recibo anterior completo com as mesmas observações em sua ordem original.
Ele não pode misturar formatos de comparação entre serviços nem tentar ordenações alternativas.

Após uma correspondência, o monitor usa comparações canônicas. Ele mantém a
aprovação original para recuperação e verifica os recursos novamente no retorno. Se alguma
evidência obrigatória estiver ausente, o handoff é interrompido. Um arquivo de gateway alterado precisa de uma
[atualização de configuração revisada](./releases.md#prepare-gateway) separada. Um
contêiner em execução por si só não consegue comprovar qual configuração seus workers carregaram.

## Recuperação após uma falha do backend {#recovery-after-a-backend-crash}

Um backend residente selado mantém um diário privado de recuperação ao lado do socket do proprietário, em `execution/recovery.db`. Ele reutiliza o armazenamento SQLite do daemon com `synchronous=FULL`. Antes de alterar o registro contábil de propriedade, ele invalida de forma durável o certificado anterior; uma falha na escrita recusa a mutação. O último snapshot permanece disponível de forma privada para diagnóstico, mas nunca é aceito como um certificado de recuperação atual.

A cada cinco segundos, um backend em repouso lê seu proprietário, o registro de projetos e o registro contábil de infraestrutura sem drenar o tráfego de entrada, provisionar contêineres ou pausar aplicações. Ele publica apenas uma geração estável sem nenhuma mutação de execução ou operação de ciclo de vida inacabada. Sessões SSH ativas, transferências, pipelines e builds impedem a certificação. Snapshots inalterados não são reescritos. `execution.recovery` relata `pending`, `ready` ou `unavailable` com o motivo; uma operação pendente não é uma falha de integridade da aplicação.

Execute `omnitron backend recover` sem um checkpoint para restaurar um backend que sofreu falha a partir do seu certificado atual. Ele recusa um controlador ativo, uma ativação inacabada, um artefato selecionado não verificado ou diferente, um registro de projetos alterado externamente, uma concessão de proprietário/controlador alterada ou qualquer diferença no inventário de aplicações registrado. A adoção da infraestrutura verifica as especificações reais dos contêineres antes da prontidão pública. A recuperação obtém uma nova concessão com fencing e usa o mesmo caminho de substituição validado de uma atualização planejada; ela nunca reproduz novamente a inicialização das aplicações ou migrações.

Uma falha durante uma mutação pode deixar a recuperação sem certificação. Um inventário de processos alterado, incluindo uma reinicialização de aplicação após o certificado, também exige reconciliação em vez de adoção automática. Use o motivo relatado e o diário privado para investigar; não interrompa um proprietário ativo para fazer a verificação passar. Se a própria recuperação for interrompida após preparar sua concessão, a instalação do runtime registra o checkpoint explícito de transferência para `omnitron backend recover /absolute/private/handoff-ID.json`.

Controles adicionais direcionados de recuperação e atualização:

- **Rollback de candidato certificado:** se um backend candidato já publicou
  seu próprio certificado de recuperação antes de uma verificação final de
  inventário falhar, visualize e aplique o rollback com
  `omnitron backend recover <checkpoint> --certified-candidate --check` e
  `--review <sha256>`.
- **Recuperação a frio pelo estado atual:** depois que um gravador revisado
  encerra sob uma retenção `unconfirmed`, inspecione
  `omnitron backend installation --recovery` (`userServiceBinding`) e revise a
  recuperação com `omnitron backend recover --current-state --check` seguido de
  `--review <digest>`.
- **Checkpoint do guardian e atualização pré-verificada:** prepare uma
  substituição do guardian a partir de um checkpoint de recuperação existente
  com `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  ou execute uma atualização vinculada a um arquivo de verificação salvo com
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Relato de progresso e sincronização local automatizada:** defina
  `OMNITRON_UPDATE_PROGRESS=1` para transmitir eventos de progresso delimitados
  por quebra de linha no stderr durante `omnitron --json runtime update`. Para
  um escopo de desenvolvimento local inalterado, use
  `pnpm exec xec update local-auto --status` e
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (ou
  `pnpm exec xec host-update` para atualizações de host).
- **Compatibilidade de rollback do Studio e do Flows:** antes de reverter um
  controlador para uma versão selada mais antiga, verifique
  `shared/controller-journal-formats.json` (`studioProviders: 1`) e drene ou
  bloqueie turnos ativos de equipes do Studio, sessões simultâneas de
  adaptadores e transferências de fluxos entre pares; um controlador mais
  antigo, anterior a um formato de diário, não consegue reabrir com segurança
  registros mais recentes de salas ou de transferências de fluxos.

O diário não instala por si só um supervisor de sistema operacional nem garante recuperação em caso de falha do proprietário ou do host. O modo não gerenciado ainda exige que um operador ou controlador externo invoque a recuperação após comprovar que o backend está inativo.

## Supervisão independente pelo SO {#independent-os-supervision}

Com `executionHost.enabled`, `omnitron service install --prepare` grava um plano revisável em `runtime/supervision-plan` sem parar processos nem carregar serviços do SO. O plano contém a configuração privada de runtime e ambas as definições de serviço. Para um backend ativo, a preparação exige seu certificado de recuperação atual e obtém o ambiente a partir desse processo. Ela aguarda até 15 segundos por um certificado pendente, liberando o lease de instalação entre as tentativas para que o publicador possa avançar. Cada tentativa repete as verificações de admissão; o certificado deve corresponder tanto ao PID atual do backend quanto ao runtime selecionado. Uma espera expirada relata a recusa concreta e não publica nenhum plano parcial. Essa espera nunca para processos nem ignora a validação de recuperação. A instalação retém o ambiente preparado durante a pausa em vez de substituí-lo pelos valores do shell que está instalando. Um owner ativo não gerenciado não pode alterar a titularidade do serviço do SO no local: conclua um desligamento inicial controlado antes de `omnitron service install`. A instalação recusa um backend ou owner em execução em vez de pará-los implicitamente.

O plano padrão fixa ambos os papéis no runtime selecionado. Para preparar um owner instalado diferente, use `omnitron service install --prepare --owner-runtime <sha256>`. O verificador comum de artefatos confere seus bytes selados, sua compatibilidade nativa e suas capacidades de execução em relação ao backend selecionado. O plano registra ambos os hashes e renderiza cada papel a partir do seu próprio executável; a instalação exige os mesmos hashes de owner e de backend selecionado e o mesmo escopo de serviço. Isso permite uma combinação de recuperação explicitamente qualificada sem editar os arquivos de serviço gerados. Isso não estabelece compatibilidade de aplicação ou de esquema de dados: qualifique-as separadamente, incluindo quaisquer limitações de observação de fontes.

Após parar a instância, repita `omnitron service install --prepare` para revisar um owner instalado diferente ou um backend recém-selecionado. A preparação valida a estrutura, a instância, o diretório de execução, o escopo de serviço e as identidades nativas de papel do plano salvo. Ela copia o ambiente privado salvo exatamente como está, incluindo seus segredos, mesmo quando o shell da preparação não possui as variáveis correspondentes. Um registro salvo inválido é recusado; a preparação não o substitui pelos padrões do shell. Revise o novo plano antes de instalar. A instalação continua recusando seleções alteradas de owner ou backend até que uma preparação explícita tenha registrado esses vínculos.

A preparação e a instalação compartilham a trava de operação do runtime. A instalação também exige que os jobs do launchd estejam descarregados, ou que as unidades do systemd estejam inativas sem nenhum job na fila, e verifica novamente as evidências de processo antes de gravar os arquivos ativos. Resultados desconhecidos de consulta ao SO recusam a instalação. Para uma janela planejada de owner, exija primeiro um certificado de recuperação pronto, um guardian pronto sem operação pendente e uma seleção de runtime estabilizada; um certificado pode ficar pronto antes que uma transferência termine.

Para uma janela de manutenção de owner, revise e pare cada stack de aplicação com `stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com seu digest de revisão. Isso retém bancos de dados, caches, outros contêineres da stack, titularidade e releases selecionadas, enquanto desabilita de forma durável a retomada de aplicações e bloqueia inicializações por observador/recuperação. Confirme a saída dos processos e cada recibo por nó antes de desligar os serviços nativos do owner. Não substitua por uma parada completa da stack quando o plano exigir que a infraestrutura permaneça disponível. Contêineres retidos por si só não comprovam segurança na recuperação da aplicação ou do esquema de dados; qualifique as releases exatas e a recuperação de domínio separadamente. Depois que o novo owner for verificado, inicie explicitamente as releases revisadas e verifique a saúde delas. Uma reinicialização do backend ou do owner não deve desfazer silenciosamente a parada de manutenção.

O owner é executado em `dev.omnitron.owner` no macOS ou em `omnitron-owner.service` no Linux. O serviço daemon existente executa um guardian, que detém todas as gerações de backend. Ele usa as mesmas funções de substituição e recuperação certificada que a CLI. Atualizações e recuperações pela CLI delegam por meio de seu socket Unix privado, de modo que um sucessor iniciado via shell não pode escapar da supervisão do SO. A identidade privada de controle do backend selecionado determina o diretório base da instância antes da busca do supervisor; um socket público personalizado nunca é redirecionado para a instância padrão do shell invocador. A recuperação obtém a instância a partir do checkpoint validado ou do journal certificado e verifica seu diretório de execução. Um guardian recusa a atualização ou recuperação de outra instância. Nenhum endpoint HTTP público expõe esse socket.

Uma inspeção periódica de saúde do guardian não representa uma operação de operador. Um comando pode reservar admissão enquanto essa inspeção somente leitura termina, por no máximo dez segundos. Um segundo comando, uma recuperação ativa ou um desligamento é recusado. A admissão repete as verificações de isolamento antes de iniciar o trabalho. Um comando cujo tempo expirou nunca é executado depois, e `operationPending` inclui o comando reservado. A correção reside no guardian: substituir apenas o backend não consegue atualizar o comportamento de admissão de um guardian mais antigo.

Antes de aceitar o owner gerenciado, o backend verifica os PIDs principais nativos do launchd/systemd, seu processo pai guardian e, no Linux, cgroups separados de owner/backend. Sinalizadores de configuração ou ambiente por si só não estabelecem isolamento. Os pontos de entrada de serviço verificam seu artefato fixado antes de importar o runtime. Os candidatos de backend permanecem no grupo de processos do guardian; o owner e os processos de aplicação permanecem em seu serviço separado.

Se um backend morrer, o guardian o restaura apenas a partir de um checkpoint certificado ou de uma ativação interrompida registrada. Se o guardian morrer, o SO o reinicia e as mesmas verificações de titularidade se aplicam. As novas tentativas de recuperação usam backoff limitado e preservam o motivo quando o estado não pode ser comprovado. `omnitron service status` lê os diagnósticos do guardian mesmo enquanto o backend está indisponível; os arquivos privados `execution/supervisor.log`, `supervisor-state.json` e `backend-startup.log` fornecem as evidências subjacentes. Um backend ativo não verificado nunca é duplicado nem encerrado automaticamente.

O serviço de owner deliberadamente não reinicia após uma falha na mesma inicialização do host. Algumas aplicações clássicas usam grupos de processos separados, portanto um novo owner não pode presumir que todos os processos de seu antecessor desapareceram. Um recibo durável distingue desligamento limpo, uma nova inicialização do host e titularidade incerta. Reconcilie os processos sobreviventes antes da recuperação do owner; alterar apenas o recibo não constitui reconciliação. Um `omnitron down` normal para tanto os serviços quanto as aplicações, e `omnitron up` os inicia novamente. Reinicializações pelo SO apenas do backend retêm as aplicações quando um checkpoint certificado está disponível.

Para o escopo de sistema, faça a preparação como o proprietário não root da instância com `omnitron service install --scope system --prepare` e, em seguida, peça a um administrador para instalar os arquivos de unidade revisados nos caminhos informados. As unidades de sistema nomeiam essa conta explicitamente. Não prepare o runtime da aplicação como root nem copie segredos para diretivas de ambiente da unidade. O registro privado de supervisão retém os valores de ambiente de runtime necessários; as definições de unidade carregam apenas o caminho da instância.

### Migrando um nó Linux existente {#migrating-an-existing-linux-node}

Um daemon acoplado detém seus processos de aplicação. Sua primeira transição para serviços de sistema independentes exige uma reinicialização controlada das aplicações. Substituições subsequentes do **backend** retêm o owner, os PIDs das aplicações e os vínculos de dependência de runtime. Substituir o próprio owner ainda exige uma janela de manutenção.

Prepare uma cópia selada usando o executável Node e as dependências instaladas daquele nó. Antes de parar qualquer coisa, valide seus leitores de bootstrap da aplicação, a saúde operacional, as permissões do socket privado, a identidade do supervisor nativo e o ambiente salvo. Salve a configuração antiga, as definições de unidade, os registros de projeto e os backups online do SQLite; prepare as novas unidades de owner/backend e um procedimento concreto de rollback paralelamente à instalação em execução.

Uma substituição de owner também exige verificações de recuperação a frio da aplicação em ambas as direções. Execute a admissão comum de release em relação aos registros de projeto reais, às entradas de configuração e aos arquivos selecionados para o candidato e para o rollback. Um handle de inicialização retido de uma aplicação em execução não comprova que um novo owner consiga carregar sua release após essas entradas mudarem. Verificações bem-sucedidas de transferência de backend por si só não qualificam essa recuperação. Resolva desvios de declaração antes da janela; não ignore a verificação de digest durante a recuperação.

Processos filhos de bootstrap e pools usam o `cwd` declarado da aplicação, recorrendo ao diretório do projeto como fallback. Arquivos persistentes pertencem a esse local ou a um diretório de dados explicitamente configurado, nunca ao runtime selado do owner. Valide esse limite com processos filhos reais; um hash de pacote inalterado não justifica gravações inesperadas em uma árvore de runtime instalada.

Preserve a conta existente da instância, o diretório home e os vínculos de dependência da aplicação. Alterar uma instalação legada pertencente a root para outra conta é uma migração separada: isso pode afetar arquivos da aplicação, credenciais e acesso a contêineres. O fluxo automático `service install --prepare` continua exigindo uma conta não root para novas instalações de sistema. Uma migração revisada por administrador de uma instância existente pertencente a root deve reter explicitamente essa identidade e os caminhos privados de controle; isso não autoriza um segundo daemon nem sockets compartilhados.

Durante a janela aprovada, desabilite a observação de arquivos, pare as aplicações graciosamente, verifique se seus processos encerraram e, então, desative o daemon antigo. Habilite a execução residente, selecione o runtime selado e instale os dois serviços supervisionados de forma independente. Inicie o owner antes do backend. Confirme o inventário original de aplicações, a saúde operacional, o certificado de recuperação pronto, os cgroups nativos separados e a entrega durável de logs antes de prosseguir para outro nó.

Planeje a inicialização de processos e a prontidão de domínio separadamente. Um processador de streams pode estar online enquanto reconstrói uma janela completa de observação; uma conexão saudável ou um PID em execução não é evidência de que suas saídas sejam utilizáveis. Defina o orçamento de aceitação a partir dos requisitos reais de dados da carga de trabalho, da latência de inicialização e da cadência de amostragem. Por exemplo, uma janela de entrada de cinco minutos pode exigir mais um minuto inteiro na fronteira. Um timeout genérico de saúde de quatro minutos forçaria um rollback desnecessário e criaria uma segunda lacuna nessa entrada.

Registre a última verificação pendente, seu motivo e o tempo de espera decorrido. Uma conexão bem-sucedida posterior substitui um erro de socket anterior no diagnóstico; não relate esse erro obsoleto quando a saúde de domínio for o bloqueio real. Preserve o resultado de saúde original e retenha as saídas dependentes até que ele seja aprovado. Nunca fabrique completude, reproduza uma previsão perdida nem reinicie repetidamente um coletor saudável para limpar um aviso de janela de dados. Inclua os mesmos requisitos de prontidão na verificação de rollback. Se a restauração do runtime tiver sido bem-sucedida, mas a prontidão dos dados estiver pendente, relate esses estados separadamente e verifique a recuperação antes de encerrar o registro de manutenção.

O rollback restaura a titularidade do serviço, a configuração e o runtime retido. Ele deve primeiro comprovar que o novo owner e seus processos de aplicação foram parados. Mantenha os logs recém-gravados, confirmações de replicação e dados de aplicação: não restaure um snapshot do SQLite anterior à transição sobre eles. Retenha o runtime da transição que falhou e os journals de execução para diagnóstico.

A implantação remota de aplicações reconhece um backend gerenciado selado e estabilizado por meio de seu runtime selecionado, de seu processo pai guardian nativo e dos cgroups separados de owner/backend. Uma seleção obsoleta ou um processo incompatível é recusado. O fluxo de trabalho acoplado `fleet upgrade` recusa um nó supervisionado de forma independente antes de parar ou revincular qualquer aplicação. Use `fleet rollout` para backends gerenciados remotos registrados e `backend upgrade <sealed-runtime>/packages/0/dist` para o supervisor local. Mantenha os pacotes de framework ainda referenciados por aplicações.

## Metadados de checksum em migrações existentes {#checksum-metadata-on-existing-migrations}

Adicionar um checksum declarado a uma migração procedural existente não altera a operação de esquema dela. A verificação de compatibilidade compartilhada usada pela seleção a frio e pela substituição de backend admite essa alteração somente quando todos os arquivos e pastas de migração permanecem inalterados e a sintaxe executável do registro é idêntica após a remoção dessas propriedades literais de checksum. Nomes, ordem, vínculos `up`/`down` importados e referências de migração SQL devem permanecer inalterados. Entradas dinâmicas, corpos alterados, hooks, instruções extras e a substituição de um checksum já declarado são recusados. A inspeção analisa os registros sem importá-los nem executar código de migração.

Um guardian mais antigo ainda compara o registro completo byte a byte. A CLI candidata explica essa limitação antes de drenar qualquer coisa. Use a [transição existente do guardian](#updating-the-guardian) para instalar um guardian com `migrationChecksumMetadata: 1`, mantendo o backend selecionado, o proprietário de execução e os processos da aplicação. Em seguida, repita `backend upgrade --check` e a transição revisada do backend. Isso não exige a substituição do proprietário; outras alterações de capacidade do proprietário continuam sendo uma operação de manutenção separada.

Nenhuma linha do histórico de migrações é reescrita ou adotada por essa verificação de compatibilidade. Checksums nulos históricos permanecem desconhecidos, incluindo seus horários originais de execução. O rollback para um registro mais antigo pode remover declarações de checksum, mas nunca remove checksums registrados do banco de dados. Esse runtime mais antigo pode não conseguir verificar essas declarações; ele não deve ser reportado como uma nova prova de integridade. Alterações de SQL/esquema ainda exigem o plano de esquema separado descrito abaixo.

## Expansão compatível de esquema {#compatible-schema-expansion}

Alterações de esquema e substituição de backend são operações separadas. `omnitron backend schema prepare` lê o banco de dados do master em execução e salva um plano privado; `omnitron backend schema apply` aplica ou retoma esse plano sob o mesmo bloqueio consultivo do Kysera usado pelas migrações normais do Omnitron.

Se o launcher ativo for anterior a esses comandos, invoque o candidato verificado diretamente: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Apenas instalar um artefato não o seleciona nem atualiza o launcher em execução. Após a ativação bem-sucedida do backend, o launcher estável passa a usar o release selecionado.

Antes de preparar, ative uma ponte de compatibilidade que suporte o protocolo de expansão de esquema 1 mantendo o registro de migrações existente. Para serviços independentes, atualize o guardian para um release que entenda planos de esquema. Ambas as etapas preservam o proprietário de execução e os processos da aplicação. Um backend legado sem o protocolo de compatibilidade é recusado.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

A preparação instala o candidato selado sem selecioná-lo ou executá-lo como backend. A partir do Omnitron 0.4.13, ela utiliza a mesma revisão recente de propriedade do repasse de backend: um backup conhecido e de propriedade local pode continuar enquanto o banco de dados é inspecionado. Essa revisão não cancela o backup nem certifica a recuperação. A aplicação do esquema ainda exige um certificado atual de recuperação ociosa; nenhuma DDL é autorizada apenas pela preparação. O plano identifica ambos os hashes completos de runtime, a instância, o banco de dados PostgreSQL real e a identidade do esquema, corpos de migração inalterados, o registro ordenado, os novos checksums exatos, o histórico atual e o proprietário mantido. Ele não contém senha do banco de dados. Apenas migrações explicitamente declaradas como expansões compatíveis com versões anteriores na política revisada do candidato se qualificam. Um novo nome de arquivo por si só é insuficiente. A política publicada na versão 0.4.13 abrange resultados de recibos de replicação, histórico de métricas, concessões de cluster e registros anuláveis de admissão de pipeline. Cada candidato declara suas expansões suportadas em `schema-expansion-policy.ts`. Um rollback de runtime mantém as colunas aditivas e seus dados. Ele não deve executar uma migração down destrutiva para apagar solicitações revisadas ou histórico de recuperação. Qualifique o runtime de rollback mantido em relação ao esquema expandido e à sua projeção DTO pública.

A aplicação verifica novamente a instância ativa e a seleção. Ela publica de forma durável o recibo exato de compatibilidade **antes** de executar qualquer DDL e, em seguida, verifica o histórico novamente na conexão bloqueada do Kysera. A aquisição de bloqueios no banco de dados é limitada a cinco segundos por bloqueio e as instruções individuais a sessenta segundos; um banco de dados bloqueado produz um erro, não uma espera ilimitada pelo esquema. Uma interrupção do coordenador pode deixar um plano aprovado pendente: execute novamente o mesmo comando `apply`. Adições já confirmadas são reconhecidas por seus checksums registrados e não são reexecutadas. Alterações de histórico não relacionadas, desvios (drift), definições ausentes ou um banco de dados diferente interrompem a operação.

O diário do daemon agora armazena novos checksums de conteúdo por meio da coluna anulável de checksum do Kysera. Nomes existentes, timestamps e checksums legados desconhecidos permanecem inalterados; isso não atesta códigos-fonte antigos retroativamente. A inspeção somente leitura nunca cria a coluna. Durante a configuração da migração, o Kysera a adiciona enquanto mantém seu bloqueio existente. O diário implantado e a identidade do bloqueio são mantidos.

Um runtime de compatibilidade aceita o histórico futuro de migrações somente quando um recibo privado corresponde ao seu próprio artefato imutável, aos corpos originais de migração, à identidade do banco de dados e a cada checksum futuro observado. Isso também suporta uma reinicialização a frio depois que uma migração é confirmada, mas o coordenador é encerrado antes de marcar o plano como concluído. Linhas futuras desconhecidas ou sem checksum são recusadas. Um runtime de compatibilidade não pode reverter migrações que não lhe pertencem.

Em builds que contêm `d52ccdde`, o alerta **Linux storage degraded** adiciona a migração PostgreSQL `018_host_storage_alert` no master e a migração `002_host_storage_alert` nos nós SQLite. Antes da expansão, execute um backend compatível capaz de distinguir alertas gerados localmente de eventos recebidos de um nó autenticado. O Omnitron verifica o gravador mantido e o corpo exato da migração. Um evento anterior cuja origem não possa ser estabelecida permanece no histórico como não verificado. O master vincula o novo esquema a ambos os runtimes selados em seu recibo local. Um nó SQLite aplica sua migração na inicialização e pode retornar a esse backend compatível com seu histórico local intacto. [Diagnóstico de armazenamento do host](./diagnostics.md#host-storage-health)

Para retornar à ponte mantida, use `backend upgrade <bridge-dist> --schema-plan <same-plan>`. O esquema permanece expandido. Tanto o upgrade quanto o rollback revalidam o plano aplicado e o banco de dados; `--schema-plan` não é uma substituição geral de compatibilidade. Mantenha o plano, o recibo, o índice de recibos e ambos os releases selados enquanto o rollback continuar sendo necessário.

A partir do Omnitron 0.4.13, uma instância gerenciada parada pode selecionar um runtime instalado usando as mesmas evidências aplicadas:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

O banco de dados é inspecionado por meio do ambiente gerenciado privado. O binário original de rollback permanece fixado; um candidato corrigido deve manter a árvore completa de migrações de master e de nós do destino. A aprovação publicada, a identidade do banco de dados, a ordem do registro, os checksums e o histórico são revalidados. A inspeção usa sessões PostgreSQL somente leitura. Nenhuma DDL ou nova aprovação está implícita. O requisito normal de serviço parado e a revisão de infraestrutura continuam valendo. Outros formatos persistidos, como um backup desconhecido revisado, podem proibir independentemente um backend mais antigo mesmo quando seu esquema SQL for compatível.

Após um rollback em nível de aplicação, o esquema aditivo pode já estar confirmado. Para um candidato corrigido com **definições de migração idênticas**, prepare um novo vínculo a partir do plano aplicado mantido:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

A preparação verifica os runtimes selados originais, a identidade do banco de dados, a ordem do registro, os corpos de migração, os checksums e o histórico completo de execução. Ela mantém a linha de base original; checksums legados desconhecidos permanecem desconhecidos. A aplicação do novo vínculo obtém o mesmo bloqueio de migração e não executa DDL quando a expansão revisada já estiver concluída. Um plano inacabado deve ser retomado primeiro; uma nova migração, um histórico alterado ou um runtime de rollback externo é recusado. O plano original e o recibo permanecem disponíveis para auditoria e rollback.

Esse fluxo de trabalho cobre atualmente expansões PostgreSQL do master. Transições SQLite em nós locais, alterações destrutivas de esquema, mudanças de ordem e edições em corpos de migração já implantados exigem uma implantação separada. Nenhum endpoint público do Console pode executar planos de esquema ou artefatos locais.

## Atualizando o guardian {#updating-the-guardian}

O comando `omnitron backend guardian` gerencia o guardian independentemente da seleção do backend e do proprietário de execução. Para serviços de usuário suportados e serviços de sistema Linux qualificados pertencentes ao root, `omnitron backend guardian prepare` salva um plano e `omnitron backend guardian apply` o aplica ou retoma:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Passe a raiz do runtime selado para `guardian prepare`, e não o subdiretório `packages/0/dist`. Esse diretório compilado é a entrada para `backend upgrade`; o instalador do guardian resolve seus próprios arquivos a partir do manifesto do runtime. A reversão revisada usa o artefato registrado de cada função quando essas versões diferem.

Use um runtime de gerenciamento que forneça `--check`. Ele lê o plano preparado e verifica novamente o backend selecionado, o proprietário, o inventário, as operações pendentes, a unidade nativa e o limite de parada do Linux sem iniciar a transição. Revise `phase: prepared` e `checked: true` antes da aprovação. Um plano concluído retorna seu recibo anterior com `checked: false`, o que não constitui uma nova verificação de prontidão. A aplicação executa as verificações novamente sob a concessão de instalação.

Após revisar as evidências atuais, aplique o mesmo plano separadamente.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Se o inicializador instalado for anterior a esses comandos, invoque diretamente o executável `node` do candidato e `packages/0/dist/cli/omnitron.js`. A preparação verifica e instala o runtime de gerenciamento selado, registra o arquivo de unidade carregado e as identidades atuais do proprietário e da aplicação, e salva um plano privado. Ela não interrompe serviços. O registro contém a configuração de supervisão e a unidade originais para recuperação; não publique seu conteúdo.

O backend em serviço fornece o caminho de seu socket público por meio de seu serviço de controle privado autenticado. A leitura dessa configuração não exige um certificado de recuperação. Com `backupHandoffProtocol: 1`, o plano também registra as tentativas de backup exatas de propriedade local que a transição pode cancelar. A preparação e `--check` apenas inspecionam essas operações. Restaurações, resultados desconhecidos e operações sem propriedade local confirmada continuam sendo bloqueadores.

A aplicação passa as referências revisadas para a transferência comum de backend. Uma tentativa que já foi concluída é observada sem repetição; uma tentativa ativa nova ou alterada exige um novo plano. Após drenar os backups aprovados, o backend obtém seu ponto de verificação estrito e registra uma intenção de ativação. Somente então o Omnitron interrompe o job nativo do sistema operacional do guardian, substitui sua unidade e configuração privada, e inicia o novo guardian. A versão existente do backend é restaurada com uma nova época de controlador. Os processos do proprietário e da aplicação permanecem em seu job separado. As requisições da CLI e do Console ficam pausadas enquanto o controle do backend é restaurado.

Se a resposta da preparação for perdida, o plano permanece em `preparing`. A continuação do mesmo plano deve observar seu ticket de controlador original; ele nunca repete uma preparação não confirmada nem infere sucesso a partir de uma resposta ausente.

Um pool pode reciclar um worker enquanto um plano aguarda revisão. Se a verificação somente leitura recusar um inventário alterado antes da desativação, prepare um novo plano e revise suas novas evidências de PID e inventário. Preserve o recibo antigo. Uma alteração após o início da transição exige a inspeção de sua fase e ponto de verificação originais.

O plano é retomável: execute o mesmo comando `apply` após uma interrupção do coordenador. Ele recusa unidades alteradas, um proprietário diferente, inventário de aplicação alterado ou uma ativação conflitante. Um plano concluído retorna seu recibo original sem iniciar outro processo; use `omnitron backend status` para consultar o estado atual. Para retornar a um guardian anterior, prepare um novo plano para seu runtime selado retido. Nenhuma migração de banco de dados é realizada, e as verificações de compatibilidade do candidato de backend permanecem em vigor.

A substituição do guardian suporta serviços de usuário do launchd/systemd e serviços de sistema Linux pertencentes ao root com uma unidade carregada que possa ser interrompida de forma independente. Para o escopo de sistema, a preparação verifica a unidade instalada, seu executável, propagação de parada, hooks e drop-ins. A aplicação verifica novamente essas propriedades e preserva a conta, o ambiente e o diretório de trabalho da unidade. Prepare e revise um plano de guardian separado para instalações anteriores à transferência isolada de frota. A atualização do runtime do proprietário de execução ainda exige uma janela de manutenção da aplicação.

No Linux, o cgroup completo do guardian deve conter apenas o guardian e o backend registrados, sem descendentes ocupados. Uma recusa relata o grupo relativo e os PIDs esperados/observados separadamente do estado de grupo congelado ou ambíguo. Uma inspeção de saúde pode iniciar brevemente outro processo no grupo raiz. Durante a preparação, o Omnitron pode aguardar até 1,5 segundo entre inspeções completas quando ambos os processos originais estão presentes. Ele verifica os mesmos tempos de vida dos processos e aceita o plano somente após a saída do processo extra. Se a recusa persistir, inspecione os PIDs relatados. Um processo ausente, um descendente ocupado ou um estado de grupo ambíguo reprova a inspeção. A revisão e a aplicação verificam o escopo atual imediatamente, incluindo a verificação antes de interromper a unidade.

O kernel define `cgroup.procs` como um conjunto não ordenado de processos e pode repetir um PID durante uma leitura. O leitor normaliza a ordenação e entradas repetidas, mantendo a rejeição estrita de processos adicionais ou ausentes. Os tempos de vida dos processos, as identidades dos executáveis e a pertinência ao cgroup são verificados independentemente duas vezes; a normalização não dispensa essas verificações. Consulte a [interface cgroup v2 do Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

O monitor de pontos de verificação de recuperação tenta novamente um snapshot ocupado uma vez após 250 ms. Isso evita amostrar repetidamente uma drenagem curta de métricas na mesma fase de um período compartilhado de cinco segundos. Um proprietário ocupado nunca é certificado: a geração do controlador, as operações em andamento e a revisão de propriedade ainda devem concordar. Um estado persistentemente ocupado permanece `pending`, e interromper o monitor cancela a nova tentativa agendada.

## Limites de encerramento do proprietário {#owner-shutdown-boundaries}

Uma atualização do proprietário é uma operação de manutenção separada de uma transferência de backend. Drene as aplicações por meio do serviço de controle privado do proprietário, verifique se seus PIDs foram encerrados, solicite o encerramento gracioso do proprietário e aguarde seu recibo limpo durável antes de descarregar ou substituir o serviço nativo. Um tempo limite excedido representa uma falha na transição; não inicie um segundo proprietário nem prossiga para o próximo host.

Novas unidades de proprietário do systemd usam `SendSIGKILL=no`, mantendo seu cgroup e `Restart=no`. Um tempo limite de parada deixa processos não resolvidos para recuperação explícita; ele não autoriza um encerramento forçado. Unidades já instaladas mantêm suas configurações antigas até uma atualização de unidade revisada. O launchd mantém seu tempo limite finito do sistema operacional: conclua o encerramento gracioso privado antes de descarregar seu job, em vez de definir um tempo limite infinito de encerramento do sistema.

O proprietário registra os estágios de encerramento (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Erros na parada da aplicação não ignoram a tentativa final de encerramento do gerenciador de processos. Qualquer falha na parada da aplicação, drenagem do gerenciador, encerramento ou etapa de persistência impede a emissão de um recibo limpo; chamadas repetidas de encerramento mantêm esse resultado com falha. Os tempos de vida dos PIDs nativos e os grupos de processos vazios ainda devem ser verificados independentemente. O `stopAll` público da aplicação mantém o gerenciador utilizável; apenas o proprietário/ciclo de vida executa seu encerramento terminal. Preserve um recibo não limpo e o diário nativo. A recuperação exige comprovação sobre o tempo de vida registrado do proprietário, o inventário de aplicações paradas e grupos de processos vazios no sistema operacional; alterar um recibo por si só nunca é prova. Mantenha essas evidências e o recibo original ao registrar uma reconciliação explícita.

A reconciliação explícita de falhas suporta launchd no macOS e serviços de sistema do systemd no Linux. A CLI sela a observação nativa antes de uma drenagem aprovada separadamente e, em seguida, verifica-a novamente antes de emitir uma confirmação de uso único. A preparação exige que todas as identidades registradas do proprietário anterior sejam comprovadamente encerradas e que não haja nenhum socket ativo do proprietário. Um backend/guardian sobrevivente e seu socket permanecem no inventário selado; eles não impedem a preparação de um plano revisável. Eles devem ser interrompidos, juntamente com todos os processos e sockets de aplicação registrados, antes da confirmação. A preparação nunca autoriza uma drenagem nem inicia um novo proprietário. O proprietário substituto verifica as mesmas evidências sob um bloqueio de kernel de descritor herdado (`lockf` no macOS, `flock` no Linux). A saída do auxiliar mantém o bloqueio retido pelo Node; a morte do processo o libera sem exclusão de arquivos de bloqueio obsoletos. O recibo não limpo original permanece intacto, e um registro durável de consumo impede a repetição em publicações de confirmação interrompidas.

As evidências do macOS vinculam o domínio do launchd e o UUID da sessão de inicialização, identidades de criação de PID, descendentes observados, grupos de processos retidos e sockets Unix do diretório de execução. Isso inclui workers que não são Node. As cercas de host e de tempo de vida do processo compartilham o `kern.bootsessionuuid` estável; a alteração do texto legado de `kern.boottime` nunca é evidência de reinicialização. Um recibo legado sujo é preservado e só pode ser vinculado ao UUID atual por meio de reconciliação selada explícita. Recibos legados de encerramento limpo permanecem válidos para inicialização comum; a montagem de logs mantém gravadores legados ativos incomparáveis. As criações de processos são coletadas em UTC por meio de um único contrato de identidade compartilhado para recuperação de logs, evidências nativas do proprietário e coordenação de implantação. Uma identidade legada em horário local permanece ambígua enquanto seu PID estiver ativo; alterar o fuso horário do observador não pode comprovar o encerramento do processo nem liberar uma cerca de atualização. Novos planos de recuperação do macOS usam o protocolo 2, portanto ferramentas de recuperação anteriores os recusam em vez de interpretar incorretamente a identidade UTC. Use a ferramenta de recuperação e o proprietário atuais para esse plano; um proprietário legado exige um procedimento de recuperação compatível revisado separadamente. Os diários de implantação mantêm um campo legado nulo de criação junto ao tempo de vida canônico para que backends mais antigos mantenham de forma conservadora um gravador ativo durante a reversão. Ao contrário dos cgroups do Linux, os grupos de processos não conseguem revelar um processo não registrado que tenha se desanexado e sido reassociado a outro pai antes da observação. Forneça a coorte registrada completa e audite a drenagem de forma independente; observações nativas incompletas recusam a recuperação. A recuperação nunca envia sinais aos processos nem adota seus identificadores. Consulte o [procedimento de recuperação via CLI](./cli.md#recover-after-an-execution-owner-crash).

## Alterando o roteamento de logs do proprietário {#changing-owner-log-routing}

Uma unidade do launchd gerada pelo Omnitron atual mantém stdout estruturado junto com stderr; o systemd usa o diário nativo. Consulte [diários do proprietário e do supervisor](./observability.md#owner-and-supervisor-journals) para caminhos e limites de retenção. Unidades do launchd geradas anteriormente ainda podem conter `StandardOutPath=/dev/null`.

Para uma correção apenas de registro de logs, mantenha exatamente o mesmo runtime do proprietário, executável do Node, argumentos, ambiente e política de reinicialização. Faça backup da unidade instalada e altere apenas o destino de stdout. Prepare a reversão antes de descarregar o job: alterar um plist apenas em disco não corrige o stdout do proprietário em execução. Interrompa o backend e o proprietário de forma graciosa, verifique o recibo de encerramento limpo do proprietário, recarregue o job corrigido e, em seguida, restaure o backend e o inventário exato de aplicações. Confirme se novos registros JSON e stderr chegam ao destino. Se a inicialização ou a integridade da aplicação falhar, interrompa os jobs candidatos de forma graciosa e recarregue a unidade salva com o mesmo runtime fixado. Preserve os bancos de dados e os dados de experimentos; não restaure um snapshot de banco de dados desatualizado sobre novas gravações. Um encerramento incerto do proprietário exige reconciliação, e não um segundo proprietário automático.

## Clientes RPC de longa duração {#long-lived-rpc-clients}

O backend também se reconecta ao proprietário de execução residente após o rompimento de um socket privado. Cada conexão verifica novamente a propriedade e as permissões do socket e, em seguida, confirma a identidade do proprietário antes de enviar cursores de eventos retidos, confirmações ou mutações. Um proprietário diferente nunca é adotado automaticamente. A sondagem de observação usa seu próprio transporte com um prazo de requisição de quatro segundos; uma requisição de monitoramento lenta não consegue acumular sondagens abandonadas nem interromper uma operação de aplicação de longa duração. Uma falha de confirmação gera um diagnóstico separado de uma falha de observação. Ambos são resolvidos após a operação correspondente ter êxito.

Requisições de observação concorrentes compartilham a mesma operação pendente. A ativação do replay aguarda essa operação, incluindo persistência e confirmação, em vez de retornar antecipadamente só porque uma sondagem periódica já está em execução. Uma falha de gravação ou confirmação ainda deixa registros no journal do proprietário e gera o diagnóstico de entrega; a conclusão de uma observação, por si só, não comprova entrega durável.

Os clientes retornados por `createDaemonClient()` e o cliente TCP da frota reconectam-se na chamada seguinte após uma desconexão do backend. Os handles de serviço obtidos com `client.service(name)` permanecem utilizáveis: cada chamada resolve o serviço em relação à conexão atual. O Netron continua responsável pela descoberta, serialização, propriedades remotas e transporte de streams.

Chamadas repetidas ou concorrentes a `Netron.connect(address)` compartilham um único peer persistente nessa instância. Uma substituição explícita cancela uma reconexão agendada obsoleta. Principais separados ou conexões com propriedade independente exigem instâncias separadas do Netron com IDs únicos.

Handshakes de transporte binário têm tempo de vida limitado. A desconexão rejeita imediatamente uma conexão inacabada; parar o Netron cancela handshakes pendentes e temporizadores de reconexão. Uma desconexão tardia de uma conexão prévia não consegue excluir um peer de reposição com a mesma identidade.

Uma invocação já enviada quando a conexão falha é rejeitada imediatamente com `TransportLostError`, incluindo seu `pendingPacketId`. Esse é um resultado desconhecido, não um timeout de requisição. **Ela nunca é reexecutada automaticamente:** uma resposta ausente não prova que uma mutação não foi confirmada. Inspecione o ID da operação ou o estado atual antes de decidir se deve despachar novamente. Streams ao vivo e referências pertencentes à conexão antiga precisam ser reabertos por seu consumidor.

Durante uma transferência ordenada, novas requisições e tarefas recebem uma recusa explícita `SHUTTING_DOWN` enquanto o trabalho admitido é drenado. Uma desconexão forçada ainda pode deixar uma resposta indisponível. A entrega persistida de logs e métricas é um protocolo separado: journals/outboxes retêm os IDs originais até que um commit no banco de dados seja confirmado, para que confirmações perdidas possam ser reprocessadas com segurança. Consulte [captura, persistência e replay](./observability.md#capture-persistence-and-replay). Chamadas RPC genéricas, streams ao vivo e manipuladores de eventos arbitrários não adquirem entrega durável a partir de uma reconexão de transporte.

Atualize consumidores de longa duração para este cliente antes de depender da substituição de backend. Atualizar o backend não consegue substituir código de cliente já carregado em outro processo; consumidores mais antigos que retêm um proxy de serviço bruto precisam de uma reinicialização controlada separada com a dependência atualizada. Fixe essa dependência independentemente do backend, especialmente para aplicações com verificações de integridade de runtime registradas.

## Sondagens de socket de curta duração {#short-lived-socket-probes}

O Titan PM verifica arquivos de socket Unix antigos antes de considerar a remoção. Uma conexão ativa permanece aberta até a primeira saudação do servidor, EOF ou um prazo limitado de 250 ms; apenas um `ECONNREFUSED` explícito em um caminho antigo e sem proprietário permite a remoção. Isso evita fechar imediatamente antes que uma aplicação retida envie sua saudação durante a inicialização do backend.

O Netron também cancela uma saudação não enviada quando a conexão é fechada e observa o resultado da gravação. Um fechamento esperado antes do handshake é um evento de depuração; uma falha de gravação em uma conexão aberta é um erro com `connectionId`, transporte e `phase: handshake`. Não suprima todos os erros de gravação de transporte: uma RPC de aplicação com falha exige sua própria avaliação de entrega.

## Operação interrompida {#interrupted-operation}

Verifique o erro do comando original e o diretório privado de execução antes de agir. Nunca imprima nem publique o conteúdo de checkpoints: eles incluem configuração resolvida e variáveis de ambiente.

| Estado | Ação |
| --- | --- |
| Precisa de status somente leitura enquanto o RPC público está fora do ar | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` informa a fase, `previousAdoptionChecked` e `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` ou `unconfirmed`) sem alterar o estado |
| Preparado, o backend original ainda não se aposentou | `omnitron backend abort /absolute/private/handoff-ID.json` o retoma |
| Backend aposentado ou candidato falhou; nenhum backend está ativo | `omnitron backend recover /absolute/private/handoff-ID.json` restaura o artefato anterior com uma nova época |
| Sucessor está pronto, mas a publicação da seleção foi interrompida | `backend recover` valida seu artefato, proprietário, época e inventário e, em seguida, confirma esse processo existente |
| Retenção `prepared` de usuário gerenciado no macOS após a origem restaurada publicar `ready` e encerrar | `omnitron --json backend recover --certified-source --check`, depois `--review <sha256>` para arquivar a retenção não confirmada e autorizar a continuação na mesma versão |
| Marcador de backend pertence a um processo ativo não relacionado ou ao backend ativo original | A recuperação recusa assumir o controle; inspecione-o ou aborte uma preparação que ainda não se aposentou |
| Proprietário morreu, inventário mudou ou checkpoint está obsoleto | A recuperação automática é recusada; reconcilie o estado real das aplicações antes de planejar a manutenção |
| Commit do journal é incerto | A recuperação lê a concessão durável antes de preparar outra época |

Checkpoints de recuperação descrevem uma substituição específica, não um backup continuamente atualizado do estado do projeto. Eles não devem ser reexecutados após alterações não relacionadas de configuração ou de aplicação.

Para instalações gerenciadas de usuário no macOS em que o backend anterior foi encerrado enquanto o proprietário permaneceu em `prepared`, a recuperação de origem preparada exige um guardião substituto anunciando `preparedSourceRecoveryProtocol: 1`. A substituição do guardião verifica tanto o PID encerrado quanto a supervisão do launchd descarregada entre `bootout` e `bootstrap`, e registra `started` antes de `bootstrap` para que retomar uma etapa interrompida nunca emita chamadas duplicadas de `bootout` ou `bootstrap`. Sob uma retenção durável, o guardião cancela apenas o tíquete original exato não confirmado e solicita um tíquete de substituição com seu `controllerId` persistido em vez de tentar novamente uma confirmação perdida.

Ao verificar a infraestrutura recuperada em uma transferência `preparedSource`, uma sondagem de integridade do Docker congelada por timeout (`exitCode: -1`) pode ser substituída por uma sondagem posterior bem-sucedida (`exitCode: 0`) apenas para o mesmo ID de contêiner, `startedAt`, estado em execução/saudável e carimbos de data/hora estritamente crescentes. `omnitron backend installation --recovery` separa verificações de ambiente de verificações de gravador e relata categorias exatas de `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` ou `missing`). Durante a continuação com `--certified-source`, a rotação do pool de workers só é permitida quando a associação de aplicações, gerações, observadores e contagens de workers corresponderem e a adoção da infraestrutura nativa for verificada novamente.

## Diagnósticos e acesso {#diagnostics-and-access}

`omnitron status --json` inclui `execution`; `omnitron backend status --json` relata o PID/identidade do proprietário, a época do controlador, a fase, a idade da observação e os bloqueadores. Uma conexão ausente com o proprietário torna o estado das aplicações desconhecido. O backend não infere que as aplicações pararam a partir de uma falha no canal de controle. `execution.connection` relata `connected`, `unavailable` ou `owner-changed`, o carimbo de data/hora da última observação bem-sucedida e um erro concreto. Uma observação com mais de cinco segundos fica indisponível mesmo antes que uma requisição com falha retorne. `omnitron backend status` usa o endpoint independente de status de controle caso o inventário de aplicações não possa ser lido. Configurações do Console → Geral exibe as mesmas informações de conexão e o PID do guardião de supervisão independente; sua barra de status rotula contagens de aplicações retidas como obsoletas e verifica a acessibilidade do backend de forma independente.

Quando tanto o proprietário quanto o backend contêm `df0cf685`, as sondagens rotineiras de status e as verificações de transferência trocam identidades de processo, integridade e cursores de eventos. Uma requisição pela saída recente de uma aplicação lê o final do registro sob demanda. Durante uma atualização contínua, um peer mais antigo continua usando o inventário completo. O comando comum `omnitron logs` ainda lê registros capturados, incluindo o histórico retido.

O buffer limitado de observação ao vivo do proprietário retém 10.000 eventos. Ele não é o arquivo durável de logs. Pares atualizados de proprietário/backend capturam registros completos das aplicações em um journal SQLite privado e, em seguida, confirmam IDs exatos e conteúdo somente após o commit no banco de dados e a projeção em arquivo. `capture: legacy-owner` identifica o caminho volátil mais antigo, cujas mensagens de log ao vivo podem ser truncadas em 4.096 caracteres; uma atualização apenas do backend não consegue repará-lo. Observações ao vivo não confirmadas podem ser reexecutadas após a substituição, e o transbordamento de buffer permanece como um diagnóstico visível. Use o [status de ingestão](./observability.md#interpreting-diagnostics) e os recibos de replicação para avaliar a entrega durável independentemente do buffer ao vivo.

Os papéis humanos de visualizador, operador e administrador, além da identidade explícita de observador da malha, podem ler o status do backend. A ativação de artefatos exige o socket Unix local de administrador. Administradores HTTP não conseguem obter esse endereço de controle privado. O Netron aplica a política de métodos para a identidade do chamador. A CLI local usa a identidade de administrador autorizada pelo sistema operacional no socket Unix. O Console usa a conta conectada via HTTP e WebSocket. Caminhos de artefatos executáveis são aceitos apenas pela interface administrativa local.

A topologia local de aplicações permanece no proprietário. Transportes públicos do backend reconectam-se ao longo de uma atualização. Consumidores externos diretos de serviços de aplicação expostos no antigo transporte Netron do daemon não são encaminhados automaticamente para o proprietário; valide essas integrações antes de habilitar a execução residente.

`OMNITRON_HOME=/absolute/instance` seleciona um diretório de estado isolado do daemon para testes ou para uma instância configurada separadamente. Contêineres do Console têm um nome específico da instância e um rótulo de propriedade; a instância padrão mantém `omnitron-nginx`. Um contêiner legado precisa comprovar propriedade por meio de sua montagem de configuração antes de poder ser substituído ou parado. O desligamento de uma instância sem o Console habilitado nunca remove um contêiner do Console. Caminhos de aplicações e infraestrutura de stack não são remapeados; listeners distintos e configuração de infraestrutura ainda são necessários. Não altere a variável `HOME` do shell para isolar um daemon.

## Atualize uma frota de backends gerenciados {#upgrade-a-fleet-of-managed-backends}

Um controlador autônomo pode distribuir e ativar um backend Omnitron em até 128 servidores Linux remotos registrados com supervisão systemd independente. Todos os alvos devem ter uma chave de host SSH fixada, um execution owner saudável e um guardian anunciando `kernelHandoff@1`. O controlador atualiza os servidores na ordem solicitada e verifica cada handoff antes de contatar o próximo servidor para ativação. Os processos de aplicação permanecem com seu owner existente.

O planejamento da frota executa o comando comum `backend upgrade --check` do candidato em cada nó. Portanto, a CLI, o Console e uma atualização local usam os mesmos contratos de owner, o mesmo escopo de banco de dados atestado e as mesmas regras de compatibilidade de migração. Um worker autônomo verifica seu registro SQLite; um controlador ou worker inscrito também verifica o registro PostgreSQL. Metadados de checksum compatíveis exigem um guardian capaz de verificá-los. Alterações reais de esquema ainda exigem a transição separada do banco de dados; a frota não aplica migrações nem ignora uma recusa do guardian. O supervisor revalida as identidades do candidato e em execução ao aplicar o plano revisado.

Para um guardian mais antigo, qualifique sua transição em Linux nativo antes da janela de manutenção. Execute a fixture do repositório em um host nativo isolado ou use o fluxo de trabalho **Qualify a managed backend handoff** com os commits completos em serviço e candidato e a versão exata do Node de destino. A publicação no GitHub e no npm não é necessária para qualificação a partir de fontes locais verificadas. O resultado deve identificar exatamente os artefatos e os papéis de runtime que estão sendo testados; um teste apenas em contêiner não qualifica a supervisão de serviço nativa. O teste inicia uma aplicação, substitui o guardian, verifica a identidade do owner e exercita uma atualização e reversão de backend enquanto verifica requisições e logs da aplicação.
O cenário nativo completo atualiza o guardian primeiro e, em seguida, verifica a substituição e a reversão do backend sob esse guardian, a recuperação de falhas e a reversão do guardian com um coordenador interrompido. O cenário separado `--backend-only` mantém deliberadamente o guardian original e qualifica apenas essa operação mais restrita.

A mesma fixture nativa também qualifica uma substituição do execution owner com `--owner-roundtrip`. Ela verifica se o footprint revisado contém exatamente sua aplicação contadora privada e nenhum contêiner próprio, e então usa a parada comum de stack vinculada ao digest. A mesma operação funciona com o backend antigo retido e o candidato; essa fixture não qualifica a extensão separada de retenção de infraestrutura. Ela confirma o encerramento limpo do owner antigo, seleciona o candidato por meio da CLI pública e reinicia serviços exclusivos de teste do sistema operacional. A stack deve permanecer parada até uma inicialização explícita. A fixture repete a sequência para reversão, compara exatamente o diário de migração existente e verifica se todos os processos de teste registrados foram encerrados. O diário do produtor é comparado com as linhas de log duráveis do SQLite em ambas as trocas de owner: timestamps e textos multilinha devem corresponder, sem perdas nem duplicatas. Cada serviço privado de owner/guardian no Linux é limitado a 2 GiB de memória, uma CPU e 128 tarefas, incluindo seus descendentes. Esse cenário exige uma pausa da aplicação em uma instalação real; um handoff de backend bem-sucedido não qualifica a substituição de owner.

O execution owner, o guardian e o backend em serviço podem usar três runtimes diferentes. Observe cada papel de forma independente e qualifique a combinação exata com `--initial-guardian` e `--initial-backend`; ambos usam o artefato do owner por padrão quando omitidos. A reversão restaura cada papel original. Por exemplo, a partir da raiz do repositório:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Para exercitar uma stack de desenvolvimento e uma release de aplicação fixada por meio da mesma substituição de owner, adicione `--application-sdk <installed-package>` e `--application-sdk-commit <full-sha>` ao comando. Obtenha o SHA a partir da release revisada da aplicação. Antes de criar os serviços, a fixture verifica o nome do pacote instalado, o carimbo de build limpo e o commit. O resultado registra o commit do framework da aplicação junto ao commit do execution owner e ao hash do artefato. Isso oferece suporte a um SDK de aplicação lançado de forma independente do controlador.

Use artefatos descartáveis selados compilados para o host e sua versão exata do Node. A fixture usa dados privados de aplicação e jobs exclusivos do launchd/systemd. O Linux requer permissão para criar seus serviços de sistema isolados. A qualificação nativa no GitHub inclui substituição e reversão de owner com as versões anterior e candidata selecionadas; um owner em serviço versionado separadamente ainda precisa ter sua combinação exata de papéis verificada antes da ativação.

Para um projeto que precise de um controlador MASTER, use a mesma fixture com `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Esse é um modo separado de `--owner-roundtrip` e `--backend-only`. O arquivo JSON deve ser próprio, regular, com permissão 0600 e conter valores explícitos de `port` e `httpPort`. Prepare um banco de dados PostgreSQL em loopback separado e passe sua URL como `OMNITRON_DATABASE_URL`. O cenário exporta `managedMasterScenario(context)`, usa `context.createClient()` para serviços públicos, registra seus PIDs filhos com `context.track(...)` e retorna `{ success: true }` somente depois que suas asserções passarem. A fixture comum gerencia o ciclo de vida e a limpeza nativos de owner/guardian; o cenário não deve iniciar outro daemon anônimo nem duplicar migrações. Fixtures externas de banco de dados/armazenamento continuam sendo responsabilidade de quem chama. Um `DOCKER_HOST` Unix explícito é encaminhado para o runtime nativo com seletores concorrentes de contexto/TLS do Docker limpos.

Os arquivos de unidade do sistema operacional da fixture são criados exclusivamente e rastreados por identidade, conteúdo e permissões. Um plano verificado do guardian autoriza apenas sua substituição exata; a limpeza recusa um arquivo trocado. Isso protege serviços não relacionados mesmo quando a configuração ou a transição é interrompida. Essas são ferramentas de qualificação isoladas, não um caminho alternativo de ativação em produção.

Uma sonda de disponibilidade com falha registra sua fase de transição, os resultados e durações separados de HTTP e owner-RPC, as identidades de processo retornadas e o atraso do event loop do observador. Inspecione `availability-probe-failed` na saída da execução e `probe-failures.jsonl` no diretório retido da fixture. A aplicação também relata gravações lentas das evidências de log esperadas pela fixture. `availability-final` e o arquivo retido `availability-summary.json` mantêm as contagens de sondas mesmo quando uma fase posterior falha. O coordenador interrompido mantém sua saída padrão, saída de erro e erro terminal em `coordinator-result.json`; seu orçamento de checkpoint de 180 segundos inclui a verificação completa do artefato. Uma falha de processo filho é relatada imediatamente em vez de ser tentada novamente como prontidão. Os prazos das sondas HTTP e RPC permanecem inalterados. Uma falha de disponibilidade ainda rejeita a qualificação mesmo quando as transições de ciclo de vida são bem-sucedidas; a retenção completa de logs é uma verificação separada.
Use o [procedimento de transição do guardian](#updating-the-guardian) para a instalação única. O handoff de frota começa somente depois que o guardian suporta o protocolo. O primeiro runtime de gerenciamento deve ser instalado por um caminho nativo qualificado separadamente, em vez de solicitar a um guardian mais antigo que execute um handoff de frota sem suporte.

### Publique o lote no controlador {#publish-the-batch-to-the-controller}

Compile e qualifique o mesmo commit Git limpo para cada arquitetura Linux distinta e versão exata do Node na frota. Importe os diretórios selados na conta de daemon do controlador. Um pipeline de release pode executar essa etapa uma vez por variante. Vários servidores podem reutilizar uma mesma compilação.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

O catálogo privado registra o commit de origem, a plataforma de destino e a versão do Node, o SHA-256 do runtime, o SHA-256 do arquivo compactado e a contagem de bytes. Uma importação repetida da mesma compilação é segura. Um runtime diferente para o mesmo commit e alvo exige a resolução da discrepância de compilação. O publicador pode admitir arquiteturas estrangeiras sem executar o binário do Node contido. Apenas o publicador local pode fornecer caminhos do sistema de arquivos.

O nó receptor valida as entradas do arquivo compactado antes da extração e restaura as permissões de cada arquivo regular validado antes de verificar o hash do runtime selado. Os bits de execução permanecem idênticos mesmo quando o serviço usa `umask 077`; o receptor não altera a máscara de todo o processo. Bits de modo especial, entradas graváveis por grupo/outros, links fora da estrutura validada do arquivo e alterações de propriedade são recusados. A distribuição não altera o runtime selecionado nem inicia um backend.

### Distribua, revise e ative {#distribute-review-and-activate}

Para um canário seguido de produção, substitua pelo commit real de 40 caracteres e pelos nomes reais dos nós registrados. Sem argumentos de nó, o controlador seleciona todos os nós remotos registrados em ordem alfabética de nome. O controlador local tem seu próprio procedimento de handoff.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Para um lote qualificado em uma janela agendada, a distribuição, a qualificação e a ativação podem ser solicitadas com um único comando.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Com `--stage`, o controlador corresponde cada runtime em serviço a uma variante exata do catálogo, transfere-o pela conexão SSH inscrita e solicita à instalação receptora que o verifique e armazene. O staging preserva a seleção ativa. Omita `--stage` para inspecionar compilações já instaladas por meio de `omnitron backend install <runtime>`. Um único alvo bloqueado impede a ativação de todo o plano. Um plano bem-sucedido registra o artefato exato de reversão, o candidato, a revisão da seleção atual, o PID do backend, o owner e o inventário da aplicação. Ele também vincula o digest da configuração efetiva e os IDs e revisões exatos das operações de backup. A CLI e o Console mostram essas permissões de cancelamento antes da aplicação; arquivos de backup concluídos são retidos.

No Console, abra **Nodes → Managed backend updates → Plan update**. Escolha um commit do catálogo e selecione os servidores em ordem canário, ou escolha explicitamente **All registered remote nodes**. Uma seleção vazia não autoriza a frota inteira. Habilite **Stage from controller catalog** se a distribuição for necessária. Revise os resultados por servidor e escolha **Apply reviewed plan**. O parâmetro `?rollout=<plan-id>` da URL de Nodes e `fleet rollout status <plan-id>` referem-se à mesma operação persistida. A CLI e o Console mostram o estado geral do lote e o resultado de cada alvo. Se a preparação estiver bloqueada, inspecione o alvo afetado no Console ou seu `data.targets[].reason` em `omnitron --json fleet rollout status <plan-id>`. O motivo descreve a verificação que falhou. Por exemplo, se o guardian relatar uma operação em andamento, inspecione essa operação antes de preparar um novo plano. O recibo original permanece disponível sob seu ID.

O painel avançado de pacote de código-fonte do workspace relata uma operação legada separada.
Após cada handoff bem-sucedido, o controlador verifica a prontidão da aplicação e a identidade do owner e prossegue para o próximo servidor. Se o seu procedimento de aceitação também exigir o avanço de uma marca d'água de replicação, o sucesso de uma transação pública ou a inspeção do resultado por um operador, use um plano para o canário. Conclua essa verificação antes de enviar um segundo plano para os servidores restantes. Sessões administrativas podem preparar, iniciar e reconciliar um rollout. O acesso de leitura permite que operadores e visualizadores acompanhem o progresso. Cada operação no servidor verifica novamente a autoridade do administrador iniciador.

Uma rotação saudável de pool pode alterar um PID ou digest de inventário após a qualificação. Se o despacho ainda não tiver começado, crie um novo plano e revise suas identidades atualizadas. Guarde o recibo original para auditoria. Uma recusa por obsolescência não é evidência de que ocorreu uma ativação ou de que a reversão foi executada. Após o despacho, inspecione o ID original. Acompanhe uma operação que ainda esteja em execução e reconcilie um resultado incerto antes de criar outro plano.

A recuperação automática segue a concessão comprovada do controlador do sucessor e preserva a configuração revisada. Sua lista de cancelamento está vazia: a reversão não pode cancelar backups iniciados após a revisão original. Uma nova tentativa ativa deve terminar antes que a reversão possa drenar. Planos históricos sem admissão de backup revisada permanecem legíveis, mas não podem ser ativados; prepare um novo plano para o protocolo atual.

### Reverter um nó aceito {#reverse-an-accepted-node}

Reverta um destino íntegro e aceito com sucesso usando um novo ID de plano.
Especifique exatamente um nó e utilize o commit de origem completo anterior.
O runtime retido já está instalado, portanto omita `--stage`.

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

Se a prontidão tiver degradado, interrompa novas atualizações e inspecione a
seleção, o proprietário e o inventário. Reconcilie primeiro um recibo incerto.
A reconciliação observa o resultado sem revertê-lo. Um plano de reversão recusado
exige um procedimento de recuperação com isolamento (fenced) revisado
separadamente.

### Acompanhar um lote ou recuperar uma transferência interrompida {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

O planejamento retorna um ID enquanto a qualificação continua. Com `--apply`, a
CLI aguarda a qualificação antes de enviar a identidade revisada. Use `--json`
para automação e `--request-id <uuid>` quando o chamador precisar de
planejamento idempotente. O mesmo ID vincula o commit solicitado, a seleção de
nós e a escolha de staging. Fechar o cliente após o envio mantém o trabalho
aceito no controlador.

Em caso de falha na ativação, o controlador interrompe o despacho para os nós
seguintes e registra o resultado observado. Antes do despacho, uma recusa mantém
a instância atual em execução. Um destino com status `failed` pode indicar que o
runtime inicial, o PID e a revisão de seleção permaneceram inalterados. Um
destino `rolled-back` exige evidência da ativação seguida pelo retorno ao
runtime anterior fixado. Apenas observar o artefato anterior não comprova um
rollback.

Um candidato confirmado cuja prontidão falhou pode ser devolvido quando o
guardian ainda verifica a propriedade. Os nós bem-sucedidos anteriormente
mantêm suas versões aceitas. Portanto, um lote pode ter status `failed` enquanto
um destino anterior está `succeeded` e os destinos seguintes nunca foram
despachados. A CLI e o Console mantêm esses resultados por destino, incluindo o
resultado autoritativo da reconciliação enquanto uma leitura de acompanhamento
estiver indisponível.

Um recibo `uncertain` após o despacho bloqueia uma nova implantação até que a
reconciliação verifique evidências em tempo real. A reconciliação observa o nó
sem reproduzir novamente a transferência nem reparar uma aplicação não íntegra.
Se não for possível comprovar a identidade, a operação permanece incerta. Após
revisar um resultado terminal, crie um novo plano para quaisquer nós restantes.

Clusters com múltiplos controladores eleitos exigem isolamento no lado do
destinatário entre líderes; esse fluxo de trabalho recusa o despacho nessa
configuração. Atualizar o proprietário de execução, alterar versões do Node ou
aplicar alterações de esquema exige, cada um, uma transição qualificada
separadamente. O contêiner local do Console segue o procedimento de publicação
do seu controlador.

### Preservação do arquivo de unidade de serviço {#service-unit-file-preservation}

A recuperação do systemd preserva o proprietário e os bits de permissão do
arquivo de serviço revisado, inclusive sob uma umask de processo restritiva.
Ela grava um arquivo regular temporário exclusivo, descarrega o buffer para o
disco, verifica novamente a identidade e o conteúdo originais e, em seguida,
substitui o arquivo atomicamente e sincroniza seu diretório. Um link simbólico
em qualquer um dos caminhos ou uma alteração concorrente faz com que a
substituição seja recusada em vez de seguir o link.
