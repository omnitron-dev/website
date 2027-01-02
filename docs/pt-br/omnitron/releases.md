---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa a geração de um artefato da sua implantação. Uma release
registra o **commit do projeto** e o **commit do Omnitron** usados para compilar
suas aplicações. O build é executado em clones limpos e armazena seus gates,
artefatos e manifesto.

## Desenvolvimento local do SDK e implantações via registro {#local-sdk-development-and-registry-deployments}

[Configure o registro](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao executor de build. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo do pnpm e no
lockfile de registro resultante. Com um checkout local do framework,
`omnitron sdk init` prepara um pequeno hook do pnpm para o repositório
consumidor. Faça commit desse hook e do lockfile atualizado. Pare as aplicações
da árvore de trabalho antes de alternar suas dependências instaladas. A partir
do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre
os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais e o lock do pnpm para instalações normais, comandos de
teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele
observa mudanças no código-fonte, aguarda builds bem-sucedidos e então atualiza
as aplicações online afetadas cuja política de observação esteja habilitada na
stack local informada. Um frontend Vite pode servir os módulos compilados dos
pacotes selecionados pelo seu fluxo normal de HMR. Omita `--stack` para
controlar o recarregamento das aplicações por conta própria. Use `--no-watch`
para instalar o perfil separadamente. Retome com
`omnitron sdk dev --stack dev`. A seleção salva persiste, mas o observador é um
processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação de dependências atual e as saídas
de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups de banco de dados das aplicações: ela permite que `sdk recover` restaure
os bytes exatos do SDK anterior sem um novo build ou outra resolução de
dependências. Coloque o cache em um volume de desenvolvimento com espaço
suficiente para a quantidade de bytes retidos informada. Um rebuild explícito de
execução única ou uma inicialização revisada também retém uma cópia de
recuperação quando a seleção já está ativa. Um acerto no cache do Turbo ainda
pode substituir arquivos no diretório de saída.

Para árvores `node_modules` de `8 MiB` ou mais, os snapshots de recuperação de
dev e de registro usam o **formato 1 de imagem de recuperação do SDK** — dois
arquivos privados (`data` como fluxo sequencial e `index` registrando digests
SHA-256 por página, digests de arquivo, modos, carimbos de data/hora, diretórios
e links simbólicos). Restaurar snapshots no formato 1 requer uma CLI compatível
com o formato 1 de imagem (snapshots de diretório anteriores continuam
legíveis). `omnitron sdk dev --prepared` lê a instalação ativa e a imagem de
recuperação de forma concorrente, `preflightRuntimeRegistrySdks` verifica o
status do Git antecipadamente, valida até três raízes de SDK independentes em
concorrência (`REGISTRY_PROJECT_CONCURRENCY = 3`) com novas verificações de
links de registro entre pares a cada conclusão e antes de cada novo slot,
compartilha evidências determinísticas de arquivos de pacote analisados
(`archiveScope`) entre leitores e permite que percursos longos de diretório
emprestem dinamicamente worker threads ociosas nos limites de execução (`>= 128`
entradas restantes) à medida que verificações mais curtas terminam.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK informa a próxima
fase e apresenta a duração da fase concluída junto ao tempo total decorrido. O
inventário mede os arquivos selecionados. A retenção copia esses arquivos e
verifica as cópias. A verificação reconfere os arquivos originais e salva o
comprovante de recuperação. A contagem em MiB informada abrange dependências e
saídas geradas.

Leituras de arquivo, verificações de entrada, cálculo de hash de recibos,
verificação de arquivos de pacote e cópias independentes são executados com
concorrência limitada (cópias paralelas de árvores irmãs em faixas
compartilhadas, cálculo de hash cancelável em worker threads para árvores não
triviais e um limite compartilhado de descritores de arquivo durante a
verificação dos arquivos de pacote do framework instalado). As linhas de
progresso informam os arquivos comuns concluídos, links simbólicos e MiB lógicos
no máximo uma vez a cada 2 segundos durante `retain` e uma vez em `verify`
(abrangendo bytes lógicos, incluindo candidatos de cache descartados e arquivos
clonados, e não o uso físico em disco). O comprovante registra conteúdo, modos e
links simbólicos em ordem determinística. Se a cópia falhar, todos os escritores
ativos terminam antes que o diretório privado de preparação seja removido. A
recuperação recusa edições externas ou uma escrita interrompida cuja
propriedade não possa ser estabelecida. Pare os consumidores do código-fonte
antes da recuperação; um timeout não comprova que um escritor antigo parou.

Para uma stack da árvore de trabalho parada intencionalmente, primeiro confirme
que a última parada manteve a infraestrutura. Obtenha uma nova revisão de
inicialização sobre esse estado parado e forneça o seu digest ao observador do
SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O observador compila o SDK e solicita uma inicialização para essa parada. As
primeiras gerações de aplicação confirmadas estabelecem os recibos do SDK. Se a
resposta for perdida, inspecione o estado informado antes de tentar novamente.
As aplicações que gerenciam o próprio HMR (`watch: false`) são relatadas
separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` informa a origem ativa e a contagem de
importações verificadas. Adicione `--explain` para um diagnóstico offline que
compara metadados de registro local, revisão/árvore do checkout,
lockfile/entradas, versões resolvidas do SDK e `previous.identity`
(identificando recibos mais antigos do macOS como `device-changed-without-uuid`
— novos recibos do macOS vinculam o UUID do volume APFS e o inode para que
remontagens continuem verificáveis, e `verifyPreparedRegistryInputs` oferece
suporte à migração a partir de recibos antigos baseados em número de
dispositivo) sem contatar o proprietário de execução
(`admission: "not-checked"`). Adicione `--stack dev` para verificar os recibos
existentes em relação às gerações atuais do proprietário, incluindo cadeias de
atualizações de runtime `local-sync` aceitas e verificadas por meio da linha de
base somente leitura `registrySdk` registrada durante a preparação revisada do
runtime local (que resolve um limite `registeredPath` vinculado para sua `root`
física e nunca altera recibos de instalação nem autoriza seleção ou recuperação
do SDK). Para confirmar uma nova inicialização `preserve` (ou uma alteração
limitada aos `staticCheckoutFiles` declarados) em um SDK de registro aceito e
inalterado sem afetar outras stacks, execute
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
As revisões de repositório consumidor em `sdk reattest` e nas transições de SDK
aceitam IDs completos de objeto Git em minúsculas no formato **SHA-1 (40 hex)**
ou **SHA-256 (64 hex)** correspondentes a `--show-object-format=storage` —
hashes abreviados e tags são rejeitados, ambos os checkouts em uma transição ou
revisão estática precisam usar o mesmo formato de objeto consumidor e as revisões
de framework/runtime (`--omni-commit`, `--reader-commit`, `framework`)
permanecem em SHA-1 de 40 caracteres. Ao inspecionar projetos locais pares que
fixam uma versão diferente do pnpm durante
`sdk registry --prepare/--check/--review`, defina
`OMNITRON_SDK_INSPECTION_PNPM` com um caminho absoluto para o executável do
pnpm. Em uma **primeira** transição de registro com escopo
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` com
`--prepare` ou `--prepared --start-stopped` e sem recibo anterior de
inicialização do SDK), o planejador pode reter um patch exato com commit de
`@omnitron-dev/prism@<semver>` em `patches/<name>.patch` (blob Git comum
`<= 1 MiB`, referenciado por `pnpm-workspace.yaml` e fixado por SHA-256 no
lockfile) para reversão após verificação estrita em memória de substituições
exatas de texto LF em até 16 arquivos `dist/**/*.js` / `dist/**/*.d.ts`
(`<= 8 MiB` no total); o patch verificado aparece em
`plan.before.rollbackPatch` (coberto pelo digest de revisão), enquanto a
release candidata precisa avançar para uma versão diferente de
`@omnitron-dev/prism` e outro commit de framework **sem** patches de
`@omnitron-dev/*`. Consulte
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Após parar as aplicações que usam o SDK de dev, escolha o comando correspondente
à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile de registro congelado. |
| Pacotes arquivados do SDK com commit | `omnitron sdk vendored` | Os blobs Git dos pacotes arquivados, hashes do lockfile, arquivos instalados do pacote e dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de código-fonte para reprodução. O builder verifica os pacotes arquivados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e então aplica
as declarações do arquivo de ecossistema com precedência em caso de colisão de
nomes. A seleção de artefatos, os programas de migração de banco de dados e os
arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de stack
inválido interrompe o build.

Registre o diretório que contém a configuração de ecossistema. O builder clona o
repositório inteiro no commit selecionado e lê essa configuração a partir do
caminho registrado. Começando dali, ele encontra o `pnpm-lock.yaml` com commit
mais próximo subindo até a raiz do repositório. O diretório desse lockfile é
responsável pela instalação de dependências, pelos builds do workspace e pelos
gates. Uma configuração aninhada pode compartilhar o lockfile do monorepo. O
manifesto registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como dependência de runtime de toda aplicação de
bootstrap. Durante o empacotamento, o builder resolve seu ponto de entrada
público dentro do grafo da aplicação instalada. Uma dependência do Titan
fornecida apenas por um workspace pai falha nessa verificação antes que um
pacote compactado seja gravado.

Faça o build a partir de commits limpos do projeto e do framework usando os
lockfiles versionados no repositório e o gerenciador de pacotes fixado por eles.
O carimbo de data/hora do build em um pacote limpo do framework é a hora do
commit; o registro da release armazena quando o build realmente foi executado.
Uma exportação de código-fonte sem metadados Git pode fornecer
`SOURCE_DATE_EPOCH` em segundos Unix inteiros para o carimbo do build. A CI
compara o SHA-256 de dois pacotes compilados e empacotados de forma independente
e verifica se alterar o conteúdo de um arquivo ou a permissão de execução
altera o hash.

