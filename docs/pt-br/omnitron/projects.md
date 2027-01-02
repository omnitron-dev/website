---
id: "pt-br/omnitron/projects"
slug: "/pt-br/docs/omnitron/projects"
title: "Projetos e stacks"
description: "Crie ou registre projetos Xec e Kysera, execute comandos pontuais e supervisione aplicações em ambientes nomeados."
locale: "pt-br"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Projetos e stacks {#projects-and-stacks}

Registre um repositório uma única vez. Um projeto é dono de suas aplicações e bibliotecas internas;
uma stack seleciona as aplicações, a infraestrutura e o posicionamento para um ambiente nomeado.
`local`, `test`, `stage` e `prod` são nomes comuns de stacks, não projetos separados.
Uma stack pode rodar em uma única máquina ou abranger vários nós, combinando processos, contêineres
e serviços externos configurados explicitamente.

| Limite | Controla | Não implica |
| --- | --- | --- |
| Projeto | Repositório, definições de aplicações, bibliotecas internas, configurações de stack | Um único servidor ou um único ambiente |
| Stack | Seleção de aplicações, sobrescritas de serviços, nós, política de implantação | Um novo projeto ou uma cópia do código-fonte |
| Posicionamento | Uma aplicação ou serviço específico em um nó físico | Propriedade sobre toda a stack |
| Conexão de serviço | Destino e credenciais explícitos de um consumidor | Permissão para implantar ou parar o provedor |

Mantenha o código interno compartilhado em pacotes do workspace. Obtenha bibliotecas versionadas de forma independente
no [registro de pacotes do Omnitron](../getting-started/package-registry.md) e fixe suas versões. Um checkout de desenvolvimento é uma sobrescrita
local explícita, não uma dependência de produção no sistema de arquivos de outro repositório.

## Escolha um projeto a partir de sua carga de trabalho {#choose-a-project}

O Omnitron 0.4.15 oferece opções independentes de automação, armazenamento e supervisão em **Projects → Create project**. Escolha uma tarefa abaixo para ver o comando CLI correspondente. Execute cada exemplo em seu próprio diretório vazio.

:::tabs{label="Escolha um projeto autônomo"}
:::tab{label="Xec" value="xec"}
Use o Xec para uma verificação sob demanda do repositório. O projeto inicial tem uma única dependência de execução, `@xec-sh/core`.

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

O comando cria `starter_events` em `starter.sqlite`, insere um evento por meio do executor Kysera e o lê de volta pelo seu ID. Para um banco de dados PostgreSQL ou MySQL existente, selecione `--database postgresql` ou `--database mysql` na criação e forneça `PROJECT_OBSERVATIONS_DATABASE_URL` ao executar o comando. Use um banco de dados onde o exemplo possa criar uma tabela e gravar uma linha.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combine ambos para uma tarefa que precise deixar um resultado durável, como registrar o resultado de uma verificação local.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

O Xec verifica os programas e invoca o comando de dados. A saída inclui o ID do evento salvo. Cada nova invocação grava uma linha. O manifesto inclui o Xec, o executor Kysera, o Kysely e o driver SQLite. Adicione suas consultas de relatório e agendamento quando a carga de trabalho exigir.
:::
:::

Cada exemplo executa até a conclusão e declara zero stacks. Se um processo precisar permanecer online, selecione `--service node` para um worker simples ou `--service titan` para o ciclo de vida de aplicação do Titan. O Omnitron então declara uma stack `dev` e observa a prontidão do worker. Você pode combinar qualquer um dos dois serviços com as mesmas opções de automação e armazenamento.

Para operar a tarefa por meio do controlador, gere sua definição no diretório do projeto com `npm run --silent pipeline`. O README gerado guia você pelas etapas de verificação, salvamento, revisão e inicialização dessa definição exata. Sua execução e saída aparecem em **Pipelines** no workspace do sistema. A revisão fixa o grafo e o diretório de trabalho. A execução usa o código-fonte e as dependências presentes lá quando a execução é iniciada.

A [entrevista do Studio](./studio.md#try-agent-studio) oferece uma maneira guiada de escolher os mesmos recursos e inspecionar seus efeitos antes de criar arquivos.

## Traga um projeto Xec ou Kysera existente {#bring-an-existing-project}

A partir do repositório ou membro do workspace que você deseja gerenciar, inspecione as declarações de pacote detectadas, gere a configuração e, em seguida, registre o diretório.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

A pré-visualização lê os manifestos de pacote e os membros de workspace declarados para npm, Yarn ou pnpm. A gravação adiciona apenas `omnitron.config.ts` com `apps` e `stacks` vazios. Seus scripts, dependências, lockfile e banco de dados existentes mantêm seu ciclo de vida atual. Caso já exista uma configuração no repositório, faça a revisão dela e siga diretamente para o registro.

## Comece com uma única configuração {#start-with-one-configuration}

Defina as aplicações uma única vez no `omnitron.config.ts` da raiz e descreva os ambientes
em seu mapa `stacks`. Registre a raiz e, depois, use a mesma identidade de projeto em todos os lugares:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulte [configuração](./configuration.md), [sobrescritas de infraestrutura](./infrastructure.md#stack-level-overrides)
e [admissão de releases](./releases.md). A promoção de uma release não gera outro projeto.

## Componha configurações em um repositório grande {#compose-configurations-in-a-large-repository}

Um diretório de configuração mantido de forma independente dentro do mesmo repositório pode
contribuir com stacks para seu proprietário. Ele continua sendo uma fonte de configuração, não outro
workspace no menu de projetos. Cada stack de origem recebe um nome explícito e único no
projeto proprietário:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

O Console expõe a mesma operação por meio de **Projects → Import stacks**. O diretório
deve ser resolvido dentro do repositório registrado; links simbólicos não podem escapar desse limite.
Mapeie todas as stacks de origem configuradas e criadas pelo usuário. Uma colisão de nomes é rejeitada.
A configuração é código executável do projeto: importá-la é uma operação de administrador.

Um novo `project add` para um diretório que já pertence a um projeto registrado é rejeitado
com orientação para importar suas stacks. As configurações do projeto mostram as fontes de configuração;
a navegação continua sendo **projeto → stack**.

## Consolide um registro antigo sem interromper aplicações {#consolidate-an-older-registration-without-interrupting-applications}

Se um subdiretório do repositório tiver sido registrado anteriormente como `sample-research`, anexe
explicitamente sua identidade de execução existente:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Isso remove atomicamente o projeto separado do catálogo e atribui sua configuração
a `sample`. Não para, reinicia nem renomeia processos. Configurações de inicialização automática, segredos,
pontos de verificação, identidades de logs/métricas e registros de experimentos existentes mantêm seus
namespaces originais. As operações de stack na CLI resolvem nomes públicos para esses namespaces.
`omnitron logs sample/research/api` resolve a mesma aplicação que seu nome anterior.
Diagnósticos de processo de baixo nível ainda podem exibir o nome de execução retido.

Logs e métricas de todo o projeto incluem as fontes de configuração pertencentes a ele; selecionar uma
stack os restringe a essa fonte. O Console restaura uma seleção salva do registro anterior
dentro do projeto proprietário. O mapa de infraestrutura usa a mesma propriedade.

O RPC exige `expectedRevision`; a CLI e o Console fornecem a revisão do catálogo que
leram. Uma alteração concorrente rejeita a operação em vez de sobrescrevê-la. A propriedade da
configuração e a remoção do registro do projeto anterior são confirmadas juntas no SQLite com
durabilidade síncrona FULL. A recuperação e a enumeração de backups do banco de dados incluem todas as fontes.

Para desfazer apenas a mudança de propriedade, sem reverter o histórico mais recente:

```bash
omnitron project configuration detach sample research
```

Isso restaura o registro autônomo anterior e preserva seu estado de execução.
Não restaure um banco de dados completo antigo do daemon sobre telemetria mais recente para desfazer uma importação.
Um proprietário com configurações importadas não pode ser removido até que elas sejam desanexadas.

## Reutilize um serviço entre limites de projetos {#reuse-a-service-across-project-boundaries}

Um projeto consumidor não importa a configuração do provedor nem compartilha seu ciclo de vida.
Declare um destino externo usando `serviceOverrides.external` de uma stack; vincule as
credenciais do consumidor por meio dos recursos de segredos do projeto. O provedor continua
responsável por sua implantação, seus dados e sua disponibilidade. Parar o consumidor não deve
parar esse provedor nem remover seus dados. Use credenciais separadas e de privilégio mínimo para
cada stack consumidora, com uma versão explícita de API/protocolo e política de compatibilidade.

Hoje, essas conexões são endpoints explícitos. Uma sobrescrita externa desativa o
provisionamento local desse serviço; a topologia relata evidências de configuração, não prova
de tráfego ativo ou integridade. Descoberta de contratos entre projetos, seleção automática de
provedores e rollout ciente do consumidor são recursos futuros do plano de controle, não
permissões implícitas por um endpoint ou um nome de exibição compartilhado.

Consulte o [workspace de topologia](./topology.md) e o
[contrato do plano de controle resiliente](./resilient-control-plane.md) para a distinção
entre posicionamento desejado, estado observado e execução admitida.


## Verifique a inicialização de uma stack autônoma {#verify-a-standalone-stack-start}

Para manter uma stack local em código revisado enquanto o checkout do desenvolvedor muda,
[prepare e selecione uma release local](./releases.md#pin-a-local-stack). Registre a
seleção para cada stack. Seus diretórios de trabalho e dados persistentes permanecem
vinculados ao projeto registrado.
Um caminho de checkout não é prova do modo de desenvolvimento: inspecione a identidade de release
da aplicação em execução. Consulte [modo de desenvolvimento e uma release selecionada](./releases.md#development-mode-and-a-selected-release)
para conhecer o limite atual de seleção em toda a stack e o comportamento de HMR.

Antes de iniciar uma stack local, abra **Stacks → Diagnose** ou execute
`omnitron stack diagnose sample local`. Essa verificação somente leitura mostra quem gerencia
cada serviço e quais pré-requisitos podem ser verificados enquanto as aplicações estão paradas.

Quando pretender iniciar a stack, execute `omnitron --json stack start sample local`.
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
falhas e observações ausentes; os detalhes mantêm a aplicação e o nó.
**Start prerequisites** verifica a configuração e o provisionamento sem iniciar
nada. Consulte [leituras de processo e saúde](./diagnostics.md#process-health-and-start-prerequisites).

Implantações autônomas usam o fluxo de inicialização comum. Em um cluster HA
registrado, um operador que esteja recuperando uma instalação previamente parada pode
[retomar sua release verificada](#resume-installed-applications).

## Paradas de stack confirmadas {#confirmed-stack-stops}

No Console, escolha **Review stop…** em um cartão de stack ou na página de detalhes dela. O mesmo inventário somente leitura está disponível para visualizadores com `omnitron --json stack stop <project> <stack> --dry-run`. Cada linha identifica o nó, o registro de runtime, as aplicações e os contêineres. Um proprietário indisponível ou um vínculo de origem ausente aparece com seu respectivo motivo e impede a confirmação. Abrir ou fechar a revisão não altera a retomada automática nem cria uma operação de parada.

Escolha se deseja parar **aplicações e infraestrutura** (o padrão) ou **somente aplicações**, mantendo os contêineres da stack. Para a segunda opção, use `--keep-infrastructure` tanto na revisão quanto na execução:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Os operadores podem confirmar o inventário revisado no Console. Para automação, passe o `data.digest` retornado para o mesmo comando com `--review <digest>`. Administradores locais que estejam preparando uma transição fria de runtime também podem passar `--for-runtime <artifact>` (mantendo a infraestrutura fria e retendo backups) e `--backup-window-minutes <1-60>` (padrão `15`). O digest vincula o modo escolhido, bem como o inventário de aplicações e recursos. Alterar o modo, a geração de processo, a alocação ou a lista de recursos exige uma nova revisão. Um código de saída diferente de zero e um digest nulo significam que o impacto completo não pôde ser verificado. Após uma queda de rede incerta, inspecione o estado de parada geral, local ou com `--keep-infrastructure` usando `omnitron stack status <project> <stack>` (verificando `stopOperation`). Para paradas remotas **completas** (sem `--keep-infrastructure`), confirme o estado com `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>`; para releases imutáveis selecionadas em destinatários inscritos, confirme as inicializações com `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` (consulte a documentação da [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` prepara um plano com verificação de propriedade em **todos os nós participantes antes de enviar qualquer parada**. Cada nó registra uma identidade de operação em seu diário SQLite privado, as gerações atuais das aplicações e os IDs imutáveis dos contêineres Docker. Os planos expiram após dez minutos antes da execução. A preparação não interrompe aplicações nem remove contêineres.

Uma vez admitida a operação, o controlador desativa de forma durável a retomada automática da stack. O proprietário do processo persiste uma barreira de execução separada antes de encerrar qualquer coisa. Essa barreira também rejeita reinicializações de watchers, escalonamentos e inicializações automáticas de recuperação. Uma nova inicialização explícita da stack só pode limpá-la após a confirmação da parada anterior.

No modo padrão, as aplicações são encerradas antes de sua infraestrutura. A reconciliação de infraestrutura e o provisionamento já admitido são drenados antes da remoção graciosa dos contêineres. Os volumes Docker são mantidos. Uma falha no encerramento de processo impede a remoção da infraestrutura naquele nó.

Com `--keep-infrastructure`, o encerramento das aplicações e sua barreira de execução são os mesmos, mas os contêineres existentes, a propriedade da infraestrutura e o inventário de destinos remotos permanecem. A release selecionada não é alterada. A retomada automática das aplicações fica desativada em ambos os modos: manter os contêineres não reativa as aplicações após uma reinicialização do backend ou do proprietário. Use uma inicialização explícita da stack quando a manutenção estiver concluída. Uma stack de aplicações parada pode, portanto, ter infraestrutura em execução; inspecione `stack runtime` e os diagnósticos de infraestrutura separadamente. Outras stacks e conexões RPC de nós permanecem disponíveis.

O nó retorna um recibo durável somente após a confirmação do encerramento dos processos, da retirada dos serviços RPC e do resultado solicitado para a infraestrutura: ausência de contêineres para uma parada completa, ou os mesmos IDs de contêineres mantidos para uma parada somente de aplicações. Um inventário de contêineres mantidos alterado deixa a operação não confirmada. Tentar novamente uma identidade de operação reconcilia seu recibo; um recibo antigo não pode confirmar uma geração posterior da aplicação. Um tempo limite esgotado ou perda de conexão permanece como **não confirmado**. Isso não significa que as aplicações pararam e não aciona um fallback que encerre processos apenas pelo nome da aplicação, porta ou diretório.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

A resposta inclui `stopOperation`: sua identidade, fase, intenção confirmada, resultados por nó e motivos de diagnóstico. O Console usa o mesmo estado persistido, inclusive após o recarregamento da página ou do backend. Uma parada com falha retém os recursos necessários para a reconciliação; conclua-a antes de iniciar uma nova implantação. Toda parada iniciada pelo usuário registra o sucesso ou a falha na trilha de auditoria.

### Retomar aplicações instaladas {#resume-installed-applications}

Depois que um operador confirma uma parada assinada, o controlador eleito pode retomar as mesmas aplicações instaladas em seus nós originais. Use **Resume installed apps** no Console ou execute:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Cada nó ainda deve estar vinculado à stack de origem e reter as gerações de processo paradas e os artefatos de release verificados. A parada deve identificar a operação exata de cada nó e não pode ter removido nenhum contêiner. Uma alteração de posicionamento, capacidade ausente do proprietário, recibo antigo sem um ID de operação do nó ou instalação ausente impede a recuperação. Revise uma nova parada para substituir um recibo mais antigo. Use uma implantação quando uma aplicação precisar de uma release ou configuração diferente.

O proprietário do processo vincula a geração da aplicação, a configuração de inicialização, o manifesto, o arquivo compactado e a árvore instalada na inicialização verificada. Uma atualização do backend por si só não consegue reconstruir essa evidência para um proprietário antigo. Aplicações Node clássicas devem confirmar prontidão via IPC em até 30 segundos (por exemplo, `process.send?.("ready")`).

A preparação verifica cada nó antes da primeira inicialização. Cada proprietário retoma suas aplicações em ordem de dependência. Um nó confirma o sucesso somente após observar todas elas online. O resultado identifica a operação, os nós individuais, as aplicações observadas, o horário e o motivo da falha. Uma confirmação perdida aciona a leitura do recibo durável do nó. O controlador interrompe o despacho no primeiro destino incerto. A CLI retorna um código de saída diferente de zero para um resultado parcial ou não confirmado.

Use o status da stack para inspecionar o `resumeOperation` persistido após uma desconexão. Uma observação descreve as aplicações naquele instante. Para verificar a integridade atual, inspecione os posicionamentos ativos da stack e os diagnósticos das aplicações. Após uma inicialização parcial, inspecione os nós afetados e, em seguida, revise e conclua uma nova parada antes de outra tentativa de recuperação. A recuperação mantém a política de inicialização automática previamente desativada.

### Alocações existentes e implantação {#existing-allocations-and-rollout}

As configurações geradas nos nós carregam `managedOrigin: { project, stack }` e `infrastructureOwnership: 'controller'`. A stack de origem é responsável pelo provisionamento e pelas migrações; a alocação local gerada usa conexões resolvidas explícitas e inicia as aplicações sem criar outra stack de infraestrutura. Consulte [propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership). Tanto a parada remota pelo controlador quanto uma parada direta dessa stack local gerada usam o mesmo protocolo vinculado à origem, incluindo sua infraestrutura. A publicação preserva o vínculo e impede a substituição de uma alocação cujo proprietário seja outra stack. Uma alocação existente sem vínculo exige uma migração explícita e verificada por evidências; um novo controlador nunca adivinha a propriedade a partir do nome do projeto. Proprietários e nós antigos que não possuem esse protocolo devem ser atualizados antes que a parada remota confirmada esteja disponível. Um destinatário deve confirmar explicitamente `keepInfrastructure: true` em seu inventário/plano e recibo para uma parada somente de aplicações. Um destinatário legado que ignore o campo é rejeitado durante a preparação, antes que qualquer nó seja parado; o controlador nunca substitui silenciosamente por uma parada completa. Esse é um pré-requisito de ativação, não um modo de compatibilidade automático.

O namespace legado `project/deployed/app` ainda oferece suporte a uma stack de origem por projeto em um nó. Stacks de origem concorrentes no mesmo nó precisam do modelo de alocação canônico em [G09](./release-readiness.md); enquanto isso, colisões são rejeitadas. Os destinos de implantação são registrados de forma durável antes do início do trabalho remoto. A parada mescla esse diário com a declaração atual e mantém os destinos removidos entre reinicializações do controlador; as obrigações só são limpas após todos os recibos e uma revisão de diário correspondente. Mesmo uma alteração de uma declaração remota para uma local não apaga as obrigações remotas. Implantações feitas antes da existência desse diário exigem um inventário inicial auditado; fontes históricas indisponíveis permanecem como lacunas explícitas. O inventário do Docker deve estar legível em todos os nós participantes; um daemon do Docker indisponível não é interpretado como um inventário vazio. Esses limites mantêm o gate do ciclo de vida completo aberto até que a migração de alocação e a aceitação da frota sejam aprovadas.
