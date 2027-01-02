---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operador correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; migrações de aplicação podem ser
executadas sem um daemon ativo.

Use `omnitron <group> <command> --help` para consultar as opções na sua instalação. Esta página acompanha a [revisão de origem no índice da API](../reference/api-index.mdx). Certos comandos requerem um controlador mais recente do que o presente em um pacote publicado.

## Verifique um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por qualquer nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde verificar |
| --- | --- |
| Qual código emitiu a requisição? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma requisição remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transição de backend pode deixar os outros papéis em uma build anterior. |
| A observação está recente? | Confira **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um app em execução não tem PID? | Um grupo pode conter vários processos. Amplie a janela do terminal e consulte as linhas de processo recuadas para conferir os nomes, estados e PIDs. Um traço indica que nenhum PID foi fornecido para aquela linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a integridade e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecione uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no navegador.
Execute você mesmo o comando resultante no controlador pretendido.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo nome do projeto e da stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre
observações. A CLI verifica a geração, o PID e a contagem de reinicializações de
cada processo, junto com as evidências de release, inicialização e infraestrutura.
Uma mudança de identidade inicia um novo par de observações. Atingir o tempo
limite deixa a stack intacta.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Para uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                    |
| ----------------------------------------- | --------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e formatação   |
| `--version`                               | Exibe a versão da CLI                                     |
| `--help`                                  | Ajuda específica por comando                              |

