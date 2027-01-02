---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e migração
são executados no processo da CLI; as migrações de aplicação podem ser executadas sem um
daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página acompanha a [revisão do código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controller mais recente do que o incluído em um pacote publicado.

## Verifique um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde olhar |
| --- | --- |
| Qual código emitiu a solicitação? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma solicitação remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transição de backend pode deixar os outros papéis em uma build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e o epoch do owner antes de interpretar o estado do processo. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Expanda seu terminal e leia as linhas de processo recuadas para ver seus nomes, estados e PIDs. Um traço significa que nenhum PID foi fornecido para essa linha. |
| O app está pronto para atender solicitações? | Use `omnitron stack status <project> <stack>` para confirmação de saúde e release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecione uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute o comando resultante você mesmo contra o controller desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Altere `reports` e `dev` para o seu projeto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre as observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, junto
com as evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um timeout deixa a stack intacta.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir por uma inicialização. Para uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Env                               | Efeito                                                        |
| ----------------------------------------- | ------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização      |
| `--version`                               | Imprime a versão da CLI                                       |
| `--help`                                  | Ajuda por comando                                             |

Os comandos que oferecem suporte a `--json` retornam um único resultado `{ "ok": true, "data": ... }`
em stdout; erros usam `{ "ok": false, "error": ... }` em stderr. A saída legível por máquina
é um contrato explícito de ação. Comandos sem suporte rejeitam a flag **antes
de carregar ou executar sua ação**, com código de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para só depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado reporta
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter
sido concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua saída
e descarregam stdout e stderr antes de encerrar, para que exportações grandes de logs permaneçam completas
quando redirecionadas via pipe para outro processo. Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais de runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds e releases do controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida e observação de apps** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnósticos e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema do banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [staging de gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segredos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Implantação** | `deploy [project]`, `deploy build` |
| **Infraestrutura e ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nós** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acesso e arquivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH e Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conhecimento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espaço de trabalho de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações de
dependência de bootstrap em SQLite privado sem iniciar as aplicações. O comando exige permissão de admin,
usa processos leitores separados e limitados e retorna falhas por aplicação preservando
os últimos metadados válidos. Leituras do grafo permanecem disponíveis para visualizadores (viewers).
Atualize após rebuilds de aplicações ou dependências; inspecione os horários de origem/captura e
os avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade independente.
O administrador pode capturá-las enquanto a release anterior estiver em execução. Consulte
[preparação local de releases](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política `capacity`
declarada da stack com as réplicas configuradas, prontas e planejadas e,
opcionalmente, prepara as adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e observado.
`export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse alvo. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão de topologia, permissões e limites](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` faz uma pré-visualização, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` sai com código 2 quando a integridade é
desconhecida ou incompatível. `up` e `down` diretos exigem uma instalação standalone. Para uma alteração de esquema em um controller em cluster, use o fluxo revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à execução
residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida um candidato e
um artefato de rollback. Sem `--check`, ele substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` se recusa a interromper um backend ativo não relacionado; ele pode reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver
indisponível; `--check` nunca concede controle, grava recibos nem inicia um backend.
Executar uma recuperação revisada (`--review <sha256>`) exige um modo explícito:
`--certified-source` (sem checkpoint; para uma instalação de usuário gerenciada no macOS cuja
origem preparada e restaurada publicou um certificado de prontidão e depois encerrou sob uma
retenção `unconfirmed`), `--current-state` (sem checkpoint) ou
`--certified-candidate` (que exige tanto um `<checkpoint>` posicional quanto
`--check` ou `--review <sha256>`). Passar `--review` com apenas um
`<checkpoint>` posicional, sem `--certified-candidate`, é rejeitado para que uma
inspeção não possa executar a recuperação acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o armazenamento permanente sem ativá-la (emitindo `receiverRetentionProtocol: 1` para instalações administrativas de receptor e JSON `RuntimeCopyRefused` com `kind: 'runtime-copy-refused'` quando as verificações de reserva pré-cópia recusam a operação antes de copiar). `omnitron backend installation [--recovery] --json` informa a seleção de inicialização, qualquer ativação não concluída e (com `--recovery`) os registros de recuperação. `omnitron backend select <sha256>` seleciona uma versão instalada somente enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva o rollback. O launcher estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O launcher acompanha a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o launcher em uma versão mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza o launcher atomicamente sob o bloqueio de instalação. O comando não seleciona um backend diferente nem reinicia serviços ou aplicativos, e recusa uma ativação não concluída. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa do artefato de backend; inicializações e transições de backend ainda verificam o runtime selado completo.

Antes de agendar uma reinicialização do proprietário, instale o candidato e depois execute a CLI dele na instância.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

O resultado identifica a versão atual e a versão proposta, além do escopo de migração;
passar `--check-return <selected-sha256>` (incompatível com `--schema-plan`)
verifica os runtimes de implantação e de retorno, as migrações bidirecionais e as
prévias em tempo real da infraestrutura de inicialização a frio em uma única inspeção somente leitura (`returnCheck`).
Seu JSON também informa `directPairRestartProtocol: 1` quando a substituição direta a frio A→C
é suportada e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) para aplicativos de serviço de usuário gerenciados pelo controlador que
precisam de uma nova entrega ou verificação de recibo antes da troca de proprietário. Você pode executar essa verificação enquanto os aplicativos estiverem online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário forem parados. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas versões. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não comprova compatibilidade com o proprietário em execução. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador
revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas pertencentes ao controlador por meio de suas revisões no diário. O candidato ainda
valida o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização independente realiza uma nova admissão nesse próprio comando; um `--check` separado
é uma inspeção, não uma aprovação persistente. Planos de frota e de local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes compatíveis, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra um plano de transição privado. `omnitron backend guardian apply <plan> [--check]` valida ou aplica/retoma esse plano mantendo o proprietário de execução e os processos de aplicativo. A versão existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis revisadas explicitamente. `omnitron backend schema apply <plan>` aplica ou retoma o plano sob o bloqueio compartilhado de migração. Após um rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula essa mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige esse plano exato aplicado para uma atualização ou um rollback entre suas duas versões seladas. Pontes legadas, definições alteradas, bancos de dados alheios e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. Ele verifica o recibo privado publicado, as versões seladas originais, o banco de dados real e o histórico completo de migração. Um candidato posterior deve ter exatamente a mesma árvore de migração mestre e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar a operação enquanto outra operação permanecer não resolvida.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada de proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperação após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicativo ativos. Um novo proprietário não consegue
adotar os handles nativos de processo deles, e a inicialização comum recusa um recibo
de encerramento anormal do mesmo boot. Preserve as evidências da falha e prepare uma drenagem
e um rollback específicos para o nó antes de parar os aplicativos sobreviventes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Informe todos
os PIDs registrados de aplicativos, workers e descendentes anteriores à falha como uma lista
separada por vírgulas, incluindo processos que não sejam Node. O plano vincula os tempos de vida dos processos, o boot
do host, os serviços configurados, o diário do controlador e o recibo de encerramento anormal do proprietário. O Linux
também registra os cgroups configurados; o macOS registra o domínio do launchd, a sessão de boot
nativa, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem
envia sinais para aplicativos. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades do proprietário antigo estejam mortas, que ambos os serviços configurados
estejam parados, que os grupos de propriedade observados estejam vazios, que todos os tempos de vida registrados tenham terminado
e que os sockets de execução estejam ausentes no kernel. Observações desconhecidas ou incompletas,
bem como alterações na configuração, no diário, na sessão de boot ou no plano, impedem a recuperação. Apenas um socket
obsoleto comprovadamente do proprietário pode ser removido. O recibo original de encerramento anormal é arquivado; ele
nunca é alterado para indicar um desligamento limpo.

No macOS, essa comprovação abrange as identidades fornecidas, os descendentes observados e
os grupos de processos retidos. Usuários comuns do launchd não possuem contenção equivalente
a cgroups: um processo já desanexado e reassociado a outro processo pai que nunca tenha sido registrado nesse
conjunto não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
As observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem todas ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhado com a inspeção do
tempo de vida de processos. O texto histórico de `kern.boottime` pode sofrer desvios enquanto o mesmo kernel continua
em execução; um carimbo de data/hora alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando seu texto difere. Um novo plano vincula o UUID
atual enquanto preserva o recibo original completo e seu hash. Planos antigos baseados
no texto de tempo de boot devem ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para a inicialização normal. Identidades legadas ou malformadas de gravadores de log permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e
a recuperação só prossegue depois que a morte nativa for comprovada.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio
de kernel antes de iniciar aplicativos. O Linux usa `flock`; o macOS usa o `lockf`
nativo. O Node mantém o descritor de arquivo bloqueado após o encerramento do processo auxiliar; a morte do
processo o libera sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro
durável de consumo também impede a repetição quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
eles não são atestações contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização malsucedida exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação só pode ser restaurado depois que uma substituição tiver
concluído um desligamento genuinamente limpo. Não prometa um rollback incondicional para o binário antigo
após outra falha do proprietário. A adoção automática de processos órfãos não está
implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais do runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação nativa de artefatos. `omnitron runtime update` é responsável por uma transição revisada da supervisão local, do Console e dos stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverifica e aplica exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato já em execução e totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera uma admissão interrompida antes do desligamento ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Pré-visualiza ou retoma aplicações adiadas após uma atualização de runtime em relação ao digest do plano registrado |
| `omnitron runtime update reserve <directory>` | Pré-aloca o contêiner candidato do Console sem interromper os serviços em execução |
| `omnitron runtime update discard <directory>` | Libera uma reserva não utilizada de contêiner do Console registrada por esta instância |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por quebra de linha em stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento inalterado em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status` inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` pré-visualiza ou aplica o próximo commit qualificado por meio de `local-sync` (aguardando que worktrees consumidores registrados com alterações pendentes fiquem limpos antes de preparar uma inicialização local fixada, reutilizando o runtime instalado verificado e o plano preparado correspondente de um `--dry-run` anterior quando nada mudou e — quando um stack `scopedReview` aceito avança para um novo commit limpo — verificando uma transferência `stack-reattest` aceita de forma independente para esse commit exato e um novo ciclo de parada/inicialização com preservação via `omnitron --json sdk status --project-dir <root> --stack <stack>` antes da preparação e novamente antes da ativação, mantendo o bloqueio para alterações sem commit ou reinicializações não aprovadas). Defina `OMNITRON_DEV_BUILD_ENV` para incluir na lista de permissão variáveis de ambiente adicionais do compilador em builds locais reutilizáveis.

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`. Agentes podem usar `omnitron --json runtime update status --journal` para ler o recibo mesmo enquanto o daemon estiver fora do ar ou o candidato estiver indisponível. `receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em cada fase. Para obter um caminho de executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes de aplicá-la. `pnpm exec xec update local-sync --review <digest>` executa a transição e pode reiniciar as aplicações listadas. Inspecione `pnpm exec xec update local-sync --status` após uma resposta interrompida; não repita uma operação incerta. Se o candidato já estiver servindo o estado revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`. A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`. O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime verificado para o mesmo commit e produtor nativo do Node; um checkout alterado exige uma nova preparação. No checkout de desenvolvimento, ele também descobre o build local de release concluído para exatamente esse commit, plataforma, arquitetura e versão do Node. Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou requisição de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer silenciosamente a outro build. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova de sistema de arquivos local ao processo do seu alvo verificado. A reutilização verifica a identidade, as permissões, a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo, link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não pode reativá-la. Um novo processo ou uma cópia distinta realiza a verificação de forma independente. Um caminho serializado e um SHA-256 nunca autorizam pular a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação sincroniza até 16 arquivos comuns em paralelo e, em seguida, os diretórios após seus descendentes. Cada fase aguarda a conclusão de suas operações de I/O admitidas antes de retornar uma falha, e a publicação da instalação ocorre somente após a verificação e a durabilidade serem bem-sucedidas. Esses limites reduzem o trabalho serial sem alterar a admissão de backup, de estado ativo ou de rollback.

Nos builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage` retorna o recibo de instalação assim que o runtime selado é instalado. `local-sync` retorna o plano preparado para revisão. Um processo separado recupera o diretório temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace registrado, sua última tentativa de exclusão, eventuais erros e o status do worker de limpeza pós-aceitação `automatic` em `$OMNITRON_HOME/runtime/accepted-cleanup.json` (`queued | started | deferred | complete`, também exposto como `cleanup` em `xec update local-sync --status` e `xec update local-auto --status`; a desativação automática libera referências de papel obsoletas em `runtime/local-updates/` somente ao longo de uma cadeia ininterrupta de transferências de proprietário aceitas), ou `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` para inspecionar e descartar runtimes instalados sem referência em `$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes, árvores acessadas recentemente e referências ativas/de rollback/do Docker, relatando motivos estruturados de retenção em `policy` / `reasons` e desativando referências substituídas do Console após a verificação). Após uma interrupção, execute `pnpm exec xec update local-cleanup` para retomar. Commits locais limpos reutilizam uma árvore `node_modules` congelada e verificada sob `.runtime-build.lock` (funcionando entre checkouts independentes de `pnpm exec`, atualizando versões de patch em dependências verificadas do workspace sem uma reinstalação completa, relatando o tempo decorrido de instalação e os grupos de entrada de cache alterados separadamente da verificação, reutilizando links selados do workspace para uma única exportação aditiva de subcaminho sob `verifyDepsBeforeRun=error` aninhado estrito, falhando rapidamente antes das leituras de payload em links ausentes ou hard links externos e lendo clones APFS na ordem de gravação do store no macOS), e as verificações de espaço de build detectam automaticamente volumes de suporte de imagem de disco no macOS (eleve o piso de capacidade de 1/64, limitado a 1–8 GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`). Os subcomandos auxiliares de atualização do Xec também incluem `xec update revalidate`, `xec update reattest`, `xec update deploy` (com suporte tanto a políticas Linux systemd quanto ao gerenciador de usuário `kind: 'user'`), `xec update host-auto`, `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]` (sela uma preparação direta não confirmada por meio de um operador independente verificado), `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]` (renova uma seleção selada de inicialização de stack preservado uma única vez por meio de um operador de renovação independente), `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]` (encerra uma entrada obsoleta `pending: 'prepare'` do diário após uma instalação direta aceita ou uma realocação histórica verificada; nunca uma aplicação incerta), `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` (separa downloads de arquivos compactados de locks de leitor e reutiliza um ZIP privado verificado do GitHub Actions após uma transferência com falha), `xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` (gera um Pipeline somente leitura que mede o uso alocado de disco no Linux; `capacity` emite um relatório somente leitura de capacidade e inodes via `df` para `/` e `/home` sem varrer árvores de arquivos), `xec host-operator <commit> ... [--user-pair] [--native-archive <file>]` (registra um arquivo compactado verificado de gerenciador de usuário em `$OMNITRON_HOME/user-pair-operators/<review>` com reutilização opcional de ZIP local; grava o progresso do download em `stderr` e o resultado JSON em `stdout`), `xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>` (qualifica/retoma ou importa uma distribuição verificada de instalação inicial Linux x64 `v24.10.0` com `@xec-sh/linux-fs` `0.13.10` fixado em `$OMNITRON_HOME/initial-node-catalog/<artifact>` para a opção **Instalar o Omnitron** do Console) e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>` (retoma uma preparação interrompida de release do GitHub com downloads limitados por intervalo). O worker verifica a identidade do diretório e o lock de build antes da exclusão. O runtime instalado e o recibo de atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano lista exatamente as tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações, resultados desconhecidos e operações sem propriedade local confirmada continuam bloqueando a admissão; nunca são tratados como um cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o piso de aceitação até a
verificação final. Em `apply`, uma saúde pior é recusada antes da admissão ou de mudanças
de processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas
uma melhoria preserva o digest. Outras mudanças, incluindo geração da aplicação,
configuração, papéis e infraestrutura, continuam exigindo as verificações existentes.
Prévias de infraestrutura em inicialização a frio validam gerações retidas do gateway
do checkout do projeto e rotulam recusas com códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), de modo que um
serviço peer não saudável ou não verificado seja relatado de forma distinta do próprio
gateway (e `probe-pending` em uma alocação ativa inalterada possa se estabilizar dentro
do prazo de observação pós-inicialização).
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest de integridade completo. A comparação
de sua intenção de reinicialização exclui apenas timestamps `loadedAt` do projeto, de modo que recarregar
definições idênticas não invalida um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de código-fonte,
definições de inicialização retidas, Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou prontidão explicitamente pendente pode se estabilizar dentro desse
orçamento de tempo. Intenção alterada ou propriedade externa provoca recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente saudável. Inspecione o recibo e reconcilie todo o
estado em atendimento, ou solicite a recuperação; nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o prazo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica seu estágio, motivo e qualquer PID relatado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
nomear a aplicação que aguarda uma nova geração de processo.

