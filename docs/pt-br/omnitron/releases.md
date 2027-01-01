---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique os artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa o build de um artefato da sua implantação. Uma release
registra o **commit do projeto** e o **commit do Omnitron** usados para compilar
suas aplicações. O build é executado em clones limpos e armazena suas
verificações (gates), artefatos e manifesto.

## Desenvolvimento local de SDK e implantações via registro {#local-sdk-development-and-registry-deployments}

[Configure o registro](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao executor de builds. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no catálogo do pnpm e no lockfile
de registro resultante. Com um checkout local do framework, `omnitron sdk init`
prepara um pequeno hook do pnpm para o repositório consumidor. Faça commit desse
hook e do lockfile atualizado. Pare as aplicações da árvore de trabalho antes de
trocar suas dependências instaladas. A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre
os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais (overrides) e o lock do pnpm para instalações normais,
comandos de teste e IDEs. Mantenha o comando em execução enquanto edita a
plataforma. Ele monitora alterações no código-fonte, aguarda builds
bem-sucedidos e então atualiza as aplicações online afetadas cuja política de
monitoramento esteja habilitada na stack local especificada. Um frontend Vite
pode servir os módulos compilados dos pacotes selecionados pelo seu fluxo normal
de HMR. Omita `--stack` se quiser controlar o recarregamento das aplicações por
conta própria. Use `--no-watch` para instalar o perfil separadamente. Retome com
`omnitron sdk dev --stack dev`. A seleção salva persiste, mas o observador
(watcher) é um processo em primeiro plano: ele é encerrado quando esse comando
termina.

Ao alterar a seleção, o comando primeiro retém a instalação de dependências
atual e as saídas de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é
separada dos backups de banco de dados das aplicações: ela permite que
`sdk recover` restaure exatamente os bytes anteriores do SDK sem um novo build
ou outra resolução de dependências. Coloque o cache em um volume de
desenvolvimento com espaço suficiente para a quantidade de bytes retidos
informada. Uma recompilação única explícita ou uma inicialização revisada também
retém uma cópia de recuperação quando a seleção já está ativa. Um acerto de
cache do Turbo ainda pode substituir arquivos no diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK indica a próxima
fase e informa a duração da fase concluída junto com o tempo total decorrido.
O inventário mede os arquivos selecionados. A retenção os copia e confere as
cópias. A verificação confere novamente os arquivos originais e salva a prova de
recuperação. A contagem em MiB informada abrange as dependências e as saídas
geradas.

Leituras de arquivos, verificações de entrada, cálculo de hash de recibos,
verificação de arquivos compactados e cópias independentes são executados com
concorrência limitada (cópias paralelas de árvores irmãs em faixas
compartilhadas, cálculo de hash cancelável em worker threads para árvores não
triviais e um orçamento compartilhado de descritores de arquivo durante a
verificação dos arquivos compactados do framework instalados). As linhas de
progresso informam os arquivos regulares concluídos, os links simbólicos e os
MiB lógicos no máximo uma vez a cada 2 segundos durante `retain` e uma vez em
`verify` (abrangendo bytes lógicos, incluindo candidatos de cache descartados e
arquivos clonados, e não o uso físico em disco). A prova registra conteúdo,
modos e links simbólicos em ordem determinística. Se a cópia falhar, todos os
gravadores ativos são concluídos antes da remoção do diretório privado de
preparação (staging). A recuperação recusa edições externas ou uma gravação
interrompida cuja propriedade não possa ser estabelecida. Pare os consumidores
de código-fonte antes da recuperação; um timeout não prova que um gravador
antigo foi encerrado.

Para uma stack da árvore de trabalho parada intencionalmente, primeiro confirme
que a última parada manteve a infraestrutura. Obtenha uma nova revisão de
inicialização sobre esse estado parado e forneça o digest correspondente ao
watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O watcher compila o SDK e solicita uma inicialização para essa parada. As
primeiras gerações de aplicação confirmadas estabelecem os recibos do SDK. Se a
resposta for perdida, inspecione o estado informado antes de tentar novamente.
As aplicações que gerenciam o próprio HMR (`watch: false`) são informadas
separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` informa a origem ativa e a contagem de importações
verificadas. Adicione `--explain` para obter um diagnóstico offline que compara
os metadados locais do registro, a revisão/árvore do checkout, o
lockfile/entradas, as versões resolvidas do SDK e `previous.identity`
(identificando recibos antigos do macOS como `device-changed-without-uuid` —
novos recibos do macOS vinculam UUID do volume APFS + inode para que remontagens
permaneçam verificáveis, e `verifyPreparedRegistryInputs` oferece suporte à
migração de recibos antigos baseados em número de dispositivo) sem contatar o
responsável pela execução (`admission: "not-checked"`). Adicione `--stack dev`
para verificar os recibos existentes em relação às gerações atuais do
responsável, incluindo cadeias de atualizações aceitas do runtime via
`local-sync` verificadas por meio da linha de base somente leitura `registrySdk`
registrada durante a preparação local revisada do runtime (que resolve o limite
de um `registeredPath` vinculado para seu `root` físico e nunca altera recibos
de instalação nem autoriza seleção ou recuperação do SDK). Para confirmar uma
nova inicialização `preserve` (ou uma alteração limitada aos
`staticCheckoutFiles` declarados) em um SDK de registro aceito e inalterado
sem afetar outras stacks, execute
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
As revisões de repositórios consumidores em `sdk reattest` e nas transições de
SDK aceitam IDs completos de objetos Git em letras minúsculas tanto em **SHA-1
(40 hex)** quanto em **SHA-256 (64 hex)** correspondentes a
`--show-object-format=storage` — hashes abreviados e tags são rejeitados, ambos
os checkouts em uma transição ou revisão estática devem usar o mesmo formato de
objeto consumidor, e as revisões do framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) permanecem em SHA-1 de 40 caracteres. Ao
inspecionar projetos locais pares que fixam uma versão diferente do pnpm
durante `sdk registry --prepare/--check/--review`, defina
`OMNITRON_SDK_INSPECTION_PNPM` com o caminho absoluto de um executável pnpm. Em
uma **primeira** transição de registro com escopo definido
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` com
`--prepare` ou `--prepared --start-stopped` e sem recibo anterior de
inicialização do SDK), o planejador pode reter um patch exato de
`@omnitron-dev/prism@<semver>` registrado em commit em `patches/<name>.patch`
(blob Git regular `<= 1 MiB`, referenciado por `pnpm-workspace.yaml` e fixado
por SHA-256 no lockfile) para rollback após verificação estrita em memória de
substituições exatas de texto LF em até 16 arquivos `dist/**/*.js` /
`dist/**/*.d.ts` (`<= 8 MiB` no total); o patch verificado aparece em
`plan.before.rollbackPatch` (coberto pelo digest de revisão), enquanto a release
candidata deve avançar para uma versão diferente de `@omnitron-dev/prism` e um
commit diferente do framework **sem** patches de `@omnitron-dev/*`. Consulte
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Depois de parar as aplicações que usam o dev SDK, escolha o comando
correspondente à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile de registro congelado. |
| Arquivos compactados do SDK em commit | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos dos pacotes instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como
`"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para
uma release vendored, forneça a revisão completa do framework com `--omni-commit`
e o repositório de código-fonte para reprodução. O construtor verifica os
arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se
uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` no diretório registrado dentro do checkout limpo e, em
seguida, aplica as declarações do arquivo de ecossistema com precedência em caso
de colisão de nomes. A seleção de artefatos, os programas de migração de banco
de dados e os arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo
de stack inválido interrompe o build.

Registre o diretório que contém a configuração do ecossistema. O construtor
clona o repositório inteiro no commit selecionado e lê essa configuração a
partir do caminho registrado. Começando dali, ele encontra o `pnpm-lock.yaml` em
commit mais próximo até a raiz do repositório. O diretório desse lockfile é o
responsável pela instalação de dependências e pelos builds e gates do workspace.
Uma configuração aninhada pode compartilhar o lockfile do monorepo. O manifesto
registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como dependência de runtime de toda aplicação de
bootstrap. Durante o empacotamento, o construtor resolve seu ponto de entrada
público dentro do grafo instalado da aplicação. Uma dependência do Titan
fornecida apenas por um workspace pai falha nessa verificação antes que um
arquivo compactado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles
versionados no repositório e o gerenciador de pacotes fixado neles. O carimbo de
data/hora de build em um pacote limpo do framework corresponde ao horário do
commit; o registro da release informa quando o build foi realmente executado.
Uma exportação de código-fonte sem metadados Git pode fornecer
`SOURCE_DATE_EPOCH` em segundos Unix inteiros para o carimbo de build. A CI
compara o SHA-256 de dois arquivos compactados compilados e empacotados de forma
independente e verifica se alterar o conteúdo de um arquivo ou a permissão de
execução altera o hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não
identificam, isoladamente, um processo em execução nem provam que dependências
nativas compiladas para macOS serão executadas no Linux. Use o recibo de
inicialização e o runtime de destino ao verificar uma stack.