Os comandos que oferecem suporte a `--json` retornam um único resultado
`{ "ok": true, "data": ... }` em stdout; erros usam `{ "ok": false, "error": ... }`
em stderr. A saída legível por máquina é um contrato explícito de ação. Comandos
sem suporte rejeitam a flag **antes de carregar ou executar sua ação**, com saída
`2`, código `JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não
executam a operação para só depois reclamar da saída. Isso também vale para
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter
sido concluída: inspecione o estado antes de tentar novamente. Comandos finitos
validam sua saída e drenam stdout e stderr antes de encerrar, de modo que
exportações volumosas de log permaneçam completas quando redirecionadas via pipe
para outro processo. Confira tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Atualizações locais de runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisão do SO** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Builds e releases do controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admissão de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topologia** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida e observação de apps** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Informações e sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalonamento** | `scale` |
| **Diagnósticos e armazenamento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparação de gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` captura explicitamente declarações
de dependência de bootstrap no SQLite privado sem iniciar aplicações. O comando
exige administrador, usa processos leitores separados e limitados e retorna falhas
por aplicação, preservando os últimos metadados obtidos com sucesso. As leituras
do grafo continuam disponíveis para visualizadores. Atualize após rebuilds de
aplicações ou dependências; consulte os horários de origem/captura e os avisos de
cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de uma release candidata preparada para uma stack local com
propriedade independente. O administrador pode capturá-las enquanto a release
anterior está em execução. Consulte [preparação de release local](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara a política
`capacity` declarada da stack com as réplicas configuradas, prontas e planejadas
e, opcionalmente, prepara adições elegíveis no rascunho de topologia.

`omnitron topology show <project> <stack>` lê o posicionamento configurado,
desejado e observado. `export` grava JSON portável; `draft <project> <stack> <file>`
salva um rascunho protegido por revisão; `plan` valida esse rascunho;
`apply <project> <stack> <plan-id>` aceita esse alvo. A aceitação não altera a
configuração executável nem executa uma migração. Consulte
[revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente
o banco de dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME`
seleciona um prefixo e `down --steps N` reverte um sufixo. `verify` sai com
código 2 quando a integridade é desconhecida ou diverge. `up` e `down` diretos
requerem uma instalação independente. Para uma mudança de esquema no controlador em
cluster, use o fluxo revisado de esquema do backend. Consulte
[configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida um candidato e
o artefato de reversão. Sem `--check`, ele substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` se recusa a substituir por preempção um backend ativo não relacionado; ele pode reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver
indisponível; `--check` nunca concede controle, grava recibos nem inicia um backend.
Executar uma recuperação revisada (`--review <sha256>`) exige um modo explícito:
`--certified-source` (sem checkpoint; para uma instalação de usuário gerenciada no macOS cuja
origem preparada e restaurada publicou um certificado de prontidão e depois foi encerrada sob uma
retenção `unconfirmed`), `--current-state` (sem checkpoint) ou
`--certified-candidate` (que exige tanto um `<checkpoint>` posicional quanto
`--check` ou `--review <sha256>`). Passar `--review` apenas com um
`<checkpoint>` posicional, sem `--certified-candidate`, é rejeitado para que uma
inspeção não possa executar a recuperação acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o armazenamento permanente sem ativá-la (emitindo `receiverRetentionProtocol: 1` para instalações administrativas do receptor e um JSON `RuntimeCopyRefused` com `kind: 'runtime-copy-refused'` quando as verificações de reserva pré-cópia recusam a operação antes da cópia). `omnitron backend installation [--recovery] --json` informa sua seleção de inicialização, a ativação inacabada e (com `--recovery`) os registros de recuperação. `omnitron backend select <sha256>` seleciona uma versão instalada somente enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador segue a CLI selecionada, mantendo o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma versão mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador sob o bloqueio de instalação. Ele não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar a reinicialização do proprietário, instale o candidato e, em seguida, execute a CLI dele contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

O resultado identifica as versões atual e proposta e o escopo de migração;
passar `--check-return <selected-sha256>` (incompatível com `--schema-plan`)
verifica os runtimes de implantação e de retorno, as migrações bidirecionais e as
prévias ao vivo da infraestrutura de inicialização a frio em uma única inspeção somente leitura (`returnCheck`).
O JSON também informa `directPairRestartProtocol: 1` quando a substituição direta a frio A→C
é suportada e `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) para aplicações executadas como serviço de usuário e gerenciadas pelo controlador que
precisam de uma nova entrega ou verificação de recibo antes de uma troca do proprietário. Você pode executar essa verificação enquanto as aplicações estão online. A seleção repete as verificações sob o bloqueio de instalação após o backend e o proprietário terem parado. Um worker supervisionado de forma independente com a coordenação de cluster desativada compara seu registro completo de migrações SQLite em ambas as versões. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário ativo. Use `backend upgrade --check` para essa decisão.

A revisão de backend a quente exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador
revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas próprias por meio de suas revisões no diário. O candidato ainda
valida o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização avulsa realiza uma nova admissão nesse mesmo comando; um `--check` separado
é uma inspeção, não uma aprovação persistente. Planos de frota e local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes suportados, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra um plano privado de transição. `omnitron backend guardian apply <plan> [--check]` o valida ou aplica/retoma enquanto mantém o proprietário de execução e os processos das aplicações. A versão existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis revisadas explicitamente. `omnitron backend schema apply <plan>` o aplica ou retoma sob o bloqueio compartilhado de migração. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre suas duas versões seladas. Pontes legadas, definições alteradas, bancos de dados de outra origem e transições locais de esquema de nó são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. Ele verifica o recibo privado publicado, as versões seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações mestre e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend informa essas capacidades.

### Recuperação após falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento não limpo do proprietário pode deixar processos de aplicação ativos. Um novo proprietário não consegue
adotar seus identificadores nativos de processo, e a inicialização comum recusa um recibo
não limpo do mesmo boot. Preserve as evidências da falha e prepare uma drenagem
e reversão específicas do nó antes de parar as aplicações remanescentes.

No macOS com launchd, ou no Linux com serviços de sistema systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Informe todos os
PIDs registrados antes da falha de aplicações, workers e descendentes como uma lista
separada por vírgulas, incluindo processos que não sejam Node. O plano vincula os tempos de vida dos processos, o boot
do host, os serviços configurados, o diário do controlador e o recibo não limpo do proprietário. O Linux
também registra os cgroups configurados; o macOS registra o domínio do launchd, a sessão nativa de
boot, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem
envia sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades antigas do proprietário estejam encerradas, ambos os serviços
configurados parados, os grupos de propriedade observados vazios, todos os tempos de vida registrados tenham terminado
e os sockets de execução ausentes no kernel. Observações desconhecidas ou incompletas,
bem como alterações na configuração, no diário, na sessão de boot ou no plano, recusam a recuperação. Apenas um socket
obsoleto comprovadamente pertencente ao proprietário pode ser removido. O recibo não limpo original é arquivado; ele
nunca é alterado para afirmar um desligamento limpo.

No macOS, essa comprovação abrange as identidades informadas, os descendentes observados e
os grupos de processos retidos. Usuários comuns do launchd não têm contenção equivalente a
cgroups: um processo já desanexado e adotado por outro processo pai que nunca foi registrado nesse
conjunto não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a inspeção de tempo de vida
de processos. O texto histórico de `kern.boottime` pode variar enquanto o mesmo kernel continua
em execução; um carimbo de data/hora alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando o texto difere. Um novo plano vincula o
UUID atual enquanto preserva o recibo original completo e seu hash. Planos antigos baseados
no texto de horário de boot devem ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para a inicialização normal. Identidades legadas ou malformadas do gravador de logs permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e
a recuperação prossegue apenas após o encerramento nativo ser comprovado.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio
de kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS usa seu
`lockf` nativo. O Node mantém o descritor de arquivo bloqueado após o encerramento do auxiliar; o término do processo
o libera sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável
de consumo também impede a repetição quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
eles não são atestações contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação pode ser restaurado apenas após um substituto ter
concluído um desligamento genuinamente limpo. Não prometa uma reversão incondicional para o binário antigo
após outra falha do proprietário. A adoção automática de processos órfãos não está
implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações do runtime local {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos. `omnitron runtime update`
é responsável por uma transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verificar os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instalar o candidato verificado e registrar a instalação atual, as seleções de stacks, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverificar e aplicar exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Ler o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceitar um candidato em operação totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Liberar a admissão interrompida antes do desligamento ou restaurar e inspecionar a instalação anterior após uma transição de processo |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Visualizar ou retomar aplicações adiadas após uma atualização de runtime em relação ao digest do plano registrado |
| `omnitron runtime update reserve <directory>` | Pré-alocar o contêiner candidato do Console sem parar os serviços em execução |
| `omnitron runtime update discard <directory>` | Liberar uma reserva não utilizada de contêiner do Console registrada por esta instância |

Defina `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progresso delimitados por nova linha em
stderr durante `omnitron --json runtime update`. Para um escopo de desenvolvimento inalterado
em um checkout limpo do Omnitron, `pnpm exec xec update local-auto --status`
inspeciona o recibo atual e `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
visualiza ou aplica o próximo commit qualificado por meio de `local-sync` (reutilizando o
runtime instalado verificado e o plano preparado correspondente de um
`--dry-run` anterior quando nada tiver mudado). Defina `OMNITRON_DEV_BUILD_ENV` para incluir na lista de permissões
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
repita uma operação incerta. Se o candidato já atender ao estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor nativo do Node; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build de release
local concluído exatamente para esse commit, plataforma, arquitetura e versão do Node.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou
solicitação de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer silenciosamente
a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova do sistema de arquivos
local ao processo referente ao seu destino verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não pode reativá-la.
Um novo processo ou uma cópia distinta faz a verificação de forma independente. Um caminho serializado e um
SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes simultaneamente. A instalação grava em disco (flush)
até 16 arquivos regulares simultaneamente e, em seguida, os diretórios após seus descendentes. Cada
fase aguarda a conclusão de sua E/S admitida antes de retornar uma falha, e a instalação
só publica após o sucesso da verificação e da durabilidade. Esses limites reduzem o
trabalho serial sem alterar a admissão de backup, estado ativo ou rollback.

Em builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o diretório
de build temporário. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção, qualquer erro e o status do worker de
limpeza pós-aceitação `automatic` em `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, também exibido como `cleanup` em
`xec update local-sync --status` e `xec update local-auto --status`;
a desativação automática libera referências de função obsoletas em
`runtime/local-updates/` somente ao longo de uma cadeia ininterrupta de transferências de propriedade
aceitas), ou
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspecionar e desativar runtimes instalados sem referência em
`$OMNITRON_HOME/runtime/releases/` (protegendo as 5 versões mais recentes, árvores
acessadas recentemente e referências ativas/de rollback/do Docker). Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. Commits locais limpos reutilizam uma
árvore `node_modules` congelada e verificada sob `.runtime-build.lock` (funcionando entre
checkouts `pnpm exec` independentes, reutilizando links de workspace selados para uma única
exportação de subcaminho aditiva sob `verifyDepsBeforeRun=error` aninhado estrito, falhando
rapidamente antes das leituras de payload em links ausentes ou hard links externos e lendo
clones APFS na ordem de gravação do store no macOS), e as verificações de espaço de build
detectam automaticamente volumes de suporte de imagens de disco do macOS (eleve o piso de
capacidade de 1/64, limitado a 1–8 GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Os subcomandos auxiliares de atualização do Xec também incluem `xec update revalidate`,
`xec update reattest`, `xec update deploy` (com suporte tanto ao systemd do Linux quanto às
políticas `kind: 'user'` do gerenciador de usuário), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sela uma preparação direta não confirmada por meio de um operador verificado independente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(desativa uma entrada obsoleta `pending: 'prepare'` do journal após uma instalação direta
aceita ou uma realocação histórica verificada; nunca uma aplicação incerta),
`xec update fetch <commit> ... --baseline-catalog <file>`
(separa os downloads de arquivos compactados dos bloqueios de leitura),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(gera um Pipeline somente leitura que mede o uso de disco alocado no Linux),
`xec host-operator <commit> ... --user-pair`
(registra um arquivo compactado verificado de gerenciador de usuário em `$OMNITRON_HOME/user-pair-operators/<review>`),
e `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(retoma uma preparação interrompida de release do GitHub com downloads por intervalo limitados).
O worker verifica a identidade do diretório
e o bloqueio de build antes da remoção. O runtime instalado e o recibo de
atualização permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano nomeia exatamente
as tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada continuam bloqueando a
admissão; eles nunca são tratados como cancelamento bem-sucedido.

A integridade da aplicação preparada permanece como o piso de aceitação até a
verificação final. Em `apply`, uma integridade pior é recusada antes da admissão ou de alterações
de processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas a melhoria
preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, funções e infraestrutura, continuam exigindo as verificações existentes.
As visualizações de infraestrutura em inicialização a frio validam gerações retidas de gateway de checkout de projeto
e rotulam recusas com códigos tipados de `issue`
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), de modo que um
serviço par não íntegro ou não verificado seja relatado separadamente do próprio
gateway (e `probe-pending` em uma alocação ativa inalterada pode se resolver dentro
do prazo de observação pós-inicialização).
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest completo de integridade. A comparação de sua
intenção de reinicialização exclui apenas os carimbos de data/hora `loadedAt` do projeto, de modo que recarregar definições
idênticas não invalida um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa funções, aplicações, integridade, observadores de código-fonte, definições de
inicialização retidas, o Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou prontidão explicitamente pendente pode se resolver dentro desse
limite. Uma intenção alterada ou propriedade externa recusa imediatamente. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente íntegro. Inspecione o recibo e reconcilie o estado
completo em operação, ou solicite a recuperação; nenhuma das duas operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` informa o orçamento de tempo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica o estágio, o motivo e qualquer PID informado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
nomear a aplicação que aguarda uma nova geração de processos.

Aplicar o digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console atual e as aplicações estão atendendo requisições. O ID nativo, a porta,
a configuração e o build montado devem corresponder ao plano. O recibo registra quando
a alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
o carimbo de build dele via HTTP. Uma resposta perdida do Docker é reconciliada com base no ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada do serviço
enquanto o contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização informa `The canonical Console belongs to another
allocation` e retém a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar
uma recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em atendimento seja estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o encerramento supervisionado. Ele libera o predecessor revisado
pelo ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente no nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o horário em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas
inacabadas listadas no plano. Uma tentativa já concluída é observada sem
repeti-la. Em seguida, o controlador
exige um certificado de recuperação recente e uma intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou uma revisão ativa alterada
exige uma nova revisão. O controlador em execução anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar agendamentos e admitir efeitos de backup. Os
agendamentos salvos são retomados após `accepted`, `rolled-back` ou `aborted` ser persistido, mesmo
que a resposta da CLI tenha sido perdida. Enquanto mantida, um único observador com escopo específico verifica novamente o
recibo após um segundo. Ele nunca limpa reservas de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` informa a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do encerramento, a atualização libera sua própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de rollback. Uma confirmação de liberação
perdida deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua informando toda a atividade e os bloqueios de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de stacks, a menos que toda stack
já tenha a revisão exata de preservação de infraestrutura salva. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação mais antiga,
verifique primeiro uma transição apenas do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Depois que essa transição for revisada e ativada, prepare `local-sync` novamente.
A etapa apenas do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização deles e mantém o backend atualizado para rollback do proprietário.
Consulte [transferência do backend](./backend-handoff.md) para ver seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um
snapshot verificado do sistema de arquivos (`RuntimeArtifact`) e aceita um callback opcional
`readDetails` executado entre a verificação de digest e a verificação final
de atualidade em passagem única. Um snapshot alterado invalida a
prova; ela não é uma autorização durável para executar ou ativar.

## Rastreie uma implantação {#trace-a-deployment}

Abra **Projetos → Implantações** e selecione a stack de destino. Confira se o ID do release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Estágio | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificação da cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada de PostgreSQL e MinIO nos nós registrados. |
| Ensaio de migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Teste de retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` gera uma definição vinculada ao release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificação de admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esse release. Revise seus bloqueios antes de parar qualquer coisa. |

### Recupere uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Uma resposta ausente por si só não permite saber se o destinatário já agiu.

- Para um release selecionado, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Forneça o `--release`, o digest de `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Confira se `--operation`, `--source-node` e `--source-host` correspondem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` pré-visualiza as aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de fornecer `--review`.

### Inspecione uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou o comando local equivalente `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador inativo e sua concessão (lease). Encerre apenas a concessão revisada na instância inscrita. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha o recibo dela junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                                |
| ---------------------------- | --------------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                           |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground`           | Executa o daemon conectado ao terminal ou supervisor                  |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                     |
| `--no-watch`                 | Desativa a observação de arquivos em todo o daemon                    |
| `--master`                   | Primeira execução: configura como master em um cluster                |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional     |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do console            |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, e não ao manipulador de saída da CLI. O processo continua servindo RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outra chamada `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — interrompe graciosamente cada projeto gerenciado, stack e
contêiner de infraestrutura pertencente a esta instalação autônoma. Emite apenas saída
em texto (rejeita `--json` e `OMNITRON_OUTPUT=json` com código de saída `2`
antes de iniciar) e sai com código diferente de zero se o encerramento falhar ou se o daemon não puder ser
alcançado.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade de ferramentas de build, a capacidade configurada dos builders, os jobs
ativos e na fila, e o suporte à publicação em armazenamento compartilhado. Aceita `--json` para
gates de CI ou pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado.
Aceita `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro.
Informe `--follow` para observar as transições de fase até que o job chegue a um estado final; aceita
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução pelo ID sem interferir nos slots ocupados por
outros projetos. Aceita `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lê a decisão de admissão de implantação para uma stack local ou remota usando o
mesmo método somente leitura da caixa de diálogo de implantação do Console. Aceita `--json` e
sai com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa a reinicialização de uma aplicação no mesmo owner e com contêineres retidos |
| `--add-application <name>` | Com `--infrastructure preserve`, revisa a adição de uma aplicação independente (sem dependências de inicialização ou migrações) em um destinatário com suporte a `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Com `--infrastructure preserve`, revisa o retorno de uma expansão de aplicação única (passe a revisão resultante para `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Verifica novamente uma fonte de substituição preparada exata |
| `--recovery-release <id>` | Revisa uma release de retorno qualificada para escritas no esquema migrado |
| `--recovery-run <uuid>` | ID da execução de qualificação nativa da release de recuperação |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona aplicações supervisionadas e admissão de primeira escrita para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física fechada nativa durante a inspeção de primeira escrita |

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon responde em seu socket. Código de saída `0` significa acessível;
código diferente de zero significa que o daemon está parado ou inacessível. Emite apenas saída em texto
(rejeita `--json` e `OMNITRON_OUTPUT=json` com código de saída `2`; use
`omnitron --json status` ou `omnitron --json health` para verificações estruturadas de
atividade).

### `omnitron kill` {#omnitron-kill}

Força o encerramento do processo local do daemon quando `omnitron down` não responde. Não
realiza a drenagem controlada das aplicações; inspecione os processos em execução e os recibos
do owner em seguida.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também controla os processos das aplicações, portanto uma
falha nele pode interrompê-los. A supervisão do sistema operacional e a supervisão de aplicações têm
responsabilidades distintas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige que o backend e o owner estejam parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço do owner/backend sem interromper processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço dedicada do Linux publica seu registro de supervisão verificado e retém o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. Instalar e iniciar exigem a revisão exata. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lê ambas as prévias de runtime retidas sob a identidade de serviço dedicada do Linux. |
| `omnitron service system-transition <operation>` | Supervisiona uma transição revisada do par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` também aceita o SHA-256 de um `prepared.json` anterior ao substituir um operador direto incompatível e recusado (o comando oculto `omnitron service system-seal` sela uma preparação direta não confirmada). |
| `omnitron service receiver-completion --request <base64url>` | Conclui uma instalação pendente de receptor passivo a partir da sua fonte verificada retida por meio de um inspetor independente, sem repetir o upload. |
| `omnitron service receiver-retention --request <base64url>` | Descarta apenas os arquivos duplicados verificados `source/` e `runtime.tgz` de um estágio anterior de receptor passivo após uma instalação sucessora comum. |
| `omnitron service user-enrollment --request <input>` | Inspeção somente leitura de registro no gerenciador de usuário do Linux (`--json` obrigatório; não emite desafio de lease nem realiza mutações). |
| `omnitron service user-operator <operation> --review <digest>` | Recebe ou inspeciona um operador inativo e qualificado do gerenciador de usuário do Linux (`inbox`, `place`, `inspect`) sob o lease ativo do Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara uma proposta do gerenciador de usuário do Linux sob o lease ativo do Fleet sem realizar nenhuma mutação. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula um operador verificado e um plano de usuário do Fleet no host registrado (ou inspeciona a aprovação retida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Executa uma única vez (`execute`) ou observa (`observe`) o comando exato aprovado do gerenciador de usuário sob o lease ativo do Fleet (o worker oculto `omnitron service user-pair-maintenance --selector <hex>` trata retenções revisadas do gateway). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspeciona ou recupera uma barreira legada de staging passivo durante uma transição de entrega do sistema Linux |
| `omnitron service recover-installation` | Inspeciona ou recupera uma instalação interrompida do serviço do sistema operacional |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando o serviço e o que ele reporta |

A preparação define por padrão ambas as funções para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e as capacidades declaradas devem atender aos requisitos do backend selecionado. Instale
com o mesmo hash do owner, hash do backend selecionado e escopo de serviço após o desligamento
revisado. Repita `service install --prepare` enquanto o serviço estiver parado para revisar diferentes
funções instaladas. O plano salvo ainda deve pertencer à mesma instância, diretório de
execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente como está, incluindo segredos ausentes do shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém correspondência estrita de funções sob o bloqueio de
operação de runtime e exige processos parados e serviços nativos quiescentes; apenas um
PID ausente não é suficiente. Ela não interrompe serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas do backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | Escopo (`--scope user\|system`) | O que é gravado |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (padrão para master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` no modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |
| Linux | `system` (padrão para slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` no modo residente) |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` mantêm o mesmo significado.
Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha inesperada ou um `SIGKILL` encerra de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira o comando `down` de
você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único fluxo de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, de modo que os dois nunca possam
se vincular ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos esbuild existentes antes da inicialização. Uma instalação de pacote reparada é
resolvida novamente mesmo quando os arquivos de código-fonte da aplicação não mudaram. CLI e RPC
reportam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização que falhou ou
está em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Preparar o hook do pnpm no workspace consumidor e o lockfile de distribuição |
| `omnitron sdk dev [checkout]` | Selecionar um SDK local e monitorá-lo; `--stack <name>` habilita a atualização de aplicações locais monitoradas; `--reuse-only <digest>` reutiliza um build verificado sem refazer o build |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Gerar o build do SDK, iniciar uma árvore de trabalho local parada na infraestrutura revisada e continuar monitorando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verificar importações e mostrar a origem ativa. Para uma stack, comparar suas saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. `--explain` executa um diagnóstico offline dos metadados locais do registro, da revisão/árvore do checkout, do lockfile/entradas, das versões resolvidas do SDK e de `previous.identity` (`device-changed-without-uuid`; novos recibos no macOS vinculam UUID do volume APFS + inode) sem contatar o proprietário (`admission: "not-checked"`). Oferece suporte à opção global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirmar uma única nova inicialização `preserve` (ou uma alteração restrita aos `staticCheckoutFiles` declarados) em um SDK de registro aceito e inalterado, sem afetar outras stacks. Aceita IDs completos de commit do consumidor em letras minúsculas nos formatos SHA-1 (40 caracteres hexadecimais) ou SHA-256 (64 caracteres hexadecimais), correspondentes ao formato de objeto do repositório. |
| `omnitron sdk prepare [checkout] --check` | Verificar se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecionar uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisar os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaurar ou preparar uma transição revisada de SDK de registro congelado com artefatos explícitos de rollback (verificando IDs de objeto completos SHA-1/SHA-256 do consumidor; em uma primeira transição sem recibo prévio do SDK, pode reter um único patch exato com commit de `@omnitron-dev/prism` para rollback em `plan.before.rollbackPatch`; defina `OMNITRON_SDK_INSPECTION_PNPM` com o caminho absoluto de um binário do pnpm ao inspecionar um projeto local paralelo que fixa uma versão diferente do pnpm) |
| `omnitron sdk vendored` | Restaurar os arquivos compactados do SDK incluídos em commit e verificar a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaurar os bytes retidos do SDK e os vínculos de dependência sem refazer o build nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O observador é executado em primeiro plano no `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após encerrar.

`recover` exige uma transição retida com propriedade de arquivo verificada e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local nomeada. Ele
se recusa a sobrescrever edições não relacionadas ou saídas cuja propriedade não tenha sido registrada
antes de um build ou instalação interrompidos. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica que estão prontas. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor Node nativo e os digests de saída. Ele só reporta um build atualizado
quando eles correspondem ao checkpoint de build salvo. Código-fonte ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem `sdk dev` para refazer o build; a inspeção
nunca instala, gera builds nem reinicia aplicações.

Para uma stack que executa uma instalação confirmada do SDK de registro, `sdk status --stack`
também verifica novas gerações de aplicação produzidas por uma cadeia de atualizações de runtime
`local-sync` aceitas (usando a linha de base somente leitura `registrySdk`
anexada por `runtime update prepare` quando um `registeredPath` vinculado é resolvido para
seu `root` físico e as gerações em atendimento, o ID do proprietário, o ID de parada retido e
o inventário coincidem entre prepare, admit, restore e accept). `registrySdk` é
apenas evidência de linha de base para `sdk status --stack` — ele nunca altera recibos de instalação
nem autoriza seleção, recuperação, reconciliação ou migração do SDK, e
não pode ser emitido por um plano abortado, rollback, parada/inicialização simples,
`preservationRenewal` ou checkout alterado. Durante a retenção do SDK, as linhas de progresso
reportam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos (e uma vez em `verify`).

O monitoramento do SDK usa o Xec Loader para observação do sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento sem suporte ou ilimitadas produzem um erro explícito. Salvamentos atômicos são detectados, as alterações são agrupadas e as edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um ciclo de rebuild. O cancelamento fecha os observadores e aguarda a conclusão do build ativo.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registrar um repositório uma vez |
| `omnitron project configuration list <project>` | Listar as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importar todas as stacks de origem; opcionalmente, `--registration` preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaurar uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; oferece suporte à opção global `--json` |
| `omnitron project list` (alias `proj list`) | Listar projetos registrados |
| `omnitron project remove <name>` | Remover o registro (não exclui arquivos) |
| `omnitron project scan` | Analisar os bootstraps das aplicações e reportar seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam as implantações e a
infraestrutura a um subconjunto dos aplicativos do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Criar uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Excluir uma stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Status por aplicativo na stack (e espera opcional pela confirmação da implantação remota) |
| `omnitron stack progress <project> [stack]` | Observação mais recente de transferência remota por stack, nó e aplicativo, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações somente leitura de pré-requisitos e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Pré-visualização ou confirmação pelo administrador de [observações de contêineres preservados](#revalidate-local) (`--checkout-restart` faz a ponte com um backend local anterior à recuperação de reinicialização do gateway de checkout). Mantém as aplicações paradas ou em execução, conforme encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Pré-visualização ou confirmação pelo administrador de um [recarregamento Lua do gateway local](#reload-local-gateway) em uma stack local de working-tree em execução com contêineres preservados (`--revalidate` verifica após uma reinicialização do Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisar uma alteração no gateway local após uma inicialização a frio sem iniciar aplicações.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Buscar uma release ausente no armazenamento configurado, verificar a admissão do destino e preparar os arquivos em uma stack local ou remota |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Iniciar a stack. Uma release explícita se torna a seleção local durável. Inicializações posteriores a reutilizam. Com `--infrastructure preserve`, `--add-application` / `--return-expansion` aplicam ou revertem uma expansão de aplicação única. |
| `omnitron stack start <project> <stack> --working-tree` | Iniciar uma stack local parada a partir de seu código-fonte registrado e limpar sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retomar a release retida nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados saem com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O comportamento padrão encerra as aplicações e os contêineres, retendo os volumes. Adicione `--keep-infrastructure` para parar as aplicações preservando os contêineres e a propriedade. Use o mesmo modo e digest para a execução. |
| `omnitron stack runtime <project> <stack>` | Mostrar detalhes de runtime (contêineres, portas) |

Uma parada de manutenção apenas das aplicações também desativa a retomada automática de aplicações
e preserva a release selecionada. Uma reinicialização do backend ou do proprietário não a inicia
novamente; use um `stack start` explícito. Ambos os modos de parada compartilham as mesmas permissões,
revisão, barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas sua geração observada
tiver mudado, um administrador poderá revisar as evidências no backend em execução.
Isso exige uma stack local registrada que seja proprietária de sua infraestrutura, uma
alocação retida e uma aprovação existente de inicialização com preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na pré-visualização.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece atual. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de sua própria revisão, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário, configuração
ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas inicia aplicações,
provisiona contêineres, seleciona uma release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de working-tree em execução, com propriedade independente e um contêiner
de gateway preservado, um administrador pode revisar e recarregar um único arquivo
`lua/*.lua` existente (modo `0644`) alterado entre dois commits Git distintos de 40 caracteres
sem parar as aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A pré-visualização lê ambos os commits a partir dos objetos Git locais, verifica se o HEAD, o índice
do Git e os arquivos montados ativos correspondem a `--to`, valida as quatro montagens somente leitura
do gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
e retorna `operation: "reload"` (ou `"adopt"` quando um recarregamento confirmado anteriormente
aguarda apenas a reconciliação do monitor) junto com um `digest` SHA-256 de 64 caracteres.
Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

O recarregamento testa a configuração do OpenResty, registra um recibo privado de intenção em
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um sinal `HUP`,
espera pelos workers substitutos sob o mesmo processo mestre e renova a aprovação de inicialização
salva apenas quando `launch` for `renew`. Se o reconhecimento RPC for perdido
durante a confirmação, a CLI sairá com código diferente de zero com `outcome: "unknown"` e não
tentará novamente de forma automática; inspecione a stack e faça uma nova pré-visualização antes de
tomar outra ação.

Para uma stack local desativada, use `--retained-stop <uuid>` com a parada `--keep-infrastructure` atual concluída (uma parada de gateway a frio em que nenhum monitor de infraestrutura ativo está em execução define `coldGateway: true` em `stack stop --keep-infrastructure --dry-run` e exige confirmação independente de inventário além de um `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` e `--retained-stop` são mutuamente exclusivos, e `--retained-stop` deve ser um UUID v4 em letras minúsculas. Verifique cada ID de contêiner retido, horário de início e hash Lua. Mantenha os mesmos commits e o mesmo UUID de parada ao adicionar `--review <digest>`. A pré-visualização e a confirmação informam `savedStart: null` e `launch: "separate-review-required"`. As aplicações permanecem paradas. O recibo do gateway não autoriza um SDK, backup ou migração de banco de dados.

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

A inicialização com preservação verifica novamente a admissão da release e as evidências nativas de infraestrutura.
Ela ignora o provisionamento, a configuração inicial, as migrações, os uploads estáticos e o provisionamento
de ambiente; uma incompatibilidade recusa a inicialização. Uma alteração no runtime ou no caminho instalado
pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de preservação. Uma
inicialização simples ou inicialização automática não pode substituí-la silenciosamente por reconciliação. A opção explícita
`--infrastructure reconcile` é uma operação de provisionamento, configuração inicial e
migração revisada separadamente. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` significa que as verificações de pré-requisitos foram aprovadas, possivelmente com
criação/downloads planejados; `1` significa que foram encontrados bloqueios; `2` significa que as evidências estão incompletas
ou que a solicitação falhou. Uma verificação de pré-requisitos bem-sucedida não certifica migrações
de banco de dados nem a inicialização da aplicação. Nenhum provisionamento ou migração é realizado.

As verificações locais do Docker incluem propriedade declarada dos contêineres, alterações de especificação,
saúde, disponibilidade de imagens e volumes nomeados, bind mounts e conflitos de portas do host.
As verificações remotas do host de destino permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a configuração carregada pelo
daemon; recarregue-a após editar os arquivos de configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturar declarações de implantação portáveis na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Ler a configuração pública do host e os digests de unidade da release e do destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atestar uma configuração privada instalada e autorizar uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalar as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verificar subendereços da mainnet do Monero emitidos em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisar a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento (confirme as inicializações com `stack confirm-start --journal-run <ids...>`). |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do runtime e os dados da aplicação após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida da aplicação {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar seu registro (exibindo `Source build <state> · attempt <N> · accepted <N|none>` quando presente), `omnitron watch suspend <app>` para pausá-lo enquanto o processo está em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para futuras alterações.

Esses comandos aceitam um argumento `[app]`. Sem uma aplicação informada, eles
operam sobre **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` emitem apenas saída de texto e rejeitam `--json` e
`OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json`
para uma observação estruturada do estado resultante da aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega sequencialmente os processos filhos supervisionados de uma aplicação bootstrap nomeada, interrompendo na primeira falha de um filho, mudança de identidade ou tempo limite de integridade de 30 segundos. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após um recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela é encerrada com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Sempre confirme o estado observado da aplicação com `omnitron list --json` após uma mensagem de daemon indisponível ou queda de conexão, em vez de tentar novamente às cegas. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão da aplicação em uma stack habilitada. Uma inicialização posterior da stack ou uma recuperação de boot
pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedida como
garantia de que uma porta ou identidade de carga de trabalho permaneça disponível para uma substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não é um substituto
para excluir uma única aplicação enquanto suas irmãs permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a
barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe
essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir a configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [modelo inicial de projeto](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada é
uma entrada da topologia de processos da aplicação, e duas de suas colunas mostram
algo que um único número não consegue expressar.

Uma entrada de pool — que declara `instances > 1` — executa vários
processos e a linha exibe um de seus PIDs, por isso também mostra
a contagem ativa de workers: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela é exibida como `×1/2` em
amarelo; o `doctor` reporta a mesma divergência como uma constatação.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações dessa linha.
O supervisor mantém uma contagem de reinicializações por filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que ela
não é rastreada. `0` faria com que "nunca reiniciado" e "não contabilizado"
parecessem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID a linha exibe —
e não o da aplicação. Um filho que reiniciou há uma hora sob uma aplicação que
está no ar há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores limitados que a seção **System** do Console. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o destino, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio do host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

Uma inicialização de stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado não confirmado. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para saber mais sobre preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas em tempo real |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex da mensagem |
| `--file` | Lê a partir de arquivos de log (fallback automático quando o daemon está offline) |
| `--status` | Exibe o status da captura local, da fila durável e do commit no banco de dados |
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
a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel interativo no terminal que exibe em tempo real o status por processo, CPU, memória RSS
e contagens de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de integridade do daemon e da aplicação com base nos indicadores `titan-health`.
Omita `[app]` para ver o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral estiver degradado ou não íntegro.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores RPC e confirmação de
armazenamento de métricas (`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas, contadores de tabela, `databaseBytes` do banco de dados inteiro, tamanhos de relações (`metrics_samples`, `logs`, `sync_ingested`) e tamanhos/varreduras de índices de `metrics_samples` usando o perfil PostgreSQL local do plano de controle |

### `omnitron telemetry reset` {#telemetry-reset}

Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Administradores podem pré-visualizar o tamanho do histórico selecionado com `--dry-run` (o padrão). `--scope` aceita `metrics`, `logs` ou `both`. `--review` e `--receipt` exigem um UUID v4 em letras minúsculas e não podem ser combinados entre si nem com `--dry-run`; flags `--scope`, `--review` ou `--receipt` duplicadas e argumentos posicionais excedentes são rejeitados. Uma redefinição exclui permanentemente esse histórico para todas as aplicações no banco de dados PostgreSQL do controlador (`public.metrics_samples` e/ou `public.logs`), incluindo cópias sincronizadas. Registros de auditoria, recibos de sincronização, arquivos de log, backups e bancos de dados remotos permanecem intactos. Entradas na fila ou novas entradas podem aparecer após a redefinição.

Confirme uma única vez com `--review <uuid>` na mesma sessão e no mesmo escopo dentro de dois minutos. Falhas de validação antes do início reportam `outcome: "not-started"`. Se a resposta de confirmação for perdida, a CLI encerra com status `1` e retorna `{ scope, outcome: "unknown", receiptCommand }`; inspecione `--receipt <uuid>` com o mesmo escopo em vez de repetir a redefinição.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode se sobrepor a uma verificação de aplicação com falha. Sem um
nome de aplicação, inclui todas as aplicações locais e a infraestrutura declarada das stacks.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo legível por humanos quanto o modo JSON encerram com status 1 quando qualquer verificação estiver degradada ou não íntegra;
a saída JSON preserva as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Faz a varredura de contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para identificar processos e contêineres gerenciados pelo Omnitron
ainda não rastreados no registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um número inteiro seguro positivo. Um pool fixo aceita de 1 até o valor
configurado em `maxInstances` (ou o tamanho declarado quando nenhum máximo estiver configurado).
Um pool automático mantém seu tamanho inicial declarado como mínimo e usa o
máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera a composição em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado e o escalonamento automático permanece
ativo. O resultado informa a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação,
a observação e `lifetime: "until-restart"`. Se uma solicitação enviada atingir o tempo limite ou
seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma varredura em toda a instalação, relatando problemas com as
evidências que os identificam e o comando que os corrige.

O comando lê o banco de dados diretamente, em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu ainda responde perfeitamente
bem às chamadas RPC.

**O que ele examina.** O `id` de cada achado começa com a área de
origem, portanto esta tabela segue a mesma lista usada na saída:

| Área | O que ela verifica |
| ---- | ------------------ |
| `daemon` | Se ele responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que declaram em comparação às portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, a atualidade de suas sondas nativas (`infra.health-probe`), margens de capacidade de armazenamento/MinIO e cobertura da política de jobs (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, tabelas necessárias ao daemon, migrações pendentes e tamanho/inchaço (bloat) das tabelas `public.logs` e `public.metrics_samples` (incluindo a idade da linha mais antiga e a orientação para pré-visualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Arquivos-fonte mais recentes que sua saída de build, arquivos-fonte nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se o proxy dele alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição predominante quando nenhuma mensagem isolada domina; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | A configuração de cada projeto registrado, lida diretamente do arquivo e não do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, garantindo que nenhuma lacuna passe em silêncio |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |
| `--volumes-only` | Inspeciona volumes montados sob demanda (agrupados por impressão digital do socket, dispositivo e ID do sistema de arquivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara as observações atuais de volumes montados com um snapshot JSON salvo de `--volumes-only` |
| `--storage-job <file>` | Verifica um JSON local de `StorageJobPolicy` (`<= 128 KiB`, de propriedade do chamador, sem links nem permissão de escrita para grupo ou outros; mutuamente exclusivo com `--compare-volumes`) em relação a `OmnitronInfra.observeStorage()` sem reservar espaço nem verificar gravações (`data.jobCoverage`, `writeVerified: false`, achado `infra.storage-job` em caso de cobertura incompleta) |

O código de saída é `1` quando qualquer achado tem severidade `error`, funcionando
assim como gate de CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não pode ser
executada é relatada separadamente de outra que rodou e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações junto com ele, e um
daemon que não responde derruba sete. Sem essa seção, uma lacuna silenciosa
e um resultado limpo são exibidos de forma idêntica, apontando o operador
em direções opostas.

No modo `--json`, essa mesma distinção aparece em dois campos:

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
analisado". Um gate que lê apenas `ok` não consegue diferenciar uma instalação
saudável de uma não examinada.

Estes achados carregam um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual a verificação teria sido relatada, ou `prefix.*` quando uma verificação
relata vários.

Vale conhecer `project.config-unloadable` antes de precisar dele: o daemon
se recusa a iniciar com uma configuração que não consegue carregar, em vez de
iniciar sem aplicações, portanto esse achado é exatamente o que um
`omnitron up` com falha no diretório daquele projeto teria indicado. A
verificação lê os arquivos em vez de consultar o daemon, pois um daemon
mantendo uma configuração carregada horas atrás não tem como informar que o
arquivo foi editado desde então.

### `omnitron storage roots` {#omnitron-storage-roots}

Pré-visualiza ou salva as identidades locais de sistema de arquivos da instância (`device` + `inode`)
para reservas opcionais em lote de armazenamento do controlador (inicializáveis via
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` e
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Adicione `--native` para apontar diretamente para o host local nativo. Em um daemon
mestre gerenciado com raízes virtuais configuradas, essas raízes também ativam a
[proteção de reserva de métricas do controlador](./observability.md#virtual-host-reserve-protection).
Consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico detalhado para uma aplicação — serviços expostos, detalhamento de
memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid\|dot\|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um único token e ao respectivo fecho |
| `--direction <ancestors\|descendants\|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando parecem JSON; caso contrário,
são tratados como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após mesclar as
sobrescritas de projeto, de stack e por aplicação), com os valores secretos
ocultados por padrão. Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto claro (apenas `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papel e processo](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um daemon remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os daemons remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspeciona os papéis em execução, as observações do proprietário e os processos de aplicação por alias ou pelo UUID exato do nó registrado (passe `--health` para incluir a saúde atual do daemon e da aplicação com códigos de falha delimitados) |

## Operações de frota {#fleet-operations}

Operações agregadas entre todos os daemons remotos (e o daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status de toda a frota |
| `omnitron fleet health` | Saúde de toda a frota |
| `omnitron fleet metrics` | Métricas agregadas de toda a frota |
| `omnitron fleet list` | Lista os membros da frota com a atualidade do heartbeat e as revisões ativas de retenção de alocação |
| `omnitron fleet drain <member-id> [--apply]` | Pré-visualiza (padrão) ou aplica uma retenção de alocação para o endpoint exato; os processos em execução permanecem ativos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove a retenção de alocação caso esse membro apresente sinal de heartbeat atualizado (`<= 30s`) e revisão correspondente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Pré-visualiza ou remove uma retenção de alocação de um membro offline e o marca como offline (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica um pool local de assets estáticos publicado anteriormente em relação aos bytes fixados de requisição e de recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa uma transição direta de sistema Linux e a pré-visualização salva de boot de rollback sem interromper cargas de trabalho |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Conduz ou inspeciona uma transição de sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` exige `--review <sha256>` do digest do recibo aceito pelo host em `runtime update status --journal` para a reconciliação de uma instalação direta concluída de forma independente em um plano schema-5 ainda não tentado |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sela uma preparação direta de Linux não confirmada por meio de um operador verificado independente, sem iniciar substituição |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Conclui ou inspeciona uma instalação não resolvida de receptor passivo usando um inspetor instalado independente |
| `omnitron fleet rollout user-enrollment <file>` | Inspeciona em modo somente leitura um gerenciador de usuário Linux inscrito antes da construção de uma `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Posiciona ou inspeciona um arquivo de operador de gerenciador de usuário Linux revisado sem ativação |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observa um gerenciador de usuário Linux registrado e retorna um plano para aprovação em separado |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entrega um plano revisado de gerenciador de usuário ao destinatário registrado sem aplicá-lo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Executa uma vez (`execute`) ou observa (`observe`) o comando exato aprovado para o gerenciador de usuário |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para os assets da aplicação, consulte [staging e publicação de gateway](./releases.md#prepare-gateway).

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
| `omnitron secret set <key>` | Armazenar um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Ler um segredo descriptografado |
| `omnitron secret list` | Listar todas as chaves (valores ocultos) |
| `omnitron secret delete <key>` | Excluir um segredo |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializar ou rotacionar atomicamente `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de um único segredo JSON do cofre `{ "user", "password" }` para [verificações de integridade JSON-RPC limitadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` conecta-se ao controlador local ativo selecionado,
executa uma leitura no cofre, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) e os
tokens de credencial ASCII imprimíveis (rejeitando `"`, `#`, `\` e `:` em `user`),
serializa gravadores concorrentes por meio de um diretório de preparação
`.{name}.pending` com permissão `0700`, executa `fsync` no arquivo e no diretório
pai e renomeia atomicamente `health.netrc` para o local final. O comando recusa
links simbólicos, hardlinks, arquivos não gerenciados, modos/UIDs incorretos ou
tamanho > 4096 bytes; um gravador interrompido deixa `.{name}.pending` bloqueando
novas sincronizações até que o operador verifique o encerramento e limpe o
diretório de preparação. Monte o diretório pai como somente leitura no contêiner
em vez de vincular o arquivo diretamente.

O daemon armazena um envelope criptografado em seu armazenamento de estado SQLite;
o antigo `~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em
execução detém a propriedade das gravações no cofre. Uma gravação RPC rejeitada
nunca recorre à alteração de seus arquivos.

Omita o valor para inseri-lo sem eco em um terminal ou forneça-o por uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um único LF ou CRLF final é
removido. Entradas vazias e fontes conflitantes (posicional/`--stdin`) são
recusadas. Valores posicionais continuam compatíveis, mas emitem um aviso porque o
histórico do shell e os argumentos de processo podem expô-los. `secret get`
imprime o valor deliberadamente; use-o somente quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências
limitam qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não
elimina a necessidade de proteger a frase secreta do cofre, os backups de estado e
a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal SSH stdin do Xec, em vez de incorporar credenciais em argumentos de comando.
A concessão (lease) de implantação existente continua delimitando essas operações.
A configuração do nó é materializada em arquivos privados (0600) para que as
aplicações possam reiniciar de forma independente do controlador; um administrador
desse host pode lê-la. A saída da migração usa o ocultador comum de diagnósticos,
mas as aplicações ainda devem evitar imprimir os próprios valores secretos.
Migrações com falha ou interrompidas não são repetidas automaticamente: inspecione
o ledger delas antes de decidir se devem ser executadas novamente.

## Implantação {#deployment}

### Implantação de projeto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` executa um pipeline de implantação registrado de etapa
única (verificado em relação a `OMNITRON_DEPLOYMENT_TARGET` — consulte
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

Você também pode implantar ou reverter uma release compilada diretamente por meio
de `omnitron stack start <project> <stack> --release <id>`. Retornar a uma release
anterior usa o mesmo fluxo de trabalho revisado com o ID anterior. Para uma stack
local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: eles saem com
código diferente de zero sem alterar aplicações porque seu antigo caminho por
aplicação não conseguia instalar uma versão solicitada nem restaurar um artefato
anterior. As mutações RPC correspondentes também recusam antes de qualquer
alteração no banco de dados ou em processos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma
release com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Exibe os endereços onion de serviços ocultos do Tor para cada contêiner Tor nesta
máquina ou restringe a exibição a um único `[project]` e `[stack]`. Oferece suporte
à opção global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencie os contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados por meio de `omnitronConfig.infrastructure` de cada
aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisionar e iniciar todos os serviços de infraestrutura |
| `omnitron infra down` | Remover os contêineres pertencentes à configuração autônoma atual e preservar seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecionar este host ou consultar uma stack registrada e exibir seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualizar os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abrir o shell PostgreSQL da stack local ou executar SQL uma vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abrir o shell Redis da stack local ou executar um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisar (`--dry-run`), executar (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspecionar (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`); adicione `--release <id> --ledger <file>` para migrações preparadas de releases locais com ledgers por programa. Sem `--stack` em um ecossistema autônomo, executar os scripts `pnpm run migrate` do workspace em ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recriar os contêineres pertencentes à configuração usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação autônoma. Para projetos que declaram stacks nomeadas, use o ciclo de vida de projeto e stack para provisionar ou remover contêineres. Um nó inscrito exige admissão pelo protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validar uma definição JSON e seu grafo de dependências offline |
| `omnitron pipeline list` | Listar todos os pipelines |
| `omnitron pipeline show <id>` | Inspecionar uma definição e sua revisão atual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Criar uma definição JSON ou substituir a versão revisada sem sobrescrever edições concorrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persistir uma solicitação revisada estável sem executá-la |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Assumir e iniciar uma solicitação preparada uma única vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continuar um ponto de verificação revisado sem repetir o trabalho concluído |
| `omnitron pipeline reconcile <runId>` | Inspecionar recibos de inicialização remotos sem despachar novo trabalho |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Ler a revisão atual e enviá-la para execução |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecionar etapas, tentativas, status, saída retida e verificação opcional de recibo do shell |
| `omnitron pipeline cancel <runId>` | Solicitar o cancelamento e aguardar a execução sob sua propriedade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições de código-fonte. Execuções com falha, canceladas ou interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Fazer backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Capturar o conteúdo atual de objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Capturar a identidade onion de uma stack |
| `omnitron backup full` | Percorrer os bancos de dados de stack, os buckets MinIO declarados, as chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Listar backups com ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaurar para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agendar um banco de dados, todos os bancos (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Exibir os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Cancelar um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`,
configure uma
[exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. Sua saída em JSON inclui
as `scheduledDatabaseExclusions` carregadas e os `excludedDatabases` de cada
execução. Um `omnitron backup create catalog/dev/cache` manual continua
capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura
mantida enquanto os gravadores da aplicação estão parados continua acessível.
O daemon verifica a propriedade do contêiner e usa seu ID imutável. O índice de
backups registra o projeto, a stack e o bucket; uma restauração recusa uma
origem indisponível em vez de escolher outra stack. Arquivos de backup legados sem
metadados de origem exigem exatamente um destino local elegível. Arquivos de
backup de objetos legados referem-se ao bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

A criação e a restauração exigem um administrador. Os clientes CLI e Console
compartilham o contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo
inventários de buckets não declarados e falhas. Ela cobre os recursos
provisionados no daemon receptor e não contata daemons remotos automaticamente.
O inventário de buckets MinIO vem dos `buckets` declarados da stack. A captura
explícita de artefatos pode informar outro bucket nesse mesmo serviço
provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup
compartilhado com concorrência limitada. Cada operação possui um diretório
privado de credenciais; as credenciais não aparecem nos argumentos de comando
do host. Um snapshot só é publicado após a transferência e a validação do
arquivo de backup. Alterações no inventário durante a cópia, nomes de objetos
não suportados e nomes que colidem em um sistema de arquivos portátil causam uma
falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, e não o histórico
de versões S3, políticas, metadados de objeto ou tags. Uma execução completa não
é um snapshot atômico entre serviços. Coloque os gravadores em repouso quando a
consistência da aplicação for necessária. A restauração sobrescreve as chaves
arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a
restauração for interrompida, reconcilie o destino antes de retomar os
gravadores.

Os dumps de banco de dados usam um arquivo privado de preparação (staging) e um
único prazo para o processo local, a compactação, a gravação de arquivos e a
publicação. O limite de tempo padrão de transferência de banco de dados é de 30
minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito em
[política de backup de banco de dados](./configuration.md#database-backup-policy).
O destino é criado de forma exclusiva; um arquivo existente nunca é
sobrescrito. O conteúdo do arquivo e o diretório que o contém são sincronizados
antes que uma publicação bem-sucedida seja confirmada. Se a publicação ou a
indexação não puderem ser confirmadas, o destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups
antes de repetir a operação.

Os registros históricos `.meta.json` são removidos somente depois que o índice
SQLite confirma de forma durável a mesma identidade e os mesmos metadados. Um erro
de banco de dados, um registro conflitante ou uma falha na remoção do arquivo
mantém a origem para uma tentativa posterior. Isso protege o índice, mas não
verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Requisições com falha, captura parcial e uma execução de captura vazia retornam
um código de saída diferente de zero na CLI. Alterações de restauração e de
agendamento exigem confirmação positiva. Os comandos de leitura distinguem dados
de diagnóstico ausentes de um índice vazio e ainda exibem as stacks sem cobertura
quando não há backups ou agendamentos. Uma execução agendada que falhou
anteriormente permanece como aviso em uma consulta de status bem-sucedida.

`omnitron backup schedules` informa o limite de tempo efetivo de transferência
de banco de dados e `databaseFreshness` (`source: 'postgres-index'`, dividindo
os bancos de dados PostgreSQL locais inventariados em `withinSchedule`,
`overdue`, `missing`, `unscheduled`, `excluded` e `unconfirmed`, além de
`unreachableStacks` e `inventoryIncomplete`, também incluídos em
`omnitron backup list`) ao lado dos agendamentos e de seus últimos resultados;
`--json` retorna os mesmos dados de diagnóstico. Um limite de tempo expirado é
uma operação com falha, nunca um backup parcial bem-sucedido. As restaurações
PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no
primeiro erro SQL. Nem um erro SQL nem um tempo limite (timeout) revertem as
instruções já aplicadas ao destino: a restauração não é uma transação única.
Mantenha os gravadores parados e inspecione o destino antes de decidir se deve
restaurar novamente ou recuperar de outra forma.

O encerramento de um cliente Docker local não comprova que o comando dentro do
contêiner parou. O pipeline relata a limpeza pendente em vez de afirmar que houve
término. O limite de tempo do banco de dados se aplica a cada dump ou
restauração PostgreSQL neste daemon; transferências S3 e arquivos de backup Tor
têm limites separados. Substituições por banco de dados e término verificado de
comandos exec dentro de contêineres não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de
operação existente de `OmnitronBackups`. Eles usam os mesmos recibos do
controlador; não existe um registro de jobs separado na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não
concluídas. Com um UUID completo, lê essa tentativa, incluindo seu histórico
final. A inspeção é somente leitura. O cancelamento e a reconciliação exigem
um administrador e a revisão exata que foi inspecionada. Uma revisão
desatualizada falha sem buscar uma mais nova nem repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou restauração.
`cancel` solicita que o responsável interrompa essa tentativa e aguarda sua
confirmação dentro do prazo. Uma reconciliação bem-sucedida pode retornar um
backup **com falha**: isso significa que o término da execução foi confirmado, e
não que um arquivo de backup foi criado. Um resultado inacabado ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com
o recibo completo no erro JSON. Uma tentativa não revisada mantém sua reserva de
recurso. Nenhum dos comandos promove um arquivo de backup incompleto nem inventa
um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados
expirada traz o código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de
agir. Um recibo `failed` confirma que a execução terminou. Um recibo `unknown`
significa que o prazo expirou e a execução ainda precisa de reconciliação. O UUID
da operação vincula o recibo ao diagnóstico do daemon com a fase de
transferência e a contagem de bytes do arquivo de backup. Em compilações
anteriores, consulte a execução agendada ou o erro do daemon correspondente
quando um recibo informar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor
não consegue determinar o resultado de um backup de banco de dados, um
administrador pode usar `omnitron backup acknowledge` para permitir um novo
backup sem afirmar que o anterior foi concluído, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a
revisão analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Arquivos de backup
existentes e arquivos de preparação (staging) não resolvidos permanecem
intactos. O ID da operação antiga não pode ser executado novamente. Um **novo**
ID de backup pode reservar o banco de dados, enquanto a restauração e outros
efeitos sobre esse recurso permanecem bloqueados até que a reconciliação nativa
confirme que a execução antiga parou ou está ausente. O controlador recusa a
revisão enquanto ainda for responsável pela tentativa ou estiver preparando uma
transferência de runtime. `backup operations` continua exibindo tentativas
desconhecidas já revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma
resposta interrompida, inspecione o recibo original em vez de repetir a decisão
com uma revisão mais recente. O cancelamento e a reconciliação mantêm suas
próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de
operações. Ele exige que todos os serviços gerenciados estejam parados pelo
ciclo de vida normal, o desligamento limpo do responsável registrado com
evidência nativa de processo e um runtime selecionado que dê suporte à revisão de
backup. O comando **não** para os serviços por conta própria. Prepare a janela
de manutenção e o plano de reversão (rollback) antes de usar esse caminho; o
comando online normal não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do
backend e a recuperação recusam um controlador que não consiga preservar seu
histórico e a restrição de restauração. A reversão deve manter um backend
compatível, mesmo que as versões da aplicação ou do responsável pela execução
retornem às suas versões anteriores. Trata-se de uma decisão de admissão, não de
um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon e não são executados
enquanto o daemon está parado. Capturas, restaurações e retenções agendadas
ativas bloqueiam a transferência do backend. A preparação pausa a admissão de
agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica isolamento (fencing) às operações explícitas
`OmnitronBackups.deleteBackup`. A remoção de arquivos de backup é assíncrona,
para que a exclusão de arquivos grandes não interrompa chamadas RPC ou
heartbeats. A restauração e a exclusão de um mesmo arquivo de backup são
serializadas; arquivos de backup independentes permanecem independentes. Uma
exclusão só é confirmada depois que seus arquivos e sua entrada no índice são
removidos. Em caso de falha, inspecione o ID informado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva a limpeza
inacabada. A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Listar pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escalar um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas ou virtuais para operações de frota e
implantações remotas. Diferente de `remote daemons` — nós são alvos SSH
que podem ou não executar o daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (atalho `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (atalho `rm`) | Exclui o nó indicado |
| `omnitron node check [id]` | Verifica a conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker cadastrado. Requer administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não tem nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nó podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
cada observação em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. A leitura ou edição de um nó exibe **Manter chave armazenada** para uma chave embutida. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves embutidas atuais são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja informado. Ele compara as amostras
de origem retidas com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas pela
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` usa `1` como padrão e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome os campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma falha na confirmação, tente novamente com o mesmo cursor. A repetição de um
reparo concluído não cria novas amostras.

A origem precisa oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como uma operação sem efeito (no-op). Para um nó mais antigo com lacunas, prepare uma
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
Um pipe é lido até EOF; um único LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são argumentos de linha de comando.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Em `node update`, o segredo pertence ao método de autenticação registrado do nó, a menos que
`--ssh-auth` o altere explicitamente. Assim, um nó já autenticado por chave recebe uma frase
secreta da chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do Console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o pacote React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 oferece um único ciclo de vida do Console para a CLI e o daemon. O comando start usa
o socket de administrador local do daemon ativo, bem como suas portas e sua política de publicação
configuradas. Status e stop inspecionam o Docker de forma independente, portanto uma falha no
backend não impede parar o Console correspondente. Uma atualização de runtime revisada e ativa
reserva as alterações do Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos oferecem suporte ao `--json` global. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do compilador é capturada. Start relata os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; stop relata `stopped` e
`autoStart`. Um valor nulo em `autoStart` significa que não havia configuração salva do daemon para
atualizar. Open aguarda o inicializador do navegador do sistema e relata `browserOpened`
e se iniciou o Console antes.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa seguinte,
como abrir o navegador do sistema, falhou). Um resultado
applied não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Inicia o servidor MCP stdio para assistentes de IA |
| `omnitron kb index [--full]` | Reindexa a base de conhecimento (`--watch` é aceita pelo parser em `v0.4.48`, mas executa uma reindexação única e encerra) |
| `omnitron kb status` | Integridade e estatísticas do índice da KB |
| `omnitron kb query <question>` | Testa uma consulta na KB |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (daemon inacessível, erro de autorização/RPC, erro de configuração, gate reprovado ou bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, divergência de checksum em `migrate verify`, `OmnitronCluster` indisponível em `cluster status` ou evidência incompleta de `stack diagnose` / `release status` |
| `130` | Interrompido por `Ctrl+C` (`SIGINT`) |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agentes.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — direcione para o jq para qualquer
  verificação em script.
- **`omnitron logs my-app -f --grep error`** — restrinja o acompanhamento a um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca interprete a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits do projeto e do
runtime. Veja [Releases e verificação](./releases.md) para os comandos de build, atestação,
transferência no armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para consultar o estado atual das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado das últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem artefatos do controlador
e o histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita
somente leitura dos arquivos retidos de cada stack, do bootstrap e do build do framework
informado. Isso não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nó indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e está sujeita a limites de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` realizam a inspeção. `--remove` exige o ID da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Consulta diretamente o bloqueio de manutenção do gateway por padrão (distinguindo erros de transporte, canal de dados, comando e JSON sem ler o ambiente do contêiner). `on --minutes 15` define um bloqueio com tempo limitado e `off` o libera (separando gateways parados de falhas na inspeção de contêineres). Passe `--user-hold <hex>` com `--json` (proibindo `--minutes`, fixado estritamente à release remota selecionada da stack e ao destinatário cadastrado) para as ações revisadas de manutenção de par de usuários `review`, `hold`, `verify` e `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação informada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Oferece suporte a `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano depois que todos os nós forem qualificados. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo (incluindo `Selection revision at preflight <N>` / `preflightSelectionRevision`) e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Verifica um resultado incerto em relação às evidências atuais do nó (use `--superseded-by` ao reconciliar com um commit selado mais recente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega de sistema Linux cadastrado, admissão/conclusão do receptor, selagem de preparação e recuperação passiva de stage-fence. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos de cadastro somente leitura do gerenciador de usuário Linux, entrega de par, vinculação de plano e transferência residente de uso único. Consulte [Entrega de sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Mantém pools imutáveis de ativos estáticos entre releases em um nó remoto ou localmente (`--local`). Consulte [Pools imutáveis de ativos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Fluxo de trabalho local de custódia via socket Unix para aprovação bilateral Ed25519 + X25519 de vínculos legados de infraestrutura. Consulte [Vínculos de infraestrutura retidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspeciona as CLIs de provedores do Agent Studio instaladas localmente e a prontidão dos adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta um adaptador de assinatura local ao workspace de um projeto ou a uma sala de planejamento. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões mantidas. Uma árvore de trabalho com alterações não confirmadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024 (padrão: 32); `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera um par de senha RPC e valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços do host remoto sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, da mais recente para a mais antiga. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500 (padrão: 50). |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` pré-visualiza a remoção em transações revertidas
e `--leftovers apply` solicita a remoção efetivada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos de planos da frota expõem o campo `backupOperations` de cada alvo. A CLI e o Console
exibem seus IDs, revisões e recursos antes da aplicação do plano. Os arquivos
concluídos permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas
ativas alteradas ou novas exigem uma nova revisão. A reversão automática não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere a
ativação de um pacote a partir do seu recibo. Use o recibo produzido pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma independente das
stacks de aplicação. As operações orientadas por manifesto usam `expectedGeneration` para verificações
compare-and-swap, de modo que um plano desatualizado não possa substituir um estado mais recente do proprietário:

- `omnitron --json infra ingress configure <host.json>` — configuração única e imutável do proxy do host
- `omnitron --json infra ingress status` — lê as gerações configuradas e observadas, `ownerRevisions` e `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — verificação de admissão somente leitura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging imutável + `nginx -t` real (`nativeConfigValidated: true`, retorna `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicação atômica de link simbólico + confirmação de loopback (oferece suporte a `preparedOwnerRevision` e ao `takeover` legado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — remove um proprietário `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — reverte um proprietário usando `fromGeneration`, `expectedGeneration` e `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — reverte uma transferência inicial de origem legada de sequência 1 antes que outro tenant ingresse
- `omnitron --json infra ingress recover` — reconcilia um journal interrompido de publicação ou de takeover

Consulte [Ingress público pertencente ao host](./infrastructure.md#host-owned-public-ingress) para ver os esquemas de manifesto e os pré-requisitos de takeover.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas locations de cada rota.
Valide e aplique antes de alterar seus serviços ou montagens estáticas. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Mantenha a geração anterior e a revisão de manutenção do proprietário para
`infra ingress restore`. Libere o tráfego apenas depois que as verificações privadas de prontidão forem aprovadas.
Restaurar o ingress altera o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste entre reinicializações do daemon até que haja uma publicação ou restauração explícita.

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

Consulte [Acesso ao Console](./access.md) para detalhes sobre entrada de senha, paginação de contas e alterações atômicas de papel. Consulte [Workspace SSH](./terminal.md) para pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assina o cadastro revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o cadastro público assinado. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel compare-and-swap e revogação de sessões |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo por meio do Xec |
| `omnitron terminal list` | Lista as sessões que pertencem a este chamador |
| `omnitron terminal close` | Fecha um terminal de sua propriedade |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos oferecem suporte a `--json`; mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Workspace de arquivos](./files.md) para ver flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui um campo `stopOperation` durável com confirmação por nó.
Uma resposta perdida não é considerada confirmada, e a CLI encerra com erro até que todos os nós
obrigatórios confirmem a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC à qual todo
  comando da CLI se destina
- [Console](./console.md) — o equivalente em interface gráfica (GUI)
