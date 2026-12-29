---
id: "pt-br/omnitron/projects"
slug: "/pt-br/docs/omnitron/projects"
title: "Projetos e stacks"
description: "Crie ou registre projetos Xec e Kysera, opere comandos pontuais e supervisione aplicações em ambientes nomeados."
locale: "pt-br"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Projetos e stacks {#projects-and-stacks}

Registre um repositório uma única vez. Um projeto é dono de suas aplicações e bibliotecas internas;
uma stack seleciona as aplicações, a infraestrutura e o posicionamento para um ambiente nomeado.
`local`, `test`, `stage` e `prod` são nomes comuns de stacks, não projetos separados.
Uma stack pode ser executada em uma única máquina ou abranger vários nós, combinando processos, contêineres
e serviços externos configurados explicitamente.

| Limite | Controla | Não implica |
| --- | --- | --- |
| Projeto | Repositório, definições de aplicações, bibliotecas internas, configurações de stacks | Um único servidor ou um único ambiente |
| Stack | Seleção de aplicações, sobrescritas de serviços, nós, política de implantação | Um novo projeto ou uma cópia do código-fonte |
| Posicionamento | Uma aplicação/serviço específico em um nó físico | Propriedade sobre toda a stack |
| Conexão de serviço | Destino explícito e credenciais de um consumidor | Permissão para implantar ou parar o provedor |

Mantenha o código interno compartilhado em pacotes do workspace. Obtenha bibliotecas versionadas de forma independente
no [registro de pacotes do Omnitron](../getting-started/package-registry.md) e fixe suas versões. Um checkout de desenvolvimento é uma
sobrescrita local explícita, não uma dependência de produção no sistema de arquivos de outro repositório.

## Escolha um projeto a partir de sua carga de trabalho {#choose-a-project}

O Omnitron 0.4.15 oferece escolhas independentes para automação, armazenamento e supervisão em **Projects → Create project**. Escolha uma tarefa abaixo para ver o comando CLI correspondente. Execute cada exemplo em seu próprio diretório vazio.

:::tabs{label="Escolha um projeto independente"}
:::tab{label="Xec" value="xec"}
Use o Xec para uma verificação sob demanda do repositório. O modelo inicial possui apenas uma dependência de tempo de execução, `@xec-sh/core`.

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

O comando cria `starter_events` em `starter.sqlite`, insere um evento por meio do executor Kysera e o lê de volta pelo seu ID. Para um banco de dados PostgreSQL ou MySQL existente, selecione `--database postgresql` ou `--database mysql` na criação e forneça `PROJECT_OBSERVATIONS_DATABASE_URL` ao executar o comando. Use um banco de dados no qual o exemplo possa criar uma tabela e gravar um registro.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combine os dois para uma tarefa que precise deixar um resultado durável, como registrar o desfecho de uma verificação local.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

O Xec verifica os programas e invoca o comando de dados. A saída inclui o ID do evento salvo. Cada nova invocação grava uma linha. O manifesto inclui o Xec, o executor Kysera, o Kysely e o driver SQLite. Adicione suas consultas de relatório e agendamento quando a carga de trabalho exigir.
:::
:::

Cada exemplo é executado até a conclusão e declara zero stacks. Se um processo precisar permanecer online, selecione `--service node` para um worker simples ou `--service titan` para o ciclo de vida de aplicação do Titan. O Omnitron então declara uma stack `dev` e observa a prontidão do worker. Você pode combinar qualquer um dos serviços com as mesmas escolhas de automação e armazenamento.

Para operar a tarefa por meio do controlador, gere sua definição no diretório do projeto com `npm run --silent pipeline`. O README gerado orienta você pelas etapas de verificação, salvamento, revisão e inicialização dessa definição exata. Sua execução e saída aparecem em **Pipelines** no workspace do sistema. A revisão fixa o grafo e o diretório de trabalho. A execução usa o código-fonte e as dependências presentes ali quando a execução começa.

A [entrevista do Studio](./studio.md#try-agent-studio) oferece uma maneira guiada de escolher os mesmos recursos e inspecionar seus efeitos antes de criar arquivos.

## Traga um projeto Xec ou Kysera existente {#bring-an-existing-project}

A partir do repositório ou membro de workspace que você deseja gerenciar, inspecione as declarações de pacote detectadas, gere a configuração e registre o diretório.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

A pré-visualização lê manifestos de pacotes e membros de workspace declarados do npm, Yarn ou pnpm. A gravação adiciona apenas `omnitron.config.ts` com `apps` e `stacks` vazios. Seus scripts, dependências, arquivo de lock e banco de dados existentes mantêm seu ciclo de vida atual. Caso já exista uma configuração no repositório, faça uma revisão e prossiga diretamente para o registro.

## Comece com uma única configuração {#start-with-one-configuration}

Defina as aplicações uma vez no `omnitron.config.ts` da raiz e descreva os ambientes
no mapa `stacks`. Registre a raiz e use a mesma identidade de projeto em todos os lugares:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulte [configuração](./configuration.md), [sobrescritas de infraestrutura](./infrastructure.md#stack-level-overrides)
e [admissão de releases](./releases.md); a promoção de uma release não gera outro projeto.

## Componha configurações em um repositório grande {#compose-configurations-in-a-large-repository}

Um diretório de configuração mantido de forma independente dentro do mesmo repositório pode
contribuir com stacks para o seu proprietário. Ele continua sendo uma fonte de configuração, não outro
workspace no menu de projetos. Cada stack de origem recebe um nome explícito e único no
projeto proprietário:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

O Console expõe a mesma operação em **Projects → Import stacks**. O diretório
deve ser resolvido dentro do repositório registrado; links simbólicos não podem escapar desse limite.
Mapeie todas as stacks de origem configuradas e criadas por usuários. Uma colisão de nomes é recusada.
A configuração é código executável do projeto: importá-la é uma operação de administrador.

Um novo `project add` para um diretório que já pertence a um projeto registrado é recusado
com orientação para importar suas stacks. As configurações do projeto mostram as fontes de configuração;
a navegação continua sendo **projeto → stack**.

## Consolide um registro antigo sem interromper as aplicações {#consolidate-an-older-registration-without-interrupting-applications}

Se um subdiretório do repositório foi registrado anteriormente como `sample-research`, anexe
sua identidade de tempo de execução existente de forma explícita:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Isso remove atomicamente o projeto separado do catálogo e atribui sua configuração
a `sample`. Não para, reinicia nem renomeia processos. Configurações de inicialização automática, segredos,
checkpoints, identidades de logs/métricas e registros de experimentos existentes mantêm seus
namespaces originais. As operações de stack da CLI resolvem nomes públicos para esses namespaces.
`omnitron logs sample/research/api` resolve a mesma aplicação que seu nome antigo.
Diagnósticos de processo de baixo nível ainda podem exibir o nome de tempo de execução mantido.

Logs e métricas de todo o projeto incluem fontes de configuração pertencentes ao projeto; selecionar uma
stack os restringe a essa fonte. O Console restaura uma seleção salva do registro
anterior dentro do projeto proprietário. O mapa de infraestrutura usa a mesma propriedade.

O RPC exige `expectedRevision`; a CLI e o Console fornecem a revisão do catálogo que
leram. Uma alteração concorrente recusa a operação em vez de sobrescrevê-la. A propriedade da configuração
e a remoção do registro anterior do projeto são confirmadas juntas no SQLite com durabilidade
síncrona FULL. A recuperação e a enumeração de backups do banco de dados incluem todas as fontes.

Para desfazer apenas a mudança de propriedade, sem reverter o histórico mais recente:

```bash
omnitron project configuration detach sample research
```

Isso restaura o antigo registro autônomo e preserva seu estado de tempo de execução.
Não restaure um banco de dados de daemon antigo completo sobre telemetria mais recente para desfazer uma importação.
Um proprietário com configurações importadas não pode ser removido até que elas sejam desanexadas.

## Reutilize um serviço entre fronteiras de projetos {#reuse-a-service-across-project-boundaries}

Um projeto consumidor não importa a configuração do provedor nem compartilha seu ciclo de vida.
Declare um destino externo usando `serviceOverrides.external` de uma stack; vincule
as credenciais do consumidor por meio dos recursos de segredos do projeto. O provedor continua
responsável por sua implantação, dados e disponibilidade. Parar o consumidor não deve
parar esse provedor nem remover seus dados. Use credenciais separadas e com privilégio mínimo para
cada stack consumidora, com uma versão explícita de API/protocolo e política de compatibilidade.

Hoje essas conexões são endpoints explícitos. Uma sobrescrita externa desabilita o
provisionamento local desse serviço; a topologia relata evidências de configuração, não prova
de tráfego ativo ou saúde. Descoberta de contratos entre projetos, seleção automática de provedor
e rollout consciente de consumidores são recursos futuros do plano de controle, não
permissões implícitas por um endpoint ou um nome de exibição compartilhado.

Consulte o [workspace de topologia](./topology.md) e o
[contrato resiliente do plano de controle](./resilient-control-plane.md) para entender a distinção
entre posicionamento desejado, estado observado e execução admitida.


## Verifique a inicialização de uma stack standalone {#verify-a-standalone-stack-start}

Para manter uma stack local em código revisado enquanto o checkout do desenvolvedor muda,
[prepare e selecione uma release local](./releases.md#pin-a-local-stack). Registre a
seleção para cada stack. Seus diretórios de trabalho e dados persistentes permanecem
vinculados ao projeto registrado.
Um caminho de checkout não é prova de modo de desenvolvimento: inspecione a identidade de release
da aplicação em execução. Consulte [modo de desenvolvimento e uma release selecionada](./releases.md#development-mode-and-a-selected-release)
para conhecer o limite atual de seleção em toda a stack e o comportamento de HMR.

Antes de iniciar uma stack local, abra **Stacks → Diagnose** ou execute
`omnitron stack diagnose sample local`. Essa verificação somente leitura mostra quem gerencia
cada serviço e quais pré-requisitos podem ser verificados enquanto as aplicações estão paradas.

Quando você pretende iniciar a stack, execute `omnitron --json stack start sample local`.
Verifique o código de saída, `data.outcome` e as contagens `data.online` e `data.total`.
Uma inicialização parcial retorna código de saída 1. Se a conexão cair, leia o estado
atual antes de enviar outra inicialização.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Abra a seção **Applications** da stack no Console ou leia as linhas **Apps**
no status da CLI. **Process** e **Health** são colunas separadas: processos online
podem ter falhado em verificações de domínio. O resumo de saúde da stack identifica avisos,
falhas e observações ausentes; o detalhe mantém a aplicação e o nó.
**Start prerequisites** verifica a configuração e o provisionamento sem iniciar
nada. Consulte [leituras de processo e saúde](./diagnostics.md#process-health-and-start-prerequisites).

Implantações standalone usam o fluxo comum de inicialização. Em um cluster HA
inscrito, um operador recuperando uma instalação parada anteriormente pode
[retomar sua release verificada](#resume-installed-applications).

## Paradas confirmadas de stack {#confirmed-stack-stops}

No Console, escolha **Review stop…** no cartão de uma stack ou na página de detalhes dela. O mesmo inventário somente leitura está disponível para visualizadores com
`omnitron --json stack stop <project> <stack> --dry-run`. Cada linha identifica o nó, o registro de runtime,
as aplicações e os contêineres. Um owner indisponível ou um vínculo de origem ausente
aparece com o respectivo motivo e impede a confirmação. Abrir ou fechar a revisão
não altera a retomada automática nem cria uma operação de parada.

Escolha se deseja parar **aplicações e infraestrutura** (o padrão) ou
**somente aplicações**, mantendo os contêineres da stack. Para a segunda opção, use
`--keep-infrastructure` tanto na revisão quanto na execução:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operadores podem confirmar o inventário revisado no Console. Para automação, passe
o `data.digest` retornado para o mesmo comando com `--review <digest>`.
Administradores locais que estejam preparando uma transição a frio de runtime também podem passar
`--for-runtime <artifact>` (mantendo a infraestrutura inativa e preservando backups)
e `--backup-window-minutes <1-60>` (padrão `15`).
O digest vincula tanto o modo escolhido quanto o inventário de aplicações e recursos.
Alterar o modo, a geração de processo, a alocação ou a lista de recursos exige uma nova revisão.
Um código de saída diferente de zero e um digest nulo significam que não foi possível verificar o impacto completo.
Após uma queda de rede incerta, inspecione o estado confirmado com
`omnitron stack confirm-stop` / `stack confirm-start` (consulte a [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara um plano com verificação de propriedade em
**todos os nós participantes antes de enviar qualquer parada**. Cada nó registra uma identidade
de operação em seu journal SQLite privado, as gerações atuais das aplicações e
os IDs imutáveis dos contêineres Docker. Os planos expiram após dez minutos antes da execução.
A preparação não para aplicações nem remove contêineres.

Uma vez admitido, o controlador desabilita de forma durável a retomada automática da stack. O owner
de processo persiste uma barreira de execução separada antes de encerrar qualquer coisa. Essa barreira
também rejeita reinicializações de watchers, escalonamento e inicializações de recuperação automática. Uma
nova inicialização explícita da stack só pode limpá-la depois que a parada anterior for confirmada.

No modo padrão, as aplicações são encerradas antes da respectiva infraestrutura.
A reconciliação de infraestrutura e o provisionamento já admitido são drenados antes da
remoção graciosa dos contêineres. Os volumes Docker são mantidos. Uma falha no encerramento de processo
impede a remoção da infraestrutura naquele nó.

Com `--keep-infrastructure`, o encerramento das aplicações e sua barreira de execução são
os mesmos, mas os contêineres existentes, a propriedade da infraestrutura e o inventário de
destinos remotos permanecem. A release selecionada não muda. A retomada automática das aplicações
fica desabilitada em ambos os modos: manter os contêineres não reativa as aplicações
após uma reinicialização do backend ou do owner. Use uma inicialização explícita da stack quando a manutenção
terminar. Portanto, uma stack com aplicações paradas pode ter infraestrutura em execução;
inspecione `stack runtime` e os diagnósticos de infraestrutura separadamente. Outras stacks
e conexões RPC dos nós continuam disponíveis.

O nó retorna um recibo durável somente após a confirmação do encerramento dos processos,
da retirada dos serviços RPC e do resultado de infraestrutura solicitado: ausência de contêineres
para uma parada completa, ou os mesmos IDs de contêineres mantidos para uma parada apenas de aplicações.
Uma alteração no inventário de contêineres mantidos deixa a operação não confirmada. Tentar novamente uma identidade de operação
reconcilia seu recibo; um recibo antigo não pode confirmar uma geração de aplicação
posterior. Um timeout ou perda de conexão permanece **não confirmado**. Isso não significa
que as aplicações pararam e não aciona um fallback que encerra processos
apenas pelo nome do app, porta ou diretório.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

A resposta inclui `stopOperation`: sua identidade, fase, intenção confirmada,
resultados por nó e motivos de diagnóstico. O Console usa o mesmo estado persistido,
inclusive após recarregar a página ou o backend. Uma parada com falha mantém os recursos necessários
para reconciliação; conclua-a antes de iniciar um novo deployment. Toda parada iniciada por usuário
registra sucesso ou falha na trilha de auditoria.

### Retomar aplicações instaladas {#resume-installed-applications}

Depois que um operador confirma uma parada assinada, o controlador eleito pode retomar as mesmas aplicações instaladas em seus nós originais. Use **Resume installed apps** no Console ou execute:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Cada nó ainda deve estar vinculado à stack de origem e manter as gerações de processo paradas e os artefatos de release verificados. A parada deve identificar a operação exata de cada nó e não pode ter removido nenhum contêiner. Uma mudança de posicionamento, capacidade de owner ausente, recibo antigo sem ID de operação do nó ou instalação ausente impede a recuperação. Revise uma nova parada para substituir um recibo antigo. Use deployment quando uma aplicação precisar de uma release ou configuração diferente.

O owner de processo vincula a geração da aplicação, a configuração de inicialização, o manifesto, o arquivo compactado e a árvore instalada na inicialização verificada. Uma atualização do backend por si só não consegue reconstruir essa evidência para um owner antigo. Aplicações Node clássicas devem confirmar prontidão via IPC em até 30 segundos (por exemplo, `process.send?.("ready")`).

A preparação verifica todos os nós antes da primeira inicialização. Cada owner retoma suas aplicações na ordem de dependência. Um nó confirma sucesso somente após observar todas elas online. O resultado identifica a operação, os nós individuais, as aplicações observadas, o horário e o motivo da falha. Uma confirmação perdida dispara a leitura do recibo durável do nó. O controlador interrompe o envio no primeiro alvo incerto. A CLI retorna um código de saída diferente de zero para um resultado parcial ou não confirmado.

Use o status da stack para inspecionar a `resumeOperation` persistida após uma desconexão. Uma observação descreve as aplicações naquele instante. Para verificar a integridade atual, inspecione os posicionamentos ativos da stack e os diagnósticos das aplicações. Após uma inicialização parcial, inspecione os nós afetados e, em seguida, revise e conclua uma nova parada antes de outra tentativa de recuperação. A recuperação mantém em vigor a política de inicialização automática que havia sido desabilitada anteriormente.

### Alocações existentes e rollout {#existing-allocations-and-rollout}

Configurações de nó geradas carregam `managedOrigin: { project, stack }` e
`infrastructureOwnership: 'controller'`. A stack de origem detém o provisionamento e
as migrações; a alocação local gerada usa conexões explícitas já resolvidas e
inicia aplicações sem inventar outra stack de infraestrutura. Consulte
[propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership). Tanto a
parada remota pelo controlador quanto uma parada direta dessa stack local gerada usam o
mesmo protocolo vinculado à origem, incluindo sua infraestrutura. A publicação preserva
o vínculo e impede que uma alocação de outra stack seja substituída.
Uma alocação existente sem vínculo exige uma migração explícita e verificada por evidências;
um novo controlador nunca deduz propriedade pelo nome do projeto. Owners antigos e
nós que não possuem esse protocolo devem ser atualizados antes que a parada remota confirmada esteja
disponível. Um destinatário deve confirmar explicitamente `keepInfrastructure: true` em seu
inventário/plano e recibo para uma parada apenas de aplicações. Um destinatário legado que
ignore o campo é recusado durante a preparação, antes que qualquer nó seja parado; o
controlador nunca faz a substituição silenciosa por uma parada completa. Esse é um pré-requisito
de ativação, não um modo de compatibilidade automático.

O namespace legado `project/deployed/app` ainda suporta uma stack de origem por
projeto em um nó. Stacks de origem simultâneas no mesmo nó exigem o modelo canônico
de alocação descrito em [G09](./release-readiness.md); colisões são recusadas enquanto isso.
Os destinos de deployment são registrados de forma durável antes do início do trabalho remoto. A parada mescla
esse journal com a declaração atual e retém os destinos removidos entre
reinicializações do controlador; as obrigações são limpas somente após todos os recibos e uma
revisão correspondente do journal. Mesmo uma mudança de uma declaração remota para local não apaga
as obrigações remotas. Deployments feitos antes da existência desse journal exigem um
inventário inicial auditado; fontes históricas indisponíveis permanecem como lacunas explícitas.
O inventário do Docker deve ser legível em todos os nós participantes; um daemon do Docker
indisponível não é interpretado como um inventário vazio. Esses limites mantêm o
portão do ciclo de vida completo aberto até que a migração de alocações e a aceitação da frota sejam aprovadas.