Aplicar o digest revisado primeiro registra `draining`. Em compilações que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão atendendo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando
a alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com base no ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada do serviço
enquanto seu contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização relata `The canonical Console belongs to another allocation` e retém a
inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesta compilação. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar uma
recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em atendimento seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente no nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o momento em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
inacabadas listadas no plano. Uma tentativa que já terminou é observada sem
ser reexecutada. Em seguida, o controlador
exige um certificado de recuperação recente e uma intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou uma revisão ativa alterada
exige uma nova revisão. O controlador em atendimento anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Agendamentos
salvos são retomados depois que `accepted`, `rolled-back` ou `aborted` é persistido, mesmo
se a resposta da CLI tiver sido perdida. Enquanto mantida, um único observador com escopo definido verifica novamente o
recibo após um segundo. Ele nunca limpa reivindicações de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` relata a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera sua própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de reversão. Uma confirmação de liberação
perdida deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua relatando todas as atividades e bloqueadores de recuperação.

O backend de reversão também deve oferecer suporte à inicialização revisada de stacks, a menos que cada stack
já tenha exatamente a revisão salva de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação mais
antiga, primeiro verifique uma transição apenas do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Depois que essa transição for revisada e ativada, prepare `local-sync` novamente.
A etapa apenas do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização deles e retém o backend atualizado para reversão do proprietário.
Consulte [handoff do backend](./backend-handoff.md) para ver seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
verificado do sistema de arquivos (`RuntimeArtifact`) e aceita um callback opcional `readDetails`
executado entre a verificação do digest e a verificação final de atualidade em passagem
única. Um snapshot alterado invalida a
prova; ela não é uma autorização durável para execução ou ativação.

## Rastreie uma implantação {#trace-a-deployment}

Abra **Projetos → Implantações** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a saúde de cada geração antes de fechar a janela.

| Estágio | Comando e evidência |
| --- | --- |
| Compilação | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit de sondagem e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueadores antes de parar qualquer coisa. |

### Recupere uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Uma resposta ausente, por si só, não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Forneça os valores originais de `--release`, digest de `--manifest` e `--node-id`. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecione uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para o administrador Linux é `omnitron service inspect-stage-fence`. Retenha a observação e verifique as evidências do host e da reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador inativo e sua concessão (lease). Desative apenas a concessão revisada na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha o recibo dela junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                                |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                           |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground`           | Executa o daemon vinculado ao terminal ou supervisor                  |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                     |
| `--no-watch`                 | Desativa a observação de arquivos em todo o daemon                    |
| `--master`                   | Primeira execução: configura como master em um cluster                |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional     |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da UI do console                   |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao handler de saída da CLI. O processo continua atendendo RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outro `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Encerra o daemon — interrompe de forma graciosa cada projeto gerenciado, stack e
contêiner de infraestrutura pertencente a esta instalação autônoma. Emite apenas saída
em texto (rejeita `--json` e `OMNITRON_OUTPUT=json` com código de saída `2`
antes de iniciar) e sai com código diferente de zero se o encerramento falhar ou se o daemon não puder ser
alcançado.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade de ferramentas de build, a capacidade configurada de builders, os jobs ativos e na fila,
e o suporte à publicação em armazenamento compartilhado. Aceita `--json` para gates de CI ou
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Aceita `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para observar as transições de fase até que o job chegue a um estado final; aceita
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução pelo ID sem interferir nos slots ocupados por
outros projetos. Aceita `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura do diálogo de implantação do Console. Aceita `--json` e
sai com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa a reinicialização de uma aplicação no mesmo owner e com contêineres mantidos |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de uma aplicação independente (sem dependências de inicialização ou migrações) em um destinatário com suporte a `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve`, revisa o retorno de uma expansão de aplicação única (passe a revisão resultante para `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Verifica novamente uma fonte exata de substituição preparada |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para gravações no schema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona aplicações supervisionadas e a admissão de primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção de primeira gravação |