Hashes iguais de pacotes identificam os bytes entregues. Eles não identificam,
por si sós, um processo em execução, nem provam que dependências nativas
compiladas para macOS serão executadas no Linux. Use o recibo de inicialização
e o runtime de destino ao verificar uma stack.

### Escolher o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a limpeza
usam o mesmo `OMNITRON_RELEASES_DIR`. Sem ele, as releases ficam em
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

O diretório de releases precisa ser absoluto e já existir. Um disco indisponível
faz a operação falhar; o Omnitron não cria um caminho de montagem substituto
nem recorre ao disco do sistema. Saídas temporárias de build usam um diretório
privado exclusivo sob a raiz temporária do sistema operacional (`TMPDIR` no
macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe esse diretório
privado; a conclusão normal, a falha e o cancelamento o removem. O encerramento
abrupto do processo de build pode deixar dados auxiliares para trás. Mantenha o
caminho da raiz temporária curto quando os testes criarem sockets Unix.
`--keep-source` retém os checkouts de código-fonte, mas não os arquivos
temporários.

A seleção de armazenamento pertence ao host. Substituições de ambiente por build
não podem alterar esses caminhos. Alterar o diretório não migra um catálogo
existente: preserve seus artefatos e registros e coordene qualquer realocação
com os builds e implantações ativos. Um controlador em execução precisa receber
a mesma configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão de destino do Node e a
versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um
link simbólico para o diretório `node_modules` inteiro de outro checkout também
reutiliza o estado do workspace e os links daquele checkout; lockfiles idênticos,
por si só, não tornam esse diretório a instalação deste checkout. Em vez disso,
compartilhe o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure)
do gerenciador de pacotes. Em um checkout recém-criado, execute normalmente as
verificações declaradas pelo projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os
pacotes necessários. Um pacote ausente representa uma falha de pré-requisito.
Mantenha intactos o lockfile, as verificações de integridade dos arquivos
compactados e os scripts de build permitidos. Executar diretamente um binário
de teste subjacente pode ajudar a diagnosticar uma falha, mas não comprova que o
ponto de entrada normal do gerenciador de pacotes passou. As dependências
nativas precisam corresponder à versão do Node, ao sistema operacional e à
arquitetura selecionados.

As verificações na cópia de trabalho cobrem os arquivos presentes durante
aquela execução. Para uma release, faça commit do código-fonte desejado e use o
builder existente. Ele cria clones novos, instala a partir do lockfile congelado
e registra os gates e artefatos declarados. Para arquivos compactados de
framework incluídos no repositório (vendored), forneça a revisão completa do
código-fonte e um repositório local que a contenha; o builder reproduz e verifica
seus bytes. A reprodução executa o `pnpm run build` declarado pelo framework,
incluindo quaisquer etapas auxiliares de geração e declaração, com a leitura do
cache do Turbo desativada. Ela não substitui isso por uma lista parcial de
tarefas. O resultado deve corresponder ao SHA-512 de cada arquivo compactado
registrado no commit antes da instalação da aplicação ou da execução dos gates.
Um repositório Git local é uma origem compatível e não exige push.

Os builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile
do workspace. Para uma versão histórica do SDK, mantenha no `PATH` do builder
isolado as ferramentas de build exigidas por aquela revisão. Se os scripts de
build invocarem `npx`, inclua a CLI do npm fornecida com a distribuição fixada
do Node.js. Execute o build declarado do pacote na mesma imagem, com o mesmo
`PATH` e a mesma política de rede, antes de qualificar a release completa. O
recibo do build completo identifica os artefatos resultantes.

Um diretório isolado de controlador mantém os registros e a saída da
qualificação fora do registro de um controlador em execução. Crie um novo
diretório para a tentativa, mantenha seu daemon parado e use o mesmo diretório
para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em
um monorepo. Declare os gates por meio de `omnitron.release.gates` no
`package.json` do workspace ou em seu `scripts/gates.mjs` existente (que deve
ser um blob Git regular no commit fixado), nunca em ambos. A propriedade
opcional `omnitron.release.gateTimeoutMinutes` mapeia os nomes declarados em
`omnitron.release.gates` para prazos em minutos inteiros (`1..1440`, padrão de
`120` minutos, registrados em cada `GateOutcome.timeoutMs`). O builder verifica
os nomes de gates em `package.json`, os timeouts, as entradas Git de
`omnitronEsbuildRecovery` e os corpos dos scripts — além da presença e do tipo
de `scripts/gates.mjs` — em relação ao commit Git fixado após a instalação e
antes de **cada** script de gate, para que hooks de ciclo de vida não possam
alterar a política de gates após o checkout. Sem nenhum dos dois, o manifesto
registra `not-run`; um artefato não constitui evidência de que os testes
passaram. `OMNITRON_HOME` isola o estado do controlador, mas não bancos de dados
de teste, portas de aplicação nem serviços externos. Configure esses recursos
separadamente para as verificações do projeto.

### Mantenha a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a
partir de seu lockfile congelado. A reutilização de builds calcula o hash das
regras efetivas de override do pnpm, de sua ordenação e do conteúdo dos arquivos
compactados de override locais. Arquivos qualificados por versão, aliases,
seletores específicos de pacote pai e remoções de dependências participam,
portanto, da mesma identidade de build sem serem convertidos para as regras de
outro gerenciador de pacotes. Alterar os bytes de um arquivo comprimido no mesmo
caminho impede o reaproveitamento; já um checkout idêntico em outra pasta
temporária preserva a reutilização. Pacotes comprimidos de override locais
devem permanecer dentro do workspace selecionado e manter seus bytes verificados.

