---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique os artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Releases e verificação {#releases-and-verification}

O `omnitron release` separa a compilação de um artefato da sua implantação. Uma
release registra o **commit do projeto** e o **commit do Omnitron** usados para
compilar suas aplicações. O build é executado em clones limpos e armazena seus
gates, artefatos e manifesto.

## Desenvolvimento local de SDK e implantações via registry {#local-sdk-development-and-registry-deployments}

[Configure o registry](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao executor de build. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo pnpm e no lockfile
resultante do registry. Com um checkout local do framework, `omnitron sdk init`
prepara um pequeno hook pnpm para o repositório consumidor. Faça commit desse
hook e do seu lockfile atualizado. Interrompa as aplicações da árvore de trabalho
antes de trocar suas dependências instaladas. A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre
os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais e o lock do pnpm para instalações normais, comandos de
teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele
observa alterações no código-fonte, aguarda builds bem-sucedidos e, em seguida,
atualiza as aplicações online afetadas cuja política de observação esteja
habilitada na stack local especificada. Um frontend Vite pode servir os módulos
compilados dos pacotes selecionados pelo seu fluxo normal de HMR. Omita
`--stack` para gerenciar o recarregamento da aplicação por conta própria. Use
`--no-watch` para instalar o perfil separadamente. Retome com
`omnitron sdk dev --stack dev`. A seleção salva persiste, mas o watcher é um
processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção retém primeiro a instalação atual de dependências e as saídas
de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups do banco de dados da aplicação: ela permite que `sdk recover` restaure
exatamente os bytes anteriores do SDK sem um novo build ou outra resolução de
dependências. Coloque o cache em um volume de desenvolvimento com espaço
suficiente para os bytes retidos informados. Um rebuild único explícito ou uma
inicialização revisada também retém uma cópia de recuperação quando a seleção já
está ativa. Um acerto de cache do Turbo ainda pode substituir arquivos no
diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK informa o nome da
próxima fase e apresenta a duração da fase concluída junto ao tempo total
decorrido. O inventário mede os arquivos selecionados. A retenção os copia e
verifica as cópias. A verificação confere novamente os arquivos originais e
salva a prova de recuperação. A contagem em MiB informada abrange as
dependências e as saídas geradas.

Leituras de arquivo, verificações de entrada, cálculo de hash de recibos,
verificação de arquivos empacotados e cópias independentes são executados com
concorrência limitada (cópias paralelas de árvores irmãs em vias compartilhadas,
cálculo de hash cancelável em worker threads para árvores não triviais e um
orçamento compartilhado de descritores de arquivo durante a verificação dos
arquivos empacotados instalados do framework). As linhas de progresso informam
arquivos regulares concluídos, links simbólicos e MiB lógicos no máximo uma vez
a cada 2 segundos durante `retain` e uma vez em `verify` (cobrindo bytes lógicos,
incluindo candidatos de cache descartados e arquivos clonados, e não o uso físico
em disco). A prova registra conteúdo, modos e links simbólicos em ordem
determinística. Se a cópia falhar, todos os gravadores ativos concluem antes da
remoção do diretório privado de staging. A recuperação recusa edições externas ou
uma gravação interrompida cuja propriedade não possa ser estabelecida.
Interrompa os consumidores do código-fonte antes da recuperação; um tempo limite
atingido não é prova de que um gravador antigo tenha parado.

Para uma stack da árvore de trabalho interrompida intencionalmente, confirme
primeiro que sua última parada manteve a infraestrutura. Obtenha uma nova
revisão de inicialização sobre esse estado interrompido e, em seguida, forneça o
digest ao watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O watcher compila o SDK e solicita uma única inicialização para essa parada. As
primeiras gerações de aplicação confirmadas estabelecem os recibos do SDK. Se a
resposta for perdida, inspecione o estado informado antes de tentar novamente.
As aplicações que gerenciam seu próprio HMR (`watch: false`) são informadas
separadamente. Adicione `--no-watch` para uma única inicialização revisada.

O comando `omnitron --json sdk status` informa a origem ativa e a contagem de
importações verificadas. Adicione `--explain` para um diagnóstico offline que
compara metadados locais do registry, revisão/árvore do checkout,
lockfile/entradas, versões resolvidas do SDK e `previous.identity`
(identificando recibos mais antigos do macOS como `device-changed-without-uuid`
— novos recibos do macOS vinculam UUID do volume APFS + inode para que
remontagens continuem verificáveis, e `verifyPreparedRegistryInputs` oferece
suporte à migração a partir de recibos mais antigos baseados em número de
dispositivo) sem contatar o responsável pela execução
(`admission: "not-checked"`). Adicione `--stack dev` para verificar os recibos
existentes em relação às gerações atuais do responsável, incluindo cadeias de
atualizações de runtime `local-sync` aceitas e verificadas por meio da linha de
base somente leitura `registrySdk` registrada durante a preparação revisada do
runtime local (que resolve um limite `registeredPath` vinculado para seu `root`
físico e nunca modifica recibos de instalação nem autoriza seleção ou
recuperação do SDK). Para confirmar uma nova inicialização `preserve` (ou uma
alteração limitada aos `staticCheckoutFiles` declarados) em um SDK de registry
aceito e inalterado, sem tocar em outras stacks, execute
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(ou `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Ao inspecionar projetos locais pares que fixam uma versão diferente do pnpm
durante `sdk registry --prepare/--check/--review`, defina
`OMNITRON_SDK_INSPECTION_PNPM` como um caminho absoluto para o executável do
pnpm. Consulte
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Depois de interromper as aplicações que usam o SDK de desenvolvimento, escolha o
comando que corresponde à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile congelado do registry. |
| Arquivos empacotados de SDK com commit | `omnitron sdk vendored` | Os blobs Git dos arquivos empacotados, os hashes do lockfile, os arquivos de pacote instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como
`"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para
uma release vendored, forneça a revisão completa do framework com `--omni-commit`
e o repositório de origem para reprodução. O builder verifica os arquivos
empacotados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca
de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e, em seguida,
aplica as declarações do arquivo de ecossistema com precedência em caso de
colisão de nomes. A seleção de artefatos, os programas de migração de banco de
dados e os arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de
stack inválido interrompe o build.

Registre o diretório que contém a configuração do ecossistema. O builder clona o
repositório inteiro no commit selecionado e lê essa configuração a partir do
caminho registrado. Começando dali, ele encontra o `pnpm-lock.yaml` com commit
mais próximo até a raiz do repositório. O diretório desse lockfile é responsável
pela instalação de dependências, pelos builds do workspace e pelos gates. Uma
configuração aninhada pode compartilhar o lockfile do monorepo. O manifesto
registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como dependência de runtime de toda aplicação de
bootstrap. Durante o empacotamento, o builder resolve seu ponto de entrada
público dentro do grafo instalado da aplicação. Uma dependência de Titan
fornecida apenas por um workspace pai falha nessa verificação antes que um
arquivo empacotado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles
versionados e seu gerenciador de pacotes fixado. O carimbo de data/hora de build
em um pacote limpo do framework é a hora do commit; o registro da release
informa quando o build realmente foi executado. Uma exportação de código-fonte
sem metadados do Git pode fornecer `SOURCE_DATE_EPOCH` em segundos Unix inteiros
para o carimbo de build. A CI compara o SHA-256 de dois arquivos compilados e
empacotados de forma independente e verifica que alterar o conteúdo de um arquivo
ou a permissão de execução altera o hash.

Hashes iguais de arquivos empacotados identificam os bytes entregues. Eles não
identificam, por si sós, um processo em execução, nem provam que dependências
nativas compiladas para macOS serão executadas no Linux. Use o recibo de
inicialização e o runtime do destino ao verificar uma stack.

### Escolha o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a limpeza
usam o mesmo `OMNITRON_RELEASES_DIR`. Sem ele, as releases ficam em
`$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa
variável tanto no ambiente do controlador quanto no da CLI para colocar
checkouts de código-fonte, dependências de build instaladas, logs e artefatos em
um disco dedicado.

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
privado exclusivo sob o diretório temporário raiz do sistema operacional
(`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe
esse diretório privado; a conclusão normal, a falha e o cancelamento o removem.
O encerramento abrupto do processo de build pode deixar dados temporários para
trás. Mantenha o caminho do diretório temporário raiz curto quando testes criarem
sockets Unix. `--keep-source` mantém os checkouts de código-fonte, mas não os
arquivos temporários.

A seleção de armazenamento pertence ao host. Substituições de ambiente por build
não podem alterar esses caminhos. Alterar o diretório não migra um catálogo
existente: preserve seus artefatos e registros, e coordene qualquer realocação
com builds e implantações ativos. Um controlador em execução deve receber a
mesma configuração por meio de sua ativação normal e revisada.

### Qualificar uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão alvo do Node e a versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um link simbólico para todo o `node_modules` de outro checkout também reaproveita o estado e os links do workspace desse outro checkout; lockfiles idênticos, por si só, não fazem com que isso represente a instalação deste checkout. Em vez disso, compartilhe o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure) do gerenciador de pacotes. Em um checkout recém-criado, execute normalmente as verificações declaradas do projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os pacotes necessários. A ausência de qualquer pacote representa uma falha de pré-requisito. Mantenha intactos o lockfile, as verificações de integridade dos pacotes comprimidos e os scripts de build permitidos. Executar diretamente um binário de teste subjacente pode ajudar a diagnosticar uma falha, mas não comprova que o ponto de entrada normal do gerenciador de pacotes tenha passado. Dependências nativas devem corresponder ao Node, ao sistema operacional e à arquitetura selecionados.

As verificações na cópia de trabalho cobrem os arquivos presentes durante aquela execução. Para uma release, faça commit do código-fonte desejado e use o builder existente. Ele cria clones novos, instala a partir do lockfile congelado e registra os gates e artefatos declarados. Para pacotes comprimidos de framework incorporados ao repositório (vendored), forneça a revisão completa do código-fonte e um repositório local que a contenha; o builder reproduz e verifica os bytes deles. A reprodução executa o `pnpm run build` declarado pelo framework, incluindo quaisquer etapas auxiliares de geração ou declaração, com a leitura do cache do Turbo desabilitada. Ela não o substitui por uma lista parcial de tarefas. O resultado deve corresponder ao SHA-512 de cada pacote comprimido presente no commit antes da instalação da aplicação ou da execução dos gates. Um repositório Git local é uma origem suportada e não exige push.

Os builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile do workspace. Para um SDK histórico, mantenha as ferramentas de build exigidas por aquela revisão no `PATH` do builder isolado. Se os scripts de build chamarem `npx`, inclua a CLI do npm fornecida com a distribuição do Node.js fixada. Execute o build declarado pelo pacote na mesma imagem, com o mesmo `PATH` e a mesma política de rede, antes de qualificar a release completa. O recibo do build completo identifica os artefatos resultantes.

Um diretório isolado do controlador mantém os registros e a saída de qualificação fora do registro de um controlador em execução. Crie um diretório novo para a tentativa, mantenha o daemon dele parado e use o mesmo diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em um monorepo. Declare os gates por meio de `omnitron.release.gates` no `package.json` do workspace ou em seu `scripts/gates.mjs` existente (que precisa ser um blob Git regular no commit fixado), nunca em ambos. O campo opcional `omnitron.release.gateTimeoutMinutes` mapeia os nomes declarados em `omnitron.release.gates` para prazos em minutos inteiros (`1..1440`, padrão de `120` minutos, registrados em cada `GateOutcome.timeoutMs`). O builder verifica os nomes dos gates do `package.json`, os timeouts, as entradas Git de `omnitronEsbuildRecovery` e os corpos dos scripts — além da presença e do tipo de `scripts/gates.mjs` — em relação ao commit Git fixado após a instalação e antes de **cada** script de gate, para que hooks de ciclo de vida não possam alterar a política de gates após o checkout. Sem nenhum dos dois, o manifesto registra `not-run`; um artefato não comprova que os testes passaram. `OMNITRON_HOME` isola o estado do controlador, não bancos de dados de teste, portas de aplicação ou serviços externos. Configure esses recursos separadamente para as verificações do projeto.

### Manter a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a partir do seu lockfile congelado. O reaproveitamento de builds calcula o hash das regras efetivas de override do pnpm, da ordem delas e do conteúdo dos pacotes comprimidos de override local. Arquivos qualificados por versão, aliases, seletores específicos de pacote pai e remoções de dependência participam, portanto, da mesma identidade de build sem serem convertidos para as regras de outro gerenciador de pacotes. Modificar os bytes de um pacote comprimido no mesmo caminho impede o reaproveitamento; já um checkout idêntico em outro diretório provisório continua reaproveitável. Pacotes comprimidos de override local precisam permanecer dentro do workspace selecionado e preservar seus bytes verificados.

Um bundle de código-fonte instalável via npm é um resultado diferente. As formas de override suportadas nele são mais restritas. Em particular, o `parent>child` do pnpm direciona apenas um filho imediato, enquanto um override aninhado do npm também afeta descendentes mais profundos. O Omnitron recusa uma conversão não suportada em vez de ampliar o efeito dela. Pacotes comprimidos locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado e verificado para o destino selecionado. Não flexibiliza as verificações de admissão do código-fonte, do lockfile, dos pacotes comprimidos ou do runtime. Consulte a [semântica nativa de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides) e a [semântica de overrides em bundles do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Manter a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório passam a compor a proveniência pública do build na CLI, no Console e nos manifestos exportados. Use um auxiliar de credenciais do Git ou um agente SSH para autenticação. Os builds de release rejeitam URLs remotas que contenham informações de usuário HTTP, senhas, parâmetros de consulta ou fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH comuns e caminhos locais de repositório continuam suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto inválido**, com um motivo seguro de recusa; ele não é apresentado como um build inacabado. O catálogo retém os metadados brutos dele, incluindo manifestos do produtor incorporados. A admissão verifica as mesmas identidades sem alterar os bytes fixados delas. Restaure um manifesto original verificado ou crie uma nova release com um remoto sem credenciais; editar um manifesto selecionado invalida o digest dele.

### Operações independentes por projeto {#independent-project-operations}

A equipe de um projeto pode enviar um build ao controlador pela CLI ou por **Releases → Build** no Console. Ambos enviam a solicitação para o mesmo serviço Netron. O ID do job retornado identifica o trabalho entre diferentes clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte à publicação. A caixa de diálogo de build no Console lê as mesmas capacidades e respeita controladores mais antigos que possuem apenas um builder exclusivo. Projetos diferentes podem executar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um builder com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância para adequar o limite à capacidade de CPU, memória, disco e serviços de teste. Outros projetos aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou da execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global exibe os jobs ativos entre todos os projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar o progresso dele. Overrides de variáveis de ambiente exigem acesso de administrador. O histórico de jobs mantém os nomes das variáveis de ambiente e omite os valores delas. Após a reinicialização de um controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implantar uma release qualificada {#deploy-a-qualified-release}

Faça o build em uma máquina compatível com o destino de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada `release build` em primeiro plano dá suporte a builders isolados de CI sem um controlador funcional. Um armazenamento de releases compartilhado e compatível com S3 transporta releases qualificadas entre um builder e um controlador. O índice é publicado depois que todos os bytes chegam. Os escritores atuais endereçam cada payload por SHA-256 e confirmam um índice no formato 2 usando um PUT condicional no S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas em relação ao índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam em um armazenamento compartilhado ou baixam dele antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar o conteúdo dele ou emitir um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam a seleção local delas. O endpoint S3 precisa oferecer suporte a PUTs condicionais e ETags fortes.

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

**Releases → Gerar build de uma release** oferece a opção **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates passam e os artefatos solicitados são compilados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um builder isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Implantar** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID exato de release. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão no destino. A preparação também prepara os pacotes comprimidos instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um `stack start --release` explícito pode fazer a busca diretamente no armazenamento configurado. A retomada automática usa a seleção instalada.

Durante a inicialização, a CLI interativa e o Console exibem observações atualizadas dos nós e das aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo permite abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não encerram a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão das aplicações. O rollback utiliza a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de implantação protegem recursos diferentes. Em nós disjuntos, os projetos são implantados de forma independente. Implantações imutáveis aguardam até cinco minutos por um escritor identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. O valor zero reporta a contenção imediatamente. `stack progress` e a visualização de implantação do Console exibem o nó ocupado e a stack que detém o lease. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino precisam estar acessíveis para adquirir seus leases em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecionar a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não
contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 obtidos do fechamento empacotado real.
O construtor usa a mesma propriedade de banco de dados e as mesmas
substituições de stack que a implantação. Com `--for <stack>`, ele registra as
declarações dessa stack. Sem uma stack selecionada, ele combina as stacks
configuradas e recusa vínculos conflitantes. Ele verifica arquivos físicos e
bytes de código-fonte registrados em commit sem avaliar código da aplicação ou
de migrações.

A proveniência de programas não comprova quais migrações foram executadas em
um banco de dados, nem inventaria todos os arquivos de origem importados. Um
registro pode mudar ao adicionar uma migração; sua impressão digital é
separada do mapa imutável de arquivos de migração. O executor compartilhado
Kysera continua responsável por comparar o conteúdo das migrações aplicadas com
o histórico do banco de dados. Aplicações importadas mantêm os registros do
produtor. Registros ausentes em um artefato mais antigo significam
**desconhecido**, e um mapa vazio de arquivos de migração não comprova a
ausência de programas de migração.

### Inspecionar um arquivo de release sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando
ferramentas precisarem inspecionar módulos compilados, binários nativos ou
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
forma independente do repositório inspecionado. O resultado inclui o artefato
consumidor, seu produtor e alvo originais, o fechamento verificado e o tamanho
e SHA-256 de cada arquivo solicitado. O repositório padrão pode ser substituído
com `releasesRoot`.

A inspeção reutiliza o carregamento da release, a extração limitada e a
verificação completa do fechamento. Ela aceita um alvo diferente da máquina de
inspeção e nunca importa código da aplicação, inicia um proprietário nem
registra uma instalação. Os arquivos solicitados devem ser membros físicos
regulares. O cálculo de hash é feito em streaming; `includeContents` permite
incluir até 4 MiB por arquivo e 16 MiB por solicitação. Pode haver até 64
arquivos solicitados, além da entrada de inicialização. Cópias de trabalho
privadas são removidas em caso de sucesso ou falha. Os limites de recursos
existentes do verificador de árvore completa continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão
de implantação, aprovação em gates de release, comportamento da aplicação ou
segurança de migrações. Um arquivo empacotado legado sem entrada de
inicialização compilada, fechamento ou alvo registrado é recusado. O
carregador compartilhado verifica todos os arquivos empacotados da release
selecionada; portanto, um artefato irmão ausente ou corrompido também recusa
a inspeção.

### Corresponder ao alvo de execução {#match-the-execution-target}

Um arquivo empacotado verificado da aplicação contém seu código compilado,
dependências de produção, pacotes opcionais instalados e dependências peer
resolvidas. Compile-o com o sistema operacional, a arquitetura, o binário do
Node e a libc de destino. `omnitron release show <release>` e
**Releases → Compilado com** exibem o alvo. Manifestos mais antigos exibem
*Alvo não registrado*. A saída JSON também inclui o digest do executável do
Node.

A aplicação é proprietária do seu SDK completo e do adaptador de bootstrap. As
instalações locais e remotas preservam o mesmo grafo de dependências
empacotado: os bytes dos pacotes, as dependências peer, as dependências
opcionais e as identidades de módulo permanecem os mesmos admitidos pela
compilação. Um proprietário atualizado de forma independente fornece a
supervisão de processos e o executável exato do Node; ele não substitui os
pacotes Titan ou Omnitron da aplicação. O commit do SDK da aplicação e o
commit do proprietário são identidades separadas e podem divergir.

Ambos os caminhos usam a mesma extração limitada e a mesma verificação de
fechamento. Antes da execução, eles verificam o digest e o tamanho do arquivo
empacotado, a entrada de inicialização compilada, o grafo privado de pacotes,
o payload completo, o alvo e as opções permitidas do Node. A entrega verificada
ocorre offline, sem instalar dependências nem revincular o grafo. Qualquer
divergência recusa a operação informando a causa; recompile para o alvo
necessário ou corrija a entrada declarada em vez de modificar um arquivo de
release instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada
do proprietário. Ela verifica o supervisor registrado, o processo ativo, o
runtime selado e o protocolo privado de execução residente Netron 1. A sonda
mede o alvo com o executável real do Node do proprietário, de forma
independente do controlador e do shell de login SSH. A admissão compara
plataforma, arquitetura, versão do Node, ABI nativa, SHA-256 do executável e
libc em relação ao produtor de cada artefato. Um commit de framework
correspondente não pode substituir essa evidência; commits de framework
diferentes são válidos.

O backend receptor fornece o extrator a partir do seu runtime atestado; o
proprietário fornece o vínculo de execução. O ID do proprietário, o PID e a
época do controlador são verificados antes da entrega, do registro e da
inicialização. Um protocolo desconhecido, um daemon acoplado ou uma concessão
alterada recusa a operação. Essas verificações preservam os requisitos
existentes de função e de isolamento do destinatário (recipient fencing); elas
não constituem uma transação entre nós. Um proprietário mais antigo pode
executar o próprio SDK compatível da sua aplicação sem reivindicar recursos
mais recentes de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo empacotado. Caminhos de módulo,
carregadores e pré-carregamentos adicionais não podem ser atestados. Após a
inicialização, o proprietário verifica o ponto de entrada da aplicação, o
runtime e a árvore de arquivos instalada. O recibo de inicialização permite
que a CLI e o Console diferenciem o histórico de entrega da release que um
processo está realmente executando.

### Interpretar uma inicialização remota após perda de resposta {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a saúde da aplicação antes de repetir uma inicialização.

O controlador pode ler o diagnóstico delimitado do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo limite esgotado, uma conexão perdida com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações pendentes forem as primeiras sondas de saúde do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout de
desenvolvimento. Sua release selecionada identifica o arquivo de release e o
manifesto usados em inicializações futuras. A configuração do projeto
registrado continua fornecendo seus diretórios de trabalho, ambiente, locais
de dados e infraestrutura. Uma stack que nunca selecionou uma release continua
sendo iniciada a partir da sua árvore de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração distribuídos participam da verificação. Tanto um
link simbólico utilizado quanto seu destino resolvido participam: alterar apenas
o link não pode selecionar silenciosamente outra configuração com bytes atuais
idênticos. Todo link utilizado deve ser rastreado, incluindo links em caminhos
de diretório; seu destino resolvido deve permanecer dentro do mesmo repositório
e não pode ser uma entrada de código-fonte ignorada. As mesmas regras cobrem
links usados por arquivos de configuração distribuídos. Links não rastreados
ou que escapam do repositório, destinos ignorados, código importado de fora do
repositório e código-fonte dentro de um submódulo Git sem vínculo verificado
próprio recusam a admissão.

Um erro no inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos comuns de runtime
ignorados, como segredos locais da máquina lidos explicitamente pela
configuração, permanecem como entradas de runtime cujos bytes não são
verificados em relação ao commit da release. Essa exceção não torna
admissíveis código importado ignorado nem o destino ignorado de um link
simbólico utilizado. Um recibo de origem não atesta todo arquivo ou serviço
externo que um código de configuração confiável possa ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de uma entrada empacotada e de um grafo completo de dependências de
   produção. Aplicações de bootstrap devem resolver seu próprio adaptador
   compatível de Titan e Omnitron. Por padrão, o bootstrap empacotado é
   `dist/bootstrap.js`. Defina `releaseEntry` na aplicação para selecionar
   outro arquivo JavaScript compilado dentro do seu pacote.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos de release e os posiciona em um diretório
   privado. Ela pode ser executada enquanto a stack atende tráfego. Uma
   preparação bem-sucedida pode informar `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Os arquivos estão prontos, mas as aplicações ativas
   ainda usam o código anterior.
   Para uma stack local de propriedade independente,
   `declarations: "refresh-required"` significa que o controlador precisa das
   declarações dessa candidata específica antes de poder revisar a preservação.
   Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual continua atendendo. Inspecione quaisquer falhas de captura
   por aplicação. Verifique a admissão novamente e execute
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   para revisar os recursos reais antes de agendar a parada. Um posicionamento
   que exige parada continuará informando esse estado.
3. Registre a seleção atual obtida com
   `omnitron --json stack status <project> <stack>` e combine uma janela de
   manutenção para a aplicação. Para manter bancos de dados e outros contêineres
   da stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso para as
   aplicações, desativa a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme todos os recibos de parada
   antes de prosseguir. Omita `--keep-infrastructure` apenas quando o plano
   revisado incluir a remoção de contêineres. Mantenha a release anterior ou a
   árvore de trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`.
   Verifique a prontidão da aplicação e as verificações de saúde específicas da
   origem. Uma inicialização subsequente simples, incluindo a recuperação do
   controlador, seleciona o mesmo manifesto. Recarregamentos de projeto
   preservam a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações isoladas (fenced) enquanto suas definições
mudam. Se o proprietário perder uma confirmação durante a troca, inspecione a
stack antes de emitir uma inicialização explícita para concluir a operação.
Conteúdo de release alterado ou ausente bloqueia a inicialização.

Antes de testar a recuperação de falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação invalida o certificado anterior. Uma falha antes do
próximo certificado deixa o proprietário residente atendendo suas aplicações e
o supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme se as aplicações afetadas foram paradas e execute o
mesmo comando de inicialização com o ID da release anterior. Se a origem
original era a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos recebidos durante a indisponibilidade precisam de seu próprio plano de
compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no
macOS ou Linux e o digest do executável do Node registrado no momento da
compilação. Uma alocação pertencente a outro controlador obtém sua release
desse controlador. Um gateway local que serve um diretório estático mutável da
árvore de trabalho não pode usar essa seleção de release. Uma aplicação que
depende de um script ou link simbólico fora do arquivo empacotado precisa
empacotar essa dependência antes de poder ser fixada.

### Alterando as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use o mesmo fluxo de preparação de release, parada revisada e inicialização explícita quando uma stack local adicionar ou remover aplicações. Uma stack de desenvolvimento sem release fixada usa o mesmo contrato do proprietário com sua configuração registrada. O proprietário precisa anunciar `stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a admissão de release do Console mostram quais registros mantidos serão desativados. Um proprietário mais antigo informa a necessidade de atualização do proprietário antes que a release selecionada mude.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a nova configuração e a nova release, incluindo os arquivos compactados completos do produtor para quaisquer aplicações importadas. O hash do script de um worker compartilhado, por si só, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário mantido inclui aplicações que já foram removidas da configuração de destino. Use `--keep-infrastructure` quando os bancos de dados e outros contêineres precisarem permanecer ativos.
3. Inicie a nova release explicitamente. O proprietário verifica as gerações paradas exatas, descarta observadores de código-fonte obsoletos, atualiza as definições mantidas e desativa os registros fora do grafo de destino. Em seguida, ele admite a inicialização normal ordenada por dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma interrupção do controlador, inspecione o estado real do proprietário e tente novamente, de forma explícita, a inicialização selecionada. A recuperação a frio lê a mesma seleção no SQLite. O boot e a retomada automática nunca removem aplicações mantidas por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e selecione explicitamente a release anterior. Os registros desativados anteriormente são criados a partir daqueles artefatos originais selados. Um plano desatualizado, um encerramento de processo não confirmado, uma operação inacabada ou uma falha em gravação durável bloqueia a transição; nada disso é tratado como uma remoção bem-sucedida.

Para expansões reversíveis de uma única aplicação em um destinatário que anuncie `stoppedStackReconciliation`, `omnitron stack check-release` e `omnitron stack start` aceitam `--infrastructure preserve --add-application <name>` (para uma aplicação independente sem dependências de inicialização nem migrações) e `--return-expansion <digest>` (com `--deployment-review`) para reverter a expansão de forma limpa.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços compartilhados mantém seu grafo selado do produtor. Dividir uma stack mista existente ainda exige uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não oferece parada pública persistente nem seleção de código-fonte por aplicação, e não torna segura a troca de toda a stack sem revisar os serviços compartilhados afetados.

### Modo de desenvolvimento e release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release selecionada. Um host local, um checkout de projeto usado como `cwd` e `watch: true` não significam que o código em execução venha desse checkout. Inspecione a identidade de release observada e o ponto de entrada de cada aplicação. Um servidor web estático empacotado não executa o Vite nem fornece HMR; editar o checkout não atualiza esse servidor.

A seleção persistente atual aplica-se a **toda a stack**. `stack start --working-tree` altera as execuções futuras de todas as aplicações da stack e exige uma parada revisada dela. `project reread` preserva a release selecionada. Atualmente não existe uma alternância durável por aplicação entre código da árvore de trabalho e código de release. Não substitua um payload instalado nem redefina uma entrada do proprietário de forma privada para simular isso: essa prática ignora a seleção e pode ser perdida na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida na inicialização, na releitura e no diagnóstico, junto com uma transição do proprietário restrita às aplicações selecionadas. Ela precisa preservar as demais identidades de processo, sobreviver a uma interrupção do controlador e manter a origem anterior para rollback. Até que esse contrato seja implementado e qualificado, uma stack que contenha serviços científicos compartilhados ou de produção não deve ser colocada em modo de desenvolvimento como correção para o frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação proveniente de uma release produtora compilada de forma independente. A release produtora já precisa existir no armazenamento de releases do controlador. Obtenha o ID dela e o `manifestSha256` exato com `omnitron --json release show <release-id>`; o Console mostra o mesmo digest em **Releases → Compilado com → SHA-256 do manifesto**. Registre ambos os valores na configuração do consumidor:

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

Compile o consumidor por meio do comando comum `omnitron release build`. Ele verifica os gates do produtor, o tamanho e o digest do arquivo compactado, o ponto de entrada congelado, a origem do pacote e o destino de execução. Um arquivo compactado antigo sem esses registros não pode ser importado. Um alias no consumidor altera o nome da aplicação na stack dele; isso não recompila o arquivo compactado nem substitui o SDK do produtor. O consumidor carrega os bytes exatos do manifesto do produtor e o arquivo compactado correspondente, permanecendo autocontido caso a release produtora independente seja removida posteriormente do armazenamento. Importações aninhadas preservam cada referência de produtor e seus resultados de gate independentes.

Em **Releases → Artefatos**, expanda a origem de uma aplicação para ver o repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de manifestos. As saídas em texto e JSON da CLI mostram a mesma origem por aplicação. Os campos de origem de nível superior do consumidor continuam descrevendo a própria compilação. Esses são insumos de compilação registrados; as observações da execução atual permanecem em **Estado de implantação**.

Atualmente, as aplicações importadas usam instalação **local** verificada de release. Prepare e selecione a release consumidora conforme descrito acima. O executável do Node, a ABI e a plataforma do produtor precisam corresponder ao proprietário de execução local, e seu próprio adaptador e dependências devem permanecer dentro do arquivo compactado. O diretório de trabalho padrão é o pacote instalado. Um `cwd` explícito pode apontar para dados mutáveis externos, mas não pode reintroduzir código de execução nem dependências de um checkout de desenvolvimento. Uma entrada `releaseFrom` não pode sobrescrever `bootstrap`, `script`, `releaseEntry` ou `releaseRoot`, nem habilitar um watcher.

A preparação verifica o código sem executar o bootstrap do produtor. Os detalhes de pré-requisitos e topologia permanecem desconhecidos até que a declaração fique disponível por meio do ciclo de vida normal da aplicação; uma importação não resolvida é informada explicitamente. Ao substituir uma release selecionada, as verificações de migração comparam o pacote produtor real e seus arquivos de migração existentes. A ausência de proveniência anterior ou alterações em migrações já aplicadas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer alteração de provisionamento ou registro. Ela exige declarações de implantação capturadas pelo produtor e um proprietário remoto compatível; uma importação local não concede essas capacidades. Proprietários locais mais antigos podem executar o pacote verificado sem informar um recibo de inicialização. A release selecionada e os arquivos inspecionados continuam sendo evidências úteis, mas nenhum dos dois é apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisar de arquivos distribuídos no artefato de uma aplicação. Por exemplo, um gateway pode servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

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

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir os arquivos e a stack não dever iniciar nenhum processo web. O construtor de releases inclui o artefato referenciado, verifica a declaração de montagem e registra quaisquer programas de migração declarados. A compilação da primeira release consumidora não exige uma stack em execução nem uma instalação existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release consumidora. O Omnitron verifica o payload instalado e monta o diretório em modo somente leitura em `target`. O diagnóstico da stack na CLI e no Console identifica a aplicação, o serviço e o destino que ainda aguardam seleção. A topologia pode exibir o serviço declarado antes que o artefato dele seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público `@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes admitidos na inicialização. O bootstrap normal do Omnitron fornece `RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes da inicialização dos provedores eager. Isso não adiciona uma dependência do Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | O ponto de entrada compilado, o payload instalado, a vinculação do SDK, o executável do Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto com a nova saída. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam `RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto indisponível. Processos filhos verificados do bootstrap devem carregar módulos compilados da mesma instalação verificada. O desenvolvimento na árvore de trabalho mantém o caminho comum de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados preservam a release, o manifesto, o arquivo compactado, o commit do projeto e o commit do SDK do produtor original. O consumidor registra separadamente a release selecionada e o alias da aplicação. A preparação local e a geração de recibos remotos usam o mesmo mapeamento de origem. Quando um proprietário compatível verifica uma vinculação de consumidor, a CLI e o Console agrupam as aplicações sob essa release selecionada e preservam cada produtor original nas evidências expandidas. Portanto, produtores diferentes dentro de uma mesma release consumidora não são confundidos com implantações conflitantes. Evidências de consumidor ausentes ou malformadas nunca se tornam uma seleção confirmada; recibos de inicialização legados mantêm seu significado original. Importações remotas continuam sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na inicialização não é um recibo de inicialização do proprietário de processo nem uma verificação contínua da memória em execução. Um proprietário mais antigo pode executar a aplicação enquanto a identidade de inicialização dela permanece sem relato. O SDK da aplicação não pode adicionar capacidades de proprietário sem suporte.

Para um script compilado independente, chame `verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho. Isso verifica o ponto de entrada real do script; variáveis de ambiente, o Git HEAD de um checkout de código-fonte e a versão de um pacote não são substitutos. DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem importar APIs de sistema de arquivos ou de processo. O parsing verifica os seis campos de identidade; ele não admite um artefato nem prova que o chamador forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto antes de abrir um stream externo e preserve a identidade dessa sessão durante o processamento subsequente. Não rotule novamente registros históricos nem mensagens de outro produtor com o runtime do agregador atual. Mantenha explícita a ausência de evidências históricas.

### Empacotar uma release específica do projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando um projeto adicionar seu próprio manifesto assinado ou artefatos nativos. Preencha um novo diretório de staging com os arquivos aprovados e, em seguida, gere os hashes antes de adicionar o manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivos compactados também oferece suporte a links relativos internos para grafos de dependências, ordena as entradas, preserva os bits de execução e remove os timestamps do sistema de arquivos. A criação exclusiva protege uma release existente quando dois construtores terminam ao mesmo tempo.

## Build e inspeção {#build-and-inspect}

Registre o projeto e faça o commit do `pnpm-lock.yaml`. O commit selecionado do
projeto define como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importer do workspace.
  O controlador resolve a configuração de registro do projeto, confere os pacotes
  originais em relação aos digests SHA-512 do lockfile, verifica o commit de origem
  em comum e verifica os arquivos dos pacotes instalados. Um checkout paralelo do Omnitron é
  desnecessário. Os pacotes compactados precisam conter um `gitHead` completo; pacotes mais antigos sem
  essa evidência não conseguem estabelecer o commit do framework. As credenciais do registro
  pertencem à configuração do gerenciador de pacotes, não ao manifesto da release.
- **Pacotes do framework versionados.** Um workspace pode fixar tarballs locais do framework
  no Git. Forneça o commit de origem exato com `--omni-commit <sha>`.
  O construtor de releases faz o build desse commit de forma independente a partir da origem selecionada,
  compara o conteúdo dos pacotes com os pacotes compactados, confere os digests SHA-512
  no lockfile e verifica os arquivos dos pacotes instalados. Nenhum provedor de hospedagem ou nome
  de branch é obrigatório. Um manifesto gravado pelo projeto consumidor não consegue estabelecer
  a origem do pacote por si só.
- **Checkout vinculado.** Para o desenvolvimento do framework, aponte os links do workspace para um
  único checkout do Omnitron. O controlador faz o build dos pacotes vinculados a partir de seu
  clone limpo. Misturar pacotes do framework vinculados e obtidos do registro falha o build.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento terminou; isso não significa que a release passou
nas verificações. A CLI e o Console interpretam os mesmos resultados registrados de gates e artefatos.
`release build` retorna **0** apenas quando todas as verificações registradas passaram e nenhum artefato
falhou, **1** quando há falha em uma verificação ou artefato, e **2** quando as verificações estão ausentes ou
inacabadas (incluindo `--skip-gates`, tempos limite excedidos e verificações encerradas à força). Uma falha tem
precedência sobre verificações inacabadas. Sinais e exceções anteriores do build mantêm
seus códigos de saída diferentes de zero usuais.

O Console marca um build malsucedido como falha, exibe o motivo específico do gate ou
do artefato e mantém o ID da release, o manifesto, os logs e os resultados individuais
para diagnóstico. Verificações de build bem-sucedidas não autorizam o deployment: a admissão de destino,
origem, runtime, função e ciclo de vida ainda é executada ao selecionar a release.

### Escolher uma origem do SDK {#choose-an-sdk-source}

A localização do repositório e a confiança nele são aspectos distintos. O Omnitron usa Git, em vez
da API de um provedor de hospedagem, para inspecionar o histórico do código-fonte. GitHub, GitLab, servidores
privados, espelhos e repositórios locais usam o mesmo contrato. O repositório do pacote
oficial é um padrão fornecido por seus metadados, não um requisito da
plataforma.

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

`repository` seleciona a origem efetiva do SDK. `ref` é opcional: um valor completo
`refs/heads/...` exige que o commit exato pertença a essa branch; um valor completo
`refs/tags/...` exige que ele corresponda a essa tag. Omiti-lo não implica `main`.
A configuração é lida a partir do commit selecionado do projeto. A seleção segue uma única
ordem: uma substituição no build, `omnitron.framework` versionado e, por fim, os metadados
de repositório do pacote do framework fixado no lockfile. Pacotes legados sem metadados de
repositório usam o repositório declarado pelo pacote construtor. O desenvolvimento vinculado usa
o checkout vinculado, a menos que uma origem explícita seja selecionada. Uma configuração explícita
inválida falha em vez de selecionar silenciosamente outra origem.

Uma substituição deliberada por build substitui essa seleção:

Pelo Console ou por RPC, selecionar outro repositório de SDK ou fornecer qualquer
substituição de ambiente não vazia exige uma sessão de administrador atual e uma
intenção de auditoria durável antes do início do build. Scripts de origem e configurações de ambiente
para Git, gerenciadores de pacotes ou interpretadores podem executar código como o
usuário do sistema operacional do controlador. A auditoria registra apenas os nomes das variáveis de ambiente, nunca seus
valores. Um objeto de ambiente vazio não constitui uma substituição.
Os operadores ainda podem fazer o build de projetos registrados usando as configurações de origem versionadas
e o ambiente existente do controlador. A CLI local opera com o acesso existente do usuário
do sistema operacional que a invoca; a validação do ambiente continua valendo.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários de navegador podem validar a mesma solicitação com a função pura
`parseFrameworkSource`, exportada por `@omnitron-dev/omnitron/release-source`.
Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs
ambíguas e credenciais; ela não busca código nem concede permissão para fazer o build.

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do SDK**. Builds
comuns não precisam de campos extras. A CLI e o Console informam o repositório selecionado, a ref
e o commit exato no progresso do build. As substituições são registradas com a solicitação de build, e
o manifesto resultante preserva o repositório resolvido, o commit exato e qualquer
ref obrigatória. O Console desabilita substituições sem acesso de administrador atual ou
quando um controlador mais antigo não informa suporte; esses controladores mantêm seu
comportamento anterior de seleção de origem.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git; URLs contendo
senhas ou tokens HTTP são rejeitadas antes do registro da solicitação em log.

Os downloads do registro usam a própria configuração, a autenticação e o cliente HTTP do pnpm.
O workspace limpo selecionado fornece `pnpm-workspace.yaml` e `.npmrc`; a configuração
do usuário fornece as credenciais, incluindo comandos `tokenHelper` exclusivos do usuário.
Registros por escopo, TLS e opções de proxy seguem a mesma precedência da instalação
congelada. A verificação do download nunca executa hooks de ciclo de vida do pacote nem de
`.pnpmfile`. Os bytes compactados originais devem corresponder ao SHA-512 versionado antes que seu
conteúdo possa estabelecer a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório ou objetos do Git
como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de origem recusa
essas substituições porque elas podem alterar qual repositório é inspecionado. O
executor de releases herda as chaves do ambiente em execução. Uma solicitação interna ao registro
que exija excluir uma chave é recusada antes de iniciar um worker; um ambiente
parcial não é tratado como um ambiente de processo isolado. Os auxiliares de credenciais do Git
e a configuração SSH continuam disponíveis.

### Fazer build a partir de origens locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit selecionado; um serviço de
hospedagem do projeto acessível não é necessário para clonar essas entradas locais.
Use explicitamente um repositório de SDK local quando o commit estiver disponível apenas na
máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor ainda cria clones limpos, executa a instalação congelada e os gates
declarados e verifica o conteúdo dos pacotes compactados. Dependências preparadas ou um registro
acessível são obrigatórios; escolher o Git local não disponibiliza pacotes ausentes.
Para um build totalmente offline, prepare primeiro essas dependências e quaisquer fixtures dos gates.

A publicação da origem é uma observação separada, feita em tempo de build. Um repositório local
pode ser uma entrada de build válida sem estar publicado remotamente. Uma falha de rede
ou uma ancestralidade indisponível aparece como **não verificado**, não como evidência de que um commit
não foi publicado. Branches de rastreamento remoto em cache, por si sós, não estabelecem publicação.
A política `release.requireOnRemote` da stack decide se a publicação remota confirmada
é exigida para o deployment. Quando omitida ou definida como `false`, a publicação não
é um pré-requisito; a release ainda precisa atender a todos os demais requisitos.
Um `true` explícito continua sendo aplicado, inclusive para produtores importados. Substituições de
origem não ignoram gates, verificações de checksum nem essa política. Esses estados nunca indicam onde uma aplicação
está em execução. O uso offline também exige que as origens selecionadas, as dependências
e os gates declarados estejam disponíveis nesse ambiente.

No Console, **Releases → Compilado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a contagem de pacotes. Use `--json` na CLI para
inspecionar as versões do npm e os digests de integridade registrados. Em uma stack remota, uma
release baseada em registro exige um proprietário de execução verificado e um destino Node compatível.
O SDK da aplicação permanece sendo exatamente o grafo empacotado identificado pelo produtor;
ele não precisa compartilhar o commit de SDK do proprietário. Uma atualização apenas do backend pode
deixar um proprietário mais antigo responsável pelas aplicações.

A admissão da release obtém evidências nativas usando as mesmas credenciais SSH registradas,
a mesma verificação de host e o mesmo endpoint privado Netron usados na instalação. Ela
não infere compatibilidade pela versão pública do daemon nem exige que uma
aplicação use o SDK do controlador. A sonda atual de proprietário gerenciado remoto
oferece suporte a instalações Linux com systemd; a instalação local verifica o proprietário residente
e o executável nativo no host local. Uma alteração no proprietário ou na concessão do controlador
invalida a prova. Um proprietário indisponível, um destino incompleto ou um daemon acoplado
gera uma recusa antes de qualquer migração ou reinicialização de aplicação. Corrija
a condição informada e repita a verificação da release; alterar um carimbo de build não
estabelece compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes do registro, ele confere o commit
exato já fixado pelos respectivos pacotes compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente do gateway dessa stack.
O deployment preserva os diretórios de build montados por gateways em execução e parados,
incluindo gateways mais antigos que montam um build diretamente. Um link
`current-<project>-<stack>` ausente não identifica outro build: a montagem original
permanece protegida contra a limpeza de retenção. As abas abertas do navegador mantêm
acesso aos ativos com hash de conteúdo quando um build mais recente é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates` registra
os gates como não executados; isso não produz uma release verificada adequada para uma
stack que exige esses gates.

Para executar as verificações existentes do workspace como gates de release, declare os nomes dos
scripts no `package.json` do workspace. Por exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`
quando ambos os scripts existirem. Cada um é executado via `pnpm run` em ordem, com um prazo limite
por gate (`1..1440` minutos inteiros; gates não listados usam o padrão de `120` minutos e
cada `GateOutcome` registra `timeoutMs`). Nomes de gate desconhecidos ou tempos limite fora do intervalo
falham tanto a prévia quanto o build, e o construtor verifica novamente a política de gates
e o corpo dos scripts fixados no Git antes de cada gate. Um script que falha ou é interrompido
deixa cada gate posterior marcado como `not-run`. Use uma única definição de gates por workspace.
Um projeto que fornece tanto essa lista (ou `gateTimeoutMinutes`) quanto
`scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes do deployment. O manifesto
descreve o que foi construído; a trilha de auditoria do daemon descreve qual release
uma stack adotou.

## Entenda o que foi construído e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Uma release é uma build armazenada que pode ser
implantada em várias stacks; gerá-la ou baixá-la não inicia nenhuma aplicação.
Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e arquivos comprimidos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagens de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente para essa stack |
| Atestação | O que as sondas mediram, em qual stack e em que momento |
| Instantâneo de publicação Git | O resultado registrado da publicação do código-fonte no momento da build; novas builds consultam o origin declarado |

No Console, selecione o projeto e abra **Releases**. **Estado de implantação** lista
as stacks do projeto, a alocação, as contagens de aplicações em execução/configuradas e a última implantação
registrada. A mesma visualização aparece nos detalhes da release e da stack. Os links de stack e release
conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controlador,
dentro do filtro de projeto selecionado. Ela não representa uma contagem de implantações ativas.
**Alta carga no host** registra quando a carga média de cinco minutos de um host de build ficou acima da contagem
de núcleos de CPU ao término das verificações; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas
stacks configuradas, com apenas a stack remota em execução. Uma release histórica ao lado de
`test` não prova que esses processos ainda usam essa build após atualizações posteriores.
Proprietários atualizados reportam recibos de inicialização verificados: o ID da release, o SHA-256 do manifesto
original, o SHA-256 do artefato, o ID de inicialização e o horário de verificação acompanham cada observação
de processo. O Console exibe **Release de inicialização verificada** somente quando toda aplicação em
execução observada possui evidência de inicialização completa e consistente. Pares ausentes,
proprietários legados, manifestos conflitantes e releases misturadas permanecem explícitos. Um recibo
identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código
já carregado na memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria,
de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma requisição de inventário
com falha permanece em estado desconhecido, e não parado ou vazio. Os recibos de inicialização confiam no nó,
em seu proprietário de processo e no sistema de arquivos local; eles não são atestações remotas assinadas
contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O proprietário também reporta a `generation` atual da aplicação, independentemente do
`launchId` do seu recibo. O leitor compartilhado exige que esses valores coincidam quando o
proprietário fornece uma geração. Isso abrange workers baseados em threads, pools de processos e
aplicações exclusivamente de workers que não possuem um único PID principal; `pid: null` não significa
que essa aplicação parou. A substituição de um processo filho anula o recibo atual.
Para aplicações instaladas, a substituição automática repete a verificação original do executável
e do ambiente do carregador antes de iniciar o novo processo. Assim que o conjunto de membros se estabiliza, o
proprietário verifica novamente a release instalada e confirma apenas os processos filhos do supervisor
e os workers de pool exatos e ativos observados durante toda essa verificação. Um arquivo
alterado, uma admissão com falha, um worker ausente ou uma parada concorrente mantém o motivo
explicitamente como **não informado**. A reciclagem normal de workers pode, portanto, recuperar um recibo
verificado sem reiniciar toda a aplicação. Um redimensionamento parcialmente concluído
pode confirmar os membros efetivos; a prontidão e a contagem solicitada de workers permanecem
observações separadas.

Uma geração desatualizada ou malformada não pode ser recuperada por um PID positivo. Proprietários
mais antigos sem geração mantêm a leitura baseada em PID; aplicações sem
um PID principal permanecem como **não informado** até que um proprietário atualizado consiga observar sua inicialização.
Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks
distribuídas, cada réplica física carrega sua própria geração e seu próprio recibo; uma linha agregada
nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as observações
disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma
release atual não informada ou histórico/inventário indisponível; `1` significa falha no
comando. O JSON separa `inventory`, `history` e `runningRelease` por stack.
O JSON mais antigo de `list` e `show` mantém `deployedOn` por compatibilidade e identifica
seu significado com `deploymentEvidence: "audit-history"`.

Quando a evidência de inicialização estiver ausente ou uma instalação puder ter sido alterada, use **Inspecionar
arquivos instalados** na linha de Estado de implantação da stack, ou `--inspect-installed` na
CLI. Esta é uma operação explícita, somente leitura, disponível para visualizadores; ela nunca
é executada durante a consulta periódica de status e nunca reinicia aplicações. O nó vincula sua
leitura a observações recentes do proprietário sobre o processo, o horário de início e o ponto de entrada,
e em seguida calcula o hash dos arquivos comprimidos retidos e do bootstrap atual. O controlador compara
o SHA-256 do arquivo comprimido **e a contagem de bytes** com todos os manifestos correspondentes do projeto.

O resultado separa uma release base retida das modificações instaladas. Um
bootstrap alterado ou uma build diferente reportada do framework resulta no status **modificado**. Artefatos
reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos.
Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e o conteúdo carregado
em memória não foram comprovados. Observações em disco nunca criam recibos de inicialização.
Arquivos comprimidos ausentes, backends de nó não suportados, carimbos de build indisponíveis, erros de
catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma
correspondência falsa. O JSON adiciona uma coleção `installed` separada sem alterar
`runningRelease`; modificações, ambiguidade ou inspeção incompleta também saem com código `2`.

A inspeção é limitada: uma varredura por nó, no máximo 32 handles de aplicação, oito
arquivos comprimidos por instalação, 512 MiB por arquivo comprimido e 2 GiB de entrada de arquivos comprimidos por nó.
Os subprocessos de arquivo comprimido têm prazos de dez segundos e saída limitada; o trabalho
em disco do nó tem um prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro
requisições concorrentes e reporta quaisquer nós excluídos pelo limite de tempo. Instalações
maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum
caminho de arquivo, variável de ambiente ou conteúdo de arquivo comprimido é aceito do visualizador.

O rótulo neutro **Histórico: test** significa uma implantação registrada. **Git:
publicação registrada** significa que o manifesto registrou um resultado positivo de publicação
do código-fonte. **Git: código-fonte não publicado** significa que ele registrou um resultado negativo, incluindo
uma fonte explicitamente local. **Git: não verificado** significa que o builder não conseguiu
estabelecer a publicação. Esses rótulos descrevem evidências do código-fonte, não execução em
localhost, status de upload no armazenamento de artefatos ou disponibilidade atual de um servidor Git.

Novas builds consultam as branches e tags atuais do origin declarado. Referências remotas em
cache por si só não conseguem estabelecer a publicação. Manifestos mais antigos mantêm a observação mais fraca
de rastreamento remoto feita pelo seu builder; atualizar o Console não
fortalece nem reescreve esses recibos. Gere uma nova build para obter a nova observação.
A política de stack `requireOnRemote` existente continua avaliando o resultado
registrado para que uma atualização não anule silenciosamente as releases fixadas nem o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa
esse namespace ao projeto/stack canônico e escolhe o registro mais recente.
Registros conflitantes ou carimbos de data/hora inválidos permanecem como incerteza explícita; nenhum registro
extra de projeto é necessário.

O ponto de entrada seguro para navegadores `@omnitron-dev/omnitron/release-reading` exporta
`readReleaseDeploymentState`, `stackDeploymentHistory` e
`readSourcePublication` para outros clientes. Ele compõe as APIs existentes de stack e
auditoria sem provisionar, iniciar, parar ou implantar nada.

## Identidade das dependências {#dependency-identity}

Para desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Sobrescritas relativas `file:` e `link:` são resolvidas a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos comprimidos versionados.

O bundle local contém pacotes do workspace e sobrescritas locais de arquivo comprimido `file:`.
Ele consulta o pnpm para obter as sobrescritas efetivas, valida o nome do pacote de cada arquivo comprimido
e registra sua versão e seu SHA-256 em `BUNDLE.json`. O destino instala
esses mesmos bytes. Um arquivo comprimido ausente ou fora do seu workspace de origem
faz a build falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é
verificada novamente antes da conclusão do bundle; alterar um arquivo comprimido durante o empacotamento
faz a build falhar. O conteúdo dos arquivos comprimidos, a configuração de resolução e os lockfiles também
participam do cache de build da aplicação, incluindo substituições de mesma versão.

Dependências diretas e dependências opcionais usam a mesma sobrescrita que consumidores
transitivos. Sobrescritas de versão do registro também são mantidas. Binários específicos da plataforma
são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para
o Linux. Após publicar uma dependência no npm, atualize sua versão e seu lockfile,
remova sua sobrescrita local de arquivo comprimido e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência no registro {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o
SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um
tarball disponível para download podem ficar visíveis em momentos diferentes. Faça o download pelo nome do pacote
e pela versão exata a partir de um cache limpo para exercitar o mesmo índice de uma
instalação. Se essa leitura retornar `ETARGET` depois que o npm aceitou o upload, mantenha o
recibo original e tente a leitura novamente conforme o índice do registro for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registro
quanto com o recibo de preparação (o Omnitron 0.4.45 fixa o Xec `0.13.11` e o Kysera
`0.10.8`). Assim que todo o lote coincidir, atualize os
manifestos e o lockfile juntos. Mantenha qualquer exceção de idade mínima de release
com escopo limitado a uma versão exata e verificada do pacote. Execute duas builds a partir de
checkouts limpos separados com o mesmo executável Node, versão do pnpm e alvo.
Compare o runtime, os arquivos comprimidos das aplicações e os ativos estáticos e, em seguida, teste a
admissão dos arquivos comprimidos resultantes no runtime de destino. Os registros ativos de release
continuam referenciando seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute
`omnitron --json stack progress <project> [stack]`. Cada inicialização remota de stack
atribui um único ID de operação ao provisionamento e à entrega entre seus nós.
Expanda **Detalhes da transferência** para copiar esse ID, o timestamp ou a release selecionada.
Duas stacks que compartilham um host e um nome de aplicação têm observações separadas.
O relatório mais recente para cada stack, nó e aplicação é mantido na memória do controlador.
Um controlador mais antigo pode fornecer relatórios sem identidade de workspace.
O Console mantém esses relatórios atrás de um controle explícito. Use **Auditoria** para inicializações
registradas e **Releases** para evidências de qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O builder de
release reproduz esse layout relativo com clones limpos de commits fixados.
As ferramentas da aplicação podem usar a mesma validação por meio do ponto de entrada
exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de código-fonte externas, alvos que não pertencem ao workspace e
layouts que escapem do diretório isolado de build. As ferramentas também devem verificar se os
links instalados e os manifestos de pacote existem. Dependências publicadas não precisam de um
layout de checkout irmão. Não substitua essa validação por uma contagem permitida de
links: adicionar um módulo ao framework não muda se um layout é reproduzível.

## Verificar o sistema implantado {#verify-the-deployed-system}

Um atestado registra o que as sondas mediram sobre uma release em uma stack específica.
O sucesso do build por si só não comprova que a aplicação implantada está funcionando.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob o lease de implantação da stack. O projeto fornece sua implementação de sondas.
O daemon registra os resultados e a procedência das fontes das sondas.

Em vez disso, para enviar um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um único modo de entrada: `--on-node` ou `--from`. O daemon verifica a
atualidade do atestado em relação ao histórico de implantação. Uma falha de sonda
registrada continua sendo uma falha; armazenar o resultado não a transforma em um
gate aprovado.

## Transferir uma release de um host para outro {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no vault. Os comandos de transferência usam o repositório de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` reescreve objetos
quando o repositório foi encontrado danificado; trata-se de uma operação explícita
de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em hosts diferentes. Use o endpoint HTTPS dele quando os builders conseguirem alcançá-lo diretamente. Para um serviço MinIO vinculado a loopback, configure o builder no host de armazenamento com o endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket de encaminhamento privado para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço de loopback numérico e a porta declarados. Restrinja a chave dela a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode indicar uma entrada do vault em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital (fingerprint) do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja o escopo de uma credencial de escrita aos objetos do respectivo projeto e conceda às credenciais de leitura apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Gerar uma release** para ver o destino configurado. Essa inspeção apenas lê a configuração. Confirme a entrega real publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em hosts diferentes endereçam serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um repositório compartilhado, emita credenciais independentes de escrita para o prefixo de cada projeto e credenciais somente de leitura para seus consumidores. Conceda permissão de PUT e GET condicionais aos escritores nos objetos do respectivo projeto. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar escrever, um builder deve falhar ao tentar escrever no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH dedicada apenas a encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite o encaminhamento de socket Unix e reverso, o encaminhamento de agente, X11 e a alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva do `sshd -T -C` e teste um destino permitido e um recusado. Mantenha as credenciais SSH e as credenciais S3 nos respectivos vaults de cada nó.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com escritas condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita escritas forjadas com trailer não assinado nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Reter artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o prune informa o que seria removido. Via RPC (`OmnitronRelease.prune`)
e no Console em **Releases → Prune**, a exclusão exige o digest hexadecimal `review`
de 64 caracteres retornado pela pré-visualização (o legado `apply: true` é rejeitado)
e oferece suporte a escopo por projeto. A aplicação do prune protege as releases
indicadas pelos registros de implantação mais recentes e pelas seleções ativas de stack
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
e evidências de worker ou consumidor). Se esse histórico estiver indisponível ou se uma
release registrada não tiver identidade, a aplicação normal do prune recusa a operação.
Essa proteção não atesta a identidade do processo atual; retenha explicitamente
artefatos de recuperação e investigue implantações fora de banda antes de excluir.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração de ferramentas de projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório
da aplicação. O Omnitron fornece transporte entre nós, coordenação de implantação
e endereços de contêineres.

O ambiente de contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace
vem do nome do projeto registrado, em maiúsculas e com a pontuação substituída
por sublinhados. Os valores usam o prefixo real de contêiner da stack. Um projeto
chamado `sample`, portanto, recebe `SAMPLE_PG_CONTAINER`, mesmo que seus
contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada de servidor/CLI: mantenha-o fora de bundles do navegador
e deixe o daemon reter as credenciais de transporte em seu vault. A CLI comum e os
pipelines do Console continuam sendo a interface para executar e acompanhar implantações.

### Verificar um recibo de implantação {#deployment-target}

Um Pipeline pode terminar com sucesso após preparar um build. Para saber se ele
também ativou a aplicação pretendida, verifique separadamente o alvo salvo e o
recibo de execução. Os utilitários em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O alvo vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a requisição revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão de definição esperada, o alvo e o digest de revisão opcional. Uma execução parametrizada não se qualifica. |
| Ele informou ativação? | `deploymentConfirmed` exige sucesso na execução e na única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Essa função rejeita linhas não relacionadas de controladores mais antigos que
ignoram o escopo. Uma rota salva não concede autoridade. Para o estado atual do
processo, siga [a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fixados do projeto e do runtime |
| `omnitron release list` | Listar artefatos do controlador e histórico de implantação registrado |
| `omnitron release status <project>` | Observar posicionamento da stack, estado do processo e histórico de implantação separado |
| `omnitron release show <id>` | Inspecionar commits, gates e artefatos |
| `omnitron release attest <id>` | Registrar resultados de sondas para uma stack |
| `omnitron release push <id>` | Enviar para o repositório de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar uma release armazenada |
| `omnitron release prune` | Pré-visualizar ou aplicar retenção |

Use `--help` em um comando para consultar o conjunto completo de opções.

## Preparar sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão do pacote não limpa o diretório em execução no momento. Uma falha de transferência, validação do arquivo compactado ou verificação de destino mantém os arquivos existentes da aplicação no lugar. Releases verificadas nunca instalam pacotes na chegada. O caminho explícito de pacote de desenvolvimento legado tem verificações separadas de instalação e de engine; ele não é um fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o destino exato de execução e a vinculação física do proprietário. A reutilização do recibo de outro proprietário é recusada mesmo quando os bytes do SDK coincidem. A preparação não avalia um módulo da aplicação. Uma entrada instalada deve passar na verificação de recibo antes da introspecção de bootstrap ou da execução de script; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de boot. Se uma preparação falhar, nenhum candidato nesse nó é ativado. Migrações anteriores bem-sucedidas podem já ter sido confirmadas: isso não é uma transação entre bancos de dados de aplicação. Use alterações de esquema retrocompatíveis e backups de banco de dados verificados.

A publicação preserva as definições de aplicações fora do deployment selecionado, atualiza os caminhos de release do contrato explícito de upgrade do host enquanto mantém seus hooks e grava arquivos privados de boot por meio de substituição atômica de arquivos. Um snapshot privado de registro no nó oferece suporte à restauração da configuração anterior após uma falha de publicação/registro. Uma publicação com vários arquivos pode ser interrompida; a verificação prévia de upgrade do host recusa configurações inconsistentes. A restauração da configuração não comprova, por si só, que os processos em execução foram revertidos; inspecione a saúde da aplicação e o resultado do deployment.

### Compilar à frente do checkout em execução {#published-source}

Suponha que um checkout limpo e registrado precise permanecer na revisão A enquanto sua branch publicada está pronta para a revisão B. Para uma operação `xec update stack-auto`, coloque um objeto `publishedSource` em `builder` em uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua ref local de branch e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A ref local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha final. O remoto deve ter uma única URL de fetch e uma URL de push idêntica. |

O emissor compila um snapshot limpo a partir da ref de rastreamento verificada, mantendo o checkout registrado e suas dependências no lugar. Uma alteração em qualquer uma das revisões ou no remoto antes do despacho bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma alteração posterior na branch não pode informar se uma operação despachada foi executada. Inspecione seu recibo antes de tomar outra decisão.

Este modo exclui `--watch`. Omita `publishedSource` para seguir a branch local. Para uma transferência de backend (backend handoff), verifique separadamente quaisquer [recibos históricos de montagem](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds em emissor e pacotes offline {#selective-tests-and-issuer-builds}

- **Prévia e execução de testes seletivos:** visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passar o `--test-scope <digest>` retornado vincula o build exatamente a essa seleção; observe que clones rasos sem histórico de `--test-base` não conseguem comprovar um conjunto afetado). Projetos que implementam gates seletivos expõem
  `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor também podem exigir `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds em emissor e pacotes offline de registro:** delegue a compilação da release a um nó emissor inscrito com `omnitron release build ... --issuer <node-id> --run-id <uuid>` (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para builds em emissor Linux x64 sem acesso ao registro ativo, forneça um espelho offline verificado por meio de `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação de subárvore web offline e `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK em vendor e preparação de rollback:** inclua em vendor uma revisão limpa do Omnitron com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adote-a por meio de `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de alternar uma stack consumidora para uma nova release do SDK do registro, prepare seu snapshot de rollback com `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pools imutáveis de assets estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando usuários mantêm abas abertas entre deployments de frontend, retenha assets anteriores com hash no pool imutável de assets do host em `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 completo do diretório. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação de falhas e serve respostas `404` genuínas com `Cache-Control: no-store` para assets ausentes (nunca um fallback HTML de SPA). Scripts de deployment no servidor podem usar `RemoteDeployer.carryPreviousBuildForward` (com escopo do proprietário), `immutableAssetsRoot(owner)`, `publishLocalAssets` e `verifyLocalAssets` (`LocalAssetProof`) de `@omnitron-dev/omnitron/operations`.

### Preparar um gateway enquanto o site antigo atende tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Files. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original permanece ativo. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores de origem e destino revisadas. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua essa flag junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com modo `0644` pode mudar na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a configuração e permite uma recarga após a validação. Ele deve observar workers substitutos estáveis sob o mesmo processo mestre. O fencing de manutenção do gateway usa compare-and-set em Lua no Redis nas chaves de deploy e aviso, e tanto upgrades do host quanto rollouts de aplicação verificam `/` e `/api/main/health` (exigindo JSON `status: "online"` e rejeitando um fallback HTML de SPA) sob uma mesma geração de gateway e token de sonda. O despacho de rollout de aplicação usa `OmnitronProject.dispatchReviewedRelease` (vinculando contadores de tentativa de uso único do controlador para que um despacho interrompido possa ser retomado uma vez com segurança, exigindo 3 novas observações saudáveis com pelo menos 5 segundos de intervalo e verificando `builder.sdk` e os handles do pool de workers); deployments Linux não assistidos também podem ser conduzidos por meio de `pnpm exec xec update deploy <policy>`. Se uma resposta estiver ausente ou os workers divergirem, mantenha ambos os builds, o registro de parada e o journal do destinatário. Reconcilie a operação antes de outra ação. Não repita a recarga.

Se um upload de gateway direto for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o journal do destinatário sem modificar o seletor ativo ou as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa somente estática:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de staging a partir do journal de preparação. A revisão verifica a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 verifica o único upload rejeitado intacto que corresponde ao tamanho do arquivo compactado e ao SHA-256; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa prepara em staging apenas a árvore estática sem reinstalar aplicações, alternar o seletor ou recarregar o gateway.

Para uma stack local em working tree com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma alteração local de `lua/*.lua` em relação a commits Git e arquivos ativos montados. Após uma inicialização a frio (cold boot) em uma stack local desativada sem monitor de infraestrutura ativo, primeiro revise os contêineres retidos com `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (que marca `coldGateway: true` e exige um `--review <digest>` explícito para registrar `retainedGatewaySha256`) e, em seguida, execute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar o gateway a frio mantém as aplicações paradas (`savedStart: null`, `launch: "separate-review-required"`) e não autoriza inicialização, atualização do SDK, backup ou migração de banco de dados.

`omnitron fleet publish-assets` retém separadamente os assets públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis para navegadores durante uma alternância.

O protocolo de deployment usa comandos ocultos do destinatário executados como a conta de serviço inscrita com descritores de arquivo compactado privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade de descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência de proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de lock, `omnitron fleet receive-static` transmite e valida o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` processa uma publicação aprovada. Execute o fluxo de deployment revisado em vez de chamar esses workers manualmente. Consulte o [guia de upgrade do host](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem preparar em staging uma release de retorno compatível com o mesmo SDK (`xec recovery-handlers`), verificar programas históricos de migração do registro (`reviewRegistryCliRelease`) e coordenar um proprietário de dados PostgreSQL inscrito (`xec migrate-release`), consulte [Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verificar a próxima inicialização do daemon {#verify-daemon-startup}

Antes de um upgrade controlado do daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham na verificação prévia antes de parar o daemon. O executável Node real de um daemon bifurcado (forked) é capturado e reutilizado para a reinicialização controlada, sem alterar o link global do Node no host. Upgrades do systemd preservam a vinculação de runtime da unidade capturada. As verificações de saúde específicas da aplicação devem passar após a restauração.

New nodes without a runtime? No! -> WAIT: fix this line immediately before sending? OH I'm still writing the tool call! Good catch — translate the final paragraph!
