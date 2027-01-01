---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e migração
são executados no processo da CLI; as migrações de aplicação podem ser executadas sem um
daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página segue a [revisão de código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o disponível em um pacote publicado.

## Verificar um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde olhar |
| --- | --- |
| Qual código emitiu a requisição? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma requisição remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar as demais funções em um build anterior. |
| A observação é recente? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um aplicativo em execução não tem PID? | Um grupo pode ter vários processos. Amplie o terminal e leia as linhas indentadas dos processos para ver seus nomes, estados e PIDs. Um traço indica que nenhum PID foi fornecido para aquela linha. |
| O aplicativo está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e o release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como ausência de evidência. Para automação, execute `omnitron --json remote status edge` e inspecione as funções e gerações de aplicação retornadas.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Substitua `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre as observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, junto
com as evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um tempo limite esgotado deixa a stack inalterada.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável                          | Efeito                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização |
| `--version`                               | Exibe a versão da CLI                                  |
| `--help`                                  | Ajuda por comando                                      |

Os comandos que suportam `--json` retornam um resultado `{ "ok": true, "data": ... }`
em stdout; os erros usam `{ "ok": false, "error": ... }` em stderr. A saída para máquina
é um contrato explícito de ação. Comandos sem suporte rejeitam a flag **antes
de carregar ou executar sua ação**, com código de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado reporta
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua saída
e drenam stdout e stderr antes de encerrar, para que exportações grandes de logs permaneçam completas
quando redirecionadas por pipe para outro processo. Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais do runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de aplicativos e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema do banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [entrega do sistema Linux](./cluster.md#linux-system-delivery), [staging de gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações
de dependência de bootstrap no SQLite privado sem iniciar os aplicativos. O comando exige privilégios de administrador,
usa processos leitores separados e limitados e retorna falhas por aplicativo,
mantendo os últimos metadados bem-sucedidos. As leituras do grafo permanecem disponíveis para visualizadores.
Atualize após rebuilds de aplicativos ou dependências; inspecione os horários de origem/captura e
os avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade independente.
O administrador pode capturá-las enquanto o release anterior está em execução. Consulte
[preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política
`capacity` declarada da stack com as réplicas configuradas, prontas e planejadas e,
opcionalmente, prepara adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e observado.
`export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse destino. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` faz uma prévia, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` encerra com código 2 quando a integridade é
desconhecida ou divergente. `up` e `down` diretos exigem uma instalação standalone. Para alterar o esquema de um controlador em cluster, use o fluxo revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> [--from-check <file>] --check`
valida um candidato e o artefato de reversão. Sem `--check`, substitui apenas um
backend em modo residente. `backend abort <checkpoint>` cancela a preparação
antes da desativação; `backend recover <checkpoint>` se recusa a substituir à
força um backend ativo não relacionado; ele pode reconciliar um sucessor
verificado quando a publicação da seleção de inicialização foi interrompida.
Informe `--check` (`omnitron --json backend recover <checkpoint> --check`) para
uma inspeção somente leitura de uma ativação interrompida enquanto a API pública
do backend estiver indisponível; `--check` nunca concede controle, grava recibos
nem inicia um backend. Executar uma recuperação revisada (`--review <sha256>`)
exige um modo explícito: `--certified-source` (sem checkpoint; para uma
instalação de usuário gerenciada no macOS cuja origem preparada e restaurada
publicou um certificado de prontidão e depois encerrou sob retenção
`unconfirmed`), `--current-state` (sem checkpoint) ou `--certified-candidate`
(que exige tanto um `<checkpoint>` posicional quanto `--check` ou
`--review <sha256>`). Passar `--review` com um `<checkpoint>` posicional isolado
sem `--certified-candidate` é rejeitado para que uma inspeção não execute uma
recuperação por acidente.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation [--recovery] --json` informa sua seleção de inicialização, ativação inacabada e (com `--recovery`) os registros de recuperação. `omnitron backend select <sha256>` seleciona uma release instalada apenas enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza o inicializador de forma atômica sob o bloqueio da instalação. Ele não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend ainda verificam o runtime selado completo.

Antes de agendar uma reinicialização do proprietário de execução, instale o candidato e, em seguida, execute a CLI dele apontando para a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as releases atual e proposta e o escopo de migração;
seu JSON também informa `directPairRestartProtocol: 1` quando a substituição a
frio direta A→C é suportada e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) para aplicações gerenciadas pelo controlador
em serviços de usuário que precisam de uma nova entrega ou verificação de recibo
antes de uma troca de proprietário. Você pode executar essa verificação enquanto
as aplicações estiverem online. A seleção repete as verificações sob o bloqueio
da instalação depois que o backend e o proprietário tiverem parado. Um worker
supervisionado de forma independente com a coordenação de cluster desabilitada
compara seu registro completo de migrações SQLite em ambas as releases.
Controladores, workers inscritos e instalações sem um papel gerenciado
comprovado comparam ambos os registros. Migrações de worker alteradas exigem uma
transição de dados separada. Uma verificação de seleção a frio bem-sucedida não
estabelece compatibilidade com o proprietário em execução. Use
`backend upgrade --check` para essa decisão.

A revisão de backend a quente exige `backendHandoffReviewProtocol: 1` no
controlador e no guardian. `backend upgrade <sealed-dist> --check --json`
informa o controlador revisado, o digest da configuração e as tentativas exatas
de backup. A aplicação pode cancelar apenas essas tentativas próprias por meio
das revisões correspondentes no diário. O candidato ainda valida o checkpoint
congelado antes da desativação; a revisão não publica um certificado de
recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a
transição. Uma atualização independente realiza uma nova admissão nesse mesmo
comando; um `--check` separado é apenas uma inspeção, não uma aprovação
persistente. Os planos de frota e local-sync mantêm sua autoridade revisada
entre chamadas.