Um bundle de código-fonte instalável via npm é uma saída diferente. Os formatos
de override suportados por ele são mais restritos. Em particular,
`parent>child` no pnpm atinge apenas um filho imediato, enquanto um override
aninhado no npm também afeta descendentes mais profundos. O Omnitron recusa uma
conversão sem suporte em vez de ampliar seu efeito. Arquivos compactados locais
qualificados por versão também exigem o caminho de release verificado:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado e verificado para o destino selecionado. Não
flexibiliza as verificações de admissão de código-fonte, lockfile, arquivos
compactados ou runtime. Consulte a
[semântica de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e a
[semântica de overrides de pacotes do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)
nativas.

### Mantenha a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório passam a integrar a proveniência pública do build na
CLI, no Console e nos manifestos exportados. Use um auxiliar de credenciais do
Git ou um agente SSH para autenticação. Builds de release rejeitam URLs remotas
que contenham informações de usuário HTTP, senhas, parâmetros de consulta ou
fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositórios locais continuam suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto
inválido**, com um motivo de recusa seguro; ele não é apresentado como um build
inacabado. O catálogo oculta seus metadados brutos, incluindo manifestos de
produtor incorporados. A admissão verifica as mesmas identidades sem alterar
seus bytes fixados. Restaure um manifesto original verificado ou crie uma nova
release com um remoto sem credenciais; editar um manifesto selecionado torna seu
digest inválido.

### Operações independentes por projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build ao controlador pela CLI ou por **Releases → Build** no Console. Ambos enviam a solicitação ao mesmo serviço Netron. O ID de job retornado identifica o trabalho em todos os clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte a publicação. A caixa de diálogo de build no Console lê as mesmas capacidades e respeita controladores mais antigos que possuem um único builder exclusivo. Projetos diferentes podem executar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um builder de CPU única. Defina `releaseBuildConcurrency` na configuração da instância de acordo com a capacidade de CPU, memória, disco e serviços de teste. Projetos adicionais aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global exibe os jobs ativos em todos os projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Overrides de ambiente exigem acesso de administrador. O histórico de jobs preserva os nomes das variáveis de ambiente e omite seus valores. Após uma reinicialização do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implante uma release qualificada {#deploy-a-qualified-release}

Faça o build em uma máquina compatível com o destino de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` oferece suporte a builders isolados de CI sem um controlador em funcionamento. Um armazenamento de releases compartilhado compatível com S3, quando configurado, transporta releases qualificadas entre um builder e um controlador. O índice é publicado somente após a chegada de todos os bytes. Os gravadores atuais endereçam cada payload por SHA-256 e gravam um índice de formato 2 usando um PUT condicional do S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas ao índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um armazenamento compartilhado antes de ativar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou executar um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas continuam usando sua seleção local. O endpoint S3 deve suportar PUTs condicionais e ETags fortes.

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

**Releases → Deploy** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão do destino. A preparação também disponibiliza os arquivos compactados instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um comando explícito `stack start --release` pode buscar a release diretamente do armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem observações atualizadas de nós e aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não conclui a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão da aplicação. O rollback usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de implantação protegem recursos diferentes. Em nós disjuntos, os projetos são implantados de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. O valor zero informa contenção imediatamente. `stack progress` e a visualização de implantação do Console mostram o nó ocupado e a stack que o retém. Os outros nós adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para adquirir seus leases em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecionar a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não
contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 do fechamento empacotado real. O builder
usa a mesma propriedade de banco de dados e as mesmas sobrescritas de stack da
implantação. Com `--for <stack>`, ele registra as declarações dessa stack. Sem
uma stack selecionada, ele combina as stacks configuradas e recusa vinculações
conflitantes. Ele verifica os arquivos físicos e os bytes de origem confirmados
em commit sem avaliar o código da aplicação ou de migração.

A proveniência do programa não prova quais migrações foram executadas em um
banco de dados, nem inventaria todos os arquivos de código-fonte importados. Um
registro pode mudar ao adicionar uma migração; sua impressão digital é separada
do mapa imutável de arquivos de migração. O executor compartilhado Kysera
continua responsável por comparar os corpos das migrações aplicadas com o
histórico do banco de dados. Aplicações importadas mantêm os registros do
produtor. Registros ausentes em um artefato mais antigo significam
**desconhecido**, e um mapa de arquivos de migração vazio não prova a ausência
de programas de migração.

### Inspecionar um arquivo empacotado sem executá-lo {#inspect-an-archive-without-running-it}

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
consumidor, seu produtor e alvo originais, o fechamento verificado e o tamanho e
SHA-256 de cada arquivo solicitado. O armazenamento padrão pode ser sobrescrito
com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a
verificação completa do fechamento. Ela aceita um alvo diferente do host de
inspeção e nunca importa código da aplicação, inicia um proprietário ou registra
uma instalação. Os arquivos solicitados devem ser membros regulares físicos. O
cálculo de hash é feito em streaming; `includeContents` habilita a leitura de
no máximo 4 MiB por arquivo e 16 MiB por solicitação. Pode haver até 64 arquivos
solicitados, além do ponto de entrada de inicialização. Cópias temporárias
privadas são removidas tanto em caso de sucesso quanto de falha. Os limites de
recursos existentes do verificador de árvore completa continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, não a permissão
de implantação, a aprovação nos gates de release, o comportamento da aplicação
ou a segurança das migrações. Um arquivo empacotado legado sem inicialização
compilada, fechamento ou alvo registrados é recusado. O carregador compartilhado
verifica todos os arquivos empacotados na release selecionada; portanto, um
artefato irmão ausente ou corrompido também recusa a inspeção.

### Corresponder ao alvo de execução {#match-the-execution-target}

Um arquivo empacotado de aplicação verificado contém seu código compilado,
dependências de produção, pacotes opcionais instalados e dependências peer
resolvidas. Compile-o com o sistema operacional, a arquitetura, o binário do
Node e a libc de destino. `omnitron release show <release>` e
**Releases → Compilado com** exibem o alvo. Manifestos mais antigos exibem
*Alvo não registrado*. A saída JSON também inclui o digest do executável do Node.

A aplicação é proprietária de seu SDK completo e do adaptador de bootstrap. A
instalação local e a remota preservam o mesmo grafo de dependências empacotado:
bytes de pacote, dependências peer, dependências opcionais e identidades de
módulo permanecem exatamente os admitidos pelo build. Um proprietário atualizado
de forma independente fornece a supervisão de processos e o executável exato do
Node; ele não substitui os pacotes Titan ou Omnitron da aplicação. O commit do
SDK da aplicação e o commit do proprietário são identidades separadas e podem
diferir.

Ambos os caminhos usam a mesma extração limitada do arquivo empacotado e a
mesma verificação de fechamento. Antes da execução, eles verificam o digest e o
tamanho do arquivo empacotado, o ponto de entrada de inicialização compilado, o
grafo privado de pacotes, o payload completo, o alvo e as opções permitidas do
Node. A entrega verificada ocorre offline, sem instalar dependências nem
revincular o grafo. Uma divergência recusa a operação informando a causa;
recompile para o alvo exigido ou corrija a entrada declarada em vez de
modificar um arquivo empacotado instalado.

A admissão remota e a entrega verificada usam a mesma sondagem nativa
autenticada do proprietário. Ela verifica o supervisor registrado, o processo
ativo, o runtime selado e o protocolo privado de execução residente Netron 1. A
sondagem mede o alvo com o executável real do Node do proprietário, de forma
independente do controlador e do shell de login SSH. A admissão compara
plataforma, arquitetura, versão do Node, ABI nativa, SHA-256 do executável e
libc em relação ao produtor de cada artefato. Um commit de framework
correspondente não pode substituir essa evidência; commits de framework
diferentes são válidos.

O backend receptor fornece o extrator a partir de seu runtime atestado; o
proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a
época do controlador são verificados antes da entrega, do registro e da
inicialização. Um protocolo desconhecido, um daemon acoplado ou uma concessão
alterada recusa a operação. Essas verificações preservam os requisitos
existentes de função e isolamento de destinatário; elas não constituem uma
transação entre nós. Um proprietário mais antigo pode executar o SDK compatível
da própria aplicação sem reivindicar recursos mais novos de recibo de
inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo empacotado. Caminhos de módulos
adicionais, loaders e preloads não podem ser atestados. A verificação de
bootstrap da release inspeciona árvores Git em lotes limitados, a verificação
de aplicações congeladas calcula `treeSha256` em uma única passagem (e
inicializações clássicas ignoram a verificação redundante pré-introspecção) e,
após a inicialização, o proprietário verifica o ponto de entrada da aplicação, o
runtime e a árvore de arquivos instalada. O recibo de inicialização permite que
a CLI e o Console distingam o histórico de entrega da release que um processo
está realmente executando.

### Interpretar uma inicialização remota após uma resposta perdida {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a integridade da aplicação antes de repetir uma inicialização.

O controlador pode ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo limite esgotado, uma conexão perdida com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações não concluídas forem as primeiras sondagens de integridade do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout de
desenvolvimento. Sua release selecionada identifica o arquivo empacotado e o
manifesto usados em inicializações futuras. A configuração do projeto
registrado continua fornecendo seus diretórios de trabalho, ambiente, locais de
dados e infraestrutura. Uma stack que nunca selecionou uma release continua
iniciando a partir de sua árvore de trabalho.

A admissão compara as entradas de origem da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração distribuídos participam da verificação. Tanto o link
simbólico utilizado quanto seu destino resolvido participam da verificação:
alterar apenas o link não permite selecionar silenciosamente outra configuração
com os mesmos bytes atuais. Todo link utilizado deve ser rastreado, incluindo
links em caminhos de diretório; seu destino resolvido deve permanecer dentro do
mesmo repositório e não pode ser uma entrada de origem ignorada. As mesmas
regras abrangem links usados por arquivos de configuração distribuídos. Links não
rastreados ou que escapam do repositório, destinos ignorados, código importado
de fora do repositório e código-fonte dentro de um submódulo Git sem sua própria
vinculação verificada recusam a admissão.

Um erro de inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos de runtime comuns
ignorados, como segredos locais do host lidos explicitamente pela configuração,
permanecem entradas de runtime cujos bytes não são verificados em relação ao
commit da release. Essa exceção não torna admissíveis código importado ignorado
nem o destino ignorado de um link simbólico utilizado. Um recibo de origem não
atesta todo arquivo externo ou serviço que o código de configuração confiável
pode ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de um ponto de entrada empacotado e de um grafo completo de
   dependências de produção. Aplicações bootstrap devem resolver seu próprio
   adaptador compatível de Titan e Omnitron. Por padrão, o bootstrap empacotado
   é `dist/bootstrap.js`. Defina `releaseEntry` da aplicação para selecionar um
   arquivo JavaScript compilado diferente dentro de seu pacote.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos empacotados e os coloca em staging em um
   diretório privado. Ela pode ser executada enquanto a stack atende tráfego. Uma
   preparação bem-sucedida pode informar `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Os arquivos estão prontos, mas as aplicações ativas
   ainda usam o código anterior.
   Para uma stack local de propriedade independente,
   `declarations: "refresh-required"` significa que o controlador precisa das
   declarações desse candidato específico antes de poder revisar a preservação.
   Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual está atendendo. Inspecione quaisquer falhas de captura por
   aplicação. Verifique a admissão novamente e execute
   `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar os recursos reais antes de
   agendar a parada. Um posicionamento que exige uma parada ainda informa esse
   estado.
3. Registre a seleção atual obtida com
   `omnitron --json stack status <project> <stack>` e combine uma janela de
   manutenção da aplicação. Para manter bancos de dados e outros contêineres da
   stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as
   aplicações, desabilita a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme cada recibo de parada antes
   de prosseguir. Omita `--keep-infrastructure` apenas quando o plano revisado
   incluir a remoção de contêineres. Mantenha a release anterior ou a árvore de
   trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`.
   Verifique a prontidão das aplicações e as verificações de integridade
   específicas da origem. Uma inicialização subsequente simples, incluindo a
   recuperação do controlador, seleciona o mesmo manifesto. Recarregamentos de
   projeto preservam o ponto de entrada físico da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações isoladas enquanto suas definições mudam. Se o
proprietário perder uma confirmação durante a troca, inspecione a stack antes de
emitir uma inicialização explícita para concluir a operação. Conteúdos da
release alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação de falha do controlador, verifique se
`execution.recovery.status` é `ready` para a nova geração. Parar ou iniciar uma
aplicação torna inválido o certificado anterior. Uma falha antes do próximo
certificado deixa o proprietário residente atendendo suas aplicações e o
supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas foram interrompidas e
execute o mesmo comando de inicialização com o ID da release anterior. Se a
origem original era a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos que chegaram durante a inatividade precisam de seu próprio plano de
compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no
macOS ou Linux e o digest do executável do Node registrado no momento do build.
Uma alocação pertencente a outro controlador obtém sua release desse
controlador. Um gateway local que serve um diretório estático mutável da árvore
de trabalho não pode usar essa seleção de release. Uma aplicação que depende de
um script ou link simbólico fora do arquivo empacotado deve empacotar essa
dependência antes de poder ser fixada.

### Alterar as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita
quando uma stack local adiciona ou remove aplicações. Uma stack de
desenvolvimento sem versão fixada usa o mesmo contrato do owner com sua
configuração registrada. O owner precisa anunciar `stoppedStackReconciliation@1`.
O comando `stack prepare-release` da CLI e a admissão de release no Console
mostram quais registros mantidos serão desativados. Um owner mais antigo informa
que é necessário atualizar o owner antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados.
   Prepare a nova configuração e a nova release, incluindo os arquivos compactados
   completos do produtor para quaisquer aplicações importadas. O hash do script de
   um worker compartilhado, por si só, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. O inventário mantido
   inclui aplicações que já foram removidas da configuração de destino. Use
   `--keep-infrastructure` quando os bancos de dados e outros contêineres
   precisarem permanecer ativos.
3. Inicie a nova release explicitamente. O owner verifica as gerações exatas
   paradas, descarta os observadores de código-fonte obsoletos, atualiza as
   definições mantidas e desativa os registros fora do grafo de destino. Em
   seguida, admite a inicialização normal ordenada por dependências. Logs,
   artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma
   interrupção do controlador, inspecione o estado real do owner e tente novamente
   de forma explícita a inicialização selecionada. A recuperação a frio lê a
   mesma seleção no SQLite. A inicialização do sistema e a retomada automática
   nunca removem aplicações mantidas por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e
selecione explicitamente a release anterior. Registros previamente desativados
são criados a partir desses artefatos selados originais. Um plano desatualizado,
encerramento de processo não confirmado, operação inacabada ou falha em gravação
durável bloqueia a transição; isso não é tratado como uma remoção bem-sucedida.

Para expansões reversíveis de uma única aplicação em um destinatário que anuncia
`stoppedStackReconciliation`, `omnitron stack check-release` e
`omnitron stack start` aceitam `--infrastructure preserve --add-application <name>`
(para uma aplicação independente, sem dependências de inicialização nem migrações)
e `--return-expansion <digest>` (com `--deployment-review`) para retornar de
forma limpa.

Uma stack de desenvolvimento separada pode então oferecer HMR enquanto uma stack
de serviços compartilhados mantém seu grafo selado do produtor. Dividir uma stack
mista existente ainda exige uma parada revisada de todas as aplicações
pertencentes àquela stack antiga. Isso não oferece parada pública persistente nem
seleção de origem por aplicação, e não torna segura a troca da stack inteira sem
revisar os serviços compartilhados afetados.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release
selecionada. Um host local, um checkout do projeto usado como `cwd` e
`watch: true` não implicam que o código em execução venha desse checkout.
Inspecione a identidade da release observada e o ponto de entrada de cada
aplicação. Um servidor web estático empacotado não executa o Vite nem oferece
HMR; editar o checkout não atualiza esse servidor.

A seleção persistente atual se aplica à **stack inteira**.
`stack start --working-tree` altera inicializações posteriores para todas as suas
aplicações e exige uma parada revisada dessa stack. `project reread` preserva
uma release selecionada. Atualmente, não existe uma alternância durável por
aplicação entre o código da árvore de trabalho e o código de uma release. Não
substitua um payload instalado nem redefina uma entrada do owner de forma privada
para simular essa alternância: fazer isso contorna a seleção e pode se perder na
recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida
na inicialização, na releitura e nos diagnósticos, juntamente com uma transição
do owner restrita às aplicações selecionadas. Ela deve preservar as demais
identidades de processo, sobreviver a uma interrupção do controlador e manter a
origem anterior para rollback. Até que esse contrato seja implementado e
qualificado, uma stack contendo serviços científicos compartilhados ou de
produção não deve ser alternada para o modo de desenvolvimento como correção de
frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação de uma release do produtor compilada de
forma independente. A release do produtor já deve existir no repositório de
releases do controlador. Obtenha o ID e o `manifestSha256` exato com
`omnitron --json release show <release-id>`; o Console mostra o mesmo digest em
**Releases → Compilado com → SHA-256 do manifesto**. Registre ambos os valores na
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

Compile o consumidor por meio do comando comum `omnitron release build`. Ele
verifica os gates do produtor, o tamanho e o digest do arquivo compactado, a
entrada congelada, a origem do pacote e o destino de execução. Um arquivo
compactado antigo sem esses registros não pode ser importado. Um alias do
consumidor altera o nome da aplicação na sua stack; ele não recompila o arquivo
compactado nem substitui o SDK do produtor. O consumidor carrega os bytes exatos
do manifesto do produtor e o seu arquivo compactado, portanto permanece
autossuficiente se a release independente do produtor for removida do repositório
mais tarde. Importações aninhadas preservam cada referência de produtor e seus
resultados independentes de gate.

Em **Releases → Artefatos**, expanda a origem de uma aplicação para ver o
repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de
manifestos. O texto da CLI e o JSON mostram a mesma origem por aplicação. Os
campos de origem de nível superior do consumidor ainda descrevem o seu próprio
build. Essas são entradas de build registradas; as observações da inicialização
atual permanecem em **Estado de implantação**.

Atualmente, aplicações importadas usam instalação **local** verificada de
releases. Prepare e selecione a release do consumidor conforme descrito acima. O
executável do Node, a ABI e a plataforma do produtor devem corresponder ao owner
de execução local, e seu próprio adaptador e dependências devem permanecer dentro
do arquivo compactado. Seu diretório de trabalho padrão é o pacote instalado. Um
`cwd` explícito pode apontar para dados mutáveis externos, mas não deve
reintroduzir código de tempo de execução nem dependências de um checkout de
desenvolvimento. Uma entrada `releaseFrom` também não pode substituir
`bootstrap`, `script`, `releaseEntry`, `releaseRoot` nem ativar um watcher.

A preparação verifica o código sem executar o bootstrap do produtor. Os detalhes
de pré-requisitos e topologia permanecem desconhecidos até que sua declaração
esteja disponível por meio do ciclo de vida normal da aplicação; uma importação
não resolvida é informada explicitamente. Ao substituir uma release selecionada,
as verificações de migração comparam o pacote real do produtor e seus arquivos de
migração existentes. Proveniência anterior ausente ou migrações já aplicadas que
foram alteradas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer
provisionamento ou alteração de registro. Ela exige declarações de implantação
capturadas pelo produtor e um owner remoto compatível; uma importação local não
concede esses recursos. Owners locais mais antigos podem executar o pacote
verificado sem informar um recibo de inicialização. A release selecionada e os
arquivos inspecionados continuam sendo evidências úteis, mas nenhum dos dois é
apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisar
de arquivos incluídos no artefato de uma aplicação. Por exemplo, um gateway pode
servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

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

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir seus
arquivos e a stack não deve iniciar nenhum processo web. O construtor de releases
inclui o artefato referenciado, verifica a declaração de montagem e registra
quaisquer programas de migração declarados. Compilar a primeira release do
consumidor não exige uma stack em execução nem uma instalação existente do
consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O Omnitron
verifica o payload instalado e monta seu diretório como somente leitura em
`target`. O diagnóstico da stack na CLI e no Console nomeia a aplicação, o
serviço e o destino que ainda aguardam seleção. A topologia pode mostrar o
serviço declarado antes que seu artefato seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público
`@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes
admitidos para sua inicialização. O bootstrap normal do Omnitron fornece
`RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes da
inicialização dos provedores de inicialização imediata (eager). Isso não adiciona
uma dependência do Omnitron ao próprio Titan.

`InstalledRuntimeContext` tem dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, o vínculo do SDK, o executável do Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto às novas saídas. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam
`RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto
indisponível. Processos filhos verificados do bootstrap devem carregar módulos
compilados a partir da mesma instalação validada. O desenvolvimento na árvore de
trabalho mantém seu caminho de carregamento comum.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados preservam
a release, o manifesto, o arquivo compactado, o commit do projeto e o commit do
SDK do produtor original. O consumidor registra a release selecionada e o alias da
aplicação separadamente. A preparação local e a geração de recibos remotos usam o
mesmo mapeamento de origem. Quando um owner compatível verifica um vínculo do
consumidor, a CLI e o Console agrupam suas aplicações sob essa release selecionada
e preservam cada produtor original nas evidências expandidas. Produtores diferentes
dentro de uma única release consumidora, portanto, não são confundidos com
implantações conflitantes. Evidências do consumidor ausentes ou malformadas nunca
se tornam uma seleção confirmada; recibos de inicialização legados preservam seu
significado original. Importações remotas permanecem sujeitas às restrições de
implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na
inicialização não é um recibo de inicialização do owner de processo nem uma
verificação contínua da memória em execução. Um owner mais antigo pode executar a
aplicação enquanto sua identidade de inicialização permanece não informada. Já o SDK
da aplicação não pode adicionar recursos de owner não suportados.

Para um script compilado avulso, chame
`verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho.
Isso verifica a entrada real do script; variáveis de ambiente, o Git HEAD de um
checkout de código-fonte e a versão de um pacote não substituem essa verificação.
DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e
`parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem importar
APIs de sistema de arquivos ou de processo. A análise (parsing) valida todos os seis
campos de identidade; ela não admite um artefato nem prova que um chamador
forneceu metadados verdadeiros.

Para um coletor de dados, grave uma sessão de ingestão com esse contexto antes de
abrir um stream externo e preserve essa identidade de sessão durante o
processamento subsequente. Não rotule novamente linhas históricas nem mensagens
de outro produtor com o runtime do agregador atual. Mantenha explícita qualquer
evidência histórica ausente.

### Empacotar uma release específica de projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando um
projeto adicionar seu próprio manifesto assinado ou artefatos nativos. Preencha
um novo diretório de staging com os arquivos aprovados e, em seguida, gere os
hashes antes de adicionar seu manifesto.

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
também oferece suporte a links relativos internos para grafos de dependências,
ordena entradas, preserva bits de execução e remove carimbos de data/hora do
sistema de arquivos. A criação exclusiva protege uma release existente quando dois
construtores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça commit do seu `pnpm-lock.yaml`. O commit selecionado
do projeto determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importador do workspace.
  O controlador resolve a configuração de registro do projeto, confere os arquivos
  empacotados originais com os digests SHA-512 do lockfile, verifica o commit de origem
  em comum entre eles e valida todos os arquivos de pacotes instalados. Um checkout irmão do
  Omnitron não é necessário. Os arquivos empacotados precisam conter um `gitHead` completo;
  pacotes mais antigos sem essa evidência não conseguem comprovar seu commit do framework.
  As credenciais do registro pertencem à configuração do gerenciador de pacotes, não ao
  manifesto da release.
- **Arquivos empacotados do framework versionados.** Um workspace pode fixar tarballs
  locais do framework no Git. Informe o commit de origem exato com `--omni-commit <sha>`.
  O construtor de releases compila esse commit de forma independente a partir da origem
  selecionada, compara o conteúdo dos pacotes com os arquivos empacotados, confere os
  digests SHA-512 do lockfile e verifica os arquivos de pacotes instalados. Nenhum provedor
  de hospedagem ou nome de branch é obrigatório. Um manifesto escrito pelo projeto
  consumidor não consegue comprovar a origem dos pacotes por si só.
- **Checkout vinculado.** Para desenvolvimento do framework, aponte os links do workspace
  para um único checkout do Omnitron. O controlador compila os pacotes vinculados a partir
  de um clone limpo desse checkout. Misturar pacotes do framework vinculados e vindos do
  registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento foi concluído; isso não significa que a
release passou em suas verificações. A CLI e o Console interpretam os mesmos resultados
registrados de gates e artefatos. `release build` encerra com **0** somente quando todas
as verificações registradas passaram e nenhum artefato falhou, com **1** em caso de falha
em alguma verificação ou artefato, e com **2** quando as verificações estão ausentes ou
inacabadas (incluindo `--skip-gates`, timeouts e verificações encerradas à força). Uma
falha tem precedência sobre verificações inacabadas. Sinais e exceções anteriores do build
mantêm seus códigos de saída não zero habituais.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate ou
artefato e mantém o ID da release, o manifesto, os logs e os resultados individuais para
diagnóstico. Verificações de build bem-sucedidas não autorizam o deploy: a admissão de
destino, origem, runtime, papel e ciclo de vida ainda é executada ao selecionar a release.

### Escolher uma origem do SDK {#choose-an-sdk-source}

A localização e a confiança do repositório são questões distintas. O Omnitron usa Git, e
não a API de um provedor de hospedagem, para inspecionar o histórico do código-fonte.
GitHub, GitLab, servidores privados, espelhos e repositórios locais usam o mesmo contrato.
O repositório do pacote oficial é um padrão fornecido pelos seus metadados, não um
requisito da plataforma.

Mantenha os padrões do projeto ao lado dos gates de release existentes no `package.json`
do workspace:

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

`repository` seleciona a origem real do SDK. `ref` é opcional: um valor completo
`refs/heads/...` exige que o commit exato pertença a essa branch; um valor completo
`refs/tags/...` exige que ele corresponda a essa tag. Omiti-lo não implica `main`. A
configuração é lida a partir do commit selecionado do projeto. A seleção segue uma única
ordem: uma substituição no build, o `omnitron.framework` versionado e, por fim, os
metadados de repositório do pacote do framework fixado no lockfile. Pacotes legados sem
metadados de repositório usam o repositório declarado pelo pacote construtor. O
desenvolvimento vinculado usa o checkout vinculado, a menos que uma origem explícita seja
selecionada. Uma configuração explícita inválida gera falha em vez de selecionar
silenciosamente outra origem.

Uma substituição intencional por build substitui essa seleção:

Pelo Console ou por RPC, selecionar outro repositório do SDK ou fornecer qualquer
substituição não vazia de ambiente exige uma sessão de administrador vigente e uma
intenção de auditoria durável antes do início do build. Scripts de origem e configurações
de ambiente para Git, gerenciadores de pacotes ou interpretadores podem executar código
como o usuário do sistema operacional do controlador. A auditoria registra apenas os nomes
das variáveis de ambiente, nunca seus valores. Um objeto de ambiente vazio não constitui
uma substituição. Os operadores ainda podem compilar projetos registrados usando as
configurações de origem versionadas e o ambiente existente do controlador. A CLI local
opera com o acesso existente do usuário do sistema operacional que a invoca; a validação
de ambiente ainda se aplica.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários no navegador podem validar a mesma solicitação com a função pura
`parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Ela retorna o
contrato `FrameworkSource` e rejeita campos desconhecidos, refs ambíguas e credenciais;
ela não busca código nem concede permissão para compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do SDK**.
Builds comuns não precisam de campos extras. A CLI e o Console informam o repositório
selecionado, a ref e o commit exato no progresso do build. As substituições são
registradas com a solicitação de build, e o manifesto resultante mantém o repositório
resolvido, o commit exato e qualquer ref obrigatória. O Console desativa as substituições
sem acesso de administrador vigente ou quando um controlador mais antigo não informa
suporte; esses controladores mantêm seu comportamento anterior de seleção de origem.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git; URLs
contendo senhas ou tokens HTTP são rejeitadas antes de registrar a solicitação.

Os downloads do registro usam a própria configuração, autenticação e cliente HTTP do
pnpm. O workspace limpo selecionado fornece `pnpm-workspace.yaml` e `.npmrc`; a
configuração do usuário fornece as credenciais, incluindo comandos `tokenHelper`
restritos ao usuário. Registros por escopo, opções de TLS e de proxy seguem a mesma
precedência da instalação congelada. A verificação de download nunca executa hooks de
ciclo de vida de pacotes nem hooks `.pnpmfile`. Os bytes comprimidos originais precisam
corresponder ao SHA-512 versionado antes que seu conteúdo possa comprovar a identidade do
pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório ou de
objetos do Git, como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de origem recusa
essas substituições porque elas podem alterar qual repositório é inspecionado. O executor
de releases herda as chaves do ambiente vigente. Uma solicitação interna de registro que
exija excluir uma chave é recusada antes de iniciar um worker; um ambiente parcial não é
tratado como um ambiente de processo isolado. Auxiliares de credenciais do Git e a
configuração SSH permanecem disponíveis.

### Compilar a partir de origens locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit selecionado; não é necessário
um serviço de hospedagem de projeto acessível para clonar essas entradas locais. Use um
repositório local do SDK explicitamente quando o commit dele estiver disponível apenas na
máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor ainda cria clones limpos, executa a instalação congelada e os gates declarados
e verifica o conteúdo dos arquivos empacotados. São necessárias dependências preparadas ou
um registro acessível; escolher o Git local não torna pacotes ausentes disponíveis. Para
um build totalmente offline, prepare essas dependências e quaisquer fixtures dos gates
primeiro.

A publicação da origem é uma observação separada, feita em tempo de build. Um repositório
local pode ser uma entrada de build válida sem estar publicado remotamente. Uma falha de
rede ou ancestralidade indisponível significa estado **não verificado**, não evidência de
que um commit não foi publicado. Branches de rastreamento remoto em cache, por si só, não
comprovam publicação. A política `release.requireOnRemote` da stack decide se a publicação
remota confirmada é obrigatória para o deploy. Quando omitida ou definida como `false`, a
publicação não é um pré-requisito; a release ainda precisa atender a todos os outros
requisitos. Um `true` explícito continua sendo exigido, inclusive para produtores
importados. Substituições de origem não pulam gates, verificações de checksum nem essa
política. Esses estados nunca indicam onde uma aplicação está em execução. O uso offline
também exige que as origens selecionadas, as dependências e os gates declarados estejam
disponíveis nesse ambiente.

No Console, **Releases → Compilado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a contagem de pacotes. Use `--json` na CLI para
inspecionar as versões npm registradas e os digests de integridade. Em uma stack remota,
uma release vinda do registro exige um proprietário de execução verificado e um alvo Node
compatível. O SDK da aplicação continua sendo exatamente o grafo empacotado identificado
pelo produtor; ele não precisa compartilhar o commit do SDK do proprietário. Uma
atualização apenas do backend pode deixar um proprietário mais antigo encarregado das
aplicações.

A admissão de release obtém evidências nativas por meio das mesmas credenciais SSH
registradas, verificação de host e endpoint privado do Netron usados na instalação. Ela
não infere compatibilidade a partir da versão pública do daemon nem exige que uma
aplicação use o SDK do controlador. A sonda remota atual de proprietário gerenciado
oferece suporte a instalações Linux com systemd; a instalação local verifica seu
proprietário residente e o executável nativo no host local. Uma alteração no proprietário
ou na concessão do controlador invalida a comprovação. Um proprietário indisponível, um
alvo incompleto ou um daemon acoplado resulta em recusa antes de qualquer migração ou
reinício da aplicação. Corrija a condição informada e repita a verificação da release;
alterar um carimbo de build não comprova compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes do registro, ele confere o commit
exato já fixado pelos seus arquivos empacotados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente do gateway dessa stack. O deploy
preserva os diretórios de build montados por gateways em execução e parados, incluindo
gateways mais antigos que montam um build diretamente. A ausência do link
`current-<project>-<stack>` não identifica outro build: a montagem original continua
protegida contra a limpeza de retenção. Abas de navegador já abertas mantêm acesso aos
seus recursos com hash de conteúdo quando um build mais novo é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates` registra os gates
como não executados; isso não produz uma release verificada adequada para uma stack que
exige esses gates.

Para executar as verificações existentes do workspace como gates de release, declare os
nomes dos scripts no `package.json` do workspace. Por exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando ambos os scripts existirem. Cada um é executado via `pnpm run` em ordem, com um
prazo por gate (`1..1440` minutos inteiros; gates não listados usam o padrão de `120`
minutos e cada `GateOutcome` registra `timeoutMs`). Nomes de gate desconhecidos ou
timeouts fora do intervalo fazem tanto a prévia quanto o build falharem, e o construtor
verifica novamente a política de gates fixada no Git e o corpo dos scripts antes de cada
gate. Um script que falhar ou for interrompido deixa cada gate posterior marcado como
`not-run`. Use uma única definição de gates por workspace. Um projeto que fornece tanto
essa lista (ou `gateTimeoutMinutes`) quanto `scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes do deploy. O manifesto descreve
o que foi compilado; a trilha de auditoria do daemon descreve qual release uma stack
adotou.

## Entenda o que foi compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Uma release é um build armazenado que pode ser implantado
em várias stacks; compilá-la ou baixá-la não inicia nenhuma aplicação.
Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagem de aplicações e alcançabilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente para essa stack |
| Atestação | O que as sondas mediram, em qual stack e em qual horário |
| Snapshot de publicação Git | O resultado de publicação do código-fonte registrado no momento do build; novos builds consultam o origin declarado |

No Console, selecione o projeto e abra **Releases**. **Estado de implantação** lista
as stacks do projeto, a alocação, as contagens de aplicações em execução/configuradas e a última implantação
registrada. A mesma visualização aparece nos detalhes da release e da stack. Links de stack e de release
conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controller,
dentro do filtro de projeto selecionado. Ela não representa a contagem de implantações ativas.
**Carga elevada no host** registra que a média de carga de cinco minutos de um host de build ficou acima da
quantidade de núcleos de CPU quando as verificações terminaram; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas
stacks configuradas com apenas a stack remota em execução. Uma release histórica ao lado de
`test` não comprova que esses processos ainda usam aquele build após atualizações posteriores.
Owners atualizados informam recibos de inicialização verificados: o ID da release, o SHA-256 do manifesto
original, o SHA-256 do artefato, o ID de inicialização e o horário de verificação acompanham cada observação
de processo. O Console exibe **Release de inicialização verificada** somente quando todas as aplicações
observadas em execução têm evidências de inicialização completas e consistentes. Pares ausentes,
owners legados, manifestos conflitantes e releases mistas permanecem explícitos. Um recibo
identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código
já carregado em memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria,
de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma solicitação de inventário
com falha permanece como desconhecido, e não como parado ou vazio. Os recibos de inicialização confiam no nó,
no seu owner de processos e no sistema de arquivos local; eles não são atestações remotas assinadas
contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O owner também informa a `generation` atual da aplicação, de forma independente do
`launchId` do seu recibo. O leitor compartilhado exige que esses valores correspondam quando o
owner fornece uma geração. Isso abrange workers baseados em threads, pools de processos e
aplicações compostas apenas por workers que não possuem um único PID principal; `pid: null` não significa
que essa aplicação tenha parado. A substituição de um processo filho torna o recibo atual inválido.
Para aplicações instaladas, a substituição automática repete a verificação original do executável
e do ambiente do carregador antes de criar o novo processo. Assim que a composição do grupo estabiliza, o
owner verifica novamente a release instalada e confirma apenas os processos filhos exatos e ativos do
supervisor e os workers do pool observados durante toda essa verificação. Um arquivo
alterado, uma admissão com falha, um worker ausente ou uma parada concorrente mantém o motivo
explicitamente como **não reportado**. A reciclagem normal de workers pode, portanto, recuperar um recibo
verificado sem reiniciar a aplicação inteira. Um redimensionamento concluído parcialmente
pode confirmar os membros reais; a prontidão e a quantidade solicitada de workers permanecem
observações separadas.

Uma geração desatualizada ou malformada não pode ser compensada por um PID positivo. Owners mais antigos
sem geração mantêm a leitura baseada em PID; aplicações sem
um PID principal permanecem como **não reportado** até que um owner atualizado possa observar sua inicialização.
Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks
distribuídas, cada réplica física carrega sua própria geração e seu próprio recibo; uma linha agregada
nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as
observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma
release atual não reportada ou histórico/inventário indisponível; `1` significa falha do
comando. O JSON separa `inventory`, `history` e `runningRelease` por stack.
O JSON mais antigo de `list` e `show` mantém `deployedOn` por compatibilidade e identifica
seu significado com `deploymentEvidence: "audit-history"`.

Quando faltarem evidências de inicialização ou uma instalação puder ter sido alterada, use **Inspecionar
arquivos instalados** na linha Estado de implantação da stack, ou `--inspect-installed` na
CLI. Essa é uma operação explícita e somente leitura disponível para visualizadores; ela nunca
é executada durante a consulta periódica de status e nunca reinicia aplicações. O nó vincula sua
leitura a observações recentes do owner sobre o processo, horário de início e ponto de entrada e,
em seguida, calcula o hash dos arquivos empacotados retidos e do bootstrap atual. O controller compara
o SHA-256 do arquivo empacotado **e a contagem de bytes** com todos os manifestos correspondentes do projeto.

O resultado separa uma release base retida das modificações instaladas. Um
bootstrap alterado ou um build de framework informado diferente é marcado como **modificado**. Artefatos
reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos.
Em instalações congeladas, `InstalledArtifactObservation` também pode conter até dois
`retentionPins` (`{ releaseId, manifestSha256 }` provenientes do recibo privado v2,
limpos em `changed-during-inspection`) apenas como dicas positivas de retenção — nunca
como prova de código carregado e nunca como permissão para excluir releases não fixadas.
Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória
carregada não foram comprovados. Observações em disco nunca criam recibos de inicialização.
Arquivos empacotados ausentes, backends de nó não suportados, carimbos de build indisponíveis, erros
de catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma
correspondência falsa. O JSON adiciona uma coleção `installed` separada sem alterar
`runningRelease`; modificações, ambiguidade ou inspeção incompleta também encerram com código `2`.

A inspeção tem limites definidos: uma varredura por nó, no máximo 32 handles de aplicação, oito
arquivos empacotados por instalação, 512 MiB por arquivo empacotado e 2 GiB de entrada de arquivos empacotados por nó.
Os subprocessos de arquivos empacotados têm prazo limite de dez segundos e saída limitada; o trabalho em disco
do nó tem prazo limite de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro
solicitações simultâneas e informa quaisquer nós excluídos pelo limite de tempo. Instalações
maiores ou origens ausentes exigem uma investigação de integridade separada. Nenhum
caminho de arquivo, variável de ambiente ou conteúdo de arquivo empacotado é aceito do visualizador.

O rótulo neutro **Histórico: test** indica uma implantação registrada. **Git:
publicação registrada** significa que o manifesto registrou um resultado positivo de publicação do
código-fonte. **Git: código-fonte não publicado** significa que ele registrou um resultado negativo, incluindo
uma origem explicitamente local. **Git: não verificado** significa que o builder não conseguiu
estabelecer a publicação. Esses rótulos descrevem evidências do código-fonte, e não execução em
localhost, status de envio ao armazenamento de artefatos ou disponibilidade atual de um servidor Git.

Novos builds consultam as branches e tags atuais do origin declarado. Referências remotas
em cache, por si só, não conseguem estabelecer a publicação. Manifestos mais antigos mantêm a observação
mais fraca de rastreamento remoto feita por seu builder; atualizar o Console não
fortalece nem reescreve esses recibos. Faça um novo build para obter a nova observação.
A política de stack `requireOnRemote` existente continua avaliando o resultado
registrado para que uma atualização não anule silenciosamente as releases fixadas ou o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa
esse namespace ao par canônico projeto/stack e escolhe o registro mais recente.
Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum
registro adicional de projeto é necessário.

O ponto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta
`readReleaseDeploymentState`, `stackDeploymentHistory` e
`readSourcePublication` para outros clientes. Ele compõe as APIs existentes de stack e de
auditoria sem provisionar, iniciar, parar ou implantar nada.

## Identidade de dependências {#dependency-identity}

Para desenvolvimento local de SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Sobrescritas relativas `file:` e `link:` são resolvidas a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos empacotados versionados no repositório.

O bundle local transporta pacotes do workspace e sobrescritas locais `file:` de arquivos empacotados.
Ele solicita ao pnpm as sobrescritas efetivas, valida o nome do pacote de cada arquivo empacotado
e registra sua versão e seu SHA-256 em `BUNDLE.json`. O destino instala
exatamente esses mesmos bytes. Um arquivo empacotado ausente ou fora do seu workspace de origem
faz o build falhar, em vez de selecionar silenciosamente o pacote publicado. A cópia é
verificada novamente antes de concluir o bundle; alterar um arquivo empacotado durante o empacotamento
faz o build falhar. O conteúdo dos arquivos empacotados, a configuração de resolução e os lockfiles também
participam do cache de build da aplicação, incluindo substituições com a mesma versão.

Dependências diretas e dependências opcionais usam a mesma sobrescrita que os consumidores
transitivos. Sobrescritas de versão do registry também são mantidas. Binários específicos de plataforma
são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para
o Linux. Após publicar uma dependência no npm, atualize sua versão e seu lockfile,
remova sua sobrescrita local de arquivo empacotado e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência a partir do registry {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o
SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um
tarball disponível para download podem ficar visíveis em momentos diferentes. Baixe pelo nome do
pacote e pela versão exata usando um cache limpo para acionar o mesmo índice de uma
instalação. Se essa leitura retornar `ETARGET` depois que o npm aceitar o upload, mantenha o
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
quanto com o recibo de preparação (o Omnitron 0.4.48 fixa o Xec `0.13.11` e o Kysera
`0.10.8`). Quando todo o lote corresponder, atualize os
manifestos e o lockfile em conjunto. Mantenha qualquer exceção de idade mínima de release
restrita a uma versão exata e verificada do pacote. Execute dois builds a partir de
checkouts limpos separados com o mesmo executável do Node, versão do pnpm e alvo.
Compare o runtime, os arquivos empacotados das aplicações e os ativos estáticos e, em seguida, teste a
admissão dos arquivos empacotados resultantes no runtime de destino. Os registros de releases
ativas continuam se referindo aos seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute
`omnitron --json stack progress <project> [stack]`. Cada inicialização de stack remota
atribui um ID de operação ao provisionamento e à entrega em todos os seus nós.
Expanda **Detalhes da transferência** para copiar esse ID, o timestamp ou a release selecionada.
Duas stacks que compartilham um host e um nome de aplicação têm observações separadas.
O relatório mais recente para cada stack, nó e aplicação é mantido na memória
do controller. Um controller mais antigo pode fornecer relatórios sem identidade de workspace.
O Console mantém esses relatórios por trás de um controle explícito. Use **Auditoria** para inicializações
registradas e **Releases** para evidências de qual artefato um processo carregou.

## Validar checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron.
O builder de releases reproduz esse layout relativo com clones limpos de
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

O planejador rejeita múltiplas raízes de código-fonte externas, destinos fora
do workspace e layouts que escapem do diretório isolado de build. As ferramentas
também devem verificar se os links instalados e os manifestos de pacotes existem.
Dependências publicadas não precisam de um layout com checkout irmão. Não
substitua essa validação por uma contagem permitida de links: adicionar um
módulo do framework não altera se um layout é reproduzível.

Ao verificar um lockfile antecessor com patch durante uma primeira transição de
registro com escopo, `@omnitron-dev/omnitron/source-layout` também exporta
`previousPrismLayout(lockfile, selector, digest)` (exigindo um seletor exato
`'@omnitron-dev/prism@<semver>'` e um digest SHA-256 de 64 caracteres
hexadecimais que corresponda a `patchedDependencies` no lockfile e ao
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
nomeada. Já o sucesso do build por si só não comprova que a aplicação implantada
funciona.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob sua concessão (lease) de implantação. O projeto fornece a implementação das
sondas. O daemon registra os resultados e a proveniência das fontes das sondas.

Para enviar, em vez disso, um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um único modo de entrada: `--on-node` ou `--from`. O daemon verifica a
atualidade da atestação em relação ao histórico de implantações. Uma falha de
sonda registrada continua sendo uma falha; armazenar o resultado não a
transforma em um gate aprovado.

## Transferir releases de um host para outro {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha a credencial no
cofre. Os comandos de transferência usam o repositório de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera o diretório raiz local de releases. `push --repair`
reescreve objetos quando o repositório é detectado como danificado; trata-se de
uma operação explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em hosts diferentes. Use o endpoint HTTPS quando os builders conseguirem acessá-lo diretamente. Para um serviço MinIO associado ao loopback, configure o builder no host de armazenamento com seu endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket privado de encaminhamento para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço de loopback numérico e a porta declarados. Restrinja a chave a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode referenciar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital (fingerprint) do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja cada gravador aos objetos do próprio projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Gerar uma release** para ver o destino configurado. Essa inspeção apenas lê a configuração. Confirme a entrega real publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice no S3. Endpoints de loopback em hosts distintos endereçam serviços separados, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração opcional de SSH ou gravar índices no formato 2 em um bucket compartilhado.

Para um repositório compartilhado, emita credenciais independentes de gravação para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores permissão de PUT e GET condicionais nos objetos do respectivo projeto. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do pacote compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH exclusiva para encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite encaminhamento de socket Unix, encaminhamento reverso, encaminhamento de agente, alocação de X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres dos respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer não assinado nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Reter artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, a limpeza (prune) relata o que seria removido. Via RPC
(`OmnitronRelease.prune`) e no Console em **Releases → Limpeza**, a exclusão
exige o digest `review` hexadecimal de 64 caracteres retornado pela prévia
(`apply: true` legado é rejeitado) e oferece suporte a escopo por projeto. A
limpeza aplicada protege as releases referenciadas pelos registros mais
recentes de implantação e pelas seleções ativas de stack (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e
evidências de workers ou consumidores). Se esse histórico estiver indisponível
ou se uma release registrada não tiver identidade, a limpeza normal aplicada é
recusada. Essa proteção não atesta a identidade atual do processo; retenha
explicitamente artefatos de recuperação e investigue implantações fora de banda
antes da exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

### Descarte de pacotes compactados pós-confirmação {#post-confirmation-archive-retirement}

No repositório de releases padrão e privado do daemon do controlador
(ignorado sempre que `OMNITRON_RELEASES_DIR` estiver definido, houver builds em
execução ou na fila, a auditoria estiver indisponível ou qualquer stack tiver
operações inacabadas, evidências de posicionamento incompletas ou releases de
aplicação não confirmadas), uma nova implantação ou transferência de controle
(handoff) confirmada descarta automaticamente pacotes obsoletos da aplicação
sem referência:

- **Conjuntos protegidos:** mantém os 5 builds completos mais recentes por
  projeto físico (identidade `project` + `omni`), seleções ativas de stack,
  confirmações de inicialização, destinos ativos de implantação e releases de
  rollback, releases de workers/consumidores, cadeias de produtores importadas,
  checkouts com `src/` e transferências `files:job:*` ativas.
- **Liberação de concessão consumida:** libera uma concessão de publicação do
  Files consumida somente após percorrer uma cadeia ininterrupta de
  implantações confirmadas retrocedendo pelo menos duas substituições
  confirmadas (`depth >= 2`, preservando o rollback) e verificar o único job de
  transferência concluído em relação ao inode do diretório físico da release.
- **Desvinculação atômica:** sob o bloqueio de gravação do SQLite, verifica
  novamente a propriedade, renomeia atomicamente `<release>/artifacts` para
  `<release>/.retired-artifacts` e remove apenas pacotes `.tar.gz` verificados.
  O diretório da release, os caminhos de gateway em `statics/`, `manifest.json`
  e os logs de preparação permanecem intactos, as árvores de workers instaladas
  não são tocadas, as releases descartadas deixam de aparecer nas listagens
  implantáveis (`loadRelease` rejeita com `'The release archives have been
  retired'`) e o resultado é auditado como `release.retention.archived` ou
  `release.retention.deferred`.

## Integração com ferramentas do projeto {#project-tool-integration}

Sondas e ferramentas de conta específicas da aplicação pertencem ao repositório
da aplicação. O Omnitron fornece transporte entre nós, coordenação de
implantações e endereços de contêineres.

O ambiente do contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace vem
do nome registrado do projeto, em maiúsculas e com a pontuação substituída por
sublinhados. Os valores usam o prefixo real dos contêineres da stack. Um
projeto chamado `sample`, portanto, recebe `SAMPLE_PG_CONTAINER`, mesmo que
seus contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`. Esse é um
ponto de entrada exclusivo para servidor/CLI: mantenha-o fora de bundles de
navegador e deixe o daemon reter as credenciais de transporte no próprio cofre.
A CLI e os pipelines regulares do Console continuam sendo a interface para
executar e acompanhar implantações.

### Verificar um comprovante de implantação {#deployment-target}

Um Pipeline pode terminar com sucesso após preparar (stage) um build. Para
saber se ele também ativou a aplicação pretendida, verifique separadamente o
destino salvo e o comprovante de execução. Os auxiliares em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o destino e o digest opcional de revisão. Uma execução parametrizada não se qualifica. |
| Houve relato de ativação? | `deploymentConfirmed` exige sucesso da execução e da única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Ele rejeita linhas não relacionadas de controladores mais antigos que
ignoram o escopo. Uma rota salva não concede autoridade. Para o estado atual do
processo, consulte
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Gerar o build de commits fixados do projeto e do runtime |
| `omnitron release list` | Listar artefatos do controlador e histórico de implantações registrado |
| `omnitron release status <project>` | Observar posicionamento da stack, estado do processo e histórico separado de implantações |
| `omnitron release show <id>` | Inspecionar commits, gates e artefatos |
| `omnitron release attest <id>` | Registrar resultados de sondas para uma stack |
| `omnitron release push <id>` | Enviar para o repositório de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar uma release armazenada |
| `omnitron release prune` | Visualizar a prévia ou aplicar a retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Preparar sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela
versão do pacote e pelo digest do artefato. Reinstalar uma versão do pacote não
limpa o diretório atualmente em execução. Reabrir uma publicação remota já
preparada reutiliza os caminhos de aplicação registrados (tanto os campos
principais `directory`/`treeSha256` quanto os do handoff gerenciado
`requestDirectory`/`requestTreeSha256`, além de `installationDigest`) e valida
integralmente o diretório, a conta e o mapa de pares **antes** de extrair ou
alterar qualquer aplicação — recusando qualquer par alterado ou divergência de
diretório em vez de alocar diretórios extras de colisão UUID. Uma falha na
transferência, na validação do arquivo compactado ou na verificação do destino
mantém os arquivos existentes da aplicação intactos. Releases verificadas nunca
instalam pacotes na chegada. O caminho explícito de bundle de desenvolvimento
legado possui verificações separadas de instalação e de engine; ele não serve
como fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as
identidades de produtor e consumidor, o destino exato de execução e o vínculo
com o proprietário físico. A reutilização do recibo de outro proprietário é
recusada mesmo quando os bytes do SDK coincidem. A preparação não avalia nenhum
módulo da aplicação. Uma entrada instalada precisa passar pela verificação do
recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo
ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de
desenvolvimento.

Para cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de inicialização. Se uma preparação falhar, nenhum candidato nesse nó é ativado. Migrações anteriores bem-sucedidas podem já ter feito commit: isso não é uma transação entre os bancos de dados das aplicações. Use alterações de esquema compatíveis com versões anteriores e backups verificados do banco de dados.

A publicação preserva as definições das aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização do host mantendo seus hooks e grava os arquivos privados de inicialização por meio de substituição atômica de arquivo. Um snapshot privado de registro no próprio nó permite restaurar a configuração anterior após uma falha de publicação/registro. Uma publicação com múltiplos arquivos pode ser interrompida; a verificação prévia de atualização do host recusa configurações inconsistentes. A restauração da configuração não prova, por si só, que os processos em execução foram revertidos; inspecione a saúde das aplicações e o resultado da implantação.

### Compilar à frente do checkout em execução {#published-source}

Suponha que um checkout limpo e registrado precise permanecer na revisão A
enquanto sua branch publicada está pronta para a revisão B. Para uma operação
`xec update stack-auto`, coloque um objeto `publishedSource` em `builder` em uma
política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua ref local de branch e o HEAD precisam concordar. |
| `commit` | SHA completo de B, um commit diferente e descendente de A. A ref local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor compila um snapshot limpo a partir da ref de rastreamento verificada,
mantendo o checkout registrado e suas dependências intactos. Qualquer alteração
em qualquer uma das revisões ou no remoto antes do despacho bloqueia a
atualização. Mantenha a mesma política para revisão, preparação, ativação e
reconciliação após uma resposta perdida. Uma alteração posterior na branch não
indica se uma operação despachada chegou a ser executada. Inspecione o recibo
antes de tomar outra decisão.

Este modo exclui `--watch`. Omita `publishedSource` para acompanhar a branch
local. Para um handoff de backend, verifique separadamente quaisquer
[recibos históricos de montagem](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds de emissor e bundles offline {#selective-tests-and-issuer-builds}

- **Prévia e execução seletiva de testes:** visualize quais gates de teste um
  build executaria em uma revisão fixada antes de iniciá-lo:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passar o `--test-scope <digest>` retornado vincula o build exatamente a essa
  seleção; observe que clones rasos sem histórico em `--test-base` não conseguem
  comprovar um conjunto afetado). Projetos que implementam gates seletivos expõem
  `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor
  também podem exigir `release.requiredProducerGates` em
  `StackReleaseRequirements`.
- **Builds de emissor e bundles offline de registro:** delegue o build da release
  a um nó emissor registrado com `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para builds de emissor em Linux x64 sem acesso ao registro online, forneça um
  espelho offline verificado por meio de `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação offline de subárvore web e `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK vendorizado e preparação de rollback:** faça o vendor de uma
  revisão limpa do Omnitron com
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adote-a por meio de
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de alternar uma stack consumidora para uma nova release de SDK do
  registro, prepare seu snapshot de rollback com
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  e, em seguida, inspecione o token preparado resultante com
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` e `--check` são mutuamente exclusivos, e `--previous` exige
  `--registry-artifacts`).

### Pools imutáveis de assets estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando os usuários mantêm abas abertas entre
implantações de frontend, preserve os assets anteriores com hash no pool imutável
de assets do host em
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

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto
SHA-256 do diretório completo. A publicação recusa colisões de URL com bytes
diferentes, registra um manifesto pendente durável para recuperação após falhas
e responde com `404` real e `Cache-Control: no-store` para assets ausentes
(nunca com um fallback HTML de SPA). Scripts de implantação no servidor podem
usar `RemoteDeployer.carryPreviousBuildForward` (com escopo de proprietário),
`immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets`
(`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Preparar um gateway enquanto o site antigo atende ao tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de
Files. A partir de um checkout compilado do controlador com uma política de
aplicação revisada, pare na etapa de preparação para inspecionar o resultado
antes da troca.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original continua no
ar. Uma preparação existente mantém suas entradas originais. Na ativação, a
transição `preserve` verifica a infraestrutura em execução e as árvores de
origem e destino revisadas. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem
oferecer suporte a `--stage-gateway-lua`. Inclua-o junto com
`--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular
`lua/<name>.lua` com permissão `0644` pode mudar na árvore montada. O diretório
precisa permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a
configuração e permite um único reload após a validação. Ele precisa observar
workers substitutos estáveis sob o mesmo processo master. O fencing de
manutenção do gateway usa compare-and-set em Lua no Redis nas chaves de deploy e
de aviso, e tanto as atualizações de host quanto os rollouts de aplicação
verificam `/` e `/api/main/health` (exigindo o JSON `status: "online"` e
rejeitando um fallback HTML de SPA) sob uma mesma geração de gateway e um mesmo
token de sonda. O despacho de rollout de aplicação usa
`OmnitronProject.dispatchReviewedRelease` (vinculando contadores de tentativa de
uso único do controlador para que um despacho interrompido possa ser retomado
uma vez com segurança, exigindo 3 novas observações saudáveis com pelo menos 5
segundos de intervalo e verificando `builder.sdk` e os handles do pool de
workers); implantações Linux não assistidas também podem ser conduzidas por
meio de `pnpm exec xec update deploy <policy>`. Se uma resposta estiver ausente
ou os workers divergirem, preserve ambos os builds, o registro de parada e o
journal do destinatário. Reconcilie a operação antes de realizar outra ação.
Não repita o reload.

Se um upload direto de gateway for recusado antes da publicação, a CLI receptora
encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o journal do destinatário sem
modificar o seletor ativo nem as aplicações em execução. Tanto o controlador
quanto a CLI receptora podem revisar uma única nova tentativa somente de conteúdo
estático:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova
tentativa; o Xec recupera as entradas originais de staging a partir do journal
de preparação. A revisão verifica a requisição original, ambas as árvores de
aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa
(o protocolo 1 verifica o único upload rejeitado intacto, conferindo tamanho e
SHA-256 do arquivo compactado; o protocolo 2 verifica o selo tipado de recusa).
A nova tentativa faz o staging apenas da árvore estática, sem reinstalar
aplicações, alternar o seletor ou recarregar o gateway.

Para uma stack local baseada em working tree com contêineres preservados, consulte
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e
atestar uma alteração local em `lua/*.lua` em relação aos commits Git e aos
arquivos montados ativos. Após uma inicialização a frio em uma stack local
desabilitada sem monitor de infraestrutura ativo, revise primeiro os contêineres
retidos com
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que
marca `coldGateway: true` e exige um `--review <digest>` explícito para
registrar `retainedGatewaySha256`) e, em seguida, execute
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Confirmar o gateway a frio mantém as aplicações paradas (`savedStart: null`,
`launch: "separate-review-required"`) e não autoriza inicialização, atualização
de SDK, backup ou migração de banco de dados.

`omnitron fleet publish-assets` preserva separadamente os assets públicos
imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o
proprietário e os inventários de origem fixados. O recibo informa os arquivos
adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis
para os navegadores durante uma troca.

O protocolo de implantação usa comandos ocultos do destinatário executados com a
conta de serviço registrada, utilizando descritores privados `0600` de arquivo
compactado (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de
identidade do descritor antes da publicação: `omnitron fleet verify-published`
verifica ambas as árvores de aplicação instaladas e a evidência do proprietário,
`omnitron fleet probe-static` verifica a conta de serviço e o diretório privado
de lock, `omnitron fleet receive-static` transmite e valida o arquivo compactado
via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em
modo somente leitura, `omnitron fleet select-static` verifica ou alterna o
seletor direto e `omnitron fleet gateway-operation` lida com uma publicação
aprovada. Execute o fluxo de implantação revisado em vez de chamar esses workers
manualmente. Consulte o
[guia de atualização de host](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem o staging de uma release de
retorno compatível com o mesmo SDK (`xec recovery-handlers`), a verificação de
programas históricos de migração do registro (`reviewRegistryCliRelease`) e a
coordenação de um proprietário de dados PostgreSQL registrado
(`xec migrate-release`), consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em serviço com a configuração que um daemon recém-iniciado carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos fazem a verificação prévia falhar antes de parar o daemon. O executável real do Node de um daemon iniciado via fork é capturado e reutilizado na reinicialização controlada, sem alterar o link global do Node no host. Atualizações via systemd preservam o vínculo de runtime da unidade capturada. As verificações de integridade específicas da aplicação devem passar após a restauração.

Novos nós sem um runtime usam o Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine da aplicação e use um runtime ou uma configuração de supervisor com escopo explícito ao atualizar um host que executa outros softwares.