### `omnitron ping` {#omnitron-ping}

Testa se o daemon responde em seu socket. O código de saída `0` indica que está acessível;
um código diferente de zero indica que o daemon está inativo ou inacessível. Emite apenas saída
em texto (rejeita `--json` e `OMNITRON_OUTPUT=json` com código de saída `2`; use
`omnitron --json status` ou `omnitron --json health` para verificações estruturadas de
atividade).

### `omnitron kill` {#omnitron-kill}

Força o encerramento do processo do daemon local quando `omnitron down` não responde. Não
executa a drenagem graciosa das aplicações; inspecione depois os processos em execução e os
recibos do owner.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também controla os processos das aplicações, portanto uma
falha dele pode interrompê-los. A supervisão do SO e a supervisão das aplicações têm
responsabilidades separadas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do SO; o modo residente exige o backend e o owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço do owner e do backend sem interromper processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service initialize-system-slave [review] [--check]` | Verifica (`--check`) ou inicializa apenas a política de slave residente (`config.json` com `executionHost.enabled: true`) de uma instalação Linux vazia quando os gerenciadores systemd de sistema e de usuário informarem ambas as funções ausentes |
| `omnitron service publish-initial-system-plan [review] [--check]` | Verifica (`--check`) ou publica o primeiro registro privado de supervisão residente (`supervision.json` e `execution/`) em uma instalação Linux vazia após `service install --scope system --prepare` |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Comando do operador root (em um ambiente limpo sem `OMNITRON_HOME`, `NODE_OPTIONS` ou `NODE_PATH`) para revisar, instalar ou observar o primeiro par de unidades `/etc/systemd/system` parado; sai com `1` em `partial` |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e mantém o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. Instalação e inicialização exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as prévias de runtime retidas sob a identidade de serviço Linux dedicada. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada de par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`); `--recovery-review` aceita o SHA-256 de um `prepared.json` precedente ao substituir um operador direto incompatível recusado, e `--retention <hex>` aciona `retire` na exclusão do runtime substituído após uma atualização a frio confirmada (o comando oculto `omnitron service system-seal` sela uma preparação direta não confirmada; o comando oculto `omnitron service system-revalidate` renova ou observa uma única vez uma seleção selada de inicialização de stack preservada). |
| `omnitron service receiver-completion --request <base64url>` | Conclui uma instalação não resolvida de receptor passivo a partir de sua fonte verificada mantida, por meio de um inspetor independente, sem repetir o upload. |
| `omnitron service receiver-retention --request <base64url>` | Descarta apenas `source/` e `runtime.tgz` duplicados e verificados de um estágio prévio de receptor passivo após uma instalação sucessora comum. |
| `omnitron service user-enrollment --request <input>` | Inspeção somente leitura de registro do gerenciador de usuário Linux (`--json` obrigatório; não emite desafio de lease nem mutação). |
| `omnitron service user-operator <operation> --review <digest>` | Recebe ou inspeciona um operador qualificado e inativo do gerenciador de usuário Linux (`inbox`, `place`, `inspect`) sob o lease ativo do Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara uma proposta do gerenciador de usuário Linux sob o lease ativo do Fleet sem emitir qualquer mutação. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula um operador verificado e o plano de usuário do Fleet no host registrado (ou inspeciona a aprovação retida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário sob o lease ativo do Fleet (o comando oculto `omnitron service user-pair-maintenance --selector <hex>` trata retenções revisadas de gateway; o comando oculto `omnitron service user-pair-retention --request <hex>` descarta um runtime de escopo de usuário Linux substituído após uma atualização a frio confirmada). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspeciona ou recupera uma barreira legada de staging passivo durante uma transição de entrega de sistema Linux |
| `omnitron service recover-installation` | Inspeciona ou recupera uma instalação interrompida de serviço do SO |
| `omnitron service uninstall` | Interrompe o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o SO está supervisionando o processo e o que ele reporta |

Por padrão, a preparação define ambas as funções para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem satisfazer os requisitos do backend selecionado. Faça a instalação
com o mesmo hash de owner, hash de backend selecionado e escopo de serviço após o
encerramento revisado. Repita `service install --prepare` com os serviços parados para revisar diferentes
funções instaladas. O plano salvo ainda deve pertencer à mesma instância, diretório de
execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente como está, incluindo segredos ausentes do shell atual. Registros salvos inválidos
fazem com que a preparação seja recusada. A instalação mantém a correspondência estrita de funções sob o bloqueio de
operação de runtime e exige processos parados e serviços nativos em repouso; apenas a
ausência de PID não é suficiente. Ela não interrompe serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| ---------- | ------------------------------- | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` continuam com o mesmo
significado. Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha ou um `SIGKILL` encerra o processo de forma anormal e ele é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não impede você de usar `down`.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único fluxo de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca podem
se vincular ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte
atualiza seus contextos esbuild existentes antes da inicialização. Uma instalação
de pacote reparada é resolvida novamente mesmo quando os arquivos de código-fonte
da aplicação não foram alterados. A CLI e o RPC informam sucesso apenas para
aplicações confirmadas como online; inspecione uma inicialização com falha ou em
andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o observa; `--stack <name>` habilita a atualização das aplicações locais observadas; `--reuse-only <digest>` reutiliza um build verificado sem refazer o build |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Faz o build do SDK, inicia uma árvore de trabalho local parada em uma infraestrutura revisada e continua observando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica as importações e exibe a fonte ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados locais de registro, da revisão/árvore do checkout, do lockfile/entradas, das versões resolvidas do SDK e de `previous.identity` (`device-changed-without-uuid`; novos recibos no macOS vinculam UUID do volume APFS + inode) sem contatar o proprietário (`admission: "not-checked"`). Suporta a opção global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma uma nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registro aceito e inalterado, sem tocar em outras stacks. Aceita IDs de commit do consumidor completos em letras minúsculas nos formatos SHA-1 (40 hex) ou SHA-256 (64 hex), correspondentes ao formato de objeto do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem servindo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização de SDK registrada em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém no histórico a tentativa incerta anterior. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada para um SDK de registro congelado com artefatos explícitos de rollback (verificando IDs completos de objeto do consumidor SHA-1/SHA-256; em uma primeira transição sem recibo prévio do SDK, pode reter um patch exato de `@omnitron-dev/prism` registrado em commit para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` com um binário absoluto do pnpm ao inspecionar um projeto local paralelo que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK registrados em commit e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem refazer o build ou instalar |

Cada comando aceita `--project-dir <path>`. A seleção de desenvolvimento é local à máquina.
O observador é executado em primeiro plano em `sdk dev`; salvar a seleção não cria
um observador em segundo plano. Mantenha esse comando em execução ou retome-o após encerrá-lo.

`recover` exige uma transição retida com propriedade de arquivo verificada e
aplicações de código-fonte paradas. Com `--stack`, também verifica a stack local
nomeada. Ele se recusa a substituir edições não relacionadas ou saídas cuja
propriedade não tenha sido registrada antes de um build ou instalação interrompida.
A recuperação restaura bytes e vínculos; ela não reinicia aplicações nem certifica
sua prontidão. Inspecione `sdk status` e o estado revisado da stack antes de retomar
o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele só informa um build
atualizado quando eles correspondem ao checkpoint de build salvo. Fontes ou
dependências alteradas, um build incompleto ou um checkpoint mais antigo exigem
`sdk dev` para refazer o build; a inspeção nunca instala, faz build nem reinicia
aplicações.

Para uma stack que executa uma instalação confirmada de SDK de registro,
`sdk status --stack` também verifica as novas gerações da aplicação produzidas por
uma cadeia de atualizações de runtime `local-sync` aceitas (usando a linha de base
somente leitura `registrySdk` anexada por `runtime update prepare` quando um
`registeredPath` vinculado é resolvido para seu `root` físico e as gerações em serviço,
o ID do proprietário, o ID de parada retido e o inventário correspondem em prepare,
admit, restore e accept). `registrySdk` serve apenas como evidência de linha de base
para `sdk status --stack` — ele nunca altera recibos de instalação nem autoriza
seleção, recuperação, reconciliação ou migração de SDK, e não pode ser emitido por
um plano abortado, rollback, parada/inicialização simples, `preservationRenewal` ou
checkout alterado. Durante a retenção do SDK, as linhas de progresso informam os
arquivos regulares concluídos, os links simbólicos e os MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`). As falhas na revisão de inicialização
emitem diagnósticos estruturados `[<code>]` (`native-probe-failed`,
`infrastructure.preservation-blocked`, `infrastructure-review-changed`,
`infrastructure-review-unavailable`, `infrastructure-review-invalid`,
`infrastructure-review-required`), e a verificação do checkout nomeia o
`<project>/<stack>` afetado enquanto distingue `SDK consumer` de
`SDK rollback checkout (--previous)` e alterações sem commit de um commit
`scopedReview` incompatível.

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios observados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de observação não suportadas ou ilimitadas geram um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de novo build. O cancelamento fecha os observadores e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma única vez; as configurações em subdiretórios contribuem com stacks para esse
proprietário. Consulte [projetos e stacks](./projects.md) para composição e
consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; a opção `--registration` preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta a opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Cancela o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e informa seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam implantações e
infraestrutura a um subconjunto dos apps do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por app dentro da stack (e espera opcional pela confirmação de implantação remota) |
| `omnitron stack progress <project> [stack]` | Observação mais recente de transferência remota por stack, nó e app, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações somente leitura de pré-requisitos e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Prévia ou confirmação de administrador das [observações de contêineres preservados](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior que precede a recuperação de reinicialização do gateway de checkout). Mantém as aplicações paradas ou em execução conforme encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Prévia ou confirmação de administrador de um [recarregamento Lua do gateway local](#reload-local-gateway) em uma stack local em execução baseada em árvore de trabalho com contêineres preservados (`--revalidate` faz a verificação após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise uma alteração do gateway local após uma inicialização a frio sem iniciar aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, verifica a admissão do destino e prepara os arquivos em staging em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem uma expansão de aplicação única. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Inicia uma stack local parada a partir de sua origem registrada e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. Após uma parada `--keep-infrastructure` confirmada, passar `--infrastructure preserve --review <digest> --wait-healthy <seconds>` aguarda duas observações saudáveis distintas das mesmas gerações de processo confirmadas (`stopOperationId` e `infrastructureReview` na saída `--json`; incompatível com `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` e `--deployment-review`). Em caso de resposta perdida ou tempo esgotado, inspecione `omnitron stack status <project> <stack> --json` antes de agir novamente. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O padrão para aplicações e contêineres, preservando os volumes. Adicione `--keep-infrastructure` para parar aplicações preservando contêineres e propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes de runtime (contêineres, portas) |

Uma parada de manutenção apenas de aplicações também desabilita a retomada automática
de aplicações e preserva a release selecionada. Uma reinicialização do backend ou do
proprietário não a inicia novamente; use um `stack start` explícito. Ambos os modos de
parada compartilham as mesmas permissões, revisão, barreira de execução e recibos por nó.
Um nó remoto legado que não consegue confirmar a retenção bloqueia a preparação em vez
de receber um fallback destrutivo. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas sua geração observada
tiver mudado, um administrador pode revisar as evidências no backend em execução.
Isso exige uma stack local registrada que seja proprietária de sua infraestrutura, uma
alocação retida e uma aprovação existente de inicialização preservada.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na prévia.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida com base nas novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de sua própria revisão, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas inicia
aplicações, provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local em execução baseada em árvore de trabalho, de propriedade
independente e com um contêiner de gateway preservado, um administrador pode revisar e
recarregar um único arquivo `lua/*.lua` existente (modo `0644`) alterado entre dois
commits Git distintos de 40 caracteres sem parar as aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits dos objetos Git locais, verifica se o HEAD, o índice Git e
os arquivos montados em execução correspondem a `--to`, valida as quatro montagens
somente leitura do gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`,
`lua`) e retorna `operation: "reload"` (ou `"adopt"` quando um recarregamento
confirmado anteriormente só espera a reconciliação do monitor) junto com um `digest`
SHA-256 de 64 caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

O recarregamento testa a configuração do OpenResty, grava um recibo privado de intenção
em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um sinal `HUP`,
espera que novos workers substitutos entrem em execução sob o mesmo processo mestre e
renova a aprovação de inicialização salva somente quando `launch` é `renew`. Se o
reconhecimento RPC for perdido durante a confirmação, a CLI encerra com código diferente
de zero com `outcome: "unknown"` e não tenta novamente de forma automática; inspecione
a stack e gere a prévia novamente antes de tomar outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` concluída atual (uma parada a frio do gateway em que nenhum monitor de infraestrutura ativo está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e exige confirmação independente de inventário além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique cada ID de contêiner retido, horário de início e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A prévia e a confirmação informam `savedStart: null` e `launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo do gateway não autoriza SDK, backup nem migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização com preservação antes da execução:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Após a parada revisada, use o digest retornado para essa inicialização exata:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

A inicialização com preservação verifica novamente a admissão da release e as
evidências nativas de infraestrutura. Ela ignora provisionamento, configuração
inicial, migrações, uploads estáticos e provisionamento de ambiente; qualquer
incompatibilidade recusa a inicialização. Uma alteração de runtime ou de caminho
instalado pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização simples ou inicialização automática não pode
substituí-la silenciosamente por reconciliação. `--infrastructure reconcile` explícito
é uma operação de provisionamento, configuração e migração revisada separadamente.
Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` indica que as verificações de pré-requisitos foram
aprovadas, possivelmente com criações/downloads planejados; `1` indica que foram
encontrados bloqueios; `2` indica que as evidências estão incompletas ou que a
solicitação falhou. Uma verificação de pré-requisitos bem-sucedida não certifica
migrações de banco de dados nem inicialização de aplicações. Nenhum provisionamento
nem migração é realizado.

As verificações locais do Docker incluem propriedade declarada de contêineres,
alterações de especificação, saúde, disponibilidade de imagens e volumes nomeados,
bind mounts e conflitos de porta no host. As verificações de hosts de destino remotos
permanecem explicitamente incompletas; `infra inspect` e `node check` fornecem
evidências complementares. A configuração do projeto é a configuração carregada pelo
daemon; recarregue-a após editar os arquivos de configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests de unidade para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos na mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme as inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do runtime e os dados das aplicações após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicações {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro dela (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para pausá-lo enquanto o processo está em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem especificar uma aplicação, eles operam em **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e `OMNITRON_OUTPUT=json` antes de iniciar qualquer ação. Use `omnitron list --json` para obter uma observação estruturada do estado resultante das aplicações.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Interrompe as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega sequencialmente os processos filhos supervisionados de uma aplicação bootstrap nomeada, interrompendo na primeira falha de processo filho, mudança de identidade ou tempo limite de saúde de 30 segundos. Aplicações clássicas são reiniciadas. O comando em lote atual aciona uma reinicialização completa. |

Use o nome completo da aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após o recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um handle registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se um start nomeado não conseguir se comunicar com o daemon, ele é encerrado com erro. Iniciar o daemon com `omnitron up` também pode iniciar as stacks configuradas dele. Use `omnitron stop all` para atingir todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado das aplicações com `omnitron list --json` após uma mensagem de daemon indisponível ou uma queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma exclusão de aplicação em uma stack habilitada. Uma inicialização posterior da stack ou uma recuperação na inicialização do sistema pode iniciar essa aplicação novamente. Não use um comprovante de parada bem-sucedida como garantia de que uma porta ou identidade de carga de trabalho permanecerá disponível para uma substituição. `stack stop` registra uma intenção durável para **toda a stack**; não é um substituto para excluir uma aplicação enquanto as demais permanecem ativas. O [contrato de owner com escopo](./backend-handoff.md#owner-compatibility) fornece a barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, uptime, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração para um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de substituição com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [modelo inicial de projeto](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como interpretar as linhas filhas de `omnitron list`.** Cada linha recuada corresponde a uma entrada da topologia de processos da aplicação, e duas de suas colunas informam algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários processos e a linha exibe um de seus PIDs; por isso, também exibe a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem diverge do que a topologia declara, ela é exibida como `×1/2` em amarelo; `doctor` relata o mesmo desvio como uma ocorrência.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha. O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é um processo filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que isso não é rastreado. `0` faria "nunca reiniciado" e "não contabilizado" parecerem idênticos.

`UPTIME` é o tempo em atividade do processo cujo PID a linha exibe — não o da aplicação. Um processo filho reiniciado há uma hora em uma aplicação ativa há uma semana exibirá uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores delimitados que a seção **System** do Console. Um nó nomeado é consultado pela malha autenticada. A saída JSON inclui o destino, os tempos de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host adiantado demais. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações relatadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado não confirmado. Inspecione a stack e o histórico de implantações antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de owner e de guardian do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para detalhes sobre preparação, recuperação de falhas, escopo de sistema e limites em caso de falha do owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Exibe o final dos logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra a mensagem por expressão regular |
| `--file` | Lê a partir de arquivos de log (fallback automático quando o daemon está offline) |
| `--status` | Exibe o status da captura local, da fila durável e da confirmação no banco de dados |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o handle completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID exclusivo por meio do registro e usa o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file` são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo de terminal que exibe em tempo real o status por processo, uso de CPU, memória RSS e contagem de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e das aplicações com base nos indicadores de `titan-health`. Omita `[app]` para obter o resumo completo do daemon; suporta `--json` e encerra com código diferente de zero quando o status geral está degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação de armazenamento de métricas (`storage.status`). Suporta `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabela, `databaseBytes` do banco de dados inteiro, tamanhos de relação (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras de índices de `metrics_samples` usando o perfil PostgreSQL local do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente pela CLI ou pelo Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. Uma redefinição exclui permanentemente esse histórico de todas as aplicações no banco de dados PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, comprovantes de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas em fila ou novas podem aparecer após a redefinição.

Confirme uma única vez com `--review <uuid>` na mesma sessão e escopo dentro de dois minutos. Falhas de validação antes do início relatam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde relatada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP. Um processo ativo ou HTTP 200 não pode prevalecer sobre uma verificação de aplicação que falhou. Sem o nome da aplicação, inclui todas as aplicações locais e a infraestrutura de stack declarada.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto o modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação está degradada ou não saudável; a saída JSON preserva as verificações individuais e os respectivos motivos.

### `omnitron discover` {#omnitron-discover}

Verifique contêineres Docker locais e hosts SSH registrados por meio de `OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron que ainda não são rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados. A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita de 1 até o `maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado). Um pool automático mantém o tamanho inicial declarado como mínimo e usa o máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera os membros em tempo de execução até a reinicialização. Não reescreve a configuração da aplicação; a reinicialização restaura o tamanho declarado, e o escalonamento automático permanece ativo. O resultado relata a contagem observada do pool selecionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a observação e `lifetime: "until-restart"`. Se uma solicitação enviada atingir tempo limite ou seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O owner deve anunciar `processPoolResize@1`. Um owner mais antigo recusa a solicitação sem alterar a aplicação. Atualizar apenas o backend não adiciona esse recurso a um owner em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma varredura única por toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente em vez de consultar o daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de onde
ele veio, portanto esta tabela é a mesma lista usada na saída:

| Área | O que verifica |
| ---- | -------------- |
| `daemon` | Se responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, bem como as portas que declaram em comparação com as portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, atualização de suas sondas nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO e cobertura de políticas de job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, as tabelas necessárias ao daemon, migrações pendentes e tamanho/inchaço (bloat) em `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para pré-visualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Arquivos-fonte mais novos do que sua saída de build, fontes nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição predominante quando nenhuma mensagem isolada domina; linhas armazenadas em duplicidade; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo em vez do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca seja silenciosa |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspeciona volumes montados sob demanda (agrupados por impressão digital do socket, dispositivo e ID do sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara as observações atuais dos volumes montados com um snapshot JSON salvo com `--volumes-only` |
| `--storage-job <file>` | Verifica um JSON local de `StorageJobPolicy` (`<= 128 KiB`, de propriedade do chamador, sem links nem permissão de escrita para grupo/outros; mutuamente exclusivo com `--compare-volumes`) em relação a `OmnitronInfra.observeStorage()` sem reservar espaço nem verificar gravações (`data.jobCoverage`, `writeVerified: false`, achado `infra.storage-job` em caso de cobertura incompleta) |

O código de saída é `1` quando qualquer achado tem severidade `error`,
portanto funciona como um gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não pode
ser executada é relatada separadamente de uma que foi executada e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele e um
daemon que não responde derruba sete. Sem essa seção, uma lacuna silenciosa
e um resultado limpo são exibidos de forma idêntica, mas apontam o operador
em direções opostas.

Em `--json`, a mesma distinção aparece em dois campos:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` significa "nada foi encontrado"; `complete` significa "tudo foi
examinado". Um gate que lê apenas `ok` não consegue distinguir uma
instalação saudável de uma que não foi examinada.

Cada achado carrega um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual sua verificação teria relatado o achado, ou `prefix.*` quando
uma verificação relata vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar dele:
o daemon se recusa a iniciar com uma configuração que não consegue carregar,
em vez de iniciar sem aplicações, portanto esse achado mostra o que um
`omnitron up` malsucedido no diretório daquele projeto teria informado. A
verificação lê os arquivos em vez de perguntar ao daemon, porque um daemon
mantendo uma configuração carregada horas atrás não consegue dizer se o
arquivo foi editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Pré-visualize ou salve identidades locais do sistema de arquivos (`device` + `inode`)
da instância para reservas opcionais em lote de armazenamento do controlador
(que podem ser inicializadas via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para direcionar diretamente ao host local nativo. Em um
daemon mestre gerenciado com raízes virtuais configuradas, essas raízes também
ativam a [proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico aprofundado para uma aplicação — serviços expostos, detalhamento
de memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo ativo de dependências de DI em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token e seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando têm formato de JSON; caso
contrário, são tratados como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após mesclar as
sobrescritas de projeto, stack e por aplicação), com valores secretos ocultados
por padrão. Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspeciona papéis em execução, observações do proprietário e processos de aplicações por alias ou UUID exato do nó registrado (passe `--health` para incluir a saúde atual do daemon e das aplicações com códigos de falha delimitados) |

## Operações de frota {#fleet-operations}

Agrega informações entre todos os nós remotos (e o daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status de toda a frota |
| `omnitron fleet health` | Saúde de toda a frota |
| `omnitron fleet metrics` | Métricas agregadas de toda a frota |
| `omnitron fleet list` | Lista os membros da frota com a atualidade do heartbeat e revisões ativas de retenção de alocação |
| `omnitron fleet drain <member-id> [--apply]` | Pré-visualiza (padrão) ou aplica uma retenção de alocação para o endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove uma retenção de alocação quando o membro tem um heartbeat recente (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove uma retenção de alocação em um membro offline e o marca como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica um pool local de assets estáticos publicado previamente em relação aos bytes fixados da requisição e do recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa uma transição direta de sistema Linux e a prévia salva de boot de rollback sem interromper cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduz ou inspeciona uma transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` exige `--review <sha256>` do resumo (digest) do recibo aceito de `runtime update status --journal` do host para reconciliar uma instalação direta concluída de forma independente em um plano schema-5 ainda não tentado |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sela uma preparação direta Linux não confirmada por meio de um operador verificado independente sem iniciar um substituto |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Revisa, aplica uma única vez ou observa uma renovação de uso único de uma seleção de inicialização de stack preservada e selada por meio de um operador de renovação independente |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Conclui ou inspeciona uma instalação de receptor passivo não resolvida usando um inspetor instalado independente |
| `omnitron fleet rollout user-enrollment <file>` | Inspeciona um gerenciador de usuário Linux cadastrado em modo somente leitura antes de construir uma `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiciona ou inspeciona um arquivo de operador de gerenciador de usuário Linux revisado sem ativação |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observa um gerenciador de usuário Linux registrado e retorna um plano para aprovação separada |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entrega um plano revisado de gerenciador de usuário ao seu destinatário registrado sem aplicá-lo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para assets de aplicação, consulte [staging e publicação de gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações restritas ao destinatário. Aceita `--json` |
| `omnitron cluster step-down` | Libera o lease atual como administrador |

As operações de cluster exigem `cluster.enabled: true` na
configuração do daemon.

## Segredos (criptografados em repouso) {#secrets-encrypted-at-rest}

| Comando | Efeito |
| ------- | ------ |
| `omnitron secret set <key>` | Armazena um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Lê um segredo descriptografado |
| `omnitron secret list` | Lista todas as chaves (valores ocultos) |
| `omnitron secret delete <key>` | Exclui um segredo |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa ou rotaciona atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um segredo JSON do cofre `{ "user", "password" }` para [verificações de integridade JSON-RPC limitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` conecta-se ao controlador local ativo selecionado,
executa uma leitura do cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
os tokens ASCII imprimíveis das credenciais (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de preparação `.{name}.pending` com modo `0700`,
executa `fsync` no arquivo e no diretório pai e renomeia atomicamente `health.netrc`
para o destino final. Ele recusa links simbólicos, hardlinks, arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando novas
sincronizações até que o operador verifique o encerramento e limpe o diretório de preparação. Monte o diretório
pai somente leitura no contêiner em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu armazenamento de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em execução detém a
propriedade das escritas no cofre. Uma escrita RPC rejeitada nunca recorre à alteração de seus arquivos.

Omita o valor para digitá-lo sem eco em um terminal ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um único LF ou CRLF final é removido.
Entradas vazias e fontes posicionais/`--stdin` conflitantes são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos do processo podem expô-los. `secret get` imprime o valor deliberadamente; use-o
somente quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de incorporar credenciais em argumentos de comando.
O lease de implantação existente continua isolando essas operações. A configuração
do nó é materializada em arquivos privados (0600) para que as aplicações possam reiniciar
de forma independente do controlador; um administrador desse host pode lê-la. A saída da
migração usa o mascarador comum de diagnóstico, mas as aplicações ainda devem evitar imprimir
os próprios valores secretos. Migrações com falha ou interrompidas não são executadas
novamente de forma automática: inspecione o ledger delas antes de decidir se deve executá-las
novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação registrado de etapa única
(verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar um recibo de implantação](./releases.md#deployment-target)) ou uma substituição
nativa e revisada de release imutável:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Você também pode implantar ou reverter uma release compilada diretamente via
`omnitron stack start <project> <stack> --release <id>`. Retornar a uma release
anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para uma stack local,
consulte [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles encerram com
código diferente de zero sem alterar aplicações porque seu antigo caminho por aplicação
não conseguia instalar uma versão solicitada nem restaurar um artefato anterior. As
mutações RPC correspondentes também recusam a operação antes de qualquer alteração no
banco de dados ou nos processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo ou iniciá-lo. Para compilar uma release
com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviço oculto do Tor para cada contêiner Tor nesta máquina,
ou restringe a um único `[project]` e `[stack]`. Suporta a opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme o `omnitronConfig.infrastructure` de cada aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração autônoma atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`); adicione `--release <id> --ledger <file>` para migrações preparadas de release local com ledgers por programa. Sem `--stack` em um ecossistema autônomo, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres sob propriedade da instalação usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação autônoma. Para projetos que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar ou remover contêineres. Um nó inscrito exige admissão por meio do protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID do Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida uma definição JSON e seu grafo de dependências offline |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui a revisão já revisada sem sobrescrever edições concorrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persiste uma solicitação revisada estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua um checkpoint revisado sem repetir o trabalho já concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona os recibos de inicialização remota sem despachar novo trabalho |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, resultado por etapa `· remote command <unconfirmed\|completed>`, avisos de trabalho remoto em execuções `cancelling`/`cancelled`/`interrupted`, saída retida e verificação opcional do recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua propriedade (avisa para verificar o trabalho remoto antes de tentar novamente; exibe `status` e alerta sobre etapas `unconfirmed`; em caso de resposta RPC perdida ou com falha, lê `getRunStatus` e emite `{ runId, outcome: 'unconfirmed', observedStatus }` com código de saída `1`) |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas e interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual dos objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre os bancos de dados da stack, os buckets MinIO declarados, as chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista os backups com seu ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, `all` (todos os bancos de dados) ou uma execução `full` |
| `omnitron backup schedules` | Exibe os agendamentos configurados, seu resultado mais recente e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo seu agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` ainda captura o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
enquanto os processos de escrita da aplicação estão parados continua endereçável. O daemon verifica
a propriedade do contêiner e usa seu ID imutável. O índice de arquivos de backup registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos de backup legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos de backup de objetos legados referem-se ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem um administrador. Os clientes de CLI e do Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets
não declarados e falhas. Ela cobre os recursos provisionados no daemon receptor;
não contata daemons remotos automaticamente. O inventário de buckets MinIO vem
da configuração `buckets` declarada na stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comando do host. Um snapshot é publicado somente após a transferência e a
validação do arquivo de backup. Alterações no inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portátil causam uma falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, não o histórico de versões S3, políticas,
metadados de objetos ou tags. Uma execução completa não é um snapshot atômico entre serviços.
Interrompa os processos de escrita quando a consistência da aplicação for necessária. A restauração sobrescreve as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os processos de escrita.

Os dumps de banco de dados usam um arquivo de staging privado e um único prazo para o processo local,
a compressão, a gravação do arquivo e a publicação. O limite de tempo padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito em
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de modo exclusivo; nenhum arquivo existente é sobrescrito. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, o destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` são removidos somente depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou
uma falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Requisições com falha, captura parcial e uma execução de captura vazia retornam um status de saída
diferente de zero na CLI. As alterações de restauração e de agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e ainda
exibem as stacks sem cobertura quando não existem backups ou agendamentos. Uma execução agendada
que falhou anteriormente permanece como um aviso em uma consulta de status que, fora isso, foi bem-sucedida.

`omnitron backup schedules` informa o limite de tempo efetivo de transferência de banco de dados e
`databaseFreshness` (`source: 'postgres-index'`, particionando os bancos de dados PostgreSQL locais
inventariados em `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, além de `unreachableStacks` e `inventoryIncomplete`,
também incluídos em `omnitron backup list`) ao lado
dos agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um limite de tempo expirado resulta em falha da operação, nunca em um backup parcial bem-sucedido.
As restaurações PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um timeout desfazem instruções já aplicadas ao
destino: a restauração não é uma transação única. Mantenha os processos de escrita parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar
de outra maneira.

O encerramento de um cliente Docker local não comprova que o comando dentro do contêiner foi
interrompido. O pipeline relata uma limpeza não resolvida em vez de afirmar o encerramento.
O limite de tempo de banco de dados se aplica a cada dump ou restauração PostgreSQL neste daemon;
transferências S3 e arquivos de backup Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado do comando exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato
de operação `OmnitronBackups` existente. Eles usam os mesmos recibos que o controlador;
não há um registro de jobs separado na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não concluídas. Com um UUID completo, o comando
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma revisão mais nova nem
repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou restauração.
`cancel` solicita ao responsável que interrompa essa tentativa e aguarda sua confirmação dentro do prazo limite.
Uma reconciliação bem-sucedida pode retornar um backup com **falha**: isso significa que o encerramento da
execução foi confirmado, e não que um arquivo de backup foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo
completo no erro JSON. Uma tentativa não revisada mantém sua reivindicação sobre o recurso. Nenhum dos comandos promove
um arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase da transferência e a contagem de bytes
do arquivo de backup. Em builds anteriores, consulte a execução agendada correspondente ou o erro do daemon
quando um recibo informar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor não consegue determinar o
resultado de um backup de banco de dados, um administrador pode usar `omnitron backup acknowledge`
para permitir um novo backup sem afirmar que o anterior teve sucesso, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a revisão
avaliada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Os arquivos de backup existentes e os arquivos de staging
não resolvidos permanecem intactos. O ID da operação antiga não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda for responsável pela tentativa ou estiver preparando uma
transferência de runtime. `backup operations` continua exibindo as tentativas desconhecidas revisadas.

Um status de saída zero confirma apenas que a revisão foi gravada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam parados pelo ciclo de vida normal, o
desligamento limpo do responsável registrado e a evidência nativa do processo, e um runtime selecionado
que dê suporte à revisão de backup. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição de backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
responsável pela execução voltem às versões anteriores. Esta é uma decisão de admissão,
não um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está parado.
Capturas, restaurações e retenções agendadas ativas bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica fencing às operações explícitas `OmnitronBackups.deleteBackup`.
A remoção de arquivos de backup é assíncrona, portanto a exclusão de arquivos grandes não interrompe
RPCs nem heartbeats. A restauração e a exclusão de um mesmo arquivo de backup são serializadas; arquivos
independentes permanecem independentes. Uma exclusão é confirmada somente depois que seus arquivos e
sua entrada no índice são removidos. Em caso de falha, inspecione o ID informado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva uma limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista pods Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
implantações remotas. Diferente de `remote daemons` — nós são destinos
SSH que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker inscrito. Requer um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não possui nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados erroneamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ao ler ou editar um nó, é exibida a opção **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara
amostras de origem retidas com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. As amostras correspondentes são reutilizadas; as amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem valor padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma falha de confirmação, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem deve oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como uma operação nula (no-op). Para um nó mais antigo com lacunas, prepare uma
atualização compatível ou um worker de manutenção revisado; o comando não executa código SSH
silenciosamente. Veja [reconciliação histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obrigatória | Padrão |
| ---- | ----------- | ------ |
| `--name <name>` | sim | — |
| `--host <host>` | sim | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt oculto no terminal ou leitura via pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Com `--ssh-secret-stdin`, um terminal interativo exibe um prompt mascarado: **Enter**
envia a senha ou frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até EOF; um único LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó já autenticado por chave recebe uma frase secreta
de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do Console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado e o endereço publicado do contêiner |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. A inicialização usa
o socket local de administrador do daemon ativo e suas portas e política de publicação configuradas.
A verificação de status e a parada inspecionam o Docker de forma independente, de modo que uma falha no
backend não impede a parada do seu Console. Uma atualização de runtime revisada e ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte à flag global `--json`. A saída do build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. O comando de inicialização relata os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; o de parada relata `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia nenhuma configuração salva do daemon para
atualizar. O comando de abertura aguarda o inicializador de navegador do sistema e relata `browserOpened`
e se ele iniciou o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, quando o daemon
está ausente), `"unknown"` (quando a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (quando a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado aplicado
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP via stdio para assistentes de IA |
| `omnitron kb index [--full]` | Reindexa a base de conhecimento (`--watch` é aceita pelo parser em `v0.4.51`, mas executa uma reindexação única e encerra) |
| `omnitron kb status` | Integridade e estatísticas do índice da KB |
| `omnitron kb query <question>` | Testa uma consulta na KB |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (daemon inacessível, erro de autorização/RPC, erro de configuração, gate ou bloqueador com falha) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify`, `OmnitronCluster` indisponível em `cluster status` ou evidência incompleta em `stack diagnose` / `release status` |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agentes.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione via pipe para o jq em qualquer
  verificação automatizada por script.
- **`omnitron logs my-app -f --grep error`** — acompanhe de forma focada um
  padrão frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas usada como argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca faça parse da
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` gera e verifica artefatos a partir de commits do projeto e do
runtime. Ao invocar `omnitron release build <project> --issuer <node> --run-id <id>`,
`--run-id` é validado antes de resolver as baselines de teste (IDs inválidos ou vazios
falham imediatamente com `outcome: 'not-started'` e código de saída `1`). Veja
[Releases e verificação](./releases.md) para comandos de build, atestação,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e as contagens de aplicações ao lado de suas últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e o histórico de auditoria, não uma garantia de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos, do bootstrap e do build de framework informado de cada stack.
Ela não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nó indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por restrições de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` fazem a inspeção. `--remove` exige o ID da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Consulta diretamente o bloqueio de manutenção do gateway por padrão (distinguindo erros de transporte, canal de dados, comando e JSON sem ler o ambiente do contêiner). `on --minutes 15` define um bloqueio com duração limitada e `off` o libera (separando gateways parados de falhas na inspeção do contêiner). Passe `--user-hold <hex>` com `--json` (proibindo `--minutes`, vinculado estritamente à release remota selecionada da stack e ao destinatário cadastrado) para as ações revisadas de manutenção de par de usuários `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação indicada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui builds correspondentes do catálogo. `--apply` envia o plano depois que cada nó é qualificado. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo (incluindo `Selection revision at preflight <N>` / `preflightSelectionRevision`) e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto com base nas evidências atuais do nó (use `--superseded-by` ao reconciliar em relação a um commit selado posterior). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega de sistema Linux cadastrado, admissão/conclusão de receptor, selagem de preparação, revalidação de uso único da seleção de inicialização e recuperação passiva de barreira de estágio (stage fence). Veja [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos do gerenciador de usuário Linux para cadastro somente leitura, entrega de par, vinculação ao plano e transferência residente de uso único. Veja [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Veja [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo local de custodiante via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos legados de infraestrutura. Veja [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um workspace de projeto ou sala de planejamento. Veja [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron em nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho modificada exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera uma senha RPC em par com o valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços do host remoto sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais novas para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` faz um
censo, `--leftovers rehearse` pré-visualiza a remoção em transações revertidas
e `--leftovers apply` solicita a remoção efetivada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos de plano da frota expõem o campo `backupOperations` de cada destino. A CLI e o Console
mostram seus IDs, revisões e recursos antes da aplicação do plano. Os arquivos
concluídos permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas
ativas novas ou alteradas exigem uma nova revisão. A reversão automática não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere uma
ativação de bundle a partir do seu recibo. Use o recibo gerado pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress de propriedade do host de forma independente das stacks
de aplicação. As operações orientadas por manifesto usam `expectedGeneration` para verificações
compare-and-swap, impedindo que um plano desatualizado substitua uma definição posterior do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configurada e observada, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + execução real de `nginx -t` (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica por link simbólico + confirmação em loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes da entrada de outro locatário
- `omnitron --json infra ingress recover` — reconcilia um journal de publicação ou takeover interrompido

Veja [Ingress público de propriedade do host](./infrastructure.md#host-owned-public-ingress) para consultar os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nos locations de cada rota.
Valide e aplique antes de alterar seus serviços ou montagens estáticas. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Mantenha a geração anterior e a revisão de manutenção do proprietário para uso em
`infra ingress restore`. Libere o tráfego somente depois que as verificações privadas de prontidão passarem.
Restaurar o ingress altera o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste entre reinicializações do daemon até uma publicação ou restauração explícita.

## Acesso ao Console e SSH interativo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` usam os mesmos serviços e políticas do Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Veja [Acesso ao Console](./access.md) para detalhes sobre entrada de senha, paginação de contas e alterações atômicas de papel. Veja [Espaço SSH](./terminal.md) para detalhes sobre fixações de host verificadas de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o cadastro revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o cadastro público assinado. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo por meio do Xec |
| `omnitron terminal list` | Lista sessões pertencentes ao chamador atual |
| `omnitron terminal close` | Encerra um terminal pertencente ao chamador atual |

## Espaço de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos suportam `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Veja [Espaço de arquivos](./files.md) para consultar flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui um campo `stopOperation` durável com confirmação por nó.
Uma resposta perdida permanece não confirmada, e a CLI encerra com erro até que cada nó obrigatório
confirme a parada. Veja [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para detalhes sobre novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC à qual todo
  comando da CLI se direciona
- [Console](./console.md) — o equivalente gráfico (GUI)
