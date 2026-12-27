---
id: "pt-br/omnitron/projects"
slug: "/pt-br/docs/omnitron/projects"
title: "Projetos e stacks"
description: "Crie ou registre projetos Xec e Kysera, execute comandos únicos e supervisione aplicações em ambientes nomeados."
locale: "pt-br"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Projetos e stacks {#projects-and-stacks}

Registre um repositório uma única vez. Um projeto é dono de suas aplicações e bibliotecas internas;
uma stack seleciona as aplicações, a infraestrutura e o posicionamento para um ambiente nomeado.
`local`, `test`, `stage` e `prod` são nomes comuns de stack, não projetos separados.
Uma stack pode ser executada em uma única máquina ou abranger vários nós, combinando processos, contêineres
e serviços externos explicitamente configurados.

| Limite | Possui | Não implica |
| --- | --- | --- |
| Projeto | Repositório, definições de aplicações, bibliotecas internas, configurações de stacks | Um único servidor ou um único ambiente |
| Stack | Seleção de aplicações, sobrescritas de serviços, nós, política de implantação | Um novo projeto ou uma cópia do código-fonte |
| Posicionamento | Uma aplicação ou serviço específico em um nó físico | Propriedade sobre toda a stack |
| Conexão de serviço | Destino explícito e credenciais de um consumidor | Permissão para implantar ou interromper o provedor |

Mantenha o código interno compartilhado em pacotes do workspace. Obtenha bibliotecas versionadas de forma independente
no [registro de pacotes do Omnitron](../getting-started/package-registry.md) e fixe suas versões. Um checkout de desenvolvimento é uma sobrescrita
local explícita, não uma dependência de produção no sistema de arquivos de outro repositório.

## Escolha um projeto conforme sua carga de trabalho {#choose-a-project}

O Omnitron 0.4.15 oferece opções independentes para automação, armazenamento e supervisão em **Projetos → Criar projeto**. Escolha uma tarefa abaixo para ver o comando de CLI correspondente. Execute cada exemplo em seu próprio diretório vazio.

:::tabs{label="Escolha um projeto independente"}
:::tab{label="Xec" value="xec"}
Use o Xec para uma verificação sob demanda do repositório. O modelo inicial tem apenas uma dependência de runtime, `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

O comando verifica os programas gerados com o Node, imprime os nomes dos arquivos e encerra. Estenda `starter-task.js` com a lógica que sua verificação deve executar.
:::
:::tab{label="Kysera" value="kysera"}
Use o Kysera quando um script precisar armazenar e recuperar dados. O SQLite permite testar todo o fluxo na sua máquina.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

O comando cria `starter_events` em `starter.sqlite`, insere um evento pelo executor Kysera e o lê de volta pelo seu ID. Para um banco PostgreSQL ou MySQL existente, selecione `--database postgresql` ou `--database mysql` na criação e forneça `PROJECT_OBSERVATIONS_DATABASE_URL` ao executar o comando. Use um banco de dados em que o exemplo possa criar uma tabela e gravar uma linha.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Combine ambos para uma tarefa que precise deixar um resultado durável, como registrar o desfecho de uma verificação local.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

O Xec verifica os programas e invoca o comando de dados. A saída inclui o ID do evento salvo. Cada nova execução grava uma linha. O manifesto inclui o Xec, o executor Kysera, o Kysely e o driver SQLite. Adicione suas consultas de relatório e agendamento quando a carga de trabalho exigir.
:::
:::

Cada exemplo é executado até a conclusão e declara zero stacks. Se um processo precisar permanecer online, selecione `--service node` para um worker simples ou `--service titan` para o ciclo de vida de aplicação do Titan. O Omnitron então declara uma stack `dev` e observa a prontidão do worker. Você pode combinar qualquer um dos serviços com as mesmas opções de automação e armazenamento.

Para operar a tarefa pelo controlador, gere sua definição no diretório do projeto com `npm run --silent pipeline`. O README gerado orienta você pelas etapas de verificação, salvamento, revisão e inicialização dessa definição exata. A execução e sua saída aparecem em **Pipelines** no workspace do sistema. A revisão fixa o grafo e o diretório de trabalho. A execução utiliza o código-fonte e as dependências presentes ali no momento em que é iniciada.

A [entrevista do Studio](./studio.md#try-agent-studio) oferece uma forma guiada de escolher os mesmos recursos e inspecionar seus efeitos antes de criar arquivos.

## Traga um projeto Xec ou Kysera existente {#bring-an-existing-project}

A partir do repositório ou membro de workspace que você deseja gerenciar, inspecione as declarações de pacote detectadas, gere a configuração e registre o diretório.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

A pré-visualização lê os manifestos de pacote e os membros de workspace declarados do npm, Yarn ou pnpm. A gravação adiciona apenas `omnitron.config.ts` com `apps` e `stacks` vazios. Seus scripts, dependências, lockfile e banco de dados existentes mantêm seu ciclo de vida atual. Caso o repositório já possua um arquivo de configuração, analise-o e avance diretamente para o registro.

## Comece com uma única configuração {#start-with-one-configuration}

Defina as aplicações uma vez no arquivo `omnitron.config.ts` da raiz e descreva os ambientes
no seu mapa `stacks`. Registre a raiz e utilize a mesma identidade de projeto em todo lugar:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Consulte [configuração](./configuration.md), [sobrescritas de infraestrutura](./infrastructure.md#stack-level-overrides)
e [admissão de releases](./releases.md). A promoção de uma release não gera um novo projeto.

## Componha configurações em um repositório grande {#compose-configurations-in-a-large-repository}

Um diretório de configuração mantido de forma independente dentro do mesmo repositório pode
contribuir com stacks para o seu proprietário. Ele continua sendo uma fonte de configuração, e não outro
workspace no menu de projetos. Cada stack de origem recebe um nome explícito e único no
projeto proprietário:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

O Console expõe a mesma operação por meio de **Projetos → Importar stacks**. O diretório
deve ser resolvido dentro do repositório registrado; links simbólicos não podem escapar desse limite.
Mapeie todas as stacks de origem configuradas e criadas pelo usuário. Qualquer colisão de nomes é rejeitada.
A configuração é código executável do projeto: importá-la é uma operação de administrador.

Um novo `project add` para um diretório que já pertence a um projeto registrado é rejeitado
com a orientação de importar suas stacks. As configurações do projeto exibem as fontes de configuração;
a navegação continua sendo **projeto → stack**.

## Consolide um registro antigo sem interromper aplicações {#consolidate-an-older-registration-without-interrupting-applications}

Se um subdiretório de repositório foi registrado anteriormente como `sample-research`, anexe
sua identidade de runtime existente de forma explícita:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Isso remove atomicamente o projeto separado do catálogo e atribui sua configuração
a `sample`. Não interrompe, reinicia nem renomeia processos. Configurações de inicialização automática, segredos,
checkpoints, identidades de log/métrica e registros de experimentos existentes mantêm seus
namespaces originais. Operações de stack na CLI resolvem nomes públicos para esses namespaces.
`omnitron logs sample/research/api` resolve a mesma aplicação do seu nome anterior.
Diagnósticos de processo de baixo nível ainda podem exibir o nome de runtime preservado.

Logs e métricas de todo o projeto incluem fontes de configuração pertencentes a ele; selecionar uma
stack restringe a visualização a essa fonte. O Console restaura uma seleção salva do registro
anterior dentro do projeto proprietário. O mapa de infraestrutura usa a mesma propriedade.

A RPC exige `expectedRevision`; a CLI e o Console fornecem a revisão do catálogo que
leram. Uma alteração concorrente rejeita a operação em vez de sobrescrevê-la. A propriedade da
configuração e a remoção do registro do projeto anterior são confirmadas juntas no SQLite com durabilidade
síncrona FULL. A recuperação e a enumeração de backups do banco de dados incluem todas as fontes.

Para desfazer apenas a alteração de propriedade, sem reverter o histórico mais recente:

```bash
omnitron project configuration detach sample research
```

Isso restaura o registro independente anterior e preserva seu estado de runtime.
Não restaure um banco de dados completo antigo do daemon sobre uma telemetria mais recente para desfazer uma importação.
Um proprietário com configurações importadas não pode ser removido até que elas sejam desanexadas.

## Reutilize um serviço entre limites de projetos {#reuse-a-service-across-project-boundaries}

Um projeto consumidor não importa a configuração do provedor nem compartilha seu ciclo de vida.
Declare um destino externo usando `serviceOverrides.external` de uma stack; vincule
as credenciais do consumidor por meio dos recursos de segredos do projeto. O provedor continua
responsável por sua implantação, seus dados e sua disponibilidade. Interromper o consumidor não deve
interromper o provedor nem remover seus dados. Use credenciais separadas e de menor privilégio para
cada stack consumidora, com uma versão explícita de API/protocolo e uma política de compatibilidade.

Hoje essas conexões são endpoints explícitos. Uma sobrescrita externa desabilita o provisionamento
local daquele serviço; a topologia relata evidências de configuração, não prova
de tráfego ativo ou integridade. Descoberta de contratos entre projetos, seleção automática de
provedor e rollout ciente de consumidores são recursos futuros do plano de controle, não
permissões implícitas por um endpoint ou por um nome de exibição compartilhado.

Consulte o [workspace de topologia](./topology.md) e o
[contrato do plano de controle resiliente](./resilient-control-plane.md) para entender a distinção
entre posicionamento desejado, estado observado e execução admitida.


## Verifique a inicialização de uma stack independente {#verify-a-standalone-stack-start}

Para manter uma stack local em código revisado enquanto o checkout do desenvolvedor muda,
[prepare e selecione uma release local](./releases.md#pin-a-local-stack). Registre a
seleção para cada stack. Seus diretórios de trabalho e dados persistentes permanecem
vinculados ao projeto registrado.
Um caminho de checkout não é prova do modo de desenvolvimento: inspecione a identidade da
release da aplicação em execução. Consulte [modo de desenvolvimento e uma release selecionada](./releases.md#development-mode-and-a-selected-release)
para conhecer o limite atual de seleção em toda a stack e o comportamento de HMR.

Antes de iniciar uma stack local, abra **Stacks → Diagnosticar** ou execute
`omnitron stack diagnose sample local`. Essa verificação somente leitura mostra quem gerencia
cada serviço e quais pré-requisitos podem ser verificados enquanto as aplicações estão paradas.

Quando você pretender iniciar a stack, execute `omnitron --json stack start sample local`.
Verifique o código de saída, `data.outcome` e as contagens `data.online` e `data.total`.
Uma inicialização parcial retorna o código de saída 1. Se a conexão cair, leia o estado
atual antes de enviar outro comando de inicialização.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Abra a seção **Aplicações** da stack no Console ou leia as linhas de **Apps**
no status da CLI. **Processo** e **Saúde** são colunas separadas: processos online
podem ter falhado em verificações de domínio. O resumo de saúde da stack identifica avisos,
falhas e observações ausentes; o detalhamento mantém a aplicação e o nó.
**Pré-requisitos de inicialização** verifica a configuração e o provisionamento sem iniciar
nada. Consulte [leituras de processo e saúde](./diagnostics.md#process-health-and-start-prerequisites).

Implantações independentes utilizam o fluxo de inicialização comum. Em um cluster de HA
registrado, um operador que esteja recuperando uma instalação interrompida anteriormente pode
[retomar sua release verificada](#resume-installed-applications).

## Paradas confirmadas de stacks {#confirmed-stack-stops}

No Console, selecione **Review stop…** no cartão da stack ou na respectiva página de detalhes. O mesmo inventário somente leitura fica disponível para visualizadores com
`omnitron --json stack stop <project> <stack> --dry-run`. Cada linha identifica o nó, o registro do runtime,
as aplicações e os contêineres. Um proprietário indisponível ou um vínculo de origem ausente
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
O digest vincula o modo escolhido, bem como o inventário de aplicações e recursos.
Alterar o modo, a geração de processo, a alocação ou a lista de recursos exige uma nova revisão.
Um código de saída diferente de zero e um digest nulo significam que não foi possível verificar o impacto completo.

`omnitron stack stop <project> <stack>` prepara um plano com verificação de titularidade em
**todos os nós participantes antes de enviar qualquer parada**. Cada nó registra uma identidade de operação
em seu diário privado em SQLite, as gerações atuais das aplicações e
os IDs imutáveis dos contêineres Docker. Os planos expiram após dez minutos antes da execução.
A preparação não para aplicações nem remove contêineres.

Após a admissão, o controlador desabilita de forma durável a retomada automática da stack. O proprietário
de processo persiste uma barreira de execução separada antes de encerrar qualquer processo. Essa barreira
também rejeita reinicializações por watcher, escalonamento e inicializações de recuperação automática. Uma nova
inicialização explícita da stack só pode removê-la depois que a parada anterior for confirmada.

No modo padrão, as aplicações são encerradas antes da respectiva infraestrutura.
A reconciliação de infraestrutura e o provisionamento já admitido são drenados antes
da remoção graciosa dos contêineres. Os volumes Docker são mantidos. Uma falha no encerramento de processo
impede a remoção da infraestrutura naquele nó.

Com `--keep-infrastructure`, o encerramento das aplicações e sua barreira de execução funcionam
da mesma maneira, mas os contêineres existentes, a titularidade da infraestrutura e o inventário de destinos remotos
são preservados. A release selecionada permanece inalterada. A retomada automática das aplicações
é desabilitada nos dois modos: manter os contêineres não habilita as aplicações novamente
após uma reinicialização do backend ou do proprietário. Use uma inicialização explícita da stack quando a manutenção
terminar. Portanto, uma stack com aplicações paradas pode ter infraestrutura em execução;
inspecione `stack runtime` e os diagnósticos de infraestrutura separadamente. Outras stacks
e conexões RPC de nós continuam disponíveis.

O nó retorna um recibo durável somente depois que o encerramento dos processos, a retirada dos serviços RPC
e o resultado solicitado para a infraestrutura são confirmados: ausência de contêineres
para uma parada completa ou os mesmos IDs de contêineres retidos para uma parada somente de aplicações.
Uma alteração no inventário de contêineres retidos deixa a operação sem confirmação. Tentar novamente uma identidade de operação
reconcilia o respectivo recibo; um recibo antigo não pode confirmar uma geração posterior de aplicação.
Um timeout ou perda de conexão permanece **sem confirmação**. Isso não significa
que as aplicações pararam e não aciona um fallback que encerre processos apenas por
nome da aplicação, porta ou diretório.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

A resposta inclui `stopOperation`: sua identidade, fase, intenção confirmada,
resultados por nó e motivos de diagnóstico. O Console usa o mesmo estado persistido,
inclusive após o recarregamento da página ou do backend. Uma parada com falha mantém os recursos necessários
para a reconciliação; conclua essa etapa antes de iniciar uma nova implantação. Toda parada iniciada por usuário
registra sucesso ou falha na trilha de auditoria.

### Retomar aplicações instaladas {#resume-installed-applications}

Depois que um operador confirma uma parada assinada, o controlador eleito pode retomar as mesmas aplicações instaladas em seus nós originais. Use **Resume installed apps** no Console ou execute:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Cada nó ainda deve estar vinculado à stack de origem e reter as gerações de processo paradas e os artefatos de release verificados. A parada deve identificar a operação exata de cada nó e não pode ter removido nenhum contêiner. Uma alteração de posicionamento, capacidade ausente do proprietário, recibo antigo sem um ID de operação do nó ou instalação ausente impede a recuperação. Revise uma nova parada para substituir um recibo mais antigo. Use a implantação quando uma aplicação precisar de outra release ou configuração.

O proprietário de processo vincula a geração da aplicação, a configuração de inicialização, o manifesto, o arquivo compactado e a árvore instalada no momento da inicialização verificada. Uma atualização isolada do backend não consegue reconstruir essa evidência para um proprietário antigo. Aplicações Node clássicas devem confirmar prontidão via IPC em até 30 segundos (por exemplo, `process.send?.("ready")`).

A preparação verifica cada nó antes da primeira inicialização. Cada proprietário retoma suas aplicações em ordem de dependência. Um nó confirma sucesso somente após observar todas elas online. O resultado identifica a operação, os nós individuais, as aplicações observadas, o horário e o motivo da falha. Uma confirmação perdida aciona a leitura do recibo durável do nó. O controlador interrompe o envio no primeiro destino incerto. A CLI retorna um código de saída diferente de zero para um resultado parcial ou não confirmado.

Use o status da stack para inspecionar o `resumeOperation` persistido após uma desconexão. Uma observação descreve as aplicações naquele instante. Para verificar a integridade atual, inspecione os posicionamentos ativos da stack e os diagnósticos das aplicações. Após uma inicialização parcial, inspecione os nós afetados e, em seguida, revise e conclua uma nova parada antes de outra tentativa de recuperação. A recuperação mantém em vigor a política de inicialização automática previamente desabilitada.

### Alocações existentes e implantação gradual {#existing-allocations-and-rollout}

As configurações de nó geradas carregam `managedOrigin: { project, stack }` e
`infrastructureOwnership: 'controller'`. A stack de origem detém o provisionamento e
as migrações; a alocação local gerada usa conexões resolvidas explícitas e
inicia aplicações sem inventar outra stack de infraestrutura. Consulte
[titularidade de infraestrutura](./infrastructure.md#infrastructure-ownership). Tanto
a parada remota pelo controlador quanto uma parada direta dessa stack local gerada usam o
mesmo protocolo vinculado à origem, incluindo sua infraestrutura. A publicação preserva
o vínculo e impede sobrescrever alocações cuja titularidade seja de outra stack.
Uma alocação existente sem vínculo requer uma migração explícita e verificada por evidências;
um novo controlador nunca deduz a titularidade a partir do nome do projeto. Proprietários antigos e
nós sem esse protocolo precisam ser atualizados antes que a parada remota confirmada fique
disponível. Um destinatário deve confirmar explicitamente `keepInfrastructure: true` em seu
inventário/plano e recibo para uma parada somente de aplicações. Um destinatário legado que
ignore o campo é recusado durante a preparação, antes que qualquer nó seja parado; o
controlador nunca faz a substituição silenciosa por uma parada completa. Esse é um pré-requisito
de ativação, não um modo de compatibilidade automático.

O namespace legado `project/deployed/app` ainda oferece suporte a uma stack de origem por
projeto em um nó. Stacks de origem simultâneas no mesmo nó exigem o modelo de
alocação canônico descrito em [G09](./release-readiness.md); enquanto isso, colisões são recusadas.
Os destinos de implantação são registrados de forma durável antes do início do trabalho remoto. A parada mescla
esse diário com a declaração atual e retém destinos removidos entre
reinicializações do controlador; as obrigações são liberadas somente após todos os recibos e uma revisão
correspondente do diário. Mesmo uma mudança de uma declaração remota para uma declaração local não apaga
as obrigações remotas. Implantações realizadas antes da existência desse diário exigem um inventário
inicial auditado; fontes históricas indisponíveis permanecem como lacunas explícitas.
O inventário Docker deve estar legível em todos os nós participantes; um daemon Docker
indisponível não é interpretado como um inventário vazio. Esses limites mantêm o
portão completo de ciclo de vida aberto até que a migração de alocações e a aceitação da frota sejam aprovadas.
