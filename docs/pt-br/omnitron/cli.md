---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia operacional correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e migração
são executados no processo da CLI; as migrações de aplicação podem ser executadas sem um
daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções disponíveis na sua instalação. Esta página acompanha a [revisão do código-fonte no índice de API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o fornecido em um pacote publicado.

## Verifique um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde consultar |
| --- | --- |
| Qual código emitiu a requisição? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma requisição remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar as outras funções em um build anterior. |
| A observação está atualizada? | Confira **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um app em execução não tem PID? | Um grupo pode reunir diversos processos. Aumente a largura da janela para conferir os nomes, os estados e os PIDs nas linhas indentadas. Um traço indica que nenhum PID foi informado para essa linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a integridade e a release. Um processo online ainda pode estar aguardando uma dependência. |

Pares mais antigos podem omitir a versão ou os processos filhos. Trate `not reported` como ausência de evidência. Para automação, solicite `omnitron --json remote status edge` e inspecione as funções e gerações de aplicação retornadas.

## Inspecione uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações íntegras
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre as observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, além
das evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Se o tempo limite for atingido, a stack permanece intacta.

Se faltar um pré-requisito, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Env                               | Efeito                                                  |
| ----------------------------------------- | ------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização |
| `--version`                               | Exibe a versão da CLI                                   |
| `--help`                                  | Ajuda por comando                                       |

Comandos que suportam `--json` retornam um resultado `{ "ok": true, "data": ... }`
em stdout; erros usam `{ "ok": false, "error": ... }` em stderr. A saída para máquina
é um contrato explícito de ação. Comandos sem suporte rejeitam a flag **antes de
carregar ou executar sua ação**, com saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua saída
e drenam stdout e stderr antes de encerrar, para que exportações grandes de logs permaneçam completas
quando redirecionadas por pipe para outro processo. Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais de runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do SO** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida e watch de apps** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [entrega do sistema Linux](./cluster.md#linux-system-delivery), [preparação do gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segredos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Implantação** | `deploy [project]`, `deploy build` |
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

## Espaço de trabalho de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações de dependência de bootstrap
no SQLite privado sem iniciar as aplicações. O comando exige permissão de admin,
usa processos leitores separados e limitados e retorna falhas por aplicação,
mantendo os últimos metadados bem-sucedidos. As leituras do grafo permanecem disponíveis para visualizadores.
Atualize após rebuilds de aplicação ou dependência; inspecione os horários de origem/captura e os
avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de uma release candidata preparada para uma stack local com propriedade independente.
O administrador pode capturá-las enquanto a release anterior estiver em execução. Consulte
[preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política `capacity`
declarada da stack com as réplicas configuradas, prontas e planejadas e,
opcionalmente, prepara adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê a alocação configurada, desejada e observada.
`export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse destino. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` gera uma prévia, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` encerra com código 2 quando a integridade é
desconhecida ou divergente. `up` e `down` diretos exigem uma instalação standalone. Para uma alteração de esquema em um controlador em cluster, use o fluxo revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução suporta execução
residente. `backend upgrade <sealed-dist> --check` valida um candidato e um
artefato de reversão. Sem `--check`, ele substitui apenas um backend em modo
residente. `backend abort <checkpoint>` cancela a preparação antes da
desativação; `backend recover <checkpoint>` recusa-se a sobrepor-se a um backend
ativo não relacionado; ele pode reconciliar um sucessor verificado quando a
publicação da seleção de inicialização foi interrompida. Passe `--check`
(`omnitron --json backend recover <checkpoint> --check`) para fazer uma inspeção
somente leitura de uma ativação interrompida enquanto a API pública do backend
estiver indisponível; `--check` nunca concede controle, grava recibos ou inicia
um backend. Para uma instalação de usuário gerenciada no macOS cuja fonte
preparada restaurada publicou um certificado de prontidão e depois encerrou sob
retenção `unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e
`omnitron --json backend recover --certified-source --review <sha256>` para
autorizar a continuação na mesma versão, sem combiná-lo com um argumento de
checkpoint ou outras flags de recuperação. Passar `--review` com um checkpoint
posicional é rejeitado para que uma inspeção não possa executar a recuperação
acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o
armazenamento permanente sem ativá-la. `omnitron backend installation --json`
informa sua seleção de inicialização e a ativação inacabada.
`omnitron backend select <sha256>` seleciona uma versão instalada somente
enquanto o backend e o proprietário de execução estiverem parados. Instalações
em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e
preserva a reversão. O inicializador estável é
`$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador segue a CLI selecionada enquanto mantém o bootstrap de
gerenciamento separado para recuperação. Se uma atualização anterior deixou o
inicializador em uma versão mais antiga, execute
`omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime
instalado selecionado e atualiza o inicializador atomicamente sob o bloqueio de
instalação. Ele não seleciona um backend diferente nem reinicia serviços ou
aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e
versão leem a seleção privada sem repetir a admissão completa dos artefatos do
backend; inicializações e transições de backend ainda verificam o runtime selado
completo.

Antes de agendar uma reinicialização do proprietário, instale o candidato e, em
seguida, execute a CLI dele contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as versões atual e proposta e o escopo de migração; seu
JSON também informa `directPairRestartProtocol: 1` quando há suporte para
substituição a frio direta A→C e `infrastructure.ownerActions` (`redeliver` /
`inspect-receipt`) para aplicações de serviço de usuário gerenciadas pelo
controlador que precisam de uma nova entrega ou verificação de recibo antes de
uma troca de proprietário. Você pode executar essa verificação enquanto as
aplicações estão online. A seleção repete as verificações sob o bloqueio de
instalação após a parada do backend e do proprietário. Um worker supervisionado
de forma independente com a coordenação de cluster desabilitada compara seu
registro completo de migrações SQLite em ambas as versões. Controladores,
workers registrados e instalações sem um papel gerenciado comprovado comparam
ambos os registros. Alterações nas migrações de worker exigem uma transição de
dados separada. Uma verificação bem-sucedida de seleção a frio não comprova
compatibilidade com o proprietário ativo. Use `backend upgrade --check` para
essa decisão.

A revisão a quente do backend requer `backendHandoffReviewProtocol: 1` no
controlador e no guardião. `backend upgrade <sealed-dist> --check --json`
informa o controlador revisado, o digest de configuração e as tentativas de
backup exatas. A aplicação pode cancelar apenas essas tentativas próprias por
meio de suas revisões no diário. O candidato ainda valida o checkpoint congelado
antes da desativação; a revisão não publica um certificado de recuperação.
Resultados desconhecidos e novas tentativas de backup bloqueiam a transição. Uma
atualização independente obtém uma nova admissão no próprio comando; um `--check`
separado é apenas inspeção, não uma aprovação persistente. Planos de frota e de
local-sync mantêm sua autoridade revisada entre chamadas.

Para serviços independentes compatíveis,
`omnitron backend guardian prepare <sealed-runtime>` grava um plano de transição
privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano
mantendo o proprietário de execução e os processos das aplicações. A versão
existente do backend é restaurada sob o guardião atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e
salva um plano para adições compatíveis revisadas de forma explícita.
`omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o
bloqueio de migração compartilhado. Após uma reversão,
`prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão
já aplicada a um candidato corrigido, verificando os runtimes originais e o
histórico exato do banco de dados.
`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente
esse plano aplicado para uma atualização ou reversão entre suas duas versões
seladas. Pontes legadas, definições alteradas, bancos de dados de origem externa
e transições de esquema de nó local são recusados.

**A partir do Omnitron 0.4.13:**
`backend select <installed-sha256> --schema-plan <applied-plan>` admite uma
seleção a frio após uma expansão mestre já aplicada. Ele verifica o recibo
privado publicado, as versões seladas originais, o banco de dados real e o
histórico completo de migrações. Um candidato posterior deve ter exatamente a
mesma árvore de migrações mestre e de nó que o destino do plano. O comando apenas
inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova
expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam
parados. `--check` também executa a revisão comum de infraestrutura e pode
recusar a operação enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos
de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um
proprietário incompatível exige uma transição planejada de proprietário.
`backend status --json` inclui `execution.ownerCapabilities` quando o backend os
informa.

### Recuperação após falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicação
ativos. Um novo proprietário não pode adotar seus handles nativos de processo, e
a inicialização comum recusa um recibo anormal do mesmo boot. Preserve as
evidências da falha e prepare uma drenagem e reversão específicas do nó antes
de parar as aplicações sobreviventes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Forneça cada PID registrado de aplicação, worker e descendente
anterior à falha em uma lista separada por vírgulas, incluindo processos que não
sejam Node. O plano vincula os tempos de vida dos processos, o boot do host, os
serviços configurados, o diário do controlador e o recibo anormal do
proprietário. O Linux também registra os cgroups configurados; o macOS registra
o domínio launchd, a sessão nativa de boot, os descendentes observados e seus
grupos de processos retidos. O comando grava apenas registros privados de
plano/selo; ele não abre o SQLite, não para serviços nem envia sinais às
aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente,
`omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que as
identidades antigas do proprietário estejam mortas, que ambos os serviços
configurados estejam parados, que os grupos de propriedade observados estejam
vazios, que todos os tempos de vida registrados tenham se encerrado e que os
sockets de execução estejam ausentes no kernel. Observações desconhecidas ou
incompletas, ou alterações na configuração, no diário, na sessão de boot ou no
plano recusam a recuperação. Somente um socket de proprietário comprovadamente
obsoleto pode ser removido. O recibo anormal original é arquivado; ele nunca é
alterado para alegar um desligamento limpo.

No macOS, essa prova cobre as identidades fornecidas, os descendentes observados
e os grupos de processos retidos. Usuários comuns do launchd não têm contenção
equivalente a cgroups: um processo já desvinculado e reatribuído a outro pai
que nunca foi registrado nessa coorte não pode ser descoberto de forma
confiável. Inclua descendentes registrados de forma independente e audite a
drenagem; não trate uma busca vazia por nome de processo como evidência. Todas
as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ser
bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a
inspeção de tempo de vida dos processos. O texto histórico de `kern.boottime`
pode sofrer deriva enquanto o mesmo kernel continua em execução; um carimbo de
data/hora alterado nunca comprova uma reinicialização. Um recibo legado sujo
precisa de reconciliação explícita mesmo quando seu texto difere. Um novo plano
vincula o UUID atual preservando o recibo original completo e seu hash. Planos
antigos baseados no texto do horário de boot devem ser preparados novamente.
Recibos legados genuinamente limpos permanecem elegíveis para a inicialização
normal. Identidades legadas ou malformadas do gravador de logs permanecem não
confirmadas enquanto seu PID estiver ativo; as mensagens de diagnóstico explicam
a incerteza e a recuperação só prossegue após a confirmação nativa de
encerramento do processo.

Um proprietário substituto compatível consome a confirmação uma única vez sob
um bloqueio de kernel antes de iniciar as aplicações. O Linux usa `flock`; o
macOS usa seu `lockf` nativo. O Node mantém o descritor de arquivo bloqueado
após o encerramento do auxiliar; o término do processo o libera sem excluir um
arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável de
consumo também impede a reaplicação quando a publicação final da confirmação
falha. Esses registros privados protegem contra condições de corrida acidentais
e recuperação interrompida; eles não são atestados contra outro processo com o
mesmo UID do sistema de arquivos.

Uma inicialização com falha requer um novo plano e novas evidências nativas. Um
runtime mais antigo sem esse contrato de recuperação só pode ser restaurado após
um substituto concluir um desligamento genuinamente limpo. Não prometa uma
reversão incondicional para o binário antigo após outra falha do proprietário. A
adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais do runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos. `omnitron runtime update`
é responsável por uma transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, os links, os bits de execução e a compatibilidade com o host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Revalida e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em atendimento totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento, ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update reserve <directory>` | Registra um workspace temporário de build sob o bloqueio de limpeza local antes de compilar |
| `omnitron runtime update discard <directory>` | Libera e remove um workspace temporário de build registrado quando não for mais necessário |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por quebra de linha no
stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento
inalterado em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status`
inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
pré-visualiza ou aplica o próximo commit qualificado por meio de `local-sync`.

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo enquanto o daemon estiver inativo ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em cada fase.
Para obter um caminho executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes
de aplicá-la. `pnpm exec xec update local-sync --review <digest>` executa a
transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver atendendo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor Node nativo; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build
de release local concluído para aquele commit, plataforma, arquitetura e versão do Node exatos.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo ou
solicitação de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host mantém a prova do sistema de arquivos
local ao processo do seu alvo verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não a reativa.
Um novo processo ou uma cópia distinta realiza a verificação de forma independente. Um caminho
serializado e um SHA-256 nunca autorizam pular a verificação.

O empacotamento copia até quatro pacotes independentes ao mesmo tempo. A instalação realiza
o flush de até 16 arquivos regulares simultaneamente e, depois, dos diretórios após seus descendentes. Cada
fase aguarda sua E/S admitida antes de retornar uma falha, e a instalação
só publica após a verificação e a durabilidade serem bem-sucedidas. Esses limites reduzem
o trabalho serial sem alterar a admissão de backup, de estado ativo ou de rollback.

Em builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o diretório
temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e qualquer erro, ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspecionar e desativar runtimes instalados sem referências em
`$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes, árvores
modificadas recentemente e referências ativas/de rollback/do Docker). Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. Commits locais limpos reutilizam uma
árvore `node_modules` congelada e verificada sob `.runtime-build.lock`, e as verificações
de espaço de build detectam automaticamente volumes de suporte de imagem de disco no macOS (aumente o piso
de capacidade de 1/64, limitado a 1–8 GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Os subcomandos auxiliares de atualização do Xec também incluem `xec update revalidate`,
`xec update reattest`, `xec update deploy` e `xec update host-auto`. O worker verifica a identidade
do diretório e o bloqueio de build antes da remoção. O runtime instalado e o recibo de
atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano indica exatamente
quais tentativas de backup de propriedade local a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada continuam bloqueando
a admissão; eles nunca são tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como piso de aceitação até a verificação
final. Em `apply`, um estado de saúde pior é recusado antes da admissão ou de alterações
de processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas uma
melhora preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, funções e infraestrutura, continuam exigindo as verificações já existentes.
Pré-visualizações de infraestrutura de inicialização a frio validam gerações de gateway
mantidas do checkout do projeto e rotulam recusas com códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), de modo que um serviço par não saudável ou não verificado
seja relatado separadamente do próprio gateway.
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização mantém seu digest completo de integridade. A comparação
de sua intenção de reinicialização exclui apenas os carimbos de data/hora `loadedAt` do projeto,
para que recarregar definições idênticas não invalide um plano. Configuração, ordem de inicialização,
ambiente, seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa funções, aplicações, saúde, monitoramentos de código-fonte, definições
de inicialização mantidas, o Console e os contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou prontidão explicitamente pendente pode se estabilizar dentro desse
prazo. Uma intenção alterada ou propriedade externa causa recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente saudável. Inspecione o recibo e reconcilie o estado
completo em atendimento, ou solicite a recuperação; nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o prazo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica seu estágio, o motivo e qualquer PID relatado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
indicar a aplicação que aguarda uma nova geração de processo.

Aplicar o digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console atual e as aplicações estão em atendimento. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando
a alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com o ID registrado.

Em uma instância macOS que executa `d52ccdde`, o launchd pode concluir a parada do serviço
enquanto seu contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização relata `The canonical Console belongs to another
allocation` e retém a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
neste build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar
a recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em atendimento seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente no nome público bloqueia a operação. Revalidar uma alocação
pronta preserva o momento em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
não concluídas listadas no plano. Uma tentativa já concluída é observada sem
ser repetida. O controlador
então exige um certificado de recuperação recente e uma intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou uma revisão ativa alterada
exige uma nova revisão. O controlador em atendimento anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Os agendamentos
salvos são retomados após `accepted`, `rolled-back` ou `aborted` ser persistido, mesmo
se a resposta da CLI tiver sido perdida. Enquanto a pausa estiver ativa, um único observador com escopo
revalida o recibo após um segundo. Ele nunca limpa reivindicações de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` relata a pausa; seu campo
`admission` em JSON inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera sua própria pausa e registra
`aborted`; as aplicações continuam sem reinicialização de rollback. A perda da confirmação
de liberação deixa `draining` no recibo. A recuperação dessa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua relatando todas as atividades e bloqueadores de recuperação.

O backend de rollback também deve dar suporte à inicialização revisada de stacks, a menos que cada stack
já tenha exatamente a revisão salva de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação mais
antiga, verifique primeiro uma transição exclusiva do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Após essa transição ser revisada e ativada, prepare `local-sync` novamente.
A etapa exclusiva do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização deles e mantém o backend atualizado para rollback do proprietário.
Consulte [handoff do backend](./backend-handoff.md) para obter seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
verificado do sistema de arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a
prova; ele não é uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a saúde de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Compilação | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicativos revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise os bloqueios antes de parar qualquer coisa. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê os recibos. Uma resposta ausente, por si só, não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe o `--release`, o digest de `--manifest` e o `--node-id` originais. Isso verifica os aplicativos em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia dos aplicativos ignorados após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Preserve a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador encerrado e sua concessão (lease). Encerre apenas a concessão revisada na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha o recibo dela junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                                     |
| ---------------------------- | -------------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                                |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detectar automaticamente a partir do CWD) |
| `-f, --foreground`           | Executa o daemon anexado ao terminal ou supervisor                         |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                          |
| `--no-watch`                 | Desativa o monitoramento de arquivos em todo o daemon                      |
| `--master`                   | Primeira execução: configura como master em um cluster                     |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço opcional do master       |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do console                 |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao manipulador de saída da CLI. O processo continua servindo RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outro `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra de forma ordenada todos os projetos, stacks e contêineres
de infraestrutura gerenciados que pertencem a esta instalação independente. Suporta a opção global
`--json` e encerra com código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada dos builders, as tarefas ativas e na fila e o suporte à publicação em armazenamento compartilhado. Suporta `--json` para gates de CI ou de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista as tarefas de build do controlador, opcionalmente restritas a um `[project]` registrado. Suporta `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê uma única tarefa de build por ID, incluindo seus gates, progresso e último erro. Passe `--follow` para observar as transições de fase até que a tarefa chegue a um estado final; suporta `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela uma tarefa de build na fila ou em execução por ID sem interferir nos slots ocupados por outros projetos. Suporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o mesmo método somente leitura da caixa de diálogo de implantação do Console. Suporta `--json` e encerra com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa uma reinicialização de aplicativo no mesmo owner e nos contêineres mantidos |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de um aplicativo independente (sem dependências de inicialização nem migrações) em um destinatário com suporte a `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve` e `--deployment-review`, revisa o retorno de uma expansão de aplicativo único |
| `--prepared <digest>` | Reverifica uma origem de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para gravações no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicativo qualificada |
| `--first-write` | Inspeciona aplicativos supervisionados e a admissão de primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção de primeira gravação |

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon responde em seu socket. O código de saída `0` indica que ele está acessível; um valor diferente de zero indica que o daemon está inativo ou inacessível. Suporta `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não realiza a drenagem ordenada dos aplicativos; inspecione os processos em execução e os recibos do owner em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém os aplicativos em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também controla os processos dos aplicativos, portanto uma
falha nele pode interrompê-los. A supervisão do sistema operacional e a supervisão dos aplicativos têm
responsabilidades distintas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige que o backend e o owner estejam parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço para owner/backend sem parar os processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço dedicada do Linux publica seu registro de supervisão verificado e mantém o registro anterior. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par dedicado do systemd. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as prévias de runtime mantidas sob a identidade de serviço dedicada do Linux. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada do par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` também aceita o SHA-256 de um `prepared.json` anterior ao substituir um operador direto incompatível e recusado. |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando o serviço e o que ele reporta |

Por padrão, a preparação define ambas as funções para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável nativo
e suas capacidades declaradas devem atender ao backend selecionado. Faça a instalação
com o mesmo hash do owner, o mesmo hash do backend selecionado e o mesmo escopo de serviço após o
encerramento revisado. Repita `service install --prepare` com os serviços parados para revisar diferentes
funções instaladas. O plano salvo ainda deve pertencer à mesma instância, diretório de execução,
escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes do shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de funções sob o bloqueio de
operação de runtime e exige processos parados e serviços nativos inativos; apenas a
ausência de PID não é suficiente. Ela não para serviços, não escolhe uma alternativa nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, de modo que `up` e `down` continuam com o mesmo
significado. Um `omnitron down` ordenado encerra com código 0 e permanece parado; uma
falha ou um `SIGKILL` encerra de forma anormal e reinicia o processo
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não impede você de usar `down`.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca podem fazer
bind simultaneamente.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos esbuild existentes antes da inicialização. Uma instalação de pacote reparada é
resolvida novamente mesmo quando os arquivos-fonte da aplicação não foram alterados. A CLI e o RPC
reportam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com
falha ou em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` habilita a atualização das aplicações locais monitoradas; `--reuse-only <digest>` reutiliza um build verificado sem recompilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada na infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica as importações e exibe a origem ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do owner com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados locais do registry, da revisão/árvore do checkout, do lockfile/entradas, das versões resolvidas do SDK e de `previous.identity` (`device-changed-without-uuid`; novos recibos no macOS vinculam UUID do volume APFS + inode) sem contatar o owner (`admission: "not-checked"`). Suporta a opção global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma uma nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registry aceito e inalterado sem afetar outras stacks. Aceita IDs completos de commit do consumidor em SHA-1 (40 caracteres hexadecimais) ou SHA-256 (64 caracteres hexadecimais) em minúsculas correspondentes ao formato de objeto do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem servindo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização de SDK registrada em relação ao owner. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada de SDK de registry congelado com artefatos de rollback explícitos (verificando os IDs completos de objeto SHA-1/SHA-256 do consumidor; em uma primeira transição sem recibo anterior de SDK, pode reter exatamente um patch commitado de `@omnitron-dev/prism` para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` com o caminho absoluto de um binário pnpm ao inspecionar um projeto local peer que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaura os arquivos compactados commitados do SDK e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O watcher executa em primeiro plano no `sdk dev`; salvar a seleção não
cria um watcher em segundo plano. Mantenha esse comando em execução ou retome-o após encerrar.

`recover` exige uma transição retida com propriedade de arquivo verificada e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local nomeada. Ele
se recusa a sobrescrever edições não relacionadas ou saídas cuja propriedade não foi registrada
antes de um build ou instalação interrompidos. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica a prontidão delas. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele reporta um build atualizado apenas
quando esses valores correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` recompile; a inspeção
nunca instala, compila nem reinicia aplicações.

Para uma stack que executa uma instalação confirmada de SDK de registry, `sdk status --stack`
também verifica novas gerações de aplicações produzidas por uma cadeia de atualizações de runtime
`local-sync` aceitas (usando a linha de base somente leitura `registrySdk`
anexada por `runtime update prepare` quando um `registeredPath` vinculado resolve para
seu `root` físico e as gerações em serviço, o ID do owner, o ID de parada retido e o
inventário coincidem entre preparação, admissão, restauração e aceitação). `registrySdk` é
evidência de linha de base apenas para `sdk status --stack` — ele nunca modifica recibos de
instalação nem autoriza seleção, recuperação, reconciliação ou migração de SDK, e
não pode ser emitido por um plano abortado, rollback, parada/inicialização simples,
`preservationRenewal` ou checkout alterado. Durante a retenção do SDK, as linhas de progresso
reportam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`).

O monitoramento do SDK usa o Xec Loader para observação do sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento não suportadas ou ilimitadas produzem um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de recompilação. O cancelamento fecha os watchers e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local de SDK e implantações de registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma única vez; as configurações em subdiretórios contribuem com stacks para esse owner. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as origens de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; o `--registration` opcional preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta a opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Verifica os bootstraps das aplicações e reporta seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam implantações e
infraestrutura para um subconjunto dos apps do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por app dentro da stack (e espera opcional pela confirmação de implantação remota) |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e app, incluindo o ID da operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pré-visualização ou confirmação administrativa de [observações de contêineres preservados](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior à recuperação de reinicialização do gateway de checkout). Mantém as aplicações paradas ou em execução conforme encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pré-visualização ou confirmação administrativa de uma [recarga Lua do gateway local](#reload-local-gateway) em uma stack local em execução a partir da árvore de trabalho com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revise uma alteração no gateway local após uma inicialização a frio sem iniciar aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, verifica a admissão no destino e prepara os arquivos compactados em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita torna-se a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem uma expansão de aplicação única. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir de seu código-fonte registrado e limpa sua seleção de release. Stacks somente de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O comportamento padrão para aplicações e contêineres, preservando os volumes. Adicione `--keep-infrastructure` para parar aplicações preservando contêineres e propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes do ambiente de execução (contêineres, portas) |

Uma parada de manutenção apenas das aplicações também desativa a retomada automática das
aplicações e preserva a release selecionada. Uma reinicialização do backend ou do proprietário não
as inicia novamente; use um `stack start` explícito. Ambos os modos de parada compartilham as mesmas
permissões, revisão, barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador poderá revisar as evidências no backend em execução.
Isso exige uma stack local registrada que seja proprietária de sua infraestrutura, uma
alocação retida e uma aprovação existente de inicialização com infraestrutura preservada.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na pré-visualização.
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
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário, configuração
ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas inicia aplicações,
provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregue um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local em execução a partir da árvore de trabalho, de propriedade independente e com um
contêiner de gateway preservado, um administrador pode revisar e recarregar um único arquivo
`lua/*.lua` existente (modo `0644`) alterado entre dois commits Git distintos de 40 caracteres
sem parar aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A pré-visualização lê ambos os commits dos objetos Git locais, verifica se o HEAD, o índice do
Git e os arquivos montados em tempo real correspondem a `--to`, valida as quatro montagens
somente leitura do gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
e retorna `operation: "reload"` (ou `"adopt"` quando uma recarga previamente confirmada
apenas aguarda reconciliação do monitor) junto com um `digest` SHA-256 de 64 caracteres.
Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de intenção em
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um sinal `HUP`,
espera pelos workers substitutos sob o mesmo processo mestre e renova a aprovação de
inicialização salva apenas quando `launch` for `renew`. Se o reconhecimento RPC for perdido
durante a confirmação, a CLI encerra com código diferente de zero com `outcome: "unknown"` e não
tenta novamente automaticamente; inspecione a stack e gere uma nova pré-visualização antes de tomar
outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` concluída atual (uma parada a frio do gateway em que nenhum monitor de infraestrutura ativo está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e exige confirmação independente de inventário além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique cada ID de contêiner retido, horário de início e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A pré-visualização e a confirmação informam `savedStart: null` e `launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo do gateway não autoriza uma migração de SDK, backup ou banco de dados.

### Reinicie com infraestrutura preservada {#restart-with-preserved-infrastructure}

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

A inicialização por preservação verifica novamente a admissão da release e as evidências nativas de
infraestrutura. Ela ignora provisionamento, configuração inicial, migrações, uploads estáticos e
provisionamento de ambiente; qualquer divergência recusa a inicialização. Uma alteração no ambiente de
execução ou no caminho instalado pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de preservação. Uma
inicialização simples ou inicialização automática não pode substituí-la silenciosamente por
reconciliação. O `--infrastructure reconcile` explícito é uma operação de provisionamento, configuração
inicial e migração revisada separadamente. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` significa que as verificações de pré-requisitos foram aprovadas, possivelmente com
criações/downloads planejados; `1` significa que bloqueios foram encontrados; `2` significa que as evidências estão incompletas
ou a requisição falhou. Uma verificação de pré-requisitos bem-sucedida não certifica migrações de banco de
dados nem a inicialização da aplicação. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada de contêineres, alterações de especificação,
saúde, disponibilidade de imagens e volumes nomeados, bind mounts e conflitos de portas no host.
As verificações em hosts remotos de destino permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a configuração carregada pelo
daemon; recarregue-a após editar os arquivos de configuração do projeto.

### Mova uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáveis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações revisadas do host usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos da mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do ambiente de execução e os dados da aplicação após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida da aplicação {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para pausá-lo enquanto o processo continua em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Estes comandos aceitam um argumento `[app]`. Sem uma aplicação informada, eles
operam sobre **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json`
para obter uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Parada + inicialização |
| `omnitron reload [app]` | Recarrega os filhos supervisionados sequencialmente para uma aplicação bootstrap nomeada, interrompendo na primeira falha de filho, mudança de identidade ou tempo limite de integridade de 30 segundos. Aplicações clássicas são reiniciadas. O comando em lote atual aciona uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação já existente usa sua definição de inicialização registrada, inclusive após um recarregamento de projeto. Quando duas stacks compartilham um nome curto, o operador deve selecionar o nome completo. Quando um handle registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela encerra com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atingir todas as aplicações gerenciadas. Essas operações requerem um daemon responsivo. Sempre confirme o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou uma queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão de aplicação em uma stack habilitada. Uma inicialização posterior da stack ou uma recuperação na inicialização do sistema
pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedido como
garantia de que uma porta ou identidade de carga de trabalho permanecerá disponível para substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não é um substituto
para excluir uma aplicação enquanto suas aplicações irmãs permanecem ativas. O
[contrato de owner com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação, seguida de uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, uptime, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Cria um projeto inicial no diretório atual. Substituir uma configuração existente requer confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa requer `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces já existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da aplicação, e duas de suas colunas mostram
informações que um único número não consegue expressar.

Uma entrada de pool — aquela que declara `instances > 1` — executa vários
processos e a linha exibe um de seus PIDs; por isso, também mostra
a contagem ativa de workers: `transform (worker) ×2`. Quando essa contagem
diverge do valor declarado pela topologia, ela aparece como `×1/2` em
amarelo; o `doctor` reporta o mesmo desvio como um achado.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que ela não é
rastreável. Exibir `0` deixaria "nunca reiniciado" e "não contabilizado"
com aparência idêntica.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
e não o da aplicação. Um filho que reiniciou há uma hora em uma aplicação que
está ativa há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores com limites do Console **System**. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o destino, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

Uma inicialização de stack também expõe o resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhum nó ou infraestrutura ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de owner e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para ver detalhes sobre preparação, recuperação de falhas, escopo de sistema e limites de falha do owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanhe os logs em tempo real. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Mostra as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex da mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o handle completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID exclusivo por meio do registro e usa
o mesmo contrato `OmnitronLogs.streamLogs` que o Console. `--node` e `--file`
são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra
a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo de terminal que exibe ao vivo o status por processo, CPU, memória RSS
e contagens de reinicialização. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de integridade do daemon e das aplicações a partir dos indicadores do `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; oferece suporte a `--json` e encerra com código diferente de zero
quando o status geral está degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação do armazenamento
de métricas (`storage.status`). Oferece suporte a `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabela, `databaseBytes` do banco inteiro, tamanhos das relações (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras dos índices de `metrics_samples` usando o perfil local do PostgreSQL do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais em excesso são rejeitados. Uma redefinição exclui permanentemente esse histórico para todas as aplicações no banco PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas enfileiradas ou novas podem aparecer após a redefinição.

Confirme uma única vez com `--review <uuid>` na mesma sessão e escopo em até dois minutos. Falhas de validação anteriores ao início reportam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode substituir uma verificação de aplicação com falha. Sem um
nome de aplicação, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo humano quanto o modo JSON encerram com status 1 quando qualquer verificação estiver degradada ou não saudável;
a saída JSON preserva as verificações individuais e os respectivos motivos.

### `omnitron discover` {#omnitron-discover}

Faz a varredura de contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
ainda não rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita valores de 1 até o
`maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado).
Um pool automático mantém o tamanho inicial declarado como mínimo e usa o
máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera a composição em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado, e o escalonamento automático permanece
ativo. O resultado reporta a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação,
a observação e `lifetime: "until-restart"`. Se uma solicitação enviada expirar ou
tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O owner precisa anunciar `processPoolResize@1`. Um owner mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um owner em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, relatando problemas com a
evidência que os identifica e o comando que os corrige.

Ele lê o banco de dados diretamente, em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de
onde ele veio, portanto esta tabela corresponde à mesma lista usada pela saída:

| Área | O que ele verifica |
| ---- | ------------------ |
| `daemon` | Se ele responde, quão rápido, se foi reiniciado recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que declaram em comparação com as portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, a atualidade de suas sondas nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), suas portas publicadas e contêineres desacoplados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço das tabelas `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para pré-visualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Arquivos-fonte mais recentes que a respectiva saída de build, arquivos-fonte nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se o proxy dele alcança o daemon |
| `logs` | Uma única mensagem dominando os erros do dia; repetição dominando sem que uma única mensagem domine; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo em vez de obtida do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca seja silenciosa |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspeciona volumes montados sob demanda (agrupados por impressão digital de socket, dispositivo e ID do sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara as observações atuais de volumes montados com um snapshot JSON salvo de `--volumes-only` |

O código de saída é `1` quando qualquer achado tem severidade `error`, portanto ele
funciona como um gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não pode ser executada é
relatada separadamente de uma que foi executada e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele, e um
daemon que não responde derruba sete. Sem essa seção, uma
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
examinado". Um gate que lê apenas `ok` não consegue distinguir uma
instalação saudável de uma não examinada.

Esses achados carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual sua verificação teria relatado o achado, ou `prefix.*` quando uma verificação
relata vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar
dele: o daemon se recusa a iniciar com uma configuração que não consegue carregar,
em vez de iniciar sem nenhuma aplicação, portanto esse achado é o que um
`omnitron up` com falha no diretório desse projeto teria informado. A
verificação lê os arquivos em vez de consultar o daemon, porque um
daemon mantendo uma configuração carregada horas atrás não tem como informar que o
arquivo foi editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Pré-visualize ou salve identidades de sistema de arquivos locais à instância (`device` + `inode`) para
reservas opcionais de armazenamento em lote do controlador (inicializáveis via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para direcionar diretamente ao host local nativo. Em um daemon
mestre gerenciado com raízes virtuais configuradas, essas raízes também ativam a
[proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados de uma aplicação — serviços disponibilizados, detalhamento
de memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um único token e ao seu fechamento |
| `--direction <ancestors|descendants|both>` | Direção do fechamento (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando se parecem com JSON; caso contrário,
como strings.

### `omnitron env <app>` {#omnitron-env-app}

Mostra as variáveis de ambiente resolvidas para uma aplicação (após mesclar as
sobrescritas de projeto, stack e por aplicação) com os valores secretos ocultados por padrão. Suporta
`--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Mostra os valores secretos em texto simples (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspeciona papéis em execução, observações do proprietário e processos de aplicação por alias ou UUID exato do nó registrado (passe `--health` para incluir a saúde atual do daemon/aplicação com códigos de falha limitados) |

## Operações de frota {#fleet-operations}

Agrega dados de todos os nós remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Saúde em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |
| `omnitron fleet list` | Lista os membros da frota com a atualidade do heartbeat e revisões ativas de bloqueio de alocação (placement hold) |
| `omnitron fleet drain <member-id> [--apply]` | Pré-visualiza (padrão) ou aplica um bloqueio de alocação no endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove um bloqueio de alocação quando o membro tem um heartbeat recente (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove um bloqueio de alocação em um membro offline e o marca como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica um pool local de assets estáticos publicado anteriormente em relação aos bytes fixados da solicitação e do recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa uma transição direta de sistema Linux sem interromper as cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduz ou inspeciona uma transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para assets de aplicação, consulte [staging e publicação de gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações isoladas por destinatário. Suporta `--json` |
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
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa ou rotaciona atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um único segredo JSON do cofre `{ "user", "password" }` para [verificações de saúde JSON-RPC limitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` conecta-se ao controlador local ativo selecionado,
realiza uma única leitura do cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
os tokens de credencial ASCII imprimíveis (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de staging `0700` `.{name}.pending`,
executa `fsync` no arquivo e no diretório pai e renomeia atomicamente `health.netrc`
para o destino. Ele recusa symlinks, hardlinks, arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando novas
sincronizações até que o operador verifique o encerramento e limpe o staging. Monte o diretório
pai como somente leitura no contêiner, em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu armazenamento de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em execução é o proprietário
das gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração de seus arquivos.

Omita o valor para digitá-lo sem eco em um terminal, ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um único LF ou CRLF final é removido.
Entradas vazias e fontes conflitantes (posicional/`--stdin`) são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos de processo podem expô-los. `secret get` imprime deliberadamente o valor; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de embutir credenciais nos argumentos de comando.
O lease de implantação existente ainda isola essas operações. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar de forma independente
do controlador; um administrador desse host pode lê-la. A saída da migração
usa o ocultador comum de diagnóstico, mas as aplicações ainda devem evitar imprimir
valores secretos por conta própria. Migrações com falha ou interrompidas não são tentadas
novamente de forma automática: inspecione o ledger delas antes de decidir se deve executá-las de novo.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação de etapa única
registrado (verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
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

Você também pode implantar ou reverter uma release compilada diretamente por
meio de `omnitron stack start <project> <stack> --release <id>`. Retornar a uma
release anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para
uma stack local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles encerram
com código de saída diferente de zero sem alterar aplicações, porque seu antigo
caminho por aplicação não conseguia instalar uma versão solicitada nem restaurar
um artefato anterior. As mutações RPC correspondentes também recusam a operação
antes de qualquer alteração no banco de dados ou nos processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Gera um artefato de aplicação sem enviá-lo nem iniciá-lo. Para gerar uma release
com commits de código-fonte, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviço oculto Tor para cada contêiner Tor nesta
máquina, ou restringe a exibição a um único `[project]` e `[stack]`. Oferece
suporte à opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme o `omnitronConfig.infrastructure` de cada
aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração standalone atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou as observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa uma instrução SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após interromper as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`); adicione `--release <id> --ledger <file>` para migrações de release local preparadas com ledgers por programa. Sem `--stack` em um ecossistema standalone, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres pertencentes à configuração atual usando os volumes já existentes. |

Mutações diretas de infraestrutura exigem uma instalação standalone. Para projetos que declaram stacks nomeadas, use o ciclo de vida de projeto e de stack para provisionar ou remover contêineres. Um nó inscrito requer admissão por meio do protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o Docker ID observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline uma definição JSON e seu grafo de dependências |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão analisada sem sobrescrever edições concorrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste uma solicitação revisada e estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua a partir de um checkpoint revisado sem reexecutar trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remotos sem despachar novo trabalho |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua responsabilidade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas ou interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para ver definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual dos objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre os bancos de dados de stack, buckets MinIO declarados, chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista backups com seu ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma passagem `full` |
| `omnitron backup schedules` | Mostra os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma passagem recorrente `all` ou `full`,
configure uma [exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui o
campo `scheduledDatabaseExclusions` carregado e o `excludedDatabases` de cada
passagem. Um `omnitron backup create catalog/dev/cache` manual continua
capturando o banco de dados selecionado.

Use explicitamente o projeto e a stack para backups de recursos. A infraestrutura
mantida enquanto os gravadores da aplicação estão parados continua endereçável.
O daemon verifica a propriedade do contêiner e usa seu ID imutável. O índice de
arquivos de backup registra o projeto, a stack e o bucket; uma restauração
recusa uma origem indisponível em vez de escolher outra stack. Arquivos de backup
legados sem metadados de origem exigem exatamente um destino local elegível.
Arquivos de backup legados de objetos se referem ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem privilégios de administrador. Os clientes da CLI
e do Console compartilham o contrato Netron `OmnitronBackups`;
`createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma passagem `full` relata cada destino de forma independente, incluindo
inventários de buckets não declarados e falhas. Ela abrange os recursos
provisionados no daemon que recebe a solicitação; não contata automaticamente
daemons remotos. O inventário de buckets MinIO vem dos `buckets` declarados na
stack. A captura explícita de artefatos pode indicar outro bucket nesse mesmo
serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup
compartilhado com concorrência limitada. Cada operação possui um diretório
privado de credenciais; as credenciais não aparecem nos argumentos de comando do
host. Um snapshot só é publicado após a transferência e a validação do arquivo de
backup. Alterações de inventário durante a cópia, nomes de objeto não suportados
e nomes que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, e não o histórico
de versões S3, políticas, metadados de objeto ou tags. Uma passagem completa não
é um snapshot atômico entre serviços. Coloque os gravadores em repouso quando a
consistência da aplicação for necessária. A restauração sobrescreve as chaves
arquivadas, deixa as demais chaves intactas e exige um bucket existente. Se a
restauração for interrompida, reconcilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo privado de staging e um único prazo
para o processo local, a compressão, as gravações em arquivo e a publicação. O
limite padrão de transferência de banco de dados é de 30 minutos por dump ou
restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy).
O destino é criado de forma exclusiva; um arquivo existente nunca é sobrescrito.
O conteúdo do arquivo e o diretório que o contém são sincronizados antes que uma
publicação bem-sucedida seja confirmada. Se a publicação ou a indexação não puder
ser confirmada, o destino completo é mantido e o erro informa o arquivo e a
incerteza. Inspecione esse caminho e o índice de backups antes de repetir a
operação.

Os registros `.meta.json` históricos são removidos somente depois que o índice
SQLite confirma de forma durável a mesma identidade e os mesmos metadados. Um erro
de banco de dados, um registro conflitante ou uma falha na remoção do arquivo
mantém a origem para uma tentativa posterior. Isso protege o índice; não verifica
se um arquivo de backup consegue restaurar os dados da aplicação.

Solicitações com falha, capturas parciais e passagens de captura vazias retornam
um código de saída diferente de zero na CLI. As alterações de restauração e de
agendamento exigem uma confirmação positiva. Os comandos de leitura distinguem
dados de diagnóstico ausentes de um índice vazio e ainda mostram as stacks sem
cobertura quando não há backups ou agendamentos. Uma passagem agendada com falha
anterior permanece como um aviso em uma consulta de status que, fora isso, é
bem-sucedida.

`omnitron backup schedules` relata o limite efetivo de transferência de banco de
dados e `databaseFreshness` (`source: 'postgres-index'`, que particiona os bancos
de dados PostgreSQL locais inventariados em `withinSchedule`, `overdue`,
`missing`, `unscheduled`, `excluded` e `unconfirmed`, além de `unreachableStacks`
e `inventoryIncomplete`, também incluídos em `omnitron backup list`) ao lado dos
agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de
diagnóstico. Um limite expirado constitui uma operação com falha, nunca um backup
parcial bem-sucedido. As restaurações do PostgreSQL ignoram arquivos pessoais de
inicialização do `psql` e param no primeiro erro SQL. Nem um erro SQL nem um
timeout revertem instruções já aplicadas ao destino: a restauração não é uma
única transação. Mantenha os gravadores parados e inspecione o destino antes de
decidir se deseja restaurar novamente ou recuperar de outra forma.

O encerramento de um cliente Docker local não prova que o comando dentro do
contêiner parou. O pipeline relata uma limpeza não resolvida em vez de afirmar
que houve encerramento. O limite de banco de dados se aplica a cada dump ou
restauração PostgreSQL neste daemon; as transferências S3 e os arquivos de backup
Tor têm limites separados. Sobrescritas por banco de dados e o encerramento
verificado de execução via exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos disponibilizam o
contrato existente de operações `OmnitronBackups`. Eles usam os mesmos recibos
que o controlador; não há um registro separado de jobs na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista as tentativas de backup e restauração não
concluídas. Com um UUID completo, o comando lê essa tentativa, incluindo seu
histórico terminal. A inspeção é somente leitura. O cancelamento e a reconciliação
exigem privilégios de administrador e a revisão exata que foi inspecionada. Uma
revisão desatualizada falha sem buscar uma revisão mais recente nem repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou uma restauração.
`cancel` solicita ao proprietário que interrompa essa tentativa e aguarda sua
confirmação dentro de um limite de tempo. Uma reconciliação bem-sucedida pode
retornar um backup **com falha**: isso significa que a parada da execução foi
confirmada, não que um arquivo de backup foi criado. Um resultado não concluído
ou desconhecido retorna um código de saída diferente de zero e
`BACKUP_OUTCOME_UNCONFIRMED`, com o recibo completo no erro JSON. Uma tentativa não
revisada mantém sua reserva sobre o recurso. Nenhum dos comandos promove um
arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não
foi confirmada.

Em um backend compilado com `982499fb`, uma transferência expirada de banco de
dados traz o código `BACKUP_DEADLINE_EXCEEDED`. Leia o campo `state` antes de
agir. Um recibo `failed` confirma que a execução foi encerrada. Um recibo
`unknown` significa que o prazo expirou e a execução ainda precisa de
reconciliação. O UUID da operação vincula o recibo ao diagnóstico do daemon com a
fase de transferência e a contagem de bytes do arquivo de backup. Em compilações
anteriores, consulte a passagem agendada correspondente ou o erro do daemon
quando um recibo relatar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor
não consegue determinar o resultado de um backup de banco de dados, um
administrador pode usar `omnitron backup acknowledge` para permitir um novo backup
sem afirmar que o anterior foi concluído com sucesso, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o timestamp e a revisão
inspecionada no recibo original. Seu estado permanece `unknown`; não há evidência
de conclusão nem arquivo de backup certificado. Arquivos de backup existentes e
arquivos de staging não resolvidos permanecem intactos. O ID da operação antiga
não pode ser executado novamente. Um **novo** ID de backup pode reservar o banco
de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem
bloqueados até que a reconciliação nativa confirme que a execução antiga parou ou
está ausente. O controlador recusa a revisão enquanto ainda detém a tentativa ou
está preparando uma transferência de runtime. `backup operations` continua
exibindo as tentativas desconhecidas já revisadas.

Um status de saída zero confirma apenas que a revisão foi efetivada. Após uma
resposta interrompida, inspecione o recibo original em vez de repetir a decisão
com uma revisão mais recente. O cancelamento e a reconciliação mantêm suas
próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de
operações. Isso exige que todos os serviços gerenciados sejam parados pelo ciclo
de vida normal, o desligamento limpo do proprietário registrado com evidência
nativa de processo, e um runtime selecionado que ofereça suporte à revisão de
backups. O comando **não** para os serviços por conta própria. Prepare a janela de
manutenção e o rollback antes de seguir esse caminho; o comando online normal não
exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição de
backend e a recuperação recusam um controlador que não consiga preservar esse
histórico e a restrição de restauração. O rollback deve manter um backend
compatível, mesmo que as versões da aplicação ou o proprietário da execução
retornem às suas versões anteriores. Trata-se de uma decisão de admissão, não de
um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são
executados enquanto o daemon está inativo. Capturas ativas, restaurações e a
retenção agendada bloqueiam a transferência de backend. A preparação pausa a
admissão de agendamentos, e uma transferência abortada reativa os agendamentos
persistidos.

O Omnitron 0.4.9 também aplica isolamento (fencing) a toda operação explícita de
`OmnitronBackups.deleteBackup`. A remoção de arquivos de backup é assíncrona,
portanto a exclusão de arquivos grandes não interrompe RPCs nem heartbeats. A
restauração e a exclusão de um mesmo arquivo de backup são serializadas; arquivos
de backup independentes permanecem independentes. Uma exclusão só é confirmada
depois que seus arquivos e sua entrada no índice são removidos. Em caso de falha,
inspecione o ID informado antes de tentar novamente: os arquivos podem já estar
ausentes enquanto o índice preserva a limpeza não concluída. A listagem nunca
conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista os pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas ou virtuais para operações de frota e
implantações remotas. Diferentemente de `remote daemons` — os nós são alvos
SSH que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; apenas administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker registrado. Requer administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não possui nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Keep stored key** (manter chave armazenada) para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja informado. Ele compara as amostras
retidas na origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a comprovação somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` usa `1` como padrão e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma confirmação com falha, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem precisa suportar o protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como uma operação nula (no-op). Para um nó mais antigo com lacunas, prepare uma
atualização compatível ou um worker de manutenção revisado; o comando não executa
código SSH silenciosamente. Consulte [reconciliação histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obrigatória | Padrão |
| ---- | ----------- | ------ |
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
Um pipe é lido até o EOF; um único LF/CRLF final é removido, enquanto os espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são passados como argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó já configurado com autenticação por chave recebe uma
frase secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do Console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado e o endereço publicado do contêiner |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. A inicialização usa
o socket local de administrador do daemon em execução, bem como suas portas configuradas e sua
política de publicação. A consulta de status e a parada inspecionam o Docker de forma independente, de modo que um
backend com falha não impede a parada do seu Console. Uma atualização de runtime revisada e ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos suportam a flag global `--json`. A saída do build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. O comando de inicialização informa os campos observados
`running`, `healthy`, `port`, `url` e `autoStart`; o de parada informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não havia configuração salva do daemon para
atualizar. O comando de abertura aguarda o inicializador do navegador do sistema e informa `browserOpened`
e se precisou iniciar o Console antes.

Erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado
aplicado não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.

## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP stdio para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Saúde e estatísticas do índice da base de conhecimento |
| `omnitron kb query <question>` | Testa uma consulta na base de conhecimento |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (erro de RPC, erro de configuração, gate com falha ou bloqueador) |
| `2`  | Daemon inacessível, `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify` ou evidências incompletas em `stack diagnose` / `release status` |
| `3`  | Falha de autorização |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de
CI ou de agentes.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — filtre o acompanhamento contínuo por um
  padrão específico.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita inicializações duplas acidentais.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca faça parse da
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir dos commits do projeto e do
runtime. Consulte [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado das suas últimas implantações registradas.
`--json` carrega as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos, do bootstrap e da build do framework reportada de cada stack.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O SHA-256 e a contagem de bytes
do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por restrições de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` fazem a inspeção. `--remove` exige o ID da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê a trava de manutenção do gateway por padrão. `on --minutes 15` define uma trava por tempo limitado; `off` a libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação indicada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista os commits, arquiteturas, versões do Node e digests do catálogo. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano depois que todos os nós forem qualificados. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhar. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Veja [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo local do custodiante via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos de infraestrutura legados. Veja [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um workspace de projeto ou sala de planejamento. Veja [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões mantidas. Uma árvore de trabalho com alterações pendentes exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers`
realiza um censo, `--leftovers rehearse` simula a remoção em transações
revertidas e `--leftovers apply` solicita a remoção efetiva. Inspecione o censo
e a política do projeto antes de aplicar a limpeza.

Os recibos de planos da frota expõem as `backupOperations` de cada destino. A CLI
e o Console mostram seus IDs, revisões e recursos antes da aplicação do plano.
Os arquivos concluídos permanecem disponíveis. Uma tentativa finalizada não
precisa de cancelamento; tentativas ativas alteradas ou novas exigem uma nova
revisão. O rollback automático não tem permissão para cancelar backups iniciados
após o planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita que o nó selecionado recupere
a ativação de um bundle a partir do seu recibo. Use o recibo produzido pela
operação correspondente; a recuperação não é uma nova release nem um comando
para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress de propriedade do host de forma
independente das stacks de aplicação. As operações orientadas por manifesto usam
`expectedGeneration` para verificações compare-and-swap, garantindo que um plano
desatualizado não sobrescreva um estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparação (staging) imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de symlink + confirmação de loopback (suporta `preparedOwnerRevision` e `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant ingresse
- `omnitron --json infra ingress recover` — reconcilia um journal de publicação ou takeover interrompido

Veja [Ingress público de propriedade do host](./infrastructure.md#host-owned-public-ingress) para esquemas de manifesto e pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas
locations de cada rota. Valide e aplique antes de alterar seus serviços ou
montagens estáticas. O HTTPS retorna `503`, `Retry-After: 60` e
`Cache-Control: no-store`; outros proprietários mantêm suas rotas. Guarde a
geração anterior e a revisão do proprietário de manutenção para
`infra ingress restore`. Libere o tráfego somente depois que as verificações
privadas de prontidão forem aprovadas. Restaurar o ingress altera o roteamento,
e não os processos nem os dados da aplicação. A manutenção persiste entre
reinicializações do daemon até uma publicação ou restauração explícita.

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

Veja [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de papel. Veja [Workspace SSH](./terminal.md) para fixação de chaves de host (pins) verificadas de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o registro revisado no host de comissionamento offline. Informe `--key-file` e `--output` para gravar o registro público assinado. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo por meio do Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal próprio |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos suportam `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` testa o par de nós. Veja [Workspace de arquivos](./files.md) para flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui um `stopOperation` durável com
confirmação por nó. Uma resposta perdida fica não confirmada, e a CLI encerra
com erro até que todos os nós obrigatórios confirmem a parada. Veja
[paradas confirmadas de stack](./projects.md#confirmed-stack-stops) para novas
tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC alvo
  de cada comando da CLI
- [Console](./console.md) — o equivalente em interface gráfica (GUI)
