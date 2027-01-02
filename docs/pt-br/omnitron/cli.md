---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia do operador correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem ser
executadas sem um daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página segue a [revisão de código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o incluído em um pacote publicado.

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
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar os outros papéis em um build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que uma aplicação em execução não tem PID? | Um grupo pode ter vários processos. Expanda o terminal e leia as linhas de processo recuadas para ver seus nomes, estados e PIDs. Um traço indica que nenhum PID foi fornecido para aquela linha. |
| A aplicação está pronta para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a integridade e o release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, execute `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu
navegador. Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Altere `reports` e `dev` para o seu projeto e a sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode ficar online entre as
observações. A CLI verifica a geração, o PID e a contagem de reinicializações de
cada processo, juntamente com as evidências de release, inicialização e
infraestrutura. Uma mudança de identidade inicia um novo par de observações. Um
tempo limite esgotado deixa a stack intacta.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável                          | Efeito                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime indicadores de carregamento e estilização |
| `--version`                               | Exibe a versão da CLI                                                   |
| `--help`                                  | Ajuda específica por comando                                            |

Os comandos que suportam `--json` retornam um único resultado
`{ "ok": true, "data": ... }` em stdout; erros usam `{ "ok": false, "error": ... }`
em stderr. A saída estruturada para máquina é um contrato explícito de ação.
Comandos sem suporte rejeitam a flag **antes de carregar ou executar sua ação**,
com código de saída `2`, código `JSON_OUTPUT_UNSUPPORTED` e
`outcome: "not-started"`; eles não executam a operação para depois reclamar da
saída. Isso também se aplica a `OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter
sido concluída: inspecione o estado antes de tentar novamente. Comandos finitos
validam sua saída e drenam stdout e stderr antes de encerrar, para que grandes
exportações de log permaneçam completas quando redirecionadas por pipe para outro
processo. Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais do runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida e watch de aplicações** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparação do gateway](./releases.md#prepare-gateway) |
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

## Área de trabalho de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações
de dependência de bootstrap em um SQLite privado sem iniciar as aplicações. O
comando exige permissão de administrador, usa processos leitores separados com
limites definidos e retorna falhas por aplicação, preservando os últimos metadados
bem-sucedidos. As leituras do grafo permanecem disponíveis para visualizadores.
Atualize após reconstruir aplicações ou dependências; inspecione os horários de
origem/captura e os avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade
independente. O administrador pode capturá-las enquanto o release anterior está
em execução. Consulte [preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política
`capacity` declarada da stack com as réplicas configuradas, prontas e planejadas
e, opcionalmente, prepara adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê o posicionamento configurado,
desejado e observado. `export` grava JSON portável;
`draft <project> <stack> <file>` salva um rascunho protegido por revisão; `plan`
o valida; `apply <project> <stack> <plan-id>` aceita esse alvo. A aceitação não
altera a configuração executável nem executa uma migração. Consulte
[revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente
o banco de dados do daemon. `up --dry-run` faz uma prévia, `up --to NAME`
seleciona um prefixo e `down --steps N` reverte um sufixo. `verify` encerra com
código 2 quando a integridade é desconhecida ou divergente. `up` e `down` diretos
exigem uma instalação independente. Para alterar o esquema de um controlador em
cluster, use o fluxo revisado de esquema do backend. Consulte
[configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida um candidato e
um artefato de rollback. Sem `--check`, o comando substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` recusa-se a preemptar um backend ativo não relacionado; ele pode reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver
indisponível; `--check` nunca concede controle, grava recibos nem inicia um backend.
Executar uma recuperação revisada (`--review <sha256>`) exige um modo explícito:
`--certified-source` (sem checkpoint; para uma instalação de usuário gerenciada no macOS cuja
origem preparada restaurada publicou um certificado de prontidão e depois saiu sob uma
retenção `unconfirmed`), `--current-state` (sem checkpoint), ou
`--certified-candidate` (que exige tanto um `<checkpoint>` posicional quanto
`--check` ou `--review <sha256>`). Passar `--review` com apenas um
`<checkpoint>` posicional sem `--certified-candidate` é rejeitado para que uma
inspeção não possa executar a recuperação acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativá-la (emitindo `receiverRetentionProtocol: 1` para instalações administrativas de receptor e JSON `RuntimeCopyRefused` com `kind: 'runtime-copy-refused'` quando as verificações de reserva pré-cópia recusam a operação antes da cópia). `omnitron backend installation [--recovery] --json` informa sua seleção de inicialização, ativação inacabada e (com `--recovery`) os registros de recuperação. `omnitron backend select <sha256>` seleciona uma release instalada apenas enquanto o backend e o owner de execução estiverem parados. Instalações em execução usam `backend upgrade`; esse comando confirma a seleção após a prontidão e preserva o rollback. O launcher estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O launcher acompanha a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o launcher em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o launcher sob o bloqueio de instalação. O comando não seleciona um backend diferente nem reinicia serviços ou aplicativos, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar a reinicialização de um owner, instale o candidato e depois execute a CLI dele apontando para a instância.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

O resultado identifica as releases atual e proposta e o escopo da migração;
passar `--check-return <selected-sha256>` (incompatível com `--schema-plan`)
verifica tanto o runtime de implantação quanto o de retorno, as migrações bidirecionais e as
prévias ao vivo da infraestrutura de inicialização a frio em uma única inspeção somente leitura (`returnCheck`).
Seu JSON também informa `directPairRestartProtocol: 1` quando a substituição
direta a frio A→C é suportada e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) para aplicativos gerenciados pelo controlador como serviços de usuário que
precisam de uma nova entrega ou verificação de recibo antes de uma troca de owner. Você pode executar essa verificação enquanto os aplicativos estiverem online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o owner tiverem parado. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite em ambas as releases. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações alteradas de worker exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o owner ativo. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador
revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas sob posse do controlador por meio de suas revisões no journal. O candidato ainda
valida o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização independente faz uma nova admissão nesse mesmo comando; um `--check` separado
é uma inspeção, não uma aprovação persistente. Planos de fleet e local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes suportados, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra um plano privado de transição. `omnitron backend guardian apply <plan> [--check]` valida ou aplica/retoma esse plano enquanto mantém o owner de execução e os processos dos aplicativos. A release existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados master e salva um plano para adições compatíveis revisadas explicitamente. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após um rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou rollback entre suas duas releases seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições locais de esquema de nó são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão master já aplicada. O comando verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações master e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o owner estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer não resolvida.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo owner antes de drenar ou delegar; um owner incompatível exige uma transição planejada do owner. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperar-se após uma falha do owner de execução {#recover-after-an-execution-owner-crash}

Uma saída não limpa do owner pode deixar processos de aplicativos ativos. Um novo owner não consegue
adotar os handles nativos desses processos, e a inicialização normal recusa um recibo
não limpo do mesmo boot. Preserve as evidências da falha e prepare uma drenagem específica do nó
e um rollback antes de parar os aplicativos sobreviventes.

No macOS com launchd, ou no Linux com serviços de sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Forneça cada
PID de aplicativo, worker e descendente registrado antes da falha como uma lista separada por
vírgulas, incluindo processos não-Node. O plano vincula os ciclos de vida dos processos, o boot
do host, os serviços configurados, o journal do controlador e o recibo não limpo do owner. O Linux
também registra os cgroups configurados; o macOS registra o domínio launchd, a sessão nativa de
boot, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem
envia sinais aos aplicativos. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades antigas do owner tenham sido encerradas, ambos os serviços
configurados estejam parados, os grupos de propriedade observados estejam vazios, todos os ciclos de vida registrados tenham terminado
e os sockets de execução estejam ausentes no kernel. Observações desconhecidas ou incompletas,
ou alterações na configuração, no journal, na sessão de boot ou no plano recusam a recuperação. Apenas um
socket obsoleto comprovado do owner pode ser removido. O recibo não limpo original é arquivado; ele
nunca é alterado para declarar um encerramento limpo.

No macOS, essa prova cobre as identidades fornecidas, os descendentes observados e os
grupos de processos retidos. Usuários comuns do launchd não têm contenção equivalente a
cgroups: um processo já desanexado e reatribuído a outro pai que nunca foi registrado nesse
grupo não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhado com a inspeção de
ciclo de vida dos processos. O texto histórico de `kern.boottime` pode sofrer desvios enquanto o mesmo kernel continua
em execução; um carimbo de data/hora alterado nunca comprova uma reinicialização. Um recibo legado não limpo precisa de
reconciliação explícita mesmo quando seu texto difere. Um novo plano vincula o
UUID atual preservando o recibo original completo e seu hash. Planos antigos baseados
no texto de tempo de boot devem ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para inicialização normal. Identidades legadas ou malformadas do gravador de logs permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e
a recuperação só prossegue depois que o encerramento nativo for comprovado.

Um owner sucessor compatível consome a confirmação uma única vez sob um bloqueio de
kernel antes de iniciar os aplicativos. O Linux usa `flock`; o macOS usa seu
`lockf` nativo. O Node mantém o descritor de arquivo bloqueado após a saída do helper; o encerramento do
processo o libera sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável
de consumo também impede a reexecução quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
eles não são atestações contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação só pode ser restaurado depois que um sucessor tiver
concluído um encerramento genuinamente limpo. Não prometa um rollback incondicional para o binário antigo
após outra falha do owner. A adoção automática de processos órfãos não está
implementada.

Veja [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais de runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação nativa de artefatos. `omnitron runtime update`
é responsável pela transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverifica e aplica exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em operação totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera uma admissão interrompida antes do desligamento ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Pré-visualiza ou retoma aplicações adiadas após uma atualização de runtime em relação ao digest do plano registrado |
| `omnitron runtime update reserve` | Pré-aloca o contêiner candidato do Console sem parar os serviços em execução |
| `omnitron runtime update discard` | Libera uma reserva não utilizada de contêiner do Console registrada por esta instância |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por quebra de linha
em stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento
inalterado em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status`
inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
pré-visualiza ou aplica o próximo commit qualificado por meio de `local-sync` (reutilizando o
runtime instalado verificado e o plano preparado correspondente de um
`--dry-run` anterior quando nada mudou). Defina `OMNITRON_DEV_BUILD_ENV` para incluir na lista de permissões
variáveis de ambiente adicionais do compilador em builds locais reutilizáveis.

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo enquanto o daemon estiver inativo ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em cada fase.
Para obter um caminho de executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes
de aplicá-la. `pnpm exec xec update local-sync --review <digest>` executa a
transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver servindo o estado revisado,
use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor Node nativo; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build
local de release concluído para aquele commit, plataforma, arquitetura e versão do Node exatos.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou
requisição de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host mantém a prova de sistema
de arquivos local do processo do destino verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não pode reativá-la.
Um novo processo ou uma cópia distinta realiza a verificação de forma independente. Um caminho serializado e
um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes simultaneamente. A instalação faz flush de
até 16 arquivos regulares simultaneamente e, em seguida, dos diretórios após seus descendentes. Cada
fase aguarda sua E/S admitida antes de retornar uma falha, e a instalação
só publica após o sucesso da verificação e da durabilidade. Esses limites reduzem o
trabalho serial sem alterar a admissão de backup, do estado ativo ou de rollback.

Em builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o diretório temporário
de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção, qualquer erro e o status `automatic` do worker de
limpeza pós-aceitação em `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, também exposto como `cleanup` em
`xec update local-sync --status` e `xec update local-auto --status`;
a desativação automática libera referências de papel obsoletas em
`runtime/local-updates/` somente ao longo de uma cadeia ininterrupta de transferências
de propriedade aceitas), ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspecionar e desativar runtimes instalados não referenciados em
`$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes, árvores
acessadas recentemente e referências ativas, de rollback e do Docker). Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. Commits locais limpos reutilizam uma
árvore `node_modules` congelada e verificada sob `.runtime-build.lock` (funcionando entre
checkouts independentes de `pnpm exec`, reutilizando links selados de workspace para uma única
exportação aditiva de subcaminho sob `verifyDepsBeforeRun=error` aninhado estrito, falhando
rapidamente antes das leituras de payload em caso de links ausentes ou hard links externos e lendo
clones APFS na ordem de gravação da store no macOS), e as verificações de espaço de build
detectam automaticamente volumes subjacentes de imagem de disco do macOS (eleve o piso de
capacidade de 1/64, limitado entre 1 e 8 GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Os subcomandos auxiliares de atualização do Xec também incluem `xec update revalidate`,
`xec update reattest`, `xec update deploy` (com suporte a políticas Linux systemd e
de gerenciador de usuário `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sela uma preparação direta não confirmada por meio de um operador independente verificado),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(desativa uma entrada de journal `pending: 'prepare'` obsoleta após uma instalação direta aceita
ou realocação histórica verificada; nunca uma aplicação incerta),
`xec update fetch <commit> ... --baseline-catalog <file>`
(separa downloads de arquivos compactados dos bloqueios de leitura),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(gera um Pipeline somente leitura medindo o uso de disco alocado no Linux),
`xec host-operator <commit> ... --user-pair`
(registra um pacote verificado de gerenciador de usuário em `$OMNITRON_HOME/user-pair-operators/<review>`),
e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(retoma uma preparação interrompida de release do GitHub com downloads limitados por intervalo).
O worker verifica a identidade do diretório e o bloqueio de build antes da remoção.
O runtime instalado e o recibo de atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano nomeia exatamente
as tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada continuam bloqueando a
admissão; eles nunca são tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o limite mínimo de aceitação até a verificação
final. No `apply`, uma saúde pior é recusada antes da admissão ou de alterações de processo;
o plano revisado não é substituído por uma linha de base mais fraca. A melhoria
por si só preserva o digest. Outras alterações, incluindo geração de aplicação,
configuração, papéis e infraestrutura, ainda exigem as verificações existentes.
As pré-visualizações de infraestrutura de inicialização a frio validam as gerações retidas do
gateway do checkout do projeto e rotulam as recusas com códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), de modo que um
serviço peer não saudável ou não verificado seja relatado separadamente do próprio gateway
(e `probe-pending` em uma alocação ativa inalterada pode se estabilizar dentro do
prazo de observação pós-inicialização).
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização mantém seu digest completo de integridade. A comparação da
intenção de reinicialização exclui apenas os timestamps `loadedAt` do projeto, de modo que recarregar definições
idênticas não invalida um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de origem, definições de
inicialização retidas, o Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou de prontidão explicitamente pendente pode se estabilizar dentro desse
prazo. Intenção alterada ou propriedade externa provoca recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente saudável. Inspecione o recibo e reconcilie o estado em operação completo,
ou solicite a recuperação; nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` informa o limite de tempo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica seu estágio, o motivo e qualquer PID informado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação de `console`
pode identificar uma publicação pendente do Console. Uma observação de `applications` pode
nomear a aplicação que aguarda uma nova geração de processo.

Ao aplicar o digest revisado, o sistema primeiro registra `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console atual e as aplicações estão atendendo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando a
alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode terminar de parar o serviço
enquanto o contêiner nginx original ainda mantém o nome e a porta do Console. Nesse
caso, a atualização informa `The canonical Console belongs to another
allocation` e retém a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar
uma recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em atendimento seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner mantém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente com o nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o horário em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
não concluídas listadas no plano. Uma tentativa já concluída é observada sem
reexecutá-la. O controlador
então exige um certificado de recuperação recente e uma intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou uma revisão ativa alterada
exige uma nova revisão. O controlador em atendimento anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Os agendamentos
salvos são retomados após a persistência de `accepted`, `rolled-back` ou `aborted`, mesmo
que a resposta da CLI tenha sido perdida. Enquanto a pausa é mantida, um único observador com escopo
verifica novamente o recibo após um segundo. Ele nunca limpa reservas de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` informa a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` caso
as evidências estejam ausentes ou inválidas.

Se a admissão falhar antes do desligamento, a atualização libera a própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de rollback. Uma confirmação de liberação
perdida deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua informando todas as atividades e bloqueadores de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de stacks, a menos que todas as stacks
já tenham exatamente a revisão salva de preservação da infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação mais
antiga, verifique primeiro uma transição apenas do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Depois que essa transição for revisada e ativada, prepare o `local-sync` novamente.
A etapa exclusiva do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização deles e mantém o backend atualizado para rollback do proprietário.
Consulte [transferência de backend](./backend-handoff.md) para ver o escopo e o contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um
snapshot verificado do sistema de arquivos (`RuntimeArtifact`) e aceita um callback opcional `readDetails`
executado entre a verificação do digest e a verificação final de atualidade em passagem única.
Um snapshot alterado invalida a
prova; ele não constitui uma autorização duradoura para executar ou ativar.

## Rastreie uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confira se o ID do release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Estágio | Comando e evidência |
| --- | --- |
| Compilar | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` gera uma definição vinculada ao release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita este release. Revise seus bloqueadores antes de parar qualquer coisa. |

### Recupere uma resposta perdida {#recover-a-lost-reply}

Primeiro inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Uma resposta ausente por si só não informa se o destinatário já agiu.

- Para um release selecionado, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Forneça o `--release`, o digest `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Confira se `--operation`, `--source-node` e `--source-host` correspondem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecione uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente de administrador Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e da reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador encerrado e seu lease. Desative apenas o lease revisado na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha seu recibo junto com a execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                                  |
| ---------------------------- | ----------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                             |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD)   |
| `-f, --foreground`           | Executa o daemon anexado ao terminal ou supervisor                      |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                       |
| `--no-watch`                 | Desativa a observação de arquivos em todo o daemon                      |
| `--master`                   | Primeira execução: configura como master em um cluster                  |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional       |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do console              |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, e não ao manipulador de saída da CLI. O processo continua atendendo RPC após a inicialização; o Titan gerencia o encerramento. Se o daemon já estiver em execução, outra chamada a `up --foreground` relata esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — interrompe de forma graciosa todos os projetos gerenciados, stacks e
contêineres de infraestrutura pertencentes a esta instalação autônoma. Aceita a opção global
`--json` e sai com código diferente de zero se o desligamento falhar ou se o daemon não puder ser alcançado.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada dos builders, os jobs
ativos e na fila e o suporte à publicação em armazenamento compartilhado. Aceita `--json` para gates
de CI ou pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Aceita `--json` para clientes de agente ou CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para acompanhar as transições de fase até que o job seja finalizado; aceita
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
| `--infrastructure <mode>` | `preserve`: revisa uma reinicialização de aplicação no mesmo owner e nos contêineres mantidos |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de uma aplicação independente (sem dependências de inicialização nem migrações) em um destinatário com suporte a `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve`, revisa o retorno de uma expansão de aplicação única (passe a revisão resultante para `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Reverifica uma origem de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para gravações no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação qualificada da aplicação |
| `--first-write` | Inspeciona aplicações supervisionadas e a admissão de primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física nativa fechada durante a inspeção de primeira gravação |

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon responde no seu socket. O código de saída `0` indica que está acessível;
diferente de zero indica que o daemon está parado ou inacessível. Aceita `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo do daemon local quando `omnitron down` não responde. Não
executa drenagem graciosa das aplicações; inspecione os processos em execução e os recibos do owner
em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também gerencia os processos das aplicações, portanto uma
falha nele pode interrompê-los. A supervisão do sistema operacional e a supervisão das aplicações têm
responsabilidades separadas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão no sistema operacional; o modo residente exige backend e owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço de owner/backend sem parar os processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e mantém o predecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as prévias de runtime mantidas sob a identidade de serviço Linux dedicada. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada do par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` também aceita o SHA-256 de um `prepared.json` anterior ao substituir um operador direto incompatível recusado (o comando oculto `omnitron service system-seal` sela uma preparação direta não confirmada). |
| `omnitron service receiver-completion --request <base64url>` | Conclui uma instalação não resolvida de receptor passivo a partir da sua origem verificada preservada por meio de um inspetor independente, sem reenviar o upload. |
| `omnitron service receiver-retention --request <base64url>` | Descarta apenas os arquivos duplicados verificados `source/` e `runtime.tgz` de um estágio anterior de receptor passivo após uma instalação sucessora comum. |
| `omnitron service user-enrollment --request <input>` | Inspeção somente leitura do registro do gerenciador de usuário Linux (`--json` obrigatório; não emite desafio de lease nem mutação). |
| `omnitron service user-operator <operation> --review <digest>` | Recebe ou inspeciona um operador inativo e qualificado do gerenciador de usuário Linux (`inbox`, `place`, `inspect`) sob o lease ativo do Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara uma proposta do gerenciador de usuário Linux sob o lease ativo do Fleet sem emitir nenhuma mutação. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula um operador verificado e um plano de usuário do Fleet no host registrado (ou inspeciona a aprovação mantida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário sob o lease ativo do Fleet (o worker oculto `omnitron service user-pair-maintenance --selector <hex>` trata bloqueios de gateway revisados). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspeciona ou recupera uma barreira de staging passiva legada durante uma transição de entrega no sistema Linux |
| `omnitron service recover-installation` | Inspeciona ou recupera uma instalação interrompida de serviço do sistema operacional |
| `omnitron service uninstall` | Para o daemon supervisionado e desinstala o serviço |
| `omnitron service status` | Indica se o sistema operacional está supervisionando o serviço e o que ele informa |

Por padrão, a preparação define ambas as funções para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável nativo
e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash de owner, hash de backend selecionado e escopo de serviço após o encerramento
revisado. Repita `service install --prepare` com os serviços parados para revisar diferentes
funções instaladas. O plano salvo ainda precisa pertencer à mesma instância, ao mesmo diretório de
execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente como está, incluindo segredos ausentes no shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de funções sob o bloqueio de
operação de runtime e exige processos parados e serviços nativos inativos; apenas a
ausência de um PID não é suficiente. Ela não para serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações exclusivas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| ---------- | ------------------------------- | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` continuam mantendo o seu
significado. Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha inesperada ou um `SIGKILL` encerra o processo de forma anormal e faz com que ele seja reiniciado
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o `down` de
você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam se
vincular ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte
atualiza seus contextos do esbuild existentes antes da inicialização. Uma
instalação de pacote reparada é resolvida novamente mesmo quando os arquivos de
código-fonte da aplicação não foram alterados. A CLI e o RPC relatam sucesso
apenas para aplicações online confirmadas; inspecione uma inicialização que
falhou ou esteja em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o observa; `--stack <name>` habilita a atualização das aplicações locais observadas; `--reuse-only <digest>` reutiliza um build verificado sem refazê-lo |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada na infraestrutura revisada e continua observando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica as importações e exibe a origem ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados do registro local, da revisão/árvore do checkout, do lockfile/entradas, das versões resolvidas do SDK e de `previous.identity` (`device-changed-without-uuid`; novos recibos do macOS vinculam o UUID do volume APFS + inode) sem contatar o proprietário (`admission: "not-checked"`). Suporta `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma uma nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registro aceito e inalterado, sem afetar outras stacks. Aceita IDs completos de commit do consumidor em SHA-1 (40 hex) ou SHA-256 (64 hex) em letras minúsculas, correspondentes ao formato de objeto do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para preservá-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada de SDK de registro congelado com artefatos de rollback explícitos (verificando os IDs completos de objeto SHA-1/SHA-256 do consumidor; em uma primeira transição sem recibo anterior do SDK, pode preservar um único patch exato com commit de `@omnitron-dev/prism` para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` com o caminho absoluto de um binário do pnpm ao inspecionar um projeto local par que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK com commit e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes preservados do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local
à máquina. O watcher é executado em primeiro plano no `sdk dev`; salvar a
seleção não cria um watcher em segundo plano. Mantenha esse comando em execução
ou retome-o após sair.

`recover` exige uma transição preservada com propriedade de arquivo verificada e
aplicações de código-fonte paradas. Com `--stack`, ele também verifica a stack
local especificada. Ele se recusa a sobrescrever edições não relacionadas ou
saídas cuja propriedade não foi registrada antes de um build ou instalação
interrompidos. A recuperação restaura bytes e vínculos; ela não reinicia
aplicações nem certifica sua prontidão. Inspecione `sdk status` e o estado
revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de
build do Turbo, o produtor nativo do Node e os digests de saída. Ele relata um
build atual apenas quando eles correspondem ao checkpoint de build salvo.
Fontes ou dependências alteradas, um build incompleto ou um checkpoint mais
antigo exigem `sdk dev` para refazer o build; a inspeção nunca instala,
compila nem reinicia aplicações.

Para uma stack que executa uma instalação confirmada do SDK de registro,
`sdk status --stack` também verifica novas gerações de aplicação produzidas por
uma cadeia de atualizações de runtime `local-sync` aceitas (usando a linha de
base somente leitura `registrySdk` anexada por `runtime update prepare` quando
um `registeredPath` vinculado é resolvido para seu `root` físico e as gerações
em atendimento, o ID do proprietário, o ID de parada preservado e o inventário
correspondem entre prepare, admit, restore e accept). `registrySdk` é apenas
evidência de linha de base para `sdk status --stack` — ele nunca altera recibos
de instalação nem autoriza seleção, recuperação, reconciliação ou migração de
SDK, e não pode ser emitido por um plano abortado, rollback, parada/início
simples, `preservationRenewal` ou checkout alterado. Durante a preservação do
SDK, as linhas de progresso informam arquivos regulares, links simbólicos e MiB
lógicos concluídos no máximo uma vez a cada 2 segundos (e uma vez em `verify`).

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios observados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de observação não suportadas ou sem limite produzem um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de recompilação. O cancelamento fecha os watchers e aguarda a conclusão do build ativo.
Veja [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma única vez; as configurações de subdiretório contribuem com stacks para esse
proprietário. Consulte [projetos e stacks](./projects.md) para composição e
consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as origens de configuração do proprietário |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origem; `--registration` opcional preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta `--json` global |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Cancela o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps de aplicação e relata seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam as implantações e a
infraestrutura a um subconjunto dos apps do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks de todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Exclui uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por app na stack (e espera opcional pela confirmação da implantação remota) |
| `omnitron stack progress <project> [stack]` | Observação mais recente de transferência remota por stack, nó e app, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pré-visualização ou confirmação por administrador de [observações preservadas de contêineres](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior à recuperação de reinicialização do gateway de checkout). Deixa as aplicações paradas ou em execução como foram encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pré-visualização ou confirmação por administrador de uma [recarga Lua de gateway local](#reload-local-gateway) em uma stack local de árvore de trabalho em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise uma alteração no gateway local após uma inicialização a frio sem iniciar as aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, verifica a admissão no alvo e prepara os arquivos em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem a expansão de uma única aplicação. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir de seu código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release mantida nos nós de uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeciona todos os alvos com `--dry-run`. O padrão para as aplicações e os contêineres, preservando os volumes. Adicione `--keep-infrastructure` para parar as aplicações preservando os contêineres e a propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes de execução (contêineres, portas) |

Uma parada de manutenção apenas das aplicações também desativa a retomada
automática das aplicações e preserva a release selecionada. Um reinício do
backend ou do proprietário não a inicia novamente; use um `stack start` explícito.
Ambos os modos de parada compartilham as mesmas permissões, revisão, barreira de
execução e recibos por nó. Um nó remoto legado que não consegue confirmar a
preservação bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em execução.
Isso exige uma stack local registrada que possua a própria infraestrutura, uma
alocação mantida e uma aprovação existente de inicialização com preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na
pré-visualização. Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. A troca do contêiner ou alterações de proprietário,
configuração ou vinculação de entrada bloqueiam a confirmação. Nenhuma das
etapas inicia aplicações, provisiona contêineres, seleciona uma release ou
executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de árvore de trabalho em execução, com propriedade
independente e um contêiner de gateway preservado, um administrador pode revisar
e recarregar um único arquivo `lua/*.lua` existente (modo `0644`) alterado entre
dois commits Git distintos de 40 caracteres sem parar as aplicações nem trocar
o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A pré-visualização lê ambos os commits dos objetos Git locais, verifica se o
HEAD, o índice Git e os arquivos montados ativos correspondem a `--to`, valida as
quatro montagens somente leitura do gateway (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) e retorna
`operation: "reload"` (ou `"adopt"` quando uma recarga confirmada anteriormente
espera apenas a reconciliação pelo monitor) junto com um `digest` SHA-256 de 64
caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de
intenção em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um
único sinal `HUP`, espera que os novos processos de trabalho assumam sob o mesmo
processo mestre e renova a aprovação de inicialização salva apenas quando
`launch` for `renew`. Se o reconhecimento da RPC for perdido durante a
confirmação, a CLI encerra com código diferente de zero com `outcome: "unknown"`
e não tenta novamente de forma automática; inspecione a stack e gere uma nova
pré-visualização antes de tomar outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` concluída atual (uma parada fria de gateway em que nenhum monitor ativo de infraestrutura está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e exige confirmação independente do inventário além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique o ID de cada contêiner mantido, o horário de inicialização e o hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A pré-visualização e a confirmação informam `savedStart: null` e `launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo do gateway não autoriza SDK, backup ou migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release mantida, inspecione a inicialização com preservação antes da execução:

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
evidências nativas da infraestrutura. Ela ignora o provisionamento, a
configuração inicial, as migrações, os uploads estáticos e o provisionamento de
ambiente; qualquer divergência recusa a inicialização. Uma alteração de runtime
ou de caminho instalado pode invalidar o digest anterior, exigindo uma nova
revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização simples ou automática não pode trocá-la
silenciosamente pela reconciliação. Um `--infrastructure reconcile` explícito é
uma operação de provisionamento, configuração e migração revisada
separadamente. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para a fronteira de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnóstico** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura
`deferred` explícita. O código de saída `0` significa que as verificações de
pré-requisitos foram aprovadas, possivelmente com criações/downloads planejados;
`1` significa que foram encontrados bloqueios; `2` significa que as evidências
estão incompletas ou que a requisição falhou. Uma verificação de pré-requisitos
bem-sucedida não certifica migrações de banco de dados nem a inicialização das
aplicações. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem a propriedade declarada dos contêineres,
alterações de especificação, saúde, disponibilidade de imagens e volumes
nomeados, montagens bind e conflitos de porta no host. As verificações de hosts
de destino remotos permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a
configuração carregada pelo daemon; recarregue-a após editar arquivos de
configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests de unidade da release e do destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços da mainnet do Monero emitidos em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra essa alocação (confirme as inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de alocação identifica o destino. Verifique a saúde do runtime e os dados das aplicações após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida da aplicação {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte para uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro dela (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para pausá-lo enquanto o processo estiver em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem nenhuma aplicação especificada, eles
operam sobre **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json`
para obter uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada pelo daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega os filhos supervisionados sequencialmente para uma aplicação bootstrap nomeada, interrompendo na primeira falha de filho, mudança de identidade ou tempo limite de integridade de 30 segundos. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a requisição a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após um recarregamento de projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, a inicialização e a reinicialização aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, o comando encerra com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atingir todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para encerrar o daemon explicitamente.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste a
exclusão de uma aplicação em uma stack habilitada. Uma inicialização posterior da
stack ou uma recuperação na inicialização pode iniciar essa aplicação novamente.
Não use um recibo de parada bem-sucedido como garantia de que uma porta ou identidade
de carga de trabalho permanecerá disponível para uma substituição. `stack stop`
registra a intenção durável para **toda a stack**; ele não substitui a exclusão de
uma aplicação enquanto suas irmãs permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility)
fornece a barreira de nível inferior, mas o ciclo de vida público por aplicação
ainda não expõe essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um projeto inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração para um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Lendo as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da aplicação, e duas de suas colunas dizem
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe um dos seus PIDs; por isso, também exibe
sua contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela é exibida como `×1/2` em
amarelo; o `doctor` reporta a mesma divergência como uma constatação.

`RST` mostra `-`, e não `0`, quando nada contabiliza as reinicializações dessa linha.
O supervisor mantém uma contagem de reinicializações por filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que isso
não é rastreado. `0` faria "nunca reiniciado" e "não contabilizado"
parecerem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
não o da aplicação. Um filho que reiniciou há uma hora em uma aplicação que
está no ar há uma semana exibirá uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores limitados do Console **System**. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, o tempo da coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, obsoleta ou parcial, ou um relógio do host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantações antes de repetir a requisição.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para detalhes sobre preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha os logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex da mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--status` | Exibe o status da captura local, da fila durável e da confirmação no banco de dados |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o identificador completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID exclusivo por meio do registro e usa
o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file`
são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra
a origem e o nó; um resultado vazio não comprova que nenhuma requisição ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo no terminal exibindo status em tempo real por processo, CPU, memória RSS
e contagens de reinicialização. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de integridade do daemon e da aplicação a partir dos indicadores do `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral está degradado ou não íntegro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Captura instantânea da CPU atual, memória, latência, contadores RPC e confirmação de
armazenamento de métricas (`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabela, `databaseBytes` do banco de dados inteiro, tamanhos de relações (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras de índices de `metrics_samples` usando o perfil PostgreSQL local do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. Uma redefinição exclui permanentemente esse histórico para todas as aplicações no banco de dados PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas enfileiradas ou novas podem aparecer após a redefinição.

Confirme uma única vez com `--review <uuid>` na mesma sessão e no mesmo escopo dentro de dois minutos. Falhas de validação antes do início reportam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode se sobrepor a uma verificação de aplicação com falha. Sem um
nome de aplicação, inclui todas as aplicações locais e a infraestrutura de stack declarada.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação está degradada ou não íntegra;
a saída JSON preserva as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Examina contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
ainda não rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um número inteiro seguro positivo. Um pool fixo aceita de 1 até o valor
configurado de `maxInstances` (o tamanho declarado quando nenhum máximo está configurado).
Um pool automático mantém seu tamanho inicial declarado como mínimo e usa o
máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera a composição em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado e o escalonamento automático permanece
ativo. O resultado reporta a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a requisição,
a observação e `lifetime: "until-restart"`. Se uma requisição enviada expirar por tempo limite ou
tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a requisição
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente, e não pelo daemon,
porque um daemon cujo schema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de onde
ele veio, portanto esta tabela corresponde à mesma lista usada na saída:

| Área | O que ele verifica |
| ---- | ------------------ |
| `daemon` | Se ele responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Apps gerenciados e seus subprocessos, além das portas que declaram em comparação com as portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, a atualidade de suas probes nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO e cobertura de políticas de job (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço (bloat) das tabelas `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para pré-visualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Fontes mais recentes do que sua saída de build, fontes nunca compilados e um daemon mais antigo do que o build que ele está executando |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição dominando enquanto nenhuma mensagem isolada domina; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo e não do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível a partir de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que nenhuma lacuna fique silenciosa |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspecionar volumes montados sob demanda (agrupados por impressão digital do socket, dispositivo e ID do sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Comparar as observações atuais de volumes montados com um snapshot JSON salvo via `--volumes-only` |
| `--storage-job <file>` | Verificar o arquivo JSON local de `StorageJobPolicy` (`<= 128 KiB`, pertencente ao chamador, sem links nem escrita para grupo/outros; mutuamente exclusivo com `--compare-volumes`) em relação a `OmnitronInfra.observeStorage()` sem reservar espaço nem verificar escritas (`data.jobCoverage`, `writeVerified: false`, achado `infra.storage-job` em caso de cobertura incompleta) |

O código de saída é `1` quando qualquer achado tem severidade `error`,
portanto ele funciona como um gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não
pode ser executada é relatada separadamente de uma que foi executada e
não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele e
um daemon que não está respondendo derruba sete. Sem essa seção, uma
lacuna silenciosa e um resultado limpo são exibidos de forma idêntica, e
eles apontam o operador em direções opostas.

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
analisado". Um gate que lê apenas `ok` não consegue distinguir entre uma
instalação saudável e uma não verificada.

Esses achados carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped`
indica o id sob o qual sua verificação teria relatado o achado, ou
`prefix.*` quando uma verificação relata vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar dele:
o daemon se recusa a iniciar com uma configuração que não consegue
carregar, em vez de iniciar sem nenhum app; portanto, esse achado mostra
o que uma falha em `omnitron up` no diretório desse projeto teria
informado a você. A verificação lê os arquivos diretamente em vez de
consultar o daemon, porque um daemon mantendo uma configuração carregada
horas atrás não consegue dizer que o arquivo foi editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Pré-visualize ou salve as identidades do sistema de arquivos local à
instância (`device` + `inode`) para reservas opcionais em lote de
armazenamento do controlador (inicializáveis via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para atuar diretamente no host local nativo. Em um
daemon master gerenciado com raízes virtuais configuradas, essas raízes
também ativam a
[proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico aprofundado para um app — serviços expostos, detalhamento de
memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderizar o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringir o grafo a um único token e seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoque um método RPC em um app gerenciado:

```bash
omnitron exec api users findById u_42
```

Os argumentos são interpretados como JSON quando se parecem com JSON; caso
contrário, como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após
mesclar as sobrescritas de projeto, stack e por app), com os valores
secretos ocultados por padrão. Suporta `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibir valores secretos em texto claro (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registrar nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Cancelar o registro |
| `omnitron remote list` | Listar nós remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspecionar papéis em execução, observações do proprietário e processos de aplicação por alias ou UUID exato do nó registrado (passe `--health` para incluir a saúde atual de daemon/app com códigos de falha limitados) |

## Operações de frota {#fleet-operations}

Agregue operações em todos os nós remotos (e no daemon local).

| Command | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Saúde em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |
| `omnitron fleet list` | Listar membros da frota com atualidade do heartbeat e revisões ativas de bloqueio de alocação |
| `omnitron fleet drain <member-id> [--apply]` | Pré-visualizar (padrão) ou aplicar bloqueio de alocação para endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pré-visualizar ou limpar o bloqueio de alocação quando o membro tiver heartbeat recente (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pré-visualizar ou limpar o bloqueio de alocação em um membro offline e marcá-lo como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verificar o pool de ativos estáticos locais publicado anteriormente em relação aos bytes fixados de requisição e recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observar a transição direta de sistema Linux e a pré-visualização salva de inicialização de rollback sem interromper cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduzir ou inspecionar a transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` exige `--review <sha256>` obtido do digest do recibo aceito de `runtime update status --journal` no host para reconciliar a instalação direta concluída de forma independente em um plano schema-5 não tentado |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Selar a preparação direta Linux não confirmada por meio de operador independente verificado, sem iniciar reposição |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Concluir ou inspecionar a instalação não resolvida de receptor passivo usando um inspetor independente instalado |
| `omnitron fleet rollout user-enrollment <file>` | Inspecionar em modo somente leitura o gerenciador de usuário Linux inscrito antes de construir a `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posicionar ou inspecionar o arquivo de operador de gerenciador de usuário Linux revisado sem ativação |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observar o gerenciador de usuário Linux registrado e retornar o plano para aprovação separada |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entregar o plano revisado do gerenciador de usuário ao seu destinatário registrado sem aplicá-lo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Executar apenas uma vez (`execute`) ou observar (`observe`) o comando exato aprovado para o gerenciador de usuário |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [staging e publicação do gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações cercadas por destinatário. Suporta `--json` |
| `omnitron cluster step-down` | Liberar o lease atual como administrador |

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
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa ou rotaciona atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um único segredo JSON do cofre `{ "user", "password" }` para [verificações de integridade JSON-RPC limitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` conecta-se ao controlador local ativo selecionado,
executa uma única leitura no cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
os tokens de credencial ASCII imprimíveis (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de preparação `0700` `.{name}.pending`,
executa `fsync` no arquivo e no diretório pai e renomeia atomicamente `health.netrc`
para o destino final. Ele recusa links simbólicos, links físicos (hardlinks), arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando novas
sincronizações até que o operador verifique o encerramento e limpe o diretório de preparação. Monte o diretório
pai como somente leitura no contêiner em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu repositório de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em execução é responsável pelas
gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração de seus arquivos.

Omita o valor para inseri-lo sem eco em um terminal, ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um único LF ou CRLF final é removido.
Entradas vazias e fontes conflitantes entre argumento posicional e `--stdin` são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os argumentos
do processo podem expô-los. `secret get` imprime o valor intencionalmente; use-o
apenas quando essa saída for desejada.

Mantenha referências na configuração do projeto, por exemplo,
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
pacotes de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de incorporar credenciais em argumentos de comando.
O lease de implantação existente ainda isola essas operações. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar de forma independente
do controlador; um administrador desse host pode lê-la. A saída da migração
usa o mascarador de diagnósticos comum, mas as aplicações ainda devem evitar imprimir os
próprios valores secretos. Migrações com falha ou interrompidas não são repetidas
automaticamente: inspecione seu registro (ledger) antes de decidir se devem ser executadas novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação registrado de etapa única
(verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar um recibo de implantação](./releases.md#deployment-target)) ou uma substituição
nativa revisada de release imutável:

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

`omnitron deploy app` e `omnitron rollback` são mantidos como recusas: eles encerram
com código diferente de zero sem alterar aplicações porque seu antigo caminho por aplicativo não
conseguia instalar uma versão solicitada nem restaurar um artefato anterior. As
mutações RPC correspondentes também recusam a operação antes de alterar o banco de dados ou os processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma release
com commits de origem, manifestos e portões de verificação, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviços ocultos Tor para cada contêiner Tor nesta máquina,
ou restringe a busca a um único `[project]` e `[stack]`. Oferece suporte à opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizado) provisionados conforme `omnitronConfig.infrastructure` de cada aplicativo.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove contêineres pertencentes à configuração autônoma atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualiza os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após interromper os aplicativos com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`); adicione `--release <id> --ledger <file>` para migrações de release local preparadas com ledgers por programa. Sem `--stack` em um ecossistema autônomo, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres próprios usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação autônoma. Para projetos que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar ou remover contêineres. Um nó inscrito exige admissão por meio do protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID observado do Docker antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline uma definição JSON e seu grafo de dependências |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui a versão revisada sem sobrescrever edições concorrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persiste uma solicitação revisada estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua a partir de um checkpoint revisado sem repetir o trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remotos sem despachar novo trabalho |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lê a revisão atual e a submete para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua posse |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas e interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para obter definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo de objetos atual de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre bancos de dados de stacks, buckets MinIO declarados, chaves Tor e estado do daemon neste host |
| `omnitron backup list` | Lista os backups com ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Mostra os agendamentos configurados, o resultado mais recente e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão de banco de dados agendada](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` continua capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
enquanto os processos de escrita da aplicação estão parados continua endereçável. O daemon verifica
a propriedade do contêiner e usa seu ID imutável. O índice de arquivos registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos de objetos legados referem-se ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem privilégios de administrador. Os clientes da CLI e do Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets não declarados
e falhas. Ela abrange os recursos provisionados no daemon que recebe a solicitação;
não entra em contato automaticamente com daemons remotos. O inventário de buckets do MinIO vem
dos `buckets` declarados da stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em fluxo contínuo pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comando do host. Um snapshot só é publicado após a transferência e a validação do arquivo.
Alterações no inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de objetos preservam os bytes atuais, não o histórico de versões do S3, políticas,
metadados de objetos ou tags. Uma execução completa não é um snapshot atômico entre serviços.
Pause os processos de escrita quando a consistência da aplicação for necessária. A restauração sobrescreve as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os processos de escrita.

Os dumps de banco de dados usam um arquivo temporário privado de preparação (staging) e um único prazo para o processo local,
a compressão, as gravações em arquivo e a publicação. O limite de tempo padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é sobrescrito. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` são removidos apenas depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou
uma falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo consegue restaurar os dados da aplicação correspondente.

Solicitações com falha, capturas parciais e uma execução de captura vazia retornam um código de saída
diferente de zero na CLI. Operações de restauração e alterações de agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e ainda
mostram as stacks sem cobertura quando não há backups ou agendamentos. Uma execução agendada que falhou anteriormente
permanece como um aviso em uma consulta de status que, de resto, foi bem-sucedida.

`omnitron backup schedules` relata o limite de tempo efetivo de transferência de banco de dados e
`databaseFreshness` (`source: 'postgres-index'`, particionando os bancos de dados PostgreSQL locais
inventariados em `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, além de `unreachableStacks` e `inventoryIncomplete`,
também incluídos em `omnitron backup list`) ao lado dos
agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um limite de tempo expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações do PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um timeout reverte instruções já aplicadas ao
destino: a restauração não é uma transação única. Mantenha os processos de escrita parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar de
outra forma.

O encerramento de um cliente Docker local não comprova que o comando dentro do contêiner tenha
parado. O pipeline relata a limpeza não resolvida em vez de afirmar que houve encerramento.
O limite de tempo de banco de dados se aplica a cada dump ou restauração do PostgreSQL neste daemon;
transferências S3 e arquivos Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado do comando exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de
operação existente de `OmnitronBackups`. Eles usam os mesmos recibos que o controlador;
não há um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista as tentativas não finalizadas de backup e restauração. Com um UUID completo, ele
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais recente e
sem repetir a ação.

`reconcile` observa a mesma execução; ele nunca repete um dump ou uma restauração.
`cancel` solicita ao responsável que pare essa tentativa e aguarda sua confirmação com tempo limitado.
Uma reconciliação bem-sucedida pode retornar um backup **com falha**: isso significa que a parada
da execução foi confirmada, não que um arquivo foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo
completo no erro JSON. Uma tentativa não revisada mantém sua reserva sobre o recurso. Nenhum dos comandos promove
um arquivo incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de
bytes do arquivo. Em builds anteriores, consulte a execução agendada correspondente ou o erro do daemon
quando um recibo relatar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor não consegue estabelecer o
resultado de um backup de banco de dados, um administrador pode usar `omnitron backup acknowledge`
para permitir um novo backup sem afirmar que o anterior foi bem-sucedido, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a revisão
avaliada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo certificado. Os arquivos existentes e os arquivos de preparação (staging) não resolvidos
permanecem intactos. O ID da operação antiga não pode ser executado novamente. Um **novo** ID de backup pode
reservar o banco de dados, enquanto a restauração e outros efeitos nesse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda detém a tentativa ou está preparando uma
transferência de runtime. `backup operations` continua exibindo tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Isso exige que todos os serviços gerenciados sejam parados pelo ciclo de vida normal, o
desligamento limpo do responsável registrado e evidência nativa do processo, e um runtime selecionado
que suporte revisão de backups. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição de backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
responsável pela execução retornem às suas versões anteriores. Trata-se de uma decisão de admissão,
não de um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon estiver inativo.
Captura ativa, restauração e retenção agendada bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica isolamento (fencing) a operações explícitas `OmnitronBackups.deleteBackup`.
A remoção de arquivos é assíncrona, portanto a exclusão de arquivos grandes não interrompe
RPC nem heartbeats. A restauração e a exclusão de um mesmo arquivo são serializadas; arquivos
independentes permanecem independentes. Uma exclusão só é confirmada depois que seus arquivos e
a entrada do índice são removidos. Em caso de falha, inspecione o ID relatado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva uma limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista os pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferente de `remote daemons` — os nós são alvos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Exclui um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós, se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) de um worker registrado. Requer administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não tem nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Esse utilitário classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara amostras
de origem retidas com o PostgreSQL usando o timestamp, o valor e os rótulos normalizados
originais. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a comprovação somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto `continuation`.
Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma falha de confirmação, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem deve dar suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como um no-op. Para um nó mais antigo com lacunas, prepare uma
atualização compatível ou um worker de manutenção revisado; o comando não executa
código SSH silenciosamente. Consulte [reconciliação histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obrigatória | Padrão |
| ---- | -------- | ------- |
| `--name <name>` | sim | — |
| `--host <host>` | sim | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt oculto no terminal ou leitura a partir de um pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Com `--ssh-secret-stdin`, um terminal interativo exibe um prompt mascarado: **Enter**
envia a senha ou a frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até EOF; um LF/CRLF final é descartado, enquanto os espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma frase
secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o pacote React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` troca explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. O comando start usa
o socket local de administrador do daemon em execução e suas portas e política de publicação
configuradas. Os comandos status e stop inspecionam o Docker de forma independente, portanto uma falha no
backend não impede parar o seu Console. Uma atualização de runtime revisada e ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte ao `--json` global. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do construtor é capturada. O comando start informa os valores
observados de `running`, `healthy`, `port`, `url` e `autoStart`; o comando stop informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não havia nenhuma configuração salva do daemon para
atualizar. O comando open aguarda o inicializador do navegador do sistema e informa `browserOpened`
e se ele iniciou o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação no contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação no Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado
aplicado não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP stdio para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Integridade e estatísticas do índice da base de conhecimento |
| `omnitron kb query <question>` | Testa uma consulta na base de conhecimento |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ---- | ------- |
| `0`  | Sucesso |
| `1`  | Falha geral (daemon inacessível, erro de autorização/RPC, erro de configuração, gate com falha ou bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify`, `OmnitronCluster` indisponível em `cluster status` ou evidência incompleta em `stack diagnose` / `release status` |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — envie por pipe para o jq para qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — acompanhamento filtrado para um
  padrão frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas para o argumento.
- **`omnitron status` antes de `up`** — verificar o que já está em
  execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca interprete a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits do projeto e do
runtime. Consulte [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência em armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado das últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos, do bootstrap e do build do framework informado de cada stack.
Ela não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente no catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e restrita a limites de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no vault; `--show` e `--census` fazem a inspeção. `--remove` exige o ID da conta. O projeto fornece seu modelo de funções e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Consulta diretamente o bloqueio de manutenção do gateway por padrão (distinguindo erros de transporte, canal de dados, comando e JSON sem ler as variáveis de ambiente do contêiner). `on --minutes 15` define um bloqueio com prazo limitado e `off` o libera (separando gateways parados de falhas na inspeção do contêiner). Passe `--user-hold <hex>` com `--json` (proibindo `--minutes`, fixado estritamente à release remota selecionada da stack e ao destinatário credenciado) para as ações revisadas de manutenção de par de usuário `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação nomeada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista os commits do catálogo, arquiteturas, versões do Node e digests. Oferece suporte a `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano após a qualificação de todos os nós. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo (incluindo `Selection revision at preflight <N>` / `preflightSelectionRevision`) e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega de sistema Linux credenciada, admissão/conclusão de receptor, selamento de preparação e recuperação passiva de stage-fence. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos do gerenciador de usuário Linux para credenciamento somente leitura, entrega de par, vinculação de plano e transferência residente de uso único. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools de ativos estáticos imutáveis entre releases em um nó remoto ou localmente (`--local`). Consulte [Pools de ativos estáticos imutáveis](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo de trabalho local do custodiante via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos de infraestrutura legados. Consulte [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedor do Agent Studio instaladas localmente e a prontidão do adaptador. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um espaço de trabalho de projeto ou sala de planejamento. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações pendentes exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no vault sem exibir seu valor. `--bytes` aceita de 16 a 1024 (padrão 32); `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do vault sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue a paginação com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita de 1 a 500 (padrão 50). |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` pré-visualiza a remoção em transações revertidas
e `--leftovers apply` solicita a remoção confirmada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos do plano de frota expõem o campo `backupOperations` de cada destino. A CLI e o Console
exibem seus IDs, revisões e recursos antes da aplicação do plano. Os arquivos concluídos
permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas ativas
novas ou alteradas exigem uma nova revisão. O rollback automático não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação de frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere a
ativação de um pacote (bundle) a partir do seu recibo. Use o recibo produzido pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host independentemente das stacks
de aplicação. As operações orientadas por manifesto usam `expectedGeneration` para verificações
compare-and-swap, impedindo que um plano desatualizado sobrescreva o estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de symlink + confirmação em loopback (oferece suporte a `preparedOwnerRevision` e ao `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant seja adicionado
- `omnitron --json infra ingress recover` — reconcilia um journal de publicação ou takeover interrompido

Consulte [Ingress público pertencente ao host](./infrastructure.md#host-owned-public-ingress) para ver os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as portas
reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas locations de cada rota.
Valide e aplique antes de alterar seus serviços ou montagens estáticas. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Mantenha a geração anterior e a revisão de proprietário da manutenção para uso com
`infra ingress restore`. Libere o tráfego somente após as verificações privadas de prontidão passarem.
Restaurar o ingress altera o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste após reinicializações do daemon até que haja uma publicação ou restauração explícita.

## Acesso ao Console e SSH interativo {#console-access-and-interactive-ssh}

`omnitron access` e `omnitron terminal` usam os mesmos serviços e a mesma política que o Console.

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

Consulte [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de função. Consulte [Espaço de trabalho SSH](./terminal.md) para pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o credenciamento revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o credenciamento assinado público. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas obtidas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de função com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente em um fingerprint de host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Encerra um terminal de sua propriedade |

## Espaço de trabalho de arquivos {#file-workspace}

`omnitron files` compartilha o serviço de arquivos auditado do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos oferecem suporte a `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Espaço de trabalho de arquivos](./files.md) para flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui um `stopOperation` durável com confirmação por nó.
Uma resposta perdida fica não confirmada, e a CLI encerra com erro até que todos os nós obrigatórios
confirmem a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC alvo de cada
  comando da CLI
- [Console](./console.md) — o equivalente em interface gráfica (GUI)
