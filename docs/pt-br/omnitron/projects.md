---
id: "pt-br/omnitron/projects"
slug: "/pt-br/docs/omnitron/projects"
title: "Projetos e stacks"
description: "Crie ou registre projetos Xec e Kysera, execute comandos pontuais e supervisione aplicações em ambientes nomeados."
locale: "pt-br"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Projetos e stacks {#projects-and-stacks}

Registre um repositório uma única vez. Um projeto é dono de suas aplicações e bibliotecas internas;
uma stack seleciona as aplicações, a infraestrutura e o posicionamento para um ambiente nomeado.
`local`, `test`, `stage` e `prod` são nomes comuns de stack, não projetos separados.
Uma stack pode ser executada em uma única máquina ou abranger vários nós, combinando processos, contêineres
e serviços externos configurados explicitamente.

| Fronteira | Possui | Não implica |
| --- | --- | --- |
| Projeto | Repositório, definições de aplicação, bibliotecas internas, configurações de stack | Um único servidor ou um único ambiente |
| Stack | Seleção de aplicações, sobrescritas de serviço, nós, política de implantação | Um novo projeto ou uma cópia do código-fonte |
| Posicionamento | Uma aplicação/serviço específico em um nó físico | Propriedade de toda a stack |
| Conexão de serviço | Destino explícito e credenciais de um consumidor | Permissão para implantar ou parar o provedor |

Mantenha código interno compartilhado em pacotes do workspace. Obtenha bibliotecas com versionamento independente
no [registro de pacotes do Omnitron](../getting-started/package-registry.md) e trave suas versões. Um checkout de desenvolvimento é uma sobrescrita local explícita, não uma dependência de produção do sistema de arquivos de outro repositório.

## Escolha um projeto conforme a carga de trabalho {#choose-a-project}

O Omnitron 0.4.15 oferece opções independentes de automação, armazenamento e supervisão em **Projetos → Criar projeto**. Escolha uma tarefa abaixo para ver o comando de CLI correspondente. Execute cada exemplo em seu próprio diretório vazio.

:::tabs{label="Escolha um projeto independente"}
:::tab{label="Xec" value="xec"}
Use o Xec para uma verificação sob demanda do repositório. O projeto inicial tem uma única dependência de runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

O comando verifica os programas gerados com o Node, imprime os nomes dos arquivos e encerra. Estenda `starter-task.js` com o trabalho que sua verificação deve executar.
:::
:::tab{label="Kysera" value="kysera"}
Use o Kysera quando um script precisar armazenar e recuperar dados. O SQLite permite testar todo o fluxo na sua máquina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

O comando cria `starter_events` em `starter.sqlite`, insere um evento pelo executor do Kysera e o lê de volta pelo seu ID. Para um banco de dados PostgreSQL ou MySQL existente, selecione `--database postgresql` ou `--database mysql` na criação e forneça `PROJECT_OBSERVATIONS_DATABASE_URL` ao executar o comando. Use um banco de dados onde o exemplo possa criar uma tabela e gravar uma linha.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combine os dois para uma tarefa que precisa deixar um resultado durável, como registrar o desfecho de uma verificação local.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

O Xec verifica os programas e invoca o comando de dados. A saída inclui o ID do evento salvo. Cada nova invocação grava uma linha. O manifesto inclui o Xec, o executor do Kysera, o Kysely e o driver do SQLite. Adicione suas consultas de relatório e agendamento quando a carga de trabalho exigir.
:::
:::

Cada exemplo executa até concluir e não declara nenhuma stack. Se um processo precisar permanecer online, selecione `--service node` para um worker simples ou `--service titan` para o ciclo de vida de aplicação do Titan. O Omnitron então declara uma stack `dev` e observa a prontidão do worker. Você pode combinar qualquer um dos serviços com as mesmas opções de automação e armazenamento.

Para operar a tarefa pelo controlador, gere sua definição no diretório do projeto com `npm run --silent pipeline`. O README gerado orienta você a verificar, salvar, revisar e iniciar exatamente essa definição. A execução e a saída aparecem em **Pipelines** no workspace do sistema. A revisão fixa o grafo e o diretório de trabalho. A execução usa o código-fonte e as dependências presentes ali no momento em que é iniciada.

A [entrevista do Studio](./studio.md#try-agent-studio) oferece uma forma guiada de escolher os mesmos recursos e inspecionar seus efeitos antes de criar arquivos.

## Traga um projeto Xec ou Kysera existente {#bring-an-existing-project}

A partir do repositório ou membro do workspace que você deseja gerenciar, inspecione as declarações de pacote detectadas, gere a configuração e, em seguida, registre o diretório.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

A prévia lê os manifestos de pacote e os membros de workspace npm, Yarn ou pnpm declarados. A gravação adiciona apenas `omnitron.config.ts` com `apps` e `stacks` vazios. Seus scripts, dependências, arquivo de lock e banco de dados existentes mantêm o ciclo de vida atual. Se o repositório já possuir uma configuração, revise-a e vá diretamente para o registro.

## Comece com uma única configuração {#start-with-one-configuration}

Defina as aplicações uma única vez no `omnitron.config.ts` da raiz e descreva os ambientes
no mapa `stacks`. Registre a raiz e use a mesma identidade de projeto em todo lugar:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulte [configuração](./configuration.md), [sobrescritas de infraestrutura](./infrastructure.md#stack-level-overrides)
e [admissão de releases](./releases.md). Avançar uma release não cria outro projeto.

## Componha configurações em um repositório grande {#compose-configurations-in-a-large-repository}

Um diretório de configuração mantido de forma independente dentro do mesmo repositório pode
contribuir com stacks para seu proprietário. Ele continua sendo uma fonte de configuração, e não outro
workspace no menu de projetos. Cada stack de origem recebe um nome explícito e exclusivo no
projeto proprietário:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

O Console expõe a mesma operação em **Projetos → Importar stacks**. O diretório
deve resolver dentro do repositório registrado; links simbólicos não podem escapar desse limite.
Mapeie todas as stacks de origem configuradas e criadas por usuários. Um conflito de nome é recusado.
A configuração é código executável do projeto: importá-la é uma operação de administrador.

Um novo `project add` para um diretório já pertencente a um projeto registrado é recusado,
com orientação para importar suas stacks. As configurações do projeto exibem as fontes de configuração;
a navegação continua sendo **projeto → stack**.

## Consolide um registro antigo sem interromper aplicações {#consolidate-an-older-registration-without-interrupting-applications}

Se um subdiretório do repositório foi registrado anteriormente como `sample-research`, anexe
sua identidade de runtime existente explicitamente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Isso remove atomicamente o projeto separado do catálogo e atribui sua configuração
a `sample`. Isso não para, reinicia nem renomeia processos. Configurações de inicialização automática, segredos,
checkpoints, identidades de logs/métricas e registros de experimentos existentes mantêm seus
namespaces originais. As operações de stack da CLI resolvem nomes públicos para esses namespaces.
`omnitron logs sample/research/api` resolve a mesma aplicação que seu nome anterior.
Diagnósticos de processo de baixo nível ainda podem exibir o nome de runtime preservado.

Logs e métricas de todo o projeto incluem as fontes de configuração pertencentes a ele; selecionar uma única
stack restringe os dados a essa fonte. O Console restaura uma seleção salva do registro
anterior dentro do projeto proprietário. O mapa de infraestrutura usa a mesma propriedade.

O RPC exige `expectedRevision`; a CLI e o Console fornecem a revisão do catálogo que
leram. Uma alteração concorrente recusa a operação em vez de sobrescrevê-la. A propriedade da configuração
e a remoção do registro anterior do projeto são confirmadas juntas no SQLite com durabilidade
síncrona FULL. A recuperação e a enumeração de backup do banco de dados incluem todas as fontes.

Para desfazer apenas a mudança de propriedade, sem reverter o histórico mais recente:

```bash
omnitron project configuration detach sample research
```

Isso restaura o registro independente anterior e preserva seu estado de runtime.
Não restaure um banco de dados completo antigo do daemon sobre telemetria mais recente para desfazer uma importação.
Um proprietário com configurações importadas não pode ser removido até que elas sejam desanexadas.

## Reutilize um serviço entre fronteiras de projeto {#reuse-a-service-across-project-boundaries}

Um projeto consumidor não importa a configuração do provedor nem compartilha seu ciclo de vida.
Declare um destino externo usando `serviceOverrides.external` de uma stack; vincule
as credenciais do consumidor por meio dos recursos de segredos do projeto. O provedor continua
responsável por sua implantação, seus dados e sua disponibilidade. Parar o consumidor não deve
parar esse provedor nem remover seus dados. Use credenciais separadas e de menor privilégio para
cada stack consumidora, com uma versão explícita de API/protocolo e uma política de compatibilidade.

Hoje essas conexões são endpoints explícitos. Uma sobrescrita externa desativa o provisionamento
local desse serviço; a topologia relata evidências de configuração, não prova
de tráfego real ou saúde. Descoberta de contratos entre projetos, seleção automática de provedores
e rollout consciente de consumidores são recursos futuros do control plane, não
permissões implícitas por um endpoint ou por um nome de exibição compartilhado.

Consulte o [workspace de topologia](./topology.md) e o
[contrato resiliente do control plane](./resilient-control-plane.md) para entender a distinção
entre posicionamento desejado, estado observado e execução admitida.


## Verifique a inicialização de uma stack independente {#verify-a-standalone-stack-start}

Para manter uma stack local em código revisado enquanto o checkout do desenvolvedor muda,
[prepare e selecione uma release local](./releases.md#pin-a-local-stack). Registre a
seleção para cada stack. Seus diretórios de trabalho e dados persistentes permanecem
vinculados ao projeto registrado.
Um caminho de checkout não é prova de modo de desenvolvimento: inspecione a identidade de release
da aplicação em execução. Consulte [modo de desenvolvimento e release selecionada](./releases.md#development-mode-and-a-selected-release)
para conhecer o limite atual de seleção para toda a stack e o comportamento de HMR.

Antes de iniciar uma stack local, abra **Stacks → Diagnosticar** ou execute
`omnitron stack diagnose sample local`. Essa verificação somente leitura mostra quem gerencia
cada serviço e quais pré-requisitos podem ser verificados enquanto as aplicações estão paradas.

Quando quiser iniciar a stack, execute `omnitron --json stack start sample local`.
Verifique o código de saída, `data.outcome` e as contagens `data.online` e `data.total`.
Uma inicialização parcial retorna código de saída 1. Se a conexão cair, leia o estado atual
antes de enviar outra inicialização.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Abra a seção **Aplicações** da stack no Console ou leia as linhas de **Apps**
no status da CLI. **Processo** e **Saúde** são colunas separadas: processos online
podem apresentar falhas em verificações de domínio. O resumo de saúde da stack identifica avisos,
falhas e observações ausentes; os detalhes preservam a aplicação e o nó.
**Pré-requisitos de inicialização** verifica a configuração e o provisionamento sem iniciar
nada. Consulte [leituras de processo e saúde](./diagnostics.md#process-health-and-start-prerequisites).

Implantações independentes usam o fluxo comum de inicialização. Em um cluster HA
registrado, um operador recuperando uma instalação parada anteriormente pode
[retomar sua release verificada](#resume-installed-applications).

## Paradas confirmadas de stacks {#confirmed-stack-stops}

No Console, escolha **Revisar parada…** no cartão de uma stack ou na página de detalhes dela. O mesmo
inventário somente leitura está disponível para visualizadores com
`omnitron --json stack stop <project> <stack> --dry-run`. Cada linha identifica o nó, o registro de runtime,
as aplicações e os contêineres. Um proprietário indisponível ou um vínculo de origem ausente
aparece com o respectivo motivo e impede a confirmação. Abrir ou fechar a revisão
não altera a retomada automática nem cria uma operação de parada.

Escolha se deseja parar **aplicações e infraestrutura** (o padrão) ou
**somente aplicações**, mantendo os contêineres da stack. Na segunda opção, use
`--keep-infrastructure` tanto na revisão quanto na execução:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Os operadores podem confirmar o inventário revisado no Console. Para automação, passe
o `data.digest` retornado ao mesmo comando com `--review <digest>`.
Administradores locais que estiverem preparando uma transição a frio do runtime também podem passar
`--for-runtime <artifact>` (mantendo a infraestrutura a frio e retendo backups)
e `--backup-window-minutes <1-60>` (padrão `15`).
O digest vincula o modo escolhido, bem como o inventário de aplicações e recursos.
Alterar o modo, a geração de processo, a alocação ou a lista de recursos exige uma nova revisão.
Um código de saída diferente de zero e um digest nulo indicam que não foi possível verificar o impacto completo.
Após uma queda incerta de rede, inspecione o estado de uma parada geral, local ou com `--keep-infrastructure`
usando `omnitron stack status <project> <stack>` (verificando `stopOperation`).
Para paradas remotas **completas** (sem `--keep-infrastructure`), confirme o estado com
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`;
para releases imutáveis selecionadas em destinatários inscritos, confirme inicializações com
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>`
(consulte [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara um plano com verificação de propriedade em
**cada nó participante antes de enviar qualquer parada**. Cada nó registra uma identidade
de operação em seu diário SQLite privado, as gerações atuais das aplicações e os
IDs imutáveis dos contêineres Docker. Os planos não executados expiram após dez minutos.
A preparação não para aplicações nem remove contêineres.

Uma vez admitida a operação, o controlador desabilita de forma durável a retomada automática da stack. O proprietário
de processos persiste uma barreira de execução separada antes de encerrar qualquer coisa. Essa barreira
também rejeita reinicializações de watcher, escalonamento e inicializações de recuperação automática. Uma nova
inicialização explícita da stack só pode removê-la após a confirmação da parada anterior.

No modo padrão, as aplicações são encerradas antes da infraestrutura.
A reconciliação de infraestrutura e o provisionamento já admitido são drenados antes da
remoção controlada dos contêineres. Os volumes Docker são mantidos. Uma falha no encerramento de processo
impede a remoção da infraestrutura naquele nó.

Com `--keep-infrastructure`, o encerramento das aplicações e a barreira de execução são
os mesmos, mas os contêineres existentes, a propriedade da infraestrutura e o inventário de
alvos remotos permanecem inalterados. A release selecionada não muda. A retomada automática das aplicações
fica desabilitada em ambos os modos: manter os contêineres não reabilita as aplicações
após a reinicialização do backend ou do proprietário. Use uma inicialização explícita da stack quando a manutenção for
concluída. Portanto, uma stack com aplicações paradas pode ter infraestrutura em execução;
inspecione `stack runtime` e os diagnósticos de infraestrutura separadamente. Outras stacks
e conexões RPC de nós permanecem disponíveis.

O nó retorna um recibo durável somente após a confirmação do encerramento dos processos, da retirada dos
serviços RPC e do resultado solicitado para a infraestrutura: ausência de contêineres
em uma parada completa ou os mesmos IDs de contêineres mantidos em uma parada somente de aplicações.
Um inventário alterado de contêineres mantidos deixa a operação não confirmada. Tentar novamente uma identidade de operação
reconcilia o respectivo recibo; um recibo antigo não pode confirmar uma geração posterior da aplicação.
Um tempo limite esgotado ou uma conexão perdida permanece **não confirmado**. Isso não significa
que as aplicações pararam e não aciona um fallback que encerra processos apenas pelo
nome simples da aplicação, porta ou diretório.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

A resposta inclui `stopOperation`: sua identidade, fase, intenção registrada,
resultados por nó e motivos de diagnóstico. O Console usa o mesmo estado persistido,
inclusive após recarregar a página ou o backend. Uma parada com falha mantém os recursos necessários
para reconciliação; conclua-a antes de iniciar uma nova implantação. Toda parada solicitada por usuário
registra o sucesso ou a falha na trilha de auditoria.

### Retomar aplicações instaladas {#resume-installed-applications}

Após um operador confirmar uma parada assinada, o controlador eleito pode retomar as mesmas aplicações instaladas em seus nós originais. Use **Retomar aplicações instaladas** no Console ou execute:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Cada nó ainda deve estar vinculado à stack de origem e manter as gerações de processo paradas e os artefatos de release verificados. A parada deve identificar a operação exata de cada nó e não pode ter removido nenhum contêiner. Uma mudança de posicionamento, a ausência de capacidade no proprietário, um recibo antigo sem ID de operação do nó ou uma instalação ausente impedem a recuperação. Revise uma nova parada para substituir um recibo mais antigo. Use a implantação quando uma aplicação precisar de outra release ou configuração.

O proprietário de processos vincula a geração da aplicação, a configuração de inicialização, o manifesto, o arquivo compactado e a árvore instalada durante a inicialização verificada. Uma atualização isolada do backend não consegue reconstruir essa evidência para um proprietário antigo. Aplicações Node clássicas devem confirmar a prontidão via IPC em até 30 segundos (por exemplo, `process.send?.("ready")`).

A preparação verifica cada nó antes da primeira inicialização. Cada proprietário retoma suas aplicações em ordem de dependência. Um nó só confirma sucesso após observar todas elas online. O resultado identifica a operação, cada nó, as aplicações observadas, o horário e o motivo da falha. Uma confirmação perdida aciona a leitura do recibo durável do nó. O controlador interrompe o despacho no primeiro destino incerto. A CLI retorna um código de saída diferente de zero para um resultado parcial ou não confirmado.

Use o status da stack para inspecionar o `resumeOperation` persistido após uma desconexão. Uma observação descreve as aplicações naquele instante. Para verificar a integridade atual, inspecione os posicionamentos ativos e os diagnósticos das aplicações da stack. Após uma inicialização parcial, inspecione os nós afetados e, em seguida, revise e conclua uma nova parada antes de tentar outra recuperação. A recuperação mantém em vigor a política de inicialização automática previamente desabilitada.

### Alocações existentes e implantação gradual {#existing-allocations-and-rollout}

As configurações geradas para os nós trazem `managedOrigin: { project, stack }` e
`infrastructureOwnership: 'controller'`. A stack de origem é responsável pelo provisionamento e
pelas migrações; a alocação local gerada usa conexões explícitas já resolvidas e
inicia as aplicações sem inventar outra stack de infraestrutura. Consulte
[propriedade da infraestrutura](./infrastructure.md#infrastructure-ownership). Tanto a
parada remota pelo controlador quanto uma parada direta dessa stack local gerada usam o
mesmo protocolo vinculado à origem, incluindo sua infraestrutura. A publicação preserva
o vínculo e recusa substituir uma alocação pertencente a outra stack.
Uma alocação existente sem vínculo exige uma migração explícita e verificada por evidências;
um novo controlador nunca presume a propriedade a partir do nome do projeto. Proprietários e
nós antigos sem esse protocolo devem ser atualizados antes que a parada remota confirmada esteja
disponível. Um destinatário deve confirmar explicitamente `keepInfrastructure: true` em seu
inventário/plano e no recibo para uma parada somente de aplicações. Um destinatário legado que
ignora esse campo é recusado durante a preparação, antes que qualquer nó seja parado; o
controlador nunca faz a substituição silenciosa por uma parada completa. Esse é um pré-requisito
de ativação, não um modo automático de compatibilidade.

O namespace legado `project/deployed/app` ainda oferece suporte a uma única stack de origem por
projeto em um nó. Stacks de origem simultâneas no mesmo nó exigem o modelo canônico de
alocação definido em [G09](./release-readiness.md); enquanto isso, conflitos são
barrados. Antes do início do trabalho remoto, os alvos de implantação ficam gravados de forma
durável. A parada mescla esse diário com a declaração atual e preserva alvos
removidos entre reinicializações do controlador; as obrigações só são encerradas após cada
recibo e uma revisão correspondente do diário. Nem mesmo a mudança de uma declaração remota
para local apaga obrigações remotas. Implantações feitas antes da existência desse diário exigem um
inventário inicial auditado; fontes históricas indisponíveis permanecem como lacunas explícitas.
O inventário Docker deve estar legível em cada nó participante; um daemon Docker indisponível
não é interpretado como um inventário vazio. Para stacks remotas em
hosts com gerenciador de usuário Linux, `omnitron stack maintenance --user-hold` fixa a execução
estritamente na release remota selecionada da stack e no destinatário inscrito (consulte
[entrega para sistemas Linux](./cluster.md#linux-system-delivery)), e implantações remotas
confirmadas no armazenamento privado padrão do controlador aposentam automaticamente arquivos
compactados de aplicações obsoletos e sem referências assim que duas substituições forem
confirmadas, preservando o rollback (consulte
[aposentadoria de arquivos após confirmação](./releases.md#post-confirmation-archive-retirement)).
Esses limites mantêm aberta a barreira do ciclo de vida completo até que a migração de alocações
e a aceitação da frota sejam aprovadas.