Para serviços independentes suportados, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra um plano privado de transição. `omnitron backend guardian apply <plan> [--check]` valida ou aplica/retoma esse plano enquanto mantém o proprietário de execução e os processos das aplicações. A release existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados master e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre as duas releases seladas dele. Pontes legadas, definições alteradas, bancos de dados externos e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão master já aplicada. Ele verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações master e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário de execução estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer não resolvida.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperar após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicação em
execução. Um novo proprietário não consegue adotar seus identificadores nativos
de processo, e a inicialização comum recusa um recibo anormal do mesmo boot.
Preserve as evidências da falha e prepare uma drenagem e uma reversão
específicas do nó antes de parar as aplicações sobreviventes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Forneça todos os PIDs registrados de aplicações, workers e
descendentes anteriores à falha como uma lista separada por vírgulas, incluindo
processos que não sejam Node. O plano vincula os tempos de vida dos processos, o
boot do host, os serviços configurados, o diário do controlador e o recibo
anormal do proprietário. O Linux também registra os cgroups configurados; o macOS
registra o domínio do launchd, a sessão nativa de boot, os descendentes
observados e seus grupos de processos retidos. O comando grava apenas registros
privados de plano e selo; ele não abre o SQLite, não para serviços e não envia
sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova
preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades antigas do proprietário estejam
encerradas, ambos os serviços configurados parados, os grupos de propriedade
observados vazios, todos os tempos de vida registrados finalizados e os sockets de
execução ausentes no kernel. Observações desconhecidas ou incompletas, ou
alterações na configuração, no diário, na sessão de boot ou no plano recusam a
recuperação. Apenas um socket antigo do proprietário comprovadamente obsoleto
pode ser removido. O recibo anormal original é arquivado; ele nunca é alterado
para indicar um desligamento limpo.

No macOS, essa prova cobre as identidades fornecidas, os descendentes observados
e os grupos de processos retidos. Usuários comuns do launchd não possuem
contenção equivalente a cgroups: um processo já desvinculado e reatribuído a
outro processo pai que nunca tenha sido registrado nesse conjunto não pode ser
descoberto de forma confiável. Inclua descendentes registrados de forma
independente e audite a drenagem; não trate uma busca vazia por nome de processo
como evidência. Todas as observações nativas de `ps`, `launchctl`, `sysctl` e
`lsof` devem ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a
inspeção de tempo de vida dos processos. O texto histórico de `kern.boottime`
pode variar enquanto o mesmo kernel continua em execução; um carimbo de data/hora
alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando seu texto difere. Um novo plano vincula o
UUID atual enquanto preserva o recibo original completo e seu hash. Planos
antigos baseados no texto do horário de boot devem ser preparados novamente.
Recibos legados genuinamente limpos permanecem elegíveis para a inicialização
normal. Identidades legadas ou malformadas do gravador de logs permanecem não
confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza
e a recuperação só prossegue após a confirmação nativa do encerramento do
processo.

Um proprietário substituto compatível consome a confirmação uma única vez sob um
bloqueio de kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS
usa seu `lockf` nativo. O Node mantém o descritor de arquivo bloqueado após o
encerramento do processo auxiliar; a morte do processo o libera sem excluir um
arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável de
consumo também impede a repetição quando a publicação final da confirmação
falha. Esses registros privados protegem contra condições de corrida acidentais
e recuperações interrompidas; eles não são atestações contra outro processo com o
mesmo UID no sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um
runtime mais antigo sem esse contrato de recuperação só pode ser restaurado após
um substituto concluir um desligamento genuinamente limpo. Não prometa uma
reversão incondicional para o binário antigo após outra falha do proprietário. A
adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais do runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos.
`omnitron runtime update` é responsável pela transição revisada da supervisão
local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade com o host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Verifica novamente e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em atendimento totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do encerramento, ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualiza previamente ou retoma aplicações adiadas após uma atualização do runtime em relação ao digest do plano registrado |
| `omnitron runtime update reserve` | Pré-aloca o contêiner candidato do Console sem interromper os serviços em execução |
| `omnitron runtime update discard` | Libera uma reserva não utilizada de contêiner do Console registrada por esta instância |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados
por nova linha em stderr durante `omnitron --json runtime update`. Para um
escopo de desenvolvimento inalterado em um checkout limpo do Omnitron,
`pnpm exec xec update local-auto --status` inspeciona o recibo atual e
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` exibe a prévia ou
aplica o próximo commit qualificado por meio de `local-sync`.

Para acompanhar o progresso durante uma atualização local, execute
`omnitron runtime update status`. Agentes podem usar
`omnitron --json runtime update status --journal` para ler o recibo mesmo
enquanto o daemon estiver parado ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra o primeiro instante em que o atualizador
entrou em cada fase. Para obter um caminho de executável verificado, solicite
`omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de
recuperação antes de aplicar o plano.
`pnpm exec xec update local-sync --review <digest>` executa a transição e pode
reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver atendendo ao estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um
runtime verificado para o mesmo commit e produtor Node nativo; um checkout
alterado exige uma nova preparação. No checkout de desenvolvimento, ele também
descobre o build local de release concluído para exatamente esse commit,
plataforma, arquitetura e versão do Node. Os bytes são verificados localmente
antes do uso, sem outro build, cópia de arquivo ou solicitação de CI. Um
artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a outro build. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova de sistema
de arquivos local ao processo do seu alvo verificado. A reutilização verifica a
identidade, as permissões, a propriedade e o horário de alteração de cada
entrada sem reler o mesmo conteúdo. Um arquivo, link ou manifesto alterado
invalida essa prova; restaurar os bytes antigos não pode reativá-la. Um novo
processo ou uma cópia distinta realiza a verificação de forma independente. Um
caminho serializado e um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação
sincroniza em disco até 16 arquivos regulares simultaneamente e, em seguida, os
diretórios após seus descendentes. Cada fase aguarda a E/S admitida antes de
retornar uma falha, e a instalação só é publicada depois que a verificação e a
durabilidade são concluídas com sucesso. Esses limites reduzem o trabalho serial
sem alterar a admissão de backup, do estado ativo ou de rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna
o recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o
diretório de build temporário. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao
inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e eventuais erros, ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspecionar e desativar runtimes instalados não referenciados em
`$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes,
árvores modificadas recentemente e referências ativas, de rollback ou do Docker).
Após uma interrupção, execute `pnpm exec xec update local-cleanup` para retomar.
Commits locais limpos reutilizam uma árvore `node_modules` congelada e
verificada sob `.runtime-build.lock`, e as verificações de espaço de build
detectam automaticamente volumes de suporte de imagem de disco no macOS (eleve o
piso de 1/64 da capacidade, limitado entre 1 e 8 GiB, com
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Os subcomandos auxiliares de atualização do
Xec também incluem `xec update revalidate`, `xec update reattest`,
`xec update deploy` e `xec update host-auto`. O worker verifica a identidade do
diretório e a trava de build antes da remoção. O runtime instalado e o recibo de
atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano
nomeia exatamente as tentativas de backup de propriedade local que a aplicação da
atualização pode cancelar. Restaurações, resultados desconhecidos e operações sem
propriedade local confirmada continuam bloqueando a admissão; eles nunca são
tratados como cancelamentos bem-sucedidos.

A saúde da aplicação preparada permanece como piso de aceitação até a
verificação final. Em `apply`, uma saúde pior é recusada antes da admissão ou de
alterações de processo; o plano revisado não é substituído por uma linha de base
mais fraca. Apenas uma melhoria preserva o digest. Outras alterações, incluindo
geração da aplicação, configuração, papéis e infraestrutura, ainda exigem as
verificações existentes. Prévias de infraestrutura de inicialização a frio
validam gerações retidas de gateway do checkout do projeto e rotulam recusas com
códigos `issue` tipados (`inspection-unavailable`, `ownership-unverified`,
`unhealthy`, `peer-unverified`, `peer-unhealthy`), de modo que um serviço par
não saudável ou não verificado seja relatado de forma distinta do próprio
gateway. Isso não torna uma rotação de worker compatível com um plano anterior.
Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest completo de integridade.
A comparação da sua intenção de reinicialização exclui apenas os carimbos de
data/hora `loadedAt` do projeto, de modo que recarregar definições idênticas não
invalida um plano. Configuração, ordem de inicialização, ambiente, seleções de
release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de
código-fonte, definições de inicialização retidas, Console e contêineres nativos
sob um único prazo de 15 minutos. Uma observação de inicialização ou prontidão
explicitamente pendente pode se estabilizar dentro desse prazo. Uma intenção
alterada ou propriedade externa provoca recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente
um candidato possivelmente saudável. Inspecione o recibo e reconcilie o estado
completo em atendimento, ou solicite a recuperação; nenhuma das operações repete
uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o prazo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica sua etapa, o motivo e qualquer PID relatado. O mesmo motivo aparece
em `receipt.error` quando você inspeciona a atualização offline. Uma observação
`console` pode identificar uma publicação pendente do Console. Uma observação
`applications` pode nomear a aplicação que aguarda uma nova geração de
processo.

A aplicação do digest revisado registra primeiro `draining`. Em builds que
contêm `d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão atendendo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra
quando a alocação começou e terminou em `consoleAllocation.target`. Assim que o
Console antigo libera seu endereço, o controlador inicia esse mesmo contêiner e
lê seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada
com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode terminar de parar
o serviço enquanto o contêiner nginx original ainda detém o nome e a porta do
Console. Nesse caso, a atualização relata `The canonical Console belongs to another allocation`
e retém a inicialização das aplicações. O mesmo erro pode bloquear a
recuperação nesse build. Inspecione o ID original em
`plan.consolePublication.containerId`, o recibo de alocação e o build servido
via HTTP antes de agendar uma recuperação assistida pelo operador. Preserve o
contêiner existente e sua configuração até que a identidade em atendimento seja
estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o nome
público após o encerramento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o
Docker perder a resposta, a recuperação observa esse ID usando o mesmo recibo de
desativação. Um contêiner diferente no nome público bloqueia a operação. Uma nova
verificação de uma alocação pronta preserva o horário em que ela ficou pronta
pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não
concluídas listadas no plano. Uma tentativa já concluída é observada sem ser
repetida. Em seguida, o controlador exige um certificado de recuperação recente
e uma intenção de reinicialização inalterada antes de encerrar qualquer
processo. Uma nova tentativa de backup ou uma revisão ativa alterada exige uma
nova revisão. O controlador em atendimento anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo
recibo nativo de atualização antes de restaurar agendamentos e admitir efeitos
de backup. Os agendamentos salvos são retomados depois que `accepted`,
`rolled-back` ou `aborted` é persistido, mesmo que a resposta da CLI tenha sido
perdida. Enquanto mantida, um único observador de escopo limitado verifica
novamente o recibo após um segundo. Ele nunca limpa reivindicações de backup
desconhecidas nem reescreve os agendamentos do operador.
`omnitron backup schedules` relata a pausa; seu campo JSON `admission` inclui o
digest/fase da atualização ou um motivo `unconfirmed` se a evidência estiver
ausente ou inválida.