### Escolha o armazenamento de build {#choose-build-storage}

O construtor nativo, o catálogo de releases, a inspeção de artefatos e a limpeza
(pruning) usam a mesma variável `OMNITRON_RELEASES_DIR`. Sem ela, as releases
ficam em `$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina
essa variável no ambiente tanto do controlador quanto da CLI para colocar
checkouts de código-fonte, dependências de build instaladas, logs e artefatos em
um disco dedicado.

Crie primeiro os diretórios em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ter caminho absoluto e já existir. Um disco
indisponível faz a operação falhar; o Omnitron não cria um caminho de montagem
substituto nem recorre ao disco do sistema. As saídas temporárias de build usam
um diretório privado exclusivo na raiz temporária do sistema operacional
(`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe
esse diretório privado; a conclusão normal, a falha e o cancelamento o removem.
O encerramento abrupto do processo de build pode deixar dados temporários para
trás. Mantenha o caminho da raiz temporária curto quando os testes criarem
sockets Unix. `--keep-source` mantém os checkouts de código-fonte, mas não os
arquivos temporários.

A seleção de armazenamento pertence ao host. Substituições de ambiente por build
não podem alterar esses caminhos. Alterar o diretório não migra um catálogo
existente: preserve seus artefatos e registros, e coordene qualquer realocação
com builds e implantações ativos. Um controlador em execução deve receber a
mesma configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão alvo do Node e a versão
do pnpm fixada pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um link simbólico
para todo o diretório `node_modules` de outro checkout também reutiliza o estado
do workspace e os links desse outro checkout; lockfiles idênticos por si sós não
tornam esse diretório a instalação deste checkout. Em vez disso, compartilhe o
[armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure)
do gerenciador de pacotes. Em um checkout recém-criado, execute normalmente as
verificações declaradas pelo projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os pacotes
necessários. Um pacote ausente representa uma falha de pré-requisito. Mantenha
intactos o lockfile, as verificações de integridade dos arquivos compactados e os
scripts de build permitidos. Executar diretamente um binário de teste subjacente
pode ajudar a diagnosticar uma falha, mas não comprova que o ponto de entrada
normal do gerenciador de pacotes passou. Dependências nativas devem corresponder
ao Node, ao sistema operacional e à arquitetura selecionados.

As verificações da cópia de trabalho cobrem os arquivos presentes durante aquela
execução. Para uma release, faça commit do código-fonte desejado e use o builder
existente. Ele cria clones novos, instala a partir do lockfile congelado e
registra os gates e artefatos declarados. Para arquivos compactados de framework
incorporados (vendored), forneça a revisão completa do código-fonte e um
repositório local que a contenha; o builder reproduz e verifica os bytes desses
arquivos. A reprodução executa o `pnpm run build` declarado pelo framework,
incluindo quaisquer etapas auxiliares de geração e declaração, com as leituras de
cache do Turbo desativadas. Ela não substitui o processo por uma lista parcial de
tarefas. O resultado precisa corresponder ao SHA-512 de cada arquivo compactado
no commit antes da instalação da aplicação ou da execução dos gates. Um
repositório Git local é uma fonte suportada e não exige push.

Os builds atuais de pacotes do SDK resolvem o compilador pelo lockfile do
workspace. Para um SDK histórico, mantenha as ferramentas de build exigidas por
aquela revisão no `PATH` do builder isolado. Se os scripts de build chamarem
`npx`, inclua a CLI do npm fornecida com a distribuição fixada do Node.js. Execute
o build declarado do pacote na mesma imagem, com o mesmo `PATH` e a mesma política
de rede, antes de qualificar a release completa. O recibo do build completo
identifica os artefatos resultantes.

Um diretório isolado do controlador mantém os registros e as saídas de
qualificação fora do registro de um controlador em execução. Crie um novo
diretório para a tentativa, mantenha o daemon dele parado e use o mesmo
diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em
um monorepo. Declare os gates por meio de `omnitron.release.gates` no
`package.json` do workspace ou no arquivo existente `scripts/gates.mjs` (que
precisa ser um blob Git regular no commit fixado), nunca em ambos. O campo
opcional `omnitron.release.gateTimeoutMinutes` mapeia os nomes declarados em
`omnitron.release.gates` para prazos em minutos inteiros (`1..1440`, padrão de
`120` minutos, registrados em cada `GateOutcome.timeoutMs`). O builder verifica
os nomes dos gates no `package.json`, os timeouts, as entradas Git de
`omnitronEsbuildRecovery` e os corpos dos scripts — além da presença e do tipo
de `scripts/gates.mjs` — em relação ao commit Git fixado após a instalação e
antes de **cada** script de gate, de modo que hooks de ciclo de vida não possam
alterar a política de gates após o checkout. Sem nenhum dos dois, o manifesto
registra `not-run`; um artefato não é evidência de que os testes passaram.
`OMNITRON_HOME` isola o estado do controlador, não os bancos de dados de teste,
as portas de aplicação nem os serviços externos. Configure esses recursos
separadamente para as verificações do projeto.

### Mantenha a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a
partir do seu lockfile congelado. A reutilização de builds calcula o hash das
regras efetivas de override do pnpm, da ordenação delas e do conteúdo dos
arquivos compactados locais de override. Arquivos qualificados por versão,
aliases, seletores específicos de pacote pai e remoções de dependências
participam, portanto, da mesma identidade de build sem serem convertidos para as
regras de outro gerenciador de pacotes. Alterar os bytes de um arquivo
compactado no mesmo caminho invalida a reutilização; um checkout idêntico em
outro caminho temporário não invalida. Arquivos compactados locais de
override precisam permanecer dentro do workspace selecionado e preservar seus
bytes verificados.

