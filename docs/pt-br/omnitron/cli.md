---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem ser
executadas sem um daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página segue a [revisão de código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o disponível em um pacote publicado.

## Verificar um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde procurar |
| --- | --- |
| Qual código emitiu a requisição? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma requisição remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar as outras funções em um build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado do processo. |
| Por que um aplicativo em execução não tem PID? | Um grupo pode ter vários processos. Expanda o terminal e leia as linhas de processo recuadas para ver seus nomes, estados e PIDs. Um travessão indica que nenhum PID foi fornecido para aquela linha. |
| O aplicativo está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a integridade e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, execute `omnitron --json remote status edge` e inspecione as funções e gerações de aplicação retornadas.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes exibidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu
navegador. Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações íntegras
dos mesmos processos. Substitua `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre as
observações. A CLI verifica a geração, o PID e a contagem de reinicializações de
cada processo, junto com as evidências de release, inicialização e infraestrutura.
Uma mudança de identidade inicia um novo par de observações. Um timeout deixa a
stack inalterada.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação com o
[registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Env                               | Efeito                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime indicadores de progresso e estilização |
| `--version`                               | Exibe a versão da CLI                                                    |
| `--help`                                  | Ajuda por comando                                                        |

Os comandos que suportam `--json` retornam um único resultado `{ "ok": true, "data": ... }`
em stdout; os erros usam `{ "ok": false, "error": ... }` em stderr. A saída para máquina
é um contrato explícito de ação. Comandos sem suporte rejeitam a flag **antes de
carregar ou executar sua ação**, com código de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não realizam a
operação para só depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua
saída e esvaziam stdout e stderr antes de sair, garantindo que grandes exportações de log
permaneçam completas quando redirecionadas por pipe para outro processo. Verifique tanto
o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais do runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida do app e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema do banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparação do gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` captura explicitamente declarações de
dependência de inicialização (bootstrap) em SQLite privado sem iniciar aplicações.
Requer permissão de administrador, usa processos leitores separados e limitados e
retorna falhas por aplicação preservando os últimos metadados válidos. Leituras do
grafo continuam disponíveis para visualizadores. Atualize após recompilações de
aplicação ou dependência; inspecione os horários de origem/captura e os avisos de
cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade
independente. O administrador pode capturá-las enquanto a release anterior estiver
em execução. Consulte [preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política
`capacity` declarada da stack com as réplicas configuradas, prontas e planejadas e,
opcionalmente, prepara adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado
e observado. `export` grava JSON portátil; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse destino. A aceitação não altera a configuração executável nem executa
uma migração. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por padrão.
`--config` seleciona uma configuração; `--daemon` seleciona explicitamente o banco de
dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME` seleciona um prefixo
e `down --steps N` reverte um sufixo. `verify` sai com código 2 quando a integridade é
desconhecida ou divergente. `up` e `down` diretos exigem uma instalação standalone. Para
alterações de esquema de um controlador em cluster, use o fluxo revisado de esquema do
backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à execução residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida um candidato e o artefato de reversão. Sem `--check`, ele substitui apenas um backend em modo residente. `backend abort <checkpoint>` cancela a preparação antes da desativação; `backend recover <checkpoint>` recusa-se a tomar o lugar de um backend ativo não relacionado; ele consegue reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida. Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver indisponível; `--check` nunca concede controle, grava recibos nem inicia um backend. A execução de uma recuperação revisada (`--review <sha256>`) exige um modo explícito: `--certified-source` (sem checkpoint; para uma instalação de usuário gerenciada no macOS cuja origem preparada restaurada publicou um certificado de prontidão e depois encerrou sob uma retenção `unconfirmed`), `--current-state` (sem checkpoint) ou `--certified-candidate` (que exige tanto um `<checkpoint>` posicional quanto `--check` ou `--review <sha256>`). Passar `--review` com um `<checkpoint>` posicional isolado, sem `--certified-candidate`, é rejeitado para que uma inspeção não execute uma recuperação por acidente.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation [--recovery] --json` informa sua seleção de inicialização, ativação inacabada e (com `--recovery`) os registros de recuperação. `omnitron backend select <sha256>` seleciona uma release instalada somente enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador sob o bloqueio de instalação. Esse comando não seleciona um backend diferente nem reinicia serviços ou aplicações, além de recusar uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar a reinicialização do proprietário, instale o candidato e execute a CLI dele contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as releases atual e proposta e o escopo da migração; seu JSON também informa `directPairRestartProtocol: 1` quando há suporte à substituição direta a frio A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para aplicações gerenciadas pelo controlador em serviço de usuário que precisam de uma nova entrega ou verificação de recibo antes de uma troca de proprietário. Você pode executar essa verificação enquanto as aplicações estiverem online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário tiverem parado. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite em ambas as releases. Controladores, workers inscritos e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário ativo. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no controlador e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar apenas essas tentativas de sua propriedade por meio das respectivas revisões no journal. O candidato ainda valida o checkpoint congelado antes da desativação; a revisão não publica um certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição. Uma atualização independente obtém uma nova admissão naquele comando; um `--check` separado é apenas uma inspeção, não uma aprovação persistente. Planos de frota e de local-sync preservam sua autoridade revisada entre chamadas.

Para serviços independentes com suporte, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra um plano privado de transição. `omnitron backend guardian apply <plan> [--check]` valida ou aplica/retoma esse plano enquanto mantém o proprietário de execução e os processos das aplicações. A release atual do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre suas duas releases seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições locais de esquema de nó são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. Ele verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações mestre e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperação após falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento irregular do proprietário pode deixar processos de aplicação ativos. Um novo proprietário não consegue adotar seus handles nativos de processo, e a inicialização comum recusa um recibo irregular da mesma inicialização. Preserve as evidências da falha e prepare uma drenagem e uma reversão específicas do nó antes de parar as aplicações sobreviventes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de recuperação. Forneça todos os PIDs registrados pré-falha de aplicações, workers e descendentes em uma lista separada por vírgulas, incluindo processos que não são Node. O plano vincula os tempos de vida dos processos, a inicialização do host, os serviços configurados, o journal do controlador e o recibo irregular do proprietário. O Linux também registra os cgroups configurados; o macOS registra o domínio do launchd, a sessão nativa de inicialização, os descendentes observados e seus grupos de processos retidos. O comando grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem envia sinais para aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que as identidades antigas do proprietário estejam encerradas, ambos os serviços configurados estejam parados, os grupos de propriedade observados estejam vazios, todos os tempos de vida registrados tenham terminado e os sockets de execução estejam ausentes no kernel. Observações desconhecidas ou incompletas, bem como configuração, journal, sessão de inicialização ou plano alterados, recusam a recuperação. Apenas um socket antigo do proprietário comprovadamente obsoleto pode ser removido. O recibo irregular original é arquivado; ele nunca é alterado para alegar um encerramento limpo.

No macOS, essa comprovação abrange as identidades fornecidas, os descendentes observados e os grupos de processos retidos. Usuários comuns do launchd não têm uma contenção equivalente a cgroups: um processo já desanexado e reassociado a outro processo pai que nunca tenha sido registrado nesse grupo não pode ser descoberto de forma confiável. Inclua os descendentes registrados de forma independente e audite a drenagem; não trate uma busca vazia por nome de processo como evidência. Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ser bem-sucedidas.

A barreira de inicialização do macOS usa `kern.bootsessionuuid`, compartilhada com a inspeção do tempo de vida de processos. O texto histórico de `kern.boottime` pode sofrer desvios enquanto o mesmo kernel continua em execução; uma marca de data e hora alterada nunca comprova uma reinicialização. Um recibo legado irregular precisa de reconciliação explícita mesmo quando seu texto for diferente. Um novo plano vincula o UUID atual enquanto preserva o recibo original completo e seu hash. Planos antigos baseados no texto de horário de inicialização devem ser preparados novamente. Recibos legados genuinamente limpos continuam elegíveis para a inicialização normal. Identidades legadas ou malformadas do gravador de logs permanecem não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e a recuperação só prossegue após a comprovação do encerramento nativo.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio de kernel antes de iniciar aplicações. O Linux usa `flock`; o macOS usa o `lockf` nativo. O Node mantém o descritor de arquivo bloqueado após o encerramento do auxiliar; o término do processo libera esse bloqueio sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável de consumo também impede a repetição quando a publicação final da confirmação falha. Esses registros privados protegem contra condições de corrida acidentais e recuperações interrompidas; eles não são atestados contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um runtime mais antigo sem esse contrato de recuperação só pode ser restaurado depois que um substituto concluir um encerramento genuinamente limpo. Não prometa uma reversão incondicional para o binário antigo após outra falha do proprietário. A adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais de runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos.
`omnitron runtime update` conduz uma transição revisada da supervisão local, do
Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, seleções de stack, infraestrutura e plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverifica e aplica exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em operação totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualiza previamente ou retoma aplicações adiadas após uma atualização de runtime em relação ao digest do plano registrado |
| `omnitron runtime update reserve` | Pré-aloca o contêiner do Console candidato sem parar os serviços em execução |
| `omnitron runtime update discard` | Libera uma reserva não utilizada de contêiner do Console registrada por esta instância |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados
por nova linha em stderr durante `omnitron --json runtime update`. Para um
escopo de desenvolvimento inalterado em um checkout limpo do Omnitron,
`pnpm exec xec update local-auto --status` inspeciona o recibo atual e
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` pré-visualiza ou
aplica o próximo commit qualificado por meio de `local-sync` (reutilizando o
runtime instalado e verificado e o plano preparado correspondente de um
`--dry-run` anterior quando nada mudou). Defina `OMNITRON_DEV_BUILD_ENV` para
permitir variáveis de ambiente adicionais do compilador em builds locais
reutilizáveis.

Para acompanhar o progresso durante uma atualização local, execute
`omnitron runtime update status`. Agentes podem usar
`omnitron --json runtime update status --journal` para ler o recibo mesmo
enquanto o daemon estiver parado ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em
cada fase. Para um caminho de executável verificado, solicite
`omnitron --json runtime update status <digest>`.

Execute Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de
recuperação antes de aplicá-la. `pnpm exec xec update local-sync --review <digest>`
executa a transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver servindo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`. A
restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`. O
diretório de cache deve ser privado ao usuário atual. O Xec reutiliza um
runtime verificado para o mesmo commit e produtor nativo do Node; um checkout
modificado exige uma nova preparação. No checkout de desenvolvimento, ele também
descobre o build local de release concluído para exatamente esse commit,
plataforma, arquitetura e versão do Node. Os bytes são verificados localmente
antes do uso, sem outro build, cópia de arquivo compactado ou requisição de CI.
Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova local ao
processo do sistema de arquivos referente ao alvo verificado. A reutilização
confere a identidade, as permissões, a propriedade e o horário de alteração de
cada entrada sem reler o mesmo conteúdo. Um arquivo, link ou manifesto alterado
invalida essa prova; restaurar os bytes antigos não a reativa. Um novo processo
ou uma cópia distinta faz a verificação de forma independente. Um caminho
serializado e um SHA-256 nunca autorizam pular a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação
descarrega em disco (flush) até 16 arquivos regulares juntos e, em seguida, os
diretórios após seus descendentes. Cada fase aguarda sua E/S admitida antes de
retornar uma falha, e a instalação publica somente depois que a verificação e a
durabilidade são concluídas com sucesso. Esses limites reduzem o trabalho serial
sem alterar a admissão de backup, estado ativo ou rollback.

Em builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage`
retorna o recibo de instalação assim que o runtime selado é instalado.
`local-sync` retorna o plano preparado para revisão. Um processo separado
recupera o espaço do diretório temporário de build. Mantenha o mesmo
`OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e eventuais erros, ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspecionar e desativar runtimes instalados não referenciados em
`$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes,
árvores modificadas recentemente e referências ativas/de rollback/Docker). Após
uma interrupção, execute `pnpm exec xec update local-cleanup` para retomar.
Commits locais limpos reutilizam uma árvore `node_modules` congelada e
verificada sob `.runtime-build.lock`, e as verificações de espaço de build
detectam automaticamente volumes de suporte de imagem de disco do macOS (eleve o
piso de capacidade de 1/64, limitado a 1–8 GiB, com
`OMNITRON_DEV_CACHE_RESERVE_MIB`). Os subcomandos auxiliares de atualização do
Xec também incluem `xec update revalidate`, `xec update reattest`,
`xec update deploy` (com suporte tanto a políticas Linux systemd quanto de
gerenciador de usuário `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(desativa uma entrada obsoleta `pending: 'prepare'` do journal após uma
instalação direta aceita; nunca uma aplicação incerta),
`xec update fetch <commit> ... --baseline-catalog <file>` (separa downloads de
arquivos compactados dos bloqueios de leitor) e
`xec host-operator <commit> ... --user-pair` (registra um arquivo compactado de
gerenciador de usuário verificado em
`$OMNITRON_HOME/user-pair-operators/<review>`). O worker verifica a identidade do
diretório e o bloqueio de build antes da remoção. O runtime instalado e o recibo
de atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano
nomeia exatamente as tentativas de backup de propriedade local que a aplicação
da atualização pode cancelar. Restaurações, resultados desconhecidos e operações
sem propriedade local confirmada continuam bloqueando a admissão; eles nunca são
tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o piso de aceitação até a
verificação final. Em `apply`, uma saúde pior é recusada antes da admissão ou de
alterações de processo; o plano revisado não é substituído por uma linha de base
mais fraca. Apenas melhorias preservam o digest. Outras alterações, incluindo
geração da aplicação, configuração, papéis e infraestrutura, continuam exigindo
as verificações existentes. As pré-visualizações de infraestrutura de partida a
frio validam as gerações retidas do gateway do checkout do projeto e rotulam as
recusas com códigos `issue` tipados (`inspection-unavailable`,
`ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`), para
que um serviço par não saudável ou não verificado seja reportado separadamente
do próprio gateway. Isso não torna uma rotação de workers compatível com um plano
anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest completo de integridade.
A comparação da intenção de reinicialização exclui apenas os carimbos de data e
hora `loadedAt` do projeto, de modo que recarregar definições idênticas não
invalida um plano. Configuração, ordem de inicialização, ambiente, seleções de
release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de
código-fonte, definições de inicialização retidas, Console e contêineres nativos
sob um único prazo de 15 minutos. Uma observação explicitamente pendente de
inicialização ou prontidão pode se estabilizar dentro desse limite. Alteração de
intenção ou propriedade externa provoca recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente
um candidato possivelmente saudável. Inspecione o recibo e reconcilie o estado
completo em operação ou solicite a recuperação; nenhuma das operações repete uma
inicialização incerta.

Uma CLI compilada com `af43c7e3` reporta o tempo limite expirado em
`details.timeoutMs`. Quando um subsistema fornece uma observação pendente,
`details.lastObservation` identifica sua etapa, motivo e eventual PID reportado.
O mesmo motivo aparece em `receipt.error` quando você inspeciona a atualização
offline. Uma observação `console` pode identificar uma publicação pendente do
Console. Uma observação `applications` pode nomear a aplicação que aguarda uma
nova geração de processo.

A aplicação do digest revisado registra primeiro `draining`. Em builds que
contêm `d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão servindo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra
quando a alocação começou e terminou em `consoleAllocation.target`. Assim que o
Console antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada em
relação ao ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada
do serviço enquanto seu contêiner nginx original ainda detém o nome e a porta do
Console. Nesse caso, a atualização reporta
`The canonical Console belongs to another allocation` e retém a inicialização
das aplicações. O mesmo erro pode bloquear a recuperação neste build. Inspecione
o ID original em `plan.consolePublication.containerId`, o recibo de alocação e o
build servido via HTTP antes de agendar uma recuperação assistida por operador.
Preserve o contêiner existente e sua configuração até que a identidade em
operação seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o encerramento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente com o nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o instante em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
não concluídas listadas no plano. Uma tentativa já finalizada é observada sem
reexecutá-la. O controlador
exige então um certificado de recuperação recente e uma intenção de reinício inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou uma revisão ativa alterada
exige uma nova revisão. O controlador em execução anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa é mantida após a substituição do backend: o novo controlador lê o mesmo recibo nativo
de atualização antes de restaurar os agendamentos e admitir efeitos de backup. Os agendamentos
salvos são retomados depois que `accepted`, `rolled-back` ou `aborted` é persistido, mesmo
que a resposta da CLI tenha sido perdida. Enquanto estiver retida, um único observador
de escopo restrito verifica novamente o recibo após um segundo. Ele nunca limpa reivindicações
de backup desconhecidas nem reescreve os agendamentos do operador. `omnitron backup schedules`
informa a pausa; seu campo JSON `admission` inclui o digest/fase da atualização ou um motivo
`unconfirmed` se as evidências estiverem ausentes ou inválidas.

Se a admissão falhar antes do encerramento, a atualização libera a própria pausa e registra
`aborted`; as aplicações continuam sem um reinício de rollback. Uma confirmação de liberação
perdida deixa `draining` no recibo. A recuperação dessa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua informando todos os bloqueios de atividade e de recuperação.

O backend de rollback também precisa oferecer suporte à inicialização revisada de stacks, a menos que cada stack
já tenha a revisão exata salva de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação
mais antiga, verifique primeiro uma transição apenas de backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Depois que essa transição for revisada e ativada, prepare `local-sync` novamente.
A etapa exclusiva do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre o reinício deles e mantém o backend atualizado para rollback do proprietário.
Consulte [transferência do backend](./backend-handoff.md) para conhecer o escopo e o contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
verificado do sistema de arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a
prova; ele não constitui uma autorização durável para execução ou ativação.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Compilar | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvá-lo. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit de sonda e ao nó de QA. A etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita essa release. Revise os bloqueios antes de parar qualquer componente. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. A ausência de resposta, por si só, não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe o `--release`, o digest `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local que sofreu interrupção, `omnitron runtime update resume-apps <digest> <project> <stack>` apresenta uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecionar uma instalação que sofreu interrupção {#inspect-an-interrupted-installation}

Para um estágio passivo que sofreu interrupção, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente de administrador Linux é `omnitron service inspect-stage-fence`. Preserve a observação e verifique o host e as evidências de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador morto e sua concessão (lease). Desative apenas a concessão revisada na instância registrada. A etapa interna `omnitron fleet retain-bundles` faz parte do fluxo de trabalho gerenciado. Guarde o recibo junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente o
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                                  |
| ---------------------------- | ----------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                             |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD)   |
| `-f, --foreground`           | Executa o daemon vinculado ao terminal ou supervisor                    |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                       |
| `--no-watch`                 | Desativa a observação de arquivos em todo o daemon                      |
| `--master`                   | Primeira execução: configura como master em um cluster                  |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço opcional do master    |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do console              |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao manipulador de saída da CLI. O processo continua servindo RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outro `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra de forma graciosa cada projeto, stack e
contêiner de infraestrutura gerenciados pertencentes a esta instalação autônoma. Oferece suporte à opção global
`--json` e sai com código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada do builder, os jobs ativos e na fila,
e o suporte à publicação em armazenamento compartilhado. Oferece suporte a `--json` para CI ou
gates de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Oferece suporte a `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build por ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para observar as transições de fase até que o job seja finalizado; oferece suporte a
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução por ID sem afetar os slots ocupados por
outros projetos. Oferece suporte a `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura que a caixa de diálogo de implantação do Console. Oferece suporte a `--json` e
sai com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa a reinicialização de uma aplicação no mesmo proprietário e nos contêineres mantidos |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de uma aplicação independente (sem dependências de inicialização ou migrações) em um destinatário com suporte a `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve`, revisa o retorno de uma expansão de aplicação única (passe a revisão resultante para `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Verifica novamente uma fonte de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para escritas no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona aplicações supervisionadas e admissão de primeira escrita para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção de primeira escrita |

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon responde em seu socket. O código de saída `0` indica que está acessível;
um código diferente de zero indica que o daemon está parado ou inacessível. Oferece suporte a `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não
executa a drenagem graciosa das aplicações; inspecione os processos em execução e os recibos do proprietário
em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o proprietário mantém as aplicações em execução enquanto o guardião independente supervisiona
o backend. No modo acoplado, o daemon também é responsável pelos processos das aplicações, portanto sua
falha pode interrompê-los. A supervisão do SO e a supervisão de aplicações têm
responsabilidades separadas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do SO; o modo residente requer que o backend e o proprietário estejam parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço do proprietário e do backend sem parar processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do proprietário separadamente do guardião/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e mantém o predecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as pré-visualizações de runtime mantidas sob a identidade de serviço Linux dedicada. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada do par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` também aceita o SHA-256 de um `prepared.json` anterior ao substituir um operador direto recusado por incompatibilidade. |
| `omnitron service user-operator <operation> --review <digest>` | Recebe ou inspeciona um operador qualificado e inativo do gerenciador de usuário do Linux (`inbox`, `place`, `inspect`) sob a concessão ativa do Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara uma proposta do gerenciador de usuário do Linux sob a concessão ativa do Fleet sem emitir nenhuma mutação. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula um operador verificado e um plano de usuário do Fleet no host registrado (ou inspeciona a aprovação mantida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário sob a concessão ativa do Fleet (o worker oculto `omnitron service user-pair-maintenance --selector <hex>` lida com retenções de gateway revisadas). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspeciona ou recupera uma cerca de staging passiva legada durante uma transição de entrega do sistema Linux |
| `omnitron service recover-installation` | Inspeciona ou recupera uma instalação de serviço do SO interrompida |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Mostra se o SO está supervisionando e o que ele informa |

A preparação define ambos os papéis por padrão para o runtime selado selecionado. `--owner-runtime`
seleciona outro proprietário já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash do proprietário, o mesmo hash do backend selecionado e o mesmo escopo de serviço após o
encerramento revisado. Repita `service install --prepare` enquanto estiver parado para revisar diferentes
papéis instalados. O plano salvo ainda deve pertencer à mesma instância, ao mesmo diretório de
execução, ao mesmo escopo e aos mesmos serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes do shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de papéis sob o bloqueio de
operação de runtime e exige processos parados e serviços nativos inativos; apenas a
ausência de um PID é insuficiente. Ela não para serviços, não escolhe uma alternativa nem
atualiza automaticamente as capacidades de um proprietário antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o proprietário atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| ---------- | ------------------------------- | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` continuam com o mesmo
significado. Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha ou um `SIGKILL` sai de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o comando `down` de
você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam
se vincular ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos existentes do esbuild antes da inicialização. Uma instalação de pacotes reparada é
resolvida novamente mesmo quando os arquivos-fonte da aplicação não foram alterados. A CLI e a RPC
relatam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização
malsucedida ou em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` habilita a atualização das aplicações locais monitoradas; `--reuse-only <digest>` reutiliza um build verificado sem recompilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada em infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica as importações e exibe a fonte ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do responsável com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados locais do registry, revisão/árvore do checkout, lockfile/entradas, versões resolvidas do SDK e `previous.identity` (`device-changed-without-uuid`; novos recibos no macOS vinculam UUID do volume APFS + inode) sem contatar o responsável (`admission: "not-checked"`). Suporta a opção global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma uma nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registry aceito e inalterado, sem afetar outras stacks. Aceita IDs completos de commit do consumidor em letras minúsculas nos formatos SHA-1 (40 hex) ou SHA-256 (64 hex), correspondentes ao formato de objetos do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem servindo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização de SDK registrada em relação ao responsável. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada de SDK de registry congelado com artefatos explícitos de rollback (verificando IDs completos de objetos do consumidor em SHA-1/SHA-256; em uma primeira transição sem recibo anterior de SDK, pode reter um patch exato registrado em commit de `@omnitron-dev/prism` para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` como o caminho absoluto de um binário do pnpm ao inspecionar um projeto local irmão que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaura os pacotes arquivados do SDK registrados em commit e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção de desenvolvimento é local à máquina.
O observador é executado em primeiro plano no `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após encerrá-lo.

`recover` exige uma transição retida com titularidade verificada dos arquivos e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local informada. O comando
se recusa a sobrescrever edições não relacionadas ou saídas cuja titularidade não foi registrada
antes de uma compilação ou instalação interrompida. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele reporta um build atualizado apenas
quando eles correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` faça a recompilação; a inspeção
nunca instala, compila nem reinicia aplicações.

Para uma stack executando uma instalação confirmada de SDK de registry, `sdk status --stack`
também verifica novas gerações de aplicação produzidas por uma cadeia de atualizações de runtime
`local-sync` aceitas (usando a linha de base somente leitura `registrySdk`
anexada por `runtime update prepare` quando um `registeredPath` vinculado resolve para
seu `root` físico e as gerações em serviço, o ID do responsável, o ID de parada retido e o
inventário coincidem entre prepare, admit, restore e accept). `registrySdk` é
apenas evidência de linha de base para `sdk status --stack` — nunca altera recibos de
instalação nem autoriza seleção, recuperação, reconciliação ou migração de SDK, e
não pode ser emitido por um plano abortado, rollback, parada/inicialização simples,
`preservationRenewal` ou checkout alterado. Durante a retenção do SDK, as linhas de progresso
relatam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`).

O monitoramento do SDK usa o Xec Loader para observar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento não suportadas ou ilimitadas produzem um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas em seguida. Saídas geradas e dependências instaladas não disparam um ciclo de recompilação. O cancelamento fecha os observadores e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um único repositório com várias stacks nomeadas. Registre o repositório
uma vez; configurações em subdiretórios contribuem com stacks para esse responsável. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração gerenciadas pelo projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; a opção `--registration` preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta a opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e relata seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores típicos:
`dev`, `staging`, `prod`). As stacks delimitam o escopo das implantações e da
infraestrutura para um subconjunto das aplicações do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks de todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por aplicação dentro da stack (e espera opcional pela confirmação de implantação remota) |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e aplicação, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Prévia ou confirmação por administrador de [observações de contêineres preservados](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior à recuperação de reinicialização do gateway de checkout). Deixa as aplicações paradas ou em execução conforme encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Prévia ou confirmação por administrador de um [recarregamento Lua do gateway local](#reload-local-gateway) em uma stack local de árvore de trabalho em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisa uma alteração no gateway local após uma inicialização a frio sem iniciar aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtém uma release ausente do armazenamento configurado, verifica a admissão de destino e prepara os arquivos compactados em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem a expansão de uma única aplicação. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir do código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados saem com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeciona cada destino com `--dry-run`. O padrão encerra aplicações e contêineres, mantendo os volumes. Adicione `--keep-infrastructure` para encerrar aplicações preservando contêineres e propriedade. Use o mesmo modo e digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes do runtime (contêineres, portas) |

Uma parada de manutenção somente de aplicações também desativa a retomada
automática de aplicações e preserva a release selecionada. Reiniciar o backend
ou o proprietário não a inicia novamente; use um `stack start` explícito. Ambos
os modos de parada compartilham as mesmas permissões, revisão, barreira de
execução e recibos por nó. Um nó remoto legado que não consegue confirmar a
retenção bloqueia a preparação em vez de receber uma alternativa destrutiva.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização do Docker local {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em
execução. Isso exige uma stack local registrada que seja dona da própria
infraestrutura, uma alocação retida e uma aprovação existente de inicialização
com preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na prévia.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração no proprietário,
na configuração ou na vinculação de ingress bloqueia a confirmação. Nenhuma das
etapas inicia aplicações, provisiona contêineres, seleciona uma release ou
executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de árvore de trabalho em execução, com propriedade
independente e um contêiner de gateway preservado, um administrador pode revisar
e recarregar um único arquivo `lua/*.lua` existente (permissão `0644`) alterado
entre dois commits Git distintos de 40 caracteres sem parar as aplicações nem
substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits dos objetos Git locais, verifica se HEAD, o índice
do Git e os arquivos montados em execução correspondem a `--to`, valida as
quatro montagens somente leitura do gateway (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) e retorna
`operation: "reload"` (ou `"adopt"` quando um recarregamento confirmado
anteriormente apenas espera pela reconciliação do monitor) junto com um `digest`
SHA-256 de 64 caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

O recarregamento testa a configuração do OpenResty, grava um recibo privado de
intenção em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um
único sinal `HUP`, espera que processos worker substitutos sejam iniciados no
mesmo processo master e renova a aprovação de inicialização salva somente
quando `launch` for `renew`. Se a confirmação de RPC for perdida durante a
confirmação da operação, a CLI encerra com código diferente de zero e
`outcome: "unknown"` e não tenta novamente de forma automática; inspecione a
stack e gere uma nova prévia antes de tomar outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada
`--keep-infrastructure` atual concluída (uma parada a frio do gateway sem
nenhum monitor ativo de infraestrutura em execução define `coldGateway: true` em
`stack stop --keep-infrastructure --dry-run` e exige confirmação independente do
inventário além de um `--review <digest>` explícito, registrando
`retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente
exclusivos, e `--retained-stop` precisa ser um UUID v4 em letras minúsculas.
Verifique cada ID de contêiner retido, horário de início e hash Lua. Mantenha os
mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A
prévia e a confirmação reportam `savedStart: null` e
`launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo
do gateway não autoriza um SDK, backup nem migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização com preservação antes da
execução:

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
evidências nativas da infraestrutura. Ela pula provisionamento, configuração
inicial, migrações, uploads estáticos e provisionamento de ambiente; uma
incompatibilidade recusa a inicialização. Uma alteração de runtime ou de caminho
instalado pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização simples ou autostart não pode substituí-la
silenciosamente por reconciliação. O uso explícito de
`--infrastructure reconcile` é uma operação de provisionamento, configuração e
migração revisada separadamente. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver os limites de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturado e cobertura `deferred`
explícita. O código de saída `0` significa que as verificações de pré-requisitos
passaram, possivelmente com criações/downloads planejados; `1` significa que
bloqueios foram encontrados; `2` significa que as evidências estão incompletas
ou a solicitação falhou. Uma verificação bem-sucedida de pré-requisitos não
certifica migrações de banco de dados nem inicialização de aplicações. Nenhum
provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade dos contêineres declarados,
alterações de especificação, saúde (health), disponibilidade de imagem e de
volumes nomeados, montagens bind e conflitos de porta no host. As verificações
do host de destino remoto permanecem explicitamente incompletas; `infra inspect`
e `node check` fornecem evidências complementares. A configuração do projeto é
a configuração carregada pelo daemon; recarregue-a após editar os arquivos de
configuração do projeto.

### Transferir stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáveis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações revisadas do host usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos da mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do
runtime e os dados das aplicações após a inicialização.
[Ciclo de vida de releases](./releases.md)

## Ciclo de vida da aplicação {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte para uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro dela (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para pausá-lo enquanto o processo está em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem uma aplicação informada, eles
atuam em **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json`
para uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega sequencialmente os processos filhos supervisionados de uma aplicação bootstrap nomeada, parando na primeira falha de um filho, mudança de identidade ou tempo limite de saúde de 30 segundos. Aplicações clássicas são reiniciadas. O comando atual em lote invoca uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após uma recarga de projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração de seu projeto e stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela encerra com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou uma queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para encerrar o daemon explicitamente.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão da aplicação em uma stack habilitada. Uma inicialização posterior da stack ou uma recuperação na inicialização do sistema
pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedida como
garantia de que uma porta ou identidade de carga de trabalho permanecerá disponível para uma substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não substitui
a exclusão de uma aplicação enquanto suas irmãs permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível mais baixo, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação, seguida de uma por processo da topologia |
| `omnitron status` | Visão geral do daemon (aplicações, uptime, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Visualiza previamente as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de substituição com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [modelo inicial de projeto](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da aplicação, e duas de suas colunas dizem
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe um de seus PIDs, portanto também mostra
a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
se desvia do que a topologia declara, ela é exibida como `×1/2` em
amarelo; `doctor` reporta o mesmo desvio como um achado.

`RST` mostra `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que ela não é
monitorada. `0` faria "nunca reiniciado" e "não contabilizado"
parecerem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
e não o da aplicação. Um processo filho que reiniciou há uma hora em uma aplicação que
está no ar há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores delimitados que **System** no Console. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio do host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado não confirmado. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e de guardian de backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo do sistema e limites de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Exibe as últimas entradas de log. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ----- | ------ |
| `-f, --follow` | Transmite novas entradas |
| `-n, --lines <N>` | Mostra as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Uma severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--status` | Mostra o status da captura local, da fila durável e da confirmação no banco de dados |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o identificador completo da aplicação para diagnósticos de produção:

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

Painel interativo de terminal que exibe em tempo real o status por processo, CPU, memória RSS
e contagem de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e das aplicações a partir dos indicadores do `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral está degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação de armazenamento de métricas
(`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabela, `databaseBytes` do banco inteiro, tamanhos de relações (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras de índices de `metrics_samples` usando o perfil PostgreSQL local do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem visualizar previamente o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags duplicadas de `--scope`, `--review` ou `--receipt` e argumentos posicionais excedentes são rejeitados. A redefinição exclui permanentemente esse histórico para todas as aplicações no banco PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas enfileiradas ou novas podem aparecer após a redefinição.

Confirme uma vez com `--review <uuid>` na mesma sessão e no mesmo escopo em até dois minutos. Falhas de validação antes do início relatam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade relatada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode sobrepor uma verificação de aplicação com falha. Sem um nome de app, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Ambos os modos (humano e JSON) encerram com status 1 quando qualquer verificação está degradada ou não íntegra; a saída JSON preserva as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Varre contêineres Docker locais e hosts SSH registrados via `OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron que ainda não estejam rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados. A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita de 1 até seu `maxInstances` configurado (o tamanho declarado quando nenhum máximo é configurado). Um pool automático mantém seu tamanho inicial declarado como mínimo e usa o máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Essa ação altera a composição em tempo de execução até a reinicialização. Ela não reescreve a configuração da aplicação; a reinicialização restaura o tamanho declarado e o escalonamento automático permanece ativo. O resultado relata a contagem observada do pool selecionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a observação e `lifetime: "until-restart"`. Se uma solicitação despachada atingir o tempo limite ou tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação sem alterar a aplicação. Atualizar apenas o backend não adiciona essa capacidade a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única varredura em toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

O comando lê o banco de dados diretamente, em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de origem,
portanto esta tabela corresponde à mesma lista usada na saída:

| Área | O que verifica |
| ---- | ---------------- |
| `daemon` | Se ele responde, com que rapidez, se foi reiniciado recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que declaram em comparação com as portas nas quais realmente respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, atualidade de suas sondas nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), portas publicadas e contêineres desvinculados da stack |
| `db` | Conectividade, tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço de tabela em `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para pré-visualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Códigos-fonte mais recentes que sua saída de build, códigos-fonte nunca compilados e daemon mais antigo que o build que está executando |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma única mensagem dominando os erros do dia; repetição predominando sem que uma única mensagem domine; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo em vez do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que nenhuma lacuna fique silenciosa |

| Opção | Efeito |
| ------ | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspeciona volumes montados sob demanda (agrupados por fingerprint do socket, dispositivo e ID de sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara as observações atuais de volumes montados com um snapshot JSON salvo por `--volumes-only` |

O código de saída é `1` quando qualquer achado tem severidade `error`, portanto
funciona como um gate de CI.

**O que "nenhum problema encontrado" significa.** Uma verificação que não pode
ser executada é relatada separadamente de uma que foi executada e não encontrou
nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível inviabiliza cinco verificações, e um daemon que
não está respondendo inviabiliza sete. Sem essa seção, uma lacuna silenciosa e
um resultado limpo são impressos de forma idêntica, apontando o operador em
direções opostas.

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
examinado". Um gate que lê apenas `ok` não consegue distinguir uma instalação
íntegra de uma instalação não verificada.

Esses achados carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual sua verificação teria relatado, ou `prefix.*` quando uma
verificação relata vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar dele: o
daemon se recusa a iniciar com uma configuração que não consegue carregar, em
vez de iniciar sem aplicações, portanto esse achado é o que uma falha de
`omnitron up` no diretório desse projeto teria informado a você. A verificação
lê os arquivos em vez de consultar o daemon, porque um daemon mantendo uma
configuração carregada horas atrás não consegue informar se o arquivo foi
editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Pré-visualize ou salve identidades de sistema de arquivos locais à instância (`device` + `inode`) para
reservas em lote opcionais de armazenamento do controlador (que podem ser inicializadas via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para direcionar a operação diretamente ao host local nativo. Em um daemon
master gerenciado com raízes virtuais configuradas, essas raízes também ativam a
[proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos detalhados para uma aplicação — serviços expostos, detalhamento de
memória e requisições pendentes.

| Opção | Efeito |
| ------ | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token + seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoque um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são interpretados como JSON quando têm formato de JSON; caso
contrário, como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas de uma aplicação (após mesclar as
substituições de projeto, stack e por aplicação) com os valores secretos
ocultados por padrão. Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (apenas `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspeciona papéis em execução, observações do proprietário e processos de aplicação por alias ou UUID exato do nó registrado (passe `--health` para incluir a integridade atual do daemon/aplicação com códigos de falha limitados) |

## Operações de frota {#fleet-operations}

Agregue dados de todos os nós remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Integridade em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |
| `omnitron fleet list` | Lista os membros da frota com a atualidade do heartbeat e as revisões ativas de retenção de posicionamento |
| `omnitron fleet drain <member-id> [--apply]` | Pré-visualiza (padrão) ou aplica uma retenção de posicionamento de endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove uma retenção de posicionamento caso o integrante registre heartbeat atualizado (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove uma retenção de posicionamento em um membro offline e o marca como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica um pool local de ativos estáticos publicado anteriormente em relação aos bytes fixados de requisição e recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa uma transição direta de sistema Linux sem parar cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduz ou inspeciona uma transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` exige `--review <sha256>` do digest do recibo aceito de `runtime update status --journal` do host para reconciliar uma instalação direta concluída de forma independente em um plano schema-5 não tentado |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiciona ou inspeciona um arquivo compactado de operador revisado do gerenciador de usuário Linux sem ativação |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observa um gerenciador de usuário Linux registrado e retorna um plano para aprovação em separado |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entrega um plano revisado de gerenciador de usuário ao seu destinatário registrado sem aplicá-lo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação de gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade da concessão (lease), época e operações isoladas por destinatário. Aceita `--json` |
| `omnitron cluster step-down` | Libera a concessão (lease) atual como administrador |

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
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa ou rotaciona de forma atômica `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um único segredo JSON do cofre `{ "user", "password" }` para [verificações de integridade JSON-RPC limitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` conecta-se ao controlador local ativo selecionado,
executa uma única leitura no cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
tokens de credencial ASCII imprimíveis (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de preparação `.{name}.pending` com modo `0700`,
executa `fsync` no arquivo e no diretório pai e renomeia `health.netrc`
atomicamente para o destino. Ele recusa links simbólicos, hardlinks, arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando novas
sincronizações até que o operador confirme o encerramento e limpe o diretório de preparação. Monte o diretório
pai como somente leitura no contêiner em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu armazenamento de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte legada de migração. Um daemon em execução detém a exclusividade das
gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração direta de seus arquivos.

Omita o valor para digitá-lo sem eco no terminal ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF final é removido.
Entradas vazias e fontes conflitantes (posicional/`--stdin`) são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos do processo podem expô-los. `secret get` imprime o valor deliberadamente; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos de código-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de incorporar credenciais nos argumentos do comando.
A concessão (lease) de implantação existente continua isolando essas operações. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar independentemente
do controlador; um administrador desse host pode lê-la. A saída da migração
usa o ocultador comum de diagnósticos, mas as aplicações ainda devem evitar imprimir
valores secretos por conta própria. Migrações que falharam ou foram interrompidas não são
repetidas automaticamente: inspecione seu registro (ledger) antes de decidir se deve executá-las novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação de etapa única
registrado (verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar um recibo de implantação](./releases.md#deployment-target)) ou uma
substituição nativa revisada de release imutável:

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
`omnitron stack start <project> <stack> --release <id>`. Voltar para uma release
anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para uma stack
local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles encerram
com código diferente de zero sem alterar aplicações porque seu antigo caminho por
aplicação não conseguia instalar uma versão solicitada nem restaurar um artefato
anterior. As mutações RPC correspondentes também recusam antes de alterações no
banco de dados ou nos processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma
release com commits de origem, manifestos e verificações de aprovação, use
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra os endereços onion de serviços ocultos do Tor para cada contêiner Tor
nesta máquina ou restringe a saída a um único `[project]` e `[stack]`. Oferece
suporte à opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizado) provisionados conforme o `omnitronConfig.infrastructure` de cada
aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração autônoma atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e mostra seus contêineres locais ou observações remotas por nó. [Como ler o inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell do PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell do Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do responsável registrado pela stack (`OmnitronProject`); adicione `--release <id> --ledger <file>` para migrações locais preparadas de release com ledgers por programa. Sem `--stack` em um ecossistema autônomo, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres pertencentes à instalação usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação autônoma. Para projetos
que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para
provisionar ou remover contêineres. Um nó inscrito exige admissão por meio do
protocolo de ciclo de vida do cluster. Operações diretas em contêineres
verificam a titularidade e usam o ID observado do Docker antes da remoção.

## Pipelines (automação com Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida uma definição JSON e seu grafo de dependências offline |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou atualiza sua revisão verificada sem gravar por cima de edições simultâneas |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persiste uma solicitação revisada estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua a partir de um checkpoint revisado sem repetir o trabalho já concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remota sem despachar novo trabalho |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução vinculada |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não
substituições de código-fonte. Execuções com falha, canceladas ou que sofreram
interrupção produzem um código de saída diferente de zero no comando de status.
Consulte [Automação com Xec](./automation.md) para ver definições, limites e
comportamento de recuperação.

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
| `omnitron backup schedules` | Mostra os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo seu agendamento. `omnitron backup schedules` identifica os
bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` continua capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida ativa
enquanto os processos de escrita da aplicação estão parados continua acessível. O daemon verifica
a titularidade do contêiner e usa seu ID imutável. O índice de arquivos registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos de objetos legados referem-se ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem um administrador. Os clientes da CLI e do Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` reporta cada destino de forma independente, incluindo inventários de buckets
não declarados e falhas. Ela cobre os recursos provisionados no daemon receptor;
não contata automaticamente daemons remotos. O inventário de buckets MinIO vem
de `buckets` declarados na stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação mantém seu próprio diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comandos do host. Um snapshot só é publicado após a transferência e a validação do
arquivo. Alterações no inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de objetos preservam os bytes atuais, e não o histórico de versões S3, políticas,
metadados ou tags de objetos. Uma execução completa não é um snapshot atômico entre serviços.
Coloque os processos de escrita em repouso quando a consistência da aplicação for necessária. A restauração substitui as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os processos de escrita.

Os dumps de banco de dados usam um arquivo privado de preparação e um único prazo para o processo local,
a compactação, a escrita em arquivo e a publicação. O limite de tempo padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é substituído. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` só são removidos depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou
uma falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo consegue restaurar os dados de sua aplicação.

Requisições com falha, capturas parciais e uma execução de captura vazia retornam um código de saída
diferente de zero na CLI. As alterações de restauração e de agendamento exigem uma confirmação positiva.
Os comandos de leitura diferenciam dados de diagnóstico ausentes de um índice vazio e continuam
mostrando stacks não cobertas quando não existem backups nem agendamentos. Uma execução agendada
que falhou anteriormente permanece como aviso em uma consulta de status bem-sucedida.

`omnitron backup schedules` informa o limite de tempo efetivo de transferência de banco de dados e
`databaseFreshness` (`source: 'postgres-index'`, particionando os bancos de dados PostgreSQL locais
inventariados em `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded` e `unconfirmed`, além de `unreachableStacks` e `inventoryIncomplete`,
também incluídos em `omnitron backup list`) ao lado dos
agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um limite de tempo expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um timeout desfaz instruções já aplicadas ao
destino: a restauração não é uma única transação. Mantenha os processos de escrita parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar
de outra forma.

O encerramento de um cliente Docker local não comprova que seu comando dentro do contêiner foi
finalizado. O pipeline reporta uma limpeza não resolvida em vez de declarar que o processo terminou.
O limite de tempo do banco de dados aplica-se a cada dump ou restauração PostgreSQL neste daemon;
transferências S3 e arquivos Tor têm limites separados. Substituições por banco de dados e
encerramento verificado de execuções dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de operações
`OmnitronBackups` existente. Eles usam os mesmos recibos que o controlador;
não há um registro separado de jobs na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas não concluídas de backup e restauração. Com um UUID completo,
ele lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais nova e
repetir a ação.

`reconcile` observa a mesma execução; ele nunca repete um dump ou uma restauração.
`cancel` solicita ao responsável que interrompa essa tentativa e aguarda sua confirmação dentro de um prazo limitado.
Uma reconciliação bem-sucedida pode retornar um backup com **falha**: isso significa que a interrupção da
execução foi confirmada, e não que um arquivo foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo
completo no erro JSON. Uma tentativa não revisada mantém sua reivindicação sobre o recurso. Nenhum dos comandos promove
um arquivo incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo
`failed` confirma que a execução terminou. Um recibo `unknown` significa que o prazo
se esgotou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de bytes do
arquivo. Em builds anteriores, consulte a execução agendada ou o erro do daemon correspondente
quando um recibo informar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor não consegue estabelecer o
resultado de um backup de banco de dados, um administrador pode usar `omnitron backup acknowledge`
para permitir um novo backup sem afirmar que o anterior foi bem-sucedido, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o timestamp e a revisão
analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo certificado. Os arquivos existentes e os arquivos de preparação não resolvidos
permanecem intactos. O ID de operação antigo não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda for responsável pela tentativa ou estiver preparando uma
transferência de runtime. `backup operations` continua mostrando as tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a esse RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam parados por meio do ciclo de vida normal, o
encerramento limpo do responsável registrado com evidência nativa de processo e um runtime selecionado
que suporte revisão de backup. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que os releases da aplicação ou o
responsável pela execução retornem às suas versões anteriores. Trata-se de uma decisão de admissão,
não de um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
Capturas ativas, restaurações e retenções agendadas bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica fencing a operações explícitas `OmnitronBackups.deleteBackup`.
A remoção de arquivos é assíncrona, portanto a exclusão de arquivos grandes não interrompe
chamadas RPC nem heartbeats. A restauração e a exclusão de um mesmo arquivo são serializadas; arquivos
independentes permanecem independentes. Uma exclusão só é confirmada depois que seus arquivos e
sua entrada no índice são removidos. Em caso de falha, inspecione o ID reportado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva a limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferente de `remote daemons` — os nós são alvos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e a última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; apenas administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) de um worker inscrito. Requer administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não tem uma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nó podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Elas classificam
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Keep stored key** (manter chave armazenada) para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara amostras
retidas da origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas pela
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto `continuation`.
Retome seus valores de `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma confirmação com falha, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem precisa suportar o protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como uma operação nula (no-op). Para um nó mais antigo com lacunas, prepare uma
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
| `--ssh-secret-stdin` | — | Prompt oculto no terminal ou leitura por pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Com `--ssh-secret-stdin`, um terminal interativo exibe um prompt mascarado: **Enter**
envia a senha ou a frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até o EOF; uma quebra de linha final LF/CRLF é removida, enquanto os espaços são preservados.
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
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para CLI e daemon. A ação de início usa
o socket local de administrador do daemon em execução, além de suas portas configuradas e
política de publicação. As ações de status e parada inspecionam o Docker de forma independente, para que um backend
com falha não impeça a parada do seu Console. Uma atualização revisada de runtime ativa
reserva as alterações do Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos suportam a flag global `--json`. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. A inicialização informa os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; a parada informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia nenhuma configuração salva do daemon para
atualizar. A abertura aguarda o iniciador de navegador do sistema e informa `browserOpened`
e se iniciou o Console antes.

Erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação no contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado "applied"
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP stdio para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Saúde e estatísticas do índice da KB |
| `omnitron kb query <question>` | Testa uma consulta na KB |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (daemon inacessível, erro de autorização/RPC, erro de configuração, gate com falha ou bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, incompatibilidade de checksum em `migrate verify`, `OmnitronCluster` indisponível em `cluster status`, ou evidência incompleta em `stack diagnose` / `release status` |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione via pipe para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — restrinja o acompanhamento a um
  padrão frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está em
  execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca interprete a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` gera e verifica artefatos a partir de commits do projeto e do
runtime. Veja [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado de seus últimos deploys registrados.
`--json` traz a mesma evidência. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos de cada stack, do bootstrap e do build do framework
informado. Ela não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 do arquivo e a contagem de bytes identificam cada release correspondente no catálogo; modificações,
correspondências ambíguas e backends de nó indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos verificados de inicialização e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por restrições de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` exige o ID da conta. O projeto fornece seu modelo de funções e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com duração limitada; `off` o libera. Informe `--user-hold <hex>` com `--json` (proibindo `--minutes`) para as ações revisadas de manutenção de par de usuários `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação indicada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilações Linux seladas sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Oferece suporte a `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui as compilações correspondentes do catálogo. `--apply` envia o plano após a qualificação de todos os nós. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo (incluindo `Selection revision at preflight <N>` / `preflightSelectionRevision`) e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto comparando-o com as evidências atuais do nó (use `--superseded-by` ao reconciliar em relação a um commit selado mais recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega de sistema Linux cadastrada, admissão de receptor e recuperação de stage-fence passiva. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos de entrega de par do gerenciador de usuário do Linux, vinculação de plano e transferência residente de uso único. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre versões em um nó remoto ou localmente (`--local`). Consulte [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo de custódia local via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos legados de infraestrutura. Consulte [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um espaço de trabalho de projeto ou sala de planejamento. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não confirmadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita de 16 a 1024, com padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, da mais recente para a mais antiga. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita de 1 a 500, com padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` pré-visualiza a remoção em transações revertidas
e `--leftovers apply` solicita a remoção confirmada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos do plano de frota expõem o campo `backupOperations` de cada destino. A CLI e o Console
mostram seus IDs, revisões e recursos antes da aplicação do plano. Os arquivos
de backup concluídos permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas
ativas alteradas ou novas exigem uma nova revisão. A reversão automática não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação de frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere a
ativação de um pacote a partir de seu recibo. Use o recibo gerado pela operação
correspondente; a recuperação não é uma nova versão nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress de propriedade do host independentemente das stacks de
aplicação. As operações orientadas por manifesto usam `expectedGeneration` em verificações
compare-and-swap, impedindo que um plano desatualizado substitua o estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração imutável única do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configurada e observada, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de link simbólico + confirmação de loopback (oferece suporte a `preparedOwnerRevision` e ao `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant ingresse
- `omnitron --json infra ingress recover` — reconcilia um diário de publicação ou takeover interrompido

Consulte [Ingress público de propriedade do host](./infrastructure.md#host-owned-public-ingress) para ver os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as portas
reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` para as localizações de cada rota.
Valide e aplique antes de alterar os serviços ou montagens estáticas. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Retenha a geração anterior e a revisão de manutenção do proprietário para
`infra ingress restore`. Libere o tráfego somente depois que as verificações privadas de prontidão forem aprovadas.
A restauração do ingress altera apenas o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste entre reinicializações do daemon até uma publicação ou restauração explícita.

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

Consulte [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de função. Consulte [Espaço de trabalho SSH](./terminal.md) para pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o registro revisado no host de comissionamento offline. Informe `--key-file` e `--output` para gravar o registro público assinado. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de função via compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo por meio do Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal de sua propriedade |

## Espaço de trabalho de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos oferecem suporte a `--json`; mutações verificadas usam uma `--version` observada. Para um diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Espaço de trabalho de arquivos](./files.md) para sinalizadores, exemplos, propriedade, limites e recuperação.

O JSON de parada/status de stack inclui uma `stopOperation` durável com confirmação por nó.
Uma resposta perdida não é considerada confirmada, e a CLI encerra com falha até que todos os nós
obrigatórios confirmem a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC que cada
  comando da CLI aciona
- [Console](./console.md) — o equivalente em interface gráfica (GUI)
