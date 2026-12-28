---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e migração
são executados no processo da CLI; migrações de aplicação podem ser executadas sem um
daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página segue a [revisão de origem no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o incluído em um pacote publicado.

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
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transição de backend pode deixar os demais papéis em um build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Expanda o terminal e leia as linhas indentadas dos processos para ver nomes, estados e PIDs. Um traço indica que nenhum PID foi fornecido para aquela linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode ficar online entre uma observação e outra.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, junto
com as evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um tempo limite esgotado deixa a stack inalterada.

Se algum pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de deployment](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e formatação |
| `--version`                               | Exibe a versão da CLI                                  |
| `--help`                                  | Ajuda por comando                                      |

Comandos que suportam `--json` retornam um único resultado `{ "ok": true, "data": ... }`
em stdout; erros usam `{ "ok": false, "error": ... }` em stderr. A saída para máquina
é um contrato explícito da ação. Comandos sem suporte rejeitam a flag **antes
de carregar ou executar sua ação**, com código de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para só depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua saída
e drenam stdout e stderr antes de encerrar, para que exportações grandes de logs permaneçam completas
quando redirecionadas por pipe para outro processo. Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais do runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida e watch de apps** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [staging do gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segredos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Deployment** | `deploy [project]`, `deploy build` |
| **Infraestrutura e ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Backup** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nós** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acesso e arquivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH e Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conhecimento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Workspace de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações de
dependência de bootstrap em SQLite privado sem iniciar as aplicações. O comando exige perfil admin,
usa processos leitores separados e limitados e retorna falhas por aplicação, preservando
os últimos metadados bem-sucedidos. Leituras do grafo continuam disponíveis para visualizadores.
Atualize após recompilar aplicações ou dependências; inspecione os horários de origem/captura e
os avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade independente.
O administrador pode capturá-las enquanto a release anterior está em execução. Consulte
[preparação local de release](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e observado.
`export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse destino. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão de topologia, permissões e limites](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` faz uma prévia, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` encerra com código 2 quando a integridade é
desconhecida ou divergente. `up` e `down` diretos exigem uma instalação standalone. Para uma alteração de esquema em um controlador em cluster, use o fluxo revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição de backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` valida um candidato e
um artefato de reversão. Sem `--check`, o comando substitui apenas um backend em
modo residente. `backend abort <checkpoint>` cancela a preparação antes da
desativação; `backend recover <checkpoint>` se recusa a interromper um backend
ativo não relacionado; pode reconciliar um sucessor verificado quando a
publicação da seleção de inicialização tiver sido interrompida. Informe `--check`
(`omnitron --json backend recover <checkpoint> --check`) para realizar uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do
backend estiver indisponível; `--check` nunca concede controle, grava recibos ou
inicia um backend. Em uma instalação gerenciada de usuário no macOS cuja origem
preparada restaurada publicou um certificado de prontidão e depois encerrou em
retenção `unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e
`omnitron --json backend recover --certified-source --review <sha256>` para
autorizar a continuação na mesma release sem combinar essa opção com um argumento
de checkpoint ou com outras flags de recuperação. Informar `--review` com um
checkpoint posicional é rejeitado para que uma inspeção não execute a
recuperação acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation --json` informa sua seleção de inicialização e qualquer ativação não concluída. `omnitron backend select <sha256>` seleciona uma release instalada apenas enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`, que confirma a seleção após atingir prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada mantendo o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador mantendo o bloqueio de instalação. O comando não seleciona um backend diferente, não reinicia serviços nem aplicações e recusa uma ativação não concluída. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa do artefato de backend; inicializações e transições de backend ainda verificam o runtime selado completo.

Antes de agendar a reinicialização do proprietário, instale o candidato e execute a CLI dele na instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as releases atual e proposta e o escopo de migração. Você pode executar essa verificação enquanto as aplicações estiverem online. A seleção repete as verificações com o bloqueio de instalação ativo depois que o backend e o proprietário forem parados. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas releases. Controladores, workers registrados e instalações sem um papel gerenciado comprovado comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não comprova compatibilidade com o proprietário em execução. Use `backend upgrade --check` para essa decisão.

A revisão de backend a quente exige `backendHandoffReviewProtocol: 1` no
controlador e no guardian. `backend upgrade <sealed-dist> --check --json` informa
o controlador revisado, o digest da configuração e as tentativas exatas de backup.
A aplicação só pode cancelar essas tentativas de sua propriedade por meio de suas
revisões no journal. O candidato ainda valida o checkpoint congelado antes da
desativação; a revisão não publica um certificado de recuperação. Resultados
desconhecidos e novas tentativas de backup bloqueiam a transição. Uma atualização
independente realiza uma nova admissão no próprio comando; um `--check` separado
é apenas inspeção, não uma aprovação persistente. Planos de frota e de local-sync
preservam sua autoridade revisada entre chamadas.

Para serviços independentes compatíveis, `omnitron backend guardian prepare <sealed-runtime>` registra um plano de transição privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano preservando o proprietário de execução e os processos das aplicações. A release de backend existente é restaurada com o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano com o bloqueio compartilhado de migração ativo. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre suas duas releases seladas. Pontes legadas, definições alteradas, bancos de dados de outra origem e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. O comando verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações mestre e de nós que o alvo do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar a operação enquanto outra permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada de proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend informa esses dados.

### Recuperação após falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicação ativos.
Um novo proprietário não pode adotar os handles nativos desses processos, e a
inicialização comum recusa um recibo de encerramento anormal da mesma sessão de
boot. Preserve as evidências da falha e prepare uma drenagem e uma reversão
específicas para o nó antes de parar as aplicações remanescentes.

No macOS com launchd ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano de
recuperação privado. Informe em uma lista separada por vírgulas todos os PIDs
registrados antes da falha de aplicações, workers e processos descendentes,
incluindo processos que não são Node. O plano vincula os tempos de vida dos
processos, o boot do host, os serviços configurados, o journal do controlador e o
recibo de encerramento anormal do proprietário. O Linux também registra os cgroups
configurados; o macOS registra o domínio do launchd, a sessão nativa de boot, os
descendentes observados e seus grupos de processos retidos. O comando grava apenas
registros privados de plano e selo; ele não abre o SQLite, não para serviços nem
envia sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova
preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge <absolute-plan>`
exige que as identidades antigas do proprietário estejam encerradas, ambos os
serviços configurados estejam parados, os grupos de posse observados estejam
vazios, todos os tempos de vida registrados tenham terminado e os sockets de
execução estejam ausentes no kernel. Observações desconhecidas ou incompletas, ou
alterações na configuração, no journal, na sessão de boot ou no plano, impedem a
recuperação. Apenas um socket de proprietário comprovadamente obsoleto pode ser
removido. O recibo original de encerramento anormal é arquivado; ele nunca é
alterado para indicar um encerramento limpo.

No macOS, essa comprovação abrange as identidades informadas, os descendentes
observados e os grupos de processos retidos. Usuários comuns do launchd não têm
uma contenção equivalente a cgroups: um processo já desanexado e reatribuído a
outro processo pai que nunca foi registrado nesse conjunto não pode ser descoberto
de forma confiável. Inclua descendentes registrados de forma independente e
audite a drenagem; não considere como evidência uma busca vazia por nome de
processo. Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof`
devem ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhado com a
inspeção do tempo de vida dos processos. O texto histórico de `kern.boottime` pode
sofrer variação enquanto o mesmo kernel continua em execução; um carimbo de data e
hora alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando seu texto for diferente. Um novo plano vincula
o UUID atual enquanto preserva o recibo original completo e seu hash. Planos antigos
baseados no texto do horário de boot precisam ser preparados novamente. Recibos
legados genuinamente limpos continuam elegíveis para a inicialização normal.
Identidades legadas ou malformadas do gravador de logs permanecem não confirmadas
enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e a
recuperação prossegue somente após a confirmação nativa do encerramento.

Um proprietário substituto compatível consome a confirmação uma única vez com um
bloqueio de kernel ativo antes de iniciar as aplicações. O Linux usa `flock`; o
macOS usa seu `lockf` nativo. O Node mantém o descritor de arquivo bloqueado após
a saída do auxiliar; o encerramento do processo libera esse bloqueio sem excluir um
arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável de consumo
também impede a repetição quando a publicação final da confirmação falha. Esses
registros privados protegem contra condições de corrida acidentais e recuperações
interrompidas; eles não são atestações contra outro processo com o mesmo UID do
sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um
runtime mais antigo sem esse contrato de recuperação só pode ser restaurado depois
que um substituto concluir um encerramento genuinamente limpo. Não prometa uma
reversão incondicional para o binário antigo após outra falha do proprietário. A
adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais de runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação nativa de artefatos. `omnitron runtime update`
é responsável por uma transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Verifica novamente e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato totalmente observado em operação sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update reserve <directory>` | Registra um workspace temporário de build sob o bloqueio local de limpeza antes do build |
| `omnitron runtime update discard <directory>` | Libera e remove um workspace temporário de build registrado quando não for mais necessário |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por quebra de linha em
stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento inalterado
em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status`
inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
visualiza ou aplica o próximo commit qualificado por meio de `local-sync`.

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo enquanto o daemon estiver inativo ou o candidato indisponível.
`receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em cada fase.
Para um caminho de executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes
de aplicá-la. `pnpm exec xec update local-sync --review <digest>` executa a
transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver servindo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um
runtime verificado para o mesmo commit e produtor Node nativo; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build local
de release concluído para esse commit, plataforma, arquitetura e versão do Node exatos.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou
solicitação de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host mantém a prova de sistema de arquivos
local do processo para o alvo verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não pode reativá-la.
Um novo processo ou uma cópia distinta faz a verificação de forma independente. Um caminho serializado e
um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação sincroniza em disco
até 16 arquivos regulares em paralelo e depois os diretórios após seus descendentes. Cada
fase aguarda sua E/S admitida antes de retornar uma falha, e a instalação
só publica após a verificação e a durabilidade serem concluídas com sucesso. Esses limites reduzem
o trabalho serial sem alterar a admissão de backup, de estado ativo ou de rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado libera o diretório
temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e qualquer erro. Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. O worker verifica a identidade
do diretório e o bloqueio de build antes da remoção. O runtime instalado e o recibo de
atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano nomeia exatamente
as tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada ainda bloqueiam a
admissão; nunca são tratados como cancelamentos bem-sucedidos.

A saúde da aplicação preparada permanece como o piso de aceitação até a verificação
final. Em `apply`, uma saúde pior é recusada antes da admissão ou de alterações de
processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas a melhoria
preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, papéis e infraestrutura, ainda exigem as verificações existentes.
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização mantém seu digest de integridade completo. A comparação de sua
intenção de reinicialização exclui apenas os carimbos de data/hora `loadedAt` do projeto, de modo que recarregar definições
idênticas não invalida um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de código-fonte, definições
de inicialização retidas, Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação explícita de inicialização ou prontidão pendente pode se estabilizar dentro desse
orçamento. Intenção alterada ou propriedade externa causa recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente saudável. Inspecione o recibo e reconcilie o estado completo
em operação ou solicite a recuperação; nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o orçamento expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica seu estágio, motivo e qualquer PID relatado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
nomear a aplicação que aguarda uma nova geração de processo.

Aplicar o digest revisado primeiro registra `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console atual e as aplicações estão servindo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando a
alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode terminar de parar o serviço
enquanto seu contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização relata `The canonical Console belongs to another allocation`
e mantém a inicialização das aplicações em espera. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar uma
recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em operação seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente registrado com o nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o momento em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não finalizadas
listadas no plano. Uma tentativa que já terminou é observada sem
repeti-la. O controlador
então exige um certificado de recuperação recente e intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou revisão ativa alterada
exige uma nova revisão. O controlador em operação anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Agendamentos
salvos são retomados após `accepted`, `rolled-back` ou `aborted` ser persistido, mesmo
se a resposta da CLI tiver sido perdida. Enquanto a pausa é mantida, um único observador com escopo definido verifica novamente o
recibo após um segundo. Ele nunca limpa reivindicações de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` relata a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera sua própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de rollback. Uma confirmação perdida
de liberação deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar ou restaurar aplicações.
`omnitron backend status` continua relatando toda a atividade e bloqueadores de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de stacks, a menos que cada stack
já possua a revisão exata salva de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação
mais antiga, primeiro verifique uma transição somente de backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Após essa transição ser revisada e ativada, prepare `local-sync` novamente.
A etapa somente de backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização delas e mantém o backend atualizado para o rollback do proprietário.
Consulte [transferência de backend](./backend-handoff.md) para obter seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
verificado do sistema de arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a
prova; ele não é uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída apenas confirma a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar a admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueios antes de parar qualquer coisa. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê os recibos. Uma resposta ausente, por si só, não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe o `--release`, o digest de `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administrador no Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e da reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador morto e seu lease. Revogue apenas o lease revisado na instância inscrita. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha seu recibo junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção | Efeito |
| --- | --- |
| `-c, --config <path>` | Caminho explícito para `omnitron.config.ts` |
| `-p, --project <name>` | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground` | Executa o daemon vinculado ao terminal ou ao supervisor |
| `--no-infra` | Ignora o provisionamento da infraestrutura Docker |
| `--no-watch` | Desativa a observação de arquivos em todo o daemon |
| `--master` | Primeira execução: configura como master em um cluster |
| `--slave [host:port]` | Primeira execução: configura como slave; endereço opcional do master |
| `--webapp` / `--no-webapp` | Alterna a inicialização automática da interface do Console |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao handler de saída da CLI. O processo continua atendendo chamadas RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outra chamada a `up --foreground` relata esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra graciosamente cada projeto, stack e
contêiner de infraestrutura gerenciados pertencentes a esta instalação independente. Oferece suporte à opção global
`--json` e sai com código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada do builder, os jobs ativos e na fila
e o suporte à publicação no armazenamento compartilhado. Oferece suporte a `--json` para gates de CI ou de
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Oferece suporte a `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para observar as transições de fase até que o job chegue a um estado final; oferece suporte a
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução pelo ID sem interferir nos slots ocupados por
outros projetos. Oferece suporte a `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura da caixa de diálogo de implantação do Console. Oferece suporte a `--json` e
sai com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa a reinicialização de aplicações no mesmo owner e com os contêineres mantidos |
| `--prepared <digest>` | Verifica novamente uma fonte de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para gravações no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona as aplicações supervisionadas e a admissão de primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física nativa fechada durante a inspeção de primeira gravação |

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon responde em seu socket. O código de saída `0` indica que está acessível;
diferente de zero indica que o daemon está parado ou inacessível. Oferece suporte a `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não
realiza a drenagem graciosa das aplicações; inspecione os processos em execução e os recibos do owner
em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também detém os processos das aplicações, portanto uma
falha dele pode interrompê-las. A supervisão do SO e a supervisão de aplicações têm
responsabilidades distintas.

| Comando | Efeito |
| --- | --- |
| `omnitron service install` | Registra a supervisão do SO; o modo residente exige o backend e o owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço do owner e do backend sem parar processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço dedicada do Linux publica seu registro de supervisão verificado e mantém o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par dedicado do systemd. Instalar e iniciar exigem a revisão exata. |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Indica se o SO está supervisionando e o que ele relata |

A preparação define ambas as funções, por padrão, para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash de owner, hash de backend selecionado e escopo de serviço após o encerramento
revisado. Repita `service install --prepare` com os processos parados para revisar diferentes
funções instaladas. O plano salvo ainda deve pertencer à mesma instância, diretório de execução,
escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes no shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de funções sob a trava de
operação do runtime e exige processos parados e serviços nativos em estado quiescente; apenas a
ausência do PID não é suficiente. Ela não para serviços, não escolhe uma alternativa de fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| --- | --- | --- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, de modo que `up` e `down` continuam significando a mesma coisa.
Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha inesperada ou um `SIGKILL` sai de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o `down` de você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que o `omnitron up`
inicia via fork — um único caminho de código de daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, portanto os dois nunca conseguem
fazer bind ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos existentes do esbuild antes da inicialização. Uma instalação de pacote reparada é
resolvida novamente mesmo quando os arquivos de código-fonte da aplicação não foram alterados. A CLI e o RPC
informam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com falha ou
em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o observa; `--stack <name>` habilita a atualização das aplicações locais observadas; `--reuse-only <digest>` reutiliza um build verificado sem refazer o build |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Executa o build do SDK, inicia uma árvore de trabalho local parada em uma infraestrutura revisada e continua observando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>]` | Verifica as importações e mostra a origem ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do proprietário com os comprovantes de atualização registrados. Suporta a opção global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa anterior incerta no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada para um SDK de registro congelado com artefatos de rollback explícitos |
| `omnitron sdk vendored` | Restaura os arquivos do SDK versionados no repositório e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem refazer o build nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O watcher é executado em primeiro plano pelo `sdk dev`; salvar a seleção não
cria um watcher em segundo plano. Mantenha esse comando em execução ou retome-o após encerrá-lo.

`recover` requer uma transição retida com propriedade de arquivos verificada e
aplicações de código-fonte paradas. Com `--stack`, ele também verifica a stack local indicada. Ele
se recusa a sobrescrever edições não relacionadas ou saídas cuja propriedade não foi registrada
antes da interrupção de um build ou de uma instalação. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele informa que o build está atual apenas
quando eles correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` refaça o build; a inspeção
nunca instala, faz build nem reinicia aplicações.

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios observados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de observação não suportadas ou ilimitadas geram um erro explícito. Salvamentos atômicos são detectados, as alterações são agrupadas e as edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de rebuild. O cancelamento fecha os watchers e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um único repositório com várias stacks nomeadas. Registre o repositório
uma vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as origens de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks da origem; a opção `--registration` preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta a opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e informa seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks limitam implantações e
infraestrutura a um subconjunto das aplicações do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (apelido `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por aplicação dentro da stack (e espera opcional pela confirmação da implantação remota) |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e aplicação, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações somente leitura de pré-requisitos e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Prévia ou confirmação de administrador de [observações de contêineres preservados](#revalidate-local). Mantém as aplicações interrompidas ou em execução como foram encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Prévia ou confirmação de administrador de uma [recarga local de Lua do gateway](#reload-local-gateway) em uma stack local de working tree em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise as alterações no gateway local após uma inicialização a frio sem iniciar as aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtém uma release ausente do armazenamento configurado, verifica a admissão de destino e prepara os arquivos compactados em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local interrompida a partir da sua origem registrada e limpa a seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release mantida nos nós em uma interrupção confirmada de cluster. Resultados parciais e não confirmados saem com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeciona cada destino com `--dry-run`. O comportamento padrão encerra as aplicações e os contêineres, mantendo os volumes. Adicione `--keep-infrastructure` para encerrar as aplicações preservando os contêineres e a propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes de runtime (contêineres, portas) |

Uma interrupção de manutenção apenas das aplicações também desativa a retomada automática
das aplicações e preserva a release selecionada. Uma reinicialização do backend ou do proprietário
não a inicia novamente; use um `stack start` explícito. Ambos os modos de interrupção compartilham
as mesmas permissões, revisão, barreira de execução e recibos por nó. Um nó remoto legado que
não consiga confirmar a retenção bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [interrupções de stack confirmadas](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem íntegros novamente, mas a geração observada
deles tiver mudado, um administrador pode revisar as evidências no backend em execução.
Isso exige uma stack local registrada que seja dona da própria infraestrutura,
uma alocação retida e uma aprovação existente de inicialização preservada.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na prévia.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece vigente. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de uma revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou alteração de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas
inicia aplicações, provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de working tree em execução, com propriedade independente e contêiner
de gateway preservado, um administrador pode revisar e recarregar um único arquivo
`lua/*.lua` existente (modo `0644`) alterado entre dois commits Git distintos de 40 caracteres
sem encerrar as aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits dos objetos locais do Git, verifica se HEAD, o índice
do Git e os arquivos ativos montados correspondem a `--to`, valida as quatro montagens
somente leitura do gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
e retorna `operation: "reload"` (ou `"adopt"` quando uma recarga confirmada anteriormente
apenas espera pela reconciliação do monitor), junto com um `digest` SHA-256 de 64 caracteres.
Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de intenção em
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, emite um único sinal `HUP`,
espera os processos de trabalho substitutos ligados ao mesmo processo mestre e renova a
aprovação de inicialização salva somente quando `launch` for `renew`. Se o reconhecimento RPC
for perdido durante a confirmação, a CLI encerra com código diferente de zero e `outcome: "unknown"`
e não tenta novamente de forma automática; inspecione a stack e gere uma nova prévia antes de
tomar outra ação.

Para uma pilha local desativada, use `--retained-stop <uuid>` com o UUID da parada vigente concluída com `--keep-infrastructure`. Omita `--revalidate`. Confira os IDs e horários de início de todos os contêineres preservados e os hashes do Lua. Para confirmar, acrescente `--review <digest>` mantendo os mesmos commits e o UUID da parada. As aplicações continuam paradas. O comprovante do gateway não autoriza migrações do SDK ou do banco.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release mantida, inspecione a inicialização com preservação antes da execução:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Após a interrupção revisada, use o digest retornado para essa inicialização exata:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

A inicialização com preservação reverifica a admissão da release e as evidências nativas
de infraestrutura. Ela ignora provisionamento, configuração inicial, migrações, uploads
estáticos e provisionamento de ambiente; qualquer divergência recusa a inicialização. Uma
alteração de runtime ou de caminho instalado pode invalidar o digest anterior, exigindo
uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de preservação.
Uma inicialização simples ou inicialização automática não pode substituí-la silenciosamente
por reconciliação. O uso explícito de `--infrastructure reconcile` é uma operação
separadamente revisada de provisionamento, configuração inicial e migração. Consulte
[propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership) para ver o
limite de responsabilidades.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnóstico** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` significa que as verificações de pré-requisitos foram
aprovadas, possivelmente com criações/downloads planejados; `1` indica que foram
encontrados bloqueios; `2` indica que as evidências estão incompletas ou que a requisição
falhou. Uma verificação de pré-requisitos bem-sucedida não certifica migrações de banco
de dados nem a inicialização das aplicações. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada dos contêineres, alterações
de especificação, integridade, disponibilidade de imagens e volumes nomeados, bind mounts e
conflitos de porta no host. As verificações de hosts de destino remotos permanecem explicitamente
incompletas; `infra inspect` e `node check` fornecem evidências complementares. A configuração
do projeto é a configuração carregada pelo daemon; recarregue-a após editar os arquivos de
configuração do projeto.

### Transferir uma stack interrompida para um nó revisado {#move-a-stopped-stack}

| Comando | O que ele estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests de unidade para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços mainnet do Monero emitidos em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack interrompida. Passar o digest retornado para `--review` registra esse posicionamento (confirme as inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a integridade do runtime e os dados das aplicações após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicações {#app-lifecycle}

`omnitron watch` controla a observação de código-fonte para uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro dela, `omnitron watch suspend <app>` para retê-lo enquanto o processo está em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem uma aplicação especificada, eles
operam em **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída de texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar qualquer ação. Use `omnitron list --json`
para obter uma observação estruturada do estado resultante das aplicações.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon interrompido. |
| `omnitron stop [app] [-f]` | Encerra as aplicações selecionadas. Passe `--force` para solicitar um encerramento forçado. |
| `omnitron restart [app]` | Encerrar + iniciar |
| `omnitron reload [app]` | Recarrega uma aplicação supervisionada nomeada, um processo filho por vez. Aplicações clássicas são reiniciadas. O comando atual em lote invoca uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a requisição a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após uma recarga de projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela encerra com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para direcionar a ação a todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado das aplicações com `omnitron list --json` após uma mensagem de daemon indisponível ou queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão de aplicação em uma stack habilitada. Uma inicialização posterior da stack ou
recuperação no boot pode iniciar essa aplicação novamente. Não use um recibo de encerramento
bem-sucedido como promessa de que uma porta ou identidade de carga de trabalho permanecerá
disponível para uma substituição. `stack stop` registra uma intenção durável para **toda a stack**;
não substitui a exclusão de uma aplicação enquanto suas irmãs permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe essa
garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por app e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (apps, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração de ecossistema resolvida |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração para um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam capacidades independentes para um novo [modelo inicial de projeto](./projects.md#choose-a-project). Para workspaces existentes, siga o [passo a passo de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da app, e duas das suas colunas informam
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe um dos seus PIDs; por isso, também exibe a
contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela aparece como `×1/2` em
amarelo; o `doctor` reporta essa mesma divergência como um achado.

`RST` mostra `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é
um filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que ela não
é rastreada. `0` deixaria "nunca reiniciado" e "não contabilizado"
com a mesma aparência.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
não o da app. Um processo filho que reiniciou há uma hora em uma app que
está no ar há uma semana mostra uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores limitados que a seção **System** do Console. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, o tempo da coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host adiantado demais. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída como 1. Um timeout de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantações antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de owner e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo de sistema e limites de falha do owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Exibe as últimas entradas de log. Omita `[app]` para ler o log do próprio daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê de arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca faz fallback para arquivos locais |

Use o identificador completo da aplicação para diagnósticos de produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID único pelo registro e usa
o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file`
são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra
a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo no terminal exibindo status ao vivo por processo, CPU, memória RSS
e contagens de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e da aplicação a partir dos indicadores `titan-health`.
Omita `[app]` para o resumo completo do daemon; oferece suporte a `--json` e encerra com código
diferente de zero quando o status geral está degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação de
armazenamento de métricas (`storage.status`). Oferece suporte a `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas e contadores de tabela usando o perfil local de PostgreSQL do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem limpar métricas e logs operacionais separadamente pela CLI ou pelo Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Com `--dry-run` (padrão), o administrador confere o tamanho do histórico selecionado. `--scope` aceita `metrics`, `logs` ou `both`. A limpeza exclui permanentemente esse histórico de todas as aplicações no banco PostgreSQL do controlador, incluindo cópias sincronizadas. Os registros de auditoria, os arquivos e os bancos remotos permanecem intactos. Novos registros e itens na fila podem aparecer depois.

Confirme apenas uma vez com `--review <uuid>` em até dois minutos, na mesma sessão e com o mesmo escopo. Se perder a resposta, consulte o comprovante com `--receipt <uuid>` e o mesmo escopo. Não repita a limpeza.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não anula uma verificação de aplicação com falha. Sem um
nome de app, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para o mesmo relatório estruturado. Tanto o modo
humano quanto o modo JSON encerram com status 1 quando qualquer verificação está degradada ou não saudável;
a saída JSON mantém as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Varre contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
que ainda não estão rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome do
processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita de 1 até o seu
`maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado).
Um pool automático mantém seu tamanho inicial declarado como mínimo e usa seu
máximo configurado, ou quatro vezes seu tamanho inicial quando omitido.

Isso altera a composição em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; reiniciar restaura o tamanho declarado, e o escalonamento automático permanece
ativo. O resultado reporta a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a
observação e `lifetime: "until-restart"`. Se uma solicitação enviada atingir timeout ou
seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O owner deve anunciar `processPoolResize@1`. Um owner mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona essa
capacidade a um owner em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única varredura por toda a instalação, reportando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente, em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** Todo achado tem um `id` que começa com a área de onde
veio; portanto, esta tabela é a mesma lista usada na saída:

| Área | O que verifica |
| ---- | ---------------- |
| `daemon` | Se responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Apps gerenciadas e seus subprocessos, além das portas que declaram em comparação com as portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua saúde, suas portas publicadas e contêineres desanexados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e se há uma tabela inchada em vez de apenas grande |
| `build` | Fontes mais novos que sua saída de build, fontes nunca compilados e um daemon mais antigo que o build que está executando |
| `webapp` | Se o console está sendo servido e se o seu proxy alcança o daemon |
| `logs` | Uma única mensagem dominando os erros do dia; repetição dominando enquanto nenhuma mensagem isolada domina; linhas armazenadas em duplicidade; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está sequer chegando |
| `project` | A configuração de cada projeto registrado, lida diretamente do arquivo, e não do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca passe em silêncio |

| Opção | Efeito |
| ------ | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando qualquer achado tem severidade `error`, portanto
funciona como um gate de CI.

**O que "nenhum problema encontrado" significa.** Uma verificação que não pode ser executada é
reportada separadamente de uma que foi executada e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele, e um
daemon que não está respondendo derruba sete. Sem essa seção, uma
lacuna silenciosa e um resultado limpo são exibidos de forma idêntica, e apontam o
operador em direções opostas.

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
saudável de uma não analisada.

Cada achado carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` nomeia o
`id` com o qual sua verificação teria reportado, ou `prefix.*` quando uma verificação
reporta vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar
dele: o daemon se recusa a iniciar com uma configuração que não consegue carregar,
em vez de iniciar sem nenhuma app; portanto, esse achado equivale ao que um
`omnitron up` com falha no diretório daquele projeto teria informado. A
verificação lê os arquivos em vez de consultar o daemon, porque um
daemon mantendo uma configuração carregada horas atrás não consegue dizer se o
arquivo foi editado desde então.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados para uma app — serviços expostos, detalhamento de
memória e solicitações pendentes.

| Opção | Efeito |
| ------ | ------ |
| `--graph` | Renderiza o grafo ao vivo de dependências de DI em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um único token + seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma app gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando têm formato de JSON; caso contrário,
como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após mesclar as substituições
de projeto, stack e por app), com valores secretos ocultados por padrão. Oferece suporte a
`--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de função e de processo](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias>` | Inspeciona as funções em execução, observações do owner e processos das aplicações |

## Operações de frota {#fleet-operations}

Agrega dados de todos os remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status de toda a frota |
| `omnitron fleet health` | Saúde de toda a frota |
| `omnitron fleet metrics` | Métricas agregadas de toda a frota |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação do gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações com fencing por destinatário. Aceita `--json` |
| `omnitron cluster step-down` | Libera o lease atual como administrador |

As operações de cluster exigem `cluster.enabled: true` na
configuração do daemon.

## Segredos (criptografados em repouso) {#secrets-encrypted-at-rest}

| Comando | Efeito |
| ------- | ------ |
| `omnitron secret set <key>` | Armazena um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Lê um segredo descriptografado |
| `omnitron secret list` | Lista todas as chaves (com valores ocultos) |
| `omnitron secret delete <key>` | Exclui um segredo |

O daemon armazena um envelope criptografado em seu armazenamento de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte legada de migração. Um daemon em execução detém
as gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração de seus arquivos.

Omita o valor para digitá-lo sem eco em um terminal ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um único LF ou CRLF final é removido.
Entradas vazias e fontes conflitantes entre argumento posicional e `--stdin` são recusadas.
Valores posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos do processo podem expô-los. `secret get` exibe deliberadamente o valor; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase-senha do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de incorporar credenciais nos argumentos de comando.
O lease de implantação existente continua aplicando fencing a essas operações. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar de forma independente
do controlador; um administrador desse host pode lê-la. A saída de migração
usa o mascarador comum de diagnóstico, mas as aplicações ainda devem evitar imprimir
os próprios valores secretos. Migrações com falha ou interrompidas não são
repetidas automaticamente: inspecione o ledger correspondente antes de decidir se deve executá-las novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline registrado de implantação em etapa única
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
anterior usa o mesmo fluxo revisado com o ID anterior. Para uma stack local,
consulte [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles encerram
com código diferente de zero sem alterar aplicações, porque o antigo caminho por
aplicação não conseguia instalar uma versão solicitada nem restaurar um artefato
anterior. As mutações RPC correspondentes também são recusadas antes de qualquer
alteração no banco de dados ou nos processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma release
com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviço oculto do Tor para cada contêiner Tor nesta máquina
ou filtra por um único `[project]` e `[stack]`. Aceita a opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia os contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme `omnitronConfig.infrastructure` de cada aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração standalone atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`). Sem `--stack` em um ecossistema standalone, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres próprios usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação standalone. Para projetos que declaram stacks nomeadas, use o ciclo de vida de projeto e stack para provisionar ou remover contêineres. Um nó inscrito exige admissão por meio do protocolo de ciclo de vida do cluster. As operações diretas em contêineres verificam a propriedade e usam o ID Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline uma definição JSON e seu grafo de dependências |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui a revisão conferida sem sobrescrever edições simultâneas |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste uma solicitação estável e revisada sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua a partir de um checkpoint revisado sem reexecutar o trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remota sem despachar novo trabalho |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua posse |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas ou interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual de objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre bancos de dados de stack, buckets MinIO declarados, chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista backups com seu ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma execução completa (`full`) |
| `omnitron backup schedules` | Exibe os agendamentos configurados, seu resultado mais recente e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão de banco de dados agendada](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e o campo `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` ainda captura o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
enquanto os gravadores da aplicação estão parados continua endereçável. O daemon verifica
a propriedade do contêiner e usa seu ID imutável. O índice de arquivos de backup registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos de backup legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos de objeto legados referem-se ao bucket `storage`.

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

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets
não declarados e falhas. Ela abrange recursos provisionados no daemon receptor;
não contata automaticamente daemons remotos. O inventário de buckets MinIO vem
dos `buckets` declarados pela stack. A captura explícita de artefatos pode nomear outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comando do host. Um snapshot é publicado apenas após a transferência e a validação
do arquivo de backup. Alterações no inventário durante a cópia, nomes de objetos sem suporte e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de objeto preservam os bytes atuais, não o histórico de versões S3, políticas,
metadados de objeto ou tags. Uma execução completa não é um snapshot atômico entre serviços.
Pause os gravadores quando a consistência da aplicação for necessária. A restauração sobrescreve as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os gravadores.

Dumps de banco de dados usam um arquivo de staging privado e um único prazo para o processo local,
a compactação, a gravação de arquivos e a publicação. O limite de tempo padrão de transferência do banco de dados é
de 30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é sobrescrito. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` são removidos apenas depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, registro conflitante ou
falha na remoção do arquivo mantém a origem para uma tentativa posterior. Isso protege o índice;
não verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Requisições com falha, captura parcial e uma execução de captura vazia retornam um código de saída
diferente de zero na CLI. Restaurações e alterações de agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e ainda
exibem stacks não cobertas quando não existem backups ou agendamentos. Uma execução agendada
que falhou anteriormente permanece como um aviso em uma consulta de status que, fora isso, foi bem-sucedida.

`omnitron backup schedules` exibe o limite de tempo efetivo de transferência do banco de dados ao lado
dos agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um limite de tempo expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações do PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um tempo limite esgotado revertem instruções já aplicadas ao
destino: a restauração não é uma única transação. Mantenha os gravadores parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar de
outra forma.

O encerramento de um cliente Docker local não comprova que seu comando dentro do contêiner foi
interrompido. O pipeline relata a limpeza não resolvida em vez de afirmar o encerramento.
O limite de tempo do banco de dados se aplica a cada dump ou restauração do PostgreSQL neste daemon;
transferências S3 e arquivos Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado de processos exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de
operação `OmnitronBackups` existente. Eles usam os mesmos recibos que o controlador;
não há um registro de jobs separado na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não concluídas. Com um UUID completo,
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais recente e
repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou restauração.
`cancel` solicita ao proprietário que interrompa essa tentativa e aguarda sua confirmação dentro de um prazo limitado.
Uma reconciliação bem-sucedida pode retornar um backup com **falha**: isso significa que sua
execução interrompida foi confirmada, não que um arquivo de backup foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o
recibo completo no erro JSON. Uma tentativa não revisada mantém sua reserva sobre o recurso. Nenhum dos comandos promove
um arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase da transferência e a contagem de bytes
do arquivo de backup. Em versões compiladas anteriores, consulte a execução agendada correspondente ou o erro do daemon
quando um recibo relatar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor não consegue estabelecer o
resultado de um backup de banco de dados, um administrador pode usar `omnitron backup acknowledge`
para permitir um novo backup sem afirmar que o antigo foi bem-sucedido, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a revisão
analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Arquivos de backup existentes e arquivos de staging
não resolvidos permanecem intactos. O ID de operação antigo não pode ser executado novamente. Um **novo** ID de backup pode
reservar o banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda detém a tentativa ou está preparando uma
transferência de runtime. `backup operations` continua exibindo tentativas desconhecidas já revisadas.

Um código de saída zero confirma apenas que a revisão foi registrada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam interrompidos pelo ciclo de vida normal, o
desligamento limpo do proprietário registrado e evidências nativas de processo, além de um runtime selecionado
que ofereça suporte à revisão de backups. O comando **não** interrompe os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição de backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
proprietário da execução retornem às suas versões anteriores. Essa é uma decisão de admissão,
não um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
Capturas ativas, restaurações e a retenção agendada bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica fencing às operações explícitas
`OmnitronBackups.deleteBackup`. A remoção de arquivos de backup é assíncrona, portanto a exclusão de arquivos grandes não interrompe
RPC nem heartbeats. A restauração e a exclusão de um mesmo arquivo de backup são serializadas; arquivos
independentes permanecem independentes. Uma exclusão só é confirmada depois que seus arquivos e
a entrada no índice são removidos. Em caso de falha, inspecione o ID relatado antes de tentar novamente:
os arquivos já podem estar ausentes enquanto o índice preserva a limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferente de `remote daemons` — nós são alvos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verifica a conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker registrado. Requer um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não tem nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados erroneamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador relata a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara amostras
retidas da origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` usa `1` como padrão e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto `continuation`.
Retome seus valores `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma confirmação falha, tente novamente o mesmo cursor. Repetir um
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
envia a senha ou a frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até o EOF; um LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

No `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma
frase secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do Console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. O comando start usa
o socket local de administrador do daemon ativo e suas portas e política de publicação
configuradas. Os comandos status e stop inspecionam o Docker de forma independente, portanto um
backend com falha não impede a parada do seu Console. Uma atualização ativa e revisada do runtime
reserva alterações do Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte ao `--json` global. A saída do build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada; o comando start informa os valores observados
`running`, `healthy`, `port`, `url` e `autoStart`; o stop informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia nenhuma configuração salva do daemon para
atualizar. O open aguarda o inicializador do navegador do sistema e informa `browserOpened`
e se iniciou o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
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
| `1`  | Falha geral (erro de RPC, erro de configuração, gate ou bloqueador com falha) |
| `2`  | Daemon inacessível, `JSON_OUTPUT_UNSUPPORTED`, incompatibilidade de checksum em `migrate verify` ou evidência incompleta de `stack diagnose` / `release status` |
| `3`  | Falha de autorização |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — acompanhamento focado em um
  padrão frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas para o argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca interprete a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir dos commits do projeto e do
runtime. Veja [Releases e verificação](./releases.md) para comandos de build, atestado,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais da stack, a acessibilidade
dos nós e as contagens de aplicações ao lado de suas últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; ela não deve ser tratada como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente
leitura dos arquivos compactados retidos, do bootstrap e do build do framework relatado de cada stack.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O SHA-256 e a contagem de
bytes do arquivo compactado identificam cada release correspondente no catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos verificados de inicialização e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por nó, arquivo compactado e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no vault; `--show` e `--census` fazem a inspeção. `--remove` exige o id da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com prazo limitado; `off` libera o bloqueio. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação informada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux seladas sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Aceita `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui as builds correspondentes do catálogo. `--apply` envia o plano depois que todos os nós forem qualificados. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhar o progresso. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto comparando-o às evidências atuais do nó (use `--superseded-by` ao reconciliar em relação a um commit selado mais recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Consulte [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo local do custodiante via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos de infraestrutura legados. Consulte [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um workspace de projeto ou sala de planejamento. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron em nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não commitadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no vault sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do vault sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` executa um
censo, `--leftovers rehearse` faz a prévia da remoção em transações revertidas
e `--leftovers apply` solicita a remoção efetivada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos de planos de frota expõem `backupOperations` de cada alvo. A CLI e o Console
exibem seus IDs, revisões e recursos antes da aplicação do plano. Arquivos concluídos
permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas
ativas alteradas ou novas exigem uma nova revisão. O rollback automático não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação de frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere a
ativação de um bundle a partir de seu recibo. Use o recibo gerado pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress de propriedade do host de forma independente das
stacks de aplicação. Operações baseadas em manifesto usam `expectedGeneration` para verificações
compare-and-swap, de modo que um plano desatualizado não possa substituir um estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparação imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica por symlink + confirmação via loopback (aceita `preparedOwnerRevision` e `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant ingresse
- `omnitron --json infra ingress recover` — reconcilia um journal de publicação ou takeover interrompido

Consulte [Ingress público de propriedade do host](./infrastructure.md#host-owned-public-ingress) para ver os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas locations de cada rota.
Valide e aplique antes de alterar seus serviços ou montagens estáticas. HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Guarde a geração anterior e a revisão do proprietário em manutenção para
`infra ingress restore`. Libere o tráfego somente depois que as verificações privadas de prontidão forem aprovadas.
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

Consulte [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de papel. Consulte [Workspace SSH](./terminal.md) para pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o registro revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o registro público assinado. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal pertencente ao chamador |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos aceitam `--json`; mutações verificadas usam uma `--version` observada. Para um diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` verifica o par de nós. Consulte [Workspace de arquivos](./files.md) para flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status de stack inclui uma `stopOperation` durável com confirmação por nó.
Uma resposta perdida fica não confirmada, e a CLI encerra com erro até que todos os nós obrigatórios
confirmem a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC acionada por
  cada comando da CLI
- [Console](./console.md) — o equivalente gráfico (GUI)