Um bundle de código-fonte instalável pelo npm é uma saída diferente. As formas
de override suportadas por ele são mais restritas. Em particular, o seletor
`parent>child` do pnpm direciona apenas um filho imediato, enquanto um override
aninhado do npm também afeta descendentes mais profundos. O Omnitron recusa uma
conversão não suportada em vez de ampliar o efeito dela. Arquivos compactados
locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o alvo selecionado. Não afrouxa
as verificações de origem, lockfile, arquivos compactados ou admissão em tempo
de execução. Consulte a
[semântica de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e a
[semântica de overrides de bundle do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)
nativas.

### Mantenha a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório se tornam proveniência pública de build na CLI, no
Console e nos manifestos exportados. Use um auxiliar de credenciais do Git ou um
agente SSH para autenticação. Os builds de release rejeitam URLs remotas que
contenham informações de usuário HTTP, senhas, parâmetros de consulta ou
fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositório local continuam suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto
inválido**, com um motivo de recusa seguro; ele não é apresentado como um build
inacabado. O catálogo omite seus metadados brutos, incluindo manifestos de
produtor incorporados. A admissão verifica essas mesmas identidades sem alterar
seus bytes fixados. Restaure um manifesto original verificado ou crie uma nova
release com um repositório remoto sem credenciais; editar um manifesto
selecionado invalida seu digest.

### Operações independentes de projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build ao controlador pela CLI ou em **Releases → Build** no Console. Ambos fazem o envio ao mesmo serviço Netron. O ID do job retornado identifica o trabalho entre os clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte à publicação. A caixa de diálogo de build do Console lê os mesmos recursos e respeita controladores mais antigos que possuem um único builder exclusivo. Projetos diferentes podem gerar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um builder de CPU única. Defina `releaseBuildConcurrency` na configuração da instância para acompanhar a capacidade de CPU, memória, disco e serviços de teste. Outros projetos aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou da execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Os jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra os jobs ativos entre projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar o progresso dele. Overrides de variáveis de ambiente exigem acesso de administrador. O histórico de jobs mantém os nomes das variáveis de ambiente e omite os valores delas. Após a reinicialização de um controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implante uma release qualificada {#deploy-a-qualified-release}

Execute o build em uma máquina compatível com o ambiente de execução alvo, incluindo o executável do Node, a ABI e a libc. O ponto de entrada `release build` em primeiro plano dá suporte a builders de CI isolados sem um controlador em funcionamento. Um armazenamento de releases compatível com S3, compartilhado e configurado, transporta releases qualificadas entre um builder e um controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice no formato 2 usando um PUT condicional no S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas com o índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um armazenamento compartilhado antes de ativar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou executar um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam sua seleção local. O endpoint S3 deve dar suporte a PUTs condicionais e ETags fortes.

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

**Releases → Gerar uma release** oferece a opção **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates passam e os artefatos solicitados são gerados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um builder isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Implantar** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID exato de release. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão no alvo. A preparação também organiza os arquivos compactados instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um `stack start --release` explícito pode fazer a busca diretamente no armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem as observações atualizadas dos nós e das aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não conclui a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão das aplicações. A reversão (rollback) usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e concessões de implantação protegem recursos diferentes. Em nós disjuntos, os projetos são implantados de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. O valor zero reporta contenção imediatamente. `stack progress` e a visualização de implantação do Console mostram o nó ocupado e a stack que o detém. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino precisam estar acessíveis para adquirir suas concessões em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecionar a proveniência de migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não contêm
`migrations`.

Cada entrada declarada registra o caminho de origem, o blob do Git e o SHA-256,
além do caminho compilado e do SHA-256 obtidos do closure realmente empacotado.
O builder usa a mesma propriedade de banco de dados e as mesmas sobrescritas de
stack que a implantação. Com `--for <stack>`, ele registra as declarações
daquela stack. Sem uma stack selecionada, ele combina as stacks configuradas e
recusa vínculos conflitantes. Ele verifica arquivos físicos e bytes de
código-fonte comitados sem avaliar código da aplicação ou de migração.

A proveniência do programa não prova quais migrações foram executadas em um
banco de dados, nem inventaria cada arquivo-fonte importado. Um registro pode
mudar ao adicionar uma migração; seu fingerprint é separado do mapa imutável de
arquivos de migração. O executor compartilhado do Kysera continua responsável
por comparar os corpos das migrações aplicadas com o histórico do banco de
dados. Aplicações importadas preservam os registros do produtor. Registros
ausentes em um artefato mais antigo significam **desconhecido**, e um mapa vazio
de arquivos de migração não prova a ausência de programas de migração.

### Inspecionar um arquivo compactado sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando
as ferramentas precisarem inspecionar módulos compilados, binários nativos ou
recursos estáticos offline:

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
consumidor, seu produtor e alvo originais, o closure verificado, além do tamanho
e do SHA-256 de cada arquivo solicitado. O armazenamento padrão pode ser
sobrescrito com `releasesRoot`.

A inspeção reutiliza o carregamento de releases, a extração com limites e a
verificação completa do closure. Ela aceita um alvo diferente da máquina de
inspeção e nunca importa código da aplicação, inicia um owner ou registra uma
instalação. Os arquivos solicitados devem ser membros regulares físicos. O
cálculo de hash é feito em streaming; `includeContents` habilita a inclusão de
no máximo 4 MiB por arquivo e 16 MiB por requisição. Pode haver até 64 arquivos
solicitados, além da entrada de inicialização. Cópias temporárias privadas são
removidas em caso de sucesso ou falha. Os limites de recursos existentes do
verificador de árvore completa continuam valendo.

Isso comprova integridade em relação ao manifesto confiável, e não permissão de
implantação, aprovação nos gates de release, comportamento da aplicação ou
segurança de migração. Um arquivo compactado legado sem registro de
inicialização compilada, closure ou alvo é recusado. O carregador
compartilhado verifica todos os arquivos compactados na release selecionada;
portanto, um artefato irmão ausente ou corrompido também recusa a inspeção.

### Corresponder ao alvo de execução {#match-the-execution-target}

Um arquivo compactado de aplicação verificado contém seu código compilado,
dependências de produção, pacotes opcionais instalados e peers resolvidos.
Compile-o com o sistema operacional, a arquitetura, o binário do Node e a libc
de destino. `omnitron release show <release>` e **Releases → Compilado com**
exibem o alvo. Manifestos mais antigos exibem *Alvo não registrado*. A saída
JSON também inclui o digest do executável do Node.

A aplicação detém todo o seu SDK e adaptador de bootstrap. A instalação local e
a remota preservam o mesmo grafo de dependências arquivado: bytes dos pacotes,
peers, dependências opcionais e identidades de módulos permanecem os admitidos
pelo build. Um owner atualizado de forma independente fornece a supervisão de
processos e o executável exato do Node; ele não substitui os pacotes Titan ou
Omnitron da aplicação. O commit do SDK da aplicação e o commit do owner são
identidades separadas e podem ser diferentes.

Ambos os caminhos usam a mesma extração limitada de arquivos compactados e a
mesma verificação de closure. Antes da execução, eles verificam o digest e o
tamanho do arquivo compactado, a entrada de inicialização compilada, o grafo
privado de pacotes, o payload completo, o alvo e as opções permitidas do Node.
A entrega verificada é executada offline, sem instalar dependências nem
revincular o grafo. Uma incompatibilidade recusa a operação com a respectiva
causa; recompile para o alvo exigido ou corrija a entrada declarada em vez de
modificar um arquivo compactado instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada
do owner. Ela verifica o supervisor registrado, o processo ativo, o runtime
selado e o protocolo privado de execução residente 1 do Netron. A sonda mede o
alvo com o executável real do Node do owner, de forma independente do
controlador e do shell de login SSH. A admissão compara plataforma,
arquitetura, versão do Node, ABI nativa, SHA-256 do executável e libc com o
produtor de cada artefato. Um commit de framework correspondente não pode
substituir essa evidência; commits de framework diferentes são válidos.

O backend receptor fornece o extrator a partir do seu runtime atestado; o owner
fornece o vínculo de execução. ID do owner, PID e época do controlador são
verificados antes da entrega, do registro e da inicialização. Um protocolo
desconhecido, um daemon acoplado ou uma concessão alterada recusa a operação.
Essas verificações preservam os requisitos existentes de papel e de fencing de
destinatário; elas não constituem uma transação entre nós. Um owner mais antigo
pode executar o SDK compatível da própria aplicação sem reivindicar recursos
mais novos de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo compactado. Caminhos adicionais de
módulos, loaders e preloads não podem ser atestados. Após a inicialização, o
owner verifica o ponto de entrada da aplicação, o runtime e a árvore de
arquivos instalada. O recibo de inicialização permite que a CLI e o Console
diferenciem o histórico de entrega da release que um processo está realmente
executando.

### Interpretar uma inicialização remota após uma resposta perdida {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a saúde da aplicação antes de repetir uma inicialização.

O controlador pode ler o diagnóstico com escopo do receptor depois que uma resposta SSH é perdida. Ele diferencia um resultado pendente, um timeout, uma conexão perdida com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações inacabadas forem as primeiras sondas de saúde do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout do
desenvolvedor. A release selecionada identifica o arquivo compactado e o
manifesto usados em inicializações futuras. A configuração do projeto
registrado continua fornecendo seus diretórios de trabalho, ambiente, locais
de dados e infraestrutura. Uma stack que nunca selecionou uma release continua
iniciando a partir da sua árvore de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração incluídos na release participam da verificação. Um
link simbólico usado e seu destino resolvido participam ambos da verificação:
alterar apenas o link não permite selecionar silenciosamente outra configuração
com bytes atuais idênticos. Todo link usado deve estar rastreado, incluindo
links em caminhos de diretório; seu destino resolvido deve permanecer dentro do
mesmo repositório e não pode ser uma entrada de código-fonte ignorada. As mesmas
regras se aplicam a links usados por arquivos de configuração incluídos na
release. Links não rastreados ou que escapam do repositório, destinos
ignorados, código importado de fora do repositório e código-fonte dentro de um
submódulo Git sem vínculo verificado próprio recusam a admissão.

Um erro de inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos de runtime comuns
ignorados, como segredos locais da máquina lidos explicitamente pela
configuração, permanecem como entradas de runtime cujos bytes não são
verificados em relação ao commit da release. Essa exceção não torna admissível
código importado ignorado nem o destino ignorado de um link simbólico usado.
Um recibo de código-fonte não atesta todos os arquivos ou serviços externos que
um código de configuração confiável pode ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de uma entrada empacotada e de um grafo completo de dependências de
   produção. Aplicações de bootstrap devem resolver seu próprio adaptador
   compatível do Titan e do Omnitron. Por padrão, o bootstrap empacotado é
   `dist/bootstrap.js`. Defina o campo `releaseEntry` da aplicação para
   selecionar outro arquivo JavaScript compilado dentro do pacote dela.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos compactados e os disponibiliza em um
   diretório privado de staging. Ela pode ser executada enquanto a stack atende
   tráfego. Uma preparação bem-sucedida pode relatar `prepared: true`,
   `ok: false`, `state: "requires-stop"`. Os arquivos estão prontos, mas as
   aplicações ativas ainda usam o código anterior. Para uma stack local com
   owner independente, `declarations: "refresh-required"` significa que o
   controlador precisa de declarações dessa release candidata específica antes
   de revisar a preservação. Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual continua atendendo. Inspecione quaisquer falhas de captura
   por aplicação. Verifique a admissão novamente e execute
   `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar os recursos reais antes de
   agendar a parada. Um posicionamento que exija parada ainda relata esse
   estado.
3. Registre a seleção atual a partir de
   `omnitron --json stack status <project> <stack>` e combine uma janela de
   manutenção da aplicação. Para manter bancos de dados e outros contêineres da
   stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as
   aplicações, desabilita a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme todos os recibos de parada
   antes de prosseguir. Omita `--keep-infrastructure` apenas quando o plano
   revisado incluir a remoção de contêineres. Mantenha a release anterior ou a
   árvore de trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`.
   Verifique a prontidão da aplicação e as verificações de saúde específicas da
   origem. Uma inicialização subsequente simples, incluindo a recuperação do
   controlador, seleciona o mesmo manifesto. Recarregamentos do projeto
   preservam a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
owner mantém as aplicações isoladas (fenced) enquanto suas definições mudam. Se
o owner perder uma confirmação durante a troca, inspecione a stack antes de
emitir uma inicialização explícita para concluir a operação. Conteúdos da
release alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação de falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação invalida o certificado anterior. Uma falha antes do
próximo certificado deixa o owner residente atendendo suas aplicações e o
supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para fazer rollback, confirme se as aplicações afetadas pararam e execute o mesmo
comando de inicialização com o ID da release anterior. Se a origem original era
a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos que chegaram durante a indisponibilidade exigem seu próprio plano de
compatibilidade e recuperação. Um rollback de código não restaura esses dados.

Uma fixação local exige um owner de execução independente conectado no macOS ou
Linux e o digest do executável do Node registrado no momento do build. Uma
alocação pertencente a outro controlador obtém sua release desse controlador.
Um gateway local que serve um diretório estático mutável da árvore de trabalho
não pode usar essa seleção de release. Uma aplicação que depende de um script
ou link simbólico fora do arquivo compactado precisa empacotar essa dependência
antes de poder ser fixada.

### Alterar as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita
quando uma stack local adiciona ou remove aplicações. Uma stack de
desenvolvimento não fixada usa o mesmo contrato de proprietário com sua
configuração registrada. O proprietário precisa anunciar
`stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a
admissão de release do Console mostram quais registros retidos serão retirados.
Um proprietário mais antigo informa a atualização necessária do proprietário
antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de
   dados. Prepare a nova configuração e a nova release, incluindo arquivos
   completos do produtor para quaisquer aplicações importadas. O hash do script
   de um worker compartilhado, isoladamente, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. O inventário retido
   dela inclui aplicações já removidas da configuração de destino. Use
   `--keep-infrastructure` quando seus bancos de dados e outros contêineres
   precisarem ser mantidos.
3. Inicie a nova release explicitamente. O proprietário verifica as gerações
   exatas que foram paradas, descarta observadores de código-fonte obsoletos,
   atualiza as definições retidas e retira os registros fora do grafo de
   destino. Em seguida, ele admite a inicialização normal ordenada por
   dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma
   interrupção do controlador, inspecione o estado real do proprietário e tente
   novamente, de forma explícita, a inicialização selecionada. A recuperação a
   frio lê a mesma seleção do SQLite. O boot e a retomada automática nunca
   removem aplicações retidas por conta própria.

Para rollback, pare a stack atual, restaure a configuração anterior e selecione
explicitamente a release anterior dela. Os registros retirados anteriormente são
criados a partir daqueles artefatos selados originais. Um plano desatualizado,
uma saída de processo não confirmada, uma operação inacabada ou uma gravação
durável com falha bloqueiam a transição; isso não é tratado como uma remoção
bem-sucedida.

Para expansões reversíveis de uma única aplicação em um destinatário que anuncie
`stoppedStackReconciliation`, `omnitron stack check-release` e
`omnitron stack start` aceitam `--infrastructure preserve --add-application <name>`
(para uma aplicação independente, sem dependências de inicialização ou migrações)
e `--return-expansion <digest>` (com `--deployment-review`) para retornar de
forma limpa.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack
de serviços compartilhados mantém seu grafo de produtores selado. Dividir uma
stack mista existente ainda exige uma parada revisada de todas as aplicações
pertencentes àquela stack antiga. Isso não fornece parada pública persistente
nem seleção de origem por aplicação, e não torna uma troca de toda a stack
segura sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release
selecionada. Um host local, um checkout de projeto usado como `cwd` e
`watch: true` não implicam que o código em execução venha desse checkout.
Inspecione a identidade de release observada e o ponto de entrada de cada
aplicação. Um servidor web estático empacotado não executa Vite nem fornece
HMR; editar o checkout não consegue atualizar esse servidor.

A seleção persistente atual aplica-se a **toda a stack**.
`stack start --working-tree` altera as inicializações posteriores de todas as
suas aplicações e exige uma parada revisada dessa stack. `project reread`
preserva uma release selecionada. Atualmente não existe uma alternância durável
por aplicação entre o código da árvore de trabalho e o código de release. Não
substitua um payload instalado nem redefina uma entrada do proprietário de forma
privada para simular isso: essa prática ignora a seleção e pode ser perdida na
recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida
na inicialização, na releitura e nos diagnósticos, junto com uma transição do
proprietário com escopo limitado às aplicações selecionadas. Ela deve preservar
as demais identidades de processo, sobreviver a uma interrupção do controlador e
reter a origem anterior para rollback. Até que esse contrato seja implementado e
qualificado, uma stack que contenha serviços científicos ou de produção
compartilhados não deve ser alterada para o modo de desenvolvimento como
correção de frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação a partir de uma release de produtor
construída de forma independente. A release do produtor já deve existir no
armazenamento de releases do controlador. Obtenha o ID e o `manifestSha256` exato
com `omnitron --json release show <release-id>`; o Console mostra o mesmo digest
em **Releases → Built with → Manifest SHA-256**. Registre ambos os valores na
configuração do consumidor:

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

Faça o build do consumidor usando o comando normal `omnitron release build`. Ele
verifica os gates do produtor, o tamanho e o digest do arquivo, a entrada
congelada, a origem do pacote e o destino de execução. Um arquivo antigo sem
esses registros não pode ser importado. Um alias de consumidor altera o nome da
aplicação em sua stack; ele não reconstrói o arquivo nem substitui o SDK do
produtor. O consumidor carrega os bytes exatos do manifesto do produtor e o
arquivo dele, de modo que permanece autossuficiente se a release independente do
produtor for removida depois do armazenamento. Importações aninhadas preservam
cada referência de produtor e os resultados independentes de seus gates.

Em **Releases → Artifacts**, expanda a origem de uma aplicação para ver o
repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de
manifestos. A saída em texto e em JSON da CLI mostra a mesma origem por
aplicação. Os campos de origem de nível superior do consumidor continuam
descrevendo seu próprio build. Essas são entradas de build registradas; as
observações atuais de inicialização permanecem em **Deployment state**.

As aplicações importadas usam atualmente a instalação **local** verificada de
releases. Prepare e selecione a release do consumidor conforme descrito acima.
O executável Node, a ABI e a plataforma do produtor devem corresponder ao
proprietário de execução local, e o próprio adaptador e as dependências do
produtor devem permanecer dentro do arquivo. O diretório de trabalho padrão da
aplicação é o pacote instalado. Um `cwd` explícito pode indicar dados externos
mutáveis, mas não deve reintroduzir código de execução nem dependências de um
checkout de desenvolvimento. Uma entrada `releaseFrom` também não pode
sobrescrever `bootstrap`, `script`, `releaseEntry` ou `releaseRoot`, nem
habilitar um observador.

A preparação verifica o código sem executar o bootstrap do produtor. Os
detalhes de pré-requisitos e topologia permanecem desconhecidos até que sua
declaração esteja disponível por meio do ciclo de vida normal da aplicação; uma
importação não resolvida é relatada explicitamente. Ao substituir uma release
selecionada, as verificações de migração comparam o pacote real do produtor e
seus arquivos de migração existentes. Proveniência anterior ausente ou migrações
aplicadas alteradas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer
alteração de provisionamento ou de registro. Ela precisa de declarações de
implantação capturadas pelo produtor e de um proprietário remoto compatível; uma
importação local não concede essas capacidades. Proprietários locais mais antigos
podem executar o pacote verificado sem relatar um recibo de inicialização. A
release selecionada e os arquivos inspecionados continuam sendo evidências
úteis, mas nenhum dos dois é apresentado como uma identidade confirmada do
processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisar
de arquivos empacotados em um artefato de aplicação. Por exemplo, um gateway
pode servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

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

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir os
arquivos dela e a stack não dever iniciar nenhum processo web. O construtor de
releases inclui o artefato referenciado, verifica a declaração de montagem e
registra quaisquer programas de migração declarados. Gerar o build da primeira
release do consumidor não exige nenhuma stack em execução nem uma instalação
existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O
Omnitron verifica o payload instalado e monta seu diretório como somente leitura
em `target`. O diagnóstico da stack na CLI e no Console identifica a aplicação,
o serviço e o destino que ainda aguardam seleção. A topologia pode mostrar o
serviço declarado antes que seu artefato seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público
`@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes
admitidos para sua inicialização. O bootstrap normal do Omnitron fornece
`RUNTIME_CONTEXT` por meio da injeção de dependência do Titan antes que os
provedores de inicialização antecipada sejam inicializados. Isso não adiciona
uma dependência de Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, o vínculo do SDK, o executável Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto à nova saída. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Relatar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam
`RuntimeOriginVerificationError`. Essas falhas nunca se transformam em um
contexto indisponível. Processos filhos verificados do bootstrap devem carregar
os módulos compilados da mesma instalação verificada. O desenvolvimento na
árvore de trabalho mantém seu caminho normal de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` e `observedAt`. Os artefatos
importados retêm a release, o manifesto, o arquivo, o commit do projeto e o
commit do SDK do produtor original. O consumidor registra separadamente a release
selecionada e o alias da aplicação. A preparação local e a geração de recibos
remotos usam o mesmo mapeamento de origem. Quando um proprietário compatível
verifica um vínculo de consumidor, a CLI e o Console agrupam as aplicações dele
sob essa release selecionada e retêm cada produtor original nas evidências
expandidas. Portanto, produtores diferentes dentro de uma mesma release de
consumidor não são confundidos com implantações conflitantes. Evidências de
consumidor ausentes ou malformadas nunca se tornam uma seleção confirmada;
recibos de inicialização legados preservam seu significado original. Importações
remotas continuam sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na
inicialização não é um recibo de inicialização do proprietário do processo nem
uma verificação contínua da memória em execução. Um proprietário mais antigo
pode executar a aplicação enquanto a identidade de inicialização dela permanece
não relatada. Já o SDK da aplicação não pode adicionar capacidades de proprietário
não suportadas.

Para um script compilado independente, chame
`verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho.
Isso verifica a entrada real do script; variáveis de ambiente, o Git HEAD de um
checkout de código-fonte e a versão de um pacote não substituem essa etapa.
DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e
`parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem
importar APIs de sistema de arquivos ou de processo. O parsing verifica os seis
campos de identidade; ele não admite um artefato nem prova que o chamador
forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto
antes de abrir um stream externo e preserve essa identidade de sessão ao longo
do processamento subsequente. Não rotule novamente linhas históricas nem
mensagens de outro produtor com o runtime do agregador atual. Mantenha
explícitas as evidências históricas ausentes.

### Empacotar uma release específica do projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando
um projeto adicionar seu próprio manifesto assinado ou artefatos nativos.
Preencha um diretório de staging novo com os arquivos aprovados e, em seguida,
gere os hashes antes de adicionar o seu manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivo também
suporta links relativos internos para grafos de dependência, ordena as
entradas, preserva os bits de execução e remove os carimbos de data/hora do
sistema de arquivos. A criação exclusiva protege uma release existente quando
dois construtores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça commit do seu `pnpm-lock.yaml`. O commit selecionado
do projeto determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importer do workspace.
  O controlador resolve a configuração de registro do projeto, confere os pacotes
  originais com os digests SHA-512 do lockfile, verifica o commit de origem em comum
  e confere os arquivos de pacotes instalados. Um checkout irmão do Omnitron não é
  necessário. Os arquivos empacotados precisam conter um `gitHead` completo; pacotes
  mais antigos sem essa evidência não conseguem comprovar o commit do framework. As
  credenciais do registro pertencem à configuração do gerenciador de pacotes, não ao
  manifesto da release.
- **Pacotes do framework versionados.** Um workspace pode fixar tarballs locais do
  framework no Git. Informe o commit de origem exato com `--omni-commit <sha>`.
  O construtor de releases compila esse commit de forma independente a partir da
  origem selecionada, compara o conteúdo dos pacotes com os arquivos compactados,
  confere seus digests SHA-512 no lockfile e verifica os arquivos de pacotes instalados.
  Nenhum provedor de hospedagem ou nome de branch é obrigatório. Um manifesto escrito
  pelo projeto consumidor não consegue comprovar a origem do pacote sozinho.
- **Checkout vinculado.** Para desenvolvimento do framework, aponte os links do
  workspace para um único checkout do Omnitron. O controlador compila os pacotes
  vinculados a partir do seu clone limpo. Misturar pacotes do framework vinculados e
  vindos de registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto mantido indica que o empacotamento terminou; isso não significa que a
release passou nas verificações. A CLI e o Console interpretam os mesmos resultados
registrados de gates e artefatos. `release build` encerra com **0** somente quando
todas as verificações registradas passaram e nenhum artefato falhou, **1** quando há
falha em uma verificação ou artefato, e **2** quando há verificações ausentes ou não
concluídas (incluindo `--skip-gates`, timeouts e verificações encerradas à força).
Uma falha tem precedência sobre verificações não concluídas. Sinais e exceções
anteriores do build mantêm seus códigos de saída diferentes de zero usuais.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate
ou do artefato e mantém seu ID de release, manifesto, logs e resultados individuais
para diagnóstico. A aprovação nas verificações do build não autoriza a implantação:
a admissão de destino, origem, runtime, função e ciclo de vida continua sendo
executada no momento da seleção da release.

### Escolher uma origem do SDK {#choose-an-sdk-source}

A localização do repositório e a confiança nele são questões separadas. O Omnitron
usa o Git em vez da API de um provedor de hospedagem para inspecionar o histórico do
código-fonte. GitHub, GitLab, servidores privados, espelhos e repositórios locais
usam o mesmo contrato. O repositório do pacote oficial é um padrão fornecido pelos
seus metadados, não um requisito da plataforma.

Mantenha os padrões do projeto ao lado dos gates de release existentes no
`package.json` do workspace:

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

`repository` seleciona a origem real do SDK. `ref` é opcional: um
`refs/heads/...` completo exige que o commit exato pertença a essa branch; um
`refs/tags/...` completo exige que ele corresponda a essa tag. Omitir esse campo
não implica `main`. A configuração é lida a partir do commit selecionado do projeto.
A seleção segue uma única ordem: uma substituição informada no build, o
`omnitron.framework` versionado e, por fim, os metadados de repositório do pacote
do framework fixado no lockfile. Pacotes legados sem metadados de repositório usam o
repositório declarado do pacote construtor. O desenvolvimento vinculado usa seu
checkout vinculado, a menos que uma origem explícita seja selecionada. Uma
configuração explícita inválida causa falha em vez de selecionar silenciosamente
outra origem.

Uma substituição deliberada por build troca essa seleção:

Pelo Console ou por RPC, selecionar outro repositório do SDK ou fornecer qualquer
substituição não vazia de ambiente exige uma sessão ativa de administrador e uma
intenção de auditoria durável antes do início do build. Scripts de origem e
configurações de ambiente para Git, gerenciadores de pacotes ou interpretadores
podem executar código como o usuário de sistema operacional do controlador. A
auditoria registra os nomes das variáveis de ambiente, nunca seus valores. Um objeto
de ambiente vazio não constitui uma substituição. Operadores ainda podem compilar
projetos registrados usando as configurações de origem versionadas e o ambiente
existente do controlador. A CLI local opera com o acesso existente do usuário de
sistema operacional que a invoca; a validação de ambiente continua sendo aplicada.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários de navegador podem validar a mesma solicitação com a
função pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs
ambíguas e credenciais; ela não busca código nem concede permissão para compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do SDK**.
Builds comuns não precisam de campos extras. A CLI e o Console informam o
repositório selecionado, a ref e o commit exato no progresso do build. As
substituições são registradas junto à solicitação de build, e o manifesto resultante
mantém o repositório resolvido, o commit exato e qualquer ref obrigatória. O Console
desabilita substituições sem acesso atual de administrador ou quando um controlador
mais antigo não informa suporte; esses controladores mantêm seu comportamento
anterior de seleção de origem.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git;
URLs que contenham senhas ou tokens HTTP são rejeitadas antes do registro da
solicitação.

Os downloads do registro usam a própria configuração, autenticação e cliente HTTP do
pnpm. O workspace limpo selecionado fornece `pnpm-workspace.yaml` e `.npmrc`; a
configuração do usuário fornece credenciais, incluindo comandos `tokenHelper`
exclusivos do usuário. Registros por escopo, TLS e opções de proxy seguem a mesma
precedência da instalação congelada. A verificação do download nunca executa hooks de
ciclo de vida do pacote ou de `.pnpmfile`. Os bytes compactados originais devem
corresponder ao SHA-512 versionado antes que seu conteúdo possa comprovar a
identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório ou
objetos do Git, como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de origem
recusa essas substituições porque elas podem alterar qual repositório é inspecionado.
O executor de releases herda as chaves do ambiente atual. Uma solicitação interna
ao registro que exija excluir uma chave é recusada antes de iniciar um worker; um
ambiente parcial não é tratado como um ambiente de processo isolado. Auxiliares de
credenciais do Git e a configuração SSH permanecem disponíveis.

### Compilar a partir de origens locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit selecionado; não é
necessário ter um serviço de hospedagem do projeto acessível para clonar essas
entradas locais. Use um repositório local do SDK explicitamente quando o commit dele
estiver disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor continua criando clones limpos, executando a instalação congelada e os
gates declarados, e verificando o conteúdo dos pacotes compactados. É necessário ter
dependências preparadas ou um registro acessível; escolher o Git local não torna
pacotes ausentes disponíveis. Para um build totalmente offline, prepare essas
dependências e quaisquer fixtures dos gates antes.

A publicação da origem é uma observação separada, feita em tempo de build. Um
repositório local pode ser uma entrada de build válida sem estar publicado
remotamente. Uma falha de rede ou uma ancestralidade indisponível aparece como
**não verificada**, não como evidência de que um commit não foi publicado. Branches
de rastreamento remoto em cache, isoladamente, não comprovam publicação. A política
`release.requireOnRemote` da stack decide se a publicação remota confirmada é
obrigatória para a implantação. Quando omitida ou definida como `false`, a
publicação não é pré-requisito; uma release ainda precisa atender a todos os demais
requisitos. Um `true` explícito continua sendo exigido, inclusive para produtores
importados. Substituições de origem não ignoram gates, verificações de checksum nem
essa política. Esses estados nunca indicam onde uma aplicação está em execução. O uso
offline também exige que as origens selecionadas, dependências e gates declarados
estejam disponíveis nesse ambiente.

No Console, **Releases → Compilado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a quantidade de pacotes. Use `--json` na CLI
para inspecionar as versões npm registradas e os digests de integridade. Em uma stack
remota, uma release vinda de registro exige um proprietário de execução verificado e
um destino Node compatível. O SDK da aplicação continua sendo exatamente o grafo
empacotado identificado pelo produtor; ele não precisa compartilhar o commit do SDK
do proprietário. Uma atualização apenas do backend pode deixar um proprietário mais
antigo responsável pelas aplicações.

A admissão da release obtém evidências nativas por meio das mesmas credenciais SSH
registradas, verificação de host e endpoint privado do Netron usados na instalação.
Ela não infere compatibilidade a partir da versão pública do daemon nem exige que
uma aplicação use o SDK do controlador. A sonda remota atual de proprietário
gerenciado oferece suporte a instalações Linux com systemd; a instalação local
verifica seu proprietário residente e o executável nativo no host local. Uma mudança
de proprietário ou de concessão do controlador invalida a prova. Um proprietário
indisponível, um destino incompleto ou um daemon acoplado gera uma recusa antes de
qualquer migração ou reinicialização da aplicação. Corrija a condição indicada e
repita a verificação da release; alterar um carimbo de build não comprova
compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes de registro, ele confere o commit
exato já fixado pelos seus pacotes compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente de gateway dessa stack. A
implantação mantém os diretórios de build montados por gateways em execução e
parados, incluindo gateways mais antigos que montam um build diretamente. Um link
`current-<project>-<stack>` ausente não identifica outro build: a montagem original
permanece protegida contra a limpeza de retenção. Abas de navegador abertas mantêm
acesso aos seus assets com hash de conteúdo quando um build mais novo é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates` registra os
gates como não executados; isso não produz uma release verificada adequada para uma
stack que exige esses gates.

Para executar as verificações existentes do workspace como gates de release, declare
os nomes dos seus scripts no `package.json` do workspace. Por exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando ambos os scripts existirem. Cada um é executado via `pnpm run` em ordem, com
um prazo por gate (`1..1440` minutos inteiros; gates não listados têm padrão de `120`
minutos e cada `GateOutcome` registra `timeoutMs`). Nomes de gate desconhecidos ou
prazos fora do intervalo falham tanto na pré-visualização quanto no build, e o
construtor verifica novamente a política de gates fixada no Git e o corpo dos
scripts antes de cada gate. Um script com falha ou interrompido deixa cada gate
posterior marcado como `not-run`. Use uma única definição de gates por workspace. Um
projeto que fornece tanto essa lista (ou `gateTimeoutMinutes`) quanto
`scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O manifesto
descreve o que foi compilado; a trilha de auditoria do daemon descreve qual release
uma stack adotou.

## Entenda o que está compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui múltiplas stacks. Uma release é um build armazenado que pode ser implantado em várias stacks; compilá-la ou baixá-la não inicia nenhuma aplicação. Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagem de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente dessa stack |
| Atestação | O que as sondas mediram, em qual stack e em qual horário |
| Snapshot de publicação no Git | O resultado registrado da publicação do código-fonte no momento do build; novos builds consultam a origem declarada |

No Console, selecione o projeto e abra **Releases**. **Deployment state** (estado de implantação) lista suas stacks, posicionamento, contagens de aplicações em execução/configuradas e a última implantação registrada. A mesma visualização aparece nos detalhes da release e da stack. Links de stack e de release conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controlador, dentro do filtro do projeto selecionado. Ela não é uma contagem de implantações ativas. **High host load** (carga alta do host) registra uma média de carga de cinco minutos de um host de build acima da sua contagem de núcleos de CPU quando as verificações foram concluídas; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas stacks configuradas com apenas a stack remota em execução. Uma release histórica ao lado de `test` não comprova que esses processos ainda usam aquele build após atualizações posteriores. Owners atualizados relatam recibos de inicialização verificados: o ID da release, o SHA-256 do manifesto original, o SHA-256 do artefato, o ID de inicialização e o horário da verificação acompanham cada observação de processo. O Console exibe **Launch release verified** somente quando todas as aplicações em execução observadas apresentam evidências de inicialização completas e consistentes. Pares ausentes, owners legados, manifestos conflitantes e releases mistas permanecem explícitos. Um recibo identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código já carregado em memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria, de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma requisição de inventário que falhou permanece como desconhecido, e não como parado ou vazio. Os recibos de inicialização confiam no nó, no seu owner de processo e no sistema de arquivos local; eles não são atestações remotas assinadas contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O owner também informa a `generation` atual da aplicação, de forma independente do `launchId` do seu recibo. O leitor compartilhado exige que esses valores correspondam quando o owner fornece uma geração. Isso abrange workers de thread, pools de processos e aplicações exclusivas de worker que não têm um único PID principal; `pid: null` não significa que tal aplicação parou. A substituição de um processo filho invalida o recibo atual. Para aplicações instaladas, a substituição automática repete a verificação original do executável e do ambiente do carregador antes de criar o novo processo. Assim que o conjunto de membros se estabiliza, o owner verifica novamente a release instalada e confirma apenas os filhos exatos e ativos do supervisor e os workers de pool observados durante toda essa verificação. Um arquivo alterado, uma admissão malsucedida, um worker ausente ou uma parada simultânea mantém o motivo explicitamente **unreported** (não informado). A reciclagem normal de workers pode, portanto, recuperar um recibo verificado sem reiniciar toda a aplicação. Um redimensionamento concluído parcialmente pode confirmar os membros reais; a prontidão e a contagem solicitada de workers permanecem observações separadas.

Uma geração obsoleta ou malformada não pode ser recuperada por um PID positivo. Owners mais antigos sem suporte a geração mantêm sua leitura baseada em PID; aplicações sem um PID principal permanecem como **unreported** até que um owner atualizado possa observar sua inicialização. Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks distribuídas, cada réplica física carrega sua própria geração e recibo; uma linha agregada nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma release atual não informada ou histórico/inventário indisponível; `1` significa falha do comando. O JSON separa `inventory`, `history` e `runningRelease` por stack. Os formatos JSON mais antigos de `list` e `show` mantêm `deployedOn` por compatibilidade e identificam seu significado com `deploymentEvidence: "audit-history"`.

Quando a evidência de inicialização estiver ausente ou uma instalação puder ter sido alterada, use **Inspect installed files** (inspecionar arquivos instalados) na linha **Deployment state** da stack, ou `--inspect-installed` na CLI. Esta é uma operação explícita e somente leitura disponível para visualizadores; ela nunca é executada durante a consulta periódica de status e nunca reinicia aplicações. O nó vincula sua leitura a observações recentes do owner sobre o processo, horário de início e ponto de entrada, e então calcula os hashes dos arquivos compactados retidos e do bootstrap atual. O controlador compara o SHA-256 **e a contagem de bytes** do arquivo compactado com todos os manifestos de projeto correspondentes.

O resultado separa uma release base retida das modificações instaladas. Um bootstrap alterado ou um build de framework informado diferente é classificado como **modificado** (modified). Artefatos reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos. Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória carregada não foram comprovados. Observações em disco nunca criam recibos de inicialização. Arquivos compactados ausentes, backends de nó sem suporte, marcas de build indisponíveis, erros de catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma falsa correspondência. O JSON adiciona uma coleção `installed` separada sem alterar `runningRelease`; modificações, ambiguidade ou inspeção incompleta também retornam código de saída `2`.

A inspeção é limitada: uma varredura por nó, no máximo 32 handles de aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo compactado e 2 GiB de entrada de arquivos compactados por nó. Os subprocessos que processam os arquivos compactados têm prazo de dez segundos e saída limitada; o trabalho em disco do nó tem prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro requisições simultâneas e informa quaisquer nós excluídos pelo limite de tempo. Instalações maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum caminho de arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito do visualizador.

O rótulo neutro **History: test** indica uma implantação registrada. **Git: publication recorded** indica que o manifesto registrou um resultado positivo de publicação do código-fonte. **Git: unpublished source** indica que ele registrou um resultado negativo, incluindo uma origem explicitamente local. **Git: unverified** indica que o builder não conseguiu comprovar a publicação. Esses rótulos descrevem evidências do código-fonte, não execução em localhost, status de envio para o armazenamento de artefatos ou disponibilidade atual de um servidor Git.

Novos builds consultam as branches e tags atuais da origem declarada. Referências remotas em cache, sozinhas, não conseguem comprovar a publicação. Manifestos mais antigos mantêm a observação mais fraca de rastreamento remoto feita pelo seu builder; atualizar o Console não reforça nem reescreve esses recibos. Compile novamente para obter a nova observação. A política de stack existente `requireOnRemote` continua avaliando o resultado registrado para que uma atualização não invalide silenciosamente releases fixadas nem o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa esse namespace ao par projeto/stack canônico e escolhe o registro mais recente. Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum registro extra de projeto é necessário.

O ponto de entrada compatível com navegadores `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` para outros clientes. Ele compõe as APIs existentes de stack e de auditoria sem provisionar, iniciar, parar nem implantar nada.

## Identidade de dependências {#dependency-identity}

Para desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Sobrescritas relativas `file:` e `link:` são resolvidas a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos compactados versionados no repositório.

O bundle local carrega os pacotes do workspace e as sobrescritas locais de arquivo compactado `file:`. Ele solicita ao pnpm as sobrescritas efetivas, valida o nome do pacote de cada arquivo compactado e registra sua versão e SHA-256 em `BUNDLE.json`. O destino instala exatamente esses mesmos bytes. Um arquivo compactado ausente ou fora do seu workspace de origem faz o build falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é verificada novamente antes que o bundle seja concluído; alterar um arquivo compactado durante o empacotamento faz o build falhar. O conteúdo dos arquivos compactados, a configuração de resolução e os lockfiles também participam do cache de build da aplicação, incluindo substituições da mesma versão.

Dependências diretas e dependências opcionais usam a mesma sobrescrita que os consumidores transitivos. Sobrescritas de versão do registry também são preservadas. Binários específicos da plataforma são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para o Linux. Após publicar uma dependência no npm, atualize sua versão e seu lockfile, remova sua sobrescrita local de arquivo compactado e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência do registry {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o SHA-512 salvo pelo publicador. Um envio aceito, uma tag de distribuição e um tarball disponível para download podem ficar visíveis em momentos diferentes. Faça o download pelo nome do pacote e pela versão exata a partir de um cache novo para exercitar o mesmo índice de uma instalação. Se essa leitura retornar `ETARGET` após o npm aceitar o envio, mantenha o recibo original e repita a leitura conforme o índice do registry for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registry quanto com o recibo de preparação (o Omnitron 0.4.46 fixa o Xec em `0.13.11` e o Kysera em `0.10.8`). Assim que todo o lote corresponder, atualize os manifestos e o lockfile juntos. Mantenha qualquer exceção de idade mínima de release restrita a uma versão de pacote exata e verificada. Execute dois builds a partir de checkouts limpos separados com o mesmo executável Node, versão do pnpm e destino. Compare o runtime, os arquivos compactados das aplicações e os ativos estáticos e, em seguida, teste a admissão dos arquivos compactados resultantes no runtime de destino. Os registros de releases ativas continuam apontando para seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Deployments** no workspace do projeto ou execute `omnitron --json stack progress <project> [stack]`. Cada inicialização de stack remota atribui um ID de operação ao provisionamento e à entrega em seus nós. Expanda **Transfer details** (detalhes da transferência) para copiar esse ID, o timestamp ou a release selecionada. Duas stacks que compartilham um host e um nome de aplicação têm observações separadas. O relatório mais recente de cada stack, nó e aplicação é mantido na memória do controlador. Um controlador mais antigo pode fornecer relatórios sem identidade de workspace. O Console mantém esses relatórios atrás de um controle explícito. Use **Audit** para inicializações registradas e **Releases** para evidências de qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O builder de releases reproduz esse layout relativo com clones limpos de commits fixados. Ferramentas da aplicação podem usar a mesma validação por meio do ponto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de origem externas, alvos fora do workspace e layouts que escapem do diretório isolado de build. As ferramentas também devem verificar se os links instalados e os manifestos de pacote existem. Dependências publicadas não precisam de um layout de checkout irmão. Não substitua essa validação por uma contagem permitida de links: adicionar um módulo de framework não altera o fato de um layout ser reproduzível.

Ao verificar um lockfile predecessor com patch durante uma primeira transição com escopo para o registry, `@omnitron-dev/omnitron/source-layout` também exporta `previousPrismLayout(lockfile, selector, digest)` (exigindo um seletor exato `'@omnitron-dev/prism@<semver>'` e um digest SHA-256 de 64 caracteres hexadecimais correspondente a `patchedDependencies` do lockfile e ao `patch_hash` de cada snapshot do Prism). `readReleaseGraph` e `readFrameworkLayout` continuam rejeitando todos os patches locais `@omnitron-dev/*` em releases candidatas.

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

Uma atestação registra o que as sondas mediram sobre uma release em uma stack identificada pelo nome. Concluir o build com êxito, isoladamente, não comprova que a aplicação implantada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa sob seu lease de implantação. O projeto fornece a implementação das sondas. O daemon registra os resultados e a procedência das fontes das sondas.

Para enviar, em vez disso, um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use apenas um modo de entrada: `--on-node` ou `--from`. O daemon verifica se a atestação está atualizada em relação ao histórico de implantação. Uma falha de sonda registrada continua sendo uma falha; armazenar o resultado não a transforma em um gate aprovado.

## Mova uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial no cofre. Os comandos de transferência usam o armazenamento de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente. `--root <dir>` altera o diretório raiz local de releases. `push --repair` reescreve objetos quando um armazenamento é identificado como danificado; trata-se de uma operação explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em máquinas diferentes. Use seu endpoint HTTPS quando os builders puderem alcançá-lo diretamente. Para um serviço MinIO vinculado ao endereço de loopback, configure o builder no host de armazenamento com seu endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket privado de encaminhamento para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja sua chave a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode referenciar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital (fingerprint) do servidor SSH pelo registro do nó ou por outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja o escopo de um gravador aos objetos do seu próprio projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Build a release** para ver o destino configurado. Essa inspeção lê a configuração. Confirme a entrega real publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em máquinas diferentes apontam para serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um armazenamento compartilhado, emita credenciais independentes de gravação para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores permissão de PUT e GET condicionais nos objetos de seus projetos. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH dedicada apenas a encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite o encaminhamento de socket Unix e o encaminhamento reverso, o encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um destino recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres dos respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer sem assinatura nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retenha artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o comando prune informa o que removeria. Via RPC (`OmnitronRelease.prune`) e no Console em **Releases → Prune**, a exclusão exige o digest hexadecimal `review` de 64 caracteres retornado pela prévia (o parâmetro legado `apply: true` é rejeitado) e oferece suporte a escopo por projeto. O prune aplicado protege as releases referenciadas pelos registros de implantação mais recentes e pelas seleções ativas de stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e evidências de workers ou consumidores). Se esse histórico estiver indisponível ou se uma release registrada não tiver identidade, o prune aplicado padrão se recusa a prosseguir. Essa proteção não atesta a identidade atual do processo; retenha explicitamente artefatos de recuperação e investigue implantações fora de banda antes de excluir.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior ainda precisa ser compatível com o esquema atual. Consulte [Prontidão para produção](../deployment/production-readiness.md).

## Integração de ferramentas do projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório da aplicação. O Omnitron fornece transporte para os nós, coordenação de implantação e endereços de contêineres.

O ambiente de contêineres usa `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace deriva do nome registrado do projeto, convertido para maiúsculas com pontuação substituída por sublinhados. Os valores usam o prefixo real dos contêineres da stack. Um projeto chamado `sample`, portanto, recebe `SAMPLE_PG_CONTAINER`, mesmo que seus contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue servindo como ambiente de testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e `StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`. Esse é um ponto de entrada para servidor/CLI: mantenha-o fora de bundles de navegador e deixe o daemon reter as credenciais de transporte em seu cofre. A CLI padrão e os pipelines do Console continuam sendo a interface para executar e acompanhar implantações.

### Verifique um recibo de implantação {#deployment-target}

Um Pipeline pode concluir com êxito após preparar um build. Para saber se ele também ativou a aplicação pretendida, verifique separadamente o destino salvo e o recibo de execução. Os utilitários em `@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` a partir de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o destino e o digest opcional de revisão. Uma execução parametrizada não pode se qualificar. |
| A execução relatou ativação? | `deploymentConfirmed` exige êxito tanto na execução quanto na única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com escopo. Ele rejeita linhas não relacionadas vindas de controladores mais antigos que ignoram o escopo. Uma rota salva não concede autoridade alguma. Para verificar o estado atual do processo, consulte [a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compila commits fixados do projeto e do runtime |
| `omnitron release list` | Lista artefatos do controlador e o histórico de implantação registrado |
| `omnitron release status <project>` | Observa o posicionamento da stack, o estado do processo e o histórico de implantação separado |
| `omnitron release show <id>` | Inspeciona commits, gates e artefatos |
| `omnitron release attest <id>` | Registra resultados de sondas para uma stack |
| `omnitron release push <id>` | Envia ao armazenamento de artefatos configurado |
| `omnitron release pull <id>` | Busca e verifica uma release armazenada |
| `omnitron release prune` | Visualiza a prévia ou aplica a retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão do pacote não limpa o diretório em execução no momento. Uma falha na transferência, na validação do arquivo compactado ou na verificação do destino mantém os arquivos existentes da aplicação no lugar. Releases verificadas nunca instalam pacotes na chegada. O caminho explícito de bundle de desenvolvimento legado tem verificações separadas de instalação e de engine; ele não é um fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o destino exato de execução e o vínculo físico do proprietário. A reutilização do recibo de outro proprietário é recusada mesmo quando os bytes do SDK coincidem. A preparação não avalia nenhum módulo da aplicação. Uma entrada instalada deve passar na verificação do seu recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados precisam ser instalados e migrados com sucesso antes da publicação de novas definições de inicialização. Se uma preparação falhar, nenhum candidato nesse nó é ativado. Migrações anteriores bem-sucedidas podem já ter feito commit: esta não é uma transação distribuída entre os bancos de dados das aplicações. Use alterações de esquema compatíveis com versões anteriores e backups verificados do banco de dados.

A publicação preserva as definições de aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de upgrade de host mantendo seus hooks e grava arquivos privados de inicialização por meio de substituição atômica de arquivo. Um snapshot privado de registro no nó permite restaurar a configuração anterior após uma falha de publicação/registro. Uma publicação com múltiplos arquivos pode ser interrompida; a verificação prévia de upgrade de host recusa configurações inconsistentes. A restauração da configuração, por si só, não prova que os processos em execução foram revertidos; inspecione a saúde da aplicação e o resultado da implantação.

### Faça build à frente do checkout em execução {#published-source}

Suponha que um checkout limpo registrado precise permanecer na revisão A enquanto sua branch publicada já está pronta para a revisão B. Para uma única operação `xec update stack-auto`, adicione um objeto `publishedSource` em `builder` dentro de uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência exigida |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua referência local de branch e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A referência local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor compila um snapshot limpo a partir da referência de rastreamento verificada, deixando o checkout registrado e suas dependências intactos. Qualquer alteração em uma das revisões ou no remoto antes do despacho bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma mudança posterior na branch não indica se uma operação despachada foi executada. Inspecione o recibo antes de tomar outra decisão.

Este modo exclui `--watch`. Omita `publishedSource` para seguir a branch local. Para uma transferência de backend, verifique separadamente quaisquer [recibos históricos de montagem](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds por emissor e bundles offline {#selective-tests-and-issuer-builds}

- **Pré-visualização e execução seletiva de testes:** pré-visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo: `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]` (passar o `--test-scope <digest>` retornado vincula o build exatamente a essa seleção; observe que clones rasos sem o histórico de `--test-base` não conseguem comprovar o conjunto afetado). Projetos que implementam gates seletivos expõem `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtores também podem exigir `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds por emissor e bundles offline de registro:** delegue a compilação da release para um nó emissor inscrito com `omnitron release build ... --issuer <node-id> --run-id <uuid>` (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para builds em emissores Linux x64 sem acesso direto ao registro, forneça um espelho offline verificado via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação offline de subárvore web e `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK em vendor e preparação para rollback:** gere uma cópia em vendor de uma revisão limpa do Omnitron com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adote-a via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de alternar uma stack consumidora para uma nova release de SDK do registro, prepare o snapshot de rollback com `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pools imutáveis de ativos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando usuários mantêm abas abertas entre implantações de frontend, retenha ativos anteriores com hash no pool imutável de ativos do host em `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 do diretório completo. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação de falhas e serve respostas `404` genuínas com `Cache-Control: no-store` para ativos ausentes (nunca um fallback HTML de SPA). Scripts de implantação no servidor podem usar `RemoteDeployer.carryPreviousBuildForward` (com escopo do proprietário), `immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets` (`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Prepare um gateway enquanto o site antigo atende tráfego {#prepare-gateway}

Para um gateway direto, solicite a preparação durante a **primeira** entrega de Files. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes da troca.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original permanece ativo. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores revisadas de origem e destino. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem dar suporte a `--stage-gateway-lua`. Inclua essa flag junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com permissão `0644` pode mudar na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a configuração e permite apenas uma recarga após a validação. Ele deve observar workers substitutos estáveis sob o mesmo processo master. O bloqueio de manutenção do gateway usa compare-and-set em Lua no Redis nas chaves de implantação e aviso, e tanto upgrades de host quanto rollouts de aplicação verificam `/` e `/api/main/health` (exigindo JSON `status: "online"` e rejeitando fallback HTML de SPA) sob uma única geração de gateway e um único token de sonda. O despacho de rollout de aplicação usa `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de tentativa de uso único no controlador para que um despacho interrompido possa ser retomado uma vez com segurança, exigindo 3 novas observações saudáveis com intervalo mínimo de 5 segundos e verificando `builder.sdk` e os handles do pool de workers); implantações Linux autônomas também podem ser conduzidas por meio de `pnpm exec xec update deploy <policy>`. Se faltar uma resposta ou os workers divergirem, mantenha ambos os builds, o registro de parada e o diário do destinatário. Reconcilie a operação antes de qualquer outra ação. Não repita a recarga.

Se um upload de gateway direto for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o diário do destinatário sem modificar o seletor ativo nem as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa apenas dos arquivos estáticos:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de preparação a partir do diário de preparação. A revisão verifica a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 confere o único upload rejeitado intacto, verificando se o tamanho do arquivo compactado e o SHA-256 coincidem; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa prepara apenas a árvore estática, sem reinstalar aplicações, trocar o seletor ou recarregar o gateway.

Para uma stack local em working tree com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma única alteração local em `lua/*.lua` em relação aos commits Git e aos arquivos montados ativos. Após uma inicialização a frio em uma stack local desativada sem monitor de infraestrutura ativo, primeiro revise os contêineres retidos com `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` e exige um `--review <digest>` explícito para registrar `retainedGatewaySha256`) e, em seguida, execute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar o gateway a frio mantém as aplicações paradas (`savedStart: null`, `launch: "separate-review-required"`) e não autoriza inicialização, atualização de SDK, backup nem migração de banco de dados.

`omnitron fleet publish-assets` retém separadamente ativos públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis para os navegadores durante uma troca.

O protocolo de implantação usa comandos ocultos no destinatário, executados como a conta de serviço inscrita com descritores de arquivo compactado privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade do descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de bloqueio, `omnitron fleet receive-static` transmite e valida o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` lida com uma publicação aprovada. Execute o fluxo de trabalho revisado de implantação em vez de chamar esses workers manualmente. Consulte o [guia de upgrade de host](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem preparar uma release de retorno compatível com o mesmo SDK (`xec recovery-handlers`), verificar programas históricos de migração do registro (`reviewRegistryCliRelease`) e coordenar um proprietário de dados PostgreSQL inscrito (`xec migrate-release`), consulte [Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de um upgrade controlado do daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release desatualizados falham na verificação prévia antes da parada do daemon. O executável Node real de um daemon em fork é capturado e reutilizado na reinicialização controlada, sem alterar o link global do Node no host. Upgrades do systemd preservam o vínculo de runtime da unit capturada. As verificações de saúde específicas de cada aplicação devem passar após a restauração.

Novos nós sem runtime usam Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine da aplicação e use uma configuração de runtime ou de supervisor com escopo explícito ao atualizar um host que executa outros softwares.
