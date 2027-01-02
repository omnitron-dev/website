---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa a compilação de um artefato da sua implantação. Uma release
registra o **commit do projeto** e o **commit do Omnitron** usados para compilar suas
aplicações. O build é executado em clones limpos e armazena seus gates, artefatos
e manifesto.

## Desenvolvimento local do SDK e implantações via registry {#local-sdk-development-and-registry-deployments}

[Configure o registry](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao runner de build. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo pnpm e do lockfile do registry
resultante. Com um checkout local do framework, `omnitron sdk init` prepara um pequeno
hook do pnpm para o repositório consumidor. Faça commit desse hook e do lockfile atualizado.
Pare as aplicações da working tree antes de trocar suas dependências instaladas.
No workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física
entre os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
os overrides locais e o lock do pnpm para instalações normais, comandos de teste e IDEs.
Mantenha o comando em execução enquanto edita a plataforma. Ele observa alterações no código-fonte,
aguarda builds bem-sucedidos e, em seguida, atualiza as aplicações online afetadas cuja
política de watch esteja habilitada na stack local nomeada. Um frontend Vite pode servir os
módulos compilados dos pacotes selecionados pelo seu caminho normal de HMR. Omita `--stack`
para controlar a recarga das aplicações manualmente. Use `--no-watch` para instalar o perfil
separadamente. Retome com `omnitron sdk dev --stack dev`. A seleção salva persiste,
mas o watcher é um processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação atual de dependências e as
saídas de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups do banco de dados da aplicação: ela permite que `sdk recover` restaure exatamente os
bytes anteriores do SDK sem um novo build ou outra resolução de dependências. Coloque o
cache em um volume de desenvolvimento com espaço suficiente para os bytes retidos informados.
Uma recompilação única explícita ou uma inicialização revisada também retém uma cópia de recuperação
quando a seleção já está ativa. Um acerto de cache do Turbo ainda pode substituir arquivos
no diretório de saída.

Para árvores `node_modules` de `8 MiB` ou mais, os snapshots de recuperação de dev e de registry
usam o **formato de imagem de recuperação de SDK 1** — dois arquivos privados (`data` como um fluxo
sequencial e `index` registrando digests SHA-256 por página, digests de arquivo, modos,
timestamps, diretórios e symlinks). Restaurar snapshots no formato 1 exige uma
CLI com suporte ao formato de imagem 1 (snapshots anteriores baseados em diretório continuam legíveis).
`omnitron sdk dev --prepared` lê a instalação ativa e a imagem de recuperação
simultaneamente, `preflightRuntimeRegistrySdks` verifica o status do Git antecipadamente,
verifica até três raízes de SDK independentes simultaneamente
(`REGISTRY_PROJECT_CONCURRENCY = 3`) com reverificações de links de registro entre peers
a cada conclusão e antes de cada novo slot, compartilha evidências determinísticas de análise de
arquivos compactados (`archiveScope`) entre leitores e permite que percursos longos de diretório
peguem emprestadas dinamicamente threads worker ociosas nos limites de execução (`>= 128` entradas
restantes) conforme verificações mais curtas terminam.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK nomeia a próxima fase e
informa a duração da fase concluída junto com o tempo total decorrido.
O inventário mede os arquivos selecionados. A retenção os copia e verifica as
cópias. A verificação reverifica os arquivos originais e salva a prova de recuperação.
A contagem de MiB informada abrange dependências e saídas geradas.

Leituras de arquivo, verificações de entrada, hashing de recibos, verificação de arquivos compactados e cópias
independentes são executados com concorrência limitada (cópias paralelas de árvores irmãs em lanes
compartilhadas, hashing cancelável em threads worker para árvores não triviais e um orçamento compartilhado de
descritores de arquivo durante a verificação de arquivos compactados do framework instalados). As linhas de
progresso informam arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo
uma vez a cada 2 segundos durante `retain` e uma vez em `verify` (abrangendo bytes
lógicos, incluindo candidatos de cache descartados e arquivos clonados, não o uso físico de
disco). A prova registra conteúdo, modos e links simbólicos em ordem
determinística. Se a cópia falhar, todos os escritores ativos terminam antes que o diretório privado de preparação
seja excluído. A recuperação recusa edições externas ou uma gravação interrompida
cuja propriedade não possa ser estabelecida. Pare os consumidores de código-fonte antes da recuperação; um
timeout não é prova de que um escritor antigo parou.

Para uma stack da working tree parada intencionalmente, confirme primeiro que a última
parada reteve a infraestrutura. Obtenha uma nova revisão de inicialização sobre esse estado
parado e depois informe o digest ao watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

O watcher compila o SDK e solicita uma inicialização para essa parada. As primeiras
gerações confirmadas das aplicações estabelecem os recibos do SDK. Se a resposta for
perdida, inspecione o estado informado antes de tentar novamente. Aplicações que gerenciam
o próprio HMR (`watch: false`) são relatadas separadamente. Adicione `--no-watch` para
uma única inicialização revisada.

`omnitron --json sdk status` informa a origem ativa e a contagem de importações verificadas.
Adicione `--explain` para um diagnóstico offline que compara metadados do registry local,
revisão/árvore do checkout, lockfile/entradas, versões resolvidas do SDK e
`previous.identity` (identificando recibos mais antigos do macOS como
`device-changed-without-uuid` — novos recibos do macOS vinculam UUID do volume APFS + inode
para que remontagens permaneçam verificáveis, e `verifyPreparedRegistryInputs` dá suporte à
migração a partir de recibos antigos baseados em número de dispositivo) sem contatar o execution
owner (`admission: "not-checked"`).
Adicione `--stack dev` para verificar os recibos existentes em relação às gerações atuais do
owner, incluindo cadeias de atualizações de runtime `local-sync` aceitas verificadas
por meio da linha de base somente leitura `registrySdk` registrada durante a preparação revisada do
runtime local (que resolve um limite `registeredPath` vinculado para seu
`root` físico e nunca altera recibos de instalação nem autoriza seleção/recuperação do
SDK).
Para confirmar uma nova inicialização `preserve` (ou uma alteração limitada aos
`staticCheckoutFiles` declarados) em um SDK de registry aceito e inalterado sem tocar em
outras stacks, execute
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Quando um checkout consumidor com um `scopedReview` aceito avança para um commit
limpo, `xec update local-auto` também pode verificar um
`stack-reattest` aceito de forma independente no mesmo owner via
`omnitron --json sdk status --project-dir <root> --stack <stack>` antes da
preparação e novamente antes da ativação.
Revisões do repositório consumidor em `sdk reattest` e em transições do SDK aceitam IDs
completos de objeto Git em minúsculas tanto em **SHA-1 (40 hex)** quanto em **SHA-256 (64 hex)**
correspondentes a `--show-object-format=storage` — hashes abreviados e tags são
rejeitados, ambos os checkouts em uma transição ou revisão estática devem usar o mesmo
formato de objeto do consumidor, e as revisões de framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) permanecem SHA-1 de 40 caracteres.
Ao inspecionar projetos locais peers que fixam uma versão diferente de pnpm durante
`sdk registry --prepare/--check/--review`, defina `OMNITRON_SDK_INSPECTION_PNPM` com
o caminho absoluto de um executável pnpm. Em uma **primeira** transição de registry com escopo
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` com
`--prepare` ou `--prepared --start-stopped` e sem recibo anterior de inicialização do SDK),
o planejador pode reter um único patch exato commitado de `@omnitron-dev/prism@<semver>`
em `patches/<name>.patch` (blob Git regular `<= 1 MiB`, referenciado por
`pnpm-workspace.yaml` e fixado por SHA-256 no lockfile) para rollback após
verificação estrita em memória de substituições exatas de texto LF em até 16 arquivos
`dist/**/*.js` / `dist/**/*.d.ts` (`<= 8 MiB` no total); o patch verificado
aparece em `plan.before.rollbackPatch` (coberto pelo digest de revisão), enquanto
a release candidata deve avançar para uma versão diferente de `@omnitron-dev/prism` e
outro commit de framework, **sem** patches de `@omnitron-dev/*`. Consulte
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Depois de parar as aplicações que usam o SDK de dev, escolha o comando que corresponde à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile congelado do registry. |
| Arquivos compactados do SDK versionados | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos dos pacotes instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada nos builds de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O construtor verifica os arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e
depois aplica as declarações do arquivo de ecossistema com precedência em caso de colisões
de nomes. A seleção de artefatos, os programas de migração de banco de dados e os
arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de stack inválido interrompe o build.

Registre o diretório que contém a configuração do ecossistema. O construtor
clona todo o repositório no commit selecionado e lê essa configuração
no caminho registrado. A partir dali, ele encontra o `pnpm-lock.yaml` commitado
mais próximo até a raiz do repositório. O diretório desse lockfile é responsável pela
instalação de dependências, pelos builds do workspace e pelos gates. Uma configuração aninhada pode
compartilhar o lockfile do monorepo. O manifesto registra seu caminho relativo em
`project.directory`.

Declare `@omnitron-dev/titan` como dependência de runtime de toda aplicação
de bootstrap. Durante o empacotamento, o construtor resolve seu ponto de entrada público
dentro do grafo da aplicação instalada. Uma dependência do Titan fornecida apenas por um
workspace pai falha nessa verificação antes que um arquivo compactado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles versionados e
o gerenciador de pacotes fixado neles. Commits do projeto em builds, resolução de
workspace, prévias de teste (`previewTests`), inspeção de artefatos, qualificação de
recuperação (`probeCommit`), posicionamento remoto e diálogos do Console aceitam OIDs
Git completos em minúsculas tanto em **SHA-1 (40 hex)** quanto em **SHA-256 (64 hex)**
(`isGitOid` exportado de `@omnitron-dev/omnitron/release-reading`), impostos
com `--no-replace-objects`, igualdade exata de commit (para que um SHA-1 de 40 caracteres hexadecimais não
faça correspondência por prefixo com um commit SHA-256 de 64 caracteres hexadecimais) e formatos de objeto correspondentes entre
`projectCommit` e `testBase`; commits do framework permanecem SHA-1 de 40 caracteres. O timestamp de build em um pacote limpo do framework é
a hora do commit; o registro da release armazena quando o build realmente foi executado. Uma exportação de código-fonte
sem metadados do Git pode fornecer `SOURCE_DATE_EPOCH` em segundos Unix inteiros
para o carimbo de build. A CI compara o SHA-256 de dois arquivos compactados compilados e
empacotados de forma independente e verifica que alterar o conteúdo de um arquivo ou a permissão de execução
altera o hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não identificam, por si só,
um processo em execução nem provam que dependências nativas compiladas para macOS serão executadas no
Linux. Use o recibo de inicialização e o runtime do destino ao verificar uma stack.

### Escolher o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a limpeza
usam o mesmo `OMNITRON_RELEASES_DIR`. Sem essa variável, as releases ficam em
`$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa
variável no ambiente tanto do controlador quanto da CLI para colocar checkouts
de código-fonte, dependências de build instaladas, logs e artefatos em um disco
dedicado.

Crie primeiro os diretórios em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ter um caminho absoluto e já existir. Um disco
indisponível faz a operação falhar; o Omnitron não cria um caminho de montagem
substituto nem recorre ao disco do sistema. As saídas temporárias de build usam
um diretório privado exclusivo sob a raiz temporária do sistema operacional
(`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe
esse diretório privado; a conclusão normal, a falha e o cancelamento o excluem.
O encerramento abrupto do processo de build pode deixar dados temporários para
trás. Mantenha a raiz temporária curta quando os testes criarem sockets Unix.
`--keep-source` mantém os checkouts de código-fonte, mas não os arquivos
temporários.

A seleção de armazenamento pertence ao host. Sobrescritas de ambiente por build
não podem alterar esses caminhos. Mudar o diretório não migra um catálogo
existente: preserve os artefatos e registros dele e coordene qualquer
realocação com os builds e implantações ativos. Um controlador em execução deve
receber a mesma configuração por meio de sua ativação normal e revisada.

### Qualificar uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão-alvo do Node e a
versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um
link simbólico para todo o diretório `node_modules` de outro checkout também
reutiliza o estado do workspace e os links daquele checkout; lockfiles iguais,
por si só, não fazem dele a instalação deste checkout. Em vez disso,
compartilhe o [store endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure)
do gerenciador de pacotes. Em um checkout novo, execute normalmente as
verificações declaradas do projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o store já contiver todos os pacotes
necessários. Um pacote ausente constitui uma falha de pré-requisito. Mantenha
intactos o lockfile, as verificações de integridade dos arquivos compactados e
os scripts de build permitidos. Executar diretamente um binário de teste
subjacente pode ajudar a diagnosticar uma falha, mas não prova que o ponto de
entrada normal do gerenciador de pacotes passou. As dependências nativas devem
corresponder ao Node, ao sistema operacional e à arquitetura selecionados.

As verificações em cópia de trabalho cobrem os arquivos presentes durante
aquela execução. Para uma release, faça commit do código-fonte pretendido e use
o builder existente. Ele cria clones novos, instala a partir do lockfile
congelado e registra os gates e artefatos declarados. Para arquivos compactados
de framework incorporados (vendored), forneça a revisão completa do
código-fonte e um repositório local que a contenha; o builder reproduz e
verifica seus bytes. A reprodução executa o `pnpm run build` declarado pelo
framework, incluindo quaisquer etapas auxiliares de geração e declaração, com
as leituras de cache do Turbo desabilitadas. Ela não substitui esse comando por
uma lista parcial de tarefas. O resultado deve corresponder ao SHA-512 de cada
arquivo compactado presente no commit antes da instalação da aplicação ou da
execução dos gates. Um repositório Git local é uma origem suportada e não exige
push.

Os builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile
do workspace. Para um SDK histórico, mantenha as ferramentas de build exigidas
por aquela revisão no `PATH` do builder isolado. Se os scripts de build dele
chamarem `npx`, inclua a CLI do npm empacotada com a distribuição fixada do
Node.js. Execute o build declarado do pacote na mesma imagem, com o mesmo `PATH`
e a mesma política de rede, antes de qualificar a release completa. O recibo do
build completo identifica os artefatos resultantes.

Um diretório isolado de controlador mantém os registros e saídas de
qualificação fora do registro de um controlador em execução. Crie um diretório
novo para a tentativa, deixe o daemon dele parado e use o mesmo diretório para
ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado
em um monorepo. Declare os gates por meio de `omnitron.release.gates` no
`package.json` do workspace ou no arquivo `scripts/gates.mjs` existente (que
deve ser um blob Git regular no commit fixado), nunca em ambos. O campo
opcional `omnitron.release.gateTimeoutMinutes` mapeia nomes declarados em
`omnitron.release.gates` para prazos em minutos inteiros (`1..1440`, padrão:
`120` minutos, registrados em cada `GateOutcome.timeoutMs`). O builder verifica
os nomes de gate no `package.json`, os timeouts, as entradas Git de
`omnitronEsbuildRecovery` e os corpos dos scripts — além da presença e do tipo
de `scripts/gates.mjs` — em relação ao commit Git fixado após a instalação e
antes de **cada** script de gate, de modo que hooks de ciclo de vida não
possam alterar a política de gates após o checkout. Sem nenhum dos dois, o
manifesto registra `not-run`; um artefato não é evidência de que os testes
passaram. `OMNITRON_HOME` isola o estado do controlador, mas não bancos de
dados de teste, portas de aplicação nem serviços externos. Configure esses
recursos separadamente para as verificações do projeto.

### Manter a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a partir do
seu lockfile congelado. A reutilização de builds calcula o hash das regras efetivas de override do pnpm, da
sua ordem e do conteúdo dos arquivos compactados de override locais. Arquivos qualificados por versão, aliases,
seletores específicos de pacote pai e remoções de dependências participam, portanto, da
mesma identidade de build sem serem convertidos para as regras de outro gerenciador de pacotes.
Alterar os bytes de um arquivo compactado no mesmo caminho invalida a reutilização; um checkout idêntico
em outro caminho temporário não invalida; arquivos compactados de override locais devem permanecer dentro do
workspace selecionado e manter seus bytes verificados.

Um bundle de código-fonte instalável pelo npm é uma saída diferente. Suas formas de override
suportadas são mais restritas. Em particular, a sintaxe `parent>child` do pnpm direciona um
filho imediato, enquanto um override aninhado do npm também afeta descendentes mais profundos. O Omnitron
recusa uma conversão não suportada em vez de ampliar seu efeito.
Arquivos compactados locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o alvo selecionado, sem
afrouxar as verificações de admissão de código-fonte, lockfile, arquivo compactado ou runtime. Consulte as documentações nativas de
[semântica de override do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e [semântica de override em bundles do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Manter a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório tornam-se proveniência pública de build na CLI, no Console e nos manifestos
exportados. Use um auxiliar de credenciais do Git ou um agente SSH para autenticação. Builds de
release rejeitam URLs remotas contendo informações de usuário HTTP, senhas, parâmetros de
consulta ou fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário
SSH comuns e caminhos locais de repositório continuam suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto inválido**,
com um motivo de recusa seguro; ele não é apresentado como um build inacabado. O
catálogo não expõe seus metadados brutos, incluindo manifestos de produtor incorporados.
A admissão verifica as mesmas identidades sem alterar seus bytes fixados. Restaure
um manifesto original verificado ou crie uma nova release com um remoto sem
credenciais; editar um manifesto selecionado invalida seu digest.

### Operações independentes por projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build ao controlador pela CLI ou em **Releases → Build** no Console. Ambos enviam a solicitação para o mesmo serviço Netron. O ID do job retornado identifica a execução entre os clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte à publicação. A caixa de diálogo de build do Console lê as mesmas capacidades e respeita controladores mais antigos com um único builder exclusivo. Projetos diferentes podem executar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um builder com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância de acordo com a capacidade de CPU, memória, disco e serviços de teste. Projetos adicionais aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra os jobs ativos entre os projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Overrides de ambiente exigem acesso de administrador. O histórico de jobs mantém os nomes das variáveis de ambiente e omite seus valores. Após um reinício do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implantar uma release qualificada {#deploy-a-qualified-release}

Faça o build em uma máquina compatível com o alvo de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada `release build` em primeiro plano dá suporte a builders de CI isolados sem um controlador em funcionamento. Um armazenamento de releases compartilhado e compatível com S3, devidamente configurado, transporta as releases qualificadas entre um builder e um controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice de formato 2 usando um PUT condicional no S3. Publicadores simultâneos com builds diferentes sob o mesmo ID não podem sobrescrever o payload vencedor. Medições simultâneas do mesmo build são mescladas com base no índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam em um armazenamento compartilhado ou baixam dele antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou executar um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam sua seleção local. O endpoint S3 deve suportar PUTs condicionais e ETags fortes.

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

**Releases → Gerar uma release** oferece **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates são aprovados e os artefatos solicitados são gerados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um builder isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Deploy** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID exato de release. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão do alvo. A preparação também coloca em staging os arquivos compactados instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um `stack start --release` explícito pode buscar a release diretamente no armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem observações atualizadas de nós e aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não encerra a inicialização. Após o deploy, inspecione os recibos de inicialização e a prontidão das aplicações. O rollback usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de deploy protegem recursos diferentes. Em nós disjuntos, os projetos fazem deploy de forma independente. Deploys imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. O valor zero reporta a contenção imediatamente. `stack progress` e a visualização de deploy do Console mostram o nó ocupado e a stack que o detém. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para adquirir seus leases em um deploy imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de deploy multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecionar a proveniência de migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de migração
rastreados; `migrationPrograms` identifica os módulos de entrada explicitamente declarados,
incluindo registros cujos nomes de arquivo não contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256, além do
caminho compilado e do SHA-256 provenientes da closure empacotada real. O builder usa a
mesma propriedade de banco de dados e os mesmos overrides de stack do deploy. Com `--for <stack>`,
ele registra as declarações dessa stack. Sem uma stack selecionada, combina as
stacks configuradas e recusa vínculos conflitantes. Ele verifica arquivos físicos
e bytes de origem com commit sem avaliar código de aplicação ou de migração.

A proveniência de programa não comprova quais migrações foram executadas em um banco de dados, nem
inventaria todos os arquivos de código-fonte importados. Um registro pode mudar ao adicionar uma
migração; sua impressão digital é separada do mapa imutável de arquivos de migração.
O runner compartilhado Kysera continua responsável por comparar os corpos das migrações
aplicadas com o histórico do banco de dados. Aplicações importadas mantêm os registros do
produtor. Registros ausentes em um artefato mais antigo significam **desconhecido**, e um mapa
vazio de arquivos de migração não comprova a ausência de programas de migração.

### Inspecionar um arquivo compactado sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando suas ferramentas
precisarem inspecionar módulos compilados, binários nativos ou ativos estáticos offline:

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

Obtenha `trustedManifestSha256` da seleção de release revisada, independentemente
do armazenamento inspecionado. O resultado inclui o artefato consumidor, seu
produtor e alvo originais, a closure verificada e o tamanho e SHA-256 de cada arquivo solicitado.
O armazenamento padrão pode ser substituído com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a verificação completa
da closure. Ela aceita um alvo diferente da máquina de inspeção e
nunca importa código da aplicação, inicia um proprietário nem registra uma instalação.
Os arquivos solicitados devem ser membros físicos regulares. O cálculo de hash é feito em streaming;
`includeContents` permite optar por incluir no máximo 4 MiB por arquivo e 16 MiB por solicitação.
Pode haver até 64 arquivos solicitados, além da entrada de inicialização. Cópias
temporárias privadas são removidas em caso de sucesso ou falha. Os limites de recursos
existentes do verificador de árvore completa continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão de deploy,
aprovação nos gates de release, comportamento da aplicação ou segurança de migrações. Um arquivo
compactado legado sem registro de inicialização compilada, closure ou alvo é recusado. O carregador
compartilhado verifica todos os arquivos compactados da release selecionada, portanto um artefato irmão
ausente ou corrompido também leva à recusa da inspeção.

### Corresponder ao destino de execução {#match-the-execution-target}

Um arquivo compactado verificado da aplicação contém o código compilado, as dependências de produção, os pacotes opcionais instalados e as dependências peer resolvidas. Compile-o com o sistema operacional, a arquitetura, o binário do Node e a libc de destino. `omnitron release show <release>` e **Releases → Compilado com** exibem o destino. Manifestos mais antigos exibem *Destino não registrado*. A saída JSON também inclui o digest do executável do Node.

A aplicação possui seu próprio SDK completo e seu adaptador de bootstrap. A instalação local e a remota preservam o mesmo grafo de dependências arquivado: os bytes dos pacotes, as dependências peer, as dependências opcionais e as identidades dos módulos permanecem exatamente aqueles admitidos pela compilação. Um proprietário atualizado de forma independente fornece a supervisão de processos e o executável exato do Node; ele não substitui os pacotes Titan ou Omnitron da aplicação. O commit do SDK da aplicação e o commit do proprietário são identidades separadas e podem ser diferentes.

Ambos os caminhos usam a mesma extração limitada de arquivo compactado e a mesma verificação de fechamento. Antes da execução, eles verificam o digest e o tamanho do arquivo compactado, o ponto de entrada compilado de inicialização, o grafo privado de pacotes, o payload completo, o destino e as opções permitidas do Node. A entrega verificada executa offline, sem instalar dependências nem revincular o grafo. Uma divergência recusa a operação informando a causa; recompile para o destino necessário ou corrija a entrada declarada em vez de modificar um arquivo compactado já instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada do proprietário. Ela verifica o supervisor registrado, o processo ativo, o runtime selado e o protocolo privado 1 de execução residente do Netron. A sonda mede o destino usando o executável real do Node do proprietário, de forma independente do controlador e do shell de login SSH. A admissão compara plataforma, arquitetura, versão do Node, ABI nativa, SHA-256 do executável e libc com o produtor de cada artefato. Um commit de framework coincidente não substitui essa evidência; commits de framework diferentes são válidos.

O backend receptor fornece o extrator a partir de seu runtime atestado; o proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a época do controlador são verificados antes da entrega, do registro e da inicialização. Um protocolo desconhecido, um daemon acoplado ou uma concessão alterada recusa a operação. Essas verificações preservam os requisitos existentes de função e de fencing de destinatário; elas não constituem uma transação entre nós. Um proprietário mais antigo pode executar o SDK compatível da própria aplicação sem reivindicar recursos mais recentes de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corresponder ao valor registrado no arquivo compactado. Caminhos adicionais de módulos, loaders e pré-carregamentos não podem ser atestados. A verificação de bootstrap da release inspeciona árvores Git em lotes limitados, a verificação congelada da aplicação calcula `treeSha256` em uma única passagem (e inicializações clássicas ignoram a verificação redundante pré-introspecção) e, após a inicialização, o proprietário verifica o ponto de entrada da aplicação, o runtime e a árvore de arquivos instalada. O recibo de inicialização permite que a CLI e o Console distingam o histórico de entrega da release que um processo está realmente executando.

### Interpretar uma inicialização remota após uma resposta perdida {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas separadas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a saúde das aplicações antes de repetir uma inicialização.

O controlador pode ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo limite esgotado (timeout), uma perda de conexão com o daemon e uma alteração de configuração. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações pendentes forem as primeiras sondas de saúde do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação das aplicações.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout de desenvolvimento. A release selecionada identifica o arquivo compactado e o manifesto usados em inicializações futuras. A configuração do projeto registrado continua fornecendo os diretórios de trabalho, o ambiente, os locais de dados e a infraestrutura. Uma stack que nunca selecionou uma release continua iniciando a partir da sua árvore de trabalho.

A admissão compara as entradas de origem da configuração com o commit da release. Importações relativas podem alcançar configurações irmãs ou arquivos compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os diretórios de configuração distribuídos participam da verificação. Tanto um link simbólico utilizado quanto o respectivo alvo resolvido participam da verificação: alterar apenas o link não pode selecionar silenciosamente outra configuração com bytes atuais idênticos. Todo link utilizado deve ser rastreado, incluindo links em caminhos de diretório; seu alvo resolvido deve permanecer dentro do mesmo repositório e não pode ser uma entrada de origem ignorada. As mesmas regras cobrem links usados por arquivos de configuração distribuídos. Links não rastreados ou que escapam do repositório, alvos ignorados, código importado fora do repositório e código-fonte dentro de um submódulo Git sem vinculação própria verificada recusam a admissão.

Um erro no inventário de entradas interrompe a preparação; ele não reduz silenciosamente o conjunto de arquivos verificados. Arquivos de runtime comuns ignorados, como segredos locais da máquina lidos explicitamente pela configuração, permanecem entradas de runtime cujos bytes não são verificados em relação ao commit da release. Essa exceção não torna admissível código importado ignorado nem o alvo ignorado de um link simbólico utilizado. Um recibo de origem não atesta todos os arquivos ou serviços externos que um código de configuração confiável possa ler.

1. Compile a release do projeto para o destino de execução local. Cada aplicação precisa de um ponto de entrada empacotado e de um grafo completo de dependências de produção. Aplicações de bootstrap devem resolver seu próprio adaptador compatível do Titan e do Omnitron. Por padrão, o bootstrap empacotado é `dist/bootstrap.js`. Defina `releaseEntry` na aplicação para selecionar um arquivo JavaScript compilado diferente dentro do pacote dela.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`. A preparação verifica os arquivos compactados e os deixa em staging em um diretório privado. Ela pode ser executada enquanto a stack atende tráfego. Uma preparação bem-sucedida pode relatar `prepared: true`, `ok: false`, `state: "requires-stop"`. Os arquivos estão prontos, mas as aplicações ativas ainda usam o código anterior. Para uma stack local com proprietário independente, `declarations: "refresh-required"` significa que o controlador precisa das declarações dessa candidata específica antes de poder revisar a preservação. Um administrador executa `omnitron topology refresh <project> <stack> --release <release>` enquanto a implantação atual continua atendendo. Inspecione eventuais falhas de captura por aplicação. Verifique a admissão novamente e execute `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` para revisar os recursos reais antes de agendar a parada. Um posicionamento que exija parada continua relatando esse estado.
3. Registre a seleção atual obtida com `omnitron --json stack status <project> <stack>` e combine uma janela de manutenção para as aplicações. Para manter bancos de dados e outros contêineres da stack em execução, revise `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as aplicações, desativa a retomada automática e preserva a titularidade da infraestrutura e a release selecionada. Confirme todos os recibos de parada antes de prosseguir. Omita `--keep-infrastructure` apenas quando o plano revisado incluir a remoção de contêineres. Mantenha a release anterior ou a árvore de trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`. Verifique a prontidão das aplicações e as verificações de saúde específicas de cada origem. Uma inicialização subsequente simples, incluindo a recuperação do controlador, seleciona o mesmo manifesto. Recarregamentos do projeto preservam a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O proprietário mantém as aplicações isoladas (fenced) enquanto suas definições mudam. Se o proprietário perder uma confirmação durante a troca, inspecione a stack antes de emitir uma inicialização explícita para concluir a operação. Conteúdos da release alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação após falha do controlador, verifique se `execution.recovery.status` está como `ready` para a nova geração. Parar ou iniciar uma aplicação invalida o certificado anterior. Uma falha antes do próximo certificado deixa o proprietário residente atendendo às aplicações e o supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter (rollback), confirme que as aplicações afetadas pararam e execute o mesmo comando de inicialização com o ID da release anterior. Se a origem original era a árvore de trabalho, use `omnitron stack start <project> <stack> --working-tree`. Essa escolha afeta reinicializações posteriores. Migrações de banco de dados, gravações externas e eventos recebidos durante o período de indisponibilidade exigem um plano próprio de compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no macOS ou no Linux e o digest do executável do Node registrado durante a compilação. Uma alocação pertencente a outro controlador obtém sua release desse controlador. Um gateway local que serve um diretório estático mutável da árvore de trabalho não pode usar essa seleção de release. Uma aplicação que depende de um script ou link simbólico fora do arquivo compactado precisa empacotar essa dependência antes de poder ser fixada.

### Alterar as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita quando uma stack local adiciona ou remove aplicações. Uma stack de desenvolvimento não fixada usa o mesmo contrato do proprietário com sua configuração registrada. O proprietário precisa anunciar `stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a admissão de release do Console mostram quais registros retidos serão aposentados. Um proprietário mais antigo informa a necessidade de atualização antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a nova configuração e a nova release, incluindo os arquivos compactados completos do produtor para quaisquer aplicações importadas. Apenas o hash do script de um worker compartilhado não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. O inventário retido dela inclui aplicações que já foram removidas da configuração de destino. Use `--keep-infrastructure` quando os bancos de dados e outros contêineres dela precisarem permanecer em execução.
3. Inicie a nova release explicitamente. O proprietário verifica as gerações exatas que foram paradas, descarta observadores de código-fonte obsoletos, atualiza as definições retidas e aposenta registros fora do grafo de destino. Em seguida, ele admite a inicialização normal na ordem de dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma interrupção do controlador, inspecione o estado real do proprietário e tente novamente de forma explícita a inicialização selecionada. A recuperação a frio lê a mesma seleção no SQLite. A inicialização do sistema e a retomada automática nunca removem aplicações retidas por conta própria.

Para reversão, pare a stack atual, restaure a configuração anterior e selecione explicitamente a release anterior. Registros aposentados anteriormente são criados a partir daqueles artefatos selados originais. Um plano desatualizado, um encerramento de processo não confirmado, uma operação inacabada ou uma falha em gravação durável bloqueia a transição; nada disso é tratado como uma remoção bem-sucedida.

Para expansões reversíveis de uma única aplicação em um destinatário que anuncie `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` aceitam `--infrastructure preserve --add-application <name>` (para uma aplicação independente sem dependências de inicialização nem migrações) e `--return-expansion <digest>` (com `--deployment-review`) para retornar de forma limpa.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços compartilhados mantém seu grafo selado do produtor. Dividir uma stack mista existente ainda exige uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não fornece parada ou seleção de origem pública e persistente por aplicação, e não torna segura uma troca completa da stack sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar tanto a sua árvore de trabalho registrada quanto uma
release selecionada. Um host local, um checkout de projeto usado como `cwd` e
`watch: true` não significam que o código em execução venha desse checkout.
Inspecione a identidade de release observada e o ponto de entrada de cada
aplicação. Um servidor web estático empacotado não executa Vite nem fornece HMR;
editar o checkout não consegue atualizar esse servidor.

A seleção persistente atual se aplica à **stack inteira**.
`stack start --working-tree` altera as inicializações posteriores de todas as
suas aplicações e exige uma parada revisada dessa stack. `project reread`
preserva uma release selecionada. Atualmente não existe uma alternância durável
por aplicação entre código da árvore de trabalho e código de release. Não
substitua um payload instalado nem redefina de forma privada a entrada de um
proprietário para simular isso: essa prática ignora a seleção e pode ser perdida
na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida
na inicialização, na releitura e nos diagnósticos, juntamente com uma transição
de proprietário restrita às aplicações selecionadas. Ela precisa preservar as
identidades dos demais processos, sobreviver a uma interrupção do controlador e
manter a origem anterior para rollback. Até que esse contrato seja implementado e
qualificado, uma stack que contenha serviços científicos compartilhados ou de
produção não deve ser colocada em modo de desenvolvimento como correção de
frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação de uma release produtora compilada de
forma independente. A release produtora já deve existir no armazenamento de
releases do controlador. Obtenha o ID e o `manifestSha256` exato dela com
`omnitron --json release show <release-id>`; o Console exibe o mesmo digest em
**Releases → Compilado com → SHA-256 do manifesto**. Registre ambos os valores
na configuração do consumidor:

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

Compile o consumidor por meio do comando normal `omnitron release build`. Ele
verifica os gates do produtor, o tamanho e o digest do arquivo compactado, o
ponto de entrada congelado, a origem do pacote e o destino de execução. Um
arquivo compactado antigo sem esses registros não pode ser importado. Um alias
no consumidor altera o nome da aplicação na sua stack; ele não recompila o
arquivo compactado nem substitui o SDK do produtor. O consumidor carrega os
bytes exatos do manifesto do produtor e o respectivo arquivo compactado,
permanecendo autossuficiente caso a release produtora independente seja
removida posteriormente do armazenamento. Importações aninhadas preservam cada
referência de produtor e seus resultados independentes de gate.

Em **Releases → Artefatos**, expanda a origem de uma aplicação para visualizar
o repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de
manifestos. A saída em texto e em JSON da CLI exibem a mesma origem por
aplicação. Os campos de origem de nível superior do consumidor continuam
descrevendo o seu próprio build. Esses dados são entradas registradas no build;
as observações atuais de inicialização permanecem em **Estado de implantação**.

As aplicações importadas usam atualmente instalação de release **local**
verificada. Prepare e selecione a release consumidora conforme descrito acima.
O executável Node, a ABI e a plataforma do produtor devem corresponder ao
proprietário de execução local, e o próprio adaptador e as dependências dele
devem permanecer dentro do arquivo compactado. O diretório de trabalho padrão é
o pacote instalado. Um `cwd` explícito pode apontar para dados mutáveis
externos, mas não deve reintroduzir código de runtime nem dependências de um
checkout de desenvolvimento. Uma entrada `releaseFrom` também não pode
sobrescrever `bootstrap`, `script`, `releaseEntry`, `releaseRoot` nem habilitar
um watcher.

A preparação verifica o código sem executar o bootstrap do produtor. Os
detalhes de pré-requisitos e topologia permanecem desconhecidos até que a
declaração dele esteja disponível pelo ciclo de vida normal da aplicação; uma
importação não resolvida é relatada explicitamente. Ao substituir uma release
selecionada, as verificações de migração comparam o pacote real do produtor e
seus arquivos de migração existentes. Proveniência anterior ausente ou migrações
já aplicadas que foram alteradas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer
alteração de provisionamento ou registro. Ela requer declarações de implantação
capturadas pelo produtor e um proprietário remoto compatível; uma importação
local não concede essas capacidades. Proprietários locais mais antigos podem
executar o pacote verificado sem informar recibo de inicialização. A release
selecionada e os arquivos inspecionados continuam sendo evidências úteis, mas
nenhum dos dois é apresentado como uma identidade de processo atual confirmada.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço, como um gateway,
precisar de arquivos enviados em um artefato de aplicação. Por exemplo, um
gateway pode servir o diretório `dist/public` de uma aplicação fixada chamada
`web`:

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
registra quaisquer programas de migração declarados. Compilar a primeira release
consumidora não exige uma stack em execução nem uma instalação consumidora
existente.

Antes de iniciar a stack, prepare e selecione a release consumidora. O Omnitron
verifica o payload instalado e monta o diretório dela como somente leitura em
`target`. O diagnóstico da stack na CLI e no Console indica a aplicação, o
serviço e o destino que ainda aguardam seleção. A topologia pode exibir o
serviço declarado antes de o artefato dele ser instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público
`@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes
admitidos para a inicialização. O bootstrap normal do Omnitron fornece
`RUNTIME_CONTEXT` por meio da injeção de dependência do Titan antes de os
provedores eager serem inicializados. Isso não adiciona uma dependência do
Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, a vinculação do SDK, o executável Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto com a nova saída. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que exija essa informação. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam
`RuntimeOriginVerificationError`. Essas falhas nunca se transformam em um
contexto indisponível. Processos filhos verificados do bootstrap devem carregar
módulos compilados da mesma instalação verificada. O desenvolvimento na árvore
de trabalho mantém seu caminho normal de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos
importados preservam a release, o manifesto, o arquivo compactado, o commit do
projeto e o commit do SDK do produtor original. O consumidor registra a release
selecionada e o alias da aplicação separadamente. A preparação local e a
geração de recibo remoto usam o mesmo mapeamento de origem. Quando um
proprietário compatível verifica uma vinculação de consumidor, a CLI e o Console
agrupam as aplicações dele sob essa release selecionada e preservam cada
produtor original nas evidências expandidas. Produtores diferentes em uma mesma
release consumidora não são, portanto, confundidos com implantações
conflitantes. Evidências de consumidor ausentes ou malformadas nunca se tornam
uma seleção confirmada; recibos de inicialização legados preservam seu
significado original.
Importações remotas continuam sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na
inicialização não é um recibo de inicialização do proprietário de processo nem
uma verificação contínua da memória em execução. Um proprietário mais antigo
pode executar a aplicação enquanto sua identidade de inicialização permanece não
informada; já o SDK da aplicação não pode adicionar capacidades de proprietário
sem suporte.

Para um script compilado independente, chame
`verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho.
Isso verifica o ponto de entrada real do script; variáveis de ambiente, o Git
HEAD de um checkout de código-fonte e a versão de um pacote não são
substitutos. DTOs de navegador podem usar `ArtifactIdentity`,
`assertArtifactIdentity` e `parseArtifactIdentity` de
`@omnitron-dev/omnitron/runtime/identity` sem importar APIs de sistema de
arquivos ou de processo — o analisador verifica os seis campos de identidade; ele não
admite um artefato nem prova que o chamador forneceu metadados verdadeiros.

Para um coletor de dados, faça commit de uma sessão de ingestão com esse
contexto antes de abrir um stream externo e preserve essa identidade de sessão
ao longo do processamento posterior. Não reetiquete linhas históricas nem
mensagens de outro produtor com o runtime do agregador atual. Mantenha
explícitas as evidências históricas ausentes.

### Empacotar uma release específica de projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando
um projeto adicionar seu próprio manifesto assinado ou artefatos nativos. Preencha
um novo diretório de staging com os arquivos aprovados e gere os hashes antes de
adicionar o seu manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivos compactados
também oferece suporte a links relativos internos para grafos de dependência,
ordena entradas, preserva bits de execução e remove timestamps do sistema de
arquivos. A criação exclusiva protege uma release existente quando dois
construtores terminam ao mesmo tempo.

## Gerar e inspecionar o build {#build-and-inspect}

Registre o projeto e faça commit do `pnpm-lock.yaml`. O commit do projeto
selecionado determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importer do
  workspace. O controlador resolve a configuração de registro do projeto, compara
  os pacotes compactados originais com os digests SHA-512 do lockfile, confirma que
  todos compartilham o mesmo commit-fonte e confere os arquivos instalados de cada
  pacote. Um checkout irmão do Omnitron não é necessário. Os pacotes compactados
  devem conter um `gitHead` completo; pacotes mais antigos sem essa evidência não
  conseguem comprovar seu commit do framework. As credenciais do registro pertencem
  à configuração do gerenciador de pacotes, não ao manifesto da release.
- **Pacotes compactados do framework versionados.** Um workspace pode fixar
  tarballs locais do framework no Git. Informe o commit-fonte exato com
  `--omni-commit <sha>`. O builder de releases gera o build desse commit de forma
  independente a partir da fonte selecionada, compara o conteúdo dos pacotes com
  os tarballs, verifica seus digests SHA-512 no lockfile e confere os arquivos
  instalados de cada pacote. Nenhum provedor de hospedagem ou nome de branch é
  obrigatório. Um manifesto escrito pelo projeto consumidor não consegue comprovar
  a origem do pacote por si só.
- **Checkout vinculado.** Para o desenvolvimento do framework, aponte os links do
  workspace para um único checkout do Omnitron. O controlador faz o build dos
  pacotes vinculados a partir de um clone limpo desse checkout. Misturar pacotes
  do framework vinculados e do registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido indica que o empacotamento foi concluído; não indica que a
release passou nas verificações. A CLI e o Console interpretam os mesmos
resultados registrados de gates e artefatos. `release build` encerra com **0**
apenas quando todas as verificações registradas passaram e nenhum artefato falhou,
**1** quando há falha em alguma verificação ou artefato e **2** quando as
verificações estão ausentes ou inacabadas (incluindo `--skip-gates`, timeouts e
verificações encerradas à força). Uma falha tem precedência sobre verificações
inacabadas. Sinais e exceções anteriores no build mantêm seus códigos de saída não
zero habituais.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate
ou do artefato e mantém o ID da release, o manifesto, os logs e os resultados
individuais para diagnóstico. Verificações de build bem-sucedidas não autorizam o
deploy: a admissão de destino, fonte, runtime, papel e ciclo de vida continua sendo
executada ao selecionar a release.

### Escolher uma fonte do SDK {#choose-an-sdk-source}

Localização do repositório e confiança são aspectos distintos. O Omnitron usa o
Git, e não a API de um provedor de hospedagem, para inspecionar o histórico do
código-fonte. GitHub, GitLab, servidores privados, espelhos e repositórios locais
seguem o mesmo contrato. O repositório do pacote oficial é um padrão fornecido
pelos seus metadados, não um requisito da plataforma.

Mantenha os padrões do projeto junto aos gates de release existentes no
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

`repository` seleciona a fonte efetiva do SDK. `ref` é opcional: um
`refs/heads/...` completo exige que o commit exato pertença a essa branch; um
`refs/tags/...` completo exige que ele corresponda a essa tag. Omitir esse campo
não implica `main`. A configuração é lida a partir do commit do projeto
selecionado. A seleção segue uma única ordem: uma substituição no build, o campo
`omnitron.framework` versionado e, por fim, os metadados de repositório do pacote
do framework fixado no lockfile. Pacotes legados sem metadados de repositório usam
o repositório declarado no pacote do builder. O desenvolvimento vinculado usa o
checkout vinculado, a menos que uma fonte explícita seja selecionada. Uma
configuração explícita inválida falha em vez de escolher outra fonte
silenciosamente.

Uma substituição deliberada por build sobrepõe essa seleção:

Pelo Console ou via RPC, selecionar outro repositório de SDK ou informar qualquer
substituição de ambiente não vazia exige uma sessão atual de administrador e uma
intenção de auditoria durável antes do início do build. Scripts de origem e
configurações de ambiente para Git, gerenciadores de pacotes ou interpretadores
podem executar código como o usuário do sistema operacional do controlador. A
auditoria registra os nomes das variáveis de ambiente, nunca seus valores. Um
objeto de ambiente vazio não constitui uma substituição. Operadores ainda podem
gerar builds de projetos registrados usando as configurações de fonte versionadas
e o ambiente existente do controlador. A CLI local opera com o acesso existente do
usuário do sistema operacional que a invoca; a validação de ambiente continua sendo
aplicada.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários no navegador podem validar a mesma solicitação com a
função pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs
ambíguas e credenciais; ela não busca código nem concede permissão para gerar o
build.

A caixa de diálogo de build do Console expõe as mesmas opções em **Fonte do SDK**.
Builds comuns não exigem campos extras. A CLI e o Console informam o repositório,
a ref e o commit exato selecionados no progresso do build. As substituições são
registradas junto à solicitação de build, e o manifesto resultante mantém o
repositório resolvido, o commit exato e qualquer ref exigida. O Console desabilita
substituições sem acesso atual de administrador ou quando um controlador mais
antigo não informa suporte; esses controladores mantêm o comportamento anterior de
seleção de fonte. As credenciais devem permanecer no agente SSH ou no credential
helper do Git; URLs que contenham senhas ou tokens HTTP são rejeitadas antes do
registro da solicitação no log.

Os downloads do registro usam a própria configuração, a autenticação e o cliente
HTTP do pnpm. O workspace limpo selecionado fornece `pnpm-workspace.yaml` e
`.npmrc`; a configuração do usuário fornece as credenciais, incluindo comandos
`tokenHelper` restritos ao usuário. Registros por escopo, opções de TLS e de proxy
seguem a mesma precedência da instalação congelada. A verificação de download
nunca executa hooks de ciclo de vida de pacotes nem `.pnpmfile`. Os bytes
compactados originais devem corresponder ao SHA-512 versionado antes que seu
conteúdo possa comprovar a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório
ou objetos do Git como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação da fonte
rejeita essas substituições porque elas podem alterar qual repositório é
inspecionado. O executor de releases herda as chaves do ambiente corrente. Quando
uma requisição interna ao registro exige a exclusão de alguma chave, ela é
rejeitada antes de iniciar um worker; um ambiente parcial não é tratado como um
ambiente de processo isolado. Os credential helpers do Git e a configuração de SSH
permanecem disponíveis.

### Gerar o build a partir de fontes locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit selecionado; não é
necessário um serviço de hospedagem acessível para clonar essas entradas locais.
Use um repositório local do SDK explicitamente quando o commit dele estiver
disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O builder continua criando clones limpos, executando a instalação congelada e os
gates declarados, e verificando o conteúdo dos pacotes compactados. Dependências
preparadas ou um registro acessível são obrigatórios; escolher o Git local não
torna disponíveis pacotes ausentes. Para um build totalmente offline, prepare
antes essas dependências e quaisquer fixtures dos gates.

A publicação da fonte é uma observação separada, feita em tempo de build. Um
repositório local pode ser uma entrada de build válida sem estar publicado
remotamente. Uma falha de rede ou ancestralidade indisponível resulta no estado
**não verificado**, não em evidência de que um commit não foi publicado. Branches
de rastreamento remoto em cache, por si só, não comprovam a publicação. A política
`release.requireOnRemote` da stack decide se a publicação remota confirmada é
obrigatória para o deploy. Quando omitida ou definida como `false`, a publicação
não é um pré-requisito; a release ainda deve cumprir todos os demais requisitos.
Um `true` explícito continua sendo exigido, inclusive para produtores importados.
Substituições de fonte não ignoram gates, verificações de checksum nem essa
política. Esses estados nunca indicam onde uma aplicação está em execução. O uso
offline também exige que as fontes selecionadas, as dependências e os gates
declarados estejam disponíveis nesse ambiente.

No Console, **Releases → Gerado com** e o comando de CLI `omnitron release show`
identificam a fonte do framework e a contagem de pacotes. Use `--json` na CLI para
inspecionar as versões npm registradas e os digests de integridade. Em uma stack
remota, uma release do registro exige um responsável pela execução verificado e um
alvo Node compatível. O SDK da aplicação permanece exatamente no grafo empacotado
identificado pelo produtor; ele não precisa compartilhar o commit de SDK do
responsável pela execução. Uma atualização isolada do backend pode deixar um
responsável mais antigo encarregado das aplicações.

A admissão de release obtém evidências nativas por meio das mesmas credenciais
SSH registradas, verificação de host e endpoint privado do Netron usados na
instalação. Ela não infere compatibilidade a partir da versão pública do daemon nem
exige que uma aplicação use o SDK do controlador. A sonda atual de responsável
gerenciado remoto oferece suporte a instalações Linux com systemd; a instalação
local verifica seu responsável residente e seu executável nativo no host local.
Uma alteração no responsável ou na concessão do controlador invalida a
comprovação. Um responsável indisponível, um alvo incompleto ou um daemon acoplado
gera uma recusa antes de qualquer migração ou reinicialização de aplicação.
Corrija a condição informada e repita a verificação da release; alterar um carimbo
de build não comprova compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para fontes vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes do registro, ele confere o
commit exato já fixado pelos respectivos pacotes compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente do gateway dessa stack. O
deploy mantém os diretórios de build montados por gateways em execução e parados,
incluindo gateways mais antigos que montam um build diretamente. Um link
`current-<project>-<stack>` ausente não identifica outro build: a montagem
original permanece protegida contra a limpeza de retenção. Abas já abertas no
navegador mantêm acesso aos seus assets com hash de conteúdo quando um build mais
recente é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates` registra
os gates como não executados; isso não produz uma release verificada adequada
para uma stack que exija esses gates.

Para executar as verificações existentes do workspace como gates de release,
declare os nomes dos respectivos scripts no `package.json` do workspace. Por
exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando ambos os scripts existirem. Cada um é executado em ordem via `pnpm run`,
com um prazo limite por gate (`1..1440` minutos inteiros; gates não listados têm
padrão de `120` minutos e cada `GateOutcome` registra `timeoutMs`). Nomes de gate
desconhecidos ou timeouts fora do intervalo fazem tanto a prévia quanto o build
falharem, e o builder verifica novamente a política de gates fixada no Git e o
corpo dos scripts antes de cada gate. Um script que falhe ou seja interrompido
deixa todos os gates seguintes marcados como `not-run`. Use apenas uma definição
de gates por workspace. Um projeto que forneça tanto essa lista (ou
`gateTimeoutMinutes`) quanto `scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes do deploy. O manifesto
descreve o que foi gerado; a trilha de auditoria do daemon descreve qual release
uma stack adotou.

## Entenda o que foi gerado no build e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui múltiplas stacks. Uma release é um build armazenado que pode ser implantado
em várias stacks; gerar ou baixar esse build não inicia nenhuma aplicação.
Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagens de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente para essa stack |
| Atestação | O que as sondas mediram, em qual stack e em qual horário |
| Snapshot de publicação Git | O resultado registrado da publicação do código-fonte no momento do build; novos builds consultam o origin declarado |

No Console, selecione o projeto e abra **Releases**. **Estado da implantação** lista
suas stacks, a alocação, as contagens de aplicações em execução/configuradas e a última
implantação registrada. A mesma visualização aparece nos detalhes da release e da stack. Links
de stack e de release conectam essas visualizações. A lista de artefatos contabiliza o armazenamento
no controlador, dentro do filtro de projeto selecionado. Ela não é uma contagem de implantações ativas.
**Alta carga do host** registra que a média de carga de cinco minutos de um host de build ficou acima
da contagem de núcleos de CPU quando as verificações terminaram; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas
stacks configuradas em que apenas a stack remota está em execução. Uma release histórica ao lado de
`test` não prova que esses processos ainda usam esse build após atualizações posteriores.
Owners atualizados reportam recibos de inicialização verificados: o ID da release, o SHA-256 do
manifesto original, o SHA-256 do artefato, o ID de inicialização e o horário de verificação acompanham
cada observação de processo. O Console exibe **Release de inicialização verificada** apenas quando toda
aplicação observada em execução possui evidências de inicialização completas e consistentes. Pares ausentes,
owners legados, manifestos conflitantes e releases misturadas permanecem explícitos. Um recibo
identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código
já carregado em memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria,
de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma requisição de inventário
com falha permanece desconhecido, não parado nem vazio. Os recibos de inicialização confiam no nó,
no seu owner de processo e no sistema de arquivos local; eles não são atestações remotas assinadas
contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O owner também reporta a `generation` atual da aplicação, de forma independente do
`launchId` do seu recibo. O leitor compartilhado exige que esses valores correspondam quando o
owner fornece uma geração. Isso abrange workers de thread, pools de processos e
aplicações apenas com workers que não têm um único PID principal; `pid: null` não significa
que tal aplicação parou. A substituição de um processo filho invalida o recibo atual.
Para aplicações instaladas, a substituição automática repete a verificação original do executável
e do ambiente do loader antes de iniciar o novo processo. Assim que a composição de membros se estabiliza, o
owner verifica novamente a release instalada e confirma apenas os processos filhos do supervisor
e os workers do pool exatos e ativos observados durante toda essa verificação. Um arquivo
alterado, uma admissão com falha, um worker ausente ou uma parada concorrente mantém o motivo
explicitamente como **não reportado**. A reciclagem normal de workers pode, portanto, recuperar um recibo
verificado sem reiniciar toda a aplicação. Um redimensionamento parcialmente concluído
pode confirmar os membros reais; a prontidão e a contagem de workers solicitada permanecem
observações separadas.

Uma geração obsoleta ou malformada não pode ser compensada por um PID positivo. Owners
mais antigos sem geração mantêm sua leitura baseada em PID; aplicações sem
um PID principal permanecem como **não reportado** até que um owner atualizado possa observar sua inicialização.
Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks
distribuídas, cada réplica física carrega sua própria geração e recibo; uma linha
agregada nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo que o Console. O código de saída `0` significa que as
observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma
release atual não reportada ou histórico/inventário indisponível; `1` significa falha do comando.
O JSON separa `inventory`, `history` e `runningRelease` por stack.
O JSON mais antigo de `list` e `show` mantém `deployedOn` por compatibilidade e identifica
seu significado com `deploymentEvidence: "audit-history"`.

Quando as evidências de inicialização estiverem ausentes ou uma instalação puder ter sido alterada, use
**Inspecionar arquivos instalados** na linha Estado da implantação da stack, ou `--inspect-installed` na
CLI. Essa é uma operação explícita e somente leitura disponível para visualizadores; ela nunca
é executada durante o polling de status e nunca reinicia aplicações. O nó vincula sua
leitura a observações recentes do owner sobre o processo, o horário de início e o ponto de entrada,
depois calcula o hash dos arquivos compactados retidos e do bootstrap atual. O controlador compara
o SHA-256 do arquivo compactado **e a contagem de bytes** com cada manifesto correspondente do projeto.

O resultado separa uma release base retida das modificações instaladas. Um
bootstrap alterado ou um build do framework reportado diferente aparece como **modificado**. Artefatos
reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos.
Em instalações congeladas, `InstalledArtifactObservation` também pode carregar até dois
`retentionPins` (`{ releaseId, manifestSha256 }` do recibo privado v2,
limpos em `changed-during-inspection`) apenas como dicas positivas de retenção — nunca como
prova de código carregado e nunca como permissão para excluir releases sem pin.
Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória
carregada não foram comprovados. Observações em disco nunca criam recibos de inicialização.
Arquivos compactados ausentes, backends de nó sem suporte, carimbos de build indisponíveis, erros de
catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma
falsa correspondência. O JSON adiciona uma coleção `installed` separada sem alterar
`runningRelease`; modificações, ambiguidade ou inspeção incompleta também saem com código `2`.

A inspeção é limitada: uma varredura por nó, no máximo 32 handles de aplicação, oito
arquivos compactados por instalação, 512 MiB por arquivo compactado e 2 GiB de entrada de arquivos compactados por nó.
Subprocessos de arquivos compactados têm prazos de dez segundos e saída limitada; o trabalho em
disco do nó tem um prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro
requisições concorrentes e reporta quaisquer nós excluídos pelo orçamento de tempo. Instalações
maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum
caminho de arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito do visualizador.

O rótulo neutro **Histórico: test** significa uma implantação registrada. **Git:
publicação registrada** significa que o manifesto registrou um resultado positivo de publicação
do código-fonte. **Git: código-fonte não publicado** significa que registrou um resultado negativo, incluindo
um código-fonte explicitamente local. **Git: não verificado** significa que o builder não conseguiu
estabelecer a publicação. Esses rótulos descrevem evidências do código-fonte, não a execução em
localhost, o status de upload no armazenamento de artefatos ou a disponibilidade atual de um servidor Git.

Novos builds consultam as branches e tags atuais do origin declarado. Apenas refs remotas
em cache não conseguem estabelecer a publicação. Manifestos mais antigos mantêm a observação mais fraca
de rastreamento remoto feita por seu builder; atualizar o Console não
fortalece nem reescreve esses recibos. Gere o build novamente para obter a nova observação.
A política de stack `requireOnRemote` existente continua avaliando o resultado
registrado para que uma atualização não invalide silenciosamente releases fixadas ou o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação vincula
esse namespace ao projeto/stack canônico e escolhe o registro mais recente.
Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum
registro extra de projeto é necessário.

O ponto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta
`isGitOid`, `readReleaseDeploymentState`, `stackDeploymentHistory` e
`readSourcePublication` para outros clientes. Ele compõe as APIs de stack e
de auditoria existentes sem provisionar, iniciar, parar ou implantar nada;
`preparationFromRun` e `deploymentConfirmed` rejeitam execuções do emissor ou de implantação
cujas etapas reportam `remoteOutcome === 'unconfirmed'`.

## Identidade de dependências {#dependency-identity}

Para o desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Overrides relativos `file:` e `link:` são resolvidos a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos compactados versionados.

O bundle local transporta pacotes do workspace e overrides locais de arquivos compactados `file:`.
Ele consulta o pnpm para obter os overrides efetivos, valida o nome do pacote de cada arquivo compactado
e registra sua versão e SHA-256 em `BUNDLE.json`. O destino instala
esses mesmos bytes. Um arquivo compactado ausente ou fora do seu workspace de origem
faz o build falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é
verificada novamente antes da conclusão do bundle; alterar um arquivo compactado durante o empacotamento
faz o build falhar. O conteúdo dos arquivos compactados, a configuração de resolução e os lockfiles também
participam do cache de build da aplicação, incluindo substituições da mesma versão.

Dependências diretas e dependências opcionais usam o mesmo override que os consumidores
transitivos. Overrides de versão do registry também são mantidos. Binários específicos de plataforma
são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para o
Linux. Depois de publicar uma dependência no npm, atualize sua versão e seu lockfile,
remova seu override local de arquivo compactado e verifique uma instalação limpa antes da implantação.

### Verificar uma dependência a partir do registry {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o
SHA-512 salvo do publicador. Um upload aceito, uma tag de distribuição e um
tarball disponível para download podem se tornar visíveis em momentos diferentes. Baixe pelo nome
do pacote e pela versão exata a partir de um cache novo para exercitar o mesmo índice de uma
instalação. Se essa leitura retornar `ETARGET` depois que o npm aceitou o upload, mantenha o
recibo original e tente a leitura novamente conforme o índice do registry for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registry
quanto com o recibo de preparação (o Omnitron 0.4.51 fixa o Xec `0.13.11` e o Kysera
`0.10.8`). Assim que todo o lote corresponder, atualize os
manifestos e o lockfile juntos. Mantenha qualquer exceção de idade mínima de release
com escopo restrito a uma versão de pacote exata e verificada. Execute dois builds a partir de
checkouts limpos separados com o mesmo executável do Node, versão do pnpm e alvo.
Compare o runtime, os arquivos compactados da aplicação e os ativos estáticos e, em seguida, teste a
admissão dos arquivos compactados resultantes no runtime de destino. Os registros de releases ativas
continuam se referindo aos seus digests originais.

### Acompanhar uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute
`omnitron --json stack progress <project> [stack]`. Cada inicialização remota de stack
atribui um ID de operação ao provisionamento e à entrega em seus nós.
Expanda **Detalhes da transferência** para copiar esse ID, o timestamp ou a release selecionada.
Duas stacks que compartilham um host e um nome de aplicação têm observações separadas.
O relatório mais recente de cada stack, nó e aplicação é mantido na memória do
controlador. Um controlador anterior pode fornecer relatórios sem identidade de workspace.
O Console mantém esses relatórios atrás de um controle explícito. Use **Auditoria** para
inicializações registradas e **Releases** para evidências de qual artefato um processo carregou.

## Validar checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron.
O construtor de releases reproduz esse layout relativo com clones limpos dos
commits fixados. As ferramentas da aplicação podem usar a mesma validação por
meio do ponto de entrada exclusivo para Node
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes externas de código-fonte, destinos fora
do workspace e layouts que escapem do diretório isolado de build. As ferramentas
também precisam verificar se os links instalados e os manifestos de pacotes
existem. Dependências publicadas não exigem layout de checkout irmão. Não
substitua essa validação por contagem permitida de links: adicionar um módulo
de framework não altera se um layout é reproduzível.

Ao verificar um lockfile antecessor com patch durante uma primeira transição de
registro com escopo, `@omnitron-dev/omnitron/source-layout` também exporta
`previousPrismLayout(lockfile, selector, digest)` (exigindo um seletor exato
`'@omnitron-dev/prism@<semver>'` e um digest SHA-256 de 64 caracteres
hexadecimais correspondente a `patchedDependencies` do lockfile e ao
`patch_hash` de cada snapshot do Prism). `readReleaseGraph` e
`readFrameworkLayout` continuam rejeitando todos os patches locais de
`@omnitron-dev/*` em releases candidatas.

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

## Verificar o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram sobre uma release em uma stack
nomeada; apenas o sucesso do build, por si só, não comprova que a aplicação implantada
funciona.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob seu lease de implantação. O projeto fornece sua implementação de sondas.
O daemon registra os resultados e a procedência das fontes das sondas.

Em vez disso, para enviar um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um único modo de entrada: `--on-node` ou `--from`. O daemon verifica a
atualidade da atestação em relação ao histórico de implantação. Uma falha de
sonda registrada continua sendo uma falha; armazenar o resultado não a
transforma em uma verificação aprovada.

## Transferir releases entre hosts {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no cofre. Os comandos de transferência utilizam o repositório de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` reescreve
objetos quando um repositório apresentar danos; trata-se de uma operação
explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender construtores em diferentes hosts. Use o endpoint HTTPS quando os construtores conseguirem acessá-lo diretamente. Para um serviço MinIO vinculado ao loopback, configure o construtor no host de armazenamento com seu endpoint local. Nos demais construtores, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron utiliza o Xec para abrir um socket de encaminhamento privado para cada transferência. A CLI, os jobs de build e o Console compartilham a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja a chave dela a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode apontar para uma entrada no cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital (fingerprint) do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja o escopo de cada gravador aos objetos do seu projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Compilar release** para visualizar o destino configurado. Essa inspeção consulta apenas a configuração. Confirme a entrega real publicando uma release verificada, baixando-a (pull) em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice no S3. Endpoints de loopback em hosts diferentes apontam para serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um repositório compartilhado, emita credenciais independentes de gravação para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores permissão de PUT condicional e GET nos objetos dos respectivos projetos. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil operacional. Um leitor deve falhar ao tentar gravar, um construtor deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH exclusiva para encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite o encaminhamento de sockets Unix e o encaminhamento reverso, o encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um destino recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres dos respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer sem assinatura (unsigned-trailer) sob as condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Reter artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o comando prune informa o que seria excluído. Via RPC
(`OmnitronRelease.prune`) e no Console em **Releases → Limpar**, a exclusão
exige o digest `review` hexadecimal de 64 caracteres retornado pela prévia
(o parâmetro legado `apply: true` é rejeitado) e oferece suporte a escopo por
projeto. A limpeza aplicada protege as releases referenciadas pelos registros
de implantação mais recentes e pelas seleções ativas de stack
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` e evidências de worker ou
consumidor). Se esse histórico estiver indisponível ou se uma release
registrada não tiver identidade, a limpeza aplicada normal é recusada. Essa
proteção não atesta a identidade atual dos processos; mantenha explicitamente
os artefatos de recuperação e investigue implantações fora de banda antes da
exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

### Desativação de arquivos compactados pós-confirmação {#post-confirmation-archive-retirement}

No repositório padrão de releases privado do daemon do controlador (ignorado
sempre que `OMNITRON_RELEASES_DIR` estiver definido, houver builds em execução
ou na fila, a auditoria estiver indisponível ou alguma stack possuir operações
inacabadas, evidências de posicionamento incompletas ou releases de aplicação
não confirmadas), uma nova implantação confirmada ou transferência de controle
(handoff) desativa automaticamente arquivos compactados de aplicação obsoletos
e sem referência:

- **Conjuntos protegidos:** retém os 5 builds completos mais recentes por
  projeto físico (identidade `project` + `omni`), seleções ativas de stack,
  confirmações de inicialização, alvos ativos de implantação e releases de
  rollback, releases de workers/consumidores, cadeias de produtores importadas,
  checkouts com `src/` e transferências `files:job:*` ativas.
- **Liberação de concessão consumida:** libera uma concessão de publicação do
  Files consumida somente após percorrer a cadeia contínua de implantações
  confirmadas recuando pelo menos duas substituições confirmadas (`depth >= 2`,
  preservando o rollback) e verificar o único job de transferência concluído em
  relação ao inode físico do diretório da release.
- **Desanexação atômica e recuperação no destinatário:** sob o bloqueio de
  gravação do SQLite, verifica novamente a propriedade, renomeia atomicamente
  `<release>/artifacts` para `<release>/.retired-artifacts` e desvincula apenas
  arquivos `.tar.gz` verificados (isolando arquivos danificados ou incompletos
  em vez de apagar bytes não verificados). O diretório da release, os caminhos
  de gateway `statics/`, `manifest.json` e os logs de preparação permanecem
  intactos, as árvores de workers instaladas não são tocadas, as releases
  desativadas saem das listagens implantáveis (`loadRelease` rejeita com
  `'The release archives have been retired'`), e o resultado é auditado como
  `release.retention.archived` ou `release.retention.deferred`. Após a promoção
  confirmada no controlador desativar localmente um arquivo compactado obsoleto,
  o controlador também notifica os slaves receptores ociosos por meio de
  `OmnitronFileNode.confirmArchiveRetirement` (quando `OMNITRON_RELEASES_DIR`
  não está definido) para desanexar e excluir com segurança arquivos compactados
  de releases obsoletas verificados e árvores de instalação comprovadamente
  paradas via travessias de descritor com `O_NOFOLLOW` (auditando
  `release.retention.recipient-archived` ou
  `release.retention.recipient-deferred`), revisitando até 4 limpezas adiadas
  mais antigas de destinatários em inicializações confirmadas subsequentes.

## Integração de ferramentas do projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório
da aplicação. O Omnitron fornece o transporte entre nós, a coordenação de
implantação e os endereços dos contêineres.

O ambiente de contêiner utiliza `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace vem
do nome do projeto registrado, em letras maiúsculas e com a pontuação
substituída por sublinhados. Os valores usam o prefixo real dos contêineres da
stack. Um projeto chamado `sample`, portanto, recebe `SAMPLE_PG_CONTAINER`,
mesmo que seus contêineres utilizem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript do lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`. Este é um
ponto de entrada de servidor/CLI: mantenha-o fora dos bundles de navegador e
deixe o daemon armazenar as credenciais de transporte em seu cofre. A CLI padrão
e os pipelines do Console continuam sendo a interface para executar e
acompanhar implantações.

### Verificar um recibo de implantação {#deployment-target}

Um Pipeline pode concluir com sucesso após preparar (staging) um build. Para
saber se ele também ativou a aplicação pretendida, verifique separadamente o
destino salvo e o recibo de execução. Os auxiliares em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó precisa corresponder à etapa. |
| Esta foi a requisição revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o destino e o digest de revisão opcional. Uma execução parametrizada não pode ser qualificada. |
| Ela informou a ativação? | `deploymentConfirmed` exige sucesso na execução e na etapa única do Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Ele rejeita linhas não relacionadas provenientes de controladores mais
antigos que ignoram o escopo. Uma rota salva não concede autoridade. Para
consultar o estado atual dos processos, siga
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compilar os commits fixados do projeto e do runtime |
| `omnitron release list` | Listar os artefatos do controlador e o histórico de implantação registrado |
| `omnitron release status <project>` | Observar o posicionamento da stack, o estado dos processos e o histórico separado de implantação |
| `omnitron release show <id>` | Inspecionar commits, verificações (gates) e artefatos |
| `omnitron release attest <id>` | Registrar os resultados das sondas para uma stack |
| `omnitron release push <id>` | Enviar para o repositório de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar a release armazenada |
| `omnitron release prune` | Visualizar prévia ou aplicar a retenção |

Use `--help` em um comando para consultar o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não limpa o diretório em execução no momento. Reabrir uma publicação remota já preparada reutiliza seus caminhos de aplicação registrados (tanto `directory`/`treeSha256` principais quanto `requestDirectory`/`requestTreeSha256` do handoff gerenciado, além de `installationDigest`) e valida o mapa completo de diretórios, contas e pares **antes** de extrair ou tocar em qualquer aplicação — recusando qualquer par alterado ou divergência de diretório em vez de alocar diretórios extras de colisão por UUID. Uma falha na transferência, na validação do arquivo compactado ou na verificação do destino mantém os arquivos de aplicação existentes no lugar. Releases verificadas nunca instalam pacotes na chegada. O caminho explícito de bundle legado de desenvolvimento possui verificações separadas de instalação e de motor; ele não é um fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o destino exato de execução e a vinculação ao proprietário físico. A reutilização do recibo de outro proprietário é recusada mesmo quando seus bytes de SDK coincidem. A preparação não avalia um módulo de aplicação. Uma entrada instalada deve passar pela verificação do seu recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de boot. Se uma preparação falhar, nenhum candidato naquele nó será ativado. Migrações anteriores bem-sucedidas podem já ter feito commit: esta não é uma transação entre bancos de dados de aplicações. Use alterações de esquema retrocompatíveis e backups de banco de dados verificados.

A publicação preserva as definições das aplicações fora do deployment selecionado, atualiza os caminhos de release do contrato explícito de atualização do host mantendo seus hooks e grava arquivos privados de boot por substituição atômica de arquivos. Um snapshot privado de registro no nó permite restaurar a configuração anterior após uma falha de publicação/registro. Uma publicação de múltiplos arquivos pode ser interrompida; a verificação prévia (preflight) de atualização do host recusa configurações inconsistentes. A restauração da configuração não prova, por si só, que os processos em execução foram revertidos; inspecione a saúde da aplicação e o resultado do deployment.

### Gere o build à frente do checkout em execução {#published-source}

Suponha que um checkout limpo registrado precise permanecer na revisão A enquanto sua branch publicada está pronta para a revisão B. Para uma operação `xec update stack-auto`, adicione um objeto `publishedSource` em `builder` em uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua referência de branch local e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A referência local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor gera o build de um snapshot limpo a partir da referência de rastreamento verificada, mantendo o checkout registrado e suas dependências intactos. Uma alteração em qualquer uma das revisões ou no remoto antes do despacho bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma mudança posterior de branch não informa se uma operação despachada foi executada. Inspecione o recibo antes de tomar outra decisão.

Este modo exclui `--watch`. Omita `publishedSource` para seguir a branch local. Para um handoff de backend, verifique separadamente quaisquer [recibos de montagem histórica](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds no emissor e bundles offline {#selective-tests-and-issuer-builds}

- **Pré-visualização e execução de testes seletivos:** pré-visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo: `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]` (passar o `--test-scope <digest>` retornado vincula o build exatamente àquela seleção; observe que clones rasos sem histórico em `--test-base` não conseguem comprovar um conjunto afetado). Projetos que implementam gates seletivos expõem `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor também podem exigir `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds no emissor e bundles offline de registro:** delegue a geração do build da release a um nó emissor registrado com `omnitron release build ... --issuer <node-id> --run-id <uuid>` (validando `--run-id` antes de resolver as linhas de base de teste, drenando todo o fluxo stdout antes de validar os recibos de build do emissor e retendo `releaseBuild` sempre que uma etapa remota terminar com `remoteOutcome === 'unconfirmed'`; ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para builds no emissor em Linux x64 sem acesso ao registro ativo, forneça um espelho offline verificado por meio de `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação de subárvore web offline e `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK vendorizado e preparação para rollback:** vendorize uma revisão limpa do Omnitron com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adote-a via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de alternar uma stack consumidora para uma nova release de SDK do registro, prepare seu snapshot de rollback com `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` e, em seguida, inspecione o token preparado resultante com `omnitron sdk registry --prepared <token> [--start-stopped] --check` (`--prepare` e `--check` são mutuamente exclusivos, e `--previous` exige `--registry-artifacts`).

### Pools imutáveis de ativos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando os usuários mantêm abas abertas entre deployments de frontend, mantenha os ativos anteriores com hash no pool imutável de ativos do host em `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 do diretório completo. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação após falha e entrega respostas `404` genuínas com `Cache-Control: no-store` para ativos ausentes (nunca um fallback HTML de SPA). Scripts de deployment do lado do servidor podem usar `RemoteDeployer.carryPreviousBuildForward` (com escopo do proprietário), `immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets` (`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Faça o staging de um gateway enquanto o site antigo atende ao tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Files. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original permanece no ar. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores de origem e destino revisadas. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua-o junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com permissão `0644` pode ser alterado na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a configuração e permite um único recarregamento após a validação. Ele deve observar workers substitutos estáveis sob o mesmo processo mestre. O isolamento de manutenção do gateway usa compare-and-set em Redis Lua nas chaves de deploy e aviso, e tanto as atualizações do host quanto os rollouts de aplicação verificam `/` e `/api/main/health` (exigindo JSON `status: "online"` e rejeitando um fallback HTML de SPA) sob uma mesma geração do gateway e um mesmo token de sonda. O despacho de rollout de aplicação usa `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de tentativa de uso único do controlador para que um despacho interrompido possa ser retomado uma vez com segurança, exigindo 3 novas observações saudáveis com intervalo mínimo de 5 segundos e verificando `builder.sdk` e os handles do pool de workers); deployments Linux não assistidos também podem ser conduzidos por meio de `pnpm exec xec update deploy <policy>`. Se uma resposta estiver ausente ou os workers divergirem, mantenha ambos os builds, o registro da parada e o journal do destinatário. Reconcilie a operação antes de qualquer outra ação. Não repita o recarregamento.

Se um upload direto de gateway for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o journal do destinatário sem modificar o seletor ativo ou as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa apenas de arquivos estáticos:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de staging a partir do journal de preparação. A revisão verifica a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 verifica o único upload rejeitado intacto correspondente ao tamanho do arquivo compactado e ao SHA-256; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa faz o staging apenas da árvore estática, sem reinstalar aplicações, alternar o seletor ou recarregar o gateway.

Para uma stack local de working tree com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma alteração local em `lua/*.lua` em relação aos commits Git e aos arquivos montados em execução. Após uma inicialização a frio em uma stack local desativada sem monitor de infraestrutura ativo, revise primeiro os contêineres retidos com `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` e exige um `--review <digest>` explícito para registrar `retainedGatewaySha256`) e, em seguida, execute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar o gateway frio mantém as aplicações paradas (`savedStart: null`, `launch: "separate-review-required"`) e não autoriza inicialização, atualização de SDK, backup ou migração de banco de dados.

`omnitron fleet publish-assets` retém separadamente ativos públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis para os navegadores durante uma alternância.

O protocolo de deployment usa comandos ocultos do destinatário executados como a conta de serviço registrada com descritores privados `0600` de arquivo compactado (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade de descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de bloqueio, `omnitron fleet receive-static` transmite e valida o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` trata uma publicação aprovada. Execute o fluxo de deployment revisado em vez de chamar esses workers manualmente. Consulte o [guia de atualização do host](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem o staging de uma release de retorno compatível com o mesmo SDK (`xec recovery-handlers`), a verificação de programas históricos de migração do registro (`reviewRegistryCliRelease`) e a coordenação de um proprietário de dados PostgreSQL registrado (`xec migrate-release`), consulte [Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em serviço com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham na verificação prévia antes de parar o daemon. O executável real do Node de um daemon criado por fork é capturado e reutilizado na reinicialização controlada, sem alterar o link global do Node do host. Atualizações do systemd preservam o vínculo de runtime da unidade capturada. As verificações de integridade específicas da aplicação devem passar após a restauração.

Novos nós sem um runtime usam o Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade do engine da aplicação e use uma configuração de runtime ou de supervisor com escopo explícito ao atualizar um host que executa outros softwares.
