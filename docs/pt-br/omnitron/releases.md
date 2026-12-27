---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa a compilação de um artefato de sua implantação. Uma release registra o **commit do projeto** e o **commit do Omnitron** usados para compilar suas aplicações. O build é executado em clones limpos e armazena seus gates, artefatos e manifesto.

## Desenvolvimento local de SDK e implantações via registro {#local-sdk-development-and-registry-deployments}

[Configure o registro](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao executor de build. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo do pnpm e do lockfile do registro resultante. Com um checkout local do framework, `omnitron sdk init` prepara um pequeno hook do pnpm para o repositório consumidor. Faça commit desse hook e do lockfile atualizado. Pare as aplicações da árvore de trabalho antes de alternar suas dependências instaladas. No workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece as substituições locais e o lock do pnpm para instalações normais, comandos de teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele observa alterações no código-fonte, aguarda builds bem-sucedidos e, em seguida, atualiza as aplicações online afetadas cuja política de observação esteja habilitada na stack local nomeada. Um frontend Vite pode servir os módulos compilados dos pacotes selecionados pelo seu caminho normal de HMR. Omita `--stack` para assumir o recarregamento das aplicações por conta própria. Use `--no-watch` para instalar o perfil separadamente. Retome com `omnitron sdk dev --stack dev`. A seleção salva persiste, mas o observador é um processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação de dependências atual e as saídas de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos backups do banco de dados da aplicação: ela permite que `sdk recover` restaure exatamente os bytes anteriores do SDK sem um rebuild nem outra resolução de dependências. Coloque o cache em um volume de desenvolvimento com espaço suficiente para os bytes retidos informados. Um rebuild explícito único ou uma inicialização revisada também retém uma cópia de recuperação quando a seleção já está ativa. Um acerto de cache do Turbo ainda pode substituir arquivos no diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK nomeia a próxima fase e informa a duração da fase concluída junto com o tempo total decorrido. O inventário mede os arquivos selecionados. A retenção os copia e verifica as cópias. A verificação confere novamente os arquivos originais e salva a prova de recuperação. A contagem em MiB informada abrange dependências e saídas geradas.

Leituras de arquivos, verificações de entrada e cópias independentes são executadas com concorrência limitada. A prova registra conteúdo, modos e links simbólicos em ordem determinística. Se a cópia falhar, todos os gravadores ativos terminam antes que o diretório de preparação privado seja excluído. A recuperação recusa edições externas ou uma gravação interrompida cuja propriedade não possa ser estabelecida. Pare os consumidores do código-fonte antes da recuperação; um tempo limite expirado não prova que um gravador antigo tenha parado.

Para uma stack de árvore de trabalho parada intencionalmente, primeiro confirme se sua última parada manteve a infraestrutura. Obtenha uma nova revisão de inicialização sobre esse estado parado e, em seguida, passe seu digest ao observador do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O observador compila o SDK e solicita uma inicialização para essa parada. As primeiras gerações confirmadas das aplicações estabelecem os recibos do SDK. Se a resposta for perdida, inspecione o estado informado antes de tentar novamente. Aplicações que gerenciam seu próprio HMR (`watch: false`) são reportadas separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` reporta a origem ativa e a contagem de importações verificadas. Adicione `--stack dev` para comparar os recibos existentes com as gerações atuais do proprietário.
Depois de parar as aplicações que usam o SDK de desenvolvimento, escolha o comando que corresponde à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile congelado do registro. |
| Arquivos do SDK com commit | `omnitron sdk vendored` | Os blobs Git dos arquivos, os hashes do lockfile, os arquivos de pacotes instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O construtor verifica os arquivos antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê `omnitron.stacks.json` do diretório registrado no checkout limpo e, em seguida, aplica as declarações do arquivo de ecossistema com precedência em colisões de nomes. A seleção de artefatos, os programas de migração de banco de dados e os arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de stack inválido interrompe o build.

Registre o diretório que contém a configuração de ecossistema. O construtor clona todo o repositório no commit selecionado e lê essa configuração a partir do seu caminho registrado. A partir daí, ele encontra o `pnpm-lock.yaml` com commit mais próximo subindo até a raiz do repositório. O diretório desse lockfile é responsável pela instalação de dependências, pelos builds do workspace e pelos gates. Uma configuração aninhada pode compartilhar o lockfile do monorepo. O manifesto registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como uma dependência de runtime de toda aplicação de bootstrap. Durante o empacotamento, o construtor resolve seu ponto de entrada público dentro do grafo da aplicação instalada. Uma dependência do Titan fornecida apenas por um workspace pai falha nessa verificação antes que um arquivo seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles registrados no repositório e seu gerenciador de pacotes fixado. O carimbo de data/hora do build em um pacote limpo do framework é o horário do commit; o registro da release armazena quando o build realmente foi executado. Uma exportação de código-fonte sem metadados Git pode fornecer `SOURCE_DATE_EPOCH` em segundos Unix inteiros para o carimbo do build. A CI compara o SHA-256 de dois arquivos compilados e empacotados de forma independente e verifica se a alteração do conteúdo de um arquivo ou da permissão de execução altera o hash.

Hashes iguais de arquivo identificam os bytes entregues. Eles não identificam, por si sós, um processo em execução, nem provam que dependências nativas compiladas para macOS funcionarão no Linux. Use o recibo de inicialização e o runtime do destino ao verificar uma stack.

### Escolha o armazenamento de build {#choose-build-storage}

O construtor nativo, o catálogo de releases, a inspeção de artefatos e a limpeza usam a mesma variável `OMNITRON_RELEASES_DIR`. Sem ela, as releases ficam em `$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa variável no ambiente tanto do controlador quanto da CLI para colocar checkouts de código-fonte, dependências de build instaladas, logs e artefatos em um disco dedicado.

Crie primeiro os diretórios em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ser absoluto e já existir. Um disco indisponível faz a operação falhar; o Omnitron não cria um caminho de montagem substituto nem recorre ao disco do sistema. Saídas temporárias de build usam um diretório privado exclusivo sob a raiz temporária do sistema operacional (`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe esse diretório privado; conclusão normal, falha e cancelamento o excluem. O encerramento abrupto do processo de build pode deixar dados temporários para trás. Mantenha a raiz temporária curta quando os testes criarem sockets Unix. `--keep-source` mantém os checkouts de código-fonte, mas não os arquivos temporários.

A seleção de armazenamento pertence ao host. Sobrescritas de ambiente por build não podem alterar esses caminhos. Alterar o diretório não migra um catálogo existente: preserve seus artefatos e registros, e coordene qualquer realocação com builds e implantações ativos. Um controlador em execução deve receber a mesma configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão alvo do Node e a versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um link simbólico para todo o `node_modules` de outro checkout também reutiliza o estado de workspace e os links daquele checkout; apenas ter lockfiles correspondentes não torna essa instalação pertencente a este checkout. Em vez disso, compartilhe o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure) do gerenciador de pacotes. Em um checkout novo, execute normalmente as verificações declaradas do projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os pacotes necessários. Um pacote ausente é um pré-requisito que falhou. Mantenha intactos o lockfile, as verificações de integridade de arquivos e os scripts de build permitidos. Executar diretamente um binário de teste subjacente pode ajudar a diagnosticar uma falha, mas não prova que o ponto de entrada normal do gerenciador de pacotes passou. Dependências nativas devem corresponder ao Node, ao sistema operacional e à arquitetura selecionados.

Verificações na cópia de trabalho cobrem os arquivos presentes durante aquela execução. Para uma release, faça commit do código-fonte pretendido e use o construtor existente. Ele cria clones limpos, instala a partir do lockfile congelado e registra os gates e artefatos declarados. Para arquivos vendored do framework, forneça sua revisão completa de código-fonte e um repositório local que a contenha; o construtor reproduz e verifica seus bytes. A reprodução executa o `pnpm run build` declarado pelo framework, incluindo quaisquer etapas auxiliares de geração/declaração, com leituras de cache do Turbo desabilitadas. Ela não usa uma lista parcial de tarefas como substituta. O resultado deve corresponder ao SHA-512 de cada arquivo com commit antes da instalação da aplicação ou da execução dos gates. Um repositório Git local é uma origem suportada e não exige push.

Builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile do workspace. Para um SDK histórico, mantenha as ferramentas de build exigidas por aquela revisão no `PATH` do construtor isolado. Se seus scripts de build chamarem `npx`, inclua a CLI do npm empacotada com a distribuição fixada do Node.js. Execute o build declarado do pacote na mesma imagem, com o mesmo `PATH` e a mesma política de rede, antes de qualificar a release completa. O recibo do build completo identifica os artefatos resultantes.

Um diretório de controlador isolado mantém os registros e a saída de qualificação fora do registro de um controlador em execução. Crie um diretório novo para a tentativa, deixe seu daemon parado e use o mesmo diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em um monorepo. Declare gates por meio de `omnitron.release.gates` no `package.json` do workspace ou do seu `scripts/gates.mjs` existente, nunca em ambos. Sem nenhum dos dois, o manifesto registra `not-run`; um artefato não é evidência de que os testes passaram. `OMNITRON_HOME` isola o estado do controlador, não bancos de dados de teste, portas de aplicação nem serviços externos. Configure-os separadamente para as verificações do projeto.

### Mantenha a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a partir de seu lockfile congelado. A reutilização de builds calcula o hash das regras efetivas de override do pnpm, da sua ordenação e do conteúdo de arquivos locais de override. Arquivos qualificados por versão, aliases, seletores específicos de pacote pai e remoções de dependências participam, portanto, da mesma identidade de build sem serem convertidos para as regras de outro gerenciador de pacotes. Alterar os bytes de um arquivo no mesmo caminho invalida a reutilização; um checkout idêntico em outro caminho temporário não invalida. Arquivos locais de override devem permanecer dentro do workspace selecionado e manter seus bytes verificados.

Um pacote de código-fonte instalável via npm é uma saída diferente. Suas formas de override compatíveis são mais restritas. Em particular, `parent>child` no pnpm tem como alvo um filho imediato, enquanto um override aninhado no npm também afeta descendentes mais profundos. O Omnitron recusa uma conversão sem suporte em vez de ampliar seu efeito. Arquivos locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado e verificado para o alvo selecionado. Não relaxa as verificações de código-fonte, lockfile, arquivo ou admissão em tempo de execução. Consulte a [semântica nativa de override do pnpm](https://pnpm.io/settings/dependency-resolution#overrides) e a [semântica de override de pacotes do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenha a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Endereços de repositório tornam-se proveniência pública de build na CLI, no Console e nos manifestos exportados. Use um auxiliar de credenciais do Git ou um agente SSH para autenticação. Builds de release rejeitam URLs remotas contendo informações de usuário HTTP, senhas, parâmetros de consulta ou fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH comuns e caminhos de repositório locais continuam sendo compatíveis.

Um manifesto existente inseguro ou malformado é relatado como **invalid manifest**, com um motivo de recusa seguro; ele não é apresentado como um build inacabado. O catálogo retém seus metadados brutos, incluindo manifestos de produtores incorporados. A admissão verifica as mesmas identidades sem alterar seus bytes fixados. Restaure um manifesto original verificado ou crie uma nova release com um remoto livre de credenciais; editar um manifesto selecionado invalida seu digest.

### Operações independentes de projeto {#independent-project-operations}

A equipe de um projeto pode enviar um build no controlador pela CLI ou por **Releases → Build** no Console. Ambos enviam para o mesmo serviço Netron. O ID do job retornado identifica o trabalho entre clientes. Fechar o cliente deixa o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar ferramentas instaladas, slots de build e suporte à publicação. A caixa de diálogo de build do Console lê as mesmas capacidades e respeita controladores mais antigos com um construtor exclusivo. Projetos diferentes podem executar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. O controlador inicia até dois builds por padrão, ou um em um construtor com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância para corresponder à capacidade de CPU, memória, disco e serviços de teste. Outros projetos aguardam na ordem de envio. Cancelar um job na fila remove o item antes da instalação ou execução. Cada job em execução possui seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra jobs ativos entre projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Overrides de ambiente exigem acesso de administrador. O histórico de jobs retém os nomes das variáveis de ambiente e omite seus valores. Após uma reinicialização do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Use um novo envio para tentar novamente.

#### Implante uma release qualificada {#deploy-a-qualified-release}

Faça o build em uma máquina correspondente ao alvo de execução, incluindo o executável Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` dá suporte a construtores de CI isolados sem um controlador em funcionamento. Um repositório de releases compartilhado e compatível com S3 configurado transporta releases qualificadas entre um construtor e um controlador. O índice é publicado após a chegada de todos os bytes. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice no formato 2 usando um PUT condicional no S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas com o índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um repositório compartilhado antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou emitir um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam sua seleção local. O endpoint S3 deve dar suporte a PUTs condicionais e ETags fortes.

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

**Releases → Build a release** oferece **Publish verified build to shared store** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa após todos os gates serem aprovados e os artefatos solicitados serem compilados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um construtor isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Deploy** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Fetch and verify** transfere uma release ausente para o catálogo do controlador e repete a admissão no alvo. A preparação também disponibiliza os arquivos instalados para uma stack local. Operadores em stacks diferentes solicitando a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um `stack start --release` explícito pode buscar diretamente no repositório configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem observações variáveis de nós e aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. O término de uma transferência ou a indisponibilidade de um feed de progresso não conclui a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão das aplicações. A reversão usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de implantação protegem recursos diferentes. Em nós disjuntos, os projetos implantam de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. Zero relata contenção imediatamente. `stack progress` e a visualização de implantação do Console mostram o nó ocupado e a stack que o retém. Outros nós adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para adquirir seus leases em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecione a proveniência de migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em `artifacts[].packageSource`. O mapa `migrations` identifica arquivos de migração rastreados; `migrationPrograms` identifica os módulos de entrada declarados explicitamente, incluindo registros cujos nomes de arquivo não contêm `migrations`.

Cada entrada declarada registra o caminho do código-fonte, o blob Git e o SHA-256, além do caminho compilado e do SHA-256 provenientes do fechamento empacotado real. O construtor usa a mesma propriedade de banco de dados e os mesmos overrides de stack que a implantação. Com `--for <stack>`, ele registra as declarações dessa stack. Sem uma stack selecionada, ele combina as stacks configuradas e recusa vinculações conflitantes. Ele verifica arquivos físicos e bytes de código-fonte confirmados sem avaliar código da aplicação ou de migração.

A proveniência do programa não comprova quais migrações foram executadas em um banco de dados, nem inventaria todos os arquivos de origem importados. Um registro pode mudar ao adicionar uma migração; sua impressão digital é separada do mapa imutável de arquivos de migração. O executor compartilhado Kysera continua responsável por comparar os corpos das migrações aplicadas com o histórico do banco de dados. Aplicações importadas retêm os registros do produtor. Registros ausentes em um artefato mais antigo significam **desconhecido**, e um mapa vazio de arquivos de migração não comprova a ausência de programas de migração.

### Inspecione um arquivo sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando ferramentas precisarem inspecionar módulos compilados, binários nativos ou ativos estáticos offline:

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

Obtenha `trustedManifestSha256` a partir da seleção de release revisada, independentemente do repositório inspecionado. O resultado inclui o artefato do consumidor, seu produtor e alvo originais, o fechamento verificado e o tamanho e SHA-256 de cada arquivo solicitado. O repositório padrão pode ser substituído com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a verificação completa do fechamento. Ela aceita um alvo diferente da máquina de inspeção e nunca importa código da aplicação, inicia um proprietário ou registra uma instalação. Os arquivos solicitados devem ser membros físicos regulares. O cálculo de hash é feito em streaming; `includeContents` habilita opcionalmente no máximo 4 MiB por arquivo e 16 MiB por solicitação. Pode haver até 64 arquivos solicitados, além da entrada de inicialização. Cópias temporárias privadas são removidas em caso de sucesso e de falha. Os limites de recursos do verificador completo de árvore existente continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, não a permissão de implantação, a aprovação nos gates de release, o comportamento da aplicação ou a segurança da migração. Um arquivo legado sem uma inicialização compilada, fechamento ou alvo registrado é recusado. O carregador compartilhado verifica todos os arquivos na release selecionada, portanto um artefato irmão ausente ou corrompido também recusa a inspeção.

### Corresponder ao alvo de execução {#match-the-execution-target}

Um pacote de aplicação verificado contém seu código compilado, dependências de produção,
pacotes opcionais instalados e dependências peer resolvidas. Compile-o com o sistema
operacional, a arquitetura, o binário do Node e a libc de destino. `omnitron release show <release>` e
**Releases → Built with** exibem o alvo. Manifestos mais antigos exibem *Target not
recorded*. A saída JSON também inclui o digest do executável do Node.

A aplicação detém seu SDK completo e seu adaptador de bootstrap. A instalação local e a
remota preservam o mesmo grafo de dependências arquivado: bytes de pacotes, dependências
peer, dependências opcionais e identidades de módulos permanecem os mesmos admitidos pelo build.
Um proprietário atualizado de forma independente fornece a supervisão de processos e o
executável exato do Node; ele não substitui os pacotes do Titan nem do Omnitron da aplicação.
O commit do SDK da aplicação e o commit do proprietário são identidades separadas e podem diferir.

Ambos os caminhos usam a mesma extração delimitada de pacotes e verificação de fechamento.
Antes da execução, eles verificam o digest e o tamanho do pacote, o grafo de pacotes privados,
a entrada de inicialização compilada e o payload completo, além do alvo e das opções do Node permitidas.
A entrega verificada é executada offline, sem instalar dependências nem revincular o grafo.
Uma incompatibilidade recusa a operação com a respectiva causa; recompile para o alvo necessário
ou repare a entrada declarada em vez de modificar um pacote instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada do proprietário.
Ela verifica o supervisor registrado, o processo ativo, o runtime selado e o
protocolo privado de execução residente 1 do Netron. A sonda mede o alvo com
o executável real do Node do proprietário, independentemente do controlador e do shell
de login SSH. A admissão compara plataforma, arquitetura, versão do Node, ABI nativa,
SHA-256 do executável e libc com o produtor de cada artefato. Um commit de framework
coincidente não substitui essa evidência; commits de framework diferentes são válidos.

O backend receptor fornece o extrator a partir de seu runtime atestado; o
proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a época do controlador são
verificados antes da entrega, do registro e da inicialização.
Um protocolo desconhecido, um daemon acoplado ou uma concessão alterada recusam a operação.
Essas verificações preservam os requisitos existentes de papel e de isolamento de destinatários;
elas não constituem uma transação entre nós. Um proprietário mais antigo pode executar o próprio
SDK compatível da aplicação sem reivindicar recursos mais novos de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corresponder ao
valor registrado no pacote. Caminhos de módulos adicionais, loaders e preloads não podem
ser atestados. Após a inicialização, o proprietário verifica o ponto de entrada da aplicação, o runtime e
a árvore de arquivos instalada. Com o recibo de inicialização, a CLI e o Console distinguem
o histórico de entregas da release que um processo está realmente executando.

### Interpretar uma inicialização remota após perda de resposta {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a integridade das aplicações antes de repetir uma inicialização.

O controlador consegue ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo esgotado, uma conexão perdida com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações pendentes forem as primeiras sondas de integridade do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout de desenvolvimento.
Sua release selecionada identifica o pacote e o manifesto usados em inicializações futuras.
A configuração do projeto registrado continua fornecendo seus diretórios de trabalho,
ambiente, locais de dados e infraestrutura. Uma stack que nunca selecionou
uma release continua iniciando a partir da sua árvore de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da release.
Importações relativas podem alcançar configurações irmãs ou arquivos compartilhados em qualquer ponto do
mesmo repositório; esses arquivos e os diretórios de configuração empacotados participam
da verificação. Tanto um link simbólico utilizado quanto o seu destino resolvido participam:
alterar apenas o link não pode selecionar silenciosamente outra configuração com bytes
atuais idênticos. Todo link utilizado deve ser rastreado, incluindo links em caminhos de diretório;
seu destino resolvido deve permanecer dentro do mesmo repositório e não pode ser uma entrada
de código-fonte ignorada. As mesmas regras abrangem links usados por arquivos de configuração empacotados.
Links não rastreados ou que escapam do repositório, destinos ignorados, código importado de fora do repositório
e código-fonte dentro de um submódulo Git sem vinculação própria verificada recusam a admissão.

Um erro no inventário de entradas interrompe a preparação; ele não reduz silenciosamente o conjunto de
arquivos verificados. Arquivos comuns de tempo de execução ignorados, como segredos locais da máquina lidos
explicitamente pela configuração, permanecem entradas de tempo de execução cujos bytes não são verificados
em relação ao commit da release. Essa exceção não torna admissível código importado ignorado nem
o destino ignorado de um symlink utilizado. Um recibo de código-fonte não atesta todo
arquivo externo ou serviço que um código de configuração confiável possa ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de uma entrada empacotada e de um grafo completo de dependências de produção. Aplicações bootstrap
   devem resolver seu próprio adaptador compatível do Titan e do Omnitron. Por padrão,
   o bootstrap empacotado é `dist/bootstrap.js`. Defina `releaseEntry` na aplicação
   para selecionar outro arquivo JavaScript compilado dentro do pacote.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os pacotes e os prepara em um diretório privado.
   Ela pode ser executada enquanto a stack atende tráfego. Uma preparação bem-sucedida pode
   relatar `prepared: true`, `ok: false`, `state: "requires-stop"`. Os arquivos
   estão prontos, mas as aplicações ativas ainda usam o código anterior.
   Para uma stack local com proprietário independente, `declarations: "refresh-required"`
   significa que o controlador precisa de declarações dessa candidata específica antes
   de poder revisar a preservação. Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual atende tráfego. Inspecione eventuais falhas de captura por aplicação.
   Verifique a admissão novamente e execute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar os recursos reais antes de
   agendar a parada. Um posicionamento que exige parada ainda relata esse estado.
3. Registre a seleção atual obtida com `omnitron --json stack status <project> <stack>`
   e alinhe uma janela de manutenção das aplicações. Para manter bancos de dados e outros
   contêineres da stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e depois
   execute o mesmo modo com `--review <digest>`. Isso interrompe as aplicações,
   desabilita a retomada automática e preserva a propriedade da infraestrutura e a
   release selecionada. Confirme todos os recibos de parada antes de prosseguir. Omita
   `--keep-infrastructure` apenas quando o plano revisado incluir a remoção de contêineres.
   Mantenha a release anterior ou a árvore de trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`. Verifique
   a prontidão das aplicações e as verificações de integridade específicas da fonte. Uma inicialização subsequente
   simples, incluindo recuperação do controlador, seleciona o mesmo manifesto. Recarregamentos
   do projeto preservam a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O proprietário
mantém as aplicações isoladas enquanto suas definições mudam. Se o proprietário perder
uma confirmação durante a troca, inspecione a stack antes de emitir uma inicialização explícita
para concluir a operação. Conteúdos da release alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação após falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação invalida o certificado anterior. Uma falha antes do
próximo certificado deixa o proprietário residente servindo suas aplicações e
o supervisor aguardando reconciliação. Consulte [Recuperação após falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas pararam e execute o mesmo
comando start com o ID da release anterior. Se a origem original era a
árvore de trabalho, use `omnitron stack start <project> <stack> --working-tree`.
A escolha afeta reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos que chegaram durante a indisponibilidade precisam de seu próprio plano de compatibilidade e
recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no macOS ou no Linux
e o digest do executável do Node registrado no momento do build. Uma alocação pertencente a outro controlador
obtém sua release desse controlador. Um gateway local que serve um diretório estático mutável
da árvore de trabalho não pode usar essa seleção de release. Uma aplicação que
dependa de um script ou symlink fora do pacote deve empacotar essa dependência
antes de poder ser fixada.

### Alterando as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita quando uma stack local adiciona ou remove aplicações. Uma stack de desenvolvimento sem fixação usa o mesmo contrato do owner com sua configuração registrada. O owner deve anunciar `stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a admissão de release no Console mostram quais registros retidos serão desativados. Um owner mais antigo informa a atualização necessária do owner antes que a release selecionada mude.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a nova configuração e a nova release, incluindo arquivos completos do produtor para quaisquer aplicações importadas. O hash de script de um worker compartilhado, por si só, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário retido inclui aplicações já removidas da configuração de destino. Use `--keep-infrastructure` quando os bancos de dados e outros contêineres precisarem permanecer.
3. Inicie a nova release explicitamente. O owner verifica as gerações exatas que foram paradas, descarta observadores de código-fonte obsoletos, atualiza as definições retidas e desativa registros fora do grafo de destino. Em seguida, ele admite a inicialização normal ordenada por dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a integridade de cada aplicação. Após uma interrupção do controlador, inspecione o estado real do owner e tente novamente de forma explícita a inicialização selecionada. A recuperação a frio lê a mesma seleção no SQLite. A inicialização e a retomada automática nunca excluem aplicações retidas por conta própria.

Para rollback, pare a stack atual, restaure a configuração anterior e selecione explicitamente a release anterior. Registros desativados anteriormente são criados a partir daqueles artefatos selados originais. Um plano desatualizado, uma saída de processo não confirmada, uma operação inacabada ou uma falha na gravação durável bloqueiam a transição; isso não é tratado como uma remoção bem-sucedida.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços compartilhados mantém seu grafo selado de produtores. Dividir uma stack mista existente ainda exige uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não fornece parada ou seleção de origem pública e persistente por aplicação, e não torna segura a troca de toda a stack sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release selecionada. Um host local, um checkout de projeto usado como `cwd` e `watch: true` não implicam que o código em execução venha desse checkout. Inspecione a identidade da release observada e o ponto de entrada de cada aplicação. Um servidor web estático empacotado não executa o Vite nem fornece HMR; editar o checkout não pode atualizar esse servidor.

A seleção persistente atual se aplica a **toda a stack**. `stack start --working-tree` altera execuções posteriores de todas as suas aplicações e exige uma parada revisada dessa stack. `project reread` preserva uma release selecionada. Atualmente não há alternância durável por aplicação entre código da árvore de trabalho e código de release. Não substitua um payload instalado nem redefina uma entrada do owner de forma privada para simular uma: isso contorna a seleção e pode se perder na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida na inicialização, na releitura e nos diagnósticos, juntamente com uma transição do owner restrita às aplicações selecionadas. Ela deve preservar outras identidades de processo, sobreviver a uma interrupção do controlador e reter a origem anterior para rollback. Até que esse contrato seja implementado e qualificado, uma stack que contém serviços científicos ou de produção compartilhados não deve ser alternada para o modo de desenvolvimento como correção de frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação a partir de uma release de produtor compilada de forma independente. A release do produtor já deve existir no repositório de releases do controlador. Obtenha seu ID e o `manifestSha256` exato com `omnitron --json release show <release-id>`; o Console mostra o mesmo digest em **Releases → Built with → Manifest SHA-256**. Registre ambos os valores na configuração do consumidor:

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

Compile o consumidor por meio do comando comum `omnitron release build`. Ele verifica os gates do produtor, o tamanho e o digest do arquivo, a entrada congelada, a origem do pacote e o destino de execução. Um arquivo antigo sem esses registros não pode ser importado. Um alias de consumidor altera o nome da aplicação na sua stack; ele não recompila o arquivo nem substitui o SDK do produtor. O consumidor carrega os bytes exatos do manifesto do produtor e seu arquivo, portanto permanece autocontido caso a release autônoma do produtor seja removida posteriormente do repositório. Importações aninhadas preservam cada referência do produtor e seus resultados independentes de gate.

Em **Releases → Artifacts**, expanda a origem de uma aplicação para visualizar o repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de manifestos. O texto e o JSON da CLI mostram a mesma origem por aplicação. Os campos de origem de nível superior do consumidor continuam descrevendo a própria compilação. Essas são entradas de compilação registradas; as observações da execução atual permanecem em **Deployment state**.

Aplicações importadas usam atualmente a instalação de release **local** verificada. Prepare e selecione a release do consumidor conforme descrito acima. O executável do Node, a ABI e a plataforma do produtor devem corresponder ao owner de execução local, e seu próprio adaptador e dependências devem permanecer dentro do arquivo. Seu diretório de trabalho padrão é o pacote instalado. Um `cwd` explícito pode nomear dados mutáveis externos, mas não deve reintroduzir código de runtime nem dependências de um checkout de desenvolvimento. Uma entrada `releaseFrom` também não pode sobrescrever `bootstrap`, `script`, `releaseEntry`, `releaseRoot` nem habilitar um observador.

A preparação verifica o código sem executar o bootstrap do produtor. Detalhes de pré-requisitos e topologia permanecem desconhecidos até que sua declaração fique disponível por meio do ciclo de vida normal da aplicação; uma importação não resolvida é informada explicitamente. Ao substituir uma release selecionada, as verificações de migração comparam o pacote real do produtor e seus arquivos de migração existentes. A ausência de proveniência anterior ou alterações em migrações já aplicadas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de alterações de provisionamento ou registro. Ela precisa de declarações de implantação capturadas pelo produtor e de um owner remoto compatível; uma importação local não concede esses recursos. Owners locais mais antigos podem executar o pacote verificado sem informar recibo de inicialização. A release selecionada e os arquivos inspecionados permanecem como evidências úteis, mas nenhum deles é apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisa de arquivos empacotados em um artefato de aplicação. Por exemplo, um gateway pode servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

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

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir seus arquivos e a stack não dever iniciar nenhum processo web. O construtor de release inclui o artefato referenciado, verifica a declaração de montagem e registra quaisquer programas de migração declarados. Compilar a primeira release do consumidor não exige uma stack em execução nem uma instalação existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O Omnitron verifica o payload instalado e monta seu diretório como somente leitura em `target`. O diagnóstico da stack na CLI e no Console informa a aplicação, o serviço e o `target` que ainda aguardam seleção. A topologia pode mostrar o serviço declarado antes de seu artefato ser instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público `@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes admitidos na sua inicialização. O bootstrap normal do Omnitron fornece `RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes que provedores eager sejam inicializados. Isso não adiciona uma dependência do Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, a vinculação do SDK, o executável do Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto com a nova saída. |
| `unavailable` | O desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam `RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto indisponível. Processos filhos verificados do bootstrap devem carregar módulos compilados a partir da mesma instalação verificada. O desenvolvimento na árvore de trabalho mantém seu caminho de carregamento comum.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados retêm a release, o manifesto, o arquivo, o commit do projeto e o commit do SDK originais do produtor. O consumidor registra separadamente a release selecionada e o alias da aplicação. A preparação local e a geração de recibo remoto usam o mesmo mapeamento de origem. Quando um owner compatível verifica uma vinculação de consumidor, a CLI e o Console agrupam suas aplicações sob essa release selecionada e mantêm cada produtor original nas evidências expandidas. Produtores diferentes dentro de uma mesma release de consumidor não são, portanto, confundidos com implantações conflitantes. Evidências de consumidor ausentes ou malformadas nunca se tornam uma seleção confirmada; recibos de inicialização legados mantêm seu significado original.
Importações remotas permanecem sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação de payload na inicialização não é um recibo de inicialização do owner de processo nem uma verificação contínua da memória em execução. Um owner mais antigo pode executar a aplicação enquanto sua identidade de inicialização permanece não informada; o SDK da aplicação não pode adicionar recursos de owner não suportados.

Para um script compilado autônomo, chame `verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho. Isso verifica a entrada real do script; variáveis de ambiente, o Git HEAD de um checkout de código-fonte e uma versão de pacote não são substitutos. DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem importar APIs de sistema de arquivos ou de processo. A análise verifica os seis campos de identidade; ela não admite um artefato nem prova que um chamador forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto antes de abrir um stream externo e preserve essa identidade de sessão durante o processamento downstream. Não rotule novamente linhas históricas nem mensagens de outro produtor com o runtime do agregador atual. Mantenha explícitas as evidências históricas ausentes.

### Empacotar uma release específica do projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando um projeto adiciona seu próprio manifesto assinado ou artefatos nativos. Preencha um diretório de staging limpo com os arquivos aprovados e, em seguida, gere os hashes antes de adicionar seu manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivos também oferece suporte a links relativos internos para grafos de dependências, ordena entradas, preserva bits de executável e remove carimbos de data/hora do sistema de arquivos. A criação exclusiva protege uma release existente quando dois construtores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça o commit do seu `pnpm-lock.yaml`. O commit selecionado do
projeto determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importador de workspace.
  O controlador resolve a configuração de registro do projeto, confere os arquivos
  compactados originais em relação aos digests SHA-512 do lockfile, verifica o commit
  de origem comum entre eles e checa os arquivos de pacote instalados. Um checkout
  paralelo do Omnitron não é necessário. Os arquivos compactados devem conter um
  `gitHead` completo; pacotes mais antigos sem essa evidência não conseguem comprovar
  seu commit de framework. As credenciais de registro pertencem à configuração do
  gerenciador de pacotes, não ao manifesto de release.
- **Arquivos compactados do framework com commit.** Um workspace pode fixar tarballs
  locais do framework no Git. Informe o commit de origem exato com `--omni-commit <sha>`.
  O construtor de release compila esse commit de forma independente a partir da origem
  selecionada, compara o conteúdo dos pacotes com os arquivos compactados, confere os
  digests SHA-512 no lockfile e verifica os arquivos de pacote instalados. Nenhum provedor
  de hospedagem ou nome de branch é obrigatório. Um manifesto gravado pelo projeto
  consumidor não consegue comprovar a origem do pacote por si só.
- **Checkout vinculado.** Para desenvolvimento do framework, aponte os links do
  workspace para um único checkout do Omnitron. O controlador compila os pacotes
  vinculados a partir de seu clone limpo. Misturar pacotes do framework vinculados e
  de registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento terminou; não significa que o release
passou nas verificações. A CLI e o Console interpretam os mesmos resultados registrados
de gates e artefatos. `release build` encerra com **0** somente quando todas as
verificações registradas passaram e nenhum artefato falhou, **1** quando há falha em
uma verificação ou artefato, e **2** quando há verificações ausentes ou inacabadas
(incluindo `--skip-gates`, tempos limite excedidos e verificações encerradas à força).
Uma falha tem precedência sobre verificações inacabadas. Sinais e exceções anteriores
de build mantêm seus códigos de saída comuns diferentes de zero.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate ou
artefato e retém o ID do release, o manifesto, os logs e os resultados individuais para
diagnóstico. Verificações de build bem-sucedidas não autorizam a implantação: a admissão
de destino, origem, runtime, função e ciclo de vida ainda é executada ao selecionar o
release.

### Escolher uma origem de SDK {#choose-an-sdk-source}

A localização do repositório e a confiança são aspectos separados. O Omnitron usa Git,
em vez da API de um provedor de hospedagem, para inspecionar o histórico de código-fonte.
GitHub, GitLab, servidores privados, espelhos e repositórios locais usam o mesmo
contrato. O repositório oficial do pacote é um padrão fornecido por seus metadados,
não um requisito da plataforma.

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

`repository` seleciona a origem real do SDK. `ref` é opcional: um `refs/heads/...`
completo exige que o commit exato pertença a esse branch; um `refs/tags/...` completo
exige que corresponda a essa tag. Omiti-lo não implica `main`. A configuração é lida a
partir do commit selecionado do projeto. A seleção segue uma única ordem: uma
substituição de build, `omnitron.framework` com commit e, por fim, os metadados de
repositório do pacote de framework fixado no lockfile. Pacotes legados sem metadados de
repositório usam o repositório declarado do pacote construtor. O desenvolvimento vinculado
usa seu checkout vinculado, a menos que uma origem explícita seja selecionada. Uma
configuração explícita inválida falha em vez de selecionar outra origem silenciosamente.

Uma substituição intencional por build substitui essa seleção:

Pelo Console ou via RPC, selecionar outro repositório de SDK ou fornecer qualquer
substituição de ambiente não vazia exige uma sessão de administrador vigente e uma
intenção de auditoria durável antes que o build comece. Scripts de origem e
configurações de ambiente para Git, gerenciadores de pacotes ou interpretadores podem
executar código como o usuário de sistema operacional do controlador. A auditoria
registra nomes de variáveis de ambiente, nunca seus valores. Um objeto de ambiente
vazio não constitui uma substituição. Operadores ainda podem compilar projetos
registrados usando as configurações de origem com commit e o ambiente existente do
controlador. A CLI local opera com o acesso existente do usuário de sistema operacional
que a invoca; a validação de ambiente ainda se aplica.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários de navegador podem validar a mesma solicitação com a função
pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`. Ela retorna o
contrato `FrameworkSource` e rejeita campos desconhecidos, refs ambíguas e credenciais;
ela não busca código nem concede permissão para compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do SDK**.
Builds comuns não precisam de campos extras. A CLI e o Console informam o repositório
selecionado, a ref e o commit exato no progresso do build. As substituições são
registradas com a solicitação de build, e o manifesto resultante retém o repositório
resolvido, o commit exato e qualquer ref necessária. O Console desativa substituições sem
acesso vigente de administrador ou quando um controlador mais antigo não informa suporte;
esses controladores mantêm seu comportamento anterior de seleção de origem.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git; URLs
que contenham senhas ou tokens HTTP são rejeitadas antes do registro da solicitação.

Os downloads do registro usam a própria configuração, autenticação e cliente HTTP do pnpm.
O workspace selecionado limpo fornece `pnpm-workspace.yaml` e `.npmrc`; a configuração
do usuário fornece as credenciais, incluindo comandos `tokenHelper` exclusivos do
usuário. Registros de escopo, TLS e opções de proxy seguem a mesma precedência da
instalação congelada. A verificação de download nunca executa hooks de ciclo de vida do
pacote nem de `.pnpmfile`. Os bytes compactados originais devem corresponder ao SHA-512
com commit antes que seu conteúdo possa comprovar a identidade do pacote.

Execute o controlador em um ambiente comum sem redirecionamentos de repositório/objetos
do Git como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de origem recusa essas
substituições porque elas podem alterar qual repositório é inspecionado. O executor de
release herda as chaves de ambiente do processo. Uma solicitação interna de registro que
exija excluir uma chave é recusada antes de iniciar um worker; um ambiente parcial não
é tratado como um ambiente de processo isolado. Os auxiliares de credenciais do Git e a
configuração de SSH permanecem disponíveis.

### Compilar a partir de origens locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece seu commit selecionado; não é
necessário um serviço de hospedagem de projetos acessível para clonar essas entradas
locais. Use um repositório de SDK local explicitamente quando seu commit estiver
disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor ainda cria clones limpos, executa a instalação congelada e os gates
declarados e verifica o conteúdo dos arquivos compactados. Dependências preparadas ou um
registro acessível são necessários; escolher o Git local não torna disponíveis pacotes
ausentes. Para um build totalmente offline, prepare essas dependências e quaisquer
fixtures de gate primeiro.

A publicação da origem é uma observação separada, feita no momento do build. Um
repositório local pode ser uma entrada de build válida sem estar publicado remotamente.
Uma falha de rede ou ancestralidade indisponível é **não verificada**, não evidência de
que um commit não esteja publicado. Branches de rastreamento remoto em cache, por si
sós, não comprovam a publicação. A política `release.requireOnRemote` da stack decide se
a publicação remota confirmada é obrigatória para implantação. Quando omitida ou `false`,
a publicação não é um pré-requisito; um release ainda deve satisfazer todos os outros
requisitos. Um `true` explícito continua sendo aplicado, inclusive para produtores
importados. Substituições de origem não ignoram gates, verificações de checksum nem essa
política. Esses estados nunca indicam onde uma aplicação está em execução. O uso offline
também exige que as origens selecionadas, as dependências e os gates declarados estejam
disponíveis nesse ambiente.

No Console, **Releases → Compilado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a contagem de pacotes. Use `--json` na CLI para
inspecionar as versões npm registradas e os digests de integridade. Em uma stack remota,
um release de registro exige um proprietário de execução verificado e um destino Node
compatível. Seu SDK de aplicação permanece exatamente o grafo empacotado identificado
pelo produtor; ele não precisa compartilhar o commit de SDK do proprietário. Uma
atualização apenas do backend pode deixar um proprietário mais antigo encarregado das
aplicações.

A admissão de release obtém evidências nativas por meio das mesmas credenciais SSH
registradas, verificação de host e endpoint privado Netron usados na instalação. Ela não
infere compatibilidade a partir da versão pública do daemon nem exige que uma aplicação
use o SDK do controlador. A sonda atual de proprietário gerenciado remoto oferece suporte
a instalações systemd no Linux; a instalação local verifica seu proprietário residente e
o executável nativo no host local. Uma alteração no proprietário ou na concessão do
controlador invalida a prova. Um proprietário indisponível, destino incompleto ou daemon
acoplado gera uma recusa antes de qualquer migração ou reinicialização de aplicação.
Corrija a condição informada e repita a verificação de release; alterar um carimbo de
build não comprova compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes de registro, ele confere o commit
exato já fixado por seus arquivos compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o pacote estático para o ambiente de gateway dessa stack. A
implantação retém os diretórios de build montados por gateways em execução e parados,
incluindo gateways mais antigos que montam um build diretamente. Um link
`current-<project>-<stack>` ausente não identifica outro build: a montagem original
permanece protegida contra a limpeza de retenção. Abas de navegador existentes mantêm
acesso aos seus recursos com hash de conteúdo quando um build mais novo é publicado.

`--keep-source` retém os clones de build após o sucesso. `--skip-gates` registra os gates
como não executados; ele não produz um release verificado adequado para uma stack que
exige esses gates.

Para executar as verificações existentes do workspace como gates de release, declare os
nomes dos seus scripts no `package.json` do workspace. Por exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando ambos os scripts
existirem. Cada um é executado por meio de `pnpm run` em ordem. Um script que falhou ou
foi interrompido deixa cada gate posterior marcado como `not-run`. Use uma definição de
gates por workspace. Um projeto que forneça tanto essa lista quanto `scripts/gates.mjs`
falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O manifesto
descreve o que foi compilado; a trilha de auditoria do daemon descreve qual release uma
stack adotou.

## Entenda o que foi compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Uma release é um build armazenado que pode ser implantado em diversas stacks; gerar ou baixar esse build não inicia nenhuma aplicação. Mantenha estas observações separadas:

| Evidência | O que ela comprova |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagens de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente dessa stack |
| Atestado | O que as sondas mediram, em qual stack e em qual horário |
| Snapshot de publicação Git | O resultado de publicação do código-fonte registrado no momento do build; novos builds consultam o origin declarado |

No Console, selecione o projeto e abra **Releases**. **Deployment state** lista suas stacks, posicionamento, contagens de aplicações em execução/configuradas e a última implantação registrada. A mesma visualização aparece nos detalhes da release e da stack. Os links de stack e release conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controller, dentro do filtro de projeto selecionado. Ela não representa uma contagem de implantações ativas. **High host load** registra quando a média de carga de cinco minutos de um host de build estava acima da quantidade de núcleos de CPU ao término das verificações; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas stacks configuradas com apenas a stack remota em execução. Uma release histórica ao lado de `test` não comprova que esses processos ainda usam aquele build após atualizações posteriores. Owners atualizados relatam recibos de inicialização verificados: o ID da release, o SHA-256 do manifesto original, o SHA-256 do artefato, o ID de inicialização e o horário da verificação acompanham cada observação de processo. O Console exibe **Launch release verified** somente quando todas as aplicações observadas em execução têm evidências de inicialização completas e consistentes. Peers ausentes, owners legados, manifestos conflitantes e releases mistas permanecem explícitos. Um recibo identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código já carregado em memória. Nunca infira a identidade da inicialização a partir do último registro de auditoria, de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma requisição de inventário com falha permanece com estado desconhecido, e não parado ou vazio. Os recibos de inicialização confiam no nó, no owner do processo e no sistema de arquivos local; eles não são atestados remotos assinados contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O owner também informa a `generation` atual da aplicação, independentemente do `launchId` do seu recibo. O leitor compartilhado exige que ambos coincidam quando o owner fornece uma generation. Isso abrange workers em thread, pools de processos e aplicações exclusivamente de workers que não possuem um único PID principal; `pid: null` não significa que essa aplicação parou. A substituição de um processo filho invalida o recibo atual. Para aplicações instaladas, a substituição automática repete a verificação do executável original e do ambiente do carregador antes de iniciar o processo. Assim que o conjunto de membros se estabiliza, o owner verifica novamente a release instalada e confirma apenas os processos filhos do supervisor e workers do pool exatos e ativos observados durante toda essa checagem. Um arquivo alterado, uma falha de admissão, um worker ausente ou uma parada concorrente mantém o motivo explicitamente como **unreported**. Portanto, a reciclagem normal de workers pode recuperar um recibo verificado sem reiniciar toda a aplicação. Um redimensionamento parcialmente concluído pode confirmar os membros reais; a prontidão e a contagem solicitada de workers permanecem observações separadas.

Uma generation obsoleta ou malformada não pode ser salva por um PID positivo. Owners mais antigos sem uma generation mantêm sua leitura baseada em PID; aplicações sem um PID principal permanecem como **unreported** até que um owner atualizado possa observar sua inicialização. Uma atualização apenas do backend não consegue inventar essa evidência ausente. Para stacks distribuídas, cada réplica física carrega sua própria generation e seu próprio recibo; uma linha agregada nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Esse comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma release atual não reportada ou histórico/inventário indisponível; `1` significa falha no comando. O JSON separa `inventory`, `history` e `runningRelease` por stack. Os formatos JSON mais antigos de `list` e `show` mantêm `deployedOn` por compatibilidade e identificam seu significado com `deploymentEvidence: "audit-history"`.

Quando faltam evidências de inicialização ou quando uma instalação pode ter mudado, use **Inspect installed files** na linha de Deployment state da stack, ou `--inspect-installed` na CLI. Essa é uma operação explícita e somente leitura disponível para visualizadores; ela nunca é executada durante a consulta periódica de status e nunca reinicia aplicações. O nó vincula sua leitura a observações recentes do owner sobre o processo, o horário de início e o ponto de entrada, e então calcula o hash dos arquivos compactados retidos e do bootstrap atual. O controller compara o SHA-256 **e a contagem de bytes** do arquivo compactado com todos os manifestos correspondentes do projeto.

O resultado separa uma release base retida das modificações instaladas. Um bootstrap alterado ou um build de framework informado diferente é classificado como **modified**. Artefatos reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos. Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória carregada não foram comprovados. Observações em disco nunca criam recibos de inicialização. Arquivos compactados ausentes, backends de nó sem suporte, selos de build indisponíveis, erros de catálogo e alterações durante a inspeção permanecem explícitos, em vez de se tornarem uma falsa correspondência. O JSON adiciona uma coleção `installed` separada sem alterar `runningRelease`; modificações, ambiguidade ou inspeção incompleta também retornam código de saída `2`.

A inspeção tem limites definidos: uma varredura por nó, no máximo 32 manipuladores de aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo compactado e 2 GiB de entrada de arquivos compactados por nó. Os subprocessos de arquivos compactados têm prazo limite de dez segundos e saída limitada; o trabalho em disco do nó tem prazo limite de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro requisições simultâneas e informa quaisquer nós excluídos pelo orçamento de tempo. Instalações maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum caminho de arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito do visualizador.

O rótulo neutro **History: test** indica uma implantação registrada. **Git: publication recorded** significa que o manifesto registrou um resultado positivo de publicação do código-fonte. **Git: unpublished source** significa que ele registrou um resultado negativo, incluindo uma fonte explicitamente local. **Git: unverified** significa que o builder não conseguiu comprovar a publicação. Esses rótulos descrevem evidências do código-fonte, e não execução em localhost, status de envio ao armazenamento de artefatos ou disponibilidade atual de um servidor Git.

Novos builds consultam as branches e tags atuais do origin declarado. Referências remotas em cache por si só não conseguem comprovar a publicação. Manifestos mais antigos mantêm a observação mais fraca de rastreamento remoto feita por seu builder; atualizar o Console não fortalece nem reescreve esses recibos. Gere o build novamente para obter a nova observação. A política de stack `requireOnRemote` existente continua avaliando o resultado registrado para que uma atualização não invalide silenciosamente releases fixadas ou o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa esse namespace ao projeto/stack canônico e escolhe o registro mais recente. Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum registro extra de projeto é necessário.

O ponto de entrada seguro para navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` para outros clientes. Ele compõe as APIs de stack e auditoria existentes sem provisionar, iniciar, parar ou implantar nada.

## Identidade de dependências {#dependency-identity}

Para desenvolvimento local de SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Sobrescritas relativas `file:` e `link:` são resolvidas a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos compactados versionados.

O pacote local transporta pacotes do workspace e sobrescritas locais de arquivos compactados `file:`. Ele solicita ao pnpm as sobrescritas efetivas, verifica o nome do pacote de cada arquivo compactado e registra sua versão e SHA-256 em `BUNDLE.json`. O destino instala esses mesmos bytes. Um arquivo compactado ausente ou fora do seu workspace de origem faz o build falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é verificada novamente antes de o pacote ser concluído; alterar um arquivo compactado durante o empacotamento faz o build falhar. O conteúdo do arquivo compactado, a configuração de resolução e os lockfiles também participam do cache de build da aplicação, incluindo substituições da mesma versão.

Dependências diretas e dependências opcionais usam a mesma sobrescrita que os consumidores transitivos. Sobrescritas de versão do registro também são mantidas. Binários específicos da plataforma são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para o Linux. Após publicar uma dependência no npm, atualize sua versão e o lockfile, exclua sua sobrescrita de arquivo compactado local e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência do registro {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o SHA-512 salvo pelo publicador. Um envio aceito, uma tag de distribuição e um tarball disponível para download podem se tornar visíveis em momentos diferentes. Baixe pelo nome do pacote e pela versão exata a partir de um cache limpo para exercitar o mesmo índice de uma instalação. Se essa leitura retornar `ETARGET` depois que o npm aceitar o envio, guarde o recibo original e tente a leitura novamente à medida que o índice do registro for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registro quanto com o recibo de preparação. Assim que todo o lote coincidir, atualize os manifestos e o lockfile em conjunto. Mantenha qualquer exceção de idade mínima de release restrita a uma versão exata e verificada do pacote. Execute dois builds a partir de checkouts limpos separados com o mesmo executável do Node, a mesma versão do pnpm e o mesmo alvo. Compare o runtime, os arquivos compactados da aplicação e os ativos estáticos e, em seguida, teste a admissão dos arquivos compactados resultantes no runtime de destino. Os registros de releases ativas continuam se referindo aos seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Deployments** no workspace do projeto ou execute `omnitron --json stack progress <project> [stack]`. Cada inicialização remota de stack atribui um único ID de operação ao provisionamento e à entrega entre seus nós. Expanda **Transfer details** para copiar esse ID, o timestamp ou a release selecionada. Duas stacks que compartilham um host e um nome de aplicação possuem observações separadas. O relatório mais recente de cada stack, nó e aplicação é mantido na memória do controller. Um controller anterior pode fornecer relatórios sem identidade de workspace. O Console mantém esses relatórios atrás de um controle explícito. Use **Audit** para inicializações registradas e **Releases** para obter evidências de qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O builder de release reproduz esse layout relativo com clones limpos de commits fixados. As ferramentas da aplicação podem usar a mesma validação por meio do ponto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de código-fonte externas, alvos fora do workspace e layouts que escapem do diretório de build isolado. As ferramentas também devem verificar se os links instalados e os manifestos de pacotes existem. Dependências publicadas não precisam de um layout com checkout irmão. Não substitua essa validação por uma contagem permitida de links: adicionar um módulo de framework não altera o fato de um layout ser reproduzível.

## Verificar o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram sobre uma release em uma stack nomeada.
Por si só, o sucesso do build não garante que a aplicação implantada funcione.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob seu lease de implantação. O projeto fornece sua implementação de sondas.
O daemon registra os resultados e a proveniência das fontes das sondas.

Para enviar, em vez disso, um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um modo de entrada: `--on-node` ou `--from`. O daemon verifica a atualidade
da atestação em relação ao histórico de implantação. Uma falha de sonda registrada
permanece uma falha; armazenar o resultado não a transforma em um gate aprovado.

## Transferir uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no cofre. Os comandos de transferência usam o armazenamento de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` reescreve objetos
quando um armazenamento é encontrado danificado; trata-se de uma operação explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em máquinas diferentes. Use o endpoint HTTPS quando os builders puderem alcançá-lo diretamente. Para um serviço MinIO vinculado ao loopback, configure o builder no host de armazenamento com seu endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket de encaminhamento privado para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja sua chave a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode indicar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Limite o escopo de um gravador aos objetos do seu projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Compilar uma release** para consultar o destino configurado. Essa inspeção lê a configuração. Confirme a entrega real publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em máquinas diferentes endereçam serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração opcional de SSH ou gravar índices no formato 2 em um bucket compartilhado.

Para um armazenamento compartilhado, emita credenciais de gravação independentes para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores PUT e GET condicionais nos objetos de seus projetos. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do pacote após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH exclusiva para encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite o encaminhamento de socket Unix e o encaminhamento reverso, o encaminhamento de agente, o X11 e a alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva de `sshd -T -C` e teste um destino permitido e um recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres de seus respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer não assinado sob as condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Reter artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o prune informa o que seria removido. A limpeza aplicada protege
as releases citadas pelos registros de implantação mais recentes. Se esse histórico
estiver indisponível ou se uma release registrada não tiver identidade, a limpeza
aplicada normal recusa a execução. Essa proteção não atesta a identidade do processo
atual; retenha explicitamente os artefatos de recuperação e investigue implantações
fora de banda antes da exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração com ferramentas do projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório
da aplicação. O Omnitron fornece transporte de nó, coordenação de implantação e
endereços de contêineres.

O ambiente de contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace
vem do nome registrado do projeto, em maiúsculas e com a pontuação substituída
por sublinhados. Os valores usam o prefixo de contêiner real da stack. Portanto,
um projeto chamado `sample` recebe `SAMPLE_PG_CONTAINER`, mesmo que seus
contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript do lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada para servidor/CLI: mantenha-o fora dos pacotes de
navegador e deixe o daemon reter as credenciais de transporte em seu cofre. A CLI
regular e os pipelines do Console continuam sendo a interface para executar e
acompanhar implantações.

### Verificar um recibo de implantação {#deployment-target}

Um Pipeline pode terminar com sucesso após preparar um build. Para saber se ele
também ativou a aplicação pretendida, verifique o destino salvo e o recibo de
execução separadamente. Os helpers em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa incondicional do Xec sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a requisição revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão de definição esperada, o destino e o digest de revisão opcional. Uma execução parametrizada não pode se qualificar. |
| A execução relatou ativação? | `deploymentConfirmed` exige sucesso para a execução e para a única etapa do Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com escopo.
Ele rejeita linhas não relacionadas de controladores mais antigos que ignoram o escopo.
Uma rota salva não concede autoridade. Para o estado atual do processo, consulte
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fixados do projeto e do runtime |
| `omnitron release list` | Listar artefatos do controlador e histórico de implantação registrado |
| `omnitron release status <project>` | Observar o posicionamento da stack, o estado do processo e o histórico de implantação separado |
| `omnitron release show <id>` | Inspecionar commits, gates e artefatos |
| `omnitron release attest <id>` | Registrar resultados de sondas para uma stack |
| `omnitron release push <id>` | Enviar para o armazenamento de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar uma release armazenada |
| `omnitron release prune` | Pré-visualizar ou aplicar a retenção |

Use `--help` em um comando para consultar o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não limpa o diretório atualmente em execução. Uma falha na transferência, na validação do arquivo ou na verificação de destino mantém os arquivos existentes da aplicação no lugar. Releases verificadas nunca instalam pacotes na chegada. O caminho explícito de pacote legado de desenvolvimento possui verificações separadas de instalação e de engine; ele não serve como alternativa para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o alvo exato de execução e o vínculo físico com o proprietário. A reutilização do recibo de outro proprietário é recusada mesmo quando os bytes do SDK coincidem. A preparação não avalia um módulo de aplicação. Uma entrada instalada deve passar pela verificação do recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados precisam ser instalados e migrados com sucesso antes da publicação de novas definições de inicialização. Se uma preparação falhar, nenhum candidato naquele nó será ativado. Migrações anteriores bem-sucedidas podem já ter sido confirmadas: não se trata de uma transação entre bancos de dados de aplicações. Use alterações de esquema compatíveis com versões anteriores e backups verificados dos bancos de dados.

A publicação preserva definições de aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização do host mantendo seus hooks e grava arquivos privados de inicialização por meio de substituição atômica de arquivos. Um snapshot privado de registro no nó oferece suporte para restaurar a configuração anterior após uma falha de publicação ou registro. Uma publicação multiarquivo pode ser interrompida; o preflight de atualização do host recusa configurações inconsistentes. A restauração da configuração por si só não comprova que os processos em execução sofreram rollback; inspecione a integridade das aplicações e o resultado da implantação.

### Compile à frente do checkout em execução {#published-source}

Suponha que um checkout limpo registrado precise permanecer na revisão A enquanto seu branch publicado já está pronto para a revisão B. Para uma operação `xec update stack-auto`, adicione um objeto `publishedSource` sob `builder` em uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. O branch em checkout, sua referência local de branch e HEAD devem concordar. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A referência local de rastreamento remoto e o branch anunciado pelo remoto devem ambos apontar para B. |
| `remoteSha256` | SHA-256 em minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma URL de fetch e uma URL de push idêntica. |

O emissor compila um snapshot limpo a partir da referência de rastreamento verificada, deixando o checkout registrado e suas dependências no lugar. Uma alteração em qualquer uma das revisões ou no remoto antes do envio bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma alteração posterior no branch não pode informar se uma operação enviada foi executada. Inspecione o recibo antes de tomar outra decisão.

Esse modo exclui `--watch`. Omita `publishedSource` para seguir o branch local. Para uma transferência de backend, verifique separadamente quaisquer [recibos históricos de montagem](./backend-handoff.md#historical-mounts).

### Prepare um gateway enquanto o site antigo atende ao tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Files. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original permanece ativo. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores revisadas de origem e destino. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua-o junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com modo `0644` pode mudar na árvore montada; esse diretório deve permanecer montado somente leitura no mesmo contêiner do gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a configuração e permite um recarregamento após a validação. Ele deve observar workers substitutos estáveis sob o mesmo master. Se uma resposta estiver ausente ou os workers divergirem, mantenha ambas as compilações, o registro da parada e o diário do destinatário. Reconcilie a operação antes de qualquer outra ação. Não repita o recarregamento.

Se um envio de gateway direto for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o diário do destinatário sem modificar o seletor ativo nem as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa apenas estática:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de staging a partir do diário de preparação. A revisão verifica a solicitação original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 verifica o único envio rejeitado intacto correspondente ao tamanho do arquivo e ao SHA-256; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa prepara em staging apenas a árvore estática sem reinstalar aplicações, alternar o seletor ou recarregar o gateway.

Para uma stack local em árvore de trabalho com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma alteração local em `lua/*.lua` comparada aos commits do Git e aos arquivos montados ativos.

`omnitron fleet publish-assets` retém separadamente ativos públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com os inventários do proprietário e da origem fixada. O recibo informa os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis aos navegadores durante uma alternância.

O protocolo de implantação usa comandos ocultos do destinatário executados como a conta de serviço inscrita, com descritores de arquivo privados `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade de descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de bloqueio, `omnitron fleet receive-static` transmite e faz a validação do arquivo via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` trata uma publicação aprovada. Execute o fluxo de implantação revisado em vez de chamar esses workers manualmente. Consulte o [guia de atualização do host](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada de daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham no preflight antes de parar o daemon. O executável Node real de um daemon bifurcado é capturado e reutilizado na reinicialização controlada, sem alterar o link global de Node do host. Atualizações via Systemd preservam o vínculo de runtime capturado da unidade. Verificações de integridade específicas de cada aplicação devem passar após a restauração.

Novos nós sem um runtime usam Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine da aplicação e use uma configuração de runtime ou supervisor com escopo explícito ao atualizar um host que executa outros softwares.
