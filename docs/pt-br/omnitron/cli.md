---
sidebar_position: 3
id: "pt-br/omnitron/cli"
slug: "/pt-br/docs/omnitron/cli"
title: "Referência da CLI"
description: "Consulte comandos por tarefa, inspecione o que uma revisão autoriza e encontre o guia operacional correspondente."
locale: "pt-br"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Referência da CLI {#cli-reference}

`omnitron <command>` é o binário único. Os comandos de gerenciamento usam Netron RPC
por meio de `~/.omnitron/daemon.sock`. Os comandos locais de build, configuração e migração
são executados no processo da CLI; as migrações de aplicação podem ser executadas sem um
daemon em execução.

Use `omnitron <group> <command> --help` para verificar as opções da sua instalação. Esta página segue a [revisão de origem no índice da API](../reference/api-index.mdx). Alguns comandos exigem um controlador mais recente do que o incluído em um pacote publicado.

## Verificar um nó em execução {#check-a-running-node}

Comece com verificações somente leitura. Substitua `edge` por um nome da lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| O que você quer saber | Onde verificar |
| --- | --- |
| Qual código emitiu a solicitação? | A versão da CLI pertence à máquina que executa o comando, mesmo em uma solicitação remota. |
| O nó inteiro foi atualizado? | Compare o pacote e o commit do Git em cada linha de backend, owner e guardian. Uma transferência de backend pode deixar os demais papéis em um build anterior. |
| A observação está atualizada? | Verifique **Owner RPC**, a idade da observação e a época do owner antes de interpretar o estado dos processos. |
| Por que um app em execução não tem PID? | Um grupo pode ter vários processos. Amplie o terminal e leia as linhas de processo recuadas para ver seus nomes, estados e PIDs. Um traço indica que nenhum PID foi informado para aquela linha. |
| O app está pronto para atender solicitações? | Use `omnitron stack status <project> <stack>` para confirmar a saúde e a release. Um processo online ainda pode estar aguardando uma dependência. |

Peers mais antigos podem omitir uma versão ou processos filhos. Trate `not reported` como evidência ausente. Para automação, solicite `omnitron --json remote status edge` e inspecione os papéis e as gerações de aplicação retornados.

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

**Por que aguardar duas vezes?** Uma substituição pode entrar online entre duas observações.
A CLI verifica a geração, o PID e a contagem de reinicializações de cada processo, além
das evidências de release, inicialização e infraestrutura. Uma mudança de identidade
inicia um novo par de observações. Um tempo limite esgotado mantém a stack intacta.

Se um pré-requisito estiver ausente, [inspecione as alterações planejadas](#stack-management)
antes de decidir iniciar. Em uma transferência remota, compare a operação
com o [registro de implantação](#trace-a-deployment). Você também pode
[verificar o mesmo escopo no Console](./console.md#workspace-and-stack-scope).

## Opções globais {#global-options}

| Opção / Variável de ambiente              | Efeito                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legível por máquina; suprime spinners e estilização |
| `--version`                               | Exibe a versão da CLI                                  |
| `--help`                                  | Ajuda por comando                                      |

Os comandos que suportam `--json` retornam um único resultado `{ "ok": true, "data": ... }`
na stdout; os erros usam `{ "ok": false, "error": ... }` na stderr. A saída legível por máquina
é um contrato explícito de ação. Os comandos sem suporte rejeitam a flag **antes
de carregar ou executar sua ação**, com status de saída `2`, código
`JSON_OUTPUT_UNSUPPORTED` e `outcome: "not-started"`; eles não realizam a
operação para só depois reclamar da saída. Isso também se aplica a
`OMNITRON_OUTPUT=json`, comandos aninhados e aliases.

Um comando JSON declarado que retorna sem um resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` e `outcome: "unknown"`. A operação pode ter
sido concluída: inspecione o estado antes de tentar novamente. Os comandos finitos validam sua saída
e esvaziam stdout e stderr antes de encerrar, para que exportações grandes de logs permaneçam completas
quando enviadas por pipe para outro processo. Verifique tanto o resultado JSON quanto o status de saída.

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
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo de vida de apps** | `start`, `stop`, `restart`, `reload` |
| **Informações** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitoramento** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalonamento** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de banco de dados** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Frota** | `fleet status`, `fleet health`, `fleet metrics`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparação de gateway](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` captura explicitamente as declarações de
dependência de inicialização no SQLite privado sem iniciar as aplicações. O comando exige
permissão de administrador, usa processos leitores separados com limites e retorna falhas por aplicação,
preservando os últimos metadados bem-sucedidos. As leituras do grafo permanecem disponíveis para visualizadores.
Atualize após rebuilds da aplicação ou de dependências; inspecione os horários de origem/captura e
os avisos de cobertura com `project topology` ou `topology show`.

Use `omnitron topology refresh <project> <stack> --release <id>` para ler as
declarações de uma release candidata preparada para uma stack local com propriedade independente.
O administrador pode capturá-las enquanto a release anterior está em execução. Consulte
[preparação local de releases](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lê o posicionamento configurado, desejado e observado.
`export` grava JSON portável; `draft <project> <stack> <file>` salva um rascunho protegido
por revisão; `plan` o valida; `apply <project> <stack> <plan-id>` aceita esse destino.
A aceitação não altera a configuração executável nem executa uma migração.
Consulte [revisão, permissões e limites de topologia](./topology.md).

## Migrações de banco de dados {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
padrão. `--config` seleciona uma configuração; `--daemon` seleciona explicitamente o
banco de dados do daemon. `up --dry-run` exibe uma prévia, `up --to NAME` seleciona um prefixo e
`down --steps N` reverte um sufixo. `verify` encerra com código 2 quando a integridade é
desconhecida ou divergente. Os comandos diretos `up` e `down` exigem uma instalação independente. Para alterar o esquema de um controlador em cluster, use o fluxo revisado de esquema de backend. Consulte [configuração e recuperação de migrações](./migrations.md).

## Substituição do backend {#backend-replacement}

`backend status --json` informa se o daemon em execução oferece suporte à
execução residente. `backend upgrade <sealed-dist> --check` valida um candidato e
um artefato de rollback. Sem `--check`, substitui apenas um backend em modo residente.
`backend abort <checkpoint>` cancela a preparação antes da desativação;
`backend recover <checkpoint>` se recusa a interromper um backend ativo não relacionado; ele pode reconciliar um sucessor verificado quando a publicação da seleção de inicialização foi interrompida.

`omnitron backend install <sealed-runtime>` copia uma versão verificada para o armazenamento permanente sem ativá-la. `omnitron backend installation --json` informa sua seleção de inicialização e qualquer ativação inacabada. `omnitron backend select <sha256>` seleciona uma versão instalada somente enquanto o backend e o proprietário de execução estiverem parados. Instalações em execução usam `backend upgrade`, que confirma a seleção após atingir prontidão e preserva o rollback. O inicializador estável fica em `$OMNITRON_HOME/runtime/bin/omnitron`.

O inicializador acompanha a CLI selecionada enquanto mantém o bootstrap de gerenciamento separado para recuperação. Se uma atualização anterior tiver deixado o inicializador em uma versão mais antiga, execute `omnitron backend launcher --json` com a CLI atual. Isso verifica o runtime instalado selecionado e atualiza atomicamente o inicializador sob o bloqueio de instalação. O comando não seleciona outro backend nem reinicia serviços ou aplicações, e recusa uma ativação inacabada. Chamadas rotineiras de ajuda e versão leem a seleção privada sem repetir a admissão completa dos artefatos do backend; inicializações e transições do backend continuam verificando o runtime selado completo.

Antes de agendar uma reinicialização do proprietário, instale o candidato e, em seguida, execute sua CLI apontando para a instância.

```sh
omnitron --json backend select <installed-sha256> --check
```

O resultado identifica as versões atual e proposta e o escopo da migração. Você pode executar essa verificação enquanto as aplicações estão online. A seleção repete as verificações sob o bloqueio de instalação depois que o backend e o proprietário forem parados. Um worker supervisionado de forma independente com a coordenação de cluster desabilitada compara seu registro completo de migrações SQLite nas duas versões. Controladores, workers registrados e instalações sem um papel gerenciado comprovado comparam ambos os registros. Migrações de worker alteradas exigem uma transição de dados separada. Uma verificação bem-sucedida de seleção a frio não estabelece compatibilidade com o proprietário em execução. Use `backend upgrade --check` para essa decisão.

A revisão a quente do backend exige `backendHandoffReviewProtocol: 1` no controlador
e no guardian. `backend upgrade <sealed-dist> --check --json` informa o controlador
revisado, o digest da configuração e as tentativas exatas de backup. A aplicação pode cancelar
apenas essas tentativas pertencentes à instância por meio de suas revisões de journal. O candidato ainda
valida o checkpoint congelado antes da desativação; a revisão não publica um
certificado de recuperação. Resultados desconhecidos e novas tentativas de backup bloqueiam a transição.
Uma atualização avulsa realiza uma nova admissão nesse mesmo comando; um `--check` separado
é apenas uma inspeção, não uma aprovação persistente. Planos de frota e de local-sync mantêm sua
autoridade revisada entre chamadas.

Para serviços independentes com suporte, `omnitron backend guardian prepare <sealed-runtime>` registra um plano de transição privado. `omnitron backend guardian apply <plan>` aplica ou retoma esse plano mantendo o proprietário de execução e os processos das aplicações. A versão existente do backend é restaurada sob o guardian atualizado.

`omnitron backend schema prepare <sealed-runtime>` lê o banco de dados mestre e salva um plano para adições compatíveis explicitamente revisadas. `omnitron backend schema apply <plan>` aplica ou retoma esse plano sob o bloqueio compartilhado de migração. Após um rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula a mesma expansão já aplicada a um candidato corrigido, verificando os runtimes originais e o histórico exato do banco de dados. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige exatamente esse plano aplicado para uma atualização ou rollback entre suas duas versões seladas. Pontes legadas, definições alteradas, bancos de dados externos e transições de esquema locais de nó são recusados.

**A partir do Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite uma seleção a frio após uma expansão mestre já aplicada. Ele verifica o recibo privado publicado, as versões seladas originais, o banco de dados real e o histórico completo de migrações. Um candidato posterior deve ter exatamente a mesma árvore de migrações mestre e de nó que o destino do plano. O comando apenas inspeciona o banco de dados; ele não aplica migrações nem aprova uma nova expansão. A seleção efetiva ainda exige que o backend e o proprietário estejam parados. `--check` também executa a revisão comum de infraestrutura e pode recusar a operação enquanto outra permanecer sem resolução.

Use a CLI do candidato para `backend upgrade --check`. Ela verifica os contratos de ciclo de vida declarados pelo proprietário antes de drenar ou delegar; um proprietário incompatível exige uma transição planejada do proprietário. `backend status --json` inclui `execution.ownerCapabilities` quando o backend os informa.

### Recuperação após uma falha do proprietário de execução {#recover-after-an-execution-owner-crash}

Uma saída não limpa do proprietário pode deixar processos de aplicação ativos. Um novo proprietário não consegue
adotar seus handles nativos de processo, e a inicialização comum recusa um recibo
não limpo do mesmo boot. Preserve as evidências da falha e prepare uma drenagem
e um rollback específicos do nó antes de parar as aplicações remanescentes.

No macOS com launchd, ou no Linux com serviços de sistema do systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` sela um plano privado de
recuperação. Forneça todos os
PIDs registrados antes da falha de aplicações, workers e descendentes em uma lista separada
por vírgulas, incluindo processos que não são Node. O plano vincula os tempos de vida dos processos, o boot
do host, os serviços configurados, o journal do controlador e o recibo não limpo do proprietário. O Linux
também registra os cgroups configurados; o macOS registra o domínio do launchd, a sessão nativa de
boot, os descendentes observados e seus grupos de processos retidos. O comando
grava apenas registros privados de plano/selo; ele não abre o SQLite, não para serviços nem
envia sinais às aplicações. Planos alterados ou legados sem selo exigem uma nova preparação.

Após a drenagem aprovada separadamente, `omnitron backend owner-reconcile acknowledge
<absolute-plan>` exige que as antigas identidades do proprietário estejam encerradas, ambos os serviços
configurados parados, os grupos de propriedade observados vazios, todos os tempos de vida registrados finalizados
e os sockets de execução ausentes no kernel. Observações desconhecidas ou incompletas, ou
alterações na configuração, no journal, na sessão de boot ou no plano, recusam a recuperação. Apenas um socket
obsoleto comprovadamente pertencente ao proprietário pode ser removido. O recibo não limpo original é arquivado; ele
nunca é alterado para alegar um desligamento limpo.

No macOS, essa prova abrange as identidades fornecidas, os descendentes observados e os
grupos de processos retidos. Usuários comuns do launchd não dispõem de um isolamento equivalente a
cgroup: um processo já desanexado e reatribuído a outro processo pai que nunca foi registrado nesse
conjunto não pode ser descoberto de forma confiável. Inclua descendentes registrados de forma independente
e audite a drenagem; não trate uma busca vazia por nome de processo como evidência.
As observações nativas de `ps`, `launchctl`, `sysctl` e `lsof` precisam todas ser bem-sucedidas.

A barreira de boot do macOS usa `kern.bootsessionuuid`, compartilhada com a inspeção
do tempo de vida dos processos. O texto histórico de `kern.boottime` pode sofrer variação enquanto o mesmo kernel continua
em execução; um carimbo de data/hora alterado nunca comprova uma reinicialização. Um recibo legado sujo exige
reconciliação explícita mesmo quando seu texto for diferente. Um novo plano vincula o
UUID atual enquanto preserva o recibo original completo e seu hash. Planos antigos baseados
no texto de tempo de boot devem ser preparados novamente. Recibos legados genuinamente limpos permanecem
elegíveis para a inicialização normal. Identidades legadas ou malformadas do gravador de logs permanecem
não confirmadas enquanto seu PID estiver ativo; os diagnósticos explicam a incerteza e a
recuperação só prossegue depois que o encerramento nativo for confirmado.

Um proprietário substituto compatível consome a confirmação uma única vez sob um bloqueio
de kernel antes de iniciar as aplicações. O Linux usa `flock`; o macOS usa sua primitiva nativa
`lockf`. O Node mantém o descritor de arquivo bloqueado após a saída do auxiliar; a finalização do
processo libera o bloqueio sem excluir um arquivo de bloqueio nem confiar em um PID obsoleto. Um registro
durável de consumo também impede a repetição quando a publicação final da confirmação falha.
Esses registros privados protegem contra condições de corrida acidentais e recuperação interrompida;
eles não constituem atestados contra outro processo com o mesmo UID no sistema de arquivos.

Uma inicialização com falha exige um novo plano e novas evidências nativas. Um runtime mais antigo
sem esse contrato de recuperação só pode ser restaurado depois que um substituto tiver
concluído um desligamento genuinamente limpo. Não prometa um rollback incondicional para o binário antigo
após outra falha do proprietário. A adoção automática de processos órfãos não está
implementada.

Consulte [requisitos, primeira transição e recuperação](./backend-handoff.md).

## Atualizações do runtime local {#local-runtime-updates}

`omnitron runtime` é responsável pela verificação de artefatos nativos. `omnitron runtime update`
é responsável por uma transição revisada da supervisão local, do Console e das stacks registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica os arquivos selados, links, bits de execução e compatibilidade do host sem executar o candidato |
| `omnitron runtime update prepare <runtime>` | Instala o candidato verificado e registra a instalação atual, as seleções de stack, a infraestrutura e o plano de recuperação |
| `omnitron runtime update apply <digest>` | Verifica novamente e aplica esse plano SHA-256 exato uma única vez |
| `omnitron runtime update status [digest]` | Lê o recibo durável offline. Informar um digest também verifica o candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Aceita um candidato em execução totalmente observado sem parar, iniciar ou repetir uma operação |
| `omnitron runtime update recover <digest>` | Libera a admissão interrompida antes do desligamento, ou restaura e inspeciona a instalação anterior após uma transição de processo |

Para acompanhar o progresso durante uma atualização local, execute `omnitron runtime update status`.
Agentes podem usar `omnitron --json runtime update status --journal`
para ler o recibo mesmo enquanto o daemon estiver fora do ar ou o candidato estiver indisponível.
`receipt.phaseEnteredAt` registra o primeiro instante em que o atualizador entrou em cada fase.
Para obter um caminho executável verificado, solicite `omnitron --json runtime update status <digest>`.

Execute o Xec a partir de um checkout limpo do Omnitron para preparar a atualização.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise o escopo retornado, as condições de prontidão e as limitações de recuperação antes
de aplicá-la. `pnpm exec xec update local-sync --review <digest>` realiza a
transição e pode reiniciar as aplicações listadas. Inspecione
`pnpm exec xec update local-sync --status` após uma resposta interrompida; não
repita uma operação incerta. Se o candidato já estiver servindo o estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
A restauração usa `pnpm exec xec update local-sync --review <digest> --rollback`.
O diretório de cache deve ser privado ao usuário atual. O Xec reutiliza um runtime
verificado para o mesmo commit e produtor Node nativo; um checkout alterado requer
uma nova preparação. No checkout de desenvolvimento, ele também descobre o build
de release local concluído para aquele commit, plataforma, arquitetura e versão do Node exatos.
Os bytes são verificados localmente antes do uso, sem outro build, cópia de arquivo compactado ou
solicitação de CI. Um artefato selecionado inválido falha na verificação em vez de
recorrer silenciosamente a um build diferente. A preparação não ativa o runtime.

**A partir do Omnitron 0.4.13:** a preparação do host retém a prova de sistema de arquivos
local ao processo do destino verificado. A reutilização verifica a identidade, as permissões,
a propriedade e o horário de alteração de cada entrada sem reler o mesmo conteúdo. Um arquivo,
link ou manifesto alterado invalida essa prova; restaurar os bytes antigos não pode reativá-la.
Um novo processo ou uma cópia distinta faz a verificação de forma independente. Um caminho
serializado e um SHA-256 nunca autorizam pular a verificação.

O empacotamento copia até quatro pacotes independentes simultaneamente. A instalação sincroniza
em disco até 16 arquivos regulares simultaneamente e, em seguida, os diretórios após seus descendentes. Cada
fase aguarda a E/S admitida antes de retornar uma falha, e a instalação
publica somente após o sucesso da verificação e da durabilidade. Esses limites reduzem
o trabalho serial sem alterar a admissão de backup, de estado ativo ou de rollback.

Em builds do repositório Omnitron que contêm `1ffcb13c`, `local-stage` retorna o
recibo de instalação assim que o runtime selado é instalado. `local-sync`
retorna o plano preparado para revisão. Um processo separado recupera o diretório
de build temporário. Mantenha o mesmo `OMNITRON_DEV_CACHE` ao inspecionar a limpeza.

Execute `pnpm exec xec update local-cleanup --status` para ver cada workspace
registrado, sua última tentativa de remoção e qualquer erro. Após uma interrupção, execute
`pnpm exec xec update local-cleanup` para retomar. O worker verifica a identidade do diretório
e o bloqueio de build antes da remoção. O runtime instalado e o recibo de atualização
permanecem disponíveis durante toda a limpeza.

A preparação é somente leitura em relação ao trabalho em execução. Seu plano indica exatamente
as tentativas de backup de propriedade local que a aplicação da atualização pode cancelar. Restaurações,
resultados desconhecidos e operações sem propriedade local confirmada continuam bloqueando
a admissão; eles nunca são tratados como cancelamento bem-sucedido.

A integridade da aplicação preparada permanece como o patamar mínimo de aceitação até a verificação
final. Em `apply`, uma integridade pior é recusada antes da admissão ou de alterações de
processo; o plano revisado não é substituído por uma linha de base mais fraca. Uma melhoria
por si só preserva o digest. Outras alterações, incluindo geração da aplicação,
configuração, papéis e infraestrutura, continuam exigindo as verificações existentes.
Isso não torna uma rotação de worker compatível com um plano anterior. Consulte
[limites de implementação e ativação](./backend-handoff.md#choose-the-update-mechanism).

O snapshot privado de reinicialização retém seu digest de integridade completo. A comparação da
intenção de reinicialização exclui apenas os timestamps `loadedAt` do projeto, portanto recarregar
definições idênticas não invalida um plano. Configuração, ordem de inicialização, ambiente,
seleções de release e identidades do proprietário/inventário permanecem vinculados.

A aceitação final observa papéis, aplicações, integridade, monitoramentos de código-fonte, definições
de inicialização retidas, o Console e os contêineres nativos sob um único prazo de 15 minutos.
Uma observação explicitamente pendente de inicialização ou prontidão pode se estabilizar dentro desse
orçamento de tempo. Intenção alterada ou propriedade externa recusa imediatamente. Uma leitura perdida ou
observação expirada registra `recovery-required` sem desativar automaticamente um
candidato possivelmente íntegro. Inspecione o recibo e reconcilie o estado completo
em execução, ou solicite a recuperação; nenhuma das duas operações repete uma inicialização incerta.

Uma CLI compilada com `af43c7e3` informa o orçamento de tempo expirado em `details.timeoutMs`.
Quando um subsistema forneceu uma observação pendente, `details.lastObservation`
identifica sua etapa, motivo e qualquer PID informado. O mesmo motivo aparece em
`receipt.error` quando você inspeciona a atualização offline. Uma observação `console`
pode identificar uma publicação pendente do Console. Uma observação `applications` pode
indicar a aplicação que está aguardando uma nova geração de processo.

Aplicar o digest revisado primeiro registra `draining`. Em builds que contêm
`d52ccdde`, um plano com `consolePublication` aloca o novo contêiner nginx
enquanto o Console e as aplicações atuais estão em execução. Seu ID nativo, porta,
configuração e build montado devem corresponder ao plano. O recibo registra quando
a alocação começou e terminou em `consoleAllocation.target`. Assim que o Console
antigo libera seu endereço, o controlador inicia esse mesmo contêiner e lê
seu carimbo de build via HTTP. Uma resposta perdida do Docker é reconciliada com base no ID registrado.

Em uma instância macOS executando `d52ccdde`, o launchd pode terminar de parar o serviço
enquanto seu contêiner nginx original ainda detém o nome e a porta do Console. Nesse
caso, a atualização informa `The canonical Console belongs to another allocation` e retém
a inicialização das aplicações. O mesmo erro pode bloquear a recuperação
nesse build. Inspecione o ID original em `plan.consolePublication.containerId`,
o recibo de alocação e o build servido via HTTP antes de agendar a
recuperação assistida pelo operador. Preserve o contêiner existente e sua configuração
até que a identidade em execução tenha sido estabelecida.

O coordenador compilado com `d1068168` verifica qual contêiner detém o
nome público após o desligamento supervisionado. Ele libera o predecessor revisado
pelo seu ID completo do Docker antes de iniciar o controlador selecionado. Se o Docker perder
a resposta, a recuperação observa esse ID usando o mesmo recibo de desativação. Um
contêiner diferente com o nome público bloqueia a operação. Verificar novamente uma alocação
pronta preserva o instante em que ela ficou pronta pela primeira vez.

Na admissão, o controlador pausa novos backups e pode cancelar as tentativas não
concluídas listadas no plano. Uma tentativa já concluída é observada sem
repeti-la. Em seguida, o controlador
exige um novo certificado de recuperação e a intenção de reinicialização inalterada
antes de parar qualquer processo. Uma nova tentativa de backup ou revisão ativa alterada
exige uma nova revisão. O controlador em execução anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admissão.

A pausa sobrevive à substituição do backend: o novo controlador lê o mesmo recibo
nativo de atualização antes de restaurar os agendamentos e admitir efeitos de backup. Os
agendamentos salvos são retomados após `accepted`, `rolled-back` ou `aborted` ser persistido, mesmo
que a resposta da CLI tenha sido perdida. Enquanto mantida, um único observador com escopo verifica
novamente o recibo após um segundo. Ele nunca limpa reivindicações de backup desconhecidas nem reescreve os
agendamentos do operador. `omnitron backup schedules` informa a pausa; seu campo JSON
`admission` inclui o digest/fase da atualização ou um motivo `unconfirmed` se
a evidência estiver ausente ou inválida.

Se a admissão falhar antes do desligamento, a atualização libera sua própria pausa e registra
`aborted`; as aplicações continuam sem uma reinicialização de rollback. Uma confirmação de
liberação perdida deixa `draining` no recibo. Recuperar essa fase apenas
libera a admissão do mesmo plano, sem parar nem restaurar aplicações.
`omnitron backend status` continua informando toda a atividade e todos os bloqueadores de recuperação.

O backend de rollback também deve oferecer suporte à inicialização revisada de stacks, a menos que cada stack
já tenha a revisão exata salva de preservação de infraestrutura. Instalar um novo
candidato não adiciona essa capacidade ao runtime anterior. Para uma instalação
mais antiga, primeiro verifique uma transição apenas do backend com
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Após essa transição ser revisada e ativada, prepare `local-sync` novamente.
A etapa apenas do backend preserva o proprietário e as aplicações; o plano local
subsequente cobre a reinicialização deles e retém o backend atualizado para o rollback do proprietário.
Consulte [handoff do backend](./backend-handoff.md) para ver seu escopo e contrato de recuperação.

Verificadores programáticos importam `verifyRuntimeArtifact` ou `inspectRuntimeArtifact`
de `@omnitron-dev/omnitron/runtime-artifact`. Este último retorna uma
verificação `assertUnchanged()` para um snapshot verificado do sistema de arquivos. Um snapshot alterado
invalida a prova; não se trata de uma autorização durável para executar ou ativar.

## Rastrear uma implantação {#trace-a-deployment}

Abra **Projects → Deployments** e selecione a stack de destino. Associe o ID da release e o destinatário à operação que você está acompanhando. Uma transferência concluída confirma apenas a entrega. Verifique a inicialização e a saúde de cada geração antes de fechar a janela.

| Etapa | Comando e evidência |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` grava uma definição de Pipeline para o emissor escolhido e os commits fixados do projeto e do framework. Revise o arquivo de saída antes de salvá-lo. |
| Inspecionar | `omnitron pipeline show <id>` lê uma definição salva, incluindo valores de ambiente. Mantenha a saída privada. Use `omnitron pipeline status <runId>` para uma execução. |
| Verificar a cópia de recuperação | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica a cópia parada do PostgreSQL e do MinIO nos nós registrados. |
| Ensaiar uma migração | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa a execução de verificação física. Em seguida, `omnitron stack rehearse-migrations <project> <stack> <release>` executa o registro de aplicativos revisado nessa cópia privada. |
| Testar um retorno após gravações | `omnitron stack plan-recovery <project> <stack> <release>` produz uma definição vinculada à release de retorno, ao commit de sonda e ao nó de QA. Sua etapa de QA executa `omnitron pipeline qualify-recovery` com o verificador e a entrada fixados. |
| Verificar a admissão | `omnitron stack check-release <project> <stack> <release>` informa se o destino aceita esta release. Revise seus bloqueadores antes de parar qualquer coisa. |

### Recuperar uma resposta perdida {#recover-a-lost-reply}

Primeiro inspecione a execução original com `omnitron pipeline reconcile <runId>`. A reconciliação lê recibos. Uma resposta ausente, por si só, não indica se o destinatário já agiu.

- Para uma release selecionada, **confirme as gerações em execução** com `omnitron stack confirm-start <project> <stack>`. Informe os valores originais de `--release`, digest `--manifest` e `--node-id`. Isso verifica os aplicativos em execução sem iniciar outra cópia.
- Para uma parada completa, **confirme a operação original** com `omnitron stack confirm-stop <project> <stack>`. Associe `--operation`, `--source-node` e `--source-host` à parada revisada.
- Para uma atualização local interrompida, `omnitron runtime update resume-apps <digest> <project> <stack>` exibe uma prévia dos aplicativos ignorados após a falha de um pré-requisito. Verifique a lista proposta antes de informar `--review`.

### Inspecionar uma instalação interrompida {#inspect-an-interrupted-installation}

Para um estágio passivo interrompido, use `omnitron fleet rollout inspect-stage-fence <node>` com um inspetor qualificado. O comando correspondente para o administrador Linux é `omnitron service inspect-stage-fence`. Guarde a observação e verifique as evidências do host e de reinicialização antes de usar `omnitron fleet rollout recover-stage-fence` ou seu equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa um instalador encerrado e seu lease. Encerre apenas o lease revisado na instância registrada. A etapa interna `omnitron fleet retain-bundles` pertence ao fluxo de trabalho gerenciado. Mantenha seu recibo junto à execução.

## Ciclo de vida do daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicie o daemon em segundo plano. Detecta automaticamente
`omnitron.config.ts` no diretório de trabalho atual ou em qualquer
diretório ancestral.

| Opção                        | Efeito                                                            |
| ---------------------------- | ----------------------------------------------------------------- |
| `-c, --config <path>`        | Caminho explícito para `omnitron.config.ts`                       |
| `-p, --project <name>`       | Nome do projeto inicial (padrão: detecção automática pelo CWD)    |
| `-f, --foreground`           | Executa o daemon anexado ao terminal ou ao supervisor             |
| `--no-infra`                 | Ignora o provisionamento da infraestrutura Docker                 |
| `--no-watch`                 | Desativa o monitoramento de arquivos em todo o daemon             |
| `--master`                   | Primeira execução: configura como master em um cluster            |
| `--slave [host:port]`        | Primeira execução: configura como slave; endereço master opcional |
| `--webapp` / `--no-webapp`   | Alterna a inicialização automática da interface do Console        |

A inicialização em primeiro plano devolve o controle ao ciclo de vida do daemon, não ao manipulador de saída da CLI. O processo continua atendendo chamadas RPC após a inicialização; o Titan gerencia seu encerramento. Se o daemon já estiver em execução, outra chamada a `up --foreground` informa esse estado e retorna sem iniciar um segundo controlador.

### `omnitron down` {#omnitron-down}

Encerre o daemon — para graciosamente todos os projetos, stacks e
contêineres de infraestrutura.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecione a disponibilidade de ferramentas, a capacidade configurada do builder, os jobs ativos e na fila e o suporte à publicação em armazenamento compartilhado. Use `--json` em um pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Liste os jobs do controlador, opcionalmente restritos a um único projeto. Use `--json` em um agente ou cliente de CI.

### `omnitron release job` {#omnitron-release-job}

Leia um único job por ID. Use `--follow` para acompanhar as fases até que ele chegue a um estado final.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Cancele o job especificado que esteja na fila ou em execução. Os outros projetos mantêm seus slots.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Verifique a admissão para um projeto, uma stack e um ID de release especificados. Isso usa o mesmo método somente leitura da caixa de diálogo de implantação do Console. O status de saída é diferente de zero em caso de recusa.

### `omnitron ping` {#omnitron-ping}

Verifique se o daemon está ativo. Código de saída `0` = ativo, diferente de zero =
inativo.

### `omnitron kill` {#omnitron-kill}

Force o encerramento do processo do daemon. Use apenas quando `down` não
responder.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registre os processos da plataforma no sistema operacional. No modo residente,
o owner mantém os aplicativos em execução enquanto o guardian independente supervisiona
o backend. No modo acoplado, o daemon também é responsável pelos processos dos aplicativos, de modo que sua
falha pode interrompê-los. A supervisão do sistema operacional e a supervisão dos aplicativos têm
responsabilidades separadas.

| Comando | Efeito |
| ------- | ------ |
| `omnitron service install` | Registra a supervisão do sistema operacional; o modo residente exige backend e owner parados |
| `omnitron service install --prepare` | Prepara definições independentes de serviço de owner/backend sem interromper processos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara uma versão instalada do owner separadamente do guardian/backend selecionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | A conta de serviço Linux dedicada publica seu registro de supervisão verificado e preserva o antecessor. |
| `omnitron service system-pair <action>` | O administrador do host revisa, instala ou inicia o par systemd dedicado. A instalação e a inicialização exigem a revisão exata. |
| `omnitron service uninstall` | Encerra o daemon supervisionado e remove o serviço |
| `omnitron service status` | Indica se o sistema operacional está supervisionando e o que ele relata |

A preparação define, por padrão, ambas as funções para o runtime selado selecionado. `--owner-runtime`
seleciona outro owner já instalado e verificado pelo seu SHA-256 completo. Seu executável
nativo e suas capacidades declaradas devem atender ao backend selecionado. Instale
com o mesmo hash de owner, hash de backend selecionado e escopo de serviço após o encerramento
revisado. Repita `service install --prepare` com os processos parados para revisar diferentes
funções instaladas. O plano salvo ainda deve pertencer à mesma instância, diretório de execução,
escopo e serviços nativos; seu ambiente privado validado é preservado
exatamente, incluindo segredos ausentes no shell atual. Registros salvos inválidos
recusam a preparação. A instalação mantém a correspondência estrita de funções sob a trava de operação
do runtime e exige processos parados e serviços nativos quiescentes; apenas a ausência de
um PID não é suficiente. Ela não para serviços, não escolhe um fallback nem
atualiza automaticamente as capacidades de um owner antigo. Atualizações apenas de backend usam `backend upgrade` e mantêm
o owner atual.

| Plataforma | O que é gravado |
| ---------- | --------------- |
| macOS | LaunchAgent em `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidade de usuário do systemd em `~/.config/systemd/user/omnitron-daemon.service` |

**As reinicializações ocorrem apenas em caso de falha**, então `up` e `down` continuam tendo o mesmo
significado. Um `omnitron down` gracioso sai com código 0 e permanece parado; uma
falha ou um `SIGKILL` encerra de forma anormal e o processo é reiniciado automaticamente
(`KeepAlive={SuccessfulExit:false}` no launchd, `Restart=on-failure`
no systemd). Instalar o serviço não impede você de usar
`down`.

No modo acoplado, o supervisor executa o mesmo `daemon-entry.js` que o `omnitron up`
inicia via fork — um único caminho de código do daemon com dois inicializadores — e esse ponto de
entrada mantém uma proteção de PID de instância única, de modo que os dois nunca podem fazer
bind ao mesmo tempo.

## SDK de desenvolvimento {#development-sdk}

A partir do Omnitron 0.4.9, iniciar ou reiniciar uma aplicação a partir do código-fonte atualiza
seus contextos esbuild existentes antes da inicialização. Uma instalação de pacote reparada é
resolvida novamente mesmo quando os arquivos de código-fonte da aplicação não foram alterados. A CLI e o RPC
informam sucesso apenas para aplicações confirmadas como online; inspecione uma inicialização com falha ou
em andamento antes de tentar novamente.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara o hook pnpm e o lockfile de distribuição do workspace consumidor |
| `omnitron sdk dev [checkout]` | Seleciona um SDK local e o monitora; `--stack <name>` ativa a atualização das aplicações locais monitoradas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila o SDK, inicia uma árvore de trabalho local parada em infraestrutura revisada e continua monitorando. Adicione `--no-watch` para uma execução única. |
| `omnitron sdk status [--stack <name>]` | Verifica importações e exibe a fonte ativa. Para uma stack, compara suas saídas do SDK e as gerações atuais do proprietário com os recibos de atualização registrados. Aceita a opção global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Verifica se a próxima seleção de desenvolvimento precisa de um snapshot de recuperação. Omita `--check` para retê-lo enquanto os consumidores estiverem atendendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeciona uma inicialização registrada do SDK em relação ao proprietário. Omita `--check` para confirmar uma inicialização reconhecida. |
| `omnitron sdk adopt --stack <name> --check` | Com os consumidores parados, revisa os arquivos atuais. `--review <digest>` aceita o estado revisado e mantém a tentativa anterior incerta no histórico. |
| `omnitron sdk registry` | Restaura a instalação congelada do registro |
| `omnitron sdk vendored` | Restaura os arquivos compactados do SDK versionados e verifica a integridade do lockfile, os arquivos instalados e os pacotes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura os bytes retidos do SDK e os vínculos de dependência sem recompilar nem instalar |

Cada comando aceita `--project-dir <path>`. A seleção de desenvolvimento é local à máquina.
O observador executa em primeiro plano no `sdk dev`; salvar a seleção não
cria um observador em segundo plano. Mantenha esse comando em execução ou retome-o após o encerramento.

`recover` exige uma transição retida com propriedade de arquivo verificada e aplicações
de código-fonte paradas. Com `--stack`, também verifica a stack local nomeada. Ele se
recusa a sobrescrever edições não relacionadas ou saídas cuja propriedade não foi registrada
antes de uma compilação ou instalação interrompida. A recuperação restaura bytes e vínculos; ela
não reinicia aplicações nem certifica sua prontidão. Inspecione `sdk status`
e o estado revisado da stack antes de retomar o trabalho.

A partir do Omnitron 0.4.9, `sdk status` também verifica as entradas atuais de compilação do Turbo,
o produtor nativo do Node e os digests de saída. Ele informa uma compilação atualizada apenas
quando coincidem com o checkpoint de compilação salvo. Fontes ou dependências alteradas, uma
compilação incompleta ou um checkpoint mais antigo exigem `sdk dev` para recompilar; a inspeção
nunca instala, compila ou reinicia aplicações.

A observação do SDK usa o Xec Loader para monitorar o sistema de arquivos. A partir do Omnitron 0.4.9, os diretórios monitorados e os arquivos compartilhados seguem o grafo de tarefas do Turbo; as entradas do Turbo decidem se uma alteração exige uma compilação. Declare as entradas de compilação no Turbo, incluindo geradores e configurações compartilhadas. Raízes de monitoramento sem suporte ou sem limite produzem um erro explícito. Salvamentos atômicos são detectados, alterações são agrupadas e edições feitas durante uma compilação são processadas depois. Saídas geradas e dependências instaladas não disparam um ciclo de recompilação. O cancelamento fecha os observadores e aguarda a conclusão da compilação ativa.
Consulte [desenvolvimento local do SDK e implantações de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gerenciamento de projetos {#project-management}

Um *projeto* é um repositório com várias stacks nomeadas. Registre o repositório
uma vez; as configurações em subdiretórios contribuem com stacks para esse proprietário. Consulte
[projetos e stacks](./projects.md) para composição e consolidação segura.

| Comando | Efeito |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra um repositório uma vez |
| `omnitron project configuration list <project>` | Lista as fontes de configuração pertencentes ao projeto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origem; o `--registration` opcional preserva um namespace mais antigo |
| `omnitron project configuration detach <project> <name>` | Restaura uma fonte importada como um registro independente sem reiniciar aplicações |
| `omnitron project topology` (projeto opcional, `--stack <name>`) | Dependências configuradas e avisos de cobertura; aceita a opção global `--json` |
| `omnitron project list` (alias `proj list`) | Lista os projetos registrados |
| `omnitron project remove <name>` | Remove o registro (não exclui arquivos) |
| `omnitron project scan` | Analisa os bootstraps das aplicações e informa seus requisitos de infraestrutura |

Aliases: `omnitron proj` funciona da mesma forma que `omnitron project`.

## Gerenciamento de stacks {#stack-management}

Uma *stack* é um ambiente nomeado dentro de um projeto (valores
típicos: `dev`, `staging`, `prod`). As stacks delimitam implantações e
infraestrutura a um subconjunto das aplicações do projeto.

| Comando | Efeito |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todas as stacks de todos os projetos (filtre com `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Cria uma nova stack (`-t, --type local\|remote\|cluster`, padrão `local`; `-a, --apps` nomes separados por vírgula ou `all`, padrão `all`) |
| `omnitron stack delete <project> <stack>` | Remove uma stack |
| `omnitron stack status <project> <stack>` | Status por aplicação dentro da stack |
| `omnitron stack progress <project> [stack]` | Última observação de transferência remota por stack, nó e aplicação, incluindo o ID da operação e qualquer ID de release |
| `omnitron stack diagnose <project> <stack>` | Verificações de pré-requisitos somente leitura e alterações planejadas antes da inicialização |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Pré-visualização ou confirmação pelo administrador de [observações de contêineres preservados](#revalidate-local). Mantém as aplicações paradas ou em execução conforme encontradas. |
| `omnitron stack prepare-release <project> <stack> <release>` | Obtém uma release ausente no repositório configurado, verifica a admissão do destino e prepara os arquivos em uma stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia a stack. Uma release explícita se torna a seleção local durável. Inicializações posteriores a reutilizam. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia uma stack local parada a partir de sua fonte registrada e limpa sua seleção de release. Stacks exclusivas de release recusam esta opção. |
| `omnitron stack resume <project> <stack>` | Retoma a release retida nos nós de uma parada confirmada de cluster. Resultados parciais e não confirmados encerram com código diferente de zero. Inspecione cada nó na saída `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecione cada destino com `--dry-run`. O modo padrão interrompe aplicações e contêineres, preservando volumes. Adicione `--keep-infrastructure` para parar aplicações preservando contêineres e propriedade. Use o mesmo modo e digest na execução. |
| `omnitron stack runtime <project> <stack>` | Exibe detalhes de tempo de execução (contêineres, portas) |

Uma parada de manutenção apenas de aplicações também desativa a retomada automática de aplicações
e preserva a release selecionada. Uma reinicialização do backend ou do proprietário não a inicia
novamente; use um `stack start` explícito. Ambos os modos de parada compartilham as mesmas permissões,
revisão, barreira de execução e recibos por nó. Um nó remoto legado que não consegue
confirmar a retenção bloqueia a preparação em vez de receber um fallback destrutivo.
Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops).

### Após uma reinicialização local do Docker {#revalidate-local}

Se os mesmos contêineres estiverem saudáveis novamente, mas a geração observada
tiver mudado, um administrador poderá revisar as evidências no backend em execução.
Isso exige uma stack local registrada que seja proprietária de sua infraestrutura, uma
alocação retida e uma aprovação existente de inicialização em modo de preservação.

```bash
omnitron --json stack revalidate sample dev
```

Compare o projeto, a stack, os IDs dos contêineres e as alterações na pré-visualização.
Inspecione `data.launch` antes de decidir se deseja confirmar.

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

### Reiniciar com infraestrutura preservada {#restart-with-preserved-infrastructure}

Para uma release retida, inspecione a inicialização com preservação antes da execução:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Após a parada revisada, use o digest retornado para exatamente essa inicialização:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

A inicialização com preservação reverifica a admissão da release e as evidências nativas da infraestrutura.
Ela ignora provisionamento, configuração inicial, migrações, uploads estáticos e provisionamento de
ambiente; uma divergência recusa a inicialização. Uma mudança no runtime ou no caminho instalado
pode invalidar o digest anterior, exigindo uma nova revisão.

`stack stop --keep-infrastructure` seleciona de forma durável a política de preservação. Uma
inicialização simples ou inicialização automática não pode substituí-la silenciosamente por reconciliação. A opção
explícita `--infrastructure reconcile` é uma operação separada e revisada de provisionamento, configuração inicial e
migração. Consulte [propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership)
para o limite de responsabilidade.

Antes de uma primeira inicialização ou após alterar um ambiente:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

O mesmo relatório aparece em **Stacks → Diagnose** no Console. O JSON inclui
`checkedAt`, `durationMs`, `status`, `checks` estruturados e cobertura `deferred`
explícita. O código de saída `0` indica que as verificações de pré-requisitos foram aprovadas, possivelmente com
criação/downloads planejados; `1` indica que bloqueadores foram encontrados; `2` indica que as evidências estão incompletas
ou que a solicitação falhou. Uma verificação de pré-requisitos bem-sucedida não certifica migrações de banco de dados
nem a inicialização da aplicação. Nenhum provisionamento ou migração é executado.

As verificações locais do Docker incluem propriedade declarada de contêineres, alterações de especificação,
saúde, disponibilidade de imagens e volumes nomeados, bind mounts e conflitos de porta no host.
As verificações remotas no host de destino permanecem explicitamente incompletas; `infra inspect` e
`node check` fornecem evidências complementares. A configuração do projeto é a configuração carregada
pelo daemon; recarregue-a após editar os arquivos de configuração do projeto.

### Transferir uma stack parada para um nó revisado {#move-a-stopped-stack}

| Comando | O que estabelece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declarações portáteis de implantação na máquina de compilação qualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lê a configuração pública do host e os digests das unidades para a release e o destinatário. |
| `omnitron host-config attest <profile>` e `omnitron host-config receive <ticket>` | Atesta uma configuração privada instalada e autoriza uma instalação passiva de curta duração no destinatário Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala as configurações de host revisadas usando o ticket do destinatário. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica os subendereços emitidos na mainnet do Monero em relação a uma carteira usando impressões digitais com salt lidas da entrada padrão. |
| `omnitron stack select-placement <project> <stack>` | Revisa a release e o destinatário de uma stack parada. Passar o digest retornado para `--review` registra esse posicionamento. |

Uma decisão de posicionamento identifica o destino. Verifique a saúde em tempo de execução e os dados da aplicação após a inicialização. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida das aplicações {#app-lifecycle}

`omnitron watch` controla a observação do código-fonte para uma aplicação. Use `omnitron watch status <app>` para inspecionar o registro, `omnitron watch suspend <app>` para pausá-lo enquanto o processo permanece em execução e `omnitron watch resume <app> <receipt>` para restaurar esse registro para alterações futuras.

Esses comandos aceitam um argumento `[app]`. Sem nenhuma aplicação especificada, eles operam sobre **todas** as aplicações gerenciadas.

`start`, `stop` e `restart` usam saída em texto na versão 0.4.9. Eles rejeitam `--json` e `OMNITRON_OUTPUT=json` antes de iniciar uma ação. Use `omnitron list --json` para obter uma observação estruturada do estado resultante das aplicações.

| Comando | Efeito |
| ------- | ------ |
| `omnitron start [app]` | Inicia uma aplicação nomeada por meio do daemon em execução. Uma inicialização em toda a frota também pode iniciar um daemon parado. |
| `omnitron stop [app] [-f]` | Para as aplicações selecionadas. Passe `--force` para solicitar uma parada forçada. |
| `omnitron restart [app]` | Para + inicia |
| `omnitron reload [app]` | Recarrega uma aplicação supervisionada nomeada, um processo filho por vez. Aplicações clássicas são reiniciadas. O comando em lote atual executa uma reinicialização completa. |

Use o nome completo da aplicação, como `omnitron start project/test/api` ou `omnitron stop project/test/api`, para limitar a solicitação a um único grupo de processos. Uma aplicação existente usa sua definição de inicialização registrada, inclusive após o recarregamento de um projeto. Um nome curto compartilhado por duas stacks exige que o operador selecione o nome completo. Quando um identificador registrado está ausente, start e restart aceitam uma declaração do projeto e da stack correspondentes. Se uma inicialização nomeada não conseguir alcançar o daemon, o comando é encerrado com erro. Iniciar o daemon com `omnitron up` também pode iniciar as stacks configuradas. Use `omnitron stop all` para atuar sobre todas as aplicações gerenciadas. Essas operações exigem um daemon responsivo. Os comandos start e stop relatam falhas de conexão com um código de saída diferente de zero. Na versão 0.4.9, restart pode retornar código de saída 0 após relatar um daemon indisponível; confirme o estado observado da aplicação em vez de depender apenas desse código de saída. Se a conexão cair após o envio da solicitação, inspecione `omnitron list` antes de tentar novamente. Use `omnitron down` para um desligamento explícito do daemon.

Um `stop` nomeado controla o grupo de processos atual; ele **não** persiste a exclusão de uma aplicação em uma stack habilitada. Uma inicialização posterior da stack ou a recuperação na inicialização pode iniciar essa aplicação novamente. Não use um recibo de parada bem-sucedido como garantia de que uma porta ou identidade de carga de trabalho permanecerá disponível para uma substituição. `stack stop` registra uma intenção durável para **toda a stack**; não substitui a exclusão de uma única aplicação enquanto suas aplicações irmãs permanecem ativas. O [contrato de proprietário com escopo](./backend-handoff.md#owner-compatibility) fornece a barreira de nível inferior, mas o ciclo de vida público por aplicação ainda não expõe essa garantia.

## Informações {#information}

| Comando | Efeito |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Uma linha por aplicação e, em seguida, uma por processo da topologia |
| `omnitron status` | Visão geral de todo o daemon (aplicações, tempo de atividade, líder, infraestrutura) |
| `omnitron config [--json]` | Exibe a configuração resolvida do ecossistema |
| `omnitron init [--force]` | Grava um projeto inicial no diretório atual. Substituir uma configuração existente exige confirmação ou o uso explícito de `--force`. |
| `omnitron init --existing --check` | Pré-visualiza as declarações de framework e a configuração para um pacote ou workspace existente. |
| `omnitron init --existing` | Grava uma configuração vazia de aplicações e stacks para registro. |

Cancelar o prompt de sobrescrita com Ctrl+C preserva a configuração existente e encerra o comando com status `130`. A substituição não interativa exige `--force`. A partir do Omnitron 0.4.15, `--automation`, `--database` e `--service` selecionam recursos independentes para um novo [projeto inicial](./projects.md#choose-a-project). Para workspaces existentes, siga o [passo a passo de registro](./projects.md#bring-an-existing-project).

**Como ler as linhas filhas de `omnitron list`.** Cada linha recuada representa uma entrada da topologia de processos da aplicação, e duas de suas colunas comunicam informações que um único número não consegue expressar.

Uma entrada de pool — aquela que declara `instances > 1` — executa vários processos e a linha exibe o PID de um deles, portanto também mostra a contagem de workers ativos: `transform (worker) ×2`. Quando essa contagem diverge do que a topologia declara, ela é exibida como `×1/2` em amarelo; `doctor` relata a mesma divergência como um achado.

`RST` exibe `-`, e não `0`, quando nada contabiliza as reinicializações daquela linha. O supervisor mantém uma contagem de reinicializações por processo filho, e um pool não é um filho do supervisor; portanto, para uma linha de pool, a resposta honesta é que esse valor não é rastreado. Exibir `0` faria "nunca reiniciado" e "não contabilizado" parecerem idênticos.

`UPTIME` representa o tempo de atividade do processo cujo PID a linha exibe — não o da aplicação. Um processo filho que reiniciou há uma hora em uma aplicação que está no ar há uma semana exibirá uma hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

O comando usa os mesmos coletores delimitados da tela **System** do Console. Um nó nomeado é consultado por meio da malha autenticada. A saída JSON inclui o alvo, os tempos de coleta, a completude e o snapshot completo. Inspecione `snapshot.unanswered` para verificar falhas por coletor. O código de saída 1 indica uma leitura indisponível, desatualizada ou parcial, ou um relógio de host adiantado demais. A saída JSON ainda contém todas as medições bem-sucedidas.

Uma inicialização de stack também expõe seu resultado em JSON. `outcome: "confirmed"` exige uma stack em execução, todas as aplicações relatadas online e nenhuma infraestrutura ou nó ausente. Uma resposta parcial inclui os recursos afetados e define o código de saída 1. Um tempo limite de transporte deixa o resultado sem confirmação. Inspecione a stack e o histórico de implantação antes de repetir a solicitação.

## Monitoramento {#monitoring}

O modo residente usa serviços independentes de proprietário e guardião do backend. Consulte [substituição do backend](./backend-handoff.md#independent-os-supervision) para preparação, recuperação de falhas, escopo do sistema e limites de falha do proprietário.

### `omnitron logs [app]` {#omnitron-logs-app}

Exibe as últimas linhas dos logs. Omita `[app]` para ler o próprio log do daemon.

| Opção | Efeito |
| ----- | ------ |
| `-f, --follow` | Transmite novas entradas em fluxo contínuo |
| `-n, --lines <N>` | Exibe as últimas N entradas (padrão `50`) |
| `-l, --level <lvl>` | Severidade mínima para `trace`, `debug`, `info`, `warn`, `error` ou `fatal`. Use `unknown` ou um nível definido pela aplicação para uma correspondência exata. |
| `-g, --grep <pattern>` | Filtra por expressão regular na mensagem |
| `--file` | Lê de arquivos de log (fallback automático quando o daemon está offline) |
| `--node <name-or-id>` | Lê registros replicados de um nó remoto registrado; nunca recorre a arquivos locais |

Use o identificador completo da aplicação para diagnósticos em produção:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resolve um nome de nó ou prefixo de ID único por meio do registro e usa o mesmo contrato `OmnitronLogs.streamLogs` do Console. `--node` e `--file` são mutuamente exclusivos. Omita `--node` para a máquina local. A saída JSON registra a origem e o nó; um resultado vazio não comprova que nenhuma solicitação ocorreu.

### `omnitron monit` {#omnitron-monit}

Painel TUI ao vivo — aplicação de terminal que exibe em tempo real o uso de CPU / RSS / contagem de reinicializações por processo. Saia com `q`.

### `omnitron health [app]` {#omnitron-health-app}

Relatório composto de integridade a partir dos indicadores `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Snapshot dos contadores atuais de CPU / memória / latência / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Verifica a integridade relatada pela aplicação, a prontidão declarada e a disponibilidade HTTP/TCP. Um processo ativo ou uma resposta HTTP 200 não pode se sobrepor a uma verificação com falha da aplicação. Sem o nome de uma aplicação, inclui todas as aplicações locais e a infraestrutura declarada da stack.

Use `omnitron --json health-check [app]` para obter o mesmo relatório estruturado. Tanto o modo humano quanto o JSON encerram com status 1 quando qualquer verificação está degradada ou não íntegra; a saída JSON mantém as verificações individuais e seus motivos.

### `omnitron discover` {#omnitron-discover}

Verifica Docker + SSH em hosts conhecidos em busca de processos gerenciados pelo Omnitron que ainda não estejam no registro. Útil ao migrar uma frota existente.

## Escalonamento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona um pool de processos declarado em uma aplicação bootstrap em execução. O nome do processo é obrigatório; aplicações clássicas e processos singleton não podem ser redimensionados. A contagem deve ser um número inteiro seguro e positivo. Um pool fixo aceita valores de 1 até o `maxInstances` configurado (o tamanho declarado quando nenhum máximo está configurado). Um pool automático mantém o tamanho inicial declarado como mínimo e usa o máximo configurado, ou quatro vezes o tamanho inicial quando omitido.

Isso altera a composição em tempo de execução até a próxima reinicialização. Não reescreve a configuração da aplicação; reiniciar restaura o tamanho declarado e o escalonamento automático permanece ativo. O resultado informa a contagem observada do pool selecionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` retorna a solicitação, a observação e `lifetime: "until-restart"`. Se uma solicitação enviada atingir o tempo limite ou seu resultado for desconhecido, inspecione esse pool antes de tentar novamente.

O proprietário deve anunciar `processPoolResize@1`. Um proprietário mais antigo recusa a solicitação sem alterar a aplicação. Atualizar apenas o backend não adiciona esse recurso a um proprietário em execução.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Uma única passagem por toda a instalação, reportando problemas com as
evidências que os identificam e o comando que os corrige.

Ele lê o banco de dados diretamente em vez de passar pelo daemon,
porque um daemon cujo esquema desapareceu continua respondendo a RPCs
perfeitamente bem.

**O que ele verifica.** O `id` de cada ocorrência começa com a área de
onde ela veio, portanto esta tabela corresponde à mesma lista usada na saída:

| Área | O que é analisado |
| ---- | ----------------- |
| `daemon` | Se ele responde, com que rapidez, se reiniciou recentemente e se está agregando métricas |
| `app` | Aplicações gerenciadas e seus subprocessos, além das portas que declaram em comparação com as portas nas quais respondem |
| `disk` | Espaço livre no sistema de arquivos da instância e integridade de RAID ou NVMe no Linux. [Inspecionar um alerta de armazenamento](./diagnostics.md#host-storage-health). |
| `infra` | Contêineres de infraestrutura, sua integridade, suas portas publicadas e contêineres desconectados da stack |
| `db` | Acessibilidade, tabelas necessárias ao daemon, migrações pendentes e tabelas inchadas em vez de simplesmente grandes |
| `build` | Arquivos-fonte mais recentes que a saída de build, arquivos-fonte nunca compilados e um daemon mais antigo que o build em execução |
| `webapp` | Se o console está sendo servido e se seu proxy alcança o daemon |
| `logs` | Uma mensagem dominando os erros do dia; repetição dominando sem que uma única mensagem predomine; linhas armazenadas em duplicidade; uma operação sendo repetida sem limite |
| `alerts` | Regras de alerta habilitadas cuja expressão nunca pode disparar |
| `metrics` | Se alguma leitura de CPU ou memória está chegando |
| `project` | Configuração de cada projeto registrado, lida diretamente do arquivo em vez do daemon |
| `auth` | Quais métodos RPC respondem sem credenciais e se o daemon está acessível fora deste host |
| `doctor` | Uma verificação que falhou por conta própria, para que uma lacuna nunca passe em silêncio |

| Opção | Efeito |
| ----- | ------ |
| `--json` | Saída legível por máquina (veja abaixo) |

O código de saída é `1` quando alguma ocorrência tem severidade `error`,
funcionando assim como critério de bloqueio em CI.

**O que significa "nenhum problema encontrado".** Uma verificação que não pode
ser executada é reportada separadamente de uma que rodou e não encontrou nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Um banco de dados inacessível derruba cinco verificações consigo e um daemon
que não responde derruba sete. Sem essa seção, uma lacuna silenciosa e um
resultado limpo seriam exibidos de forma idêntica, apontando o operador em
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
verificado". Uma validação que consulta apenas `ok` não distingue uma instalação
saudável de outra que nem chegou a ser analisada.

Cada ocorrência reportada recebe um `id` fixo — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` e assim por diante. Uma entrada `skipped` informa o
id sob o qual sua verificação teria sido reportada, ou `prefix.*` quando uma
verificação reporta vários.

Vale conhecer `project.config-unloadable` antes de precisar dele: o daemon se
recusa a iniciar com uma configuração que não consegue carregar, em vez de
iniciar sem aplicações; portanto, essa ocorrência é o que um `omnitron up` com
falha no diretório daquele projeto teria informado. A verificação lê os arquivos
em vez de consultar o daemon, pois um daemon mantendo uma configuração carregada
horas atrás não tem como informar que o arquivo foi editado desde então.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico aprofundado de uma aplicação — serviços expostos, detalhamento de
memória e requisições pendentes.

| Opção | Efeito |
| ----- | ------ |
| `--graph` | Renderiza o grafo de dependências de DI em tempo real em vez de memória/serviços |
| `--format <mermaid|dot|json>` | Formato do grafo (padrão `mermaid`) |
| `--focus <token>` | Restringe o grafo a um único token e seu fechamento |
| `--direction <ancestors|descendants|both>` | Direção do fechamento (padrão `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca um método RPC em uma aplicação gerenciada:

```bash
omnitron exec api users findById u_42
```

Os argumentos são analisados como JSON quando parecem ser JSON; caso contrário,
como strings.

### `omnitron env <app>` {#omnitron-env-app}

Mostra as variáveis de ambiente resolvidas para uma aplicação (após mesclar as
sobrescritas de projeto / stack / por aplicação).

## Daemons remotos {#remote-daemons}

Use as mesmas [verificações de papéis e processos](#check-a-running-node) para nós locais e remotos.

| Comando | Efeito |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra um nó remoto (porta padrão `9700`) |
| `omnitron remote remove <alias>` | Remove o registro |
| `omnitron remote list` | Lista os nós remotos registrados |
| `omnitron remote status <alias>` | Inspeciona os papéis em execução, observações do proprietário e processos de aplicação |

## Operações de frota {#fleet-operations}

Agrega informações de todos os nós remotos (e do daemon local).

| Comando | Efeito |
| ------- | ------ |
| `omnitron fleet status` | Status em toda a frota |
| `omnitron fleet health` | Integridade em toda a frota |
| `omnitron fleet metrics` | Métricas agregadas em toda a frota |

Para um sistema Linux registrado, siga [entrega e transição](./cluster.md#linux-system-delivery).
Para ativos de aplicação, consulte [preparação e publicação do gateway](./releases.md#prepare-gateway).

## Cluster (eleição de líder) {#cluster-leader-election}

| Comando | Efeito |
| ------- | ------ |
| `omnitron cluster status` | Autoridade confirmada, motivo, validade do lease, época e operações protegidas por fencing de destinatário. Aceita `--json` |
| `omnitron cluster step-down` | Libera o lease atual como administrador |

As operações de cluster exigem `cluster.enabled: true` na configuração do
daemon.

## Segredos (criptografados em repouso) {#secrets-encrypted-at-rest}

| Comando | Efeito |
| ------- | ------ |
| `omnitron secret set <key>` | Armazena um segredo usando entrada oculta no terminal ou stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita via stdin para automação |
| `omnitron secret get <key>` | Lê um segredo descriptografado |
| `omnitron secret list` | Lista todas as chaves (valores ocultos) |
| `omnitron secret delete <key>` | Exclui um segredo |

O daemon armazena um envelope criptografado em seu repositório de estado SQLite;
o antigo `~/.omnitron/secrets.enc` é uma fonte legada de migração. Um daemon em
execução é o único responsável pelas gravações no cofre. Uma gravação RPC
rejeitada nunca recorre à alteração direta de seus arquivos.

Omita o valor para digitá-lo sem eco em um terminal ou forneça-o a partir de uma
fonte segura via stdin. A entrada é limitada a 64 KiB; um LF ou CRLF final é
removido. Entradas vazias e fontes conflitantes (posicional/`--stdin`) são
recusadas. Valores posicionais continuam compatíveis, mas emitem um aviso porque
o histórico do shell e os argumentos do processo podem expô-los. `secret get`
exibe deliberadamente o valor; use-o apenas quando essa saída for pretendida.

Mantenha referências na configuração do projeto, por exemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. As referências
limitam qual aplicação recebe o valor. Não coloque credenciais em arquivos-fonte,
bundles de frontend nem argumentos de comando. A criptografia em repouso não
elimina a necessidade de proteger a frase-senha do cofre, os backups de estado
e a conta do host.

A implantação remota envia a configuração resolvida e o ambiente de migração
pelo canal stdin de SSH do Xec, em vez de embutir credenciais nos argumentos de
comando. O lease de implantação existente continua protegendo essas operações.
A configuração do nó é materializada em arquivos privados (0600) para que as
aplicações possam reiniciar de forma independente do controlador; um
administrador daquele host pode lê-los. A saída de migração usa o redator de
diagnóstico comum, mas as aplicações ainda devem evitar imprimir os próprios
valores secretos. Migrações com falha ou interrompidas não são repetidas
automaticamente: inspecione o registro delas antes de decidir se deve executá-las
novamente.

## Implantação {#deployment}

### Implantação e reversão de stack {#stack-deployment-and-rollback}

Implante uma release compilada com `omnitron stack start <project> <stack> --release <id>`.
Retornar a uma release anterior usa esse mesmo fluxo com o ID anterior revisado.
Admissão, verificações de transferência aplicáveis e prontidão continuam
valendo. Para uma stack local, consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para preparação, alternância controlada e reversão.

`omnitron deploy app` e `omnitron rollback` são recusas mantidas: saem com
código diferente de zero sem alterar aplicações. O antigo caminho por aplicação
podia reiniciar o código atual, mas não conseguia instalar uma versão solicitada
nem restaurar um artefato anterior. As mutações RPC correspondentes também
recusam antes de alterações no banco de dados ou em processos. Nenhuma
implantação rolling, blue-green ou canary é implícita ao aceitar um rótulo de
estratégia em um registro histórico.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila um artefato de aplicação sem enviá-lo nem iniciá-lo. Para compilar uma
release com commits de origem, manifestos e gates, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Mostra os endereços onion de serviço oculto Tor para a stack em execução.
Comando de nível superior; sem flags.

## Infraestrutura {#infrastructure}

Gerencia contêineres de infraestrutura (Postgres / Redis / MinIO /
personalizados) provisionados por aplicação via `omnitronConfig.infrastructure`.

| Comando | Efeito |
| ------- | ------ |
| `omnitron infra up` | Provisiona e inicia todos os serviços de infraestrutura |
| `omnitron infra down` | Remove os contêineres pertencentes à configuração standalone atual e preserva seus volumes. A opção legada `--volumes` é rejeitada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeciona este host ou resolve uma stack registrada e exibe seus contêineres locais ou observações remotas por nó. [Leitura do inventário](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Exibe os logs de um ou de todos os serviços de infraestrutura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre o shell PostgreSQL da stack local ou executa SQL uma vez. O comando retorna o código de saída do cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre o shell Redis da stack local ou executa um comando Redis no banco selecionado. |
| `omnitron infra migrate [app] [--dry-run]` | Em um ecossistema standalone, resolve as aplicações selecionadas para scripts de migração de pacotes e executa cada pacote uma vez em ordem de dependências. Visualize os pacotes com `--dry-run`. Um script com falha interrompe a sequência e identifica sua aplicação. |
| `omnitron infra reset --yes` | Recria contêineres pertencentes à instalação usando seus volumes existentes. |

As mutações diretas de infraestrutura exigem uma instalação standalone. Para
projetos que declaram stacks nomeadas, use o ciclo de vida de projeto e stack
para provisionar ou remover contêineres. Um nó inscrito exige admissão por meio
do protocolo de ciclo de vida do cluster. Operações diretas de contêiner
verificam a propriedade e usam o ID do Docker observado antes da remoção.

## Pipelines (automação Xec) {#pipelines-xec-automation}

| Comando | Efeito |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida offline uma definição JSON e seu grafo de dependências. |
| `omnitron pipeline list` | Lista todos os pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Cria uma definição JSON ou substitui sua revisão verificada sem sobrescrever edições concorrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lê a revisão atual e a submete para execução |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspeciona etapas, tentativas, status e, opcionalmente, a saída retida |
| `omnitron pipeline cancel <runId>` | Solicita cancelamento e aguarda a execução correspondente |

Todos os métodos RPC de pipeline exigem `admin`. Parâmetros são dados, não
substituições de código-fonte. Execuções com falha, canceladas e interrompidas
produzem um código de saída diferente de zero no comando de status. Consulte
[Automação Xec](./automation.md) para definições, limites e comportamento de
recuperação.

## Backups {#backups}

| Comando | Efeito |
| ------- | ------ |
| `omnitron backup create [database]` | Faz backup de um banco de dados ou de todos os bancos de dados de stack provisionados localmente quando nenhum argumento é informado |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura o conteúdo atual dos objetos de um bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura a identidade onion de uma stack |
| `omnitron backup full` | Percorre bancos de dados de stack, buckets MinIO declarados, chaves Tor e estado do daemon neste host |
| `omnitron backup list` | Lista os backups com ID, stack, destino e bucket |
| `omnitron backup restore <id>` | Restaura para a origem registrada |
| `omnitron backup schedule <target> <cron>` | Agenda um banco de dados, todos os bancos de dados (`all`) ou uma execução `full` |
| `omnitron backup schedules` | Exibe os agendamentos configurados, o último resultado e a próxima execução |
| `omnitron backup unschedule <target>` | Remove um agendamento |

Para omitir um banco de dados local de uma execução recorrente `all` ou `full`,
configure uma [exclusão de banco de dados agendado](./configuration.md#scheduled-database-exclusions)
no daemon responsável pelo agendamento. `omnitron backup schedules` identifica os
bancos de dados disponíveis apenas para backup manual. A saída JSON inclui
`scheduledDatabaseExclusions` carregado e `excludedDatabases` de cada execução. Um
`omnitron backup create catalog/dev/cache` manual continua capturando o banco de
dados selecionado.

Use o projeto e a stack explícitos para backups de recursos. A infraestrutura
mantida ativa enquanto os gravadores da aplicação estão parados continua
endereçável. O daemon verifica a propriedade do contêiner e usa seu ID imutável.
O índice de arquivos de backup registra o projeto, a stack e o bucket; uma
restauração recusa uma origem indisponível em vez de escolher outra stack. Arquivos
legados sem metadados de origem exigem exatamente um destino local elegível.
Arquivos de objetos legados referem-se ao bucket `storage`.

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
inventários de buckets não declarados e falhas. Ela abrange os recursos
provisionados no daemon receptor; não entra em contato automaticamente com daemons
remotos. O inventário de buckets MinIO vem dos `buckets` declarados da stack. A
captura explícita de artefatos pode indicar outro bucket nesse mesmo serviço
provisionado.

O conteúdo dos objetos é transmitido em streaming pelo pipeline compartilhado de
backup com concorrência limitada. Cada operação possui um diretório privado de
credenciais; as credenciais não aparecem nos argumentos de comando do host. Um
snapshot só é publicado após a transferência e a validação do arquivo. Alterações
no inventário durante a cópia, nomes de objetos sem suporte e nomes que colidem
em um sistema de arquivos portátil causam uma falha explícita.

Esses arquivos de objetos preservam os bytes atuais, e não o histórico de versões
S3, políticas, metadados de objetos ou tags. Uma execução completa não é um
snapshot atômico entre serviços. Coloque os gravadores em quiescência quando a
consistência da aplicação for necessária. A restauração sobrescreve as chaves
arquivadas, deixa outras chaves intactas e exige um bucket existente. Se a
restauração for interrompida, reconcilie o destino antes de retomar os gravadores.

Os dumps de banco de dados usam um arquivo privado de preparação (staging) e um
único prazo para o processo local, a compactação, a gravação de arquivos e a
publicação. O limite padrão de transferência de banco de dados é de 30 minutos
por dump ou restauração. Configure-o em cada daemon, conforme descrito em
[política de backup de banco de dados](./configuration.md#database-backup-policy).
O destino é criado de forma exclusiva; um arquivo existente nunca é sobrescrito.
O conteúdo do arquivo e o diretório que o contém são sincronizados antes que uma
publicação bem-sucedida seja confirmada. Se a publicação ou a indexação não puder
ser confirmada, o arquivo de destino completo é mantido e o erro informa o arquivo
e a incerteza. Inspecione esse caminho e o índice de backups antes de repetir a
operação.

Os registros históricos `.meta.json` são removidos somente depois que o índice
SQLite confirma de forma durável a mesma identidade e os mesmos metadados. Um erro
de banco de dados, registro conflitante ou falha na remoção do arquivo mantém a
origem para uma nova tentativa posterior. Isso protege o índice, mas não verifica
se um arquivo de backup consegue restaurar os dados da aplicação.

Solicitações com falha, captura parcial e uma execução de captura vazia retornam
um código de saída diferente de zero na CLI. Alterações de restauração e de
agendamento exigem uma confirmação positiva. Os comandos de leitura distinguem
dados de diagnóstico ausentes de um índice vazio e continuam exibindo stacks não
cobertas quando não existem backups ou agendamentos. Uma execução agendada que
falhou anteriormente permanece como aviso em uma consulta de status bem-sucedida.

`omnitron backup schedules` informa o limite efetivo de transferência de banco de
dados ao lado dos agendamentos e seus últimos resultados; `--json` retorna os
mesmos dados de diagnóstico. Um limite expirado é uma operação com falha, nunca um
backup parcial bem-sucedido. As restaurações do PostgreSQL ignoram arquivos
pessoais de inicialização do `psql` e param no primeiro erro SQL. Nem um erro SQL
nem um tempo limite revertem instruções já aplicadas ao destino: a restauração não
é uma única transação. Mantenha os gravadores parados e inspecione o destino antes
de decidir se deve restaurar novamente ou recuperar de outra forma.

O encerramento de um cliente Docker local não prova que o comando dentro do
contêiner parou. O pipeline relata a limpeza pendente em vez de afirmar o
encerramento. O limite de banco de dados se aplica a cada dump ou restauração do
PostgreSQL neste daemon; transferências S3 e arquivos Tor têm limites separados.
Substituições por banco de dados e o encerramento verificado de execuções dentro
do contêiner não estão implementados.

### Inspecionar e reconciliar uma operação {#backup-operation-recovery}

**Disponível a partir do Omnitron 0.4.13.** Esses comandos expõem o contrato de
operações existente de `OmnitronBackups`. Eles usam os mesmos recibos que o
controlador; não existe um registro separado de tarefas na CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista tentativas de backup e restauração não
concluídas. Com um UUID completo, lê essa tentativa, incluindo seu histórico
terminal. A inspeção é somente leitura. O cancelamento e a reconciliação exigem
um administrador e a revisão exata que foi inspecionada. Uma revisão desatualizada
falha sem buscar uma mais recente e repetir a ação.

`reconcile` observa a mesma execução; nunca repete um dump ou restauração.
`cancel` pede ao proprietário para interromper essa tentativa e aguarda sua
confirmação dentro de um tempo limitado. Uma reconciliação bem-sucedida pode
retornar um backup com **falha**: isso significa que o encerramento da execução
foi confirmado, não que um arquivo foi criado. Um resultado não concluído ou
desconhecido retorna um código de saída diferente de zero e
`BACKUP_OUTCOME_UNCONFIRMED`, com o recibo completo no erro JSON. Uma tentativa
pendente de revisão mantém sua reivindicação de recurso. Nenhum dos comandos
promove um arquivo incompleto ou inventa um ID de contêiner quando sua criação não
foi confirmada.

Em um backend compilado com `982499fb`, uma transferência de banco de dados
expirada traz o código `BACKUP_DEADLINE_EXCEEDED`. Leia seu `state` antes de agir.
Um recibo `failed` confirma que a execução terminou. Um recibo `unknown` significa
que o prazo expirou e a execução ainda precisa de reconciliação. O UUID da operação
vincula o recibo ao diagnóstico do daemon com a fase de transferência e a contagem
de bytes do arquivo. Em compilações anteriores, procure a execução agendada ou o
erro do daemon correspondente quando um recibo informar apenas `BACKUP_FAILED`.

### Revisar um backup desconhecido {#backup-unknown-review}

**Disponível a partir do Omnitron 0.4.13.** Quando a reconciliação do executor não
consegue determinar o resultado de um backup de banco de dados, um administrador
pode usar `omnitron backup acknowledge` para permitir um novo backup sem afirmar que
o anterior teve sucesso, falhou ou parou:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

O comando registra o ator autenticado, o motivo, o carimbo de data/hora e a
revisão analisada no recibo original. Seu estado permanece `unknown`; não há
evidência de conclusão nem arquivo certificado. Os arquivos existentes e os
arquivos de preparação (staging) não resolvidos permanecem intactos. O ID da
operação antiga não pode ser executado novamente. Um **novo** ID de backup pode
reivindicar o banco de dados, enquanto restaurações e outros efeitos sobre esse
recurso permanecem bloqueados até que a reconciliação nativa confirme que a
execução antiga parou ou está ausente. O controlador recusa a revisão enquanto
ainda é proprietário da tentativa ou está preparando uma transferência de runtime.
`backup operations` continua exibindo tentativas desconhecidas já revisadas.

Um código de saída zero confirma apenas que a revisão foi gravada. Após uma
resposta interrompida, inspecione o recibo original em vez de repetir a decisão com
uma revisão mais recente. O cancelamento e a reconciliação mantêm suas próprias
verificações de resultado.

Para um controlador anterior a essa RPC, `--offline` usa o mesmo diário de
operações. Ele exige que todos os serviços gerenciados sejam interrompidos pelo
ciclo de vida normal, o encerramento limpo do proprietário registrado e evidências
nativas de processo, além de um runtime selecionado que ofereça suporte à revisão
de backup. O comando **não** para os serviços por conta própria. Prepare a janela
de manutenção e o rollback antes de seguir esse caminho; o comando online normal
não exige desligamento em um controlador compatível.

Assim que uma revisão é registrada, a seleção de runtime, a substituição do backend
e a recuperação recusam um controlador que não consiga preservar seu histórico e a
restrição de restauração. O rollback deve manter um backend compatível, mesmo que
as versões da aplicação ou do proprietário da execução retornem às suas versões
anteriores. Essa é uma decisão de admissão, não um reparo do recibo de execução
ausente.

Os agendamentos persistem entre reinicializações do daemon; eles não são
executados enquanto o daemon está inativo. Capturas ativas, restaurações e a
retenção agendada bloqueiam a transferência do backend. A preparação pausa a
admissão de agendamentos, e uma transferência abortada reativa os agendamentos
persistidos.

O Omnitron 0.4.9 também aplica isolamento a operações explícitas
`OmnitronBackups.deleteBackup`. A remoção de arquivos é assíncrona, de modo que a
exclusão de arquivos grandes não interrompe RPCs nem heartbeats. A restauração e a
exclusão de um mesmo arquivo são serializadas; arquivos independentes permanecem
independentes. Uma exclusão só é confirmada depois que seus arquivos e a entrada
no índice são removidos. Em caso de falha, inspecione o ID informado antes de
tentar novamente: os arquivos podem já estar ausentes enquanto o índice preserva a
limpeza inacabada. A listagem nunca conclui essa exclusão implicitamente.

## Kubernetes {#kubernetes}

| Comando | Efeito |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista os pods do Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala um deployment |

## Nós (máquinas de infraestrutura) {#nodes-infrastructure-machines}

Registre máquinas físicas / virtuais para operações de frota e
deploys remotos. Diferente de `remote daemons` — os nós são destinos SSH
que podem ou não executar um daemon.

| Comando | Efeito |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nós registrados e última conectividade observada. `--json` retorna os IDs completos em `data.nodes`. |
| `omnitron node add ...` | Registra um nó (veja as flags abaixo) |
| `omnitron node update <id> ...` | Atualiza um nó |
| `omnitron node remove <id>` (alias `rm`) | Remove um nó |
| `omnitron node check [id]` | Verificação de conectividade (todos os nós se omitido) |
| `omnitron node ssh-keys` | Lista as chaves SSH disponíveis em `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspeciona métricas históricas não verificadas; somente para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Enfileira e verifica um [incidente de teste marcado](./observability.md#alert-drill) de um worker registrado. Requer um administrador. |

Use `omnitron --json node list` para automação de frota. Cada nó inclui seu ID completo, endpoints, runtime, tags e o status mais recente. Um status nulo significa que o controlador não possui nenhuma observação até o momento. O mesmo comando funciona com controladores mais antigos.

Para autenticação por chave SSH, o registro de nós mantém uma referência de arquivo ou uma chave privada criptografada. Ler ou editar um nó exibe **Keep stored key** (manter chave armazenada) para uma chave inline. Alterar o host, a porta ou a conta SSH de um nó exige uma escolha explícita de credencial. Chaves inline existentes são movidas para o cofre durante a inicialização. Se o cofre estiver indisponível, a credencial original é mantida para recuperação e o controlador informa a migração pendente.

`node reconcile` é somente leitura, a menos que `--restore` seja fornecido. Ele compara as amostras
retidas na origem com o PostgreSQL usando o timestamp original, o valor e os rótulos
normalizados. Amostras correspondentes são reutilizadas; amostras ausentes são restauradas por meio da
transação de armazenamento durável do Titan. A origem aceita a comprovação somente após esse commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tem padrão `1` e aceita `1..2000`; uma página contém no máximo 256 entradas
e 2 MiB. A saída JSON inclui contagens, linhas de origem não resolvidas e um objeto
`continuation`. Retome seus campos `after`, `through` e `epoch` usando `--after`, `--through` e
`--epoch`. Após uma falha de confirmação, tente novamente com o mesmo cursor. Repetir um
reparo concluído não cria novas amostras.

A origem precisa oferecer suporte ao protocolo de reconciliação. Um nó mais antigo sem
entradas não verificadas responde como um no-op. Para um nó mais antigo com lacunas, prepare uma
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
Um pipe é lido até EOF; um único LF/CRLF final é removido, enquanto espaços são preservados.
A entrada é limitada a 64 KiB. Segredos nunca são passados como argumentos de linha de comando.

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
| `omnitron webapp status` | Lê o estado e o endereço publicado do contêiner |
| `omnitron webapp open` | Abre o Console, iniciando-o temporariamente se necessário, sem alterar a inicialização automática |

O Omnitron 0.4.13 fornece um único ciclo de vida do Console para a CLI e o daemon. A inicialização usa
o socket local de administrador do daemon em execução, além das portas configuradas e da
política de publicação. A verificação de status e a parada inspecionam o Docker de forma independente, portanto uma falha no
backend não impede que seu Console seja parado. Uma atualização revisada de runtime ativa
reserva alterações no Console até que seu recibo atinja um estado terminal.
Essas operações locais de ciclo de vida usam bloqueio nativo do macOS/Linux.

Todos os cinco comandos aceitam `--json` global. A saída do build inclui `distPath` e
`durationMs`; a saída do subprocesso do builder é capturada. A inicialização informa os valores observados
`running`, `healthy`, `port`, `url` e `autoStart`; a parada informa `stopped` e
`autoStart`. Um `autoStart` nulo significa que não havia nenhuma configuração salva do daemon para
atualizar. A abertura aguarda o inicializador de navegador do sistema e informa `browserOpened`
e se precisou iniciar o Console antes.

Os erros de ciclo de vida distinguem `outcome: "not-started"` (por exemplo, o daemon
está ausente), `"unknown"` (a operação do contêiner falhou e pode ter feito alterações
parciais) e `"applied"` (a ação do Console foi concluída, mas uma etapa subsequente,
como abrir o navegador do sistema, falhou). Um resultado aplicado
não representa um rollback. Inspecione `omnitron --json webapp status` antes de tentar novamente.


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
| `1`  | Falha geral (erro de RPC, erro de configuração etc.) |
| `2`  | Daemon inacessível |
| `3`  | Falha de autorização |

Combinado com a saída `--json`, isso é suficiente para conduzir qualquer pipeline de CI ou
de agente.

## Dicas {#tips}

- **`omnitron --json status | jq ...`** — redirecione via pipe para o jq em qualquer
  verificação via script.
- **`omnitron logs my-app -f --grep error`** — acompanhe de forma focada um
  padrão recorrente.
- **`omnitron exec my-app users findById '"u_42"'`** — observe a
  string JSON entre aspas usada como argumento.
- **`omnitron status` antes de `up`** — verificar o que já está
  em execução evita inicializações duplicadas acidentais.
- **`omnitron --json`** em fluxos de agentes — nunca analise a
  saída estilizada, pois não é estável.

## Releases {#releases}

`omnitron release` gera e verifica artefatos a partir dos commits do projeto e do runtime.
Consulte [Releases e verificação](./releases.md) para comandos de build, atestação,
transferência no armazenamento de artefatos e retenção.

Use `omnitron release status <project>` para ver o estado atual das stacks, a acessibilidade dos nós
e a contagem de aplicações ao lado de seus últimos deploys registrados.
`--json` traz as mesmas evidências. O código de saída `2` sinaliza uma resposta incompleta,
incluindo uma identidade de release atual não reportada; isso não deve ser tratado como
"nada implantado". `release list` e `show` descrevem os artefatos do controlador
e o histórico de auditoria, não uma afirmação de que esses artefatos estejam em execução no momento.

`omnitron release status <project> --inspect-installed` adiciona uma inspeção explícita somente leitura
dos pacotes retidos de cada stack, do bootstrap e do build do framework informado.
Ele não reinicia aplicações nem altera suas evidências de inicialização. O SHA-256 e a contagem de bytes do pacote
identificam cada release correspondente do catálogo; modificações,
correspondências ambíguas e backends de nós indisponíveis permanecem visíveis. O JSON mantém esses
resultados em `installed`, separados dos recibos de inicialização verificados e do histórico de auditoria.
Um bootstrap correspondente é uma verificação parcial, não uma prova de todo o código instalado ou carregado.
A operação está disponível para visualizadores e é limitada por restrições de nó, pacote e tempo.

## Comandos operacionais adicionais {#additional-operational-commands}

| Comando | Comportamento e opções importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Executa a ferramenta de contas do projeto em uma stack remota. `--username` cria uma conta e armazena a senha gerada no cofre; `--show` e `--census` a inspecionam. `--remove` exige o ID da conta. O projeto fornece seu modelo de papéis e a implementação da ferramenta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lê o bloqueio de manutenção do gateway por padrão. `on --minutes 15` define um bloqueio com tempo limitado; `off` o libera. |
| `omnitron remote restart <alias> <app>` | Reinicia a aplicação indicada em um daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite builds Linux selados sob a conta do controlador. Importações idênticas reutilizam a entrada imutável do catálogo. |
| `omnitron fleet rollout builds` | Lista commits, arquiteturas, versões do Node e digests do catálogo. Aceita `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Salva um lote e inicia a qualificação. `--stage` distribui os builds correspondentes do catálogo. `--apply` envia o plano depois que todos os nós forem qualificados. `--wait` acompanha a qualificação ou a ativação. Use `--request-id <uuid>` para envio idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia a atualização gerenciada e revisada do backend na ordem planejada. |
| `omnitron fleet rollout status [id]` | Lê o plano salvo e o resultado de cada servidor. Use `--wait` para acompanhá-lo. |
| `omnitron fleet rollout reconcile <id>` | Verifica um resultado incerto comparando-o com as evidências atuais do nó. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala o Omnitron nos nós registrados. Comece com `--dry-run`; `--keep` controla as versões mantidas. Uma árvore de trabalho com alterações pendentes exige `--allow-dirty`. |
| `omnitron secret generate <key>` | Gera um segredo no cofre sem exibir seu valor. `--bytes` aceita 16–1024, padrão 32; `--encoding` aceita base64, base64url ou hex. |
| `omnitron secret copy <from> <to>` | Copia um valor entre chaves do cofre sem exibi-lo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Gera uma senha RPC e um valor de autenticação bitcoind pareados. Exige `--user-key` e `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspeciona serviços de hosts remotos sem alterá-los. Seletores opcionais repetíveis: `--unit`, `--path`, `--snap`, `--config`. Chaves de configuração de credenciais são recusadas. |
| `omnitron audit` | Lista alterações do plano de controle, das mais recentes para as mais antigas. Filtre com `--action`, `--resource`, `--actor` e `--before`. Continue uma página com `--before-id <entry-id>`; não combine as duas opções de cursor. `--limit` aceita 1–500, padrão 50. |

Os modos de limpeza de contas pertencem à ferramenta do projeto: `--leftovers` realiza um
censo, `--leftovers rehearse` simula a remoção em transações revertidas
e `--leftovers apply` solicita a remoção efetivada. Inspecione o censo e a
política do projeto antes de aplicar a limpeza.

Os recibos de plano da frota expõem o campo `backupOperations` de cada destino. A CLI e o Console
mostram seus IDs, revisões e recursos antes da aplicação do plano. Os pacotes
concluídos permanecem disponíveis. Uma tentativa finalizada dispensa cancelamento; tentativas ativas
novas ou alteradas exigem uma nova revisão. O rollback automático não possui permissão
para cancelar backups iniciados após o planejamento.

## Recuperação de fleet e ingress do host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita ao nó selecionado que recupere uma
ativação de bundle a partir do seu recibo. Use o recibo gerado pela operação
correspondente; a recuperação não é uma nova release nem um comando para implantar arquivos arbitrários.

`omnitron infra ingress` gerencia o ingress pertencente ao host de forma independente das stacks
de aplicação. `status` lê a geração configurada e a observada; `recover` recupera uma
publicação interrompida. As operações orientadas por manifesto usam a geração esperada
para verificações compare-and-swap, de modo que um plano desatualizado não possa substituir um estado mais recente do proprietário.
Consulte `omnitron infra ingress --help` para ver as operações disponíveis e forneça
o manifesto JSON pertencente ao host e ao proprietário pretendidos.

Para uma janela de manutenção controlada, preserve os domínios, o TLS e as portas
reservadas do proprietário e use `[{ "path": "/", "deny": 503 }]` nas locations de cada rota.
Valide e aplique antes de alterar os serviços ou montagens estáticas do proprietário. O HTTPS retorna
`503`, `Retry-After: 60` e `Cache-Control: no-store`; os demais proprietários mantêm suas
rotas. Guarde a geração anterior e a revisão de manutenção do proprietário para
`infra ingress restore`. Libere o tráfego somente depois que as verificações privadas de prontidão passarem.
Restaurar o ingress altera apenas o roteamento, não os processos nem os dados da aplicação. A manutenção
persiste entre reinicializações do daemon até que haja uma publicação ou restauração explícita.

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
| `omnitron access sign-owner-recovery <manifest>` | Assina o registro revisado no host de comissionamento offline. Forneça `--key-file` e `--output` para gravar o registro público assinado. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permissões RPC efetivas obtidas do daemon em execução |
| `omnitron access users` | Diretório seguro de contas, com cursor de continuação |
| `omnitron access create` | Cria uma conta com uma senha lida de um prompt oculto ou de stdin |
| `omnitron access role` | Alteração de papel com compare-and-swap e revogação de sessão |
| `omnitron access revoke` | Revoga as sessões de uma conta |
| `omnitron node ssh-key` | Inspeciona ou confia explicitamente em uma impressão digital de host |
| `omnitron node ssh` | Shell interativo via Xec |
| `omnitron terminal list` | Lista as sessões pertencentes a este chamador |
| `omnitron terminal close` | Fecha um terminal pertencente ao chamador |

## Workspace de arquivos {#file-workspace}

`omnitron files` compartilha o serviço auditado de arquivos do Console. Os comandos incluem `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` e `upload-abort`. Todos oferecem suporte a `--json`; as mutações verificadas usam uma `--version` observada. Para um único diretório, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` escolhe explicitamente um arquivo compactado ou uma pasta restaurada; `archive-formats --node <source> --to-node <destination>` sonda o par de nós. Consulte [Workspace de arquivos](./files.md) para ver flags, exemplos, propriedade, limites e recuperação.

O JSON de parada/status de stack inclui uma `stopOperation` durável com confirmação por nó.
Uma resposta perdida fica não confirmada, e a CLI encerra com erro até que cada nó obrigatório
reconheça a parada. Consulte [paradas confirmadas de stack](./projects.md#confirmed-stack-stops)
para ver novas tentativas, vínculos de alocação existentes e pré-requisitos de atualização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que cada componente faz
- [Daemon](./daemon.md) — o que `up` / `down` realmente fazem
- [Referência de serviços](./services-reference.md) — a superfície RPC alvo de cada
  comando da CLI
- [Console](./console.md) — o equivalente em GUI
