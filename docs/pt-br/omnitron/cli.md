---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia de operação correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o único binário. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e
migração são executados no processo da CLI; as migrações de aplicação podem rodar sem
um daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página acompanha a [revisão de origem no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o fornecido em um pacote publicado.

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
| O nó inteiro foi atualizado? | Compare o pacote e o commit Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar os demais papéis em um build anterior. |
| A observação está recente? | Confira **Owner RPC**, a idade dessa observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Amplie o terminal e leia as linhas recuadas de processo para conferir nomes, estados e PIDs. Um traço indica que nenhum PID foi informado para aquela linha. |
| O app está pronto para atender requisições? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como ausência de evidência. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

## Inspecionar uma stack {#inspect-one-stack}

Escolha uma pergunta e informe os nomes obtidos em `omnitron stack list`. Este
construtor apenas formata comandos somente leitura. Os nomes permanecem no seu
navegador. Execute você mesmo o comando gerado no controlador desejado.

<StackInspection hydrate="visible" locale="pt-br" />

Por exemplo, comece com um snapshot e depois aguarde duas observações saudáveis
dos mesmos processos. Troque `reports` e `dev` pelo seu projeto e pela sua stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Por que aguardar duas vezes?** Um substituto pode entrar online entre as
observações. A CLI checa a geração, o PID e a contagem de reinícios de cada
processo, além das evidências de release, inicialização e infraestrutura. Uma
mudança de identidade inicia um novo par de observações. Um tempo limite
esgotado mantém a stack inalterada.

Se algum pré-requisito estiver ausente, [inspecione as mudanças planejadas](#stack-management)
antes de decidir pela inicialização. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[conferir o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                    |
| ----------------------------------------- | --------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização  |
| `--version`                               | Exibe a versão da CLI                                     |
| `--help`                                  | Ajuda específica do comando                               |

Comandos que oferecem suporte a `--json` retornam um único resultado
`{ "ok": true, "data": ... }` em stdout; erros usam `{ "ok": false, "error": ... }`
em stderr. A saída para máquina é um contrato explícito de ação. Comandos sem
suporte rejeitam a flag **antes de carregar ou executar a ação**, com status de saída
`2`, código `JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não realizam a
operação para depois reclamar do formato de saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação dele pode ter
sido concluída: inspecione o estado antes de tentar novamente. Comandos finitos
verificam a própria saída e esvaziam stdout e stderr antes de encerrar, para que
grandes exportações de logs permaneçam completas ao serem redirecionadas por pipe
para outro processo. Confira tanto o resultado JSON quanto o código de saída.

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
| **Ciclo de vida de app** | `start`, `stop`, `restart`, `reload` |
| **Informações** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [staging de gateway](./releases.md#prepare-gateway) |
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

## Espaço de trabalho de topologia {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explicitamente declarações de
dependência de bootstrap em SQLite privado sem iniciar aplicações. Exige perfil
admin, usa processos leitores separados com limites definidos e retorna falhas
por aplicação preservando os últimos metadados bem-sucedidos. A leitura do grafo
continua disponível para visualizadores. Execute uma atualização após rebuilds de
aplicação ou de dependências; inspecione os horários de origem/captura e os avisos
de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de um candidato preparado para uma stack local com propriedade
independente. O administrador pode capturá-las enquanto a release anterior está em
execução. Consulte [preparação local de release](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê a alocação configurada, desejada e
observada. `export` grava JSON portável; `draft <project> <stack> <file>` salva um
rascunho protegido por revisão; `plan` verifica esse rascunho; `apply <project> <stack> <plan-id>`
aceita esse alvo. A aceitação não altera a configuração executável nem executa
migrações. Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente
o banco de dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME`
seleciona um prefixo e `down --steps N` reverte um sufixo. `verify` encerra com
código 2 quando a integridade está divergente ou desconhecida. `up` e `down` diretos
exigem uma instalação standalone. Para alterar o esquema de um controlador em
cluster, use o fluxo revisado de esquema de backend. Consulte
[configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` verifica uma versão candidata e
o artefato de reversão. Sem `--check`, substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` recusa assumir o lugar de um backend ativo não relacionado; ele pode reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.
Passe `--check` (`omnitron --json backend recover <checkpoint> --check`) para uma
inspeção somente leitura de uma ativação interrompida enquanto a API pública do backend estiver
indisponível; `--check` nunca concede controle, grava recibos nem inicia um backend.
Para uma instalação de usuário gerenciada no macOS cuja origem preparada restaurada publicou um
certificado de prontidão e depois encerrou sob uma retenção `unconfirmed`, execute
`omnitron --json backend recover --certified-source --check` para inspecionar o
registro certificado e `omnitron --json backend recover --certified-source --review <sha256>`
para autorizar a continuação na mesma versão, sem combinar essa opção com um argumento de checkpoint
nem com outras flags de recuperação. Passar `--review` com um checkpoint posicional
é rejeitado para que uma inspeção não execute acidentalmente a recuperação.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation --json` informa sua seleção de inicialização e qualquer ativação inacabada. `omnitron backend select <sha256>` seleciona uma versão instalada apenas enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`, que confirma a seleção após a prontidão e preserva a reversão. O inicializador estável é `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada, mantendo o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior deixou o inicializador em uma versão mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador sob o bloqueio de instalação. O comando não seleciona um backend diferente nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa do artefato de backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar a reinicialização do proprietário, instale a versão candidata e execute a CLI dela apontando para a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as versões atual e proposta e o escopo da migração. Você pode executar essa verificação enquanto as aplicações estiverem online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário forem parados. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas versões. Controladores, workers inscritos e instalações sem um papel gerenciado comprovado comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário ativo. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o
controlador revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas próprias por meio das revisões do diário. A versão candidata ainda
verifica o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização independente faz uma nova admissão nesse comando; um `--check` separado
é inspeção, não uma aprovação persistente. Planos de frota e de local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes compatíveis, `omnitron backend guardian prepare <sealed-runtime>` registra um plano de transição privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano mantendo o proprietário de execução e os processos das aplicações. A versão existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio de migração compartilhado. Após uma reversão, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a uma versão candidata corrigida, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou reversão entre suas duas versões seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições de esquema de nós locais são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. Esse comando verifica o recibo privado publicado, as versões seladas originais, o banco de dados real e o histórico completo de migrações. Uma versão candidata posterior deve ter exatamente a mesma árvore de migrações mestre e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige o backend e o proprietário parados. `--check` também realiza a revisão padrão de infraestrutura e pode recusar a operação enquanto outra operação permanecer sem resolução.

Use a CLI da versão candidata para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperação após falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Um encerramento anormal do proprietário pode deixar processos de aplicação ativos. Um novo proprietário não consegue
adotar os handles nativos desses processos, e a inicialização comum recusa um recibo
de encerramento anormal do mesmo boot. Preserve as evidências da falha e prepare uma drenagem
e uma reversão específicas do nó antes de encerrar as aplicações remanescentes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de recuperação.
Informe todos os PIDs de aplicações, workers e descendentes registrados antes da falha como uma lista
separada por vírgulas, incluindo processos que não são Node. O plano vincula os tempos de vida dos processos, o boot
do host, os serviços configurados, o diário do controlador e o recibo de encerramento anormal do proprietário. O Linux
também registra os cgroups configurados; o macOS registra o domínio do launchd, a sessão nativa de
boot, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; não abre SQLite, não interrompe serviços nem
envia sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as identidades antigas do proprietário estejam encerradas, ambos os serviços
configurados estejam parados, os grupos de propriedade observados estejam vazios, todos os tempos de vida registrados não existam mais
e os sockets de execução estejam ausentes do kernel. Observações desconhecidas ou incompletas,
bem como alterações na configuração, no diário, na sessão de boot ou no plano, impedem a recuperação. Apenas um socket
do proprietário comprovadamente obsoleto pode ser excluído. O recibo original de encerramento anormal é arquivado; ele
nunca é alterado para indicar um desligamento limpo.

No macOS, essa prova cobre as identidades fornecidas, os descendentes observados e
os grupos de processos retidos. Usuários comuns do launchd não possuem contenção
equivalente a cgroups: um processo já desanexado e reassociado a outro processo pai, nunca registrado nesse
conjunto, não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
Todas as observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` devem ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhado com a inspeção
de tempo de vida de processos. O texto histórico de `kern.boottime` pode sofrer deriva enquanto o mesmo kernel continua
em execução; um carimbo de data/hora alterado nunca comprova uma reinicialização. Um recibo legado não limpo exige
reconciliação explícita mesmo quando seu texto difere. Um novo plano vincula o UUID
atual preservando o recibo original completo e seu hash. Planos antigos baseados
no texto de horário de boot precisam ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para a inicialização normal. Identidades legadas ou malformadas do gravador de logs permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e
a recuperação prossegue apenas após a confirmação nativa de encerramento.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio
de kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS usa o `lockf`
nativo. O Node mantém o descritor de arquivo bloqueado após o encerramento do auxiliar; o término
do processo o libera sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro durável
de consumo também evita repetição quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
não são atestados contra outro processo com o mesmo UID do sistema de arquivos.

Uma inicialização malsucedida exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação pode ser restaurado apenas depois que um substituto tiver
concluído um desligamento genuinamente limpo. Não prometa uma reversão incondicional para o binário antigo
após outra falha do proprietário. A adoção automática de processos órfãos não está
implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações do runtime local {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação nativa de artefatos. `omnitron runtime update` é responsável pela transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Reverifica e aplica exatamente esse plano SHA-256 uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em serviço totalmente observado sem parar, iniciar ou reexecutar uma operação |
| `omnitron runtime update recover <digest>` | Libera uma admissão interrompida antes do encerramento ou restaura e inspeciona a instalação anterior após uma transição de processo |

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo quando o daemon está parado ou o candidato está indisponível.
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
repita uma operação incerta. Se o candidato já estiver servindo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado para o usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor nativo do Node; um checkout alterado exige
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build de
release local concluído para exatamente esse commit, plataforma, arquitetura e versão do Node.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado
ou requisição de CI. Um artefato selecionado inválido falha na verificação em vez de recorrer
silenciosamente a outro build. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host mantém, para o destino verificado,
a prova do sistema de arquivos local ao processo. A reutilização verifica a identidade,
as permissões, a propriedade e o horário de alteração de cada entrada sem reler o mesmo
conteúdo. Um arquivo, link ou manifesto alterado invalida essa prova; restaurar os bytes
antigos não consegue reativá-la. Um novo processo ou uma cópia distinta realiza a verificação
de forma independente. Um caminho serializado e um SHA-256 nunca autorizam ignorar a verificação.

O empacotamento copia até quatro pacotes independentes simultaneamente. A instalação sincroniza
até 16 arquivos comuns em conjunto e, depois disso, os diretórios após seus descendentes. Cada
fase aguarda a conclusão da E/S admitida antes de retornar uma falha, e a instalação
publica somente depois que a verificação e a durabilidade são concluídas com sucesso. Esses limites
reduzem o trabalho serial sem alterar a admissão de backup, de estado ativo ou de rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado libera o diretório
temporário de build. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para consultar cada workspace
registrado, sua última tentativa de remoção e eventuais erros. Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar o processo. O worker verifica a identidade
do diretório e o lock de build antes da remoção. O runtime instalado e o recibo de atualização
permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. O plano indica exatamente
quais tentativas de backup de propriedade local a aplicação da atualização pode cancelar.
Restaurações, resultados desconhecidos e operações sem propriedade local confirmada continuam
bloqueando a admissão; eles nunca são tratados como cancelamento bem-sucedido.

A saúde da aplicação preparada permanece como o piso de aceitação até a verificação
final. Em `apply`, uma piora na saúde é recusada antes da admissão ou de alterações de
processo; o plano revisado não é substituído por uma linha de base mais fraca. Apenas uma
melhora preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, papéis e infraestrutura, continuam exigindo as verificações existentes.
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização mantém seu digest completo de integridade. A comparação
da intenção de reinicialização exclui apenas os carimbos de data/hora `loadedAt` do projeto,
de modo que recarregar definições idênticas não invalida nenhum plano. Configuração, ordem de
inicialização, ambiente, seleções de release e identidades de proprietário e inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, saúde, monitoramentos de origem, definições
de inicialização mantidas, Console e contêineres nativos sob um único prazo de 15 minutos.
Uma observação de inicialização ou prontidão explicitamente pendente pode se estabilizar dentro
desse limite. Intenção alterada ou propriedade externa causa recusa imediata. Uma leitura perdida
ou uma observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente íntegro. Inspecione o recibo e reconcilie o estado completo em serviço,
ou solicite a recuperação; nenhuma das duas operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` relata o prazo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica sua etapa, motivo e eventual PID informado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação de `console`
pode identificar uma publicação pendente do Console. Uma observação de `applications` pode
informar o nome da aplicação que aguarda uma nova geração de processo.

A aplicação do digest revisado registra primeiro `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais permanecem em serviço. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando
a alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê seu
carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com o ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode concluir a parada do serviço
enquanto o contêiner nginx original ainda mantém o nome e a porta do Console. Nesse
caso, a atualização relata `The canonical Console belongs to another allocation`
e retém a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar a recuperação
assistida pelo operador. Preserve o contêiner existente e sua configuração até
que a identidade em serviço tenha sido estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner mantém o
nome público após o encerramento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente associado ao nome público bloqueia a operação. Verificar novamente uma
alocação pronta preserva o horário em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não concluídas
listadas no plano. Uma tentativa já concluída é observada sem reexecução. Depois disso, o
controlador exige um certificado de recuperação recente e uma intenção de reinicialização
inalterada antes de encerrar qualquer processo. Uma nova tentativa de backup ou uma revisão
ativa alterada exige uma nova revisão. O controlador em serviço anuncia
`runtimeRestartAdmissionProtocol: 1` para esse contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo nativo
de atualização antes de restaurar os agendamentos e admitir efeitos de backup. Os agendamentos
salvos são retomados após a persistência de `accepted`, `rolled-back` ou `aborted`, mesmo
que a resposta da CLI tenha sido perdida. Enquanto a pausa estiver ativa, um único observador
com escopo dedicado verifica novamente o recibo após um segundo. Ele nunca limpa reivindicações
de backup desconhecidas nem reescreve os agendamentos do operador. `omnitron backup schedules`
relata a pausa; seu campo JSON `admission` inclui o digest/fase da atualização ou um motivo
`unconfirmed` caso as evidências estejam ausentes ou inválidas.

Se a admissão falhar antes do encerramento, a atualização libera a própria pausa e registra
`aborted`; as aplicações continuam sem reinicialização de rollback. Uma confirmação de liberação
perdida deixa `draining` no recibo. A recuperação dessa fase apenas libera a admissão do mesmo
plano, sem parar nem restaurar as aplicações. `omnitron backend status` continua relatando toda
a atividade e os bloqueadores de recuperação.

O backend de rollback também precisa oferecer suporte à inicialização revisada de stacks, a menos
que todas as stacks já possuam exatamente a revisão salva de preservação de infraestrutura. Instalar
um novo candidato não adiciona esse recurso ao runtime anterior. Para uma instalação mais antiga,
primeiro verifique uma transição apenas de backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Depois que essa transição for revisada e ativada, prepare `local-sync` novamente.
A etapa exclusiva de backend preserva o proprietário e as aplicações; o plano local subsequente
abrange sua reinicialização e mantém o backend atualizado para rollback do proprietário.
Consulte [transferência de backend](./backend-handoff.md) para obter o escopo e o contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` ou
`runtimeDigestRecord` de `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` retorna uma verificação `assertUnchanged()` para um snapshot
verificado do sistema de arquivos (`RuntimeArtifact`). Um snapshot alterado invalida a
prova; ela não constitui uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Confira se o ID da release e o destinatário correspondem à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a integridade de cada geração antes de fechar a janela.

| Etapa | Comando e evidências |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvar. |
| Inspeção | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificação da cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia interrompida do PostgreSQL e do MinIO nos nós registrados. |
| Ensaio de migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicações revisado nessa cópia privada. |
| Teste de retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` gera uma definição vinculada à release de retorno, ao commit da sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificação de admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueios antes de parar qualquer componente. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro, inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Apenas a ausência de resposta não permite saber se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe o `--release`, o digest `--manifest` e o `--node-id` originais. Isso verifica as aplicações em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Faça `--operation`, `--source-node` e `--source-host` corresponderem à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia das aplicações ignoradas após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente de administração no Linux é `omnitron service inspect-stage-fence`. Preserve a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` analisa um instalador inativo e sua concessão (lease). Encerre apenas a concessão revisada na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Guarde o recibo junto com a execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia o daemon em segundo plano. Detecta automaticamente o `omnitron.config.ts` no diretório de trabalho atual ou em qualquer diretório pai.

| Opção | Efeito |
| --- | --- |
| `-c, --config <path>` | Caminho explícito para `omnitron.config.ts` |
| `-p, --project <name>` | Nome inicial do projeto (padrão: detecção automática pelo CWD) |
| `-f, --foreground` | Executa o daemon conectado ao terminal ou supervisor |
| `--no-infra` | Ignora o provisionamento da infraestrutura Docker |
| `--no-watch` | Desativa o monitoramento de arquivos em todo o daemon |
| `--master` | Primeira execução: configura como nó master em um cluster |
| `--slave [host:port]` | Primeira execução: configura como nó slave; endereço do master opcional |
| `--webapp` / `--no-webapp` | Alterna a inicialização automática da interface do Console |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, e não ao handler de saída da CLI. O processo continua atendendo RPC após a inicialização; o Titan gerencia o encerramento. Se o daemon já estiver em execução, outra chamada `up --foreground` relata esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Interrompe o daemon — encerra graciosamente cada projeto, stack e contêiner de infraestrutura gerenciado pertencente a esta instalação independente. Aceita a flag global `--json` e termina com código diferente de zero se o encerramento falhar ou se não for possível alcançar o daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspeciona a disponibilidade de ferramentas de build, a capacidade configurada dos builders, os jobs ativos e na fila, e o suporte à publicação em armazenamento compartilhado. Aceita `--json` para gates de CI ou de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista os jobs de build do controlador, opcionalmente restritos a um `[project]` registrado. Aceita `--json` para agentes ou clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lê um único job de build pelo ID, incluindo seus gates, progresso e último erro. Passe `--follow` para acompanhar as transições de fase até que o job seja concluído; aceita `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela um job de build na fila ou em execução pelo ID sem interferir nos slots ocupados por outros projetos. Aceita `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Consulta a decisão de admissão de implantação para uma stack local ou remota usando o mesmo método somente leitura da caixa de diálogo de implantação do Console. Aceita `--json` e termina com código diferente de zero em caso de recusa.

| Opção | Efeito |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: avalia um reinício de aplicação no mesmo proprietário e nos contêineres preservados |
| `--prepared <digest>` | Reverifica uma fonte de substituição preparada exata |
| `--recovery-release <id>` | Avalia uma release de retorno qualificada para gravações no esquema migrado |
| `--recovery-run <uuid>` | ID da execução nativa de qualificação da release de retorno |
| `--recovery-probe <commit>` | Commit Git completo da sonda de recuperação de aplicação qualificada |
| `--first-write` | Inspeciona as aplicações supervisionadas e a admissão de primeira gravação para uma migração aditiva |
| `--verify-run <uuid>` | Relê uma cópia física nativa fechada durante a inspeção de primeira gravação |

### `omnitron ping` {#omnitron-ping}

Testa se o daemon responde em seu socket. O código de saída `0` indica que ele está acessível; diferente de zero indica que o daemon está parado ou inacessível. Aceita `--json`.

### `omnitron kill` {#omnitron-kill}

Encerra à força o processo local do daemon quando `omnitron down` não responde. Não realiza a drenagem graciosa das aplicações; inspecione os processos em execução e os recibos do proprietário depois disso.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra os processos da plataforma no sistema operacional. No modo residente, o proprietário (owner) mantém as aplicações em execução enquanto o guardião (guardian) independente supervisiona o backend. No modo acoplado, o daemon também controla os processos das aplicações, portanto uma falha dele pode interrompê-los. A supervisão do sistema operacional e a supervisão das aplicações têm responsabilidades separadas.

| Comando | Efeito |
| --- | --- |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige que o backend e o proprietário estejam parados |
| `omnitron service install --prepare` | Prepara definições de serviço independentes para proprietário e backend sem interromper processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do proprietário separadamente do guardião/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço dedicada do Linux publica seu registro de supervisão verificado e preserva o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par dedicado do systemd. Instalar e iniciar exigem a revisão exata. |
| `omnitron service uninstall` | Interrompe o daemon supervisionado e remove o serviço |
| `omnitron service status` | Informa se o sistema operacional está supervisionando o serviço e o que ele relata |

Por padrão, a preparação define ambas as funções para o runtime selado selecionado. `--owner-runtime` seleciona outro proprietário já instalado e verificado pelo seu SHA-256 completo. Seu executável nativo e suas capacidades declaradas precisam atender ao backend selecionado. Instale com o mesmo hash de proprietário, hash do backend selecionado e escopo de serviço após o encerramento revisado. Repita `service install --prepare` enquanto os processos estiverem parados para revisar diferentes funções instaladas. O plano salvo ainda precisa pertencer à mesma instância, diretório de execução, escopo e serviços nativos; seu ambiente privado validado é preservado exatamente como está, incluindo segredos ausentes no shell atual. Registros salvos inválidos recusam a preparação. A instalação mantém a correspondência estrita de funções sob o bloqueio de operação do runtime e exige processos parados e serviços nativos sem atividade; apenas a ausência de um PID não é suficiente. Ela não interrompe serviços, não escolhe um fallback nem atualiza automaticamente as capacidades de um proprietário antigo. Atualizações exclusivas do backend usam `backend upgrade` e mantêm o proprietário atual.

| Plataforma | O que é gravado |
| --- | --- |
| macOS | LaunchAgent em `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidade de usuário do systemd em `~/.config/systemd/user/omnitron-daemon.service` |

**As reinicializações ocorrem apenas em caso de falha**, portanto `up` e `down` mantêm o mesmo significado. Um `omnitron down` gracioso termina com código 0 e permanece parado; uma falha inesperada (crash) ou um `SIGKILL` termina de forma anormal e faz o serviço ser reiniciado (`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure` no systemd). Instalar o serviço não tira o comando `down` de você.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que `omnitron up` inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto de entrada mantém uma trava de PID de instância única, de modo que os dois nunca possam fazer bind ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação de código-fonte atualiza
seus contextos do esbuild existentes antes da inicialização. Uma instalação de pacotes reparada é
resolvida novamente mesmo quando os arquivos-fonte da aplicação não mudaram. A CLI e a RPC
reportam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com falha ou
em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook do pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` habilita a atualização de aplicações locais monitoradas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada em infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma única execução. |
| `omnitron sdk status [--stack <name>]` | Verifica importações e exibe a origem ativa. Para uma stack, compara as saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. Suporta `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa incerta anterior no histórico. |
| `omnitron sdk registry` | Restaura a instalação congelada do registro |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK registrados no commit e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar ou instalar |

Cada comando aceita `--project-dir <path>`. A seleção do desenvolvedor é local à máquina.
O monitor é executado em primeiro plano no `sdk dev`; salvar a seleção não
cria um monitor em segundo plano. Mantenha esse comando em execução ou retome-o após o encerramento.

O comando `recover` exige uma transição retida com propriedade de arquivos verificada e
aplicações de código-fonte paradas. Com `--stack`, também verifica a stack local especificada.
Esse comando se recusa a substituir edições não relacionadas ou saídas cuja propriedade não foi registrada
antes de uma compilação ou instalação interrompida. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica a prontidão delas. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de compilação
do Turbo, o produtor nativo do Node e os digests de saída. Uma compilação atualizada só é reportada
quando esses valores correspondem ao checkpoint de compilação salvo. Códigos-fonte ou dependências alterados, uma
compilação incompleta ou um checkpoint mais antigo exigem `sdk dev` para recompilar; a inspeção
nunca instala, compila ou reinicia aplicações.

O monitoramento do SDK usa o Xec Loader para observação do sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo definem se uma alteração exige uma compilação. Declare as entradas de compilação no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento não suportadas ou ilimitadas geram um erro explícito. Salvamentos atômicos são detectados, as alterações são agrupadas e as edições feitas durante uma compilação são processadas em seguida. As saídas geradas e as dependências instaladas não disparam um ciclo de recompilação. O cancelamento fecha os monitores e aguarda a conclusão da compilação ativa.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma única vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para informações sobre composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma única vez |
| `omnitron project configuration list <project>` | Lista as origens de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa todas as stacks de origem; `--registration` (opcional) preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma origem importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; suporta `--json` global |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e reporta seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks restringem implantações e
infraestrutura a um subconjunto dos aplicativos do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Lista todas as stacks de todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Exclui uma stack |
| `omnitron stack status <project> <stack>` | Exibe o status por aplicativo dentro da stack |
| `omnitron stack progress <project> [stack]` | Exibe a observação mais recente de transferência remota por stack, nó e aplicativo, incluindo seu ID de operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Executa verificações de pré-requisitos somente leitura e exibe mudanças planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Prévia ou confirmação de administrador para [observações de contêineres preservados](#revalidate-local). Mantém aplicativos parados ou em execução conforme encontrados. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Prévia ou confirmação de administrador de uma [recarga Lua de gateway local](#reload-local-gateway) em uma stack local de árvore de trabalho em execução com contêineres preservados. |
| `omnitron stack prepare-release <project> <stack> <release>` | Busca um release ausente no repositório configurado, verifica a admissão do destino e prepara os arquivos compactados em uma stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia a stack. Um release explícito torna-se a seleção local durável. Inicializações posteriores o reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir de seu código-fonte registrado e limpa sua seleção de release. Stacks exclusivas de release recusam essa opção. |
| `omnitron stack resume <project> <stack>` | Retoma o release retido nos nós em uma parada confirmada de cluster. Resultados parciais e não confirmados saem com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspeciona cada destino com `--dry-run`. O padrão interrompe aplicativos e contêineres, retendo os volumes. Adicione `--keep-infrastructure` para interromper aplicativos preservando contêineres e propriedade. Use o mesmo modo e o mesmo digest na execução. |
| `omnitron stack runtime <project> <stack>` | Mostra detalhes de runtime (contêineres, portas) |

Uma parada de manutenção apenas de aplicativos também desabilita a retomada
automática dos aplicativos e preserva o release selecionado. Uma reinicialização
do backend ou do proprietário não os inicia novamente; use um `stack start`
explícito. Ambos os modos de parada compartilham as mesmas permissões, revisão,
barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber um fallback
destrutivo. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador pode revisar as evidências no backend em
execução. Isso exige uma stack local registrada que detenha a propriedade da sua
infraestrutura, uma alocação retida e uma aprovação existente de inicialização
com preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as mudanças na prévia.
Inspecione `data.launch` antes de decidir se deve confirmar.

| O que mudou? | `data.launch` | Efeito da confirmação |
| --- | --- | --- |
| A aprovação ainda corresponde | `unchanged` | A aprovação de inicialização salva permanece vigente. |
| Apenas a observação nativa difere | `renew` | O Omnitron renova a aprovação usando essa observação. |
| Não é possível reproduzir a inicialização anterior com as novas evidências | `separate-review-required` | O monitoramento recebe a nova observação. A aprovação salva permanece inalterada. |

Se a inicialização precisar de uma revisão própria, inspecione-a com
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, passe o `data.digest` exato para
`omnitron stack revalidate sample dev --review <digest>`. Isso inspeciona os
contêineres novamente. Um contêiner substituto ou uma mudança de proprietário,
configuração ou vínculo de ingress bloqueia a confirmação. Nenhuma etapa inicia
aplicativos, provisiona contêineres, seleciona um release ou executa migrações.

### Recarregar um módulo Lua do gateway local {#reload-local-gateway}

Em uma stack local de árvore de trabalho em execução, com propriedade
independente e um contêiner de gateway preservado, um administrador pode revisar e
recarregar um único arquivo `lua/*.lua` existente (modo `0644`) alterado entre
dois commits Git distintos de 40 caracteres sem parar aplicativos nem substituir
o contêiner.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

A prévia lê ambos os commits a partir dos objetos Git locais, verifica se o HEAD,
o índice Git e os arquivos montados em uso correspondem a `--to`, checa as
quatro montagens somente leitura do gateway (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) e retorna
`operation: "reload"` (ou `"adopt"` quando uma recarga previamente confirmada
aguarda apenas a reconciliação do monitor), junto com um `digest` SHA-256 de 64
caracteres. Confirme com `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

A recarga testa a configuração do OpenResty, registra um recibo privado de
intenção em `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envia um
sinal `HUP`, espera pelos workers substitutos sob o mesmo mestre e renova a
aprovação de inicialização salva apenas quando `launch` for `renew`. Se o
reconhecimento RPC for perdido durante a confirmação, a CLI sai com código
diferente de zero e `outcome: "unknown"`, sem tentar novamente de forma
automática; inspecione a stack e gere a prévia novamente antes de tomar outra
ação.

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para um release retido, inspecione a inicialização com preservação antes da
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

A inicialização com preservação verifica novamente a admissão do release e as
evidências nativas da infraestrutura. Ela ignora o provisionamento, a
configuração inicial, as migrações, o envio de arquivos estáticos e o
provisionamento de ambiente; qualquer divergência recusa a inicialização. Uma
alteração no runtime ou no caminho instalado pode invalidar o digest anterior,
exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de
preservação. Uma inicialização comum ou automática não pode substituí-la
silenciosamente por reconciliação. A opção explícita
`--infrastructure reconcile` é uma operação separadamente revisada de
provisionamento, configuração inicial e migração. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para conhecer o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. A saída JSON
inclui `checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura
`deferred` explícita. O código de saída `0` significa que as verificações de
pré-requisitos passaram, possivelmente com criação ou downloads planejados; `1`
indica que bloqueadores foram encontrados; `2` indica que as evidências estão
incompletas ou que a solicitação falhou. Uma verificação de pré-requisitos
bem-sucedida não certifica migrações de banco de dados nem a inicialização dos
aplicativos. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada dos contêineres,
mudanças de especificação, estado de saúde, disponibilidade de imagens e volumes
nomeados, bind mounts e conflitos de porta no host. As verificações em hosts
remotos de destino permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a
configuração carregada pelo daemon; recarregue-a após editar os arquivos de
configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de build qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para o release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica subendereços emitidos da mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack>` | Revisa o release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento. |

Uma decisão de posicionamento identifica o destino. Verifique a saúde do runtime
e os dados dos aplicativos após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicativos {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte de um aplicativo. Use
`omnitron watch status <app>` para inspecionar seu registro,
`omnitron watch suspend <app>` para mantê-lo suspenso enquanto o processo
continua em execução e `omnitron watch resume <app> <receipt>` para restaurar
esse registro para mudanças futuras.

Esses comandos aceitam um argumento `[app]`. Sem especificar um aplicativo,
eles operam sobre **todos** os aplicativos gerenciados.

`start`, `stop` e `restart` usam saída em texto na versão 0.4.9. Eles rejeitam
`--json` e `OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use
`omnitron list --json` para obter uma observação estruturada do estado
resultante dos aplicativos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia um aplicativo nomeado por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Interrompe os aplicativos selecionados. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega um aplicativo supervisionado nomeado, um processo filho por vez. Aplicativos clássicos reiniciam. O comando em lote atual invoca uma reinicialização completa. |

Use um nome completo de aplicativo, como `omnitron start project/test/api` ou
`omnitron stop project/test/api`, para limitar a solicitação a um único grupo de
processos. Um aplicativo existente usa sua definição de inicialização
registrada, inclusive após uma recarga do projeto. Um nome curto compartilhado
por duas stacks exige que o operador informe o nome completo. Quando um
identificador registrado está ausente, os comandos start e restart aceitam uma
declaração de seu projeto e stack correspondentes. Se uma inicialização nomeada
não conseguir alcançar o daemon, ela sai com erro. Iniciar o daemon com
`omnitron up` também pode iniciar suas stacks configuradas. Use
`omnitron stop all` para atuar sobre todos os aplicativos gerenciados. Essas
operações exigem um daemon responsivo. Os comandos start e stop relatam uma
falha de conexão com código de saída diferente de zero. Na versão 0.4.9, o
comando restart pode retornar código de saída 0 após relatar um daemon
indisponível; confirme o estado observado do aplicativo em vez de confiar apenas
nesse código de saída. Se a conexão cair após o envio da solicitação, inspecione
`omnitron list` antes de tentar novamente. Use `omnitron down` para um
desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste uma
exclusão de aplicativo em uma stack habilitada. Uma inicialização posterior da
stack ou uma recuperação de boot pode iniciar esse aplicativo novamente. Não use
um recibo de parada bem-sucedida como promessa de que uma porta ou identidade de
carga de trabalho permanecerá disponível para uma substituição. `stack stop`
registra uma intenção durável para **toda a stack**; ele não substitui a
exclusão de um aplicativo enquanto seus irmãos permanecem ativos. O
[contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility)
fornece a barreira de nível inferior, mas o ciclo de vida público por
aplicativo ainda não expõe essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por app e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral do daemon (apps, tempo de atividade, líder e infra) |
| `omnitron config [--json]` | Imprime a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Cria um modelo inicial no diretório atual. Substituir uma configuração existente exige confirmação ou `--force` explícito. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração de um pacote ou workspace existente. |
| `omnitron init --existing` | Cria uma configuração vazia de aplicação e de stack para registro. |

Cancelar o prompt de substituição com Ctrl+C preserva a configuração existente e encerra com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [passo a passo de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada representa
uma entrada da topologia de processos do app, e duas de suas colunas mostram
informações que um único número não consegue expressar.

Uma entrada de pool — aquela que declara `instances > 1` — executa vários
processos e a linha exibe o pid de um deles, portanto também exibe
a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem
diverge do que a topologia declara, ela aparece como `×1/2` em
amarelo; `doctor` relata o mesmo desvio como uma constatação.

`RST` exibe `-`, não `0`, quando nada contabiliza as reinicializações dessa linha.
O supervisor mantém uma contagem de reinicializações por filho, e um pool não é um
filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que esse valor
não é rastreado. `0` faria "nunca reiniciado" e "não contabilizado"
parecerem idênticos.

`UPTIME` é o tempo de atividade do processo cujo pid a linha exibe —
não o do app. Um filho reiniciado há uma hora em um app que
está ativo há uma semana exibe uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores delimitados do **System** no Console. Um nó nomeado é consultado por meio da malha autenticada. A saída JSON inclui o alvo, o tempo de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para falhas por coletor. O código de saída 1 indica uma leitura desatualizada, indisponível ou parcial, ou um relógio de host muito adiantado. O JSON ainda contém todas as medições bem-sucedidas.

A inicialização de uma stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações reportadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um timeout de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de owner e de guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo do sistema e limites em caso de falha do owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Acompanha logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ------ | ------ |
| `-f, --follow` | Transmite novas entradas |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por regex na mensagem |
| `--file` | Lê de arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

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

Painel interativo de terminal que exibe em tempo real o status por processo, a CPU, a memória RSS
e as contagens de reinicializações. Pressione `q` para sair; rejeita `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de saúde do daemon e das aplicações a partir dos indicadores `titan-health`.
Omita `[app]` para obter o resumo completo do daemon; aceita `--json` e encerra com código diferente de zero
quando o status geral está degradado ou não saudável.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot atual de CPU, memória, latência, contadores de RPC e confirmação de armazenamento
de métricas (`storage.status`). Aceita `--json`.

| Opção | Efeito |
| --- | --- |
| `--local-postgres-waits` | Inspeciona esperas agregadas e contadores de tabela usando o perfil PostgreSQL local do plano de controle |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a saúde reportada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP.
Um processo ativo ou HTTP 200 não pode se sobrepor a uma verificação com falha da aplicação. Sem um
nome de app, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto
o modo legível por humanos quanto o modo JSON encerram com status 1 quando alguma verificação estiver em estado degradado ou não saudável;
a saída JSON mantém as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Analisa contêineres Docker locais e hosts SSH registrados por meio de
`OmnitronDiscovery.scanAll` para revelar processos e contêineres gerenciados pelo Omnitron
que ainda não são rastreados pelo registro. Útil ao adotar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome
do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados.
A contagem deve ser um inteiro seguro positivo. Um pool fixo aceita de 1 até seu
`maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado).
Um pool automático mantém seu tamanho inicial declarado como mínimo e usa seu
máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera os membros em tempo de execução até a reinicialização. Não reescreve a configuração
da aplicação; a reinicialização restaura o tamanho declarado, e o escalonamento automático permanece
ativo. O resultado informa a contagem observada do pool selecionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` retorna a solicitação,
a observação e `lifetime: "until-restart"`. Se uma solicitação enviada sofrer timeout ou
tiver resultado desconhecido, inspecione esse pool antes de tentar novamente.

O owner precisa anunciar `processPoolResize@1`. Um owner mais antigo recusa a solicitação
sem alterar a aplicação. Atualizar apenas o backend não adiciona esse
recurso a um owner em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, relatando problemas com as
evidências que os identificam e o comando para corrigi-los.

O comando lê o banco de dados diretamente, em vez de consultar o daemon,
porque um daemon cujo esquema desapareceu continua respondendo a RPCs
perfeitamente bem.

**O que ele analisa.** O `id` de cada constatação começa com a área de
origem; assim, esta tabela traz a mesma lista usada pela saída:

| Área | O que analisa |
| ---- | ------------- |
| `daemon` | Se responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Apps gerenciados e seus subprocessos, além das portas que reivindicam em comparação com as portas em que respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e saúde de RAID Linux ou NVMe. [Inspecionar um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua saúde, suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, as tabelas de que o daemon precisa, migrações pendentes e se há alguma tabela inchada em vez de apenas grande |
| `build` | Fontes mais recentes que a saída de build, fontes nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição predominando sem que uma única mensagem domine; linhas armazenadas em duplicidade; uma operação sendo tentada novamente sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode ser disparada |
| `metrics` | Se alguma leitura de CPU ou memória está de fato chegando |
| `project` | A configuração de cada projeto registrado, lida do arquivo em vez de obtida do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível de fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca passe em silêncio |

| Opção | Efeito |
| ------ | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando alguma constatação tem severidade `error`, portanto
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
lacuna silenciosa e um resultado limpo são exibidos de forma idêntica, apontando o
operador em direções opostas.

Em `--json`, essa mesma distinção aparece em dois campos:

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
analisado". Um gate que lê apenas `ok` não consegue distinguir uma instalação
saudável de uma instalação não examinada.

As constatações trazem um `id` estável — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual sua verificação teria relatado uma constatação, ou `prefix.*` quando uma verificação
relata vários.

Vale conhecer `project.config-unloadable` antes de precisar
dele: o daemon se recusa a iniciar com uma configuração que não consegue carregar,
em vez de iniciar sem apps; portanto, essa constatação equivale ao que uma falha de
`omnitron up` no diretório desse projeto teria informado. A
verificação lê os arquivos em vez de perguntar ao daemon, porque um
daemon que mantém uma configuração carregada há horas não consegue dizer se o
arquivo foi editado desde então.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos aprofundados de um app — serviços expostos, detalhamento
de memória e solicitações pendentes.

| Opção | Efeito |
| ------ | ------ |
| `--graph` | Renderiza o grafo de dependências de DI ao vivo em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um token e ao seu fecho |
| `--direction <ancestors|descendants|both>` | Direção do fecho (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em um app gerenciado:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando têm formato de JSON; caso contrário,
como strings.

### `omnitron env <app>` {#omnitron-env-app}

Exibe as variáveis de ambiente resolvidas para uma aplicação (após mesclar as substituições de projeto,
stack e por app), com valores secretos ocultados por padrão. Aceita
`--json`.

| Opção | Efeito |
| --- | --- |
| `--reveal` | Exibe valores secretos em texto simples (somente `admin`; chama `OmnitronDaemon.revealEnv` e registra uma entrada na trilha de auditoria) |

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de função e de processo](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os remotos registrados |
| `omnitron remote status <alias>` | Inspeciona as funções em execução, as observações do owner e os processos das aplicações |

## Operações da frota {#fleet-operations}

Agregue dados de todos os remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status de toda a frota |
| `omnitron fleet health` | Saúde de toda a frota |
| `omnitron fleet metrics` | Métricas agregadas de toda a frota |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação de gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, atualidade do lease, época e operações com fencing por destinatário. Suporta `--json` |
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
`~/.omnitron/secrets.enc` é uma fonte legada de migração. Um daemon em execução é o responsável
pelas gravações no cofre. Uma gravação RPC rejeitada nunca recorre à alteração dos seus arquivos.

Omita o valor para digitá-lo sem eco no terminal ou envie-o a partir de uma fonte
segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF final é removido.
Entradas vazias e fontes posicionais/`--stdin` conflitantes são recusadas. Valores
posicionais continuam compatíveis, mas emitem um aviso porque o histórico do shell e os
argumentos do processo podem expô-los. `secret get` imprime deliberadamente o valor; use-o
apenas quando essa saída for intencional.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências limitam
qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend ou argumentos de comando. A criptografia em repouso não elimina a
necessidade de proteger a frase-senha do cofre, os backups de estado e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração pelo
canal SSH stdin do Xec, em vez de embutir credenciais nos argumentos de comando.
O lease de implantação existente continua isolando essas operações com fencing. A configuração do nó
é materializada em arquivos privados (0600) para que as aplicações possam reiniciar de forma independente
do controlador; um administrador desse host pode lê-la. A saída de migração
usa o mascarador comum de diagnósticos, mas as aplicações ainda devem evitar imprimir
os próprios valores secretos. Migrações com falha ou interrompidas não são repetidas
automaticamente: inspecione o registro (ledger) delas antes de decidir se deseja executá-las novamente.

## Implantação {#deployment}

### Implantação e reversão de stack {#stack-deployment-and-rollback}

Implante uma release compilada com `omnitron stack start <project> <stack> --release <id>`.
Retornar a uma release anterior usa esse mesmo fluxo de trabalho com o ID anterior
revisado. A admissão, as verificações de transferência aplicáveis e a prontidão continuam sendo aplicadas. Para uma stack local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para preparação, troca controlada e reversão.

`omnitron deploy app` e `omnitron rollback` são recusas mantidas intencionalmente: eles encerram
com código diferente de zero sem alterar as aplicações. Seu antigo caminho por aplicação podia reiniciar
o código atual, mas não conseguia instalar uma versão solicitada nem restaurar um
artefato anterior. As mutações RPC correspondentes também recusam antes de alterações no banco de dados ou
nos processos. Nenhuma implantação rolling, blue-green ou canary é presumida ao aceitar
um rótulo de estratégia em um registro histórico.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compile um artefato de aplicação sem enviá-lo ou iniciá-lo. Para compilar uma release
com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Mostra os endereços onion de serviços ocultos do Tor para cada contêiner Tor nesta máquina,
ou restringe a um único `[project]` e `[stack]`. Suporta `--json` global.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestrutura {#infrastructure}

Gerencie contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados conforme o `omnitronConfig.infrastructure` de cada aplicação.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Exclui os contêineres pertencentes à configuração independente atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e mostra seus contêineres locais ou observações remotas por nó. [Lendo o inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualiza os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma única vez. O comando retorna o status de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco de dados selecionado. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Com `--stack`, revisa (`--dry-run`), executa (`--review` + `--request-id` após parar as aplicações com `--keep-infrastructure`) ou inspeciona (`--status`) migrações por meio do proprietário registrado da stack (`OmnitronProject`). Sem `--stack` em um ecossistema independente, executa os scripts `pnpm run migrate` do workspace na ordem de dependência. Consulte [Migrações de banco de dados](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recria os contêineres pertencentes à configuração usando seus volumes existentes. |

Mutações diretas de infraestrutura exigem uma instalação independente. Para projetos que declaram stacks nomeadas, use o ciclo de vida do projeto e da stack para provisionar ou excluir contêineres. Um nó integrado requer admissão pelo protocolo de ciclo de vida do cluster. Operações diretas em contêineres verificam a propriedade e usam o ID do Docker observado antes da exclusão.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Verifica offline uma definição JSON e seu grafo de dependências. |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão analisada sem sobrescrever edições concorrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a envia para execução |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspeciona etapas, tentativas, status e, opcionalmente, a saída retida |
| `omnitron pipeline cancel <runId>` | Solicita o cancelamento e aguarda a conclusão da execução vinculada |

Todos os métodos RPC de pipeline exigem `admin`. Os parâmetros são dados, não substituições no código-fonte. Execuções com falha, canceladas e interrompidas produzem um código de saída diferente de zero no comando de status. Consulte [Automação Xec](./automation.md) para definições, limites e comportamento de recuperação.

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
| `omnitron backup unschedule <target>` | Exclui um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`, configure uma
[exclusão agendada de banco de dados](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica os
bancos de dados disponíveis apenas para backup manual. Sua saída JSON inclui os valores carregados de
`scheduledDatabaseExclusions` e o campo `excludedDatabases` de cada execução. Um comando manual
`omnitron backup create catalog/dev/cache` continua capturando o banco de dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura mantida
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

A criação e a restauração exigem um administrador. Os clientes da CLI e do Console compartilham o
contrato Netron `OmnitronBackups`; `createArtifactBackup` aceita
`{ project, stack, kind: 'storage-objects', bucket }` ou
`{ project, stack, kind: 'tor-keys' }`.

Uma execução `full` relata cada destino de forma independente, incluindo inventários de buckets
não declarados e falhas. Ela abrange os recursos provisionados no daemon receptor;
não entra em contato automaticamente com daemons remotos. O inventário de buckets MinIO vem
dos `buckets` declarados na stack. A captura explícita de artefato pode indicar outro
bucket nesse mesmo serviço provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline de backup compartilhado com concorrência limitada.
Cada operação possui um diretório privado de credenciais; as credenciais não aparecem nos
argumentos de comando do host. Um snapshot é publicado somente após a transferência e a validação do arquivo
de backup. Mudanças no inventário durante a cópia, nomes de objetos não suportados e nomes
que colidem em um sistema de arquivos portátil causam uma falha explícita.

Esses arquivos de backup de objetos preservam os bytes atuais, não o histórico de versões do S3, as políticas,
os metadados de objeto ou as tags. Uma execução completa (`full`) não é um snapshot atômico entre serviços.
Coloque os gravadores em repouso quando a consistência da aplicação for necessária. A restauração substitui as
chaves presentes no arquivo de backup, mantém as outras chaves intactas e exige um bucket existente. Se a restauração
for interrompida, reconcilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo de staging privado e um único prazo para o processo local,
a compactação, a gravação em arquivo e a publicação. O orçamento padrão de transferência de banco de dados é de
30 minutos por dump ou restauração. Configure-o em cada daemon, conforme descrito na
[política de backup de banco de dados](./configuration.md#database-backup-policy). O destino
é criado de modo exclusivo; um arquivo existente nunca é substituído. O conteúdo do arquivo e
o diretório que o contém são sincronizados antes que uma publicação bem-sucedida seja confirmada. Se a publicação
ou a indexação não puderem ser confirmadas, um destino completo é mantido e o erro
indica o arquivo e a incerteza. Inspecione esse caminho e o índice de backups antes de
repetir a operação.

Os registros históricos `.meta.json` são excluídos somente depois que o índice SQLite
confirma de forma durável a mesma identidade e os mesmos metadados. Um erro de banco de dados, um registro conflitante ou uma
falha na exclusão do arquivo mantém a origem para uma nova tentativa posterior. Isso protege o índice,
mas não verifica se um arquivo de backup consegue restaurar os dados da aplicação.

Requisições com falha, capturas parciais e uma execução de captura vazia retornam um código de
saída diferente de zero na CLI. As alterações de restauração e de agendamento exigem uma confirmação positiva.
Os comandos de leitura distinguem dados de diagnóstico ausentes de um índice vazio e continuam
exibindo as stacks não cobertas quando não há backups nem agendamentos. Uma execução agendada
que falhou anteriormente permanece como um aviso em uma consulta de status que, fora isso, foi bem-sucedida.

`omnitron backup schedules` relata o orçamento efetivo de transferência de banco de dados ao lado
dos agendamentos e de seus últimos resultados; `--json` retorna os mesmos dados de diagnóstico.
Um orçamento expirado é uma operação com falha, nunca um backup parcial bem-sucedido.
As restaurações do PostgreSQL ignoram arquivos pessoais de inicialização do `psql` e param no primeiro erro
SQL. Nem um erro SQL nem um timeout revertem instruções já aplicadas ao
destino: a restauração não é uma transação única. Mantenha os gravadores parados e
inspecione o destino antes de decidir se deve restaurar novamente ou recuperar
de outra forma.

O encerramento de um cliente Docker local não prova que seu comando dentro do contêiner foi
interrompido. O pipeline relata a limpeza não resolvida em vez de declarar o encerramento.
O orçamento de banco de dados se aplica a cada dump ou restauração do PostgreSQL neste daemon;
as transferências S3 e os arquivos de backup Tor têm limites separados. Substituições por banco de dados e
encerramento verificado de exec dentro do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o
contrato de operações `OmnitronBackups` existente. Eles usam os mesmos recibos que o controlador;
não há um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não concluídas. Com um UUID completo, ele
lê essa tentativa, incluindo seu histórico terminal. A inspeção é somente leitura.
O cancelamento e a reconciliação exigem um administrador e a revisão exata
que foi inspecionada. Uma revisão desatualizada falha sem buscar uma mais recente nem
repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou uma restauração.
`cancel` pede ao proprietário que interrompa essa tentativa e aguarda sua confirmação com prazo limitado.
Uma reconciliação bem-sucedida pode retornar um backup **com falha**: isso significa que a interrupção da
execução foi confirmada, e não que um arquivo de backup foi criado. Um resultado não concluído ou desconhecido
retorna um código de saída diferente de zero e `BACKUP_OUTCOME_UNCONFIRMED`, com o recibo completo
no erro JSON. Uma tentativa não revisada mantém sua reivindicação do recurso. Nenhum dos dois comandos promove
um arquivo de backup incompleto nem inventa um ID de contêiner quando sua criação não foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados expirada carrega o
código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir. Um recibo `failed`
confirma que a execução terminou. Um recibo `unknown` significa que o prazo
expirou e que a execução ainda precisa de reconciliação. O UUID dessa operação vincula o
recibo ao diagnóstico do daemon com a fase de transferência e a contagem de bytes
do arquivo de backup. Em compilações anteriores, consulte o erro do daemon ou a execução agendada correspondente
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

O comando registra o ator autenticado, o motivo, o timestamp e a revisão
analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo de backup certificado. Arquivos de backup existentes e arquivos de staging não resolvidos
permanecem intactos. O antigo ID de operação não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto a restauração e outros efeitos nesse recurso permanecem bloqueados
até que a reconciliação nativa confirme que a execução antiga parou ou está ausente.
O controlador recusa a revisão enquanto ainda detém a tentativa ou está preparando uma
transferência de runtime. `backup operations` continua exibindo tentativas desconhecidas revisadas.

Um código de saída zero confirma apenas que a revisão foi efetivada. Após uma resposta
interrompida, inspecione o recibo original em vez de repetir a decisão com uma
revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de operações.
Ele exige que todos os serviços gerenciados sejam interrompidos pelo ciclo de vida normal, o
desligamento limpo do proprietário registrado e evidência nativa de processo, além de um runtime selecionado
que suporte a revisão de backups. O comando **não** interrompe os serviços por conta própria. Prepare
a janela de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Depois que uma revisão é registrada, a seleção de runtime, a substituição do backend e a recuperação
recusam um controlador que não consiga preservar seu histórico e sua restrição de restauração.
O rollback deve manter um backend compatível, mesmo que as versões da aplicação ou o
proprietário da execução retornem às suas versões anteriores. Trata-se de uma decisão de admissão,
não de um reparo do recibo de execução ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são executados enquanto o daemon está inativo.
Capturas ativas, restaurações e retenção agendada bloqueiam a transferência do backend. A preparação
pausa a admissão de agendamentos e uma transferência abortada reativa os agendamentos persistidos.

O Omnitron 0.4.9 também aplica isolamento (fencing) às operações explícitas `OmnitronBackups.deleteBackup`.
A exclusão de arquivos de backup é assíncrona, de modo que apagar arquivos grandes não interrompe
RPCs nem heartbeats. A restauração e a exclusão de um mesmo arquivo de backup são serializadas; arquivos de backup
independentes permanecem independentes. Uma exclusão é confirmada somente depois que seus arquivos e
sua entrada no índice são excluídos. Em caso de falha, inspecione o ID relatado antes de tentar novamente:
os arquivos podem já estar ausentes enquanto o índice preserva uma limpeza não concluída.
A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista os pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas ou virtuais para operações de frota e
implantações remotas. Diferentemente de `remote daemons`, os nós são destinos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registrar um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualizar um nó |
| `omnitron node remove <id>` (alias `rm`) | Excluir um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Listar as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecionar métricas históricas não verificadas; apenas administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileirar e verificar um [incidente de teste marcado](./observability.md#alert-drill) a partir de um worker inscrito. Exige administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador ainda não possui nenhuma observação. O mesmo comando funciona com controladores mais antigos.

Ferramentas de navegador e CLI que interpretam resultados brutos de verificação de nó podem importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` e os tipos `OmnitronCheck` /
`OmnitronFinding` de `@omnitron-dev/omnitron/node-check`. Isso classifica
todas as observações em `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que timeouts de SSH ou saídas malformadas nunca sejam interpretados incorretamente como `not-installed` ou
`not-running`.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Keep stored key** (manter chave armazenada) para uma chave embutida. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. As chaves embutidas existentes são migradas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara amostras
retidas na origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a prova apenas após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome `after`, `through` e `epoch` desse objeto usando `--after`, `--through` e
`--epoch`. Após uma falha de confirmação, tente novamente o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem precisa suportar o protocolo de reconciliação. Um nó mais antigo sem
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
| `--ssh-secret-stdin` | — | Prompt oculto no terminal ou leitura por pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Com `--ssh-secret-stdin`, um terminal interativo exibe um prompt mascarado: **Enter**
envia a senha ou a frase secreta da chave, e **Ctrl+C** cancela sem alterar o nó.
Um pipe é lido até o EOF; um único LF/CRLF final é descartado, enquanto os espaços são preservados.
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
| `omnitron webapp build` | Compilar o bundle React + Vite |
| `omnitron webapp start [-f]` | Iniciar o Console e habilitar a inicialização automática; `-f, --force` substitui explicitamente o contêiner pertencente a esta instância |
| `omnitron webapp stop` | Parar o Console desta instância e desabilitar a inicialização automática |
| `omnitron webapp status` | Ler o estado do contêiner e o endereço publicado |
| `omnitron webapp open` | Abrir o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 oferece um único ciclo de vida do Console para CLI e daemon. A operação start usa
o socket local de administrador do daemon em execução, bem como suas portas e sua política de
publicação configuradas. As operações status e stop inspecionam o Docker de forma independente, de modo que um backend com falha
não impede a parada do seu Console. Uma atualização de runtime revisada e ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos suportam o `--json` global. A saída de build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada, e o start informa os valores observados de
`running`, `healthy`, `port`, `url` e `autoStart`; já o stop informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não existia configuração salva do daemon para
atualizar. A operação open espera pelo inicializador do navegador do sistema e informa `browserOpened`
e se precisou iniciar o Console primeiro.

Erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, quando o daemon
está ausente), `"unknown"` (a operação no contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado "applied"
não é um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


## Base de conhecimento (MCP) {#knowledge-base-mcp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron kb mcp` | Iniciar o servidor stdio MCP para assistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexar a base de conhecimento |
| `omnitron kb status` | Integridade e estatísticas do índice da base de conhecimento |
| `omnitron kb query <question>` | Testar uma consulta na base de conhecimento |

## Códigos de saída {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Sucesso |
| `1`  | Falha geral (erro de RPC, erro de configuração etc.) |
| `2`  | Daemon inacessível |
| `3`  | Falha de autorização |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — envie a saída por pipe para o jq em qualquer
  verificação automatizável por script.
- **`omnitron logs my-app -f --grep error`** — restrinja o acompanhamento a um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas no argumento.
- **`omnitron status` antes de `up`** — verificar o que já está em
  execução evita uma inicialização dupla acidental.
- **`omnitron --json`** em fluxos de trabalho de agentes — nunca analise a
  saída estilizada; ela não é estável.

## Releases {#releases}

`omnitron release` compila e verifica artefatos a partir de commits do projeto e do
runtime. Consulte [Releases e verificação](./releases.md) para comandos de compilação, atestação,
transferência do armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para consultar os estados atuais das stacks, a
acessibilidade dos nós e as contagens de aplicações ao lado de suas últimas implantações registradas.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não informada; ela não deve ser tratada como
"nada implantado". `release list` e `show` descrevem os artefatos do controlador
e o histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente
leitura dos arquivos retidos, do bootstrap e da compilação de framework informada de cada
stack. Ele não reinicia aplicações nem altera suas evidências de inicialização. O
SHA-256 e a contagem de bytes do arquivo identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos verificados de inicialização e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não prova de todo o código instalado ou carregado.
A operação está disponível para leitores e é limitada por restrições de nós, arquivos e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` exige o ID da conta. O projeto fornece seu modelo de funções e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com prazo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação informada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits do catálogo, arquiteturas, versões do Node e digests. Suporta `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano depois que todos os nós forem qualificados. `--wait` acompanha a qualificação ou ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id>` | Verifica um resultado incerto comparando-o com as evidências atuais do nó. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões retidas. Uma árvore de trabalho com alterações não confirmadas exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera em par uma senha RPC e um valor de autenticação do bitcoind. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona os serviços do host remoto sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista as alterações do plano de controle, da mais recente para a mais antiga. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` faz uma prévia da exclusão em transações revertidas
e `--leftovers apply` solicita a exclusão efetivada (com commit). Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos do plano de frota expõem as `backupOperations` de cada destino. A CLI e o Console
mostram seus IDs, revisões e recursos antes da aplicação do plano. Arquivos concluídos
permanecem disponíveis. Uma tentativa finalizada não precisa de cancelamento; tentativas ativas
alteradas ou novas exigem uma nova revisão. O rollback automático não possui permissão
para cancelar backups iniciados após o planejamento.

## Recuperação de frota e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere uma
ativação de bundle a partir do respectivo recibo. Use o recibo gerado pela
operação relevante; a recuperação não é um novo release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress de propriedade do host independentemente das
stacks de aplicação. `status` lê a geração configurada e a observada; `recover` recupera uma
publicação interrompida. As operações orientadas por manifesto usam a geração esperada
em verificações compare-and-swap, impedindo que um plano desatualizado substitua um estado mais recente do proprietário.
Consulte `omnitron infra ingress --help` para conhecer as operações disponíveis e forneça
o manifesto JSON pertencente ao host e ao proprietário pretendidos.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as
portas reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nos locais de cada rota.
Valide e aplique antes de alterar seus serviços ou montagens estáticas. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Mantenha a geração anterior e a revisão de manutenção do proprietário para
`infra ingress restore`. Libere o tráfego apenas depois que as verificações privadas de prontidão passarem.
Restaurar o ingress altera o roteamento, não os processos nem os dados da aplicação. A manutenção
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

Consulte [Acesso ao Console](./access.md) sobre entrada de senha, paginação de contas e alterações atômicas de papel. Consulte [Workspace SSH](./terminal.md) sobre pins de host verificados de forma independente, propriedade de sessão e desconexão com `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Assinar a inscrição revisada no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar a inscrição pública assinada. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Criar uma conta com senha lida de um prompt oculto ou via stdin |
| `omnitron access role` | Alteração de papel com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revogar as sessões de uma conta |
| `omnitron node ssh-key` | Inspecionar ou confiar explicitamente na impressão digital de um host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Listar sessões pertencentes a este chamador |
| `omnitron terminal close` | Fechar um terminal próprio |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos aceitam `--json`; mutações verificadas usam um `--version` observado. Para um diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` faz a sondagem do par de nós. Consulte [Workspace de arquivos](./files.md) para conferir flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status da stack inclui um `stopOperation` durável com confirmação por nó.
Uma resposta perdida não é confirmada, e a CLI encerra com falha até que todos os nós obrigatórios
confirmem a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para conferir novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC acionada por
  cada comando da CLI
- [Console](./console.md) — o equivalente em GUI
