---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem ser
executadas sem um daemon ativo.

Use `omnitron <group> <command> --help` para conferir as opções da sua instalação. Esta página acompanha a [revisão de código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o incluído em um pacote publicado.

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
| O nó inteiro foi atualizado? | Compare o pacote e o commit do Git em cada linha de backend, owner e guardian. Uma troca de backend pode deixar os demais papéis em um build anterior. |
| A observação está recente? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado do processo. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Expanda o terminal e leia as linhas indentadas dos processos para ver seus nomes, estados e PIDs. Um traço significa que nenhum PID foi fornecido para aquela linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a integridade e o release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu navegador.
Execute o comando resultante você mesmo no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode ficar online entre observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, além
das evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um timeout deixa a stack inalterada.

Se faltar um pré-requisito, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                   |
| ----------------------------------------- | -------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização |
| `--version`                               | Exibe a versão da CLI                                    |
| `--help`                                  | Ajuda por comando                                        |

Comandos que suportam `--json` retornam um resultado `{ "ok": true, "data": ... }`
em stdout; erros usam `{ "ok": false, "error": ... }` em stderr. A saída legível por
máquina é um contrato explícito da ação. Comandos sem suporte rejeitam a flag **antes
de carregar ou executar sua ação**, com código de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não executam a
operação para depois reclamar do formato de saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado reporta
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam sua
saída e esvaziam stdout e stderr antes de encerrar, para que exportações grandes de logs
permaneçam completas quando redirecionadas via pipe para outro processo. Verifique tanto
o resultado JSON quanto o código de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição do backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais do runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do sistema operacional** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Builds e releases no controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de apps e watch** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnósticos** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparação de gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` captura explicitamente declarações de
dependência de bootstrap em SQLite privado sem iniciar aplicações. Exige privilégio de
administrador, usa processos leitores separados e limitados e retorna falhas por
aplicação mantendo os metadados da última captura bem-sucedida. Leituras do grafo
continuam disponíveis para visualizadores. Atualize após recompilar aplicações ou
dependências; inspecione os horários de origem/captura e os avisos de cobertura com
`project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local de propriedade independente.
O administrador pode capturá-las enquanto o release anterior está em execução. Consulte
[preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e
observado. `export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse destino. A aceitação não altera a configuração executável nem executa uma
migração. Consulte [revisão de topologia, permissões e limites](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME` seleciona um
prefixo e `down --steps N` reverte um sufixo. `verify` sai com código 2 quando a
integridade é desconhecida ou divergente. `up` e `down` diretos exigem uma instalação
standalone. Para uma alteração de esquema de controlador em cluster, use o fluxo
revisado de esquema do backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` valida um candidato e
um artefato de rollback. Sem `--check`, ele substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` recusa-se a desalojar um backend ativo não relacionado; ele consegue reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver
indisponível; `--check` nunca concede controle, grava recibos ou inicia um backend.
Para uma instalação de usuário gerenciada no macOS cuja origem preparada restaurada publicou um
certificado de prontidão e depois encerrou sob uma retenção `unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e `omnitron --json backend recover --certified-source --review <sha256>`
para autorizar a continuação na mesma release sem combiná-lo com um argumento de checkpoint
ou outras flags de recuperação. Passar `--review` com um checkpoint posicional
é rejeitado para que uma inspeção não execute acidentalmente a recuperação.

`omnitron backend install <sealed-runtime>` copia uma release verificada para o armazenamento permanente sem ativação. `omnitron backend installation --json` informa sua seleção de inicialização e ativação não concluída. `omnitron backend select <sha256>` seleciona uma release instalada somente enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva o rollback. O launcher estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O launcher acompanha a CLI selecionada mantendo separado o bootstrap de gerenciamento para recuperação. Se uma atualização anterior deixou o launcher em uma release mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o launcher sob o bloqueio de instalação. Ele não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação não concluída. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar a reinicialização do proprietário, instale o candidato e, em seguida, execute sua CLI contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as releases atual e proposta e o escopo da migração. Você pode executar essa verificação enquanto as aplicações estiverem online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário forem parados. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas releases. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário ativo. Use `backend upgrade --check` para essa decisão.

A revisão de backend a quente exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador
revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas próprias por meio de suas revisões no diário. O candidato ainda
valida o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Um upgrade independente realiza uma nova admissão nesse comando; um `--check` separado
é inspeção, não uma aprovação persistente. Planos de frota e de local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes compatíveis, `omnitron backend guardian prepare <sealed-runtime>` registra um plano de transição privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano mantendo o proprietário de execução e os processos das aplicações. A release existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados principal e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após um rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para um upgrade ou rollback entre suas duas releases seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão principal já aplicada. Ele verifica o recibo privado publicado, as releases seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior precisa ter exatamente a mesma árvore de migrações principal e de nó do alvo do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige um backend e um proprietário parados. `--check` também realiza a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada de proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperar após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

O encerramento anormal do proprietário pode deixar processos de aplicação ativos. Um novo proprietário não consegue
adotar seus handles nativos de processo, e a inicialização comum recusa um recibo de encerramento anormal
do mesmo boot. Preserve as evidências da falha e prepare uma drenagem específica do nó
e um rollback antes de parar as aplicações remanescentes.

No macOS com launchd, ou no Linux com serviços de sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano de recuperação
privado. Informe todos os
PIDs registrados de aplicações, workers e descendentes anteriores à falha como uma lista
separada por vírgulas, incluindo processos que não são Node. O plano vincula os tempos de vida dos processos, o boot
do host, os serviços configurados, o diário do controlador e o recibo de encerramento anormal do proprietário. O Linux
também registra os cgroups configurados; o macOS registra o domínio launchd, a sessão nativa de boot,
os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem
envia sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades do proprietário antigo estejam mortas, que ambos os serviços
configurados estejam parados, que os grupos de propriedade observados estejam vazios, que cada tempo de vida registrado tenha se encerrado
e que os sockets de execução estejam ausentes no kernel. Observações desconhecidas ou incompletas,
ou alterações na configuração, no diário, na sessão de boot ou no plano recusam a recuperação. Apenas um socket
obsoleto comprovado do proprietário pode ser removido. O recibo original de encerramento anormal é arquivado; ele
nunca é alterado para declarar um desligamento limpo.

No macOS, essa prova abrange as identidades informadas, os descendentes observados e os
grupos de processos retidos. Usuários comuns do launchd não têm contenção equivalente
a cgroups: um processo já desanexado e readotado por outro processo pai que nunca foi registrado nesse
conjunto não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` precisam ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a inspeção
do tempo de vida dos processos. O texto histórico de `kern.boottime` pode variar enquanto o mesmo kernel continua
em execução; uma alteração no carimbo de data/hora nunca comprova uma reinicialização. Um recibo legado sujo precisa de
reconciliação explícita mesmo quando seu texto diferir. Um novo plano vincula o UUID atual
enquanto preserva o recibo original completo e seu hash. Planos antigos baseados
no texto de boot-time precisam ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para a inicialização normal. Identidades legadas ou malformadas de gravadores de log permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e
a recuperação prossegue somente depois que a morte nativa for confirmada.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio
do kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS usa seu
`lockf` nativo. O Node mantém o descritor de arquivo bloqueado após o encerramento do helper; a morte do processo
o libera sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável
de consumo também impede a repetição quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
eles não são atestados contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização malsucedida exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação pode ser restaurado somente depois que um substituto tiver
concluído um desligamento genuinamente limpo. Não prometa um rollback incondicional para o binário antigo
após outra falha do proprietário. A adoção automática de processos órfãos não está
implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações locais de runtime {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação nativa de artefatos. `omnitron runtime update`
é responsável por uma transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverifica e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em atendimento completamente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento, ou restaura e inspeciona a instalação anterior após uma transição de processo |
| `omnitron runtime update reserve <directory>` | Registra um workspace temporário de build sob o bloqueio local de limpeza antes do build |
| `omnitron runtime update discard <directory>` | Libera e remove um workspace temporário de build registrado quando não for mais necessário |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por quebra de linha no
stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento inalterado
em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status`
inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
faz a prévia ou aplica o próximo commit qualificado via `local-sync`.

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo enquanto o daemon estiver inativo ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra o primeiro instante em que o atualizador entrou em cada fase.
Para obter um caminho executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes de
aplicar. `pnpm exec xec update local-sync --review <digest>` executa a
transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver atendendo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor Node nativo; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build local
de release concluído exatamente para esse commit, plataforma, arquitetura e versão do Node.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou
solicitação de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a outro build. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova de sistema de arquivos
local do processo referente ao alvo verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler os mesmos conteúdos. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não a reativa.
Um novo processo ou uma cópia distinta realiza a verificação de forma independente. Um caminho serializado e
um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes simultaneamente. A instalação sincroniza
em disco até 16 arquivos comuns simultaneamente e, em seguida, os diretórios após seus descendentes. Cada
fase aguarda sua E/S admitida antes de retornar uma falha, e a instalação
só publica após o sucesso da verificação e da durabilidade. Esses limites reduzem o
trabalho serial sem alterar a admissão de backup, estado ativo ou rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o diretório
temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para consultar cada workspace
registrado, sua última tentativa de remoção e eventuais erros. Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. O worker verifica a identidade do
diretório e o bloqueio de build antes da remoção. O runtime instalado e o recibo de
atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano indica exatamente as
tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada ainda bloqueiam a
admissão; elas nunca são tratadas como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o piso de aceitação até a verificação
final. Em `apply`, uma saúde pior é recusada antes da admissão ou de alterações de
processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas uma melhoria
preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, papéis e infraestrutura, continuam exigindo as verificações existentes.
As prévias de infraestrutura de inicialização a frio validam as gerações retidas de gateway do
checkout do projeto e rotulam recusas com códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), para que um serviço peer não saudável ou não verificado
seja relatado de forma distinta do próprio gateway.
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest de integridade completo. A comparação da
intenção de reinicialização exclui apenas timestamps `loadedAt` de projeto, para que recarregar definições
idênticas não invalide um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de código-fonte, definições de
inicialização retidas, o Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou prontidão explicitamente pendente pode ser concluída dentro desse
limite. Uma intenção alterada ou propriedade externa provoca recusa imediata. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente saudável. Inspecione o recibo e reconcilie todo o
estado em atendimento ou solicite recuperação; nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` informa o prazo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica seu estágio, motivo e eventual PID relatado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
indicar a aplicação que aguarda uma nova geração de processo.

Aplicar o digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão atendendo. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando a
alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode terminar de parar o serviço
enquanto seu contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização informa `The canonical Console belongs to another
allocation` e retém a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar
uma recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em atendimento seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner mantém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID Docker completo antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente no nome público bloqueia a operação. Reverificar uma alocação
pronta preserva o instante em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
inacabadas listadas no plano. Uma tentativa já concluída é observada sem
ser repetida. O controlador
exige então um certificado de recuperação recente e uma intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou alteração da revisão ativa
exige uma nova revisão. O controlador em atendimento anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Os
agendamentos salvos são retomados após a persistência de `accepted`, `rolled-back` ou `aborted`, mesmo
se a resposta da CLI tiver sido perdida. Enquanto a pausa estiver ativa, um único observador com escopo definido reverifica o
recibo após um segundo. Ele nunca limpa reivindicações de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` informa a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera a própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de rollback. Uma confirmação de liberação
perdida deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua informando todas as atividades e bloqueios de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de stack, a menos que cada stack
já tenha a revisão salva exata de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Em uma instalação mais
antiga, verifique primeiro uma transição apenas de backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Após essa transição ser revisada e ativada, prepare `local-sync` novamente.
A etapa apenas de backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização de ambos e retém o backend atualizado para rollback do proprietário.
Consulte [handoff do backend](./backend-handoff.md) para consultar seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
de sistema de arquivos verificado (`RuntimeArtifact`). Um snapshot alterado invalida a
prova; ela não é uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projetos → Implantações** e selecione a stack de destino. Confirme se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvá-lo. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificação da cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaio de migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Teste de retorno após escritas | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit de sondagem e ao nó de QA. A etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificação de admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise os impedimentos antes de parar qualquer componente. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê os comprovantes. A ausência de resposta, por si só, não permite saber se o destinatário já executou a ação.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe o `--release`, o digest de `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Preserve a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` analisa um instalador inativo e sua concessão (lease). Encerre apenas a concessão revisada na instância registrada. A etapa interna `omnitron fleet retain-bundles` faz parte do fluxo de trabalho gerenciado. Mantenha o comprovante junto com a execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção | Efeito |
| --- | --- |
| `-c, --config <path>` | Caminho explícito para `omnitron.config.ts` |
| `-p, --project <name>` | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground` | Executa o daemon conectado ao terminal ou supervisor |
| `--no-infra` | Ignora o provisionamento da infraestrutura Docker |
| `--no-watch` | Desativa o monitoramento de arquivos em todo o daemon |
| `--master` | Primeira execução: configura como master em um cluster |
| `--slave [host:port]` | Primeira execução: configura como slave; endereço opcional do master |
| `--webapp` / `--no-webapp` | Alterna a inicialização automática da interface do Console |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao manipulador de saída da CLI. O processo continua atendendo RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outro `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Encerra o daemon — para de forma ordenada cada projeto gerenciado, stack e
contêiner de infraestrutura pertencente a esta instalação autônoma. Suporta a opção global
`--json` e encerra com código diferente de zero se o desligamento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade das ferramentas de build, a capacidade configurada de builders, os jobs ativos e na fila e o suporte à publicação no armazenamento compartilhado. Suporta `--json` para etapas de verificação de CI ou pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Suporta `--json` para clientes de agente ou CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build por ID, incluindo suas verificações, seu progresso e o último erro.
Passe `--follow` para acompanhar as transições de fase até que o job seja finalizado; suporta
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução por ID sem interferir nos slots ocupados por
outros projetos. Suporta `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura da caixa de diálogo de implantação do Console. Suporta `--json` e
encerra com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa uma reinicialização de aplicação no mesmo owner e nos contêineres preservados |
| `--prepared <digest>` | Verifica novamente uma fonte de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para escritas no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação para a release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda qualificada de recuperação da aplicação |
| `--first-write` | Inspeciona aplicações supervisionadas e a admissão de primeira escrita para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção de primeira escrita |

### `omnitron ping` {#omnitron-ping}

Testa se o daemon responde em seu socket. O código de saída `0` indica que está acessível;
um valor diferente de zero indica que o daemon está parado ou inacessível. Suporta `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não
executa a drenagem ordenada das aplicações; inspecione os processos em execução e os comprovantes do owner
depois.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também controla os processos das aplicações, portanto uma
falha dele pode interrompê-los. A supervisão do sistema operacional e a supervisão das aplicações têm
responsabilidades separadas.

| Comando | Efeito |
| --- | --- |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige backend e owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço de owner/backend sem parar processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e mantém o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando e o que ele reporta |

Por padrão, a preparação define ambas as funções com o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável nativo
e suas capacidades declaradas precisam atender ao backend selecionado. Faça a instalação
com o mesmo hash de owner, o mesmo hash de backend selecionado e o mesmo escopo de serviço após o
desligamento revisado. Repita `service install --prepare` com os processos parados para revisar diferentes
funções instaladas. O plano salvo ainda precisa pertencer à mesma instância, diretório de
execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes no shell atual. Registros salvos inválidos
impedem a preparação. A instalação mantém a correspondência estrita de funções sob o bloqueio
de operação do runtime e exige processos parados e serviços nativos em repouso; um PID
ausente por si só não é suficiente. Ela não para serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| --- | --- | --- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` continuam mantendo seu significado original. Um `omnitron down` ordenado encerra com código 0 e permanece parado; uma falha ou um `SIGKILL` encerra de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o `down` de você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam fazer bind simultaneamente.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos existentes do esbuild antes da inicialização. Uma instalação de pacote reparada é
resolvida novamente mesmo quando os arquivos de código-fonte da aplicação não foram alterados. A CLI e o RPC
relatam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com falha ou
em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o observa; `--stack <name>` habilita a atualização das aplicações locais observadas; `--reuse-only <digest>` reutiliza um build verificado sem recompilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada na infraestrutura revisada e continua observando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>]` | Verifica as importações e exibe a fonte ativa. Para uma stack, compara suas saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. Oferece suporte à opção global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo requisições. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em comparação com o proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém no histórico a tentativa incerta anterior. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura ou prepara uma transição revisada e congelada do SDK de registro com artefatos explícitos de rollback |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK registrados no repositório e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O observador roda em primeiro plano em `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após encerrar.

`recover` exige uma transição retida com propriedade de arquivos verificada e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local indicada. Ele
se recusa a substituir edições não relacionadas ou saídas cuja propriedade não foi registrada
antes de um build ou instalação interrompida. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build do Turbo,
o produtor nativo do Node e os digests de saída. Ele relata um build atualizado apenas
quando eles correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` recompile; a inspeção
nunca instala, compila nem reinicia aplicações.

Para uma stack que executa uma instalação confirmada do SDK de registro, `sdk status --stack`
também verifica novas gerações de aplicação produzidas por uma cadeia de atualizações aceitas
do runtime via `local-sync` (usando a linha de base somente leitura `registrySdk`
anexada por `runtime update prepare` quando um `registeredPath` vinculado é resolvido para
seu `root` físico e as gerações em execução, o ID do proprietário, o ID de parada retido e o
inventário coincidem entre prepare, admit, restore e accept). `registrySdk` é
apenas evidência de linha de base para `sdk status --stack` — nunca altera recibos de
instalação nem autoriza seleção, recuperação, reconciliação ou migração do SDK, e
não pode ser emitido por um plano abortado, rollback, parada/inicialização simples,
`preservationRenewal` ou checkout alterado. Durante a retenção do SDK, as linhas de progresso
relatam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`).

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios observados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de observação sem suporte ou sem limite geram um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas em seguida. Saídas geradas e dependências instaladas não disparam um ciclo de recompilação. O cancelamento fecha os observadores e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um único repositório com várias stacks nomeadas. Registre o repositório
uma vez; configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; `--registration` opcional preserva um namespace anterior |
| `omnitron project configuration detach <project> <name>` | Restaura uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; oferece suporte à opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Examina os bootstraps das aplicações e relata seus requisitos de infraestrutura |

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
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por app dentro da stack (e espera opcional de confirmação de implantação remota) |
| `omnitron stack progress <project> [stack]` | Observação mais recente de transferência remota por stack, nó e app, incluindo o ID da operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações somente leitura de pré-requisitos e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Prévia ou confirmação de administrador das [observações de contêineres preservados](#revalidate-local). Mantém as aplicações paradas ou em execução exatamente como encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Prévia ou confirmação de administrador de uma [recarga de Lua do gateway local](#reload-local-gateway) em uma stack local de árvore de trabalho em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisar uma alteração no gateway local após uma inicialização a frio sem iniciar aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Busca uma release ausente no armazenamento configurado, verifica a admissão do destino e prepara os arquivos em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia a stack. Uma release explícita se torna a seleção local durável. Inicializações posteriores a reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir do código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam essa opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O comportamento padrão interrompe aplicações e contêineres, mantendo os volumes. Adicione `--keep-infrastructure` para interromper aplicações preservando os contêineres e a propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes do runtime (contêineres, portas) |

Uma parada de manutenção apenas de aplicações também desabilita a retomada automática
das aplicações e preserva a release selecionada. Uma reinicialização do backend ou do
proprietário não a inicia novamente; use um `stack start` explícito. Ambos os modos de
parada compartilham as mesmas permissões, revisão, barreira de execução e recibos por nó.
Um nó remoto legado que não consegue confirmar a retenção bloqueia a preparação em vez
de receber um fallback destrutivo. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em execução.
Isso requer uma stack local registrada que seja proprietária de sua infraestrutura,
uma alocação retida e uma aprovação existente de inicialização em modo preserve.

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

Se a inicialização precisar de uma revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas inicia
aplicações, provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de árvore de trabalho em execução, com propriedade independente e
contêiner de gateway preservado, um administrador pode revisar e recarregar um único
arquivo `lua/*.lua` existente (modo `0644`) alterado entre dois commits Git
distintos de 40 caracteres sem interromper aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits a partir dos objetos Git locais, verifica se o HEAD, o
índice do Git e os arquivos montados em execução correspondem a `--to`, valida as quatro
montagens somente leitura do gateway (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) e retorna `operation: "reload"` (ou `"adopt"` quando uma
recarga confirmada anteriormente aguarda apenas a reconciliação do monitor) juntamente
com um `digest` SHA-256 de 64 caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de intenção em
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um sinal `HUP`, aguarda que
os workers substitutos sob o mesmo processo mestre e renova a aprovação de inicialização
salva somente quando `launch` é `renew`. Se o reconhecimento RPC for perdido durante a
confirmação, a CLI encerra com código diferente de zero com `outcome: "unknown"` e não
tenta novamente de forma automática; inspecione a stack e gere uma nova prévia antes de
tomar outra ação.

Para uma stack local desabilitada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` atual concluída (uma parada de gateway a frio em que nenhum monitor de infraestrutura ativo está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e requer confirmação independente de inventário mais um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique cada ID de contêiner retido, horário de início e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A prévia e a confirmação reportam `savedStart: null` e `launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo do gateway não autoriza um SDK, backup ou migração de banco de dados.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização com preservação antes de executá-la:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Após a parada revisada, use o digest retornado para essa inicialização exata:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

A inicialização com preservação verifica novamente a admissão da release e as evidências
nativas de infraestrutura. Ela ignora provisionamento, configuração inicial, migrações,
envios de arquivos estáticos e provisionamento de ambiente; qualquer divergência recusa
a inicialização. Uma alteração no runtime ou no caminho instalado pode invalidar o
digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de preservação.
Uma inicialização simples ou inicialização automática não pode substituí-la
silenciosamente por reconciliação. O uso explícito de `--infrastructure reconcile` é
uma operação de provisionamento, configuração inicial e migração revisada separadamente.
Consulte [propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership)
para conhecer o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` indica que as verificações de pré-requisitos foram
aprovadas, possivelmente com criações ou downloads planejados; `1` indica que foram
encontrados bloqueios; `2` indica que as evidências estão incompletas ou que a
solicitação falhou. Uma verificação de pré-requisitos bem-sucedida não certifica
migrações de banco de dados nem a inicialização da aplicação. Nenhum provisionamento
ou migração é realizado.

As verificações locais do Docker incluem propriedade declarada dos contêineres,
alterações de especificação, saúde, disponibilidade de imagens e volumes nomeados,
bind mounts e conflitos de portas no host. As verificações remotas no host de destino
permanecem explicitamente incompletas; `infra inspect` e `node check` fornecem
evidências complementares. A configuração do projeto é a configuração carregada pelo
daemon; recarregue-a após editar os arquivos de configuração do projeto.

### Transferir uma stack interrompida para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáveis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê os digests públicos de configuração do host e de unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações revisadas do host usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos da mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa a release e o destinatário de uma stack interrompida. Passar o digest retornado para `--review` registra esse posicionamento (confirme inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do runtime e os dados da aplicação após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de apps {#app-lifecycle}

O comando `omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro, `omnitron watch suspend <app>` para suspendê-lo enquanto o processo estiver em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam o argumento `[app]`. Sem nenhum app especificado, eles
operam sobre **todos** os apps gerenciados.

`start`, `stop` e `restart` emitem apenas saída em texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar qualquer ação. Use `omnitron list --json`
para uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia o app nomeado por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar o daemon quando ele estiver parado. |
| `omnitron stop [app] [-f]` | Interrompe as aplicações selecionadas. Passe `--force` para solicitar parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega uma aplicação supervisionada nomeada, um processo filho por vez. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use o nome completo da aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após o recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador informe o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração vinda do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela encerra com erro. Iniciar o daemon com `omnitron up` também pode iniciar as stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Confirme sempre o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou uma queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para encerrar o daemon explicitamente.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste a
exclusão da aplicação em uma stack habilitada. Uma inicialização posterior da stack ou a recuperação de boot
pode iniciar essa aplicação novamente. Não considere um recibo de parada bem-sucedido como
garantia de que uma porta ou identidade de carga de trabalho permaneça disponível para uma substituição.
`stack stop` registra a intenção durável para **toda a stack**; ele não substitui
a exclusão de uma aplicação enquanto suas aplicações irmãs permanecem ativas. O
[contrato do proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível mais baixo, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por app e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (apps, tempo de atividade, líder, infra) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um projeto inicial no diretório atual. Substituir a configuração existente exige confirmação ou o uso explícito de `--force`. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de substituição com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos do app, e duas de suas colunas mostram
algo que um único número não consegue expressar.

Uma entrada de pool — aquela que declara `instances > 1` — executa vários
processos e a linha exibe o PID de um deles; por isso, também exibe
a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela é mostrada como `×1/2` em
amarelo; o `doctor` reporta essa mesma divergência como um achado.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha.
O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é
um processo filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que
isso não é rastreado. `0` faria "nunca reiniciado" e "não contabilizado"
parecerem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
e não o do app. Um processo filho reiniciado há uma hora dentro de um app que
está no ar há uma semana mostra uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores limitados da seção **Sistema** no Console. Um nó nomeado é consultado pela malha autenticada. A saída JSON inclui o alvo, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe o resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um timeout de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para detalhes sobre preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanhe os logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ----- | ------ |
| `-f, --follow` | Transmite novas entradas continuamente |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê a partir dos arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca faz fallback para arquivos locais |

Use o identificador completo da aplicação para diagnósticos em produção:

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

Painel interativo de terminal que exibe em tempo real o status por processo, uso de CPU, memória RSS
e contagem de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e das aplicações a partir dos indicadores `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; suporta `--json` e encerra com código diferente de zero
quando o status geral estiver degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores de RPC e confirmação do armazenamento
de métricas (`storage.status`). Suporta `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas e contadores de tabela usando o perfil local do PostgreSQL do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente pela CLI ou pelo Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. A redefinição exclui permanentemente esse histórico de todas as aplicações no banco PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos remotos permanecem intactos. Entradas novas ou enfileiradas podem aparecer após a redefinição.

Confirme uma vez com `--review <uuid>` na mesma sessão e escopo em até dois minutos. Falhas de validação antes do início reportam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode anular a falha em uma verificação da aplicação. Sem o
nome de um app, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto o
modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação está degradada ou não saudável;
a saída JSON mantém as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Examina contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
que ainda não são acompanhados no registro. Útil na adoção de uma frota existente.

## Dimensionamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita valores de 1 até o
`maxInstances` configurado (o tamanho declarado quando nenhum máximo estiver configurado).
Um pool automático mantém o tamanho inicial declarado como mínimo e usa o máximo
configurado, ou quatro vezes o tamanho inicial quando omitido.

Essa alteração afeta os membros em tempo de execução até a reinicialização. Ela não reescreve a
configuração da aplicação; a reinicialização restaura o tamanho declarado e o dimensionamento automático permanece
ativo. O resultado informa a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a
observação e `lifetime: "until-restart"`. Se uma solicitação enviada sofrer timeout ou
tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde a RPCs
perfeitamente bem.

**O que ele examina.** O `id` de cada achado começa com a área de onde
veio, portanto esta tabela corresponde à mesma lista usada na saída:

| Área | O que ele analisa |
| ---- | ----------------- |
| `daemon` | Se ele responde, quão rápido, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que reivindicam em comparação com as portas em que respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID Linux ou NVMe. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua saúde, suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e tamanho/inchaço (bloat) das tabelas `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e orientação para pré-visualizar com `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Fontes mais recentes que sua saída de build, fontes nunca compiladas e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se o seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição dominando enquanto nenhuma mensagem isolada o faz; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida diretamente do arquivo, não do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que nenhuma lacuna fique silenciosa |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando qualquer achado tem severidade `error`, portanto
funciona como um gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não pode ser executada é
relatada separadamente daquela que foi executada e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele, e um
daemon que não responde derruba sete. Sem essa seção, uma
lacuna silenciosa e um resultado limpo produzem saídas idênticas, embora apontem
o operador em direções opostas.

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
instalação saudável de uma não verificada.

Cada achado carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada em `skipped` informa o
`id` sob o qual sua verificação teria relatado o achado, ou `prefix.*` quando uma verificação
relata vários.

Vale conhecer `project.config-unloadable` antes de precisar
dele: o daemon se recusa a iniciar com uma configuração que não consegue carregar,
em vez de iniciar sem aplicações, portanto esse achado é exatamente o que um
`omnitron up` malsucedido no diretório daquele projeto teria informado. A
verificação lê os arquivos em vez de consultar o daemon, porque um
daemon mantendo uma configuração carregada horas atrás não consegue dizer que o
arquivo foi editado desde então.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados de uma aplicação — serviços expostos, detalhamento de
memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ativo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um único token e seu fechamento |
| `--direction <ancestors|descendants|both>` | Direção do fechamento (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando têm formato de JSON; caso contrário,
são tratados como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas de uma aplicação (após mesclar as substituições de projeto,
de stack e por aplicação), com os valores secretos ocultados por padrão. Suporta
`--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de função e processo](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os remotos registrados |
| `omnitron remote status <alias>` | Inspeciona funções em execução, observações do proprietário e processos de aplicação |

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
| `omnitron cluster status` | Autoridade confirmada, motivo, validade do lease, época e operações isoladas por destinatário. Suporta `--json` |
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
executa uma única leitura do cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e
tokens de credencial ASCII imprimíveis (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de preparação `0700` `.{name}.pending`,
executa `fsync` no arquivo e no diretório pai e renomeia atomicamente `health.netrc`
para o destino. Ele recusa links simbólicos, hardlinks, arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando novas
sincronizações até que o operador verifique o encerramento e limpe o diretório de preparação. Monte o diretório
pai somente leitura no contêiner em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu repositório de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em execução é o responsável pelas
gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração dos seus arquivos.

Omita o valor para digitá-lo sem eco no terminal ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF final é removido.
Entrada vazia e fontes conflitantes (posicional/`--stdin`) são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os argumentos
do processo podem expô-los. `secret get` imprime o valor deliberadamente; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo,
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend nem argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase secreta do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal stdin SSH do Xec, em vez de incorporar credenciais em argumentos de comando.
O lease de implantação existente continua isolando essas operações. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar de forma independente
do controlador; um administrador desse host consegue lê-la. A saída da migração
usa o redator comum de diagnóstico, mas as aplicações ainda precisam evitar imprimir
valores secretos por conta própria. Migrações com falha ou interrompidas não são repetidas
automaticamente: inspecione seu registro (ledger) antes de decidir se deve executá-las novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline registrado de implantação de etapa única
(verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verifique um comprovante de implantação](./releases.md#deployment-target)) ou uma substituição nativa
e revisada de release imutável:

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

Você também pode implantar ou reverter para uma release compilada diretamente via
`omnitron stack start <project> <stack> --release <id>`. Voltar para uma release
anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para uma stack local,
consulte [Fixe uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: esses comandos encerram com
código diferente de zero sem alterar aplicações, porque o antigo caminho por aplicação não
conseguia instalar uma versão solicitada nem restaurar um artefato anterior. As
mutações RPC correspondentes também recusam antes de qualquer alteração no banco de dados ou em processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma release
com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviço oculto Tor de todos os contêineres Tor nesta máquina,
ou filtra para um único `[project]` e `[stack]`. Suporta a opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencie contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme `omnitronConfig.infrastructure` de cada app.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração independente atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Como ler o inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar os apps com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`). Sem `--stack` em um ecossistema independente, executa os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres pertencentes à configuração usando seus volumes existentes. |

Alterações diretas de infraestrutura exigem uma instalação independente. Para projetos que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar ou remover contêineres. Um nó inscrito exige admissão pelo protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID do Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline uma definição JSON e seu grafo de dependências |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline show <id>` | Inspeciona uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão analisada sem sobrescrever edições concorrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste uma solicitação revisada e estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reivindica e inicia uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continua um checkpoint revisado sem reexecutar o trabalho já concluído |
| `omnitron pipeline reconcile <runId>` | Inspeciona recibos de inicialização remota sem despachar novo trabalho |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeciona etapas, tentativas, status, saída retida e verificação opcional de recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua propriedade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas e interrompidas geram um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para obter definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual dos objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre bancos de dados de stack, buckets MinIO declarados, chaves Tor e estado do daemon neste host |
| `omnitron backup list` | Lista os backups com ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Exibe os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`,
configure uma
[exclusão de banco de dados agendada](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui o
campo `scheduledDatabaseExclusions` carregado e o `excludedDatabases` de cada
execução. Um comando manual `omnitron backup create catalog/dev/cache` continua
capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura
mantida enquanto os processos de escrita da aplicação estão parados continua
acessível. O daemon verifica a titularidade do contêiner e usa seu ID imutável.
O índice do arquivo registra o projeto, a stack e o bucket; uma restauração
recusa uma origem indisponível em vez de escolher outra stack. Arquivos legados
sem metadados de origem exigem exatamente um destino local elegível. Arquivos de
objetos legados se referem ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem um administrador. Os clientes da CLI e do
Console compartilham o contrato Netron `OmnitronBackups`; `createArtifactBackup`
aceita `{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo
inventários de buckets não declarados e falhas. Ela abrange recursos
provisionados no daemon receptor; não entra automaticamente em contato com
daemons remotos. O inventário de buckets MinIO vem dos `buckets` declarados na
stack. Uma captura explícita de artefato pode indicar outro bucket nesse mesmo
serviço provisionado.

O conteúdo dos objetos é transmitido em fluxo pelo pipeline compartilhado de
backup com concorrência limitada. Cada operação possui um diretório privado de
credenciais; as credenciais não aparecem nos argumentos de comando do host. Um
snapshot só é publicado após a transferência e a validação do arquivo. Mudanças
no inventário durante a cópia, nomes de objeto sem suporte e nomes que colidem
em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de objetos preservam os bytes atuais, não o histórico de versões
S3, políticas, metadados de objeto ou tags. Uma execução completa não é um
snapshot atômico entre serviços. Pause os processos de escrita quando a
consistência da aplicação for necessária. A restauração sobrescreve as chaves
arquivadas, mantém as demais intactas e exige um bucket existente. Se a
restauração for interrompida, reconcilie o destino antes de retomar os processos
de escrita.

Dumps de banco de dados usam um arquivo privado de preparação (staging) e um
único prazo para o processo local, compactação, gravações em arquivo e
publicação. O orçamento padrão de transferência de banco de dados é de 30
minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito
em [política de backup de banco de dados](./configuration.md#database-backup-policy).
O destino é criado de modo exclusivo; um arquivo existente nunca é sobrescrito.
O conteúdo do arquivo e o diretório que o contém são sincronizados antes que uma
publicação bem-sucedida seja confirmada. Se não for possível confirmar a
publicação ou a indexação, um destino completo é preservado e o erro informa o
arquivo e a incerteza. Inspecione esse caminho e o índice de backup antes de
repetir a operação.

Registros históricos `.meta.json` são removidos apenas depois que o índice
SQLite confirma de forma durável a mesma identidade e os mesmos metadados. Um
erro de banco de dados, um registro conflitante ou uma falha ao remover o arquivo
mantém a origem para uma tentativa posterior. Isso protege o índice; não
verifica se um arquivo consegue restaurar os dados da aplicação.

Solicitações com falha, captura parcial e uma execução de captura vazia retornam
um código de saída diferente de zero na CLI. Restaurações e alterações de
agendamento exigem uma confirmação positiva. Os comandos de leitura diferenciam
dados de diagnóstico ausentes de um índice vazio e ainda exibem stacks sem
cobertura quando não existem backups nem agendamentos. Uma execução agendada que
falhou anteriormente continua sendo um aviso em uma consulta de status
bem-sucedida.

`omnitron backup schedules` relata o orçamento efetivo de transferência de banco
de dados ao lado dos agendamentos e de seus últimos resultados; `--json` retorna
os mesmos dados de diagnóstico. Um orçamento expirado é uma operação com falha,
nunca um backup parcial bem-sucedido. Restaurações do PostgreSQL ignoram
arquivos pessoais de inicialização do `psql` e param no primeiro erro de SQL.
Nem um erro de SQL nem um timeout desfazem instruções já aplicadas ao destino: a
restauração não é uma transação única. Mantenha os processos de escrita parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar de
outra forma.

O encerramento de um cliente Docker local não prova que o comando dentro do
contêiner parou. O pipeline relata limpeza não resolvida em vez de afirmar o
término. O orçamento de banco de dados se aplica a cada dump ou restauração do
PostgreSQL neste daemon; transferências S3 e arquivos Tor têm limites
separados. Substituições por banco de dados e encerramento verificado de
comandos exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de
operação `OmnitronBackups` existente. Eles usam os mesmos recibos do
controlador; não há um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas não concluídas de backup e
restauração. Com um UUID completo, lê essa tentativa, incluindo seu histórico
terminal. A inspeção é somente leitura. O cancelamento e a reconciliação exigem
um administrador e a revisão exata que foi inspecionada. Uma revisão
desatualizada falha sem buscar outra mais recente nem repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou uma restauração.
`cancel` pede ao responsável que pare essa tentativa e aguarda sua confirmação
dentro do prazo limite. Uma reconciliação bem-sucedida pode retornar um backup
**com falha**: isso significa que a parada da execução foi confirmada, não que
um arquivo foi criado. Um resultado não concluído ou desconhecido retorna um
código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo
completo no erro JSON. Uma tentativa não revisada mantém sua reserva sobre o
recurso. Nenhum dos comandos promove um arquivo incompleto nem inventa um ID de
contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados
expirada traz o código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de
agir. Um recibo `failed` confirma que a execução terminou. Um recibo `unknown`
significa que o prazo expirou e a execução ainda precisa de reconciliação. O UUID
da operação vincula o recibo ao diagnóstico do daemon com a fase de
transferência e a contagem de bytes do arquivo. Em compilações anteriores,
procure a execução agendada correspondente ou o erro do daemon quando um recibo
relatar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor
não consegue estabelecer o resultado de um backup de banco de dados, um
administrador pode usar `omnitron backup acknowledge` para permitir um novo
backup sem afirmar que o anterior teve êxito, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a
revisão inspecionada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo certificado. Arquivos existentes e arquivos
de preparação (staging) não resolvidos permanecem intactos. O ID da operação
antiga não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos sobre esse
recurso permanecem bloqueados até que a reconciliação nativa confirme que a
execução antiga parou ou está ausente. O controlador recusa a revisão enquanto
ainda detém a tentativa ou está preparando uma transferência de runtime.
`backup operations` continua exibindo tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi registrada. Após uma
resposta interrompida, inspecione o recibo original em vez de repetir a decisão
com uma revisão mais recente. O cancelamento e a reconciliação mantêm suas
próprias verificações de resultado.

Para um controlador anterior a esse RPC, `--offline` usa o mesmo diário de
operações. Ele exige que todos os serviços gerenciados sejam parados pelo ciclo
de vida normal, o encerramento limpo do responsável registrado com evidência
nativa de processo e um runtime selecionado que ofereça suporte à revisão de
backup. O comando **não** para os serviços por conta própria. Prepare a janela
de manutenção e o rollback antes desse caminho; o comando online normal não
exige parada em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do
backend e a recuperação recusam um controlador que não consiga preservar seu
histórico e a restrição de restauração. O rollback precisa manter um backend
compatível, mesmo que as versões da aplicação ou do responsável pela execução
voltem às suas versões anteriores. Trata-se de uma decisão de admissão, não de
um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são
executados enquanto o daemon está parado. Captura ativa, restauração e retenção
agendada bloqueiam a transferência do backend. A preparação pausa a admissão de
agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também protege operações explícitas de
`OmnitronBackups.deleteBackup`. A remoção de arquivos é assíncrona, então a
exclusão de arquivos grandes não interrompe o RPC nem os heartbeats. A
restauração e a exclusão de um mesmo arquivo são serializadas; arquivos
independentes permanecem independentes. Uma exclusão é confirmada apenas após a
remoção dos arquivos e da entrada no índice. Em caso de falha, inspecione o ID
informado antes de tentar novamente: os arquivos podem já estar ausentes
enquanto o índice preserva a limpeza não concluída. A listagem nunca finaliza
essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferentemente de `remote daemons` — os nós são destinos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) de um worker registrado. Exige um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não possui nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e de CLI que interpretam resultados brutos de verificação de nós podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Ele classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Manter chave armazenada** para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara as amostras
retidas da origem com o PostgreSQL usando o timestamp original, o valor e os labels
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem como padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma confirmação com falha, tente novamente o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem deve oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como um no-op. Para um nó mais antigo com lacunas, prepare uma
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
| `--ssh-secret-stdin` | — | Prompt oculto no terminal ou leitura a partir de um pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Com `--ssh-secret-stdin`, um terminal interativo exibe um prompt mascarado: **Enter**
envia a senha ou a frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até o EOF; um único LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma
frase secreta da chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e ativa a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desativa a inicialização automática |
| `omnitron webapp status` | Lê o estado e o endereço publicado do contêiner |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 oferece um único ciclo de vida do Console para a CLI e o daemon. O comando start usa
o socket local de administrador do daemon em execução, bem como suas portas e sua
política de publicação configuradas. Os comandos status e stop inspecionam o Docker de forma independente, de modo que um
backend com falha não impede a parada do seu Console. Uma atualização de runtime revisada e ativa
reserva alterações do Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte à flag global `--json`. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. O comando start informa os campos observados
`running`, `healthy`, `port`, `url` e `autoStart`; stop informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não havia nenhuma configuração salva do daemon para
atualizar. O comando open aguarda o inicializador do navegador do sistema e informa `browserOpened`
e se precisou iniciar o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, quando o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação no Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado
aplicado não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor stdio MCP para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa a base de conhecimento |
| `omnitron kb status` | Saúde e estatísticas do índice da KB |
| `omnitron kb query <question>` | Testa uma consulta na KB |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (erro de RPC, erro de configuração, falha em gate ou bloqueador) |
| `2`  | Daemon inacessível, `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify` ou evidências incompletas em `stack diagnose` / `release status` |
| `3`  | Falha de autorização |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — acompanhe de forma restrita um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de agentes — nunca analise a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits do projeto e do
runtime. Veja [Releases e verificação](./releases.md) para os comandos de build, atestação,
transferência de armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e as contagens de aplicações ao lado das últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; ele não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e histórico de auditoria, não uma afirmação de que esses artefatos estejam atualmente em execução.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos, do bootstrap e do build do framework informado de cada stack.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O SHA-256 e a
contagem de bytes do arquivo identificam cada release correspondente no catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é restrita por limites de nós, arquivos e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena sua senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` exige o ID da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com tempo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação informada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados na conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Aceita `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui builds correspondentes do catálogo. `--apply` envia o plano após a qualificação de cada nó. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Veja [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo local de custódia via soquete Unix para aprovação bilateral Ed25519 + X25519 de vínculos de infraestrutura legados. Veja [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona CLIs de provedores do Agent Studio instalados localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local a um workspace de projeto ou sala de planejamento. Veja [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron em nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não confirmadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita de 16 a 1024 (padrão: 32); `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par composto por senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita de 1 a 500 (padrão: 50). |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers`
realiza um levantamento, `--leftovers rehearse` simula a remoção em transações
revertidas e `--leftovers apply` solicita a remoção efetivada. Inspecione o
levantamento e a política do projeto antes de aplicar a limpeza.

Os recibos dos planos de frota expõem `backupOperations` de cada alvo. A CLI e
o Console mostram seus IDs, revisões e recursos antes da aplicação do plano. Os
arquivos concluídos permanecem disponíveis. Uma tentativa finalizada não precisa
de cancelamento; tentativas alteradas ou novas tentativas ativas exigem uma nova
revisão. A reversão automática não tem permissão para cancelar backups iniciados
após o planejamento.

## Recuperação de frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita que o nó selecionado recupere
uma ativação de bundle a partir do seu recibo. Use o recibo produzido pela
operação correspondente; a recuperação não é uma nova release nem um comando para
implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma
independente das stacks de aplicação. As operações orientadas por manifesto usam
`expectedGeneration` para verificações compare-and-swap, evitando que um plano
desatualizado substitua um estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de link simbólico + confirmação em loopback (aceita `preparedOwnerRevision` e o `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro locatário ingresse
- `omnitron --json infra ingress recover` — reconcilia um diário de publicação ou de assunção interrompido

Veja [Ingress público pertencente ao host](./infrastructure.md#host-owned-public-ingress) para esquemas de manifesto e pré-requisitos de assunção.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` para as
locations de cada rota. Valide e aplique antes de alterar seus serviços ou
montagens estáticas. O HTTPS retorna `503`, `Retry-After: 60` e
`Cache-Control: no-store`; os demais proprietários mantêm suas rotas. Guarde a
geração anterior e a revisão do proprietário em manutenção para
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

Veja [Acesso ao Console](./access.md) para entrada de senha, paginação de contas e alterações atômicas de papel. Veja [Workspace SSH](./terminal.md) para fixações de host verificadas de forma independente, propriedade da sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina a inscrição revisada no host de comissionamento offline. Informe `--key-file` e `--output` para gravar a inscrição pública assinada. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas obtidas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente em uma impressão digital de host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal próprio |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos aceitam `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Veja [Workspace de arquivos](./files.md) para flags, exemplos, propriedade, limites e recuperação.

O JSON de parada e status da stack inclui uma `stopOperation` durável com
confirmação por nó. Uma resposta perdida não é confirmada, e a CLI encerra com
erro até que todos os nós obrigatórios confirmem a parada. Veja [paradas
confirmadas de stack](./projects.md#confirmed-stack-stops) para novas tentativas,
vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC alvo de
  cada comando da CLI
- [Console](./console.md) — o equivalente gráfico