Se a admissão falhar antes do encerramento, a atualização libera sua própria
pausa e registra `aborted`; as aplicações continuam sem uma reinicialização de
rollback. Uma confirmação de liberação perdida deixa `draining` no recibo. A
recuperação dessa fase apenas libera a admissão do mesmo plano, sem parar nem
restaurar aplicações. `omnitron backend status` continua relatando todas as
atividades e bloqueios de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de
stacks, a menos que cada stack já tenha exatamente a revisão salva de
preservação de infraestrutura. Instalar um novo candidato não adiciona essa
capacidade ao runtime anterior. Para uma instalação mais antiga, verifique
primeiro uma transição somente do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Depois que
essa transição for revisada e ativada, prepare `local-sync` novamente. A etapa
somente do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre sua reinicialização e retém o backend atualizado para rollback
do proprietário. Consulte [handoff do backend](./backend-handoff.md) para ver seu
escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`,
`inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` ou `runtimeDigestRecord` de
`@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` retorna uma
verificação `assertUnchanged()` para um snapshot verificado do sistema de
arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a prova; ele não é
uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confirme que o ID do release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a saúde de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicativos revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada ao release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita este release. Revise seus bloqueadores antes de parar qualquer coisa. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Apenas a ausência de resposta não indica se o destinatário já agiu.

- Para um release selecionado, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Forneça o `--release` original, o digest de `--manifest` e o `--node-id`. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça corresponder `--operation`, `--source-node` e `--source-host` à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador morto e seu lease. Encerre apenas o lease revisado na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha o recibo dessa etapa junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                             |
| ---------------------------- | ------------------------------------------------------------------ |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                        |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground`           | Executa o daemon anexado ao terminal ou supervisor                 |
| `--no-infra`                 | Ignora o provisionamento de infraestrutura Docker                  |
| `--no-watch`                 | Desativa o monitoramento de arquivos em todo o daemon              |
| `--master`                   | Primeira execução: configura como master em um cluster             |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional  |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do console         |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao manipulador de saída da CLI. O processo continua atendendo chamadas RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outra chamada `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra de forma graciosa cada projeto gerenciado, stack e
contêiner de infraestrutura pertencente a esta instalação autônoma. Oferece suporte à opção global
`--json` e retorna código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada dos builders, os jobs ativos e na fila,
e o suporte à publicação em armazenamento compartilhado. Oferece suporte a `--json` para gates de CI ou
de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Oferece suporte a `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build por ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para acompanhar as transições de fase até que o job seja finalizado; oferece suporte a
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução por ID, sem interferir nos slots ocupados por
outros projetos. Oferece suporte a `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura da caixa de diálogo de implantação do Console. Oferece suporte a `--json` e
retorna código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa a reinicialização de uma aplicação no mesmo owner e nos contêineres preservados |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de uma aplicação independente (sem dependências de inicialização ou migrações) em um destinatário compatível com `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve`, revisa o retorno de uma expansão de aplicação única (passe a revisão resultante para `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Reverifica uma origem de substituição preparada exata |
| `--recovery-release <id>` | Revisa um release de retorno qualificado para gravações no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para o release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona aplicações supervisionadas e a admissão da primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção da primeira gravação |

