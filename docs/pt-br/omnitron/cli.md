---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia do operador correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem rodar
sem um daemon em execução.

Use `omnitron <group> <command> --help` para consultar as opções da sua instalação. Esta página acompanha a [revisão do código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o incluído em um pacote publicado.

## Verificar um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde consultar |
| --- | --- |
| Qual código emitiu a requisição? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma requisição remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode manter os outros papéis em um build anterior. |
| A observação está atualizada? | Confira **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que uma aplicação em execução não tem PID? | Um grupo pode reunir uma série de processos. Amplie a largura do terminal e consulte as linhas de processo recuadas para conferir os nomes, estados e PIDs. Um traço indica que nenhum PID foi informado para aquela linha. |
| A aplicação está pronta para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e o release. Um processo online ainda pode estar aguardando uma dependência. |

Pares mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um instantâneo e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre as observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, junto
com as evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um tempo limite esgotado deixa a stack intacta.

Se algum pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir pela inicialização. Para uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente | Efeito |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | JSON legível por máquina; suprime indicadores de progresso e estilização |
| `--version` | Exibe a versão da CLI |
| `--help` | Ajuda por comando |

Comandos com suporte a `--json` retornam um único resultado `{ "ok": true, "data": ... }`
em stdout; erros usam `{ "ok": false, "error": ... }` em stderr. A saída legível por máquina
é um contrato explícito de ação. Comandos sem suporte rejeitam a flag **antes de
carregar ou executar sua ação**, com saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua saída
e drenam stdout e stderr antes de encerrar, de modo que exportações grandes de logs
permaneçam completas quando redirecionadas por pipe para outro processo. Confira tanto o
resultado JSON quanto o código de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| --- | --- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais de runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisão pelo sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de aplicações e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [staging do gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segredos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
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

`omnitron topology refresh <project> [stack]` captura explicitamente declarações de
dependência de bootstrap no SQLite privado sem iniciar aplicações. Exige permissão de admin,
usa processos leitores separados e limitados e retorna falhas por aplicação, preservando
os últimos metadados bem-sucedidos. As leituras do grafo permanecem disponíveis para
visualizadores. Atualize após recompilar aplicações ou dependências; inspecione horários
de origem/captura e avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade independente.
O administrador pode capturá-las enquanto o release anterior está em execução. Consulte
[preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e
observado. `export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` valida esse rascunho; `apply <project> <stack> <plan-id>`
aceita esse alvo. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` gera uma prévia, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` encerra com código 2 quando a integridade é
desconhecida ou divergente. `up` e `down` diretos exigem uma instalação autônoma. Para uma alteração de esquema em um controlador em cluster, use o fluxo de trabalho revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` valida um candidato
e o artefato de rollback. Sem `--check`, ele substitui apenas um backend em modo
residente. `backend abort <checkpoint>` cancela a preparação antes da
desativação; `backend recover <checkpoint>` recusa-se a assumir o lugar de um
backend ativo não relacionado; ele pode reconciliar um sucessor verificado
quando a publicação da seleção de inicialização foi interrompida.
Informe `--check` (`omnitron --json backend recover <checkpoint> --check`) para
uma inspeção somente leitura de uma ativação interrompida enquanto a API pública
do backend está indisponível; `--check` nunca concede controle, grava recibos
nem inicia um backend.
Para uma instalação gerenciada de usuário no macOS cuja fonte preparada
restaurada publicou um certificado de prontidão e depois foi encerrada sob
retenção `unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e
`omnitron --json backend recover --certified-source --review <sha256>`
para autorizar a continuação na mesma release sem combinar a operação com um
argumento de checkpoint ou outras flags de recuperação. Passar `--review` com um
checkpoint posicional é rejeitado para que uma inspeção não execute uma
recuperação acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation --json` informa a seleção de inicialização e a ativação inacabada. `omnitron backend select <sha256>` seleciona uma release instalada apenas enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`, que confirma a seleção após a prontidão e preserva o rollback. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador segue a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza o inicializador de forma atômica sob o bloqueio de instalação. O comando não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar uma reinicialização do proprietário, instale o candidato e, em seguida, execute a CLI dele contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as releases atual e proposta, além do escopo de migração. Você pode executar essa verificação enquanto as aplicações estão online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário tiverem parado. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas releases. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário ativo. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no
controlador e no guardião. `backend upgrade <sealed-dist> --check --json` informa
o controlador revisado, o digest da configuração e as tentativas exatas de
backup. A aplicação pode cancelar apenas essas tentativas pertencentes a ele por
meio das revisões do journal. O candidato ainda valida o checkpoint congelado
antes da desativação; a revisão não publica um certificado de recuperação.
Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização avulsa realiza uma nova admissão nesse próprio comando; um
`--check` separado é apenas uma inspeção, não uma aprovação persistente. Planos
de frota e local-sync mantêm sua autoridade revisada entre chamadas.

Para serviços independentes com suporte, `omnitron backend guardian prepare <sealed-runtime>` registra um plano privado de transição. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano mantendo o proprietário de execução e os processos de aplicação. A release existente do backend é restaurada sob o guardião atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados master e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após um rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige esse plano exato aplicado para uma atualização ou rollback entre suas duas releases seladas. Pontes legadas, definições alteradas, bancos de dados estranhos à instalação e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão master já aplicada. Ele verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações master e de nó que o alvo do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada de proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend informa esses dados.

### Recuperação após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicação
ativos. Um novo proprietário não pode adotar os handles nativos desses
processos, e a inicialização comum recusa um recibo de encerramento anormal do
mesmo boot. Preserve as evidências da falha e prepare uma drenagem e um rollback
específicos do nó antes de parar as aplicações sobreviventes.

No macOS com launchd ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Informe todos os PIDs registrados antes da falha — de aplicações,
workers e processos descendentes — como uma lista separada por vírgulas,
incluindo processos que não sejam Node. O plano vincula os ciclos de vida dos
processos, o boot do host, os serviços configurados, o journal do controlador e
o recibo de encerramento anormal do proprietário. O Linux também registra os
cgroups configurados; o macOS registra o domínio do launchd, a sessão nativa de
boot, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para
serviços e não envia sinais às aplicações. Planos alterados ou legados sem selo
exigem uma nova preparação.

Após a drenagem aprovada separadamente,
`omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que as
identidades antigas do proprietário estejam encerradas, ambos os serviços
configurados estejam parados, os grupos de propriedade observados estejam
vazios, cada ciclo de vida registrado tenha terminado e os sockets de execução
estejam ausentes do kernel. Observações desconhecidas ou incompletas, bem como
alterações na configuração, no journal, na sessão de boot ou no plano, recusam a
recuperação. Apenas um socket do proprietário comprovadamente obsoleto pode ser
removido. O recibo original de encerramento anormal é arquivado; ele nunca é
alterado para declarar um encerramento limpo.

No macOS, essa comprovação cobre as identidades fornecidas, os descendentes
observados e os grupos de processos retidos. Usuários comuns do launchd não têm
contenção equivalente a cgroups: um processo já desvinculado e transferido para
outro processo pai que nunca foi registrado nesse grupo não pode ser descoberto
de forma confiável. Inclua descendentes registrados de forma independente e
audite a drenagem; não trate uma busca vazia por nome de processo como
evidência. Todas as observações nativas com `ps`, `launchctl`, `sysctl` e `lsof`
precisam ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhado com a
inspeção do ciclo de vida de processos. O texto histórico de `kern.boottime`
pode sofrer desvios enquanto o mesmo kernel continua em execução; um timestamp
alterado nunca comprova uma reinicialização. Um recibo legado de encerramento
anormal exige reconciliação explícita mesmo quando seu texto difere. Um novo
plano vincula o UUID atual enquanto preserva o recibo original completo e seu
hash. Planos antigos baseados no texto do horário de boot precisam ser
preparados novamente. Recibos legados genuinamente limpos permanecem elegíveis
para a inicialização normal. Identidades legadas ou malformadas do gravador de
logs permanecem não confirmadas enquanto o respectivo PID estiver ativo; os
diagnósticos explicam a incerteza, e a recuperação só prossegue depois que o
encerramento nativo for comprovado.

Um proprietário substituto compatível consome a confirmação uma única vez sob
um bloqueio do kernel antes de iniciar as aplicações. O Linux usa `flock`; o
macOS usa o `lockf` nativo. O Node mantém o descritor de arquivo bloqueado
depois que o auxiliar é encerrado; o encerramento do processo o libera sem
excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro
durável de consumo também impede a reutilização quando a publicação final da
confirmação falha. Esses registros privados protegem contra condições de corrida
acidentais e recuperações interrompidas; eles não são atestações contra outro
processo com o mesmo UID no sistema de arquivos.

Uma inicialização malsucedida exige um novo plano e novas evidências nativas. Um
runtime mais antigo sem esse contrato de recuperação só pode ser restaurado
depois que um substituto concluir um encerramento genuinamente limpo. Não prometa
um rollback incondicional para o binário antigo após outra falha do
proprietário. A adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações do runtime local {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos.
`omnitron runtime update` é responsável por uma transição revisada da supervisão
local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Revalida e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em serviço totalmente observado sem parar, iniciar ou reexecutar uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do encerramento ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update reserve <directory>` | Registra um workspace temporário de build sob a trava local de limpeza antes do build |
| `omnitron runtime update discard <directory>` | Libera e remove um workspace temporário de build registrado quando ele não for mais necessário |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados
por nova linha em stderr durante `omnitron --json runtime update`. Para um escopo
de desenvolvimento inalterado em um checkout limpo do Omnitron,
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

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a
atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de
recuperação antes de aplicar a atualização.
`pnpm exec xec update local-sync --review <digest>` executa a transição e pode
reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver atendendo ao estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa
`pnpm exec xec update local-sync --review <digest> --rollback`. O diretório de
cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor Node nativo; um checkout alterado
exige uma nova preparação. No checkout de desenvolvimento, ele também descobre o
build local de release concluído para exatamente esse commit, plataforma,
arquitetura e versão do Node. Os bytes são verificados localmente antes do uso,
sem outro build, cópia de arquivo compactado ou requisição de CI. Um artefato
selecionado inválido falha na verificação em vez de recorrer silenciosamente a
um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host mantém, para o alvo
verificado, a prova de sistema de arquivos local ao processo. A reutilização
verifica a identidade, as permissões, a propriedade e o horário de alteração de
cada entrada sem reler o mesmo conteúdo. Um arquivo, link ou manifesto alterado
invalida essa prova; restaurar os bytes antigos não consegue reativá-la. Um novo
processo ou uma cópia distinta realiza a verificação de forma independente. Um
caminho serializado e um SHA-256 nunca autorizam pular a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação
sincroniza em disco até 16 arquivos regulares juntos e, em seguida, os
diretórios após seus descendentes. Cada fase aguarda a conclusão da E/S admitida
antes de retornar uma falha, e a instalação só publica após o sucesso da
verificação e da durabilidade. Esses limites reduzem o trabalho serial sem
alterar a admissão de backup, de estado ativo ou de rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna
o recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado libera o diretório
temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a
limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e eventuais erros. Após uma
interrupção, execute `pnpm exec xec update local-cleanup` para retomar. O worker
verifica a identidade do diretório e a trava de build antes da remoção. O
runtime instalado e o recibo de atualização permanecem disponíveis durante toda
a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano
lista exatamente as tentativas de backup de propriedade local que a aplicação da
atualização pode cancelar. Restaurações, resultados desconhecidos e operações
sem propriedade local confirmada continuam bloqueando a admissão; eles nunca são
tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o piso de aceitação até a
verificação final. Em `apply`, uma piora na saúde é recusada antes da admissão
ou de alterações de processo; o plano revisado não é substituído por uma linha
de base mais fraca. A melhoria isolada preserva o digest. Outras alterações,
incluindo geração da aplicação, configuração, papéis e infraestrutura, ainda
exigem as verificações existentes. Isso não torna uma rotação de worker
compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização mantém seu digest completo de integridade.
A comparação da sua intenção de reinicialização exclui apenas os timestamps
`loadedAt` do projeto, de modo que recarregar definições idênticas não invalida
um plano. Configuração, ordem de inicialização, ambiente, seleções de release e
identidades de owner e inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de
código-fonte, definições de inicialização mantidas, Console e contêineres
nativos sob um único prazo de 15 minutos. Uma observação explicitamente pendente
de inicialização ou prontidão pode se estabilizar dentro desse limite de tempo.
Intenção alterada ou propriedade externa causa recusa imediata. Uma leitura
perdida ou observação expirada registra `recovery-required` sem desativar
automaticamente um candidato possivelmente saudável. Inspecione o recibo e
reconcilie o estado completo em serviço ou solicite recuperação; nenhuma das duas
operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o tempo limite expirado em
`details.timeoutMs`. Quando um subsistema forneceu uma observação pendente,
`details.lastObservation` identifica seu estágio, motivo e qualquer PID
reportado. O mesmo motivo aparece em `receipt.error` quando você inspeciona a
atualização offline. Uma observação de `console` pode identificar uma publicação
pendente do Console. Uma observação de `applications` pode nomear a aplicação
que aguarda uma nova geração de processo.

Aplicar o digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão atendendo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra
quando a alocação começou e terminou em `consoleAllocation.target`. Assim que o
Console antigo libera seu endereço, o controlador inicia esse mesmo contêiner e
lê seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada
com base no ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada
do serviço enquanto o contêiner nginx original ainda mantém o nome e a porta do
Console. Nesse caso, a atualização relata `The canonical Console belongs to another allocation` e retém a inicialização das aplicações. O mesmo erro pode
bloquear a recuperação nesse build. Inspecione o ID original em
`plan.consolePublication.containerId`, o recibo de alocação e o build atendido
via HTTP antes de agendar uma recuperação assistida pelo operador. Preserve o
contêiner existente e sua configuração até que a identidade em atendimento seja
estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner mantém o nome
público após o encerramento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o
Docker perder a resposta, a recuperação observa esse ID usando o mesmo recibo de
desativação. Um contêiner diferente associado ao nome público bloqueia a
operação. Revalidar uma alocação pronta preserva o instante em que ela ficou
pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não
concluídas listadas no plano. Uma tentativa já concluída é observada sem ser
reexecutada. Em seguida, o controlador exige um certificado de recuperação
atualizado e intenção de reinicialização inalterada antes de parar qualquer
processo. Uma nova tentativa de backup ou revisão ativa alterada exige uma nova
revisão. O controlador em serviço anuncia `runtimeRestartAdmissionProtocol: 1`
para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo
recibo nativo de atualização antes de restaurar os agendamentos e admitir
efeitos de backup. Os agendamentos salvos são retomados depois que `accepted`,
`rolled-back` ou `aborted` é persistido, mesmo que a resposta da CLI tenha sido
perdida. Enquanto a pausa estiver ativa, um único observador com escopo definido
revalida o recibo após um segundo. Ele nunca limpa reivindicações de backup
desconhecidas nem reescreve os agendamentos do operador.
`omnitron backup schedules` relata a pausa; seu campo JSON `admission` inclui o
digest/fase da atualização ou um motivo `unconfirmed` se a evidência estiver
ausente ou inválida.

Se a admissão falhar antes do encerramento, a atualização libera sua própria
pausa e registra `aborted`; as aplicações continuam sem uma reinicialização de
rollback. A perda da confirmação de liberação deixa `draining` no recibo.
Recuperar essa fase apenas libera a admissão do mesmo plano, sem parar nem
restaurar aplicações. `omnitron backend status` continua relatando todas as
atividades e bloqueios de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de
stacks, a menos que cada stack já possua a revisão exata salva de preservação de
infraestrutura. Instalar um novo candidato não adiciona essa capacidade ao
runtime anterior. Para uma instalação mais antiga, verifique primeiro uma
transição apenas do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Depois que
essa transição for revisada e ativada, prepare `local-sync` novamente. A etapa
apenas do backend preserva o owner e as aplicações; o plano local subsequente
cobre a reinicialização delas e mantém o backend atualizado para rollback do
owner. Consulte [transferência do backend](./backend-handoff.md) para ver seu
escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`,
`inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` ou `runtimeDigestRecord` de
`@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` retorna uma
verificação `assertUnchanged()` para um snapshot verificado do sistema de
arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a prova; ela não é
uma autorização durável para executar ou ativar.

## Rastreie uma implantação {#trace-a-deployment}

Abra **Projetos → Implantações** e selecione a stack de destino. Compare o ID da release e o destinatário com a operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicativos revisado nessa cópia privada. |
| Testar um retorno após escritas | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueios antes de interromper qualquer coisa. |

### Recupere uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Apenas a ausência de resposta não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Forneça o `--release`, o digest `--manifest` e o `--node-id` originais. Isso verifica os aplicativos em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` mostra uma prévia dos aplicativos ignorados após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecione uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Mantenha a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador inativo e o seu lease. Encerre apenas o lease revisado na instância inscrita. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha o recibo dessa etapa junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente o arquivo
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer diretório
ancestral.

| Opção                        | Efeito                                                                |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                           |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground`           | Executa o daemon conectado ao terminal ou supervisor                  |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                     |
| `--no-watch`                 | Desabilita o monitoramento de arquivos em todo o daemon               |
| `--master`                   | Primeira execução: configura como master em um cluster                |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço opcional do master  |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do Console            |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, e não ao manipulador de saída da CLI. O processo continua atendendo a chamadas RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outro `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra de forma graciosa todos os projetos gerenciados, stacks e
contêineres de infraestrutura pertencentes a esta instalação autônoma. Oferece suporte à
opção global `--json` e sai com código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada do builder, os jobs ativos e na fila, além do suporte à publicação em armazenamento compartilhado. Oferece suporte a `--json` para gates de CI ou pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Oferece suporte a `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro.
Passe `--follow` para observar as transições de fase até o job chegar a um estado final; oferece suporte a
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução pelo ID, sem interferir nos slots ocupados por
outros projetos. Oferece suporte a `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura do diálogo de implantação do Console. Oferece suporte a `--json` e
sai com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa uma reinicialização de aplicativo no mesmo owner e nos contêineres retidos |
| `--prepared <digest>` | Reverifica uma origem de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para escritas no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicativo qualificada |
| `--first-write` | Inspeciona aplicativos supervisionados e a admissão de primeira escrita para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física nativa fechada durante a inspeção de primeira escrita |

### `omnitron ping` {#omnitron-ping}

Testa se o daemon responde em seu socket. O código de saída `0` indica que ele está acessível;
um código diferente de zero indica que o daemon está parado ou inacessível. Oferece suporte a `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo do daemon local quando `omnitron down` não responde. Não
executa a drenagem graciosa dos aplicativos; inspecione os processos em execução e os recibos
do owner em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém os aplicativos em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também é dono dos processos dos aplicativos, de modo que sua
falha pode interrompê-los. A supervisão do sistema operacional e a supervisão de aplicativos têm
responsabilidades distintas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige que o backend e o owner estejam parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço do owner e do backend sem interromper processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e mantém o predecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. Instalar e iniciar exigem a revisão exata. |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Indica se o sistema operacional está supervisionando o serviço e o que ele informa |

Por padrão, a preparação atribui ambas as funções ao runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash do owner, o hash do backend selecionado e o escopo de serviço após o
encerramento revisado. Repita `service install --prepare` com os serviços parados para revisar diferentes
funções instaladas. O plano salvo ainda precisa pertencer à mesma instância, ao mesmo diretório
de execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente como está, incluindo segredos ausentes do shell atual. Registros salvos inválidos
impedem a preparação. A instalação mantém a correspondência estrita de funções sob o bloqueio
de operação de runtime e exige processos parados e serviços nativos em repouso; apenas um
PID ausente não é suficiente. Ela não interrompe serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| ---------- | ------------------------------- | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` continuam mantendo
seu significado. Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha inesperada ou um `SIGKILL` sai de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o `down` de
você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que o `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam se
vincular ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte
atualiza seus contextos existentes do esbuild antes da inicialização. Uma instalação de pacotes reparada é
resolvida novamente mesmo quando os arquivos-fonte da aplicação não mudaram. A CLI e o RPC
informam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com falha ou
em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` habilita a atualização das aplicações locais monitoradas; `--reuse-only <digest>` reutiliza um build verificado sem recompilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada na infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>]` | Verifica as importações e exibe a origem ativa. Para uma stack, compara suas saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. Aceita `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para preservá-lo enquanto os consumidores estiverem atendendo requisições. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização de SDK registrada em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada do SDK congelado de registro com artefatos de rollback explícitos |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK versionados no repositório e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes preservados do SDK e os vínculos de dependências sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção de desenvolvimento é local à máquina.
O observador é executado em primeiro plano pelo `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após o encerramento.

`recover` exige uma transição preservada com propriedade de arquivos verificada e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local indicada. Ele
se recusa a sobrescrever edições não relacionadas ou saídas cuja propriedade não tenha sido registrada
antes de um build interrompido ou de uma instalação interrompida. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele informa um build atualizado apenas
quando eles correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` recompile; a inspeção
nunca instala, compila nem reinicia aplicações.

O monitoramento do SDK usa o Xec Loader para observar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento sem suporte ou sem limite produzem um erro explícito. Salvamentos atômicos são detectados, as alterações são agrupadas e as edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um loop de recompilação. O cancelamento fecha os observadores e aguarda a finalização do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origem; a flag opcional `--registration` preserva um namespace anterior |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; aceita `--json` global |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e informa seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks limitam as implantações e
a infraestrutura a um subconjunto dos aplicativos do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por aplicativo dentro da stack (e espera opcional de confirmação de implantação remota) |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e aplicativo, incluindo o ID da operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pré-visualização ou confirmação por administrador de [observações de contêineres preservados](#revalidate-local). Mantém os aplicativos parados ou em execução conforme encontrados. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pré-visualização ou confirmação por administrador de uma [recarga local de Lua do gateway](#reload-local-gateway) em uma stack local de working tree em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisa uma alteração local do gateway após uma inicialização a frio sem iniciar aplicativos.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, verifica a admissão do destino e prepara os arquivos compactados em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita se torna a seleção local durável. Inicializações posteriores a reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir do código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós em uma parada de cluster confirmada. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeciona cada destino com `--dry-run`. O padrão interrompe os aplicativos e contêineres, mantendo os volumes. Adicione `--keep-infrastructure` para interromper os aplicativos preservando os contêineres e a propriedade. Use o mesmo modo e digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes de runtime (contêineres, portas) |

Uma parada de manutenção exclusiva de aplicativos também desativa a retomada automática dos aplicativos
e preserva a release selecionada. Uma reinicialização do backend ou do proprietário não a inicia
novamente; use um `stack start` explícito. Ambos os modos de parada compartilham as mesmas permissões,
revisão, barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber uma alternativa destrutiva.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração
observada tiver mudado, um administrador pode revisar as evidências no
backend em execução. Isso exige uma stack local registrada que detenha a
propriedade de sua infraestrutura, uma alocação retida e uma aprovação de
inicialização com preservação já existente.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na
pré-visualização. Inspecione `data.launch` antes de decidir se deseja confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas
inicia aplicativos, provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de working tree em execução, de propriedade independente e
com um contêiner de gateway preservado, um administrador pode revisar e recarregar
um único arquivo `lua/*.lua` existente (modo `0644`) alterado entre dois
commits Git distintos de 40 caracteres, sem parar os aplicativos nem substituir o
contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A pré-visualização lê ambos os commits a partir dos objetos Git locais, verifica
se HEAD, o índice Git e os arquivos montados em execução correspondem a `--to`,
valida as quatro montagens somente leitura do gateway (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) e retorna
`operation: "reload"` (ou `"adopt"` quando uma recarga confirmada anteriormente
espera apenas pela reconciliação do monitor), junto com um `digest` SHA-256 de 64
caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de intenção
em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um único sinal
`HUP`, espera até que workers substitutos assumam sob o mesmo master e renova a
aprovação de inicialização salva somente quando `launch` for `renew`. Se o
reconhecimento RPC for perdido durante a confirmação, a CLI encerra com código
diferente de zero com `outcome: "unknown"` e não tenta novamente de forma
automática; inspecione a stack e faça uma nova pré-visualização antes de tomar
outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada atual concluída com `--keep-infrastructure` (uma parada a frio do gateway em que nenhum monitor ativo de infraestrutura está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e exige confirmação independente de inventário, além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique cada ID de contêiner retido, horário de inicialização e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A pré-visualização e a confirmação informam `savedStart: null` e `launch: "separate-review-required"`. Os aplicativos permanecem parados. O recibo do gateway não autoriza um SDK, um backup ou uma migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização com preservação antes de
executá-la:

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
inicial, migrações, uploads estáticos e provisionamento de ambiente; uma
divergência recusa a inicialização. Uma alteração de runtime ou no caminho
instalado pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização simples ou automática não pode substituí-la
silenciosamente por reconciliação. `--infrastructure reconcile` explícito é uma
operação revisada separadamente de provisionamento, configuração inicial e
migração. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver o limite de responsabilidade.

Antes da primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` significa que as verificações de pré-requisitos
passaram, possivelmente com criações/downloads planejados; `1` significa que
foram encontrados bloqueadores; `2` significa que as evidências estão incompletas
ou que a solicitação falhou. Uma verificação de pré-requisitos bem-sucedida não
certifica migrações de banco de dados nem inicialização dos aplicativos. Nenhum
provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada dos contêineres,
alterações de especificação, saúde, disponibilidade de imagens e volumes
nomeados, bind mounts e conflitos de porta no host. As verificações de host de
destino remoto permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a
configuração carregada pelo daemon; recarregue-a após editar os arquivos de
configuração do projeto.

### Deslocar uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações revisadas do host usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços da mainnet do Monero emitidos em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do runtime e os dados dos aplicativos após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida da aplicação {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro, `omnitron watch suspend <app>` para pausá-lo enquanto o processo estiver em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem uma aplicação especificada, eles
operam sobre **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json`
para uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega uma aplicação supervisionada nomeada, um processo filho por vez. Aplicações clássicas são reiniciadas. O comando atual em lote aciona uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após o recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado estiver ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela é encerrada com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Confirme sempre o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão da aplicação em uma stack habilitada. Uma inicialização posterior da stack ou recuperação de boot
pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedida como
garantia de que uma porta ou identidade de carga de trabalho permaneça disponível para uma substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não é um substituto
para excluir uma única aplicação enquanto suas irmãs permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível mais baixo, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [modelo inicial de projeto](./projects.md#choose-a-project). Para workspaces existentes, siga o [passo a passo de registro](./projects.md#bring-an-existing-project).

**Lendo as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da aplicação, e duas de suas colunas mostram
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe um de seus PIDs; por isso, ela também exibe
a contagem ativa de workers: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela é exibida como `×1/2` em
amarelo; `doctor` relata essa mesma divergência como um achado.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é um
processo filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que isso não é
rastreado. `0` faria com que "nunca reiniciado" e "não contabilizado"
parecessem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
não o da aplicação. Um processo filho reiniciado há uma hora em uma aplicação que
está no ar há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores delimitados do Console **System**. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, o tempo da coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host adiantado demais. O JSON ainda contém todas as medições bem-sucedidas.

Uma inicialização de stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações relatadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado não confirmado. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha os logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Uma severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex da mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o identificador completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo único de ID pelo registro e usa
o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file`
são mutuamente exclusivos. Omita `--node` para a máquina local. A saída em JSON registra
a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo de terminal que exibe em tempo real o status por processo, CPU, memória RSS
e contagens de reinicialização. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de integridade do daemon e da aplicação a partir dos indicadores `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral estiver degradado ou não íntegro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação do armazenamento de
métricas (`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas e contadores de tabela usando o perfil local do PostgreSQL do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. Uma redefinição exclui permanentemente esse histórico para todas as aplicações no banco de dados PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas na fila ou novas entradas podem aparecer após a redefinição.

Confirme uma única vez com `--review <uuid>` na mesma sessão e no mesmo escopo em até dois minutos. Falhas de validação antes do início relatam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade relatada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode se sobrepor a uma verificação com falha da aplicação. Sem um
nome de aplicação, inclui todas as aplicações locais e a infraestrutura de stack declarada.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação estiver degradada ou não íntegra;
a saída em JSON preserva as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Examina contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
que ainda não estão rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita de 1 até o
`maxInstances` configurado (o tamanho declarado quando nenhum máximo estiver configurado).
Um pool automático mantém seu tamanho inicial declarado como mínimo e usa seu
máximo configurado, ou quatro vezes seu tamanho inicial quando omitido.

Isso altera os membros em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado, e o escalonamento automático permanece
ativo. O resultado relata a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação,
a observação e `lifetime: "until-restart"`. Se uma solicitação enviada atingir o tempo limite ou
seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde perfeitamente
bem a RPCs.

**O que ele examina.** O `id` de cada achado começa com a área de onde
ele veio, portanto esta tabela é a mesma lista usada na saída:

| Área | O que analisa |
| ---- | ------------- |
| `daemon` | Se responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que declaram em comparação às portas em que realmente respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua integridade, portas publicadas e contêineres desvinculados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço (bloat) das tabelas `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para visualizar com `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Arquivos-fonte mais recentes que sua saída de build, arquivos-fonte nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma única mensagem dominando os erros do dia; repetição predominante sem que uma única mensagem domine; linhas armazenadas em duplicidade; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está de fato chegando |
| `project` | A configuração de cada projeto cadastrado, lida diretamente do arquivo em vez de consultada no daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora desta máquina |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca passe em silêncio |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando qualquer achado tem severidade `error`,
funcionando assim como um gate de CI.

**O que significa "no problems found" (nenhum problema encontrado).**
Uma verificação que não pode ser executada é relatada separadamente de
uma que foi executada e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele,
e um daemon que não responde derruba sete. Sem essa seção, uma lacuna
silenciosa e um resultado limpo são impressos de forma idêntica, mas
apontam o operador em direções opostas.

Com `--json`, a mesma distinção aparece em dois campos:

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
analisado". Um gate que lê apenas `ok` não consegue distinguir uma
instalação saudável de outra sem exame.

Cada achado carrega um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped`
informa o `id` sob o qual a verificação teria relatado, ou `prefix.*`
quando uma verificação relata vários.

Vale conhecer `project.config-unloadable` antes de precisar dele: o
daemon se recusa a iniciar com uma configuração que não consegue
carregar, em vez de subir sem nenhuma aplicação; portanto, esse achado
é o que um `omnitron up` com falha no diretório daquele projeto teria
informado a você. A verificação lê os arquivos em vez de consultar o
daemon, porque um daemon mantendo uma configuração carregada horas
atrás não tem como saber se o arquivo foi editado depois disso.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico aprofundado de uma aplicação — serviços expostos,
detalhamento de memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI em tempo real em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token + seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando parecem JSON; caso
contrário, como strings.

### `omnitron env <app>` {#omnitron-env-app}

Mostra as variáveis de ambiente resolvidas de uma aplicação (após
mesclar as substituições de projeto, stack e aplicação) com valores
secretos ocultados por padrão. Suporta `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (apenas `admin`; chama `OmnitronDaemon.revealEnv` e grava uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Cadastra um remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o cadastro |
| `omnitron remote list` | Lista os remotos cadastrados |
| `omnitron remote status <alias>` | Inspeciona papéis em execução, observações do responsável e processos das aplicações |

## Operações de frota {#fleet-operations}

Agrega dados entre todos os remotos (e o daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Integridade em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |

Para um sistema Linux cadastrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, veja [preparação e publicação de gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações com isolamento (fencing) por destinatário. Suporta `--json` |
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

O daemon armazena um envelope criptografado em seu armazenamento de
estado SQLite; o antigo `~/.omnitron/secrets.enc` é uma fonte legada de
migração. Um daemon em execução detém as gravações no cofre. Uma
gravação RPC rejeitada nunca recorre à alteração dos arquivos do daemon.

Omita o valor para digitá-lo sem eco no terminal ou forneça-o a partir
de uma fonte segura em stdin. A entrada é limitada a 64 KiB; um único
LF ou CRLF final é removido. Entrada vazia e fontes conflitantes entre
argumento posicional e `--stdin` são recusadas. Valores posicionais
continuam compatíveis, mas emitem um aviso porque o histórico do shell e
os argumentos de processo podem expô-los. `secret get` imprime o valor
de propósito; use-o apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As
referências limitam qual aplicação recebe o valor. Não coloque
credenciais em arquivos-fonte, pacotes de frontend nem argumentos de
comando. A criptografia em repouso não elimina a necessidade de proteger
a frase secreta do cofre, os backups de estado e a conta da máquina.

A implantação remota envia a configuração resolvida e o ambiente de
migração pelo canal stdin SSH do Xec, em vez de embutir credenciais em
argumentos de comando. O lease de implantação existente continua
aplicando isolamento (fencing) a essas operações. A configuração do nó é
materializada em arquivos privados (0600) para que as aplicações possam
reiniciar independentemente do controlador; um administrador dessa
máquina consegue lê-la. A saída da migração usa o redator de
diagnósticos comum, mas as aplicações ainda devem evitar imprimir os
próprios valores secretos. Migrações com falha ou interrompidas não são
repetidas automaticamente: inspecione o registro delas antes de decidir
se devem ser executadas novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação de etapa
única cadastrado (verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` —
veja [Verificar um recibo de implantação](./releases.md#deployment-target))
ou uma substituição nativa e revisada de release imutável:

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

Você também pode implantar ou reverter para uma release compilada
diretamente via `omnitron stack start <project> <stack> --release <id>`.
Retornar a uma release anterior usa o mesmo fluxo revisado com o ID
anterior. Para uma stack local, veja
[Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles
encerram com código diferente de zero sem alterar aplicações porque o
antigo caminho por aplicação não conseguia instalar uma versão
solicitada nem restaurar um artefato anterior. As mutações RPC
correspondentes também recusam a operação antes de qualquer alteração
no banco de dados ou em processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para
compilar uma release com commits de origem, manifestos e gates, use
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviços ocultos do Tor para cada contêiner
Tor nesta máquina, ou restringe a um único `[project]` e `[stack]`.
Suporta a opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencia os contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme o `omnitronConfig.infrastructure`
de cada aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração autônoma atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Examina a máquina atual ou consulta a stack cadastrada, exibindo os contêineres locais ou as observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do responsável cadastrado pela stack (`OmnitronProject`). Sem `--stack` em um ecossistema autônomo, executa os scripts `pnpm run migrate` do workspace em ordem de dependências. Veja [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres próprios usando os volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação autônoma.
Para projetos que declaram stacks nomeadas, use o ciclo de vida do
projeto e da stack para provisionar ou remover contêineres. Um nó
inscrito exige admissão por meio do protocolo de ciclo de vida do
cluster. Operações diretas em contêineres verificam a propriedade e
usam o ID do Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida uma definição JSON e seu grafo de dependências offline |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão analisada sem sobrescrever edições simultâneas |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste uma solicitação estável e revisada sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua um checkpoint revisado sem reexecutar trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remotos sem despachar novo trabalho |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua responsabilidade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas e interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [automação Xec](./automation.md) para ver definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual de objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre os bancos de dados de stack, os buckets MinIO declarados, as chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista os backups com seu ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, `all` (todos os bancos de dados) ou uma execução `full` |
| `omnitron backup schedules` | Mostra os agendamentos configurados, o resultado mais recente e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão de banco de dados agendada](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui o campo
`scheduledDatabaseExclusions` carregado e `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` continua capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
enquanto os gravadores da aplicação estão parados continua acessível. O daemon verifica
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

A criação e a restauração exigem um administrador. Os clientes da CLI e do Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets não declarados
e falhas. Ela abrange os recursos provisionados no daemon receptor;
não contata automaticamente daemons remotos. O inventário de buckets MinIO vem
dos `buckets` declarados da stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comandos do host. Um snapshot só é publicado após a transferência e a validação do
arquivo de backup. Alterações no inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, não o histórico de versões do S3, políticas,
metadados de objetos nem tags. Uma execução `full` não é um snapshot atômico entre serviços.
Pause os gravadores quando for necessária consistência da aplicação. A restauração sobrescreve as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo de staging privado e um único prazo para o processo local,
a compactação, a gravação de arquivos e a publicação. O orçamento padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é sobrescrito. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros `.meta.json` históricos são removidos somente depois que o índice SQLite
confirmar de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, registro conflitante ou
falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Solicitações com falha, captura parcial e uma execução de captura vazia retornam um status de saída
diferente de zero na CLI. As alterações de restauração e agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e ainda
mostram stacks sem cobertura quando não existem backups ou agendamentos. Uma execução
agendada que falhou anteriormente permanece como um aviso em uma consulta de status que, de resto, foi bem-sucedida.

`omnitron backup schedules` informa o orçamento efetivo de transferência de banco de dados ao lado
dos agendamentos e seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um orçamento expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações do PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um tempo limite esgotado reverte as instruções já aplicadas ao
destino: a restauração não é uma única transação. Mantenha os gravadores parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar
de outra forma.

O encerramento de um cliente Docker local não comprova que seu comando dentro do contêiner
parou. O pipeline relata limpeza não resolvida em vez de afirmar o encerramento.
O orçamento de banco de dados aplica-se a cada dump ou restauração do PostgreSQL neste daemon;
as transferências S3 e os arquivos de backup Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado de execuções dentro do contêiner não estão implementadas.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de operação
`OmnitronBackups` existente. Eles usam os mesmos recibos do controlador;
não há um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não concluídas. Com um UUID completo, o comando
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais recente nem
repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou uma restauração.
`cancel` solicita ao responsável que interrompa essa tentativa e aguarda sua confirmação dentro do prazo limite.
Uma reconciliação bem-sucedida pode retornar um backup **com falha**: isso significa que o encerramento da
execução foi confirmado, não que um arquivo de backup foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo completo
no erro JSON. Uma tentativa não revisada mantém sua reivindicação de recurso. Nenhum dos comandos promove
um arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de bytes do
arquivo de backup. Em compilações anteriores, consulte a execução agendada correspondente ou o erro do daemon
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

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a revisão
avaliada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Os arquivos de backup existentes e os arquivos de staging
não resolvidos permanecem intactos. O ID de operação antigo não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda for responsável pela tentativa ou estiver preparando uma
transferência de runtime. `backup operations` continua mostrando as tentativas desconhecidas revisadas.

Um status de saída zero confirma apenas que a revisão foi efetivada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a este RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam interrompidos pelo ciclo de vida normal, o
encerramento limpo do responsável registrado e evidências de processo nativo, e um runtime selecionado
que ofereça suporte à revisão de backup. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige encerramento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e a restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
responsável pela execução retornem às suas versões anteriores. Trata-se de uma decisão de admissão,
não de um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
A captura ativa, a restauração e a retenção agendada bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também isola operações explícitas de `OmnitronBackups.deleteBackup`.
A remoção de arquivos de backup é assíncrona, portanto a exclusão de arquivos grandes não interrompe
RPC nem heartbeats. A restauração e a exclusão de um mesmo arquivo de backup são serializadas; arquivos de backup
independentes permanecem independentes. Uma exclusão só é confirmada depois que seus arquivos e sua
entrada de índice forem removidos. Em caso de falha, inspecione o ID informado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva a limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista os pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferentemente de `remote daemons` — os nós são alvos
SSH que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e a última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; apenas para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker registrado. Exige um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não possui nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e de CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`,
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara as amostras
mantidas na origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. As amostras correspondentes são reutilizadas; as amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a comprovação apenas após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem o padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma confirmação com falha, tente novamente o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem deve oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como uma operação sem efeito (no-op). Para um nó mais antigo com lacunas, prepare uma
atualização compatível ou um worker de manutenção revisado; o comando não executa código SSH
silenciosamente. Consulte [reconciliação histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obrigatória | Padrão |
| ---- | ----------- | ------ |
| `--name <name>` | sim | — |
| `--host <host>` | sim | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (ou `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt oculto no terminal, ou leitura a partir de um pipe |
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

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma frase
secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e ativa a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desativa a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 oferece um único ciclo de vida do Console para a CLI e o daemon. A inicialização usa
o socket local de administrador do daemon em execução, suas portas configuradas e sua
política de publicação. Os comandos de status e parada inspecionam o Docker de forma independente, para que uma falha no
backend não impeça parar o seu Console. Uma atualização revisada de runtime ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos aceitam o `--json` global. A saída do build inclui `distPath` e
`durationMs`; a saída de subprocesso do builder é capturada. A inicialização relata os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; a parada relata `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia nenhuma configuração salva do daemon para
atualizar. A abertura aguarda o inicializador do navegador do sistema e relata `browserOpened`
e se iniciou o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação de contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado aplicado
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP via stdio para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Saúde e estatísticas do índice da base de conhecimento |
| `omnitron kb query <question>` | Testa uma consulta na base de conhecimento |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (erro de RPC, erro de configuração, gate ou bloqueio com falha) |
| `2`  | Daemon inacessível, `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify` ou evidência incompleta em `stack diagnose` / `release status` |
| `3`  | Falha de autorização |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — envie a saída por pipe para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — restrinja o acompanhamento a um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas usada como argumento.
- **`omnitron status` antes de `up`** — verificar o que já está em
  execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca analise a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits do projeto e do
runtime. Consulte [Releases e verificação](./releases.md) para os comandos de build, atestação,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado das últimas implantações registradas.
`--json` traz as mesmas evidências. A saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; ela não deve ser tratada como
"nada implantado". `release list` e `show` descrevem os artefatos do controlador
e o histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos compactados mantidos, do bootstrap e do build do framework informado de cada stack.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O SHA-256
e a contagem de bytes do arquivo compactado identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por nó, arquivo compactado e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` fazem a inspeção. `--remove` exige o ID da conta. O projeto fornece o seu modelo de funções e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com tempo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação especificada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui builds correspondentes do catálogo. `--apply` envia o plano depois que cada nó é qualificado. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização revisada do backend gerenciado na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Veja [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo de trabalho de custódia por socket Unix local para aprovação bilateral Ed25519 + X25519 de bindings de infraestrutura legados. Veja [Bindings de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um workspace de projeto ou a uma sala de planejamento. Veja [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não confirmadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo do cofre sem exibir o seu valor. `--bytes` aceita 16–1024, com padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais e repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, com padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers`
realiza um censo, `--leftovers rehearse` faz uma prévia da remoção em transações
revertidas e `--leftovers apply` solicita a remoção confirmada. Inspecione o
censo e a política do projeto antes de aplicar a limpeza.

Os recibos do plano de frota expõem as `backupOperations` de cada destino. A
CLI e o Console mostram seus IDs, revisões e recursos antes de aplicar o plano.
Arquivos concluídos permanecem disponíveis. Uma tentativa finalizada não precisa
de cancelamento; tentativas ativas novas ou alteradas exigem uma nova revisão.
A reversão automática não tem permissão para cancelar backups iniciados após o
planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que
recupere a ativação de um bundle a partir do seu recibo. Use o recibo produzido
pela operação correspondente; a recuperação não é uma nova release nem um
comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma
independente das stacks de aplicação. As operações orientadas por manifesto usam
`expectedGeneration` para verificações compare-and-swap, de modo que um plano
desatualizado não consiga substituir um estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de symlink + confirmação em loopback (suporta `preparedOwnerRevision` e o `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant entre
- `omnitron --json infra ingress recover` — reconcilia um diário de publicação ou de takeover interrompido

Veja [Ingress público pertencente ao host](./infrastructure.md#host-owned-public-ingress) para consultar os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` para os
locais de cada rota. Valide e aplique antes de alterar seus serviços ou
montagens estáticas. O HTTPS retorna `503`, `Retry-After: 60` e
`Cache-Control: no-store`; outros proprietários mantêm suas rotas. Mantenha a
geração anterior e a revisão de manutenção do proprietário para o
`infra ingress restore`. Libere o tráfego somente depois que as verificações
privadas de prontidão forem aprovadas. Restaurar o ingress altera o roteamento,
não os processos nem os dados da aplicação. A manutenção persiste entre
reinicializações do daemon até uma publicação ou restauração explícita.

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

Veja [Acesso ao Console](./access.md) para informações sobre entrada de senha, paginação de contas e alterações atômicas de função. Veja [Workspace SSH](./terminal.md) para informações sobre pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assinar a inscrição revisada no host offline de comissionamento. Forneça `--key-file` e `--output` para gravar a inscrição pública assinada. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas obtidas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Criar uma conta com senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de função compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revogar as sessões de uma conta |
| `omnitron node ssh-key` | Inspecionar ou confiar explicitamente em uma impressão digital de host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Listar sessões pertencentes a este chamador |
| `omnitron terminal close` | Fechar um terminal próprio |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos suportam `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` verifica o par de nós. Veja [Workspace de arquivos](./files.md) para consultar flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui uma `stopOperation` durável com
confirmação por nó. Uma resposta perdida fica sem confirmação, e a CLI encerra
com erro até que cada nó necessário confirme a parada. Veja
[paradas confirmadas de stack](./projects.md#confirmed-stack-stops) para
consultar novas tentativas, bindings de alocação existentes e pré-requisitos de
atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC que cada
  comando da CLI acessa
- [Console](./console.md) — o equivalente em GUI
