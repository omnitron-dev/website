---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, ateste em uma stack e retenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa o build de um artefato da sua implantação. Uma release
registra o **commit do projeto** e o **commit do Omnitron** usados para compilar
suas aplicações. O build é executado em clones limpos e armazena seus gates,
artefatos e manifesto.

## Desenvolvimento local de SDK e implantações via registry {#local-sdk-development-and-registry-deployments}

[Configure o registry](../getting-started/package-registry.md#project) para o seu workspace. Forneça um reader separado ao runner de build. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo do pnpm e do
lockfile de registry resultante. Com um checkout local do framework, `omnitron sdk init`
prepara um pequeno hook do pnpm para o repositório consumidor. Faça commit desse
hook e de seu lockfile atualizado. Pare as aplicações da working tree antes de
alternar suas dependências instaladas. A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre
os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais e o lock do pnpm para instalações normais, comandos de
teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele
observa alterações no código-fonte, aguarda builds bem-sucedidos e então
atualiza as aplicações online afetadas cuja política de watch esteja habilitada
na stack local nomeada. Um frontend Vite pode servir os módulos compilados dos
pacotes selecionados pelo seu caminho normal de HMR. Omita `--stack` para
gerenciar a recarga das aplicações por conta própria. Use `--no-watch` para
instalar o perfil separadamente. Retome com `omnitron sdk dev --stack dev`. A
seleção salva persiste, mas o watcher é um processo em primeiro plano: ele para
quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação de dependências atual e as saídas
de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups do banco de dados da aplicação: ela permite que `sdk recover` restaure
os exatos bytes anteriores do SDK sem um novo build nem outra resolução de
dependências. Coloque o cache em um volume de desenvolvimento com espaço
suficiente para os bytes retidos informados. Um rebuild único explícito ou uma
inicialização revisada também retém uma cópia de recuperação quando a seleção já
está ativa. Um acerto no cache do Turbo ainda pode substituir arquivos no
diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK nomeia a próxima
fase e informa a duração da fase concluída junto ao tempo total decorrido. O
inventário mede os arquivos selecionados. A retenção os copia e verifica as
cópias. A verificação confere novamente os arquivos originais e salva a prova de
recuperação. A contagem em MiB informada abrange dependências e saídas geradas.

Leituras de arquivos, verificações de entrada, cálculo de hashes de recibos,
verificação de arquivos compactados e cópias independentes são executados com
concorrência limitada (cópias paralelas de árvores irmãs em vias compartilhadas,
hashing cancelável em worker threads para árvores não triviais e um orçamento
compartilhado de descritores de arquivo durante a verificação dos arquivos
compactados do framework instalados). As linhas de progresso informam arquivos
regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez a cada 2
segundos durante `retain` e uma vez em `verify` (cobrindo bytes lógicos,
incluindo candidatos de cache descartados e arquivos clonados, não o uso físico
em disco). A prova registra conteúdo, modos e links simbólicos em ordem
determinística. Se a cópia falhar, todos os gravadores ativos são finalizados
antes da remoção do diretório de staging privado. A recuperação recusa edições
externas ou uma gravação interrompida cuja propriedade não possa ser
estabelecida. Pare os consumidores de origem antes da recuperação; um timeout
não é prova de que um gravador antigo foi encerrado.

Para uma stack de working tree parada intencionalmente, confirme primeiro que a
última parada manteve a infraestrutura. Obtenha uma nova revisão de inicialização
sobre esse estado parado e, em seguida, forneça o digest dela ao watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O watcher compila o SDK e solicita uma inicialização para essa parada. As
primeiras gerações de aplicação confirmadas estabelecem os recibos do SDK. Se a
resposta for perdida, inspecione o estado informado antes de tentar novamente.
Aplicações que gerenciam seu próprio HMR (`watch: false`) são relatadas
separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` informa a origem ativa e a contagem de importações
verificadas. Adicione `--explain` para obter um diagnóstico offline comparando
metadados do registry local, revisão/árvore do checkout, lockfile/entradas,
versões resolvidas do SDK e `previous.identity` (identificando recibos mais
antigos do macOS como `device-changed-without-uuid` — recibos novos do macOS
vinculam UUID de volume APFS + inode para que remontagens continuem
verificáveis, e `verifyPreparedRegistryInputs` dá suporte à migração a partir de
recibos mais antigos baseados em número de dispositivo) sem contatar o
responsável pela execução (`admission: "not-checked"`).
Adicione `--stack dev` para verificar os recibos existentes em relação às
gerações atuais do responsável, incluindo cadeias de atualizações de runtime
`local-sync` aceitas e verificadas por meio da linha de base somente leitura
`registrySdk` registrada durante a preparação local revisada do runtime (que
resolve um limite de `registeredPath` vinculado para seu `root` físico e nunca
altera recibos de instalação nem autoriza seleção/recuperação de SDK).
Para confirmar uma nova inicialização `preserve` (ou uma alteração limitada aos
`staticCheckoutFiles` declarados) em um SDK de registry aceito e inalterado sem
tocar em outras stacks, execute
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
As revisões do repositório consumidor em `sdk reattest` e nas transições de SDK
aceitam IDs completos de objetos Git em minúsculas no formato **SHA-1 (40 hex)**
ou **SHA-256 (64 hex)** correspondentes a `--show-object-format=storage` —
hashes abreviados e tags são rejeitados, ambos os checkouts em uma transição ou
revisão estática devem usar o mesmo formato de objeto consumidor, e as revisões
de framework/runtime (`--omni-commit`, `--reader-commit`, `framework`)
continuam sendo SHA-1 de 40 caracteres.
Ao inspecionar projetos locais pares que fixam um pnpm diferente durante
`sdk registry --prepare/--check/--review`, defina `OMNITRON_SDK_INSPECTION_PNPM`
com um caminho absoluto para o executável do pnpm. Em uma **primeira** transição
de registry com escopo (`omnitron sdk registry --previous-registry-artifacts --stack <name>`
com `--prepare` ou `--prepared --start-stopped` e sem recibo prévio de
inicialização de SDK), o planejador pode reter um patch exato comitado de
`@omnitron-dev/prism@<semver>` em `patches/<name>.patch` (blob Git regular
`<= 1 MiB`, referenciado por `pnpm-workspace.yaml` e fixado por SHA-256 no
lockfile) para rollback após verificação estrita em memória de substituições
exatas de texto LF em até 16 arquivos `dist/**/*.js` / `dist/**/*.d.ts`
(`<= 8 MiB` no total); o patch verificado aparece em
`plan.before.rollbackPatch` (coberto pelo digest de revisão), enquanto a
release candidata deve avançar para uma versão diferente de `@omnitron-dev/prism`
e outro commit do framework, sem **nenhum** patch de `@omnitron-dev/*`. Consulte
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Depois de parar as aplicações que usam o SDK de desenvolvimento, escolha o comando que corresponde à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e os hashes SHA-512 correspondem ao lockfile congelado do registry. |
| Arquivos compactados do SDK comitados | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos de pacotes instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O builder verifica os arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e depois
aplica as declarações do arquivo de ecossistema com precedência em colisões de
nomes. A seleção de artefatos, os programas de migração de banco de dados e os
arquivos estáticos de gateway usam esse mapa resolvido. Um arquivo de stacks
inválido interrompe o build.

Registre o diretório que contém a configuração de ecossistema. O builder clona
o repositório inteiro no commit selecionado e lê essa configuração a partir do
seu caminho registrado. A partir daí, ele procura o `pnpm-lock.yaml` comitado
mais próximo até a raiz do repositório. O diretório desse lockfile é
responsável pela instalação de dependências, builds do workspace e gates. Uma
configuração aninhada pode compartilhar o lockfile do monorepo. O manifesto
registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como uma dependência de runtime de toda aplicação
de bootstrap. Durante o empacotamento, o builder resolve seu ponto de entrada
público dentro do grafo instalado da aplicação. Uma dependência de Titan
fornecida apenas por um workspace pai falha nessa verificação antes que qualquer
arquivo compactado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles
comitados e o gerenciador de pacotes fixado neles. O carimbo de data/hora do
build em um pacote limpo do framework é o horário do commit; o registro da
release registra quando o build realmente foi executado. Uma exportação de
código-fonte sem metadados do Git pode fornecer `SOURCE_DATE_EPOCH` em segundos
Unix inteiros para o carimbo do build. O CI compara o SHA-256 de dois arquivos
compactados compilados e empacotados de forma independente e verifica se a
alteração do conteúdo de um arquivo ou da permissão de execução altera o hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não
identificam por si sós um processo em execução, nem provam que dependências
nativas compiladas para macOS rodarão no Linux. Use o recibo de inicialização e
o runtime de destino ao verificar uma stack.

### Escolher o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a remoção
de releases antigas usam o mesmo `OMNITRON_RELEASES_DIR`. Sem ele, as releases
ficam em `$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa
variável no ambiente tanto do controller quanto da CLI para colocar checkouts
de código-fonte, dependências de build instaladas, logs e artefatos em um disco
dedicado.

Crie primeiro os diretórios em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ser absoluto e já existir. Um disco indisponível
faz a operação falhar; o Omnitron não cria um caminho de montagem substituto nem
recorre ao disco do sistema. As saídas temporárias de build usam um diretório
privado exclusivo sob a raiz temporária do sistema operacional (`TMPDIR` no
macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe esse diretório
privado; conclusão normal, falha e cancelamento o removem. O encerramento
abrupto do processo de build pode deixar dados temporários para trás. Mantenha a
raiz temporária curta quando os testes criarem sockets Unix. `--keep-source`
mantém os checkouts de código-fonte, mas não os arquivos temporários.

A seleção de armazenamento pertence ao host. Sobrescritas de ambiente por build
não podem alterar esses caminhos. Alterar o diretório não migra um catálogo
existente: preserve seus artefatos e registros, e coordene qualquer realocação
com os builds e implantações ativos. Um controller em execução deve receber a
mesma configuração por meio de sua ativação normal e revisada.

### Qualificar uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão de destino do Node e a versão do pnpm
fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um link simbólico para todo o diretório `node_modules` de outro
checkout também reutiliza o estado do workspace e os
links daquele checkout; lockfiles idênticos por si só não fazem com que seja a instalação deste checkout.
Em vez disso, compartilhe o [repositório endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure) do gerenciador de pacotes.
Em um checkout limpo, execute normalmente as verificações declaradas do projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o repositório do gerenciador já contiver todos os pacotes
exigidos. Um pacote ausente é um pré-requisito reprovado. Mantenha intactos o lockfile, as verificações de
integridade dos arquivos empacotados e os scripts de build permitidos. Executar diretamente um binário de teste
subjacente pode ajudar a diagnosticar uma falha, mas não prova que o ponto de entrada
normal do gerenciador de pacotes passou. Dependências nativas devem corresponder ao Node,
ao sistema operacional e à arquitetura selecionados.

As verificações da cópia de trabalho cobrem os arquivos presentes durante aquela execução. Para uma release,
faça commit do código-fonte pretendido e use o construtor existente. Ele cria clones limpos,
instala a partir do lockfile congelado e registra os gates e artefatos declarados.
Para arquivos empacotados de framework versionados no repositório, informe a revisão completa de origem e um repositório local
que a contenha; o construtor reproduz e verifica os bytes desses arquivos.
A reprodução executa o comando `pnpm run build` declarado pelo framework, incluindo quaisquer
etapas auxiliares de geração ou declaração, com a leitura do cache do Turbo desabilitada. Ela não
substitui isso por uma lista parcial de tarefas. O resultado deve corresponder ao SHA-512 de cada arquivo empacotado
comitado antes de a instalação da aplicação ou os gates serem executados.
Um repositório Git local é uma fonte suportada e não requer um push.

Os builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile do workspace. Para
um SDK histórico, mantenha as ferramentas de build exigidas por aquela revisão no `PATH`
do construtor isolado. Se os scripts de build chamarem `npx`, inclua a CLI do npm empacotada
com a distribuição fixada do Node.js. Execute o build declarado do pacote na
mesma imagem, com o mesmo `PATH` e a mesma política de rede, antes de qualificar a release
completa. O recibo do build completo identifica os artefatos resultantes.

Um diretório isolado do controlador mantém os registros de qualificação e as saídas fora
do registro de um controlador em execução. Crie um diretório novo para a tentativa,
mantenha o daemon dele parado e use o mesmo diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em um
monorepo. Declare gates por meio de `omnitron.release.gates` no `package.json` do workspace
ou no arquivo `scripts/gates.mjs` existente (que deve ser um blob Git regular
no commit fixado), nunca em ambos. O campo opcional
`omnitron.release.gateTimeoutMinutes` mapeia os nomes declarados em `omnitron.release.gates`
para prazos em minutos inteiros (`1..1440`, padrão de `120` minutos, registrados em
cada `GateOutcome.timeoutMs`). O construtor verifica os nomes dos gates em `package.json`,
os timeouts, as entradas Git de `omnitronEsbuildRecovery` e os corpos dos scripts — além da presença e do tipo de `scripts/gates.mjs` — em relação ao
commit Git fixado após a instalação e antes de **cada** script de gate, de modo que
os hooks de ciclo de vida não possam alterar a política de gates após o checkout. Sem nenhum dos dois,
o manifesto registra `not-run`; um artefato não é evidência de que os testes passaram.
`OMNITRON_HOME` isola o estado do controlador, não bancos de dados de teste, portas da aplicação
nem serviços externos. Configure esses itens separadamente para as verificações do projeto.

### Manter a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a partir de seu
lockfile congelado. O reaproveitamento de build calcula o hash das regras efetivas de override do pnpm, de sua
ordem e do conteúdo dos arquivos empacotados de override locais. Arquivos qualificados por versão, aliases,
seletores específicos de pacote pai e remoções de dependências participam, portanto, da
mesma identidade de build sem serem convertidos para as regras de outro gerenciador de pacotes.
Alterar os bytes de um arquivo empacotado no mesmo caminho invalida o reaproveitamento; já um checkout idêntico
em outro caminho provisório mantém a validade. Arquivos empacotados de override locais devem permanecer dentro do
workspace selecionado e manter seus bytes verificados.

Um pacote de código-fonte instalável via npm é uma saída diferente. Suas formas de override
suportadas são mais restritas. Em particular, `parent>child` do pnpm direciona um filho
imediato, enquanto um override aninhado do npm também afeta descendentes mais profundos. O Omnitron
recusa uma conversão não suportada em vez de ampliar seu efeito.
Arquivos empacotados locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o alvo selecionado. Não
relaxa as verificações de origem, lockfile, arquivo empacotado ou admissão em tempo de execução. Consulte a
[semântica nativa de override do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e a [semântica de override de pacotes do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Manter a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório tornam-se proveniência pública de build na CLI, na Console e nos manifestos
exportados. Use um auxiliar de credenciais do Git ou um agente SSH para autenticação. Builds de release
rejeitam URLs remotas que contenham informações de usuário HTTP, senhas, parâmetros de
consulta ou fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositório locais continuam suportados.

Um manifesto existente inseguro ou malformado é relatado como **manifesto inválido**,
com um motivo de recusa seguro; ele não é apresentado como um build inacabado. O
catálogo retém seus metadados brutos, incluindo manifestos de produtores incorporados.
A admissão verifica as mesmas identidades sem alterar seus bytes fixados. Restaure
um manifesto original verificado ou crie uma nova release com um remoto livre de
credenciais; editar um manifesto selecionado invalida seu digest.

### Operações independentes de projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build do controlador pela CLI ou por **Releases → Build** na Console. Ambos enviam para o mesmo serviço Netron. O ID do job retornado identifica o trabalho entre os clientes. Fechar o cliente deixa o trabalho sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte à publicação. A caixa de diálogo de build da Console lê as mesmas capacidades e respeita controladores mais antigos que possuem apenas um construtor exclusivo. Projetos diferentes podem executar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o trabalho. O controlador inicia até dois builds por padrão, ou um em um construtor com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância para corresponder à capacidade de CPU, memória, disco e serviços de teste. Outros projetos aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou da execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra os jobs ativos entre os projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Sobrescritas de ambiente exigem acesso de administrador. O histórico de jobs retém os nomes das variáveis de ambiente e omite seus valores. Após uma reinicialização do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Use um novo envio para tentar executá-lo novamente.

#### Implantar uma release qualificada {#deploy-a-qualified-release}

Faça o build em uma máquina correspondente ao alvo de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` dá suporte a construtores de CI isolados sem um controlador em funcionamento. Um armazenamento compartilhado compatível com S3 configurado transporta releases qualificadas entre um construtor e um controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e consolidam um índice no formato 2 usando um PUT condicional do S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não podem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas com o índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um armazenamento compartilhado antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou emitir um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam sua seleção local. O endpoint S3 deve dar suporte a PUTs condicionais e ETags fortes.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** oferece **Publish verified build to shared store** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates passam e os artefatos solicitados são compilados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um construtor isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Deploy** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Fetch and verify** transfere uma release ausente para o catálogo do controlador e repete a admissão de destino. A preparação também prepara os arquivos empacotados instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um `stack start --release` explícito pode buscar do próprio armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e a Console exibem observações dinâmicas de nós e aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não conclui a inicialização. Após a implantação, inspecione os recibos de lançamento e a prontidão da aplicação. O rollback usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e concessões (leases) de implantação protegem recursos diferentes. Em nós disjuntos, os projetos implantam de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. Zero relata contenção imediatamente. `stack progress` e a visualização de implantação da Console mostram o nó ocupado e a stack que o detém. Outros nós adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido requer inspeção. Todos os nós de destino devem estar acessíveis para adquirir suas concessões para uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecione a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não
contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 do fechamento empacotado real. O
construtor usa a mesma propriedade de banco de dados e as mesmas substituições
de stack que a implantação. Com `--for <stack>`, ele registra as declarações
dessa stack. Sem uma stack selecionada, ele combina as stacks configuradas e
recusa vinculações conflitantes. Ele verifica arquivos físicos e bytes de
origem registrados em commit sem avaliar o código da aplicação nem o código de
migração.

A proveniência do programa não prova quais migrações foram executadas em um
banco de dados, nem inventaria todos os arquivos de origem importados. Um
registro pode mudar ao adicionar uma migração; sua impressão digital é separada
do mapa imutável de arquivos de migração. O executor compartilhado Kysera
continua responsável por comparar os corpos das migrações aplicadas com o
histórico do banco de dados. Aplicações importadas mantêm os registros do
produtor. Registros ausentes em um artefato mais antigo significam
**desconhecido**, e um mapa de arquivos de migração vazio não prova a ausência
de programas de migração.

### Inspecione um arquivo compactado sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando
as ferramentas precisarem inspecionar módulos compilados, binários nativos ou
ativos estáticos offline:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Obtenha `trustedManifestSha256` a partir da seleção de release revisada, de
forma independente do armazenamento inspecionado. O resultado inclui o artefato
consumidor, seu produtor e destino originais, o fechamento verificado e o
tamanho e SHA-256 de cada arquivo solicitado. O armazenamento padrão pode ser
substituído com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a
verificação completa do fechamento. Ela aceita um destino diferente da máquina
de inspeção e nunca importa código da aplicação, inicia um proprietário nem
registra uma instalação. Os arquivos solicitados devem ser membros físicos
regulares. O cálculo de hash é feito por streaming; `includeContents` habilita
no máximo 4 MiB por arquivo e 16 MiB por solicitação. Pode haver até 64 arquivos
solicitados, além da entrada de inicialização. Cópias temporárias privadas são
removidas tanto em caso de sucesso quanto de falha. Os limites de recursos
existentes do verificador de árvore completa continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão
de implantação, aprovação em portões de release, comportamento da aplicação ou
segurança de migração. Um arquivo compactado legado sem inicialização
compilada, fechamento ou destino registrados é recusado. O carregador
compartilhado verifica todos os arquivos compactados na release selecionada,
portanto um artefato irmão ausente ou corrompido também recusa a inspeção.

### Corresponda ao destino de execução {#match-the-execution-target}

Um arquivo compactado de aplicação verificado contém seu código compilado,
dependências de produção, pacotes opcionais instalados e dependências peer
resolvidas. Compile-o com o sistema operacional, a arquitetura, o binário do
Node e a libc de destino. `omnitron release show <release>` e **Releases → Built with**
exibem o destino. Manifestos mais antigos exibem *Target not recorded*. A saída
JSON também inclui o digest do executável do Node.

A aplicação é proprietária de seu SDK completo e de seu adaptador de bootstrap.
A instalação local e a remota preservam o mesmo grafo de dependências
empacotado: bytes de pacotes, dependências peer, dependências opcionais e
identidades de módulos permanecem aqueles admitidos pelo build. Um proprietário
atualizado de forma independente fornece a supervisão de processo e o
executável exato do Node; ele não substitui os pacotes Titan ou Omnitron da
aplicação. O commit do SDK da aplicação e o commit do proprietário são
identidades separadas e podem diferir.

Ambos os caminhos usam a mesma extração limitada do arquivo compactado e a
mesma verificação de fechamento. Antes da execução, eles verificam o digest e
o tamanho do arquivo compactado, a entrada de inicialização compilada, o grafo
de pacotes privado, o payload completo, o destino e as opções permitidas do
Node. A entrega verificada é executada offline, sem instalar dependências ou
revincular o grafo. Uma incompatibilidade recusa a operação informando sua
causa; recompile para o destino necessário ou corrija a entrada declarada em
vez de modificar um arquivo compactado instalado.

A admissão remota e a entrega verificada usam a mesma sondagem nativa
autenticada do proprietário. Ela verifica o supervisor registrado, o processo
ativo, o runtime selado e o protocolo privado de execução residente Netron 1.
A sondagem mede o destino com o executável real do Node do proprietário, de
forma independente do controlador e do shell de login SSH. A admissão compara
plataforma, arquitetura, versão do Node, ABI nativa, SHA-256 do executável e
libc com o produtor de cada artefato. Um commit de framework correspondente não
pode substituir essa evidência; commits de framework diferentes são válidos.

O backend receptor fornece o extrator a partir de seu runtime atestado; o
proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a
época do controlador são verificados antes da entrega, do registro e da
inicialização.
Um protocolo desconhecido, um daemon acoplado ou uma concessão alterada recusam
a operação. Essas verificações preservam os requisitos existentes de função e
isolamento de destinatário (recipient-fencing); elas não constituem uma
transação entre nós. Um proprietário mais antigo pode executar o SDK compatível
da própria aplicação sem reivindicar recursos mais recentes de recibo de
inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo compactado. Caminhos de módulos,
carregadores e pré-carregamentos adicionais não podem ser atestados. Após a
inicialização, o proprietário verifica o ponto de entrada da aplicação, o
runtime e a árvore de arquivos instalada. O recibo de inicialização permite que
a CLI e o Console distingam o histórico de entregas da release que um processo
está realmente executando.

### Interprete uma inicialização remota após uma resposta perdida {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas separadas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a saúde da aplicação antes de repetir uma inicialização.

O controlador pode ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo limite esgotado, uma conexão de daemon perdida e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações inacabadas forem as primeiras sondagens de integridade do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixe uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout do
desenvolvedor. Sua release selecionada identifica o arquivo compactado e o
manifesto usados para futuras inicializações. A configuração do projeto
registrado continua fornecendo seus diretórios de trabalho, ambiente, locais
de dados e infraestrutura. Uma stack que nunca selecionou uma release continua
iniciando a partir de sua árvore de trabalho.

A admissão compara as entradas de origem da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração enviados participam da verificação. Um link simbólico
utilizado e seu destino resolvido participam ambos: alterar apenas o link não
pode selecionar silenciosamente outra configuração com bytes atuais idênticos.
Todo link utilizado deve ser rastreado, incluindo links em caminhos de
diretórios; seu destino resolvido deve permanecer dentro do mesmo repositório e
não pode ser uma entrada de origem ignorada. As mesmas regras cobrem links
usados por arquivos de configuração enviados. Links não rastreados ou que
escapam do repositório, destinos ignorados, código importado fora do
repositório e código-fonte dentro de um submódulo Git sem sua própria
vinculação verificada recusam a admissão.

Um erro de inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos de runtime comuns
ignorados, como segredos locais da máquina lidos explicitamente pela
configuração, permanecem entradas de runtime cujos bytes não são verificados
em relação ao commit da release. Essa exceção não torna admissível o código
importado ignorado nem o destino ignorado de um link simbólico utilizado. Um
recibo de origem não atesta todos os arquivos ou serviços externos que o código
de configuração confiável pode ler.

1. Compile a release do projeto para o destino de execução local. Cada aplicação
   precisa de uma entrada empacotada e de um grafo completo de dependências de
   produção. Aplicações de bootstrap devem resolver seu próprio adaptador
   compatível de Titan e Omnitron. Por padrão, o bootstrap empacotado é
   `dist/bootstrap.js`. Defina `releaseEntry` da aplicação para selecionar um
   arquivo JavaScript compilado diferente dentro de seu pacote.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos compactados e os prepara em um diretório
   privado. Ela pode ser executada enquanto a stack atende ao tráfego. Uma
   preparação bem-sucedida pode relatar `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Os arquivos estão prontos, mas as aplicações ativas
   ainda usam o código anterior.
   Para uma stack local de propriedade independente,
   `declarations: "refresh-required"` significa que o controlador precisa de
   declarações desse candidato específico antes de poder revisar a preservação.
   Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual atende ao tráfego. Inspecione quaisquer falhas de captura
   por aplicação. Verifique a admissão novamente e execute
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   para revisar os recursos reais antes de agendar a parada. Um posicionamento
   que exige parada ainda relata esse estado.
3. Registre a seleção atual obtida com `omnitron --json stack status <project> <stack>`
   e acorde uma janela de manutenção da aplicação. Para manter bancos de dados e
   outros contêineres da stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as
   aplicações, desabilita a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme todos os recibos de parada
   antes de prosseguir. Omita `--keep-infrastructure` apenas quando o plano
   revisado incluir a remoção de contêineres. Mantenha a release anterior ou a
   árvore de trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`.
   Verifique a prontidão da aplicação e as verificações de integridade
   específicas da origem. Uma inicialização subsequente simples, incluindo a
   recuperação do controlador, seleciona o mesmo manifesto. Recarregamentos de
   projeto preservam a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações isoladas (fenced) enquanto suas definições
mudam. Se o proprietário perder uma confirmação durante a troca, inspecione a
stack antes de emitir uma inicialização explícita para concluir a operação.
Conteúdos de release alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação de falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação invalida o certificado anterior. Uma falha antes do próximo
certificado deixa o proprietário residente servindo suas aplicações e o
supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas foram interrompidas e execute
o mesmo comando de inicialização com o ID da release anterior. Se a origem
original era a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos que chegaram durante a inatividade precisam de seu próprio plano de
compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local requer um proprietário de execução independente conectado no
macOS ou Linux e o digest do executável do Node registrado no momento do build.
Uma alocação pertencente a outro controlador obtém sua release desse
controlador. Um gateway local que serve um diretório estático mutável da árvore
de trabalho não pode usar essa seleção de release. Uma aplicação que depende de
um script ou link simbólico fora do arquivo compactado deve empacotar essa
dependência antes de poder ser fixada.

### Alterar as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita quando uma stack local adiciona ou remove aplicações. Uma stack de desenvolvimento não fixada usa o mesmo contrato de owner com sua configuração registrada. O owner deve anunciar `stoppedStackReconciliation@1`. O comando `stack prepare-release` na CLI e a admissão de release no Console mostram quais registros mantidos serão desativados. Um owner mais antigo informa a atualização necessária do owner antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a nova configuração e a nova release, incluindo arquivos completos de produtor para quaisquer aplicações importadas. O hash do script de um worker compartilhado, por si só, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário mantido inclui aplicações já removidas da configuração de destino. Use `--keep-infrastructure` quando seus bancos de dados e outros contêineres precisarem permanecer ativos.
3. Inicie a nova release explicitamente. O owner verifica exatamente as gerações paradas, descarta observadores de código-fonte obsoletos, atualiza as definições mantidas e desativa registros fora do grafo de destino. Em seguida, ele admite a inicialização normal ordenada por dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a integridade de cada aplicação. Após uma interrupção do controlador, inspecione o estado real do owner e tente novamente de forma explícita a inicialização selecionada. A recuperação a frio lê a mesma seleção do SQLite. A inicialização e a retomada automática nunca removem aplicações mantidas por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e selecione explicitamente a release anterior. Registros desativados anteriormente são recriados a partir daqueles artefatos selados originais. Um plano obsoleto, uma saída de processo não confirmada, uma operação inacabada ou uma falha na gravação durável bloqueiam a transição; isso não é tratado como uma remoção bem-sucedida.

Para expansões reversíveis de uma única aplicação em um destinatário que anuncia `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` aceitam `--infrastructure preserve --add-application <name>` (para uma única aplicação independente, sem dependências de inicialização nem migrações) e `--return-expansion <digest>` (com `--deployment-review`) para retornar de forma limpa.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços compartilhados mantém seu grafo selado de produtores. Dividir uma stack mista existente ainda exige uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não fornece parada persistente pública nem seleção de código-fonte por aplicação, e não torna segura a troca de toda a stack sem revisar os serviços compartilhados afetados por ela.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release selecionada. Um host local, um checkout de projeto usado como `cwd` e `watch: true` não significam que o código em execução venha desse checkout. Inspecione a identidade de release observada e o ponto de entrada de cada aplicação. Um servidor web estático empacotado não executa Vite nem fornece HMR; editar o checkout não atualiza esse servidor.

A seleção persistente atual aplica-se a **toda a stack**. `stack start --working-tree` altera as inicializações seguintes de todas as suas aplicações e exige uma parada revisada dessa stack. `project reread` preserva uma release selecionada. Atualmente não existe uma troca durável por aplicação entre código da árvore de trabalho e código de release. Não substitua um payload instalado nem redefina uma entrada de owner de forma privada para simular isso: essa prática contorna a seleção e pode ser perdida na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida na inicialização, na releitura e no diagnóstico, juntamente com uma transição do owner restrita às aplicações selecionadas. Ela deve preservar as identidades de outros processos, sobreviver a uma interrupção do controlador e manter a origem anterior para rollback. Até que esse contrato seja implementado e qualificado, uma stack que contenha serviços científicos ou de produção compartilhados não deve ser alternada para o modo de desenvolvimento como correção de frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação a partir de uma release de produtor compilada de forma independente. A release do produtor já deve existir no repositório de releases do controlador. Obtenha seu ID e o `manifestSha256` exato com `omnitron --json release show <release-id>`; o Console exibe o mesmo resumo criptográfico em **Releases → Built with → Manifest SHA-256**. Registre ambos os valores na configuração do consumidor:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Compile o consumidor por meio do comando comum `omnitron release build`. Ele verifica os portões de validação do produtor, o tamanho e o digest do arquivo, a entrada congelada, a origem do pacote e o destino de execução. Um arquivo antigo sem esses registros não pode ser importado. Um alias no consumidor altera o nome da aplicação na stack dele; isso não recompila o arquivo nem substitui o SDK do produtor. O consumidor carrega os bytes exatos do manifesto do produtor e seu arquivo, permanecendo autossuficiente caso a release avulsa do produtor seja removida posteriormente do repositório. Importações aninhadas preservam cada referência de produtor e os resultados independentes de seus portões.

Em **Releases → Artifacts**, expanda a origem de uma aplicação para visualizar o repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de manifestos. A saída em texto e em JSON da CLI mostra a mesma origem por aplicação. Os campos de origem de nível superior do consumidor ainda descrevem a própria compilação dele. Esses são insumos registrados da compilação; as observações atuais de inicialização permanecem em **Deployment state**.

Atualmente, aplicações importadas usam instalação **local** verificada de release. Prepare e selecione a release do consumidor conforme descrito acima. O executável do Node, a ABI e a plataforma do produtor devem corresponder ao execution owner local, e seu próprio adaptador e dependências devem permanecer dentro do arquivo. Seu diretório de trabalho padrão é o pacote instalado. Um `cwd` explícito pode apontar para dados mutáveis externos, mas não deve reintroduzir código de runtime nem dependências de um checkout de desenvolvimento. Uma entrada `releaseFrom` também não pode sobrescrever `bootstrap`, `script`, `releaseEntry`, `releaseRoot` nem habilitar um observador.

A preparação verifica o código sem executar o bootstrap do produtor. Detalhes de pré-requisitos e topologia permanecem desconhecidos até que sua declaração esteja disponível pelo ciclo de vida normal da aplicação; uma importação não resolvida é informada explicitamente. Ao substituir uma release selecionada, as verificações de migração comparam o pacote real do produtor e seus arquivos de migração existentes. Ausência de proveniência anterior ou alterações em migrações já aplicadas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer provisionamento ou alteração de registro. Ela exige declarações de implantação capturadas pelo produtor e um owner remoto compatível; uma importação local não concede essas capacidades. Owners locais mais antigos podem executar o pacote verificado sem emitir um recibo de inicialização. A release selecionada e os arquivos inspecionados continuam sendo evidências úteis, mas nenhum deles é apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço, como um gateway, precisar de arquivos distribuídos em um artefato de aplicação. Por exemplo, um gateway pode servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir os arquivos dela e a stack não dever iniciar nenhum processo web. O construtor de releases inclui o artefato referenciado, verifica a declaração de montagem e registra quaisquer programas de migração declarados. Compilar a primeira release do consumidor não exige uma stack em execução nem uma instalação existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O Omnitron verifica o payload instalado e monta seu diretório como somente leitura em `target`. O diagnóstico da stack na CLI e no Console indica a aplicação, o serviço e o `target` que ainda aguardam seleção. A topologia pode mostrar o serviço declarado antes que seu artefato seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público `@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes admitidos em sua inicialização. O bootstrap normal do Omnitron fornece `RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes que provedores ansiosos sejam inicializados. Isso não adiciona ao Titan em si uma dependência do Omnitron.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, a vinculação do SDK, o executável do Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto com a nova saída. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam `RuntimeOriginVerificationError`. Essas falhas nunca se transformam em um contexto `unavailable`. Processos filhos de bootstrap verificados devem carregar módulos compilados a partir da mesma instalação verificada. O desenvolvimento na árvore de trabalho mantém seu caminho de carregamento comum.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados mantêm a release, o manifesto, o arquivo, o commit de projeto e o commit do SDK do produtor original. O consumidor registra separadamente a release selecionada e o alias da aplicação. A preparação local e a geração de recibos remotos usam o mesmo mapeamento de origem. Quando um owner compatível verifica uma vinculação de consumidor, a CLI e o Console agrupam suas aplicações sob aquela release selecionada e preservam cada produtor original nas evidências expandidas. Produtores diferentes dentro de uma mesma release de consumidor, portanto, não são confundidos com implantações conflitantes. Evidências de consumidor ausentes ou malformadas nunca se tornam uma seleção confirmada; recibos de inicialização legados mantêm seu significado original.
Importações remotas continuam sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação de payload na inicialização não equivale a um recibo de inicialização emitido pelo owner do processo nem a uma verificação contínua da memória em execução. Um owner mais antigo pode executar a aplicação sem que a identidade de inicialização seja informada. Por si só, o SDK não consegue adicionar recursos que o owner não suporta.

Para um script compilado autônomo, chame `verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho. Isso verifica a entrada real do script; variáveis de ambiente, o Git HEAD de um checkout de código-fonte e a versão de um pacote não são substitutos. DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem importar APIs de sistema de arquivos nem de processos. A análise sintática verifica os seis campos que identificam o artefato, mas não aprova o artefato nem comprova que quem fez a chamada forneceu metadados verídicos.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto antes de abrir um stream externo e preserve essa identidade de sessão ao longo do processamento posterior. Não reetiquete linhas históricas nem mensagens de outro produtor com o runtime do agregador atual. Mantenha explícita a ausência de evidências históricas.

### Empacotar uma release específica de projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando um projeto adicionar seu próprio manifesto assinado ou artefatos nativos. Preencha um diretório de staging novo com os arquivos aprovados e, em seguida, gere os hashes antes de adicionar seu manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita symlinks. O gravador de arquivos também oferece suporte a links relativos internos para grafos de dependências, ordena as entradas, preserva bits de execução e remove timestamps do sistema de arquivos. A criação exclusiva protege uma release existente quando dois compiladores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça commit do arquivo `pnpm-lock.yaml`. O commit do projeto selecionado determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importador de workspace. O controlador resolve a configuração de registro do projeto, confere os arquivos compactados originais em relação aos digests SHA-512 do lockfile, verifica o commit de origem comum entre eles e confere os arquivos de pacote instalados. Um checkout irmão do Omnitron é desnecessário. Os arquivos compactados precisam conter um `gitHead` completo; pacotes mais antigos sem essa evidência não conseguem comprovar o commit do framework. As credenciais do registro pertencem à configuração do gerenciador de pacotes, não ao manifesto da release.
- **Arquivos compactados do framework versionados.** Um workspace pode fixar tarballs locais do framework no Git. Forneça o commit de origem exato com `--omni-commit <sha>`. O construtor de releases compila esse commit de forma independente a partir da fonte selecionada, compara o conteúdo dos pacotes com os arquivos compactados, confere os digests SHA-512 do lockfile e verifica os arquivos de pacote instalados. Nenhum provedor de hospedagem ou nome de branch é obrigatório. Um manifesto escrito pelo projeto consumidor não consegue comprovar a origem do pacote por si só.
- **Checkout vinculado.** Para desenvolvimento do framework, aponte os links do workspace para um único checkout do Omnitron. O controlador compila os pacotes vinculados a partir de seu clone limpo. Misturar pacotes do framework vinculados e de registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento terminou; não significa que a release passou nas verificações. A CLI e o Console interpretam os mesmos resultados registrados de gates e artefatos. `release build` sai com código **0** apenas quando todas as verificações registradas passaram e nenhum artefato falhou, **1** para uma verificação ou artefato com falha e **2** quando as verificações estão ausentes ou inacabadas (incluindo `--skip-gates`, timeouts e verificações encerradas à força). Uma falha tem precedência sobre verificações inacabadas. Sinais e exceções anteriores do build mantêm seus códigos de saída diferentes de zero usuais.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate ou artefato e retém o ID da release, o manifesto, os logs e os resultados individuais para diagnóstico. Verificações de build bem-sucedidas não autorizam a implantação: a admissão de destino, fonte, runtime, papel e ciclo de vida ainda é executada ao selecionar a release.

### Escolher uma fonte de SDK {#choose-an-sdk-source}

A localização do repositório e a confiança são preocupações separadas. O Omnitron usa o Git, em vez da API de um provedor de hospedagem, para inspecionar o histórico do código-fonte. GitHub, GitLab, servidores privados, espelhos e repositórios locais usam o mesmo contrato. O repositório do pacote oficial é um padrão fornecido por seus metadados, não um requisito da plataforma.

Mantenha os padrões do projeto ao lado dos release gates existentes no `package.json` do workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` seleciona a fonte real do SDK. `ref` é opcional: um `refs/heads/...` completo exige que o commit exato pertença a essa branch; um `refs/tags/...` completo exige que ele corresponda a essa tag. Omiti-lo não implica `main`. A configuração é lida a partir do commit do projeto selecionado. A seleção segue uma ordem única: uma substituição de build, `omnitron.framework` versionado e, em seguida, os metadados de repositório do pacote do framework fixado no lockfile. Pacotes legados sem metadados de repositório usam o repositório declarado pelo pacote do construtor. O desenvolvimento vinculado usa seu checkout vinculado, a menos que uma fonte explícita seja selecionada. Uma configuração explícita inválida falha em vez de selecionar outra fonte silenciosamente.

Uma substituição deliberada por build substitui essa seleção:

Pelo Console ou por RPC, selecionar outro repositório de SDK ou fornecer qualquer substituição de ambiente não vazia exige uma sessão de administrador atual e uma intenção de auditoria durável antes do início do build. Scripts de origem e configurações de ambiente para Git, gerenciadores de pacotes ou interpretadores podem executar código como o usuário do sistema operacional do controlador. A auditoria registra os nomes das variáveis de ambiente, nunca seus valores. Um objeto de ambiente vazio não constitui uma substituição. Operadores ainda podem compilar projetos registrados usando as configurações de fonte versionadas e o ambiente existente do controlador. A CLI local opera com o acesso existente do usuário do sistema operacional que a invoca; a validação de ambiente continua valendo.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários de navegador podem validar a mesma solicitação com a função pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs ambíguas e credenciais; ela não busca código nem concede permissão para compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **SDK source**. Builds comuns não precisam de campos extras. A CLI e o Console relatam o repositório selecionado, a ref e o commit exato no progresso do build. As substituições são registradas com a solicitação de build, e o manifesto resultante retém o repositório resolvido, o commit exato e qualquer ref exigida. O Console desativa substituições sem acesso de administrador atual ou quando um controlador mais antigo não informa suporte; esses controladores mantêm seu comportamento anterior de seleção de fonte. As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git; URLs que contenham senhas ou tokens HTTP são rejeitadas antes do registro da solicitação.

Os downloads do registro usam a própria configuração, autenticação e cliente HTTP do pnpm. O workspace selecionado limpo fornece `pnpm-workspace.yaml` e `.npmrc`; a configuração do usuário fornece credenciais, incluindo comandos `tokenHelper` exclusivos do usuário. Registros de escopo, TLS e opções de proxy seguem a mesma precedência da instalação congelada. A verificação de download nunca executa hooks de ciclo de vida de pacotes ou `.pnpmfile`. Os bytes compactados originais precisam corresponder ao SHA-512 versionado antes que seu conteúdo possa estabelecer a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório/objetos do Git como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de fonte recusa essas substituições porque elas podem alterar qual repositório é inspecionado. O executor de releases herda as chaves de ambiente atuais. Uma solicitação interna de registro que exija a remoção de uma chave é recusada antes de iniciar um worker; um ambiente parcial não é tratado como um ambiente de processo isolado. Auxiliares de credenciais do Git e a configuração SSH continuam disponíveis.

### Compilar a partir de fontes locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece seu commit selecionado; não é necessário um serviço de hospedagem de projetos acessível para clonar essas entradas locais. Use um repositório de SDK local explicitamente quando seu commit estiver disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor ainda cria clones limpos, executa a instalação congelada e os gates declarados e verifica o conteúdo dos arquivos compactados. Dependências preparadas ou um registro acessível são necessários; escolher o Git local não torna disponíveis pacotes ausentes. Para um build totalmente offline, prepare essas dependências e quaisquer fixtures de gate primeiro.

A publicação da fonte é uma observação separada em tempo de build. Um repositório local pode ser uma entrada de build válida sem estar publicado remotamente. Uma falha de rede ou ancestralidade indisponível é **não verificada**, não evidência de que um commit não foi publicado. Branches de rastreamento remoto em cache por si sós não comprovam a publicação. A política `release.requireOnRemote` da stack decide se a publicação remota confirmada é exigida para a implantação. Quando omitida ou `false`, a publicação não é um pré-requisito; a release ainda precisa satisfazer todos os outros requisitos. Um `true` explícito continua sendo imposto, inclusive para produtores importados. Substituições de fonte não ignoram gates, verificações de checksum nem essa política. Esses estados nunca indicam onde uma aplicação está em execução. O uso offline também exige que as fontes selecionadas, dependências e gates declarados estejam disponíveis naquele ambiente.

No Console, **Releases → Built with** e o comando da CLI `omnitron release show` identificam a fonte do framework e a contagem de pacotes. Use `--json` na CLI para inspecionar as versões npm registradas e os digests de integridade. Em uma stack remota, uma release de registro exige um proprietário de execução verificado e um alvo Node compatível. O SDK da aplicação continua sendo o grafo empacotado exato identificado pelo produtor; ele não precisa compartilhar o commit do SDK do proprietário. Uma atualização apenas do backend pode deixar um proprietário mais antigo encarregado das aplicações.

A admissão da release obtém evidências nativas por meio das mesmas credenciais SSH registradas, verificação de host e endpoint Netron privado da instalação. Ela não infere compatibilidade a partir da versão pública do daemon nem exige que uma aplicação use o SDK do controlador. A sonda atual de proprietário gerenciado remoto oferece suporte a instalações Linux com systemd; a instalação local verifica seu proprietário residente e executável nativo no host local. Uma alteração no proprietário ou na concessão do controlador invalida a prova. Um proprietário indisponível, um alvo incompleto ou um daemon acoplado gera uma recusa antes de qualquer migração ou reinicialização da aplicação. Corrija a condição informada e repita a verificação da release; alterar um carimbo de build não estabelece compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para fontes vinculadas, `--omni-commit` seleciona uma revisão. Para pacotes de registro, ele verifica o commit exato já fixado pelos seus arquivos compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o pacote estático para o ambiente de gateway dessa stack. A implantação retém os diretórios de build montados por gateways em execução e parados, incluindo gateways mais antigos que montam um build diretamente. Um link `current-<project>-<stack>` ausente não identifica outro build: a montagem original continua protegida da limpeza de retenção. Abas de navegador existentes mantêm acesso aos seus recursos com hash de conteúdo quando um build mais recente é publicado.

`--keep-source` retém os clones de build após o sucesso. `--skip-gates` registra os gates como não executados; isso não produz uma release verificada adequada para uma stack que exija esses gates.

Para executar as verificações existentes do workspace como release gates, declare os nomes dos scripts no `package.json` do workspace. Por exemplo, defina `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` quando ambos os scripts existirem. Cada um é executado via `pnpm run` em ordem, com um prazo limite por gate (`1..1440` minutos inteiros; gates não listados usam `120` minutos por padrão e cada `GateOutcome` registra `timeoutMs`). Nomes de gate desconhecidos ou timeouts fora do intervalo fazem tanto a pré-visualização quanto o build falharem, e o construtor verifica novamente a política de gates fixada no Git e os corpos dos scripts antes de cada gate. Um script que falhe ou seja interrompido deixa cada gate posterior marcado como `not-run`. Use uma única definição de gate por workspace. Um projeto que forneça tanto essa lista (ou `gateTimeoutMinutes`) quanto `scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O manifesto descreve o que foi compilado; a trilha de auditoria do daemon descreve qual release uma stack assumiu.

## Entenda o que está compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Um release é uma compilação armazenada que pode ser implantada em diversas stacks; compilá-lo ou baixá-lo não inicia nenhuma aplicação. Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto do release | Commits de origem, gates de compilação e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagem de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente dessa stack |
| Atestação | O que as sondas mediram, em qual stack e em qual momento |
| Snapshot de publicação Git | O resultado registrado da publicação do código-fonte no momento da compilação; novas compilações consultam a origem declarada |

No Console, selecione o projeto e abra **Releases**. **Estado de implantação** lista suas stacks, o posicionamento, as contagens de aplicações em execução/configuradas e a última implantação registrada. A mesma visualização aparece nos detalhes do release e da stack. Links de stack e de release conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controlador, dentro do filtro de projeto selecionado. Ela não é uma contagem de implantações ativas. **Carga elevada do host** registra quando a média de carga de cinco minutos de um host de compilação ficou acima da quantidade de núcleos de CPU ao término das verificações; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas stacks configuradas com apenas a stack remota em execução. Um release histórico ao lado de `test` não prova que esses processos ainda usam aquela compilação após atualizações posteriores. Owners atualizados relatam recibos de inicialização verificados: o ID do release, o SHA-256 do manifesto original, o SHA-256 do artefato, o ID de inicialização e o horário da verificação acompanham cada observação de processo. O Console exibe **Release de inicialização verificado** somente quando todas as aplicações em execução observadas possuem evidências de inicialização completas e consistentes. Pares ausentes, owners legados, manifestos conflitantes e releases mistos permanecem explícitos. Um recibo identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código já carregado na memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria, de um nome de diretório ou de um marcador de cache de compilação. Um nó inacessível ou uma requisição de inventário com falha permanece desconhecido, não parado nem vazio. Os recibos de inicialização confiam no nó, no owner do processo e no sistema de arquivos local; eles não são atestações remotas assinadas contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O owner também relata a `generation` atual da aplicação, de forma independente do `launchId` do recibo. O leitor compartilhado exige que esses valores correspondam quando o owner fornece uma geração. Isso abrange thread workers, pools de processos e aplicações exclusivamente de workers que não possuem um único PID principal; `pid: null` não significa que tal aplicação foi interrompida. A substituição de um processo filho invalida o recibo atual. Para aplicações instaladas, a substituição automática repete a verificação original do executável e do ambiente de carregamento antes de iniciar o novo processo. Assim que a composição de membros se estabiliza, o owner verifica novamente o release instalado e confirma apenas os filhos exatos e ativos do supervisor e os workers de pool observados durante toda essa verificação. Um arquivo alterado, uma admissão com falha, um worker ausente ou uma parada concorrente mantêm o motivo explicitamente **sem relato**. A reciclagem normal de workers pode, portanto, recuperar um recibo verificado sem reiniciar toda a aplicação. Um redimensionamento concluído parcialmente pode confirmar os membros reais; a prontidão e a quantidade solicitada de workers permanecem observações separadas.

Uma geração obsoleta ou malformada não pode ser recuperada por um PID positivo. Owners mais antigos sem geração mantêm sua leitura baseada em PID; aplicações sem um PID principal permanecem **sem relato** até que um owner atualizado possa observar sua inicialização. Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks distribuídas, cada réplica física carrega sua própria geração e recibo; uma linha agregada nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo um release atual sem relato ou histórico/inventário indisponível; `1` significa falha no comando. O JSON separa `inventory`, `history` e `runningRelease` por stack. Os formatos JSON mais antigos de `list` e `show` mantêm `deployedOn` por compatibilidade e identificam seu significado com `deploymentEvidence: "audit-history"`.

Quando a evidência de inicialização estiver ausente ou uma instalação puder ter sido alterada, use **Inspecionar arquivos instalados** na linha de estado de implantação da stack, ou `--inspect-installed` na CLI. Essa é uma operação explícita e somente leitura disponível para visualizadores; ela nunca é executada durante a coleta de status e nunca reinicia aplicações. O nó vincula sua leitura a observações recentes do owner sobre o processo, horário de início e ponto de entrada e, em seguida, calcula os hashes dos arquivos compactados retidos e do bootstrap atual. O controlador compara o SHA-256 do arquivo **e a contagem de bytes** com cada manifesto de projeto correspondente.

O resultado separa um release base retido das modificações instaladas. Um bootstrap alterado ou uma compilação de framework relatada diferente é marcado como **modificado**. Artefatos reutilizados podem corresponder a vários releases: todos os candidatos permanecem visíveis como ambíguos. Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória carregada não foram comprovados. Observações em disco nunca criam recibos de inicialização. Arquivos ausentes, backends de nó não suportados, carimbos de compilação indisponíveis, erros de catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma falsa correspondência. O JSON adiciona uma coleção `installed` separada sem alterar `runningRelease`; modificações, ambiguidade ou inspeção incompleta também saem com código `2`.

A inspeção tem limites definidos: uma varredura por nó, no máximo 32 manipuladores de aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo e 2 GiB de entrada de arquivos por nó. Subprocessos de arquivo têm prazo de dez segundos e saída limitada; o trabalho em disco do nó tem prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro requisições simultâneas e relata quaisquer nós excluídos pelo orçamento de tempo. Instalações maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum caminho de arquivo, variável de ambiente ou conteúdo de arquivo é aceito do visualizador.

O rótulo neutro **Histórico: test** indica uma implantação registrada. **Git: publicação registrada** significa que o manifesto registrou um resultado positivo de publicação do código-fonte. **Git: código-fonte não publicado** significa que registrou um resultado negativo, incluindo uma origem explicitamente local. **Git: não verificado** significa que o compilador não conseguiu estabelecer a publicação. Esses rótulos descrevem evidências da origem, não execução em localhost, status de upload no repositório de artefatos nem a disponibilidade atual de um servidor Git.

Novas compilações consultam os branches e tags atuais da origem declarada. Referências remotas em cache por si só não estabelecem publicação. Manifestos mais antigos mantêm a observação mais fraca de rastreamento remoto feita por seu compilador; atualizar o Console não fortalece nem reescreve esses recibos. Recompile para obter a nova observação. A política de stack `requireOnRemote` existente continua avaliando o resultado registrado para que uma atualização não invalide silenciosamente releases fixados nem o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa esse namespace ao par projeto/stack canônico e escolhe o registro mais recente. Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum registro adicional de projeto é necessário.

O ponto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` para outros clientes. Ele compõe as APIs de stack e auditoria existentes sem provisionar, iniciar, parar nem implantar nada.

## Identidade de dependências {#dependency-identity}

Para o desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Sobrescritas relativas `file:` e `link:` são resolvidas a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos versionados no repositório.

O pacote local transporta pacotes do workspace e sobrescritas locais de arquivo `file:`. Ele solicita ao pnpm as sobrescritas efetivas, valida o nome do pacote de cada arquivo e registra sua versão e seu SHA-256 em `BUNDLE.json`. O destino instala exatamente esses mesmos bytes. Um arquivo ausente ou fora de seu workspace de origem faz a compilação falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é verificada novamente antes da conclusão do pacote; alterar um arquivo durante o empacotamento faz a compilação falhar. O conteúdo do arquivo, a configuração de resolução e os lockfiles também participam do cache de compilação da aplicação, incluindo substituições de mesma versão.

Dependências diretas e dependências opcionais usam a mesma sobrescrita que os consumidores transitivos. Sobrescritas de versão do registry também são mantidas. Binários específicos da plataforma são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para o Linux. Após publicar uma dependência no npm, atualize sua versão e o lockfile, remova sua sobrescrita de arquivo local e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência a partir do registry {#promoting-a-dependency-from-npm}

Para um release coordenado do Xec ou Kysera, compare cada versão exata com o SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um tarball disponível para download podem ficar visíveis em momentos diferentes. Faça o download pelo nome do pacote e pela versão exata a partir de um cache limpo para exercitar o mesmo índice de uma instalação. Se essa leitura retornar `ETARGET` após o npm aceitar o upload, guarde o recibo original e tente a leitura novamente conforme o índice do registry é atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registry quanto com o recibo de preparação (o Omnitron 0.4.46 fixa o Xec `0.13.11` e o Kysera `0.10.8`). Quando todo o lote corresponder, atualize os manifestos e o lockfile em conjunto. Mantenha qualquer exceção de idade mínima de release restrita a uma versão de pacote exata e verificada. Execute duas compilações a partir de checkouts limpos separados com o mesmo executável do Node, a mesma versão do pnpm e o mesmo alvo. Compare o runtime, os arquivos compactados da aplicação e os ativos estáticos e, em seguida, teste a admissão dos arquivos resultantes no runtime de destino. Registros de releases ativos continuam se referindo aos seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute `omnitron --json stack progress <project> [stack]`. Cada inicialização de stack remota atribui um ID de operação ao provisionamento e à entrega entre seus nós. Expanda **Detalhes da transferência** para copiar esse ID, o timestamp ou o release selecionado. Duas stacks que compartilham um host e um nome de aplicação possuem observações separadas. O relatório mais recente de cada stack, nó e aplicação é mantido na memória do controlador. Um controlador anterior pode fornecer relatórios sem identidade de workspace. O Console mantém esses relatórios atrás de um controle explícito. Use **Auditoria** para inicializações registradas e **Releases** para evidências de qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O construtor de releases reproduz esse layout relativo com clones limpos de commits fixados. As ferramentas da aplicação podem usar a mesma validação por meio do ponto de entrada exclusivo do Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de código-fonte externas, alvos fora do workspace e layouts que escapem do diretório de compilação isolado. As ferramentas também devem verificar se os links instalados e os manifestos de pacote existem. Dependências publicadas não precisam de um layout de checkout irmão. Não substitua essa validação por uma contagem permitida de links: adicionar um módulo de framework não altera se um layout é reproduzível.

Ao verificar um lockfile antecessor com patches durante uma primeira transição para o registry com escopo, `@omnitron-dev/omnitron/source-layout` também exporta `previousPrismLayout(lockfile, selector, digest)` (exigindo um seletor exato `'@omnitron-dev/prism@<semver>'` e um digest SHA-256 de 64 caracteres hexadecimais correspondente ao `patchedDependencies` do lockfile e ao `patch_hash` de cada snapshot do Prism). `readReleaseGraph` e `readFrameworkLayout` continuam rejeitando todos os patches locais `@omnitron-dev/*` em releases candidatos.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Verifique o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram sobre uma release em uma stack nomeada.
Um build bem-sucedido por si só não comprova que a aplicação implantada funciona.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob sua concessão de implantação. O projeto fornece sua implementação de sonda.
O daemon registra os resultados e a proveniência das fontes das sondas.

Para enviar um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um modo de entrada: `--on-node` ou `--from`. O daemon verifica a atualidade
da atestação em relação ao histórico de implantação. Uma falha de sonda registrada
continua sendo uma falha; armazenar o resultado não a transforma em um gate aprovado.

## Mova uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no cofre. Os comandos de transferência usam o repositório de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` reescreve objetos
quando um repositório for encontrado danificado; trata-se de uma operação explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um mesmo bucket S3 pode atender builders em máquinas diferentes. Use o endpoint HTTPS quando os builders puderem alcançá-lo diretamente. Para um serviço MinIO vinculado à interface loopback, configure o builder no host de armazenamento com seu endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket privado de encaminhamento para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja a chave a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desativados. Uma chave privada criptografada pode referenciar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja o escopo de um gravador aos objetos do seu projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Build a release** para visualizar o destino configurado. Essa inspeção lê a configuração. Confirme a entrega efetiva publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em máquinas diferentes endereçam serviços separados, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um repositório compartilhado, emita credenciais independentes de gravação para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores permissão de PUT condicional e GET nos objetos do respectivo projeto. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH exclusiva para encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desative encaminhamento de socket Unix e encaminhamento reverso, encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres dos respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer sem assinatura nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retenha artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o comando prune informa o que removeria. Via RPC (`OmnitronRelease.prune`)
e no Console **Releases → Prune**, a exclusão exige o digest hexadecimal de 64 caracteres `review`
retornado pela pré-visualização (o parâmetro legado `apply: true` é rejeitado) e oferece suporte
a escopo por projeto. A limpeza aplicada protege as releases referenciadas pelos registros de
implantação mais recentes e pelas seleções ativas da stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e evidências de workers
ou consumidores). Se esse histórico estiver indisponível
ou uma release registrada não tiver identidade, a limpeza aplicada normal recusa a operação. Essa
proteção não atesta a identidade atual do processo; retenha explicitamente os artefatos de recuperação
e investigue implantações fora de banda antes da exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração com ferramentas do projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório da
aplicação. O Omnitron fornece o transporte entre nós, a coordenação de implantação e
os endereços de contêiner.

O ambiente do contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace
vem do nome registrado do projeto, em maiúsculas e com pontuação substituída
por sublinhados. Os valores usam o prefixo real dos contêineres da stack. Um projeto
chamado `sample` recebe, portanto, `SAMPLE_PG_CONTAINER`, mesmo que seus
contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada permaneça como banco de testes de integração
sem tornar sua identidade parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada para servidor/CLI: mantenha-o fora dos bundles de navegador e deixe o
daemon reter as credenciais de transporte em seu cofre. A CLI padrão e os pipelines do Console
continuam sendo a interface para executar e acompanhar implantações.

### Verifique um recibo de implantação {#deployment-target}

Uma Pipeline pode terminar com sucesso após preparar um build. Para saber se ela
também ativou a aplicação pretendida, verifique separadamente o destino salvo e o
recibo de execução. Os auxiliares em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa incondicional do Xec, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e da Pipeline, a revisão esperada da definição, o destino e o digest opcional de revisão. Uma execução parametrizada não se qualifica. |
| Ela relatou ativação? | `deploymentConfirmed` exige sucesso da execução e da etapa única do Xec, código de saída zero e uma linha final em JSON contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com escopo.
Ela rejeita linhas não relacionadas de controladores mais antigos que ignoram o escopo.
Uma rota salva não concede autoridade. Para o estado atual dos processos, acompanhe
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fixados do projeto e do runtime |
| `omnitron release list` | Listar artefatos do controlador e histórico de implantações registrado |
| `omnitron release status <project>` | Observar posicionamento da stack, estado dos processos e histórico separado de implantações |
| `omnitron release show <id>` | Inspecionar commits, gates e artefatos |
| `omnitron release attest <id>` | Registrar resultados de sondas para uma stack |
| `omnitron release push <id>` | Enviar para o repositório de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar uma release armazenada |
| `omnitron release prune` | Pré-visualizar ou aplicar retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota da aplicação usa um diretório separado identificado pela versão
do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não apaga o
diretório atualmente em execução. Uma falha na transferência, na validação do arquivo ou na verificação de destino
deixa os arquivos existentes da aplicação intactos. Releases verificadas nunca instalam
pacotes na chegada. O caminho legado explícito de bundle de desenvolvimento possui verificações
separadas de instalação e de engine; ele não é um fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação,
as identidades do produtor e do consumidor, o destino exato de execução e a vinculação física
do proprietário. A reutilização do recibo de outro proprietário é recusada mesmo quando os bytes do SDK
correspondem. A preparação não avalia um módulo da aplicação. Uma entrada instalada
deve passar na verificação do recibo antes da introspecção de inicialização ou da execução de scripts;
um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de inicialização. Se uma preparação falhar, nenhum candidato nesse nó é ativado. Migrações anteriores bem-sucedidas podem já ter sido confirmadas: isso não é uma transação distribuída entre bancos de dados de aplicações. Use alterações de esquema retrocompatíveis e backups de banco de dados verificados.

A publicação preserva definições de aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização do host mantendo seus hooks e grava arquivos privados de inicialização por meio de substituição atômica de arquivos. Um snapshot privado de registro no nó oferece suporte à restauração da configuração anterior após uma falha de publicação ou registro. Uma publicação com múltiplos arquivos pode ser interrompida; a verificação prévia de atualização do host recusa configurações inconsistentes. A restauração da configuração por si só não comprova que os processos em execução foram revertidos; inspecione a integridade da aplicação e o resultado da implantação.

### Compile à frente do checkout em execução {#published-source}

Suponha que um checkout registrado limpo precise permanecer na revisão A enquanto sua
branch publicada está pronta para a revisão B. Para uma operação `xec update stack-auto`,
coloque um objeto `publishedSource` sob `builder` em uma política privada
separada. Ele aceita exatamente três campos.

| Campo | Evidência exigida |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua referência de branch local e HEAD devem concordar. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A referência local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma URL de fetch e uma URL de push idêntica. |

O emissor compila um snapshot limpo a partir da referência de rastreamento verificada, mantendo
o checkout registrado e suas dependências no lugar. Uma alteração em qualquer uma das
revisões ou no remoto antes do envio bloqueia a atualização. Mantenha a mesma
política para revisão, preparação, ativação e reconciliação após uma resposta
perdida. Uma alteração posterior na branch não pode informar se uma operação enviada
foi executada. Inspecione seu recibo antes de tomar outra decisão.

Esse modo exclui `--watch`. Omita `publishedSource` para acompanhar a branch
local. Para uma transferência de backend, verifique separadamente quaisquer
[recibos históricos de montagem](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds de issuer e bundles offline {#selective-tests-and-issuer-builds}

- **Pré-visualização e execução de testes seletivos:** pré-visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passar o `--test-scope <digest>` retornado vincula o build a essa seleção exata; observe que clones rasos sem histórico em `--test-base` não conseguem comprovar um conjunto afetado). Projetos que implementam gates seletivos expõem
  `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor também podem exigir
  `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds de issuer e bundles de registro offline:** delegue o build de release a um nó issuer inscrito com `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para builds de issuer em Linux x64 sem acesso direto ao registro, forneça um espelho offline verificado via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação de subárvore web offline e `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK em vendor e preparação de rollback:** empacote como vendor uma revisão limpa do Omnitron
  com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adote-a via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de alternar uma stack consumidora para uma nova release de SDK do registro, prepare seu
  snapshot de rollback com
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  e em seguida inspecione o token preparado resultante com
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` e `--check` são mutuamente exclusivos, e `--previous` exige
  `--registry-artifacts`).

### Pools imutáveis de ativos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando usuários mantêm abas abertas entre implantações de frontend, retenha os ativos com hash anteriores no pool imutável de ativos do host em
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 completo do diretório. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação de falhas e serve respostas `404` genuínas com `Cache-Control: no-store` para ativos ausentes (nunca um fallback de HTML de SPA). Scripts de implantação no lado do servidor podem usar `RemoteDeployer.carryPreviousBuildForward`
(com escopo do proprietário), `immutableAssetsRoot(owner)`, `publishLocalAssets` e
`verifyLocalAssets` (`LocalAssetProof`) de
`@omnitron-dev/omnitron/operations`.

### Prepare um gateway enquanto o site antigo serve tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Arquivos.
A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare
na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original permanece ativo.
Uma preparação existente mantém suas entradas originais. Na ativação, a transição
`preserve` verifica a infraestrutura em execução e as árvores de origem e destino
revisadas. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem suportar
`--stage-gateway-lua`. Inclua-o junto com `--stage-direct-gateway` na primeira
preparação. Apenas um arquivo regular `lua/<name>.lua` com modo `0644`
pode ser alterado na árvore montada. O diretório deve permanecer montado como somente leitura
no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a
configuração e permite um único recarregamento após a validação. Ele deve observar
workers substitutos estáveis sob o mesmo processo mestre. O cercamento de manutenção do gateway usa
compare-and-set em Redis Lua nas chaves de implantação e aviso, e tanto atualizações de host quanto
rollouts de aplicação verificam `/` e `/api/main/health` (exigindo JSON
`status: "online"` e rejeitando um fallback de HTML de SPA) sob uma mesma geração de gateway
e token de sondagem. O despacho de rollout de aplicação usa
`OmnitronProject.dispatchReviewedRelease` (vinculando contadores de tentativa de uso único
no controlador para que um despacho interrompido possa ser retomado uma vez com segurança, exigindo 3 novas
observações saudáveis com pelo menos 5 segundos de intervalo e verificando `builder.sdk` e os
handles do pool de workers); implantações Linux autônomas também podem ser conduzidas por meio de
`pnpm exec xec update deploy <policy>`. Se uma resposta estiver ausente ou os workers
divergirem, mantenha ambos os builds, o registro de parada e o diário do destinatário. Reconcilie
a operação antes de qualquer outra ação. Não repita o recarregamento.

Se um envio direto ao gateway for recusado antes da publicação, a CLI receptora encerra
com `GATEWAY_UPLOAD_REFUSED` e preserva o diário do destinatário sem modificar
o seletor ativo nem as aplicações em execução. Tanto o controlador quanto a CLI
receptora podem revisar uma única nova tentativa somente estática:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec
recupera as entradas originais de staging a partir do diário de preparação. A revisão verifica
a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor
ativo e a evidência de recusa (o protocolo 1 verifica o único envio rejeitado
intacto correspondente ao tamanho do arquivo compactado e ao SHA-256; o protocolo 2 verifica o selo
tipado de recusa). A nova tentativa faz o staging apenas da árvore estática, sem reinstalar aplicações,
alternar o seletor ou recarregar o gateway.

Para uma stack local em árvore de trabalho com contêineres preservados, consulte
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e
atestar uma alteração local em `lua/*.lua` em relação aos commits do Git e aos arquivos montados em execução.
Após uma inicialização a frio em uma stack local desativada sem monitor de infraestrutura
ativo, revise primeiro os contêineres retidos com
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que
marca `coldGateway: true` e exige um `--review <digest>` explícito para registrar
`retainedGatewaySha256`) e, em seguida, execute
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirmar o gateway a frio mantém as aplicações paradas (`savedStart: null`,
`launch: "separate-review-required"`) e não autoriza inicialização, atualização de SDK,
backup ou migração de banco de dados.

`omnitron fleet publish-assets` retém separadamente os ativos públicos imutáveis.
Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os
inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados.
Isso permite manter chunks com hash antigos disponíveis para os navegadores durante uma troca.

O protocolo de implantação usa comandos ocultos no destinatário executados como a conta de
serviço inscrita com descritores de arquivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`,
limite de 512 MiB) e verificações de identidade de descritor antes da publicação:
`omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a
evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o
diretório de bloqueio privado, `omnitron fleet receive-static` recebe por streaming e valida
o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa
em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto
e `omnitron fleet gateway-operation` trata uma publicação aprovada. Execute o
fluxo de trabalho de implantação revisado em vez de chamar esses workers manualmente. Consulte o
[guia de atualização de host](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas no PostgreSQL que exigem o staging de uma release de retorno compatível com o mesmo SDK
(`xec recovery-handlers`), a verificação de programas históricos de migração do registro
(`reviewRegistryCliRelease`) e a coordenação de um proprietário de dados PostgreSQL inscrito
(`xec migrate-release`), consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em serviço com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham na pré-verificação antes de parar o daemon. O executável Node real de um daemon bifurcado é capturado e reutilizado para a reinicialização controlada, sem alterar o link global do Node no host. Atualizações do systemd preservam a vinculação de runtime capturada da unidade. As verificações de integridade específicas da aplicação devem passar após a restauração.

Novos nós sem um runtime usam o Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine da aplicação e use um runtime com escopo explícito ou configuração de supervisor ao atualizar um host que executa outro software.