### `omnitron ping` {#omnitron-ping}

Testa se o daemon responde em seu socket. O código de saída `0` indica que está acessível;
um código diferente de zero indica que o daemon está parado ou inacessível. Oferece suporte a `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não
executa a drenagem graciosa das aplicações; inspecione os processos em execução e os recibos do owner
em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também controla os processos das aplicações, portanto uma
falha nele pode interrompê-las. A supervisão do sistema operacional e a supervisão das aplicações têm
responsabilidades separadas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão no sistema operacional; o modo residente exige backend e owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço owner/backend sem parar processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e preserva o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as prévias de runtime preservadas sob a identidade de serviço Linux dedicada. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada do par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` também aceita o SHA-256 de um `prepared.json` anterior ao substituir um operador direto recusado e incompatível. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspeciona ou recupera uma barreira de staging passivo legada durante uma transição de entrega de sistema no Linux |
| `omnitron service recover-installation` | Inspeciona ou recupera uma instalação de serviço do sistema operacional interrompida |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando e o que ele reporta |

Por padrão, a preparação aponta ambos os papéis para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e as capacidades declaradas devem atender aos requisitos do backend selecionado. Instale
com o mesmo hash do owner, o mesmo hash do backend selecionado e o mesmo escopo de serviço após o
encerramento revisado. Repita `service install --prepare` com os processos parados para revisar diferentes
papéis instalados. O plano salvo ainda deve pertencer à mesma instância, ao mesmo diretório de execução,
ao mesmo escopo e aos mesmos serviços nativos; seu ambiente privado validado é preservado
exatamente como está, incluindo segredos ausentes do shell atual. Registros salvos inválidos
impedem a preparação. A instalação mantém a correspondência estrita de papéis sob o bloqueio de
operação do runtime e exige processos parados e serviços nativos inativos; apenas um
PID ausente não é suficiente. Ela não para serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas de backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em falhas**, portanto `up` e `down` continuam com o mesmo
significado. Um `omnitron down` gracioso encerra com código 0 e permanece parado; uma
falha ou um `SIGKILL` encerra com código anormal e faz com que o processo seja reiniciado
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o comando `down` de
você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto de
entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam fazer
bind simultaneamente.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos do esbuild existentes antes da inicialização. Uma instalação de pacotes reparada é
resolvida novamente mesmo quando os arquivos-fonte da aplicação não foram alterados. A CLI e o RPC
relatam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização
com falha ou em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` habilita a atualização das aplicações locais monitoradas; `--reuse-only <digest>` reutiliza um build verificado sem recompilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada na infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica as importações e exibe a fonte ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados locais do registry, revisão/árvore do checkout, lockfile/entradas, versões resolvidas do SDK e `previous.identity` (`device-changed-without-uuid`; novos recibos do macOS vinculam UUID do volume APFS + inode) sem contatar o proprietário (`admission: "not-checked"`). Suporta `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma uma nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registry aceito e inalterado sem afetar outras stacks. Aceita IDs completos de commit do consumidor em SHA-1 (40 hex) ou SHA-256 (64 hex) em letras minúsculas compatíveis com o formato de objetos do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa anterior incerta no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada de SDK de registry congelado com artefatos explícitos de rollback (verificando IDs completos de objeto do consumidor em SHA-1/SHA-256; em uma primeira transição sem recibo anterior de SDK, pode reter um patch exato e commitado de `@omnitron-dev/prism` para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` com o caminho absoluto de um binário pnpm ao inspecionar um projeto local par que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaura os arquivos do SDK commitados e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes do SDK retidos e os vínculos de dependência sem recompilar ou instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O observador é executado em primeiro plano no `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após encerrar.

`recover` exige uma transição retida com titularidade de arquivos verificada e aplicações
de código-fonte paradas. Com `--stack`, também verifica a stack local nomeada. Ele se
recusa a sobrescrever edições não relacionadas ou saídas cuja titularidade não foi registrada
antes da interrupção de um build ou instalação. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele relata um build atualizado apenas
quando esses valores correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` recompile; a inspeção
nunca instala, compila nem reinicia aplicações.

Para uma stack que executa uma instalação confirmada do SDK de registry, `sdk status --stack`
também verifica novas gerações de aplicação produzidas por uma cadeia de atualizações de
runtime `local-sync` aceitas (usando a linha de base `registrySdk` somente leitura
anexada por `runtime update prepare` quando um `registeredPath` vinculado resolve para
seu `root` físico e as gerações em atendimento, o ID do proprietário, o ID de parada retido e
o inventário coincidem entre prepare, admit, restore e accept). `registrySdk` serve
apenas como evidência de linha de base para `sdk status --stack` — ele nunca altera recibos de
instalação nem autoriza seleção, recuperação, reconciliação ou migração do SDK, e
não pode ser emitido por um plano abortado, rollback, parada/inicialização simples,
`preservationRenewal` ou checkout alterado. Durante a retenção do SDK, as linhas de progresso
informam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`).

