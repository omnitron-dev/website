---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia do operador correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem ser
executadas sem um daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página acompanha a [revisão de código-fonte no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o presente em um pacote publicado.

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
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Um handoff de backend pode deixar os outros papéis em um build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado do processo. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Expanda o terminal e leia as linhas de processo recuadas para ver seus nomes, estados e PIDs. Um traço indica que nenhum PID foi fornecido para aquela linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, execute `omnitron --json remote status edge` e inspecione os papéis e gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu
navegador. Execute você mesmo o comando resultante no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Uma substituição pode ficar online entre as
observações. A CLI verifica a geração, o PID e a contagem de reinicializações de
cada processo, juntamente com as evidências de release, inicialização e
infraestrutura. Uma mudança de identidade inicia um novo par de observações. Um
tempo limite deixa a stack intacta.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Para uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                  |
| ----------------------------------------- | ------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e formatação |
| `--version`                               | Exibe a versão da CLI                                   |
| `--help`                                  | Ajuda por comando                                       |

Comandos compatíveis com `--json` retornam um único resultado
`{ "ok": true, "data": ... }` em stdout; erros usam `{ "ok": false, "error": ... }`
em stderr. A saída legível por máquina é um contrato explícito de ação. Comandos
sem suporte rejeitam a flag **antes de carregar ou executar sua ação**, com status
de saída `2`, código `JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não
executam a operação para depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado relata
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter sido
concluída: inspecione o estado antes de tentar novamente. Comandos finitos validam
a saída e esvaziam stdout e stderr antes de encerrar, para que exportações grandes
de logs permaneçam completas quando redirecionadas por pipe para outro processo.
Verifique tanto o resultado JSON quanto o status de saída.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida do daemon** | `up`, `down`, `ping`, `kill` |
| **Instalação e substituição de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Builds do controlador** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admissão de release** | `stack check-release <project> <stack> <id>` |
| **SDK de desenvolvimento** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Projeto** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topologia** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo de vida do app** | `start`, `stop`, `restart`, `reload` |
| **Informações** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalonamento** | `scale` |
| **Diagnósticos** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, [entrega do sistema Linux](./cluster.md#linux-system-delivery), [staging de gateway](./releases.md#prepare-gateway) |
| **Cluster** | `cluster status`, `cluster step-down` |
| **Segredos** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Implantação** | `deploy app`, `deploy build`, `rollback` |
| **Infraestrutura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Backup** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nós** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acesso** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conhecimento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Workspace de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente declarações de
dependência de bootstrap em um SQLite privado sem iniciar aplicações. Ele exige
permissão de admin, usa processos leitores separados e com limites e retorna falhas
por aplicação enquanto mantém os últimos metadados obtidos com sucesso. As leituras do
grafo continuam disponíveis para visualizadores. Atualize após recompilações de
aplicações ou dependências; inspecione os horários de origem/captura e os avisos de
cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local com propriedade
independente. O administrador pode capturá-las enquanto a release anterior está em
execução. Consulte [preparação local de release](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado
e observado. `export` grava JSON portátil; `draft <project> <stack> <file>` salva
um rascunho protegido por revisão; `plan` o valida; `apply <project> <stack> <plan-id>`
aceita esse alvo. A aceitação não altera a configuração executável nem executa
uma migração. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por padrão.
`--config` seleciona uma configuração; `--daemon` seleciona explicitamente o banco
de dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME` seleciona um
prefixo e `down --steps N` reverte um sufixo. `verify` retorna código de saída 2
quando a integridade é desconhecida ou incompatível. `up` e `down` diretos exigem
uma instalação standalone. Para uma alteração de esquema de controlador em cluster,
use o fluxo de trabalho revisado de esquema de backend. Consulte
[configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` valida um artefato
candidato e o artefato de reversão. Sem `--check`, ele substitui apenas um
backend em modo residente. `backend abort <checkpoint>` cancela a preparação
antes da desativação; `backend recover <checkpoint>` se recusa a substituir
preemptivamente um backend ativo não relacionado; ele pode reconciliar um
sucessor verificado quando a publicação da seleção de inicialização foi
interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do
backend estiver indisponível; `--check` nunca concede controle, grava recibos
nem inicia um backend.
Para uma instalação gerenciada de usuário no macOS cuja origem preparada
restaurada publicou um certificado de prontidão e depois encerrou sob retenção
`unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e
`omnitron --json backend recover --certified-source --review <sha256>` para
autorizar a continuação na mesma versão, sem combiná-lo com um argumento de
checkpoint ou outras flags de recuperação. Passar `--review` com um checkpoint
posicional é rejeitado para que uma inspeção não execute uma recuperação
acidentalmente.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation --json` informa sua seleção de inicialização e eventual ativação inacabada. `omnitron backend select <sha256>` seleciona uma versão instalada apenas enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`; ele confirma a seleção após a prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada, mantendo o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma versão mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador sob o bloqueio da instalação. Esse comando não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa do artefato de backend; inicializações e transições de backend continuam verificando o runtime selado completo.

Antes de agendar uma reinicialização do proprietário, instale o candidato e, em seguida, execute sua CLI contra a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as versões atual e proposta e o escopo da migração. Você pode executar essa verificação enquanto as aplicações estiverem online. A seleção repete as verificações sob o bloqueio da instalação depois que o backend e o proprietário pararem. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite em ambas as versões. Controladores, workers registrados e instalações sem uma função gerenciada comprovada comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário em execução. Use `backend upgrade --check` para essa decisão.

A revisão de backend a quente exige `backendHandoffReviewProtocol: 1` no
controlador e no guardião. `backend upgrade <sealed-dist> --check --json` informa
o controlador revisado, o digest da configuração e as tentativas exatas de backup.
A aplicação pode cancelar apenas essas tentativas próprias por meio das
respectivas revisões do journal. O candidato ainda valida o checkpoint congelado
antes da desativação; a revisão não publica um certificado de recuperação.
Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização isolada realiza uma nova admissão nesse comando; um `--check`
separado é uma inspeção, não uma aprovação persistente. Os planos de frota e de
local-sync mantêm sua autoridade revisada entre chamadas.

Para serviços independentes compatíveis, `omnitron backend guardian prepare <sealed-runtime>` registra um plano de transição privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano, mantendo o proprietário de execução e os processos das aplicações. A versão existente do backend é restaurada sob o guardião atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados principal e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre suas duas versões seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão principal já aplicada. Ele verifica o recibo privado publicado, as versões seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações principal e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar enquanto outra operação permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os reporta.

### Recuperar após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Uma saída não limpa do proprietário pode deixar processos de aplicação ativos. Um
novo proprietário não consegue adotar seus handles nativos de processo, e a
inicialização normal recusa um recibo não limpo do mesmo boot. Preserve as
evidências da falha e prepare uma drenagem e uma reversão específicas do nó
antes de encerrar as aplicações sobreviventes.

No macOS com launchd ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Forneça todos os PIDs registrados de aplicações, workers e
descendentes anteriores à falha como uma lista separada por vírgulas, incluindo
processos que não sejam Node. O plano vincula os tempos de vida dos processos, o
boot do host, os serviços configurados, o journal do controlador e o recibo não
limpo do proprietário. O Linux também registra os cgroups configurados; o macOS
registra o domínio launchd, a sessão nativa de boot, os descendentes observados
e seus grupos de processos mantidos. O comando grava apenas registros privados de
plano/selo; ele não abre o SQLite, não para serviços nem envia sinais às
aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades antigas do proprietário estejam
encerradas, ambos os serviços configurados estejam parados, os grupos de
propriedade observados estejam vazios, todos os tempos de vida registrados não
existam mais e os sockets de execução estejam ausentes no kernel. Observações
desconhecidas ou incompletas, bem como alterações na configuração, no journal, na
sessão de boot ou no plano, recusam a recuperação. Apenas um socket de
proprietário comprovadamente obsoleto pode ser removido. O recibo não limpo
original é arquivado; ele nunca é alterado para alegar um desligamento limpo.

No macOS, essa comprovação abrange as identidades fornecidas, os descendentes
observados e os grupos de processos mantidos. Usuários comuns do launchd não têm
contenção equivalente a cgroups: um processo já desanexado e reatribuído a outro
processo pai que nunca foi registrado nesse conjunto não pode ser descoberto de
forma confiável. Inclua descendentes registrados de forma independente e audite a
drenagem; não trate uma busca vazia por nome de processo como evidência. Todas as
observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ter êxito.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a
inspeção de tempo de vida de processos. O texto histórico de `kern.boottime` pode
variar enquanto o mesmo kernel continua em execução; um carimbo de data/hora
alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando seu texto difere. Um novo plano vincula o
UUID atual, preservando o recibo original completo e seu hash. Planos antigos
baseados no texto do horário de boot precisam ser preparados novamente. Recibos
legados genuinamente limpos continuam elegíveis para inicialização normal.
Identidades legadas ou malformadas do gravador de logs permanecem sem confirmação
enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e a
recuperação prossegue apenas depois que o encerramento nativo for comprovado.

Um proprietário substituto compatível consome a confirmação uma única vez sob um
bloqueio de kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS
usa seu `lockf` nativo. O Node mantém o descritor de arquivo bloqueado após a
saída do auxiliar; o encerramento do processo o libera sem excluir um arquivo de
bloqueio nem confiar em um PID obsoleto. Um registro durável de consumo também
impede a repetição quando a publicação final da confirmação falha. Esses registros
privados protegem contra condições de corrida acidentais e recuperações
interrompidas; eles não são atestações contra outro processo com o mesmo UID do
sistema de arquivos.

Uma inicialização malsucedida exige um novo plano e novas evidências nativas. Um
runtime mais antigo sem esse contrato de recuperação só pode ser restaurado
depois que um substituto concluir um desligamento genuinamente limpo. Não prometa
uma reversão incondicional para o binário antigo após outra falha do proprietário.
A adoção automática de processos órfãos não está implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações do runtime local {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos.
`omnitron runtime update` gerencia uma transição revisada da supervisão local,
do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits executáveis e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Verifica novamente e aplica exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em serviço totalmente observado sem interromper, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento ou restaura e inspeciona a instalação anterior após uma transição de processo |

Para acompanhar o progresso durante uma atualização local, execute
`omnitron runtime update status`. Os agentes podem usar
`omnitron --json runtime update status --journal` para ler o recibo mesmo
enquanto o daemon estiver parado ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra a primeira vez em que o atualizador entrou em
cada fase. Para obter um caminho executável verificado, solicite
`omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de
recuperação antes de aplicá-la. `pnpm exec xec update local-sync --review <digest>`
executa a transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver servindo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um
runtime verificado para o mesmo commit e produtor nativo do Node; um checkout
modificado exige uma nova preparação. No checkout de desenvolvimento, ele também
descobre o build de release local concluído para aquele commit, plataforma,
arquitetura e versão do Node exatos. Os bytes são verificados localmente antes
do uso, sem outro build, cópia de arquivo compactado ou solicitação de CI. Um
artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a outro build. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação no host retém a prova local ao
processo do sistema de arquivos referente ao destino verificado. A reutilização
verifica a identidade, as permissões, a propriedade e o horário de alteração de
cada entrada sem reler os mesmos conteúdos. Um arquivo, link ou manifesto
alterado invalida essa prova; restaurar os bytes antigos não consegue reativá-la.
Um novo processo ou uma cópia distinta faz a verificação de forma independente.
Um caminho serializado e um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes em paralelo. A instalação
sincroniza em disco (flush) até 16 arquivos regulares em paralelo e, em seguida,
os diretórios após seus descendentes. Cada fase aguarda a E/S admitida antes de
retornar uma falha, e a instalação publica somente depois que a verificação e a
durabilidade são concluídas com sucesso. Esses limites reduzem o trabalho serial
sem alterar a admissão de backup, de estado ativo ou de rollback.

Nos builds do repositório do Omnitron que contêm `1ffcb13c`, `local-stage`
retorna o recibo de instalação assim que o runtime selado é instalado.
`local-sync` retorna o plano preparado para revisão. Um processo separado
recupera o espaço do diretório de build temporário. Mantenha o mesmo
`OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e eventuais erros. Após uma
interrupção, execute `pnpm exec xec update local-cleanup` para retomar. O worker
verifica a identidade do diretório e o lock de build antes da remoção. O runtime
instalado e o recibo da atualização permanecem disponíveis durante toda a
limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano
nomeia exatamente as tentativas de backup de propriedade local que a aplicação
da atualização pode cancelar. Restaurações, resultados desconhecidos e operações
sem propriedade local confirmada continuam bloqueando a admissão; eles nunca são
tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como piso de aceitação até a
verificação final. Em `apply`, uma saúde pior é recusada antes da admissão ou de
alterações nos processos; o plano revisado não é substituído por uma linha de
base mais fraca. Apenas uma melhoria preserva o digest. Outras alterações,
incluindo geração da aplicação, configuração, papéis e infraestrutura, ainda
exigem as verificações existentes. Isso não torna uma rotação de worker
compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest completo de integridade.
A comparação de sua intenção de reinicialização exclui apenas os carimbos de
data/hora `loadedAt` do projeto, de modo que recarregar definições idênticas não
invalida um plano. Configuração, ordem de inicialização, ambiente, seleções de
release e identidades de proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de
código-fonte, definições de inicialização retidas, o Console e os contêineres
nativos sob um único prazo de 15 minutos. Uma observação de inicialização ou de
prontidão explicitamente pendente pode se estabilizar dentro desse limite de
tempo. Uma intenção alterada ou propriedade externa provoca recusa imediata. Uma
leitura perdida ou uma observação expirada registra `recovery-required` sem
retirar automaticamente de uso um candidato possivelmente saudável. Inspecione o
recibo e reconcilie o estado completo em serviço, ou solicite a recuperação;
nenhuma das operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` informa o prazo expirado em
`details.timeoutMs`. Quando um subsistema fornece uma observação pendente,
`details.lastObservation` identifica sua etapa, o motivo e qualquer PID
reportado. O mesmo motivo aparece em `receipt.error` quando você inspeciona a
atualização offline. Uma observação `console` pode identificar uma publicação
pendente do Console. Uma observação `applications` pode nomear a aplicação que
aguarda uma nova geração de processo.

Aplicar o digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão em serviço. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra
quando a alocação começou e terminou em `consoleAllocation.target`. Assim que o
Console antigo libera seu endereço, o controlador inicia esse mesmo contêiner e
lê seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada
com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada do
serviço enquanto seu contêiner nginx original ainda detém o nome e a porta do
Console. Nesse caso, a atualização reporta `The canonical Console belongs to another
allocation` e retém a inicialização das aplicações. O mesmo erro pode bloquear a
recuperação neste build. Inspecione o ID original em
`plan.consolePublication.containerId`, o recibo de alocação e o build servido
via HTTP antes de agendar uma recuperação assistida pelo operador. Preserve o
contêiner existente e sua configuração até que a identidade em serviço seja
estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner mantém o nome
público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o
Docker perder a resposta, a recuperação observa esse ID usando o mesmo recibo de
desativação. Um contêiner diferente associado ao nome público bloqueia a
operação. Verificar novamente uma alocação pronta preserva o instante em que ela
ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não
concluídas listadas no plano. Uma tentativa que já terminou é observada sem ser
repetida. Em seguida, o controlador exige um novo certificado de recuperação e
intenção de reinicialização inalterada antes de encerrar qualquer processo. Uma
nova tentativa de backup ou uma revisão ativa alterada exige uma nova revisão. O
controlador em serviço anuncia `runtimeRestartAdmissionProtocol: 1` para esse
contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo
recibo nativo de atualização antes de restaurar os agendamentos e admitir
efeitos de backup. Os agendamentos salvos são retomados depois que `accepted`,
`rolled-back` ou `aborted` é persistido, mesmo que a resposta da CLI tenha sido
perdida. Enquanto a pausa é mantida, um único observador com escopo definido
verifica novamente o recibo após um segundo. Ele nunca limpa reivindicações de
backup desconhecidas nem regrava os agendamentos do operador.
`omnitron backup schedules` informa a pausa; seu campo JSON `admission` inclui o
digest/fase da atualização ou um motivo `unconfirmed` caso a evidência esteja
ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera sua própria
pausa e registra `aborted`; as aplicações continuam sem uma reinicialização de
rollback. A perda da confirmação de liberação deixa `draining` no recibo. A
recuperação dessa fase apenas libera a admissão do mesmo plano, sem interromper
ou restaurar aplicações. `omnitron backend status` continua informando toda a
atividade e os bloqueadores de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de
stacks, a menos que todas as stacks já possuam a revisão exata de preservação de
infraestrutura salva. Instalar um novo candidato não adiciona essa capacidade ao
runtime anterior. Para uma instalação mais antiga, verifique primeiro uma
transição exclusiva de backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Depois que
essa transição for revisada e ativada, prepare `local-sync` novamente. A etapa
exclusiva de backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização delas e retém o backend atualizado para o
rollback do proprietário. Consulte a
[transferência de backend](./backend-handoff.md) para ver seu escopo e contrato
de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact` ou
`inspectRuntimeArtifact` de `@omnitron-dev/omnitron/runtime-artifact`. O último
retorna uma verificação `assertUnchanged()` para um snapshot verificado do
sistema de arquivos. Um snapshot alterado invalida a prova; ela não é uma
autorização durável para executar ou ativar.

## Rastreie uma implantação {#trace-a-deployment}

Abra **Projetos → Implantações** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a saúde de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Compilação | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` gera uma definição vinculada à release de retorno, ao commit de sondagem e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueadores antes de parar qualquer coisa. |

### Recupere uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê os comprovantes. A ausência de uma resposta, por si só, não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe os valores originais de `--release`, do digest de `--manifest` e de `--node-id`. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecione uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para administradores Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e da reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador encerrado e seu lease. Encerre apenas o lease revisado na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha seu comprovante junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                            |
| ---------------------------- | ----------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                       |
| `-p, --project <name>`       | Nome inicial do projeto (padrão: detecção automática a partir do CWD) |
| `-f, --foreground`           | Executa o daemon acoplado ao terminal ou supervisor               |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                 |
| `--no-watch`                 | Desabilita o monitoramento de arquivos em todo o daemon           |
| `--master`                   | Primeira execução: configura como master em um cluster            |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do Console        |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, e não ao manipulador de saída da CLI. O processo continua atendendo RPC após a inicialização; o Titan cuida do seu encerramento. Se o daemon já estiver em execução, outra chamada a `up --foreground` informa essa condição e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Para o daemon — encerra graciosamente todos os projetos, stacks e
contêineres de infraestrutura.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade de ferramentas, a capacidade configurada do builder, os jobs ativos e na fila, e o suporte à publicação em armazenamento compartilhado. Use `--json` em um pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Lista os jobs do controlador, opcionalmente restritos a um projeto. Use `--json` em um agente ou cliente de CI.

### `omnitron release job` {#omnitron-release-job}

Lê um único job pelo ID. Use `--follow` para acompanhar as fases até finalizar.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Cancela o job especificado que esteja na fila ou em execução. Os outros projetos mantêm seus slots.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Verifica a admissão para um projeto, stack e ID de release especificados. Usa o mesmo método somente leitura da caixa de diálogo de implantação do Console. O código de saída é diferente de zero em caso de recusa.

### `omnitron ping` {#omnitron-ping}

Verifica se o daemon está ativo. Código de saída `0` = ativo, diferente de zero =
inativo.

### `omnitron kill` {#omnitron-kill}

Força o encerramento do processo do daemon. Use somente quando `down` não
responder.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente,
o owner mantém as aplicações em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também é responsável pelos processos das aplicações,
de modo que sua falha pode interrompê-los. A supervisão do sistema operacional e a
supervisão de aplicações têm responsabilidades distintas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige backend e owner parados |
| `omnitron service install --prepare` | Prepara definições de serviço independentes para owner/backend sem parar processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço dedicada do Linux publica seu registro de supervisão verificado e mantém o predecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service uninstall` | Para o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando e o que ele reporta |

Por padrão, a preparação atribui ambos os papéis ao runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash de owner, hash de backend selecionado e escopo de serviço após o
encerramento revisado. Repita `service install --prepare` com os processos parados para revisar diferentes
papéis instalados. O plano salvo ainda deve pertencer à mesma instância, ao mesmo diretório de
execução, escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes do shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de papéis sob o bloqueio
de operação de runtime e exige processos parados e serviços nativos em repouso; a simples
ausência de PID não é suficiente. Ela não para serviços, não escolhe uma alternativa nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas de backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | O que é gravado |
| ---------- | --------------- |
| macOS | LaunchAgent em `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidade de usuário systemd em `~/.config/systemd/user/omnitron-daemon.service` |

**As reinicializações ocorrem apenas em caso de falha (crash-only)**, portanto `up` e `down` continuam com o mesmo
significado. Um `omnitron down` gracioso encerra com código 0 e permanece parado; uma
falha ou um `SIGKILL` encerra de forma anormal e é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não tira de você o comando `down`.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto
de entrada mantém uma proteção de PID de instância única, para que os dois nunca façam
bind ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos existentes do esbuild antes da inicialização. Uma instalação de pacotes reparada é
resolvida novamente mesmo quando os arquivos de código-fonte da aplicação não foram alterados. A CLI e o RPC
relatam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização que falhou ou
esteja em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e passa a observá-lo; `--stack <name>` habilita a atualização das aplicações locais observadas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada em uma infraestrutura revisada e continua observando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>]` | Verifica as importações e exibe a origem ativa. Para uma stack, compara suas saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. Oferece suporte à opção global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem servindo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry` | Restaura a instalação congelada do registry |
| `omnitron sdk vendored` | Restaura os arquivos do SDK versionados no repositório e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção de desenvolvimento é local à máquina.
O watcher é executado em primeiro plano no `sdk dev`; salvar a seleção não
cria um watcher em segundo plano. Mantenha esse comando em execução ou retome-o após encerrá-lo.

`recover` exige uma transição retida com propriedade de arquivo verificada e aplicações
de código-fonte paradas. Com `--stack`, ele também verifica a stack local indicada. Ele
se recusa a substituir edições não relacionadas ou saídas cuja propriedade não tenha sido registrada
antes de um build ou instalação interrompidos. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de build
do Turbo, o produtor nativo do Node e os digests de saída. Ele relata um build atual apenas
quando eles correspondem ao checkpoint de build salvo. Fontes ou dependências alteradas, um
build incompleto ou um checkpoint mais antigo exigem que `sdk dev` refaça o build; a inspeção
nunca instala, compila nem reinicia aplicações.

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios observados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige um build. Declare as entradas de build no Turbo, incluindo geradores e configurações compartilhadas. Raízes de observação sem suporte ou ilimitadas geram um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante um build são processadas depois. Saídas geradas e dependências instaladas não disparam um ciclo de rebuild. O cancelamento fecha os watchers e aguarda a finalização do build ativo.
Consulte [desenvolvimento local do SDK e implantações via registry](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma única vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as origens de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; `--registration` opcional preserva um namespace anterior |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; oferece suporte à opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e relata seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam implantações e
infraestrutura a um subconjunto das aplicações do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks em todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack>` | Status por aplicação dentro da stack |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e aplicação, incluindo seu ID de operação e eventual ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pré-visualização ou confirmação por administrador de [observações de contêineres preservados](#revalidate-local). Mantém as aplicações paradas ou em execução conforme encontradas. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Pré-visualização ou confirmação por administrador de um [recarregamento Lua do gateway local](#reload-local-gateway) em uma stack local em execução baseada na árvore de trabalho com contêineres preservados. |
| `omnitron stack prepare-release <project> <stack> <release>` | Obtém uma release ausente no armazenamento configurado, verifica a admissão do destino e prepara os arquivos compactados em uma stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia a stack. Uma release explícita se torna a seleção local persistente. Inicializações posteriores a reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir do código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release mantida nos nós de uma parada de cluster confirmada. Resultados parciais e não confirmados saem com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspeciona cada destino com `--dry-run`. O comportamento padrão interrompe aplicações e contêineres, mantendo os volumes. Adicione `--keep-infrastructure` para interromper aplicações preservando contêineres e propriedade. Use o mesmo modo e digest na execução. |
| `omnitron stack runtime <project> <stack>` | Mostra detalhes de execução (contêineres, portas) |

Uma parada de manutenção apenas de aplicações também desabilita a retomada
automática das aplicações e preserva a release selecionada. Reiniciar o backend
ou o proprietário não a inicia novamente; use um `stack start` explícito. Ambos
os modos de parada compartilham as mesmas permissões, revisão, barreira de
execução e recibos por nó. Um nó remoto legado que não consegue confirmar a
retenção bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em
execução. Isso exige uma stack local registrada que seja proprietária da própria
infraestrutura, uma alocação mantida e uma aprovação existente de inicialização
com preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na
pré-visualização. Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece válida. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| A inicialização anterior não pode ser reproduzida a partir das novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A inicialização salva permanece inalterada. |

Se a inicialização precisar de uma revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma alteração de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma das etapas
inicia aplicações, provisiona contêineres, seleciona uma release ou executa
migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local em execução baseada na árvore de trabalho, de propriedade
independente e com um contêiner de gateway preservado, um administrador pode
revisar e recarregar um único arquivo `lua/*.lua` existente (modo `0644`)
alterado entre dois commits Git distintos de 40 caracteres, sem parar as
aplicações nem substituir o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A pré-visualização lê ambos os commits dos objetos Git locais, verifica se o
HEAD, o índice Git e os arquivos montados em execução correspondem a `--to`,
valida as quatro montagens somente leitura do gateway (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) e retorna
`operation: "reload"` (ou `"adopt"` quando um recarregamento confirmado
anteriormente aguarda apenas a reconciliação do monitor) junto com um `digest`
SHA-256 de 64 caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

O recarregamento testa a configuração do OpenResty, registra um recibo privado
de intenção em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia
um sinal `HUP`, espera pelos workers substitutos sob o mesmo processo mestre e
renova a aprovação de inicialização salva somente quando `launch` for `renew`.
Se o reconhecimento RPC for perdido durante a confirmação, a CLI sai com código
diferente de zero com `outcome: "unknown"` e não tenta novamente de forma
automática; inspecione a stack e execute a pré-visualização novamente antes de
tomar outra ação.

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
evidências nativas de infraestrutura. Ela pula o provisionamento, a configuração
inicial, as migrações, o envio de arquivos estáticos e o provisionamento de
ambiente; qualquer divergência recusa a inicialização. Uma alteração no ambiente
de execução ou nos caminhos instalados pode invalidar o digest anterior,
exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma persistente a política de
preservação. Uma inicialização simples ou inicialização automática não pode
substituí-la silenciosamente por reconciliação. O uso explícito de
`--infrastructure reconcile` é uma operação revisada separadamente de
provisionamento, configuração inicial e migração. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para ver os limites de responsabilidade.

Antes da primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. A saída JSON
inclui `checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura
`deferred` explícita. O código de saída `0` indica que as verificações de
pré-requisitos passaram, possivelmente com criações ou downloads planejados; `1`
indica que foram encontrados bloqueios; `2` indica que as evidências estão
incompletas ou que a requisição falhou. Uma verificação de pré-requisitos
bem-sucedida não certifica migrações de banco de dados nem a inicialização das
aplicações. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada dos contêineres,
alterações de especificação, integridade, disponibilidade de imagens e volumes
nomeados, bind mounts e conflitos de portas no host. As verificações de hosts de
destino remotos permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a
configuração carregada pelo daemon; recarregue-a após editar os arquivos de
configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos da mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack>` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento. |

Uma decisão de posicionamento identifica o destino. Verifique a integridade em execução e os dados da aplicação após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicações {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de uma aplicação. Use `omnitron watch status <app>` para inspecionar seu registro, `omnitron watch suspend <app>` para pausá-la enquanto o processo continua em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para futuras alterações.

Esses comandos aceitam um argumento `[app]`. Sem especificar uma aplicação,
eles atuam em **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` usam saída em texto na versão 0.4.9. Eles rejeitam
`--json` e `OMNITRON_OUTPUT=json` antes de iniciar qualquer ação. Use
`omnitron list --json` para uma observação estruturada do estado resultante da
aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada pelo daemon em execução. Uma inicialização global também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Interrompe as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega uma aplicação supervisionada nomeada, um processo filho por vez. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use um nome completo de aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a requisição a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após o recarregamento do projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, ela sai com erro. Iniciar o daemon com `omnitron up` também pode iniciar suas stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Os comandos start e stop reportam falhas de conexão com código de saída diferente de zero. Na versão 0.4.9, o comando restart pode retornar código de saída 0 após informar que o daemon está indisponível; confirme o estado observado da aplicação em vez de confiar apenas nesse código de saída. Se a conexão cair após o envio da requisição, inspecione `omnitron list` antes de tentar novamente. Use `omnitron down` para encerrar o daemon explicitamente.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão de aplicação em uma stack habilitada. Uma inicialização posterior da
stack ou uma recuperação durante o boot pode iniciar essa aplicação novamente.
Não use um recibo de parada bem-sucedido como garantia de que uma porta ou
identidade de carga de trabalho permanecerá disponível para uma substituição.
`stack stop` registra uma intenção durável para **toda a stack**; não serve como
substituto para excluir uma aplicação enquanto as outras permanecem ativas. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility)
fornece a barreira de nível inferior, mas o ciclo de vida público por aplicação
ainda não expõe essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou o uso explícito de `--force`. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicação e stack para registro. |

Cancelar a solicitação de substituição com Ctrl+C preserva a configuração existente e encerra com o status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [guia de registro](./projects.md#bring-an-existing-project).

**Como interpretar as linhas filhas de `omnitron list`.** Cada linha recuada representa uma entrada da topologia de processos da aplicação, e duas de suas colunas mostram algo que um único número não consegue expressar.

Uma entrada de pool — aquela que declara `instances > 1` — executa vários processos e a linha exibe um de seus PIDs, por isso também mostra a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem diverge do que a topologia declara, ela é exibida como `×1/2` em amarelo; o `doctor` reporta essa mesma divergência como uma constatação.

`RST` mostra `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha. O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é um processo filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que esse valor não é rastreado. Exibir `0` faria "nunca foi reiniciado" e "não é contabilizado" parecerem idênticos.

`UPTIME` é o tempo de atividade do processo cujo PID aparece na linha — e não o da aplicação. Um processo filho que reiniciou há uma hora sob uma aplicação ativa há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando utiliza os mesmos coletores limitados de **Sistema** no Console. Um nó nomeado é consultado pela malha autenticada. O JSON inclui o alvo, os tempos de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para ver falhas individuais por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída como 1. Um timeout de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente utiliza serviços independentes de proprietário e guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para ver detalhes sobre preparação, recuperação de falhas, escopo do sistema e limites de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha os logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas em tempo real |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê a partir de arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o identificador completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID único pelo registro e usa o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file` são mutuamente exclusivos. Omita `--node` para a máquina local. A saída em JSON registra a fonte e o nó; um resultado vazio não comprova que nenhuma requisição ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel TUI ao vivo — aplicativo de terminal que exibe CPU / RSS / contagens de reinicialização por processo em tempo real. Saia com `q`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde a partir dos indicadores `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot dos contadores atuais de CPU / memória / latência / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP. Um processo ativo ou uma resposta HTTP 200 não prevalece sobre uma verificação de aplicação com falha. Sem o nome de uma aplicação, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto o modo humano quanto o modo JSON encerram com o status 1 quando qualquer verificação estiver degradada ou não saudável; a saída JSON mantém as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Varre Docker + SSH em hosts conhecidos em busca de processos gerenciados pelo Omnitron que ainda não estejam no registro. Útil ao migrar uma frota já existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados. A contagem deve ser um número inteiro seguro positivo. Um pool fixo aceita valores de 1 até seu `maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado). Um pool automático mantém seu tamanho inicial declarado como mínimo e usa o máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera os membros em tempo de execução até a próxima reinicialização. Não modifica a configuração da aplicação; a reinicialização restaura o tamanho declarado e o escalonamento automático permanece ativo. O resultado reporta a contagem observada do pool selecionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a observação e `lifetime: "until-restart"`. Se uma solicitação enviada sofrer timeout ou seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário precisa anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação sem alterar a aplicação. Atualizar apenas o backend não adiciona esse recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única varredura por toda a instalação, reportando problemas com as evidências que os identificam e o comando para corrigi-los.

O comando lê o banco de dados diretamente em vez de passar pelo daemon, porque um daemon cujo schema desapareceu continua respondendo a RPCs perfeitamente bem.

**O que ele examina.** O `id` de cada constatação começa com a área de onde ela veio, de modo que esta tabela corresponde à mesma lista exibida na saída:

| Área | O que analisa |
| ---- | ---------------- |
| `daemon` | Se responde, com que rapidez, se foi reiniciado há pouco tempo e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que reivindicam em comparação às portas em que respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID ou NVMe no Linux. [Inspecione um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua saúde, suas portas publicadas e contêineres desconectados da stack |
| `db` | Conectividade, as tabelas de que o daemon precisa, migrações pendentes e uma tabela que está inchada em vez de apenas grande |
| `build` | Fontes mais novos que sua saída de build, fontes nunca compilados e um daemon mais antigo que o build que está executando |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição dominando mesmo quando nenhuma mensagem isolada domina; linhas armazenadas duas vezes; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca dispara |
| `metrics` | Se está chegando alguma leitura de CPU ou memória |
| `project` | A configuração de cada projeto registrado, lida a partir do arquivo em vez do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível a partir de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca passe em silêncio |

| Opção | Efeito |
| ------ | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando qualquer constatação tem severidade `error`, funcionando assim como um gate de CI.

**O que "nenhum problema encontrado" significa.** Uma verificação que não pode ser executada é reportada separadamente de uma que rodou e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações consigo, e um daemon que não responde derruba sete. Sem essa seção, uma lacuna silenciosa e um resultado limpo seriam impressos de forma idêntica, direcionando o operador em sentidos opostos.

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

`ok` significa "nada foi encontrado"; `complete` significa "tudo foi analisado". Um gate que lê apenas `ok` não consegue diferenciar uma instalação saudável de uma que não foi examinada.

As constatações carregam um `id` estável — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` e assim por diante. Uma entrada em `skipped` nomeia o id sob o qual sua verificação teria reportado, ou `prefix.*` quando uma verificação reporta vários.

Vale a pena conhecer `project.config-unloadable` antes de precisar dele: o daemon se recusa a iniciar com uma configuração que não consegue carregar, em vez de iniciar sem aplicações; portanto, essa constatação mostra o que um `omnitron up` malsucedido no diretório daquele projeto teria informado. A verificação lê os arquivos em vez de consultar o daemon, pois um daemon mantendo uma configuração carregada horas antes não consegue indicar que o arquivo foi editado depois disso.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados de uma aplicação — serviços expostos, detalhamento de memória e requisições pendentes.

| Opção | Efeito |
| ------ | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token e seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando têm formato de JSON; caso contrário, são tratados como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas de uma aplicação (após mesclar as sobreposições de projeto / stack / por aplicação).

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias>` | Inspeciona papéis em execução, observações do proprietário e processos de aplicação |

## Operações de frota {#fleet-operations}

Agrega dados de todos os nós remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Saúde em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação do gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, validade do lease, época e operações com cercamento por destinatário. Suporta `--json` |
| `omnitron cluster step-down` | Libera o lease atual como administrador |

As operações de cluster exigem `cluster.enabled: true` na configuração do daemon.

## Segredos (criptografados em repouso) {#secrets-encrypted-at-rest}

| Comando | Efeito |
| ------- | ------ |
| `omnitron secret set <key>` | Armazena um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Lê um segredo descriptografado |
| `omnitron secret list` | Lista todas as chaves (valores ocultos) |
| `omnitron secret delete <key>` | Exclui um segredo |

O daemon armazena um envelope criptografado em seu repositório de estado SQLite; o antigo
`~/.omnitron/secrets.enc` é uma fonte de migração legada. Um daemon em execução é o
responsável pelas gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração
de seus arquivos.

Omita o valor para digitá-lo sem eco em um terminal ou forneça-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF final é removido.
Entradas vazias e fontes posicionais/`--stdin` conflitantes são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos de processo podem expô-los. `secret get` imprime o valor deliberadamente; use-o
somente quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte, bundles de
frontend ou argumentos de comando. A criptografia em repouso não elimina a necessidade
de proteger a frase-senha do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo canal
stdin SSH do Xec, em vez de incorporar credenciais nos argumentos de comando. A concessão
(lease) de implantação existente continua delimitando essas operações. A configuração do
nó é materializada em arquivos privados (0600) para que as aplicações reiniciem de forma
independente do controlador; um administrador desse host pode lê-la. A saída de migração
usa o mascarador comum de diagnósticos, mas as aplicações ainda devem evitar imprimir os
próprios valores secretos. Migrações com falha ou interrompidas não são repetidas
automaticamente: inspecione seu registro (ledger) antes de decidir se deve executá-las
novamente.

## Implantação {#deployment}

### Implantação e reversão de stack {#stack-deployment-and-rollback}

Implante uma release compilada com `omnitron stack start <project> <stack> --release <id>`.
Retornar a uma release anterior usa esse mesmo fluxo de trabalho com o ID anterior
revisado. Admissão, verificações de transferência aplicáveis e prontidão continuam
sendo aplicadas. Para uma stack local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para preparação, alternância controlada e reversão.

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: encerram com
código diferente de zero sem alterar aplicações. Seu antigo caminho por aplicação podia
reiniciar o código atual, mas não conseguia instalar uma versão solicitada nem restaurar
um artefato anterior. As mutações RPC correspondentes também recusam antes de qualquer
alteração de banco de dados ou de processo. Nenhuma implantação rolling, blue-green ou
canary é implícita ao aceitar um rótulo de estratégia em um registro histórico.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compile um artefato de aplicação sem enviá-lo ou iniciá-lo. Para compilar uma release
com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Exibe os endereços onion do serviço oculto Tor para a stack em
execução. Comando de nível superior; sem flags.

## Infraestrutura {#infrastructure}

Gerencie contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizado) provisionados conforme o `omnitronConfig.infrastructure` de cada aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove contêineres pertencentes à configuração standalone atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Em um ecossistema standalone, resolve as aplicações selecionadas para scripts de migração de pacotes e executa cada pacote uma vez em ordem de dependência. Pré-visualize os pacotes com `--dry-run`. Um script com falha interrompe a sequência e identifica sua aplicação. |
| `omnitron infra reset --yes` | Recria os contêineres pertencentes à instalação usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação standalone. Para projetos que
declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar
ou remover contêineres. Um nó inscrito exige admissão por meio do protocolo de ciclo de
vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID
Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida uma definição JSON e seu grafo de dependências offline. |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão verificada sem descartar alterações simultâneas |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspeciona etapas, tentativas, status e, opcionalmente, a saída retida |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a execução sob sua responsabilidade |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não
substituições de código-fonte. Execuções com falha, canceladas e interrompidas produzem um
código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou, sem argumento, de todos os bancos de dados de stack provisionados localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual de objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre os bancos de dados das stacks, os buckets MinIO declarados, as chaves Tor e o estado do daemon neste host |
| `omnitron backup list` | Lista os backups com ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Exibe os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão de banco de dados agendada](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica
os bancos de dados disponíveis apenas para backup manual. A saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e o campo `excludedDatabases` de cada execução. Um
`omnitron backup create catalog/dev/cache` manual ainda captura o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
enquanto os gravadores da aplicação estão parados continua acessível. O daemon verifica
a propriedade do contêiner e usa seu ID imutável. O índice de arquivos de backup registra o
projeto, a stack e o bucket; uma restauração recusa uma origem indisponível em vez de
escolher outra stack. Arquivos legados sem metadados de origem exigem exatamente
um destino local elegível. Arquivos legados de objetos se referem ao bucket `storage`.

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

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets
não declarados e falhas. Ela cobre os recursos provisionados no daemon receptor;
não contata automaticamente daemons remotos. O inventário de buckets MinIO vem
dos `buckets` declarados na stack. A captura explícita de artefatos pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em fluxo pelo pipeline compartilhado de backup com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comandos do host. Um snapshot é publicado somente após a transferência e a validação
do arquivo. Alterações de inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portável causam uma falha explícita.

Esses arquivos de objetos preservam os bytes atuais, não o histórico de versões do S3, políticas,
metadados de objetos nem tags. Uma execução completa não é um snapshot atômico entre serviços.
Pause os gravadores quando a consistência da aplicação for necessária. A restauração substitui as
chaves arquivadas, mantém as demais chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo privado de staging e um único prazo para o processo local,
a compactação, a gravação de arquivos e a publicação. O orçamento padrão de transferência de banco de dados é
de 30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de forma exclusiva; um arquivo existente nunca é substituído. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puder ser confirmada, um destino completo é mantido e o erro
informa o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` são removidos somente depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou
uma falha na remoção do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice;
não verifica se um arquivo consegue restaurar os dados da aplicação.

Solicitações com falha, captura parcial e uma execução de captura vazia retornam um código de saída
diferente de zero na CLI. As alterações de restauração e agendamento exigem confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e continuam
exibindo stacks não cobertas quando não existem backups nem agendamentos. Uma execução agendada
com falha anterior permanece como aviso em uma consulta de status que, fora isso, foi bem-sucedida.

`omnitron backup schedules` informa o orçamento efetivo de transferência de banco de dados ao lado
dos agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um orçamento expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações do PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um tempo limite revertem as instruções já aplicadas ao
destino: a restauração não é uma transação única. Mantenha os gravadores parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar de
outra forma.

O encerramento de um cliente Docker local não prova que o comando dentro do contêiner foi
interrompido. O pipeline relata a limpeza não resolvida em vez de afirmar que houve encerramento.
O orçamento de banco de dados se aplica a cada dump ou restauração do PostgreSQL neste daemon;
as transferências do S3 e os arquivos do Tor têm limites separados. Substituições por banco de dados e
o encerramento verificado de comandos exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato
de operação existente de `OmnitronBackups`. Eles usam os mesmos recibos que o controlador;
não há um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista as tentativas inacabadas de backup e restauração. Com um UUID completo,
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais nova nem
repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou restauração.
`cancel` solicita ao proprietário que interrompa essa tentativa e aguarda sua confirmação com prazo limitado.
Uma reconciliação bem-sucedida pode retornar um backup com **falha**: isso significa que o encerramento
da execução foi confirmado, não que um arquivo foi criado. Um resultado inacabado ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo
completo no erro JSON. Uma tentativa não revisada mantém sua reserva sobre o recurso. Nenhum dos comandos promove
um arquivo incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada traz o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e a execução ainda precisa de reconciliação. O UUID da operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de bytes
do arquivo. Em compilações anteriores, consulte a execução agendada correspondente ou o erro do daemon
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
analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo certificado. Os arquivos existentes e os arquivos de staging não resolvidos
permanecem intactos. O ID de operação antigo não pode ser executado novamente. Um **novo** ID de backup pode
assumir a reserva do banco de dados, enquanto a restauração e outros efeitos sobre esse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda for responsável pela tentativa ou estiver preparando uma
transferência de runtime. `backup operations` continua exibindo tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais nova. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam parados pelo ciclo de vida normal, o
encerramento limpo do proprietário registrado e evidência nativa de processo e um runtime selecionado
que ofereça suporte à revisão de backups. O comando **não** para os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige encerramento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição de backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e sua restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
proprietário de execução retornem às versões anteriores. Esta é uma decisão de admissão,
não um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
A captura ativa, a restauração e a retenção agendada bloqueiam a transferência de backend. A preparação
pausa a admissão de agendamentos, e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também isola operações explícitas de `OmnitronBackups.deleteBackup`.
A remoção de arquivos é assíncrona, portanto a exclusão de arquivos grandes não interrompe
a RPC nem os heartbeats. A restauração e a exclusão de um arquivo são serializadas; arquivos
independentes permanecem independentes. Uma exclusão é confirmada somente depois que seus arquivos e
a entrada do índice são removidos. Em caso de falha, inspecione o ID informado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva a limpeza inacabada.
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
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; apenas administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker registrado. Requer um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o último status. Um status nulo significa que o controlador ainda não tem nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Keep stored key** (manter chave armazenada) para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara as
amostras de origem retidas com o PostgreSQL usando o timestamp original, o valor e os
rótulos normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a prova somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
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
`--ssh-auth` o altere explicitamente. Assim, um nó existente autenticado por chave recebe uma frase
secreta de chave sem precisar repetir `--ssh-auth key`.

## Webapp (interface do console) {#webapp-console-ui}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Gera o bundle React + Vite |
| `omnitron webapp start [-f]` | Inicia o Console e habilita a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Para o Console desta instância e desabilita a inicialização automática |
| `omnitron webapp status` | Lê o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário sem alterar a inicialização automática |

O Omnitron 0.4.13 oferece um único ciclo de vida do Console para CLI e daemon. O comando start usa
o socket local de administrador do daemon em execução, bem como suas portas e
política de publicação configuradas. Status e stop inspecionam o Docker de forma independente, de modo que um
backend com falha não impede parar o seu Console. Uma atualização de runtime revisada e ativa
reserva as alterações do Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos suportam a flag global `--json`. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. Start informa os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; stop informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia configuração salva do daemon para
atualizar. Open aguarda o inicializador do navegador do sistema e informa `browserOpened`
e se precisou iniciar o Console primeiro.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, quando o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado aplicado
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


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
| `1`  | Falha geral (erro de RPC, erro de configuração, etc.) |
| `2`  | Daemon inacessível |
| `3`  | Falha de autorização |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — envie via pipe para o jq em qualquer
  verificação automatizada por script.
- **`omnitron logs my-app -f --grep error`** — restrinja o acompanhamento a um
  padrão frequente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca faça parsing da
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits de projeto e de runtime.
Consulte [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência para o repositório de artefatos e retenção.

Use `omnitron release status <project>` para ver os estados atuais das stacks, a
acessibilidade dos nós e a contagem de aplicações ao lado dos últimos deploys registrados.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem os artefatos do controlador
e o histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos arquivos retidos, do bootstrap e do build de framework informado de cada stack.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos verificados de inicialização e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores (viewers) e é limitada por restrições de nó, arquivo e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` requer o id da conta. O projeto fornece seu modelo de funções (roles) e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com prazo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação informada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados na conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits do catálogo, arquiteturas, versões do Node e digests. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano após a qualificação de todos os nós. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhar. |
| `omnitron fleet rollout reconcile <id>` | Verifica um resultado incerto comparando-o com as evidências atuais do nó. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não commitadas (dirty) exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera uma senha RPC pareada e um valor de autenticação do bitcoind. Requer `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços remotos do host sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais novas para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` simula a remoção em transações revertidas (rollback),
e `--leftovers apply` solicita a remoção efetivada (commit). Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos de plano de frota expõem o campo `backupOperations` de cada alvo. A CLI e o Console
mostram seus IDs, revisões e recursos antes de aplicar o plano. Arquivos
concluídos permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas
ativas novas ou alteradas exigem uma nova revisão. O rollback automático não tem permissão
para cancelar backups iniciados após o planejamento.

## Recuperação da frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita que o nó selecionado recupere a
ativação de um pacote a partir do seu recibo. Use o recibo gerado pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar
arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma
independente das stacks de aplicação. `status` lê a geração configurada e a
observada; `recover` recupera uma publicação interrompida. Operações orientadas
por manifesto usam a geração esperada para verificações de compare-and-swap,
evitando que planos obsoletos substituam configurações posteriores do proprietário.
Consulte `omnitron infra ingress --help` para ver as operações disponíveis e
forneça o manifesto JSON pertencente ao host e ao proprietário desejados.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as portas
reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas locations de
cada rota. Valide e aplique antes de alterar seus serviços ou montagens estáticas.
O HTTPS retorna `503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais
proprietários mantêm suas rotas. Conserve a geração anterior e a revisão de
manutenção do proprietário para `infra ingress restore`. Libere o tráfego somente
depois que as verificações privadas de prontidão passarem. Restaurar o ingress
altera o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste entre reinicializações do daemon até uma publicação ou restauração
explícita.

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
| `omnitron access sign-owner-recovery <manifest>` | Assina o registro revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o registro público assinado. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas obtidas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de função com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou marca explicitamente como confiável a impressão digital de um host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal pertencente ao chamador |

## Espaço de trabalho de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos aceitam `--json`; mutações verificadas usam um valor observado de `--version`. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Espaço de trabalho de arquivos](./files.md) para opções, exemplos, propriedade, limites e recuperação.

O JSON de parada e de status da stack inclui um campo `stopOperation` durável com
confirmação por nó. Uma resposta perdida fica não confirmada, e a CLI encerra com
falha até que todos os nós necessários confirmem a parada. Consulte
[paradas confirmadas de stack](./projects.md#confirmed-stack-stops) para novas
tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC alvo de cada
  comando da CLI
- [Console](./console.md) — o equivalente em GUI