O monitoramento do SDK usa o Xec Loader para observação do sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento não suportadas ou ilimitadas geram um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de recompilação. O cancelamento fecha os observadores e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações via registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; o opcional `--registration` preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta `--json` global |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Examina os bootstraps das aplicações e informa seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). Stacks limitam implantações e
infraestrutura a um subconjunto dos aplicativos do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por app dentro da stack (e espera opcional pela confirmação da implantação remota) |
| `omnitron stack progress <project> [stack]` | Observação mais recente da transferência remota por stack, nó e app, incluindo o ID da operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Checagens de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Prévia ou confirmação por administrador de [observações de contêineres preservados](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior à recuperação de reinicialização do gateway de checkout). Mantém os aplicativos parados ou em execução conforme encontrados. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Prévia ou confirmação por administrador de um [recarregamento local de Lua do gateway](#reload-local-gateway) em uma stack local de árvore de trabalho em execução com contêineres preservados (`--revalidate` confere após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise uma alteração local do gateway após uma inicialização a frio sem iniciar aplicativos.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, confere a admissão do destino e prepara arquivos em stage em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem a expansão de um único aplicativo. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir do código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós de uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída de `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O padrão encerra aplicativos e contêineres, retendo volumes. Adicione `--keep-infrastructure` para parar aplicativos preservando contêineres e propriedade. Use o mesmo modo e o mesmo digest para execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes do ambiente de execução (contêineres, portas) |

Uma parada de manutenção apenas dos aplicativos também desabilita a retomada
automática dos aplicativos e preserva a release selecionada. Uma reinicialização
do backend ou do proprietário não a inicia novamente; use um `stack start`
explícito. Ambos os modos de parada compartilham as mesmas permissões, revisão,
barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber um fallback
destrutivo. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em execução.
Isso requer uma stack local registrada que seja dona de sua própria infraestrutura,
uma alocação retida e uma aprovação existente de inicialização em modo de preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs de contêiner e as alterações na prévia.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de uma revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma mudança de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma etapa inicia
aplicativos, provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua local do gateway {#reload-local-gateway}

Em uma stack local de árvore de trabalho em execução, com propriedade independente
e um contêiner de gateway preservado, um administrador pode revisar e recarregar um
único arquivo `lua/*.lua` existente (modo `0644`) alterado entre dois commits Git
distintos de 40 caracteres sem parar aplicativos nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits dos objetos locais do Git, confirma que HEAD, o índice
do Git e os arquivos montados ao vivo correspondem a `--to`, valida as quatro
montagens somente leitura do gateway (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) e retorna `operation: "reload"` (ou `"adopt"` quando um
recarregamento confirmado anteriormente aguarda apenas a reconciliação do monitor)
junto com um `digest` SHA-256 de 64 caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

O recarregamento testa a configuração do OpenResty, registra um recibo privado de
intenção em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um
único sinal `HUP`, aguarda workers substitutos sob o mesmo processo mestre e
renova a aprovação de inicialização salva somente quando `launch` é `renew`. Se a
confirmação de recebimento do RPC for perdida durante a confirmação, a CLI encerra
com código diferente de zero com `outcome: "unknown"` e não tenta novamente de
forma automática; inspecione a stack e gere a prévia novamente antes de tomar
outra ação.

Para uma stack local desabilitada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` concluída atual (uma parada a frio do gateway em que nenhum monitor de infraestrutura ativo está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e requer confirmação independente do inventário além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Confira cada ID de contêiner retido, horário de início e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A prévia e a confirmação reportam `savedStart: null` e `launch: "separate-review-required"`. Os aplicativos permanecem parados. O recibo do gateway não autoriza um SDK, backup ou migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização por preservação antes da execução:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Após a parada revisada, use o digest retornado para essa inicialização exata:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

A inicialização por preservação reconfere a admissão da release e as evidências
nativas da infraestrutura. Ela ignora provisionamento, configuração inicial,
migrações, uploads estáticos e provisionamento de ambiente; uma divergência recusa
a inicialização. Uma alteração no ambiente de execução ou no caminho instalado pode
invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização comum ou autostart não pode substituí-la
silenciosamente por reconciliação. `--infrastructure reconcile` explícito é uma
operação de provisionamento, configuração inicial e migração revisada
separadamente. Consulte [propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnóstico** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` significa que as checagens de pré-requisitos
passaram, possivelmente com criação/downloads planejados; `1` significa que foram
encontrados bloqueadores; `2` significa que as evidências estão incompletas ou a
solicitação falhou. Uma checagem de pré-requisitos bem-sucedida não certifica
migrações de banco de dados nem a inicialização dos aplicativos. Nenhum
provisionamento ou migração é executado.

As checagens locais do Docker incluem propriedade declarada de contêineres,
alterações de especificação, saúde, disponibilidade de imagens e volumes
nomeados, bind mounts e conflitos de portas no host. As checagens remotas de host
de destino permanecem explicitamente incompletas; `infra inspect` e `node check`
fornecem evidências complementares. A configuração do projeto é a configuração
carregada pelo daemon; recarregue-a após editar arquivos de configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests de unidade da release e do destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Confere subendereços emitidos da mainnet do Monero em relação a uma carteira usando fingerprints com salt lidos da entrada padrão. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Confirme a saúde do ambiente de execução e os dados do aplicativo após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicações {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para suspendê-lo enquanto o processo estiver em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem app informado, eles
operam em **todos** os apps gerenciados.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar qualquer ação. Use `omnitron list --json`
para uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia um app nomeado por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar o daemon caso esteja parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para e inicia novamente |
| `omnitron reload [app]` | Recarrega sequencialmente os processos filhos supervisionados de uma aplicação bootstrap nomeada, interrompendo na primeira falha de um filho, mudança de identidade ou tempo limite de saúde de 30 segundos. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use o nome completo da aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa a sua definição de inicialização registrada, inclusive após um recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um handle registrado estiver ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, o comando encerra com um erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou uma queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão da aplicação em uma stack habilitada. Uma inicialização posterior da stack ou uma recuperação de boot
pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedida como
garantia de que uma porta ou identidade de carga de trabalho permanecerá disponível para uma substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não é um substituto
para a exclusão de uma única aplicação enquanto as demais permanecem ativas. O
[contrato de owner com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por app e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (apps, uptime, líder, infra) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um projeto inicial no diretório atual. A substituição de uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Mostra uma prévia das declarações de framework e da configuração para um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [passo a passo de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos do app, e duas das suas colunas comunicam
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe o PID de um deles, portanto também mostra
a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela aparece como `×1/2` em
amarelo; `doctor` relata o mesmo desvio como um achado.

`RST` mostra `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que esse valor não é
rastreado. `0` faria com que "nunca reiniciado" e "não contabilizado"
parecessem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
não o do app. Um filho que reiniciou há uma hora sob um app que
está no ar há uma semana mostra uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores limitados do painel **System** do Console. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe o seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações relatadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado não confirmado. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de owner e backend guardian. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha os logs. Omita `[app]` para ler o log do próprio daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas em tempo real |
| `-n, --lines <N>` | Mostra as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--status` | Mostra o status da captura local, da fila durável e do commit no banco de dados |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o handle completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID único por meio do registro e usa
o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file`
são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra
a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo de terminal que exibe em tempo real o status, a CPU, a memória RSS
e a contagem de reinicializações por processo. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e da aplicação a partir dos indicadores `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral estiver degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação do
armazenamento de métricas (`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabelas, `databaseBytes` do banco inteiro, tamanhos das relações (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras de índices de `metrics_samples` usando o perfil PostgreSQL local do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem visualizar previamente o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. Uma redefinição exclui permanentemente esse histórico para todas as aplicações no banco PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas na fila ou novas entradas podem aparecer após a redefinição.

Confirme uma vez com `--review <uuid>` na mesma sessão e no mesmo escopo em até dois minutos. Falhas de validação antes do início relatam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou um retorno HTTP 200 não anula uma falha relatada pela checagem da aplicação. Sem um
nome de app, inclui todas as aplicações locais e a infraestrutura de stack declarada.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação estiver degradada ou não saudável;
a saída JSON preserva as verificações individuais e os seus motivos.

### `omnitron discover` {#omnitron-discover}

Examina contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
que ainda não são rastreados no registro. Útil na adoção de uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve corresponder a um inteiro seguro positivo. Um pool fixo aceita de 1 até o
`maxInstances` configurado (ou o tamanho declarado quando nenhum máximo estiver configurado).
Um pool automático mantém o tamanho inicial declarado como mínimo e usa o
máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera os membros em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado e o escalonamento automático permanece
ativo. O resultado informa a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação,
a observação e `lifetime: "until-restart"`. Se uma solicitação enviada expirar ou
tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O owner deve anunciar `processPoolResize@1`. Um owner mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um owner em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma varredura por toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de onde
veio, portanto esta tabela corresponde à mesma lista usada na saída:

| Área | O que ele analisa |
| ---- | ----------------- |
| `daemon` | Se responde, quão rápido, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que reivindicam em comparação às portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, a atualidade de suas sondagens nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço de tabelas em `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para exibir uma prévia de `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Códigos-fonte mais novos que a saída de build, códigos-fonte nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição dominando sem que uma única mensagem predomine; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo em vez de obtida do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca fique silenciosa |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspeciona volumes montados sob demanda (agrupados por fingerprint de socket, dispositivo e ID do sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara as observações atuais de volumes montados com um snapshot JSON salvo via `--volumes-only` |

O código de saída é `1` quando qualquer achado tem severidade `error`,
portanto funciona como um gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não
pode ser executada é relatada separadamente de uma que foi executada e
não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele,
e um daemon que não responde derruba sete. Sem essa seção, uma lacuna
silenciosa e um resultado limpo são exibidos de forma idêntica, e eles
apontam o operador em direções opostas.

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
analisado". Um gate que lê apenas `ok` não consegue diferenciar uma
instalação saudável de uma não examinada.

Cada achado carrega um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped`
informa o id sob o qual sua verificação teria relatado o achado, ou
`prefix.*` quando uma verificação relata vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar dele:
o daemon se recusa a iniciar com uma configuração que não consegue
carregar, em vez de iniciar sem aplicações, portanto esse achado é o que
um `omnitron up` com falha no diretório desse projeto teria informado a
você. A verificação lê os arquivos em vez de perguntar ao daemon,
porque um daemon mantendo uma configuração carregada horas atrás não
consegue informar se o arquivo foi editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Exiba uma prévia ou salve identidades de sistema de arquivos locais da
instância (`device` + `inode`) para reservas opcionais em lote de
armazenamento do controlador (inicializáveis via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para direcionar diretamente ao host local nativo. Em
um daemon mestre gerenciado com raízes virtuais configuradas, essas
raízes também ativam a
[proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados para uma aplicação — serviços expostos,
detalhamento de memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI em tempo real em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token e seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando parecem ser JSON; caso
contrário, como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após
mesclar as substituições de projeto, stack e por aplicação), com os
valores secretos ocultados por padrão. Oferece suporte a `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (apenas `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papel e processo](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspeciona papéis em execução, observações do proprietário e processos de aplicação por alias ou UUID exato do nó registrado (passe `--health` para incluir a saúde atual do daemon/aplicação com códigos de falha delimitados) |

## Operações de frota {#fleet-operations}

Agrega informações entre todos os remotos (e o daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Saúde em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |
| `omnitron fleet list` | Lista os membros da frota com a atualidade do heartbeat e as revisões ativas de bloqueio de alocação |
| `omnitron fleet drain <member-id> [--apply]` | Exibe uma prévia (padrão) ou aplica um bloqueio de alocação para o endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Exibe uma prévia ou remove um bloqueio de alocação quando o membro tem um heartbeat recente (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Exibe uma prévia ou remove um bloqueio de alocação em um membro offline e o marca como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica um pool local de ativos estáticos publicado anteriormente em relação aos bytes fixados da requisição e do recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa uma transição direta de sistema Linux sem interromper as cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduz ou inspeciona uma transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação do gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações com fencing por destinatário. Oferece suporte a `--json` |
| `omnitron cluster step-down` | Libera o lease atual como administrador |

As operações de cluster exigem `cluster.enabled: true` na configuração
do daemon.

## Segredos (criptografados em repouso) {#secrets-encrypted-at-rest}

| Comando | Efeito |
| ------- | ------ |
| `omnitron secret set <key>` | Armazena um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Lê um segredo descriptografado |
| `omnitron secret list` | Lista todas as chaves (valores ocultos) |
| `omnitron secret delete <key>` | Exclui um segredo |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa ou rotaciona atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um único segredo JSON do cofre `{ "user", "password" }` para [verificações de integridade JSON-RPC delimitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se conecta ao controlador local ativo
selecionado, realiza uma única leitura do cofre, valida `<name>`
(`^[a-z0-9][a-z0-9_-]{0,62}$`) e tokens de credencial em ASCII imprimível
(rejeitando `"`, `#`, `\` e `:` em `user`), serializa gravadores
concorrentes por meio de um diretório de preparação `.{name}.pending` com
permissão `0700`, executa `fsync` no arquivo e no diretório pai e
renomeia atomicamente `health.netrc` para o local definitivo. Ele recusa
links simbólicos, hard links, arquivos não gerenciados, modos/UIDs
incorretos ou tamanho maior que 4096 bytes; um gravador interrompido
deixa `.{name}.pending` bloqueando novas sincronizações até que o
operador verifique o encerramento e limpe o diretório de preparação.
Monte o diretório pai somente leitura no contêiner, em vez de vincular o
arquivo diretamente.

O daemon armazena um envelope criptografado em seu repositório de estado
SQLite; o antigo `~/.omnitron/secrets.enc` é uma fonte de migração
legada. Um daemon em execução é o responsável pelas gravações no cofre.
Uma gravação RPC rejeitada nunca recorre à alteração dos arquivos dele.

Omita o valor para digitá-lo sem eco em um terminal ou forneça-o por uma
fonte segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF
final é removido. Entradas vazias e fontes conflitantes (posicional e
`--stdin`) são recusadas. Valores posicionais continuam compatíveis, mas
emitem um aviso porque o histórico do shell e os argumentos de processo
podem expô-los. `secret get` imprime deliberadamente o valor; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As
referências limitam qual aplicação recebe o valor. Não coloque
credenciais em arquivos de código-fonte, bundles de frontend ou
argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e
a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de
migração pelo canal stdin de SSH do Xec, em vez de incorporar credenciais
em argumentos de comando. O lease de implantação existente ainda protege
essas operações com fencing. A configuração do nó é materializada em
arquivos privados (0600) para que as aplicações possam reiniciar de
forma independente do controlador; um administrador desse host pode
lê-la. A saída da migração usa o mecanismo comum de ocultação de
diagnóstico, mas as aplicações ainda devem evitar imprimir valores
secretos por conta própria. Migrações com falha ou interrompidas não são
repetidas automaticamente: inspecione o ledger delas antes de decidir se
deve executá-las novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação registrado de
etapa única (verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — veja
[Verificar um recibo de implantação](./releases.md#deployment-target)) ou uma
substituição nativa e revisada de release imutável:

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
anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para uma
stack local, veja [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles encerram
com código diferente de zero sem alterar as aplicações porque o antigo caminho
por aplicação não conseguia instalar uma versão solicitada nem restaurar um
artefato anterior. As mutações RPC correspondentes também recusam a operação
antes de qualquer alteração no banco de dados ou nos processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma
release com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviço oculto do Tor para cada contêiner Tor nesta
máquina, ou restringe a exibição a um único `[project]` e `[stack]`. Aceita a
opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencie contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados pelo campo `omnitronConfig.infrastructure` de cada
aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisionar e iniciar todos os serviços de infra |
| `omnitron infra down` | Remover contêineres pertencentes à configuração standalone atual e preservar seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecionar este host ou localizar uma stack registrada e exibir seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibir logs de um ou de todos os serviços de infra |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abrir o shell PostgreSQL da stack local ou executar uma instrução SQL uma única vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abrir o shell Redis da stack local ou executar um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisar (`--dry-run`), executar (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspecionar (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`); adicionar `--release <id> --ledger <file>` para migrações locais preparadas de release com ledgers por programa. Sem `--stack` em um ecossistema standalone, executar os scripts `pnpm run migrate` do workspace em ordem de dependência. Veja [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recriar os contêineres pertencentes à configuração usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação standalone. Para projetos que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar ou remover contêineres. Um nó inscrito exige admissão por meio do protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID do Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validar offline uma definição JSON e seu grafo de dependências |
| `omnitron pipeline list` | Listar todos os pipelines |
| `omnitron pipeline show <id>` | Inspecionar uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Criar uma definição JSON ou substituir sua revisão verificada sem sobrepor edições simultâneas |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persistir uma solicitação estável e revisada sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindicar e iniciar uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continuar um checkpoint revisado sem reexecutar o trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspecionar recibos remotos de inicialização sem despachar novo trabalho |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Ler a revisão atual e enviá-la para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecionar etapas, tentativas, status, saída retida e verificação opcional do recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicitar o cancelamento e aguardar a execução sob sua propriedade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas e interrompidas produzem um código de saída diferente de zero no comando de status. Veja [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual de objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre bancos de dados de stack, buckets MinIO declarados, chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista backups com seu ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Mostra os agendamentos configurados, seu último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e o campo `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` continua capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida ativa
enquanto os gravadores da aplicação estão parados continua endereçável. O daemon verifica
a propriedade do contêiner e usa seu ID imutável. O índice de arquivos de backup registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos de backup legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos de backup de objetos legados se referem ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem um administrador. Os clientes CLI e Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo inventários de
buckets não declarados e falhas. Ela cobre os recursos provisionados no daemon receptor
e não entra em contato automaticamente com daemons remotos. O inventário de buckets MinIO vem
dos `buckets` declarados pela stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline compartilhado de backup com concorrência limitada.
Cada operação possui seu próprio diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comando do host. Um snapshot só é publicado após a transferência e a validação do
arquivo de backup. Alterações de inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, não o histórico de versões S3, políticas,
metadados de objetos ou tags. Uma execução completa não é um snapshot atômico entre serviços.
Coloque os gravadores em repouso quando a consistência da aplicação for necessária. A restauração sobrescreve as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
sofrer uma interrupção, concilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo de preparação privado e um único prazo para o processo local,
a compactação, as gravações em arquivo e a publicação. O limite de tempo padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito em
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é sobrescrito. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
indica o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Registros históricos `.meta.json` são removidos somente depois que o índice SQLite confirma
de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou
uma falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Requisições com falha, captura parcial e uma execução de captura vazia retornam um código de saída
diferente de zero na CLI. As alterações de restauração e de agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e ainda
mostram as stacks não cobertas quando não há backups ou agendamentos. Uma execução agendada que falhou anteriormente
permanece como um aviso em uma consulta de status que, fora isso, foi bem-sucedida.

`omnitron backup schedules` relata o limite efetivo de transferência de banco de dados e
`databaseFreshness` (`source: 'postgres-index'`, particionando os bancos de dados PostgreSQL
locais inventariados em `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, além de `unreachableStacks` e `inventoryIncomplete`,
também incluídos em `omnitron backup list`) ao lado
dos agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um limite expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um tempo limite esgotado desfaz instruções já aplicadas ao
destino: a restauração não é uma única transação. Mantenha os gravadores parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar
de outra forma.

O encerramento de um cliente Docker local não prova que o comando dentro do contêiner
parou. O pipeline relata a limpeza não resolvida em vez de afirmar que houve encerramento.
O limite de tempo do banco de dados se aplica a cada dump ou restauração PostgreSQL neste daemon;
transferências S3 e arquivos Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado de exec dentro do contêiner não estão implementados.

### Inspecionar e conciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de operação
`OmnitronBackups` existente. Eles usam os mesmos recibos que o controlador;
não há um registro de jobs separado na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não concluídas. Com um UUID completo,
o comando lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a conciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais recente nem
repetir a ação.

`reconcile` observa a mesma execução; ele nunca repete um dump ou restauração.
`cancel` solicita ao proprietário que pare essa tentativa e aguarda sua confirmação com prazo limitado.
Uma conciliação bem-sucedida pode retornar um backup com **falha**: isso significa que sua execução
parada foi confirmada, não que um arquivo de backup tenha sido criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo completo
no erro JSON. Uma tentativa não revisada mantém sua reivindicação sobre o recurso. Nenhum dos comandos promove
um arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de conciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de bytes do
arquivo de backup. Em compilações anteriores, consulte a execução agendada correspondente ou o erro do daemon
quando um recibo relatar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a conciliação do executor não consegue estabelecer o
resultado de um backup de banco de dados, um administrador pode usar `omnitron backup acknowledge`
para permitir um novo backup sem afirmar que o anterior foi bem-sucedido, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a revisão
analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Os arquivos de backup existentes e os arquivos de preparação
não resolvidos permanecem intactos. O ID da operação antiga não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a conciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda detém a tentativa ou está preparando uma
transferência de runtime. `backup operations` continua mostrando as tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma resposta
com interrupção, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a conciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam parados por meio do ciclo de vida normal, o
encerramento limpo e a evidência nativa de processo do proprietário registrado, e um runtime selecionado
que suporte revisão de backup. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de usar esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
proprietário de execução retornem às suas versões anteriores. Essa é uma decisão de admissão,
não um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
Capturas ativas, restaurações e a retenção agendada bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também impõe isolamento (fencing) às operações explícitas `OmnitronBackups.deleteBackup`.
A remoção de arquivos de backup é assíncrona, portanto a exclusão de arquivos grandes não para
RPC nem heartbeats. A restauração e a exclusão de um arquivo de backup são serializadas; arquivos de backup
independentes permanecem independentes. Uma exclusão só é confirmada depois que seus arquivos e
a entrada de índice são removidos. Em caso de falha, inspecione o ID relatado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva a limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas ou virtuais para operações de frota e
deploys remotos. Diferente de `remote daemons` — os nós são alvos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; apenas administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker registrado. Requer um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não tem nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nó podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Esse módulo classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência a arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara as amostras
retidas da origem com o PostgreSQL usando o timestamp original, o valor e os
labels normalizados. As amostras correspondentes são reutilizadas; as amostras ausentes são restauradas pela
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma falha de confirmação, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem deve oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como um no-op. Para um nó mais antigo com lacunas, prepare uma
atualização compatível ou um worker de manutenção revisado; o comando não executa
código SSH silenciosamente. Veja [reconciliação histórica](./cluster.md#reconcile-historical-metric-receipts).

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
Um pipe é lido até o EOF; um único LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma
frase secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do Console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. A inicialização usa
o socket local de administrador do daemon ativo, além das portas e da
política de publicação configuradas. A consulta de status e a parada inspecionam o Docker de forma independente, para que um
backend com falha não impeça a parada do seu Console. Uma atualização revisada de runtime ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte à flag global `--json`. A saída do build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. A inicialização informa os valores observados
de `running`, `healthy`, `port`, `url` e `autoStart`; a parada informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não havia nenhuma configuração salva do daemon para
atualizar. A abertura aguarda o inicializador de navegador do sistema e informa `browserOpened`
e se o Console foi iniciado antes.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, quando o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação no Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado aplicado
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP stdio para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Integridade e estatísticas do índice da base de conhecimento |
| `omnitron kb query <question>` | Testa uma consulta na base de conhecimento |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (daemon inacessível, erro de autorização/RPC, erro de configuração, falha de gate ou bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify`, `OmnitronCluster` indisponível em `cluster status` ou evidência incompleta em `stack diagnose` / `release status` |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agentes.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — envie via pipe para o jq em qualquer
  verificação automatizada por script.
- **`omnitron logs my-app -f --grep error`** — acompanhe de forma focada um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas usada como argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita inicializações duplas acidentais.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca interprete a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` gera e verifica artefatos a partir de commits do projeto e do runtime.
Consulte [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência no repositório de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado dos últimos deploys registrados.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; ele não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos de cada stack, do bootstrap e do build de framework informado.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nó indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por restrições de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` exige o id da conta. O projeto fornece seu modelo de funções e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com prazo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação nomeada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits do catálogo, arquiteturas, versões do Node e digests. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano depois que cada nó é qualificado. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Confere um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega de sistema Linux inscrito, admissão de receptor e recuperação passiva de stage-fence. Consulte [Entrega do sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Consulte [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo de custodiante via socket Unix local para aprovação bilateral Ed25519 + X25519 de vínculos de infraestrutura legados. Consulte [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedor do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local ao workspace de um projeto ou a uma sala de planejamento. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho modificada exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par composto por senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços do host remoto sem alterá-los. Seletores opcionais e repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, da mais recente para a mais antiga. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers`
realiza um censo, `--leftovers rehearse` simula a remoção em transações
revertidas e `--leftovers apply` solicita a remoção efetivada. Inspecione o
censo e a política do projeto antes de aplicar a limpeza.

Os recibos de planos da frota expõem as `backupOperations` de cada destino. A CLI
e o Console exibem seus IDs, revisões e recursos antes da aplicação do plano. Os
arquivos concluídos permanecem disponíveis. Uma tentativa finalizada não precisa
de cancelamento; tentativas ativas alteradas ou novas exigem uma nova revisão. A
reversão automática não tem permissão para cancelar backups iniciados após o
planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita que o nó selecionado recupere
a ativação de um pacote a partir do seu recibo. Use o recibo produzido pela
operação correspondente; a recuperação não é um novo release nem um comando para
implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma
independente das stacks de aplicação. As operações orientadas por manifesto usam
`expectedGeneration` para checagens compare-and-swap, de modo que um plano
desatualizado não possa substituir o estado mais recente de um proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — checagem de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica por link simbólico + confirmação de loopback (suporta `preparedOwnerRevision` e `takeover` inicial legado)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant entre
- `omnitron --json infra ingress recover` — reconcilia um journal de publicação ou takeover interrompido

Consulte [Ingress público pertencente ao host](./infrastructure.md#host-owned-public-ingress) para ver os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas
locations de cada rota. Valide e aplique antes de alterar seus serviços ou
montagens estáticas. O HTTPS retorna `503`, `Retry-After: 60` e
`Cache-Control: no-store`; os demais proprietários mantêm suas rotas. Guarde a
geração anterior e a revisão de proprietário da manutenção para usar em
`infra ingress restore`. Libere o tráfego somente após a aprovação nas checagens
privadas de prontidão. Restaurar o ingress altera o roteamento, não os processos
ou dados da aplicação. A manutenção persiste entre reinicializações do daemon até
uma publicação ou restauração explícita.

## Acesso ao Console e SSH interativo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` usam os mesmos serviços e a mesma política do Console.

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

Consulte [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de função. Consulte [Workspace SSH](./terminal.md) para pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina a inscrição revisada no host de comissionamento offline. Informe `--key-file` e `--output` para gravar a inscrição pública assinada. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de função via compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo por meio do Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal de sua propriedade |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos suportam `--json`; mutações validadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Workspace de arquivos](./files.md) para flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui uma `stopOperation` durável com
confirmação por nó. Uma resposta perdida fica não confirmada, e a CLI encerra com
erro até que todos os nós obrigatórios confirmem a parada. Consulte
[paradas confirmadas de stack](./projects.md#confirmed-stack-stops) para novas
tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC que cada
  comando da CLI aciona
- [Console](./console.md) — o equivalente em interface gráfica
