---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, faça a atestação em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa a compilação de um artefato da sua implantação. Uma release registra o **commit do projeto** e o **commit do Omnitron** usados para compilar suas aplicações. A compilação é executada em clones limpos e armazena seus gates, artefatos e manifesto.

## Desenvolvimento local do SDK e implantações pelo registro {#local-sdk-development-and-registry-deployments}

[Configure o registro](../getting-started/package-registry.md#project) para o seu workspace. Forneça um leitor separado ao executor de compilação. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Registre em commit as versões exatas da plataforma no catálogo do pnpm e o lockfile de registro resultante. Com um checkout local do framework, `omnitron sdk init` prepara um pequeno hook do pnpm para o repositório consumidor. Faça commit desse hook e do seu lockfile atualizado. Pare as aplicações da árvore de trabalho antes de trocar suas dependências instaladas. A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física nos importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece as substituições locais e o lock do pnpm para instalações normais, comandos de teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele observa alterações no código-fonte, aguarda compilações bem-sucedidas e, em seguida, atualiza as aplicações online afetadas cuja política de observação esteja habilitada na stack local especificada. Um frontend Vite pode servir os módulos compilados dos pacotes selecionados por meio do seu caminho normal de HMR. Omita `--stack` para controlar o recarregamento das aplicações por conta própria. Use `--no-watch` para instalar o perfil separadamente. Retome com `omnitron sdk dev --stack dev`. A seleção salva persiste, mas o observador é um processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação atual de dependências e as saídas de compilação em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos backups de banco de dados das aplicações: ela permite que `sdk recover` restaure exatamente os bytes anteriores do SDK sem uma recompilação nem outra resolução de dependências. Coloque o cache em um volume de desenvolvimento com espaço suficiente para o total de bytes retidos informado. Uma recompilação pontual explícita ou uma inicialização revisada também retém uma cópia de recuperação quando a seleção já está ativa. Um acerto no cache do Turbo ainda pode substituir arquivos no diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK informa a próxima fase e apresenta a duração da fase concluída junto com o tempo total decorrido. O inventário mede os arquivos selecionados. A retenção os copia e verifica as cópias. A verificação confere novamente os arquivos originais e salva a prova de recuperação. A contagem em MiB informada abrange as dependências e as saídas geradas.

Leituras de arquivos, verificações de entrada e cópias independentes são executadas com concorrência limitada. A prova registra conteúdo, modos e links simbólicos em ordem determinística. Se a cópia falhar, todos os gravadores ativos concluem sua execução antes que o diretório privado de staging seja removido. A recuperação recusa edições externas ou uma gravação interrompida cuja propriedade não possa ser estabelecida. Pare os consumidores do código-fonte antes da recuperação; um tempo limite atingido não comprova que um gravador antigo parou.

Para uma stack da árvore de trabalho parada intencionalmente, primeiro confirme se a última parada manteve a infraestrutura. Obtenha uma nova revisão de inicialização sobre esse estado parado e forneça o digest correspondente ao observador do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O observador compila o SDK e solicita uma inicialização para essa parada. As primeiras gerações confirmadas das aplicações estabelecem os comprovantes do SDK. Se a resposta for perdida, inspecione o estado informado antes de tentar novamente. Aplicações que gerenciam o próprio HMR (`watch: false`) são reportadas separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` reporta a origem ativa e a contagem de importações verificadas. Adicione `--stack dev` para conferir os comprovantes existentes em relação às gerações atuais do proprietário. Após parar as aplicações que usam o SDK de desenvolvimento, escolha o comando correspondente à distribuição definida no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 coincidem com o lockfile congelado do registro. |
| Arquivos compactados do SDK versionados | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos instalados dos pacotes e as dependências transitivas do framework coincidem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada nas compilações de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O construtor verifica os arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição for interrompida.

## Reconstruindo um artefato {#rebuilding-an-artifact}

Uma compilação direcionada resolve os mesmos nomes de stack que o daemon. Ela lê `omnitron.stacks.json` do diretório registrado no checkout limpo e, em seguida, aplica as declarações do arquivo de ecossistema com precedência em caso de colisão de nomes. A seleção de artefatos, os programas de migração de banco de dados e os arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de stack inválido interrompe a compilação.

Registre o diretório que contém a configuração do ecossistema. O construtor clona o repositório inteiro no commit selecionado e lê essa configuração a partir do caminho registrado. Começando por lá, ele encontra o `pnpm-lock.yaml` versionado mais próximo até a raiz do repositório. O diretório desse lockfile é responsável pela instalação de dependências, pelas compilações do workspace e pelos gates. Uma configuração aninhada pode compartilhar o lockfile do monorepo. O manifesto registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como uma dependência de runtime de toda aplicação de bootstrap. Durante o empacotamento, o construtor resolve seu ponto de entrada público dentro do grafo da aplicação instalada. Uma dependência do Titan fornecida apenas por um workspace pai falha nessa verificação antes que um arquivo compactado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles versionados e o gerenciador de pacotes fixado por eles. O carimbo de data/hora de compilação em um pacote limpo do framework é o horário do commit; o registro de release grava quando a compilação foi efetivamente executada. Uma exportação do código-fonte sem metadados do Git pode fornecer `SOURCE_DATE_EPOCH` em segundos Unix inteiros para o carimbo de compilação. A CI compara o SHA-256 de dois arquivos compactados compilados e empacotados de forma independente e verifica se alterar o conteúdo de arquivos ou a permissão de execução altera o hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não identificam, por si sós, um processo em execução, nem comprovam que dependências nativas compiladas para macOS serão executadas no Linux. Use o comprovante de inicialização e o runtime do destino ao verificar uma stack.

### Escolha o armazenamento de compilação {#choose-build-storage}

O construtor nativo, o catálogo de releases, a inspeção de artefatos e a limpeza usam a mesma variável `OMNITRON_RELEASES_DIR`. Sem ela, as releases ficam em `$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa variável no ambiente tanto do controlador quanto da CLI para colocar checkouts de código-fonte, dependências de compilação instaladas, logs e artefatos em um disco dedicado.

Primeiro crie os diretórios em um disco de compilação montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ter caminho absoluto e já existir. Um disco indisponível faz a operação falhar; o Omnitron não cria um caminho de montagem substituto nem recorre ao disco do sistema. As saídas temporárias de compilação usam um diretório privado exclusivo sob a raiz temporária do sistema operacional (`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe esse diretório privado; a conclusão normal, a falha e o cancelamento o removem. O encerramento abrupto do processo de compilação pode deixar dados temporários para trás. Mantenha o caminho da raiz temporária curto quando os testes criarem sockets Unix. `--keep-source` retém os checkouts do código-fonte, mas não os arquivos temporários.

A seleção de armazenamento pertence ao host. Substituições de ambiente por compilação não podem alterar esses caminhos. Mudar o diretório não migra um catálogo existente: preserve seus artefatos e registros, e coordene qualquer realocação com as compilações e implantações ativas. Um controlador em execução deve receber a mesma configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão alvo do Node e a versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um link simbólico para todo o `node_modules` de outro checkout também reutiliza o estado do workspace e os links desse outro checkout; apenas ter lockfiles iguais não torna essa a instalação deste checkout. Em vez disso, compartilhe o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure) do gerenciador de pacotes. Em um checkout novo, execute normalmente as verificações declaradas pelo projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os pacotes necessários. Um pacote ausente é uma falha de pré-requisito. Mantenha intactos o lockfile, as verificações de integridade dos arquivos compactados e os scripts de compilação permitidos. Executar diretamente um binário de teste subjacente pode ajudar a diagnosticar uma falha, mas não comprova que o ponto de entrada normal do gerenciador de pacotes passou. As dependências nativas devem corresponder ao Node, ao sistema operacional e à arquitetura selecionados.

As verificações da cópia de trabalho cobrem os arquivos presentes durante essa execução. Para uma release, faça commit do código-fonte desejado e use o construtor existente. Ele cria clones novos, instala a partir do lockfile congelado e registra os gates e artefatos declarados. Para arquivos compactados do framework no modo vendored, forneça a revisão completa do código-fonte e um repositório local que a contenha; o construtor reproduz e verifica seus bytes. A reprodução executa o comando `pnpm run build` declarado do framework, incluindo quaisquer etapas auxiliares de geração/declaração, com as leituras de cache do Turbo desabilitadas. Ela não substitui por uma lista parcial de tarefas. O resultado deve coincidir com o SHA-512 de cada arquivo compactado versionado antes que a instalação das aplicações ou os gates sejam executados. Um repositório Git local é uma origem suportada e não exige push.

As compilações atuais de pacotes do SDK resolvem o compilador a partir do lockfile do workspace. Para um SDK histórico, mantenha as ferramentas de compilação exigidas por essa revisão no `PATH` do construtor isolado. Se seus scripts de compilação chamarem `npx`, inclua a CLI do npm empacotada com a distribuição fixada do Node.js. Execute a compilação declarada do pacote na mesma imagem, com o mesmo `PATH` e a mesma política de rede, antes de qualificar a release completa. O comprovante da compilação completa identifica os artefatos resultantes.

Um diretório de controlador isolado mantém os registros e a saída de qualificação fora do registro de um controlador em execução. Crie um diretório novo para a tentativa, deixe seu daemon parado e use o mesmo diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em um monorepo. Declare os gates por meio de `omnitron.release.gates` no `package.json` do workspace ou no arquivo `scripts/gates.mjs` existente, nunca em ambos. Sem nenhum dos dois, o manifesto registra `not-run`; um artefato não comprova que os testes passaram. `OMNITRON_HOME` isola o estado do controlador, mas não bancos de dados de teste, portas das aplicações ou serviços externos. Configure esses itens separadamente para as verificações do projeto.

### Preservar a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Um release verificado preserva o grafo de dependências de produção instalado a
partir do seu lockfile congelado. A reutilização de build calcula o hash das
regras efetivas de override do pnpm, da ordenação delas e do conteúdo dos
arquivos compactados de override locais. Arquivos qualificados por versão,
aliases, seletores específicos de pacote pai e remoções de dependência passam,
portanto, a fazer parte da mesma identidade de build sem serem convertidos nas
regras de outro gerenciador de pacotes. Alterar os bytes de um arquivo
compactado no mesmo caminho invalida a reutilização; um checkout idêntico em
outro caminho temporário não invalida; os arquivos compactados de override
locais precisam permanecer dentro do workspace selecionado e manter seus bytes
verificados.

Um pacote de código-fonte instalável via npm é uma saída diferente. As formas
de override suportadas por ele são mais restritas. Em especial, o seletor
`parent>child` do pnpm atinge um filho imediato, enquanto um override aninhado
do npm também afeta descendentes mais profundos. O Omnitron recusa qualquer
conversão não suportada em vez de ampliar seu efeito. Arquivos compactados
locais qualificados por versão também exigem o caminho de release verificado:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o destino selecionado. Ele não
flexibiliza as verificações de admissão do código-fonte, do lockfile, do
arquivo compactado ou do runtime. Consulte as definições nativas de
[semântica de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e
[semântica de overrides de bundle do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Manter a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório passam a compor a proveniência pública do build na
CLI, no Console e nos manifestos exportados. Use um auxiliar de credenciais do
Git ou um agente SSH para autenticação. Builds de release rejeitam URLs remotas
que contenham informações de usuário HTTP, senhas, parâmetros de consulta ou
fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositório locais continuam suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto
inválido**, com um motivo de recusa seguro; ele não é apresentado como um build
inacabado. O catálogo não expõe seus metadados brutos, incluindo manifestos de
produtor incorporados. A admissão verifica as mesmas identidades sem alterar
seus bytes fixados. Restaure um manifesto original verificado ou crie um novo
release usando um repositório remoto sem credenciais; editar um manifesto
selecionado invalida seu digest.

### Operações independentes por projeto {#independent-project-operations}

A equipe de um projeto pode enviar um build ao controlador pela CLI ou em **Releases → Compilar** no Console. Ambos enviam a solicitação ao mesmo serviço Netron. O ID da tarefa retornado identifica o trabalho entre os clientes. Fechar o cliente mantém a tarefa sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte à publicação. A caixa de diálogo de build do Console lê as mesmas capacidades e respeita controladores mais antigos com apenas um construtor exclusivo. Projetos diferentes podem gerar builds simultaneamente. Um envio duplicado é recusado com o ID da tarefa existente. Use esse ID para acompanhar ou cancelar a tarefa. Por padrão, o controlador inicia até dois builds, ou um em um construtor com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância de acordo com a capacidade de CPU, memória, disco e serviços de teste. Projetos adicionais aguardam na ordem de envio. Cancelar uma tarefa na fila a remove antes da instalação ou execução. Cada tarefa em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

As tarefas na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra as tarefas ativas de todos os projetos. Operadores podem cancelar uma tarefa. Visualizadores podem inspecionar seu progresso. Overrides de ambiente exigem acesso de administrador. O histórico de tarefas mantém os nomes das variáveis de ambiente e omite os respectivos valores. Após a reinicialização de um controlador, um manifesto final recupera o resultado. Uma tarefa incompleta é identificada como interrompida e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implantar um release qualificado {#deploy-a-qualified-release}

Gere o build em uma máquina compatível com o destino de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` oferece suporte a construtores de CI isolados sem um controlador operacional. Um armazenamento de releases compartilhado compatível com S3, devidamente configurado, transporta releases qualificados entre o construtor e o controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice no formato 2 usando um PUT condicional no S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas em relação ao índice atual. Os leitores verificam cada payload e o manifesto antes de instalar o release.

Atualize os controladores que publicam ou obtêm releases de um armazenamento compartilhado antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou executar um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam a própria seleção local. O endpoint S3 deve suportar PUTs condicionais e ETags fortes.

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

**Releases → Compilar um release** oferece a opção **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam a mesma tarefa. A publicação começa depois que todos os critérios de verificação (gates) são aprovados e os artefatos solicitados são compilados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione a tarefa e use `release push <id>` para reconciliar o build concluído. Um construtor isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Implantar** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Buscar e verificar** transfere um release ausente para o catálogo do controlador e repete a admissão de destino. A etapa de preparação também faz o staging dos arquivos compactados instalados para uma stack local. Operadores em stacks diferentes que solicitem o mesmo release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um comando explícito `stack start --release` pode buscar o release diretamente do armazenamento configurado. A retomada automática usa a seleção instalada.

Durante a inicialização, a CLI interativa e o Console exibem observações atualizadas dos nós e das aplicações para o projeto, a stack e o release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não concluem a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão das aplicações. A reversão (rollback) usa o release verificado anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e concessões (leases) de implantação protegem recursos diferentes. Em nós disjuntos, os projetos são implantados de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` entre 0 e 1800 na declaração da stack. O valor zero relata contenção imediatamente. `stack progress` e a visualização de implantação do Console mostram o nó ocupado e a stack que o retém. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para adquirir suas concessões em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecionar a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não
contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 obtidos do fechamento (closure) real
empacotado. O construtor usa as mesmas regras de propriedade do banco de dados
e de overrides de stack usadas na implantação. Com `--for <stack>`, ele
registra as declarações dessa stack. Sem uma stack selecionada, ele combina as
stacks configuradas e recusa vínculos conflitantes. Ele verifica arquivos
físicos e bytes de código-fonte confirmados no repositório sem avaliar código
da aplicação ou das migrações.

A proveniência de programas não comprova quais migrações foram executadas em um
banco de dados nem inventaria todos os arquivos de código-fonte importados. Um
registro pode mudar ao adicionar uma migração; a impressão digital dele é
separada do mapa imutável de arquivos de migração. O executor Kysera
compartilhado continua responsável por comparar o conteúdo das migrações
aplicadas com o histórico do banco de dados. Aplicações importadas mantêm os
registros do produtor. Registros ausentes em um artefato mais antigo significam
**desconhecido**, e um mapa de arquivos de migração vazio não comprova a
ausência de programas de migração.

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

Obtenha `trustedManifestSha256` da seleção de release revisada, de forma
independente do armazenamento inspecionado. O resultado inclui o artefato
consumidor, seu produtor e destino originais, o fechamento (closure) verificado
e o tamanho e o SHA-256 de cada arquivo solicitado. O armazenamento padrão pode
ser sobrescrito com `releasesRoot`.

A inspeção reutiliza o carregamento de releases, a extração limitada e a
verificação completa do fechamento (closure). Ela aceita um destino diferente
da máquina de inspeção e nunca importa código da aplicação, inicia um
proprietário ou registra uma instalação. Os arquivos solicitados devem ser
membros físicos regulares. O cálculo de hash é feito em streaming;
`includeContents` habilita a inclusão de no máximo 4 MiB por arquivo e 16 MiB
por requisição. É possível solicitar até 64 arquivos, além da entrada de
inicialização. Cópias temporárias privadas são removidas tanto em caso de
sucesso quanto de falha. Os limites de recursos do verificador de árvore
completa já existente continuam aplicáveis.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão
de implantação, critérios (gates) de release aprovados, comportamento da
aplicação ou segurança das migrações. Um arquivo compactado legado sem registro
de inicialização compilada, fechamento (closure) ou destino é recusado. O
carregador compartilhado verifica todos os arquivos compactados do release
selecionado; portanto, a ausência ou corrupção de um artefato irmão também
impede a inspeção.

### Use o alvo de execução correspondente {#match-the-execution-target}

Um arquivo compactado verificado da aplicação contém seu código compilado, as
dependências de produção, os pacotes opcionais instalados e os peers resolvidos.
Compile-o com o sistema operacional, a arquitetura, o binário do Node e a libc
de destino. `omnitron release show <release>` e **Releases → Compilado com**
exibem o alvo. Manifestos mais antigos exibem *Alvo não registrado*. A saída
JSON também inclui o digest do executável do Node.

A aplicação detém seu SDK completo e seu adaptador de bootstrap. A instalação
local e a remota preservam o mesmo grafo de dependências arquivado: os bytes dos
pacotes, os peers, as dependências opcionais e as identidades dos módulos
permanecem aqueles admitidos pelo build. Um proprietário atualizado de forma
independente fornece a supervisão de processos e o executável exato do Node;
ele não substitui os pacotes Titan ou Omnitron da aplicação. O commit do SDK da
aplicação e o commit do proprietário são identidades distintas e podem diferir.

Os dois caminhos utilizam a mesma extração limitada do arquivo compactado e a
mesma verificação de fechamento. Antes da execução, ambos conferem o digest e o
tamanho do arquivo compactado, o ponto de entrada compilado de inicialização, o
grafo privado de pacotes, o payload completo, o alvo e as opções permitidas do
Node. A entrega verificada é executada offline, sem instalar dependências nem
revincular o grafo. Qualquer divergência recusa a operação informando a causa;
recompile para o alvo necessário ou corrija a entrada declarada em vez de
modificar um arquivo compactado instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada
do proprietário. Ela verifica o supervisor registrado, o processo ativo, o
runtime selado e o protocolo privado 1 de execução residente do Netron. A sonda
mede o alvo com o executável real do Node do proprietário, de forma independente
do controlador e do shell de login SSH. A admissão compara plataforma,
arquitetura, versão do Node, ABI nativa, SHA-256 do executável e libc com o
produtor de cada artefato. Um commit correspondente do framework não pode
substituir essa evidência; commits distintos do framework são válidos.

O backend receptor fornece o extrator a partir do seu runtime atestado; o
proprietário fornece o vínculo de execução. O ID do proprietário, o PID e a
época do controlador são verificados antes da entrega, do registro e da
inicialização.
Um protocolo desconhecido, um daemon acoplado ou uma concessão alterada recusam
a operação. Essas verificações preservam os requisitos existentes de função e
de isolamento (fencing) de destinatários; elas não formam uma transação entre
nós. Um proprietário mais antigo pode executar o próprio SDK compatível da sua
aplicação sem reivindicar recursos mais recentes de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo compactado. Caminhos de módulo
adicionais, loaders e preloads não podem ser atestados. Após a inicialização, o
proprietário verifica o ponto de entrada da aplicação, o runtime e a árvore de
arquivos instalada. O recibo de inicialização permite que a CLI e o Console
diferenciem o histórico de entregas da release que um processo está realmente
executando.

### Interprete uma inicialização remota após perda de resposta {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Confira o recibo de inicialização do receptor, a contagem de aplicações online e a saúde da aplicação antes de repetir uma inicialização.

**Disponível na versão 0.4.16.** O controlador pode ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo limite esgotado, uma perda de conexão com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor. [Implementação](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Na mesma revisão do código-fonte, o provisionamento pode aguardar até dois minutos quando as únicas verificações pendentes forem as primeiras sondas de saúde do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação. [Alteração de provisionamento](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Fixe uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout de
desenvolvimento. A release selecionada identifica o arquivo compactado e o
manifesto usados em inicializações futuras. A configuração do projeto registrado
continua fornecendo seus diretórios de trabalho, ambiente, locais de dados e
infraestrutura. Uma stack que nunca selecionou uma release continua iniciando a
partir da sua árvore de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração distribuídos participam da verificação. Tanto o link
simbólico utilizado quanto o seu destino resolvido participam: alterar apenas o
link não pode selecionar silenciosamente outra configuração com os mesmos bytes
atuais. Todo link utilizado deve estar rastreado, incluindo links em caminhos de
diretório; seu destino resolvido deve permanecer dentro do mesmo repositório e
não pode ser uma entrada de código-fonte ignorada. As mesmas regras se aplicam a
links usados por arquivos de configuração distribuídos. Links não rastreados ou
que escapam do repositório, destinos ignorados, código importado fora do
repositório e código-fonte dentro de um submódulo Git sem seu próprio vínculo
verificado recusam a admissão.

Um erro no inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos comuns de runtime
ignorados, como segredos locais da máquina lidos explicitamente pela
configuração, continuam sendo entradas de runtime cujos bytes não são
verificados em relação ao commit da release. Essa exceção não torna admissível
código importado ignorado nem o destino ignorado de um link simbólico
utilizado. Um recibo de código-fonte não atesta todos os arquivos ou serviços
externos que um código de configuração confiável pode ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de um ponto de entrada empacotado e de um grafo completo de
   dependências de produção. Aplicações bootstrap devem resolver seu próprio
   adaptador compatível de Titan e Omnitron. Por padrão, o bootstrap empacotado
   é `dist/bootstrap.js`. Defina `releaseEntry` na aplicação para selecionar
   outro arquivo JavaScript compilado dentro do pacote dela.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação confere os arquivos compactados e os posiciona em um diretório
   privado. Ela pode ser executada enquanto a stack atende tráfego. Uma
   preparação bem-sucedida pode informar `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Os arquivos estão prontos, mas as aplicações ativas
   ainda utilizam o código anterior.
   Para uma stack local com proprietário independente,
   `declarations: "refresh-required"` indica que o controlador precisa das
   declarações deste candidato específico antes de poder revisar a preservação.
   Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual está atendendo. Inspecione quaisquer falhas de captura por
   aplicação. Confira a admissão novamente e execute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar os recursos reais antes de
   agendar a parada. Uma alocação que exige parada ainda informa esse estado.
3. Registre a seleção atual obtida com `omnitron --json stack status <project> <stack>`
   e combine uma janela de manutenção para as aplicações. Para manter bancos de
   dados e outros contêineres da stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as
   aplicações, desativa a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme cada recibo de parada antes
   de prosseguir. Omita `--keep-infrastructure` somente quando o plano revisado
   incluir a remoção de contêineres. Mantenha a release anterior ou a árvore de
   trabalho disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`.
   Verifique a prontidão das aplicações e as verificações de saúde específicas
   da origem. Uma inicialização subsequente simples, incluindo a recuperação do
   controlador, seleciona o mesmo manifesto. Recarregamentos do projeto preservam
   a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações isoladas enquanto suas definições mudam. Se o
proprietário perder uma confirmação durante a troca, inspecione a stack antes de
emitir uma inicialização explícita para concluir a operação. Conteúdo de release
alterado ou ausente bloqueia a inicialização.

Antes de testar a recuperação de falhas do controlador, confira se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação invalida o certificado anterior. Uma falha antes do
próximo certificado deixa o proprietário residente atendendo suas aplicações e
o supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas foram interrompidas e execute
o mesmo comando de inicialização com o ID da release anterior. Se a origem
original era a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos recebidos durante o período de inatividade precisam do próprio plano de
compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no
macOS ou Linux e o digest do executável do Node registrado no momento do build.
Uma alocação pertencente a outro controlador obtém sua release desse
controlador. Um gateway local que serve um diretório estático mutável na árvore
de trabalho não pode usar essa seleção de release. Uma aplicação que depende de
um script ou link simbólico fora do arquivo compactado deve empacotar essa
dependência antes de poder ser fixada.

### Alterando as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita quando uma
stack local adicionar ou remover aplicações. Uma stack de desenvolvimento sem versão fixada usa o mesmo
contrato de proprietário com sua configuração registrada. O proprietário deve anunciar
`stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a admissão de release do
Console mostram quais registros retidos serão retirados. Um proprietário mais antigo
informa a atualização necessária do proprietário antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a
   nova configuração e a nova release, incluindo arquivos compactados completos do produtor para quaisquer
   aplicações importadas. Apenas o hash do script de um worker compartilhado não fixa o
   SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário retido
   inclui aplicações já removidas da configuração de destino. Use
   `--keep-infrastructure` quando seus bancos de dados e outros contêineres precisarem permanecer ativos.
3. Inicie a nova release explicitamente. O proprietário verifica exatamente as gerações
   interrompidas, descarta observações de código-fonte obsoletas, atualiza as definições retidas
   e retira os registros fora do grafo de destino. Em seguida, ele admite a inicialização normal
   ordenada por dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma interrupção do
   controlador, inspecione o estado real do proprietário e tente novamente de forma explícita a inicialização
   selecionada. A recuperação a frio lê a mesma seleção no SQLite. A inicialização do sistema e a retomada automática
   nunca removem aplicações retidas por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e
selecione explicitamente a release anterior. Os registros retirados anteriormente são
criados a partir desses artefatos selados originais. Um plano desatualizado, um encerramento de processo
não confirmado, uma operação inacabada ou uma falha de gravação durável bloqueia a transição; isso
não é tratado como uma remoção bem-sucedida.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços
compartilhados mantém seu grafo selado do produtor. Dividir uma stack mista existente ainda exige
uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não
fornece parada pública persistente por aplicação nem seleção de origem por aplicação, e não
torna segura uma troca de toda a stack sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release selecionada.
Um host local, um checkout de projeto usado como `cwd` e `watch: true` não implicam
que o código em execução venha desse checkout. Inspecione a identidade da release observada
e o ponto de entrada de cada aplicação. Um servidor web estático empacotado não
executa Vite nem fornece HMR; editar o checkout não atualiza esse servidor.

A seleção persistente atual se aplica a **toda a stack**.
`stack start --working-tree` altera inicializações posteriores para todas as suas aplicações e
exige uma parada revisada dessa stack. `project reread` preserva uma release
selecionada. Atualmente, não há alternância durável por aplicação entre o código da árvore de trabalho
e o código de release. Não substitua um payload instalado nem redefina uma entrada do proprietário
de forma privada para simular isso: essa prática ignora a seleção e pode ser perdida na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida
na inicialização, na releitura e no diagnóstico, junto com uma transição do proprietário limitada às
aplicações selecionadas. Ela deve preservar as identidades de outros processos, sobreviver a uma
interrupção do controlador e reter a origem anterior para rollback. Até que esse
contrato seja implementado e qualificado, uma stack contendo serviços científicos ou
de produção compartilhados não deve ser alternada para o modo de desenvolvimento como correção de frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação de uma release de produtor compilada de forma independente.
A release do produtor já deve existir no repositório de releases do controlador. Obtenha
seu ID e o `manifestSha256` exato com `omnitron --json release show <release-id>`;
o Console mostra o mesmo digest em **Releases → Compilado com → SHA-256 do manifesto**.
Registre ambos os valores na configuração do consumidor:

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
verifica os gates do produtor, o tamanho e o digest do arquivo compactado, a entrada congelada, a origem do pacote
e o destino de execução. Um arquivo compactado antigo sem esses registros não pode ser importado.
Um alias no consumidor altera o nome da aplicação em sua stack; ele não recompila
o arquivo compactado nem substitui o SDK do produtor. O consumidor carrega os bytes exatos do manifesto do
produtor e seu arquivo compactado, portanto permanece autossuficiente se a release avulsa do
produtor for removida posteriormente do repositório. Importações aninhadas preservam cada
referência de produtor e seus resultados independentes de gate.

Em **Releases → Artefatos**, expanda a origem de uma aplicação para ver o repositório e o commit
do produtor, o commit do SDK, o destino e a cadeia de manifestos. O texto e o JSON da CLI
mostram a mesma origem por aplicação. Os campos de origem de nível superior do consumidor
continuam descrevendo sua própria compilação. Essas são entradas de compilação registradas; as observações atuais
de inicialização permanecem em **Estado da implantação**.

As aplicações importadas usam atualmente a instalação **local** verificada de releases.
Prepare e selecione a release do consumidor conforme descrito acima. O executável Node,
a ABI e a plataforma do produtor devem corresponder ao proprietário de execução local, e seu próprio
adaptador e suas dependências devem permanecer dentro do arquivo compactado. Seu diretório de trabalho padrão
é o pacote instalado. Um `cwd` explícito pode apontar para dados mutáveis externos,
mas não deve reintroduzir código de execução nem dependências de um checkout de
desenvolvimento. Uma entrada `releaseFrom` não pode substituir `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` nem habilitar um observador.

A preparação verifica o código sem executar o bootstrap do produtor. Os detalhes de pré-requisitos
e de topologia permanecem desconhecidos até que sua declaração esteja disponível por meio
do ciclo de vida normal da aplicação; uma importação não resolvida é informada explicitamente.
Ao substituir uma release selecionada, as verificações de migração comparam o pacote real do
produtor com seus arquivos de migração existentes. Proveniência anterior ausente ou migrações
aplicadas alteradas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes de qualquer provisionamento ou
alteração de registro. Ela precisa de declarações de implantação capturadas pelo produtor e de um
proprietário remoto compatível; uma importação local não concede essas capacidades.
Proprietários locais mais antigos podem executar o pacote verificado sem informar recibo de
inicialização. A release selecionada e os respectivos arquivos inspecionados continuam sendo evidências úteis, mas
nenhum deles é apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisar de
arquivos enviados em um artefato de aplicação. Por exemplo, um gateway pode servir o
diretório `dist/public` de uma aplicação fixada chamada `web`:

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
arquivos e a stack não dever iniciar nenhum processo web. O construtor de release inclui
o artefato referenciado, verifica a declaração de montagem e registra quaisquer programas
de migração declarados. Compilar a primeira release do consumidor não exige uma stack em execução
nem uma instalação existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O Omnitron
verifica o payload instalado e monta seu diretório em modo somente leitura em `target`.
O diagnóstico da stack na CLI e no Console informa a aplicação, o serviço e o destino
que ainda aguardam seleção. A topologia pode mostrar o serviço declarado antes que seu
artefato seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público `@omnitron-dev/omnitron/runtime`
para associar sua saída durável aos bytes admitidos para sua inicialização.
O bootstrap normal do Omnitron fornece `RUNTIME_CONTEXT` por meio da injeção de
dependências do Titan antes da inicialização dos provedores ansiosos (eager). Isso não adiciona uma dependência do
Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | A entrada compilada, o payload instalado, o vínculo do SDK, o executável Node e as opções permitidas correspondem ao recibo privado de instalação. | Registre a identidade do produtor e do consumidor junto com novas saídas. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informe proveniência desconhecida ou recuse uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam
`RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto
indisponível. Processos filhos de bootstrap verificados devem carregar módulos compilados da mesma
instalação verificada. O desenvolvimento na árvore de trabalho mantém seu caminho normal de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`,
`payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados retêm a
release, o manifesto, o arquivo compactado, o commit do projeto e o commit do SDK do produtor original.
O consumidor registra a release selecionada e o alias da aplicação separadamente.
A preparação local e a geração remota de recibos usam o mesmo mapeamento de origem.
Quando um proprietário compatível verifica um vínculo de consumidor, a CLI e o Console agrupam suas
aplicações sob essa release selecionada e retêm cada produtor original nas
evidências expandidas. Produtores diferentes em uma mesma release de consumidor, portanto,
não são confundidos com implantações conflitantes. Evidências de consumidor ausentes ou malformadas
nunca se tornam uma seleção confirmada; recibos de inicialização legados mantêm seu significado
original.
Importações remotas permanecem sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na inicialização não é um
recibo de inicialização do proprietário do processo nem uma verificação contínua da memória em execução. Um
proprietário mais antigo pode executar a aplicação enquanto sua identidade de inicialização permanece
não informada; o SDK da aplicação não pode adicionar capacidades não suportadas pelo proprietário.

Para um script compilado autônomo, chame `verifyInstalledRuntime(new URL(import.meta.url))`
antes de iniciar o trabalho. Isso verifica a entrada real do script; variáveis de ambiente,
o Git HEAD de um checkout de código-fonte e a versão de um pacote não são substitutos.
DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e
`parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem
importar APIs de sistema de arquivos ou de processo. A análise verifica os seis campos de identidade;
ela não admite um artefato nem prova que um chamador forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto antes de abrir
um fluxo externo e preserve essa identidade de sessão durante o processamento subsequente.
Não rotule novamente linhas históricas nem mensagens de outro produtor com o runtime
atual do agregador. Mantenha explícitas as evidências históricas ausentes.

### Empacotar uma release específica do projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando um
projeto adicionar seu próprio manifesto assinado ou artefatos nativos. Preencha um novo diretório
de staging com arquivos aprovados e gere os hashes antes de adicionar o manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivo compactado também oferece suporte a links
relativos internos para grafos de dependências, ordena as entradas, preserva os bits de execução
e remove os carimbos de data/hora do sistema de arquivos. A criação exclusiva protege uma release existente
quando dois construtores terminam ao mesmo tempo.

## Build e inspeção {#build-and-inspect}

Registre o projeto e faça commit do seu `pnpm-lock.yaml`. O commit selecionado
do projeto determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importador do
  workspace. O controlador resolve a configuração de registro do projeto,
  confere os pacotes compactados originais em relação aos digests SHA-512 do
  lockfile, confirma o commit de origem compartilhado por todos e inspeciona
  cada arquivo instalado no pacote. Um checkout irmão do Omnitron não é
  necessário. Os pacotes compactados precisam conter um `gitHead` completo;
  pacotes mais antigos sem essa evidência não conseguem comprovar seu commit do
  framework. As credenciais de registro pertencem à configuração do gerenciador
  de pacotes, e não ao manifesto de release.
- **Pacotes compactados do framework em commit.** Um workspace pode fixar
  tarballs locais do framework no Git. Informe o commit de origem exato com
  `--omni-commit <sha>`. O builder de releases gera o build desse commit de
  forma independente a partir da origem selecionada, compara o conteúdo dos
  pacotes com os tarballs, confere os digests SHA-512 no lockfile e inspeciona
  cada arquivo instalado no pacote. Nenhum provedor de hospedagem ou nome de
  branch é obrigatório. Um manifesto escrito pelo projeto consumidor não
  consegue comprovar a origem do pacote por si só.
- **Checkout vinculado.** Para desenvolvimento do framework, aponte os links do
  workspace para um único checkout do Omnitron. O controlador gera o build dos
  pacotes vinculados a partir do seu clone limpo. Misturar pacotes do framework
  vinculados e vindos do registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento terminou; não significa que a
release passou em suas verificações. A CLI e o Console interpretam os mesmos
resultados registrados de gates e artefatos. `release build` encerra com **0**
apenas quando todas as verificações registradas passaram e nenhum artefato
falhou, **1** quando uma verificação ou artefato falhou e **2** quando há
verificações ausentes ou inacabadas (incluindo `--skip-gates`, timeouts e
verificações encerradas à força). Uma falha tem precedência sobre verificações
inacabadas. Sinais e exceções anteriores no build preservam seus códigos de
saída diferentes de zero habituais.

O Console marca um build malsucedido como falho, exibe o motivo específico do
gate ou artefato e mantém o ID da release, o manifesto, os logs e os resultados
individuais para diagnóstico. Verificações de build bem-sucedidas não autorizam
a implantação: a admissão de destino, origem, runtime, papel e ciclo de vida
ainda é executada ao selecionar a release.

### Escolher uma origem de SDK {#choose-an-sdk-source}

A localização do repositório e a confiança são preocupações distintas. O
Omnitron usa o Git, em vez da API de um provedor de hospedagem, para
inspecionar o histórico do código-fonte. GitHub, GitLab, servidores privados,
espelhos e repositórios locais usam o mesmo contrato. O repositório do pacote
oficial é um padrão fornecido por seus metadados, não um requisito da plataforma.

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

`repository` seleciona a origem real do SDK. `ref` é opcional: uma referência
completa `refs/heads/...` exige que o commit exato pertença àquela branch; uma
referência completa `refs/tags/...` exige que ele corresponda àquela tag.
Omitir esse campo não implica `main`. A configuração é lida a partir do commit
selecionado do projeto. A seleção segue uma única ordem: uma substituição no
build, o campo `omnitron.framework` presente no commit e, por fim, os metadados
de repositório do pacote do framework fixado no lockfile. Pacotes legados sem
metadados de repositório usam o repositório declarado pelo pacote builder. O
desenvolvimento vinculado usa o checkout vinculado, a menos que uma origem
explícita seja selecionada. Uma configuração explícita inválida falha em vez de
selecionar silenciosamente outra origem.

Uma substituição deliberada por build substitui essa seleção:

Pelo Console ou por RPC, selecionar outro repositório de SDK ou fornecer
qualquer substituição de ambiente não vazia exige uma sessão atual de
administrador e uma intenção de auditoria durável antes do início do build.
Scripts de origem e configurações de ambiente para Git, gerenciadores de pacotes
ou interpretadores podem executar código como o usuário do sistema operacional
do controlador. A auditoria registra os nomes das variáveis de ambiente, nunca
seus valores. Um objeto de ambiente vazio não constitui uma substituição.
Operadores ainda podem gerar builds de projetos registrados usando as
configurações de origem em commit e o ambiente existente do controlador. A CLI
local opera com o acesso existente do usuário do sistema operacional que a
invoca; a validação de ambiente continua se aplicando.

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

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do
SDK**. Builds comuns não precisam de campos extras. A CLI e o Console exibem o
repositório selecionado, a ref e o commit exato no progresso do build. As
substituições são registradas junto com a solicitação de build, e o manifesto
resultante preserva o repositório resolvido, o commit exato e qualquer ref
exigida. O Console desabilita as substituições quando não há acesso atual de
administrador ou quando um controlador mais antigo não informa suporte; esses
controladores mantêm seu comportamento anterior de seleção de origem. As
credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git;
URLs que contenham senhas ou tokens HTTP são rejeitadas antes que a solicitação
seja registrada em log.

Os downloads do registro usam a própria configuração, autenticação e cliente
HTTP do pnpm. O workspace limpo selecionado fornece `pnpm-workspace.yaml` e
`.npmrc`; a configuração do usuário fornece as credenciais, incluindo comandos
`tokenHelper` exclusivos do usuário. Registros por escopo, TLS e opções de proxy
seguem a mesma precedência da instalação congelada. A verificação de download
nunca executa hooks de ciclo de vida de pacotes nem de `.pnpmfile`. Os bytes
compactados originais precisam corresponder ao SHA-512 registrado em commit
antes que seu conteúdo possa estabelecer a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório
ou de objetos do Git, como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação
de origem recusa essas substituições porque elas podem alterar qual repositório
é inspecionado. O executor de releases herda as chaves presentes no ambiente.
Uma solicitação interna de registro que exija a remoção de uma chave é recusada
antes de iniciar um worker; um ambiente parcial não é tratado como um ambiente
de processo isolado. Auxiliares de credenciais do Git e a configuração SSH
continuam disponíveis.

### Fazer build a partir de fontes locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece seu commit selecionado; não
é necessário ter um serviço de hospedagem acessível para clonar essas entradas
locais. Use um repositório local de SDK explicitamente quando o commit dele
estiver disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O builder continua criando clones limpos, executando a instalação congelada e
os gates declarados, e verificando o conteúdo dos pacotes compactados. São
necessárias dependências preparadas ou um registro acessível; escolher o Git
local não torna disponíveis pacotes ausentes. Para um build totalmente offline,
prepare primeiro essas dependências e quaisquer fixtures dos gates.

A publicação da origem é uma observação separada feita em tempo de build. Um
repositório local pode ser uma entrada de build válida sem estar publicado
remotamente. Uma falha de rede ou ancestralidade indisponível é **não
verificada**, e não evidência de que um commit não foi publicado. Branches de
rastreamento remoto em cache, por si só, não comprovam a publicação. A política
`release.requireOnRemote` da stack decide se a publicação remota confirmada é
necessária para a implantação. Quando omitida ou definida como `false`, a
publicação não é um pré-requisito; uma release ainda precisa atender a todos os
demais requisitos. Um valor explícito `true` continua sendo exigido, inclusive
para produtores importados. Substituições de origem não ignoram gates,
verificações de checksum nem essa política. Esses estados nunca indicam onde
uma aplicação está em execução. O uso offline também exige que as origens
selecionadas, as dependências e os gates declarados estejam disponíveis nesse
ambiente.

No Console, **Releases → Gerado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a contagem de pacotes. Use `--json` na CLI
para inspecionar as versões npm registradas e os digests de integridade. Em uma
stack remota, uma release vinda do registro exige um proprietário de execução
verificado e um alvo Node compatível. O SDK da aplicação continua sendo o grafo
empacotado exato identificado pelo produtor; ele não precisa compartilhar o
commit de SDK do proprietário. Uma atualização apenas do backend pode deixar um
proprietário mais antigo no comando das aplicações.

A admissão de release obtém evidências nativas por meio das mesmas credenciais
SSH registradas, verificação de host e endpoint Netron privado usados na
instalação. Ela não infere compatibilidade a partir da versão pública do daemon
nem exige que uma aplicação use o SDK do controlador. A sonda remota atual do
proprietário gerenciado oferece suporte a instalações Linux com systemd; a
instalação local verifica seu proprietário residente e o executável nativo no
host local. Uma alteração no proprietário ou na concessão do controlador
invalida a prova. Um proprietário indisponível, um alvo incompleto ou um daemon
acoplado resulta em recusa antes de qualquer migração ou reinício da aplicação.
Corrija a condição indicada e repita a verificação da release; alterar um
carimbo de build não estabelece compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes do registro, ele verifica o
commit exato já fixado pelos seus pacotes compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente de gateway daquela
stack. A implantação mantém os diretórios de build montados por gateways em
execução e parados, incluindo gateways mais antigos que montam um build
diretamente. Um link `current-<project>-<stack>` ausente não identifica outro
build: a montagem original continua protegida contra a limpeza de retenção. As
abas existentes do navegador mantêm acesso aos seus assets com hash de conteúdo
quando um build mais recente é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates`
registra os gates como não executados; isso não produz uma release verificada
adequada para uma stack que exija esses gates.

Para executar as verificações existentes do workspace como gates de release,
declare os nomes dos seus scripts no `package.json` do workspace. Por exemplo,
defina `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando ambos
os scripts existirem. Cada um é executado em ordem por meio de `pnpm run`. Um
script que falha ou é interrompido deixa cada gate posterior marcado como
`not-run`. Use uma única definição de gates por workspace. Um projeto que
forneça tanto essa lista quanto `scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O
manifesto descreve o que foi gerado; a trilha de auditoria do daemon descreve
qual release uma stack assumiu.

## Entenda o que está construído e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Uma release é um build armazenado que pode ser
implantado em diversas stacks; construí-la ou baixá-la não inicia nenhuma
aplicação. Mantenha essas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagens de aplicações e alcançabilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente dessa stack |
| Atestado | O que as sondas mediram, em qual stack e em qual momento |
| Snapshot de publicação no Git | O resultado registrado da publicação do código-fonte no momento do build; novos builds consultam a origem declarada |

No Console, selecione o projeto e abra **Releases**. **Estado da implantação**
lista suas stacks, o posicionamento, as contagens de aplicações em
execução/configuradas e a última implantação registrada. A mesma visualização
aparece nos detalhes da release e da stack. Links entre stacks e releases
conectam essas visualizações. A lista de artefatos contabiliza o armazenamento
no controlador, dentro do filtro de projeto selecionado. Ela não é uma contagem
de implantações ativas. **Alta carga do host** registra quando a média de carga
de cinco minutos de um host de build ficou acima do número de núcleos de CPU ao
término das verificações; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas
stacks configuradas em que apenas a stack remota está em execução. Uma release
histórica ao lado de `test` não comprova que esses processos ainda usam aquele
build após atualizações posteriores. Owners atualizados reportam comprovantes de
inicialização verificados: o ID da release, o SHA-256 do manifesto original, o
SHA-256 do artefato, o ID de inicialização e o horário de verificação
acompanham cada observação de processo. O Console exibe **Release de
inicialização verificada** apenas quando todas as aplicações em execução
observadas têm evidências de inicialização completas e consistentes. Pares
ausentes, owners legados, manifestos conflitantes e releases mistas permanecem
explícitos. Um comprovante identifica o artefato admitido na inicialização; ele
não inspeciona continuamente o código já carregado em memória. Nunca infira a
identidade de inicialização a partir do último registro de auditoria, do nome de
um diretório ou de um marcador de cache de build. Um nó inacessível ou uma
requisição de inventário com falha permanece com estado desconhecido, e não como
parado ou vazio. Os comprovantes de inicialização confiam no nó, no seu owner
de processo e no sistema de arquivos local; eles não são atestados remotos
assinados contra um host comprometido ou outro processo com os mesmos
privilégios de usuário do sistema operacional.

O owner também reporta a `generation` atual da aplicação, de forma independente
do `launchId` do seu comprovante. O leitor compartilhado exige que esses valores
correspondam quando o owner fornece uma geração. Isso abrange thread workers,
pools de processos e aplicações apenas de workers que não têm um único PID
principal; `pid: null` não significa que uma aplicação desse tipo parou. A
substituição de um processo filho invalida o comprovante atual. Para aplicações
instaladas, a substituição automática repete a verificação original do
executável e do ambiente do loader antes de criar o novo processo. Assim que o
conjunto de membros se estabiliza, o owner verifica novamente a release
instalada e confirma apenas os filhos exatos e ativos do supervisor e os workers
de pool observados durante toda essa checagem. Um arquivo alterado, uma
admissão que falhou, um worker ausente ou uma parada concorrente mantêm o motivo
explicitamente como **não reportado**. A reciclagem normal de workers pode,
portanto, recuperar um comprovante verificado sem reiniciar toda a aplicação. Um
redimensionamento parcialmente concluído pode confirmar os membros reais; a
prontidão e a contagem de workers solicitada permanecem observações separadas.

Uma geração obsoleta ou malformada não pode ser compensada por um PID positivo.
Owners mais antigos sem geração mantêm a leitura baseada em PID; aplicações sem
um PID principal permanecem como **não reportado** até que um owner atualizado
possa observar sua inicialização. Uma atualização apenas do backend não consegue
inventar essa evidência ausente. Em stacks distribuídas, cada réplica física
carrega sua própria geração e seu próprio comprovante; uma linha agregada nunca
substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Esse comando somente leitura usa o mesmo modelo do Console. O código de saída
`0` significa que as observações disponíveis resolvem o relatório; `2`
significa evidência incompleta, incluindo uma release atual não reportada ou
histórico/inventário indisponível; `1` significa falha do comando. O JSON separa
`inventory`, `history` e `runningRelease` por stack. O JSON mais antigo de
`list` e `show` mantém `deployedOn` por compatibilidade e identifica seu
significado com `deploymentEvidence: "audit-history"`.

Quando a evidência de inicialização estiver ausente ou uma instalação puder ter
sido alterada, use **Inspecionar arquivos instalados** na linha de Estado da
implantação da stack, ou `--inspect-installed` na CLI. Essa é uma operação
explícita e somente leitura disponível para visualizadores; ela nunca é
executada durante a consulta periódica de status (polling) e nunca reinicia
aplicações. O nó vincula sua leitura a observações recentes do owner sobre o
processo, o horário de início e o ponto de entrada; em seguida, calcula o hash
dos arquivos compactados retidos e do bootstrap atual. O controlador compara o
SHA-256 **e a contagem de bytes** de cada arquivo compactado com todos os
manifestos de projeto correspondentes.

O resultado separa uma release base retida das modificações instaladas. Um
bootstrap alterado ou um build diferente do framework reportado aparece como
**modificado**. Artefatos reutilizados podem corresponder a várias releases:
todos os candidatos permanecem visíveis como ambíguos. Um bootstrap
correspondente é apenas uma verificação parcial da instalação; outros arquivos e
a memória carregada não foram comprovados. Observações em disco nunca criam
comprovantes de inicialização. Arquivos compactados ausentes, backends de nó não
suportados, carimbos de build indisponíveis, erros de catálogo e alterações
durante a inspeção permanecem explícitos, em vez de gerarem uma falsa
correspondência. O JSON adiciona uma coleção `installed` separada sem alterar
`runningRelease`; modificações, ambiguidade ou inspeção incompleta também
retornam o código de saída `2`.

A inspeção tem limites definidos: uma varredura por nó, no máximo 32 handles de
aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo
compactado e 2 GiB de entrada de arquivos compactados por nó. Subprocessos de
processamento de arquivos compactados têm prazos de dez segundos e saída
limitada; o trabalho em disco do nó tem prazo de 45 segundos. Uma stack
inspeciona no máximo 16 nós com quatro requisições simultâneas e reporta
quaisquer nós excluídos pelo limite de tempo. Instalações maiores ou fontes
ausentes exigem uma investigação de integridade separada. Nenhum caminho de
arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito do
visualizador.

O rótulo neutro **Histórico: test** indica uma implantação registrada. **Git:
publicação registrada** significa que o manifesto registrou um resultado
positivo de publicação do código-fonte. **Git: código-fonte não publicado**
significa que ele registrou um resultado negativo, incluindo uma origem
explicitamente local. **Git: não verificado** significa que o builder não
conseguiu estabelecer a publicação. Esses rótulos descrevem evidências sobre o
código-fonte, não a execução em localhost, o status de upload no repositório de
artefatos ou a disponibilidade atual de um servidor Git.

Novos builds consultam os branches e tags atuais da origem declarada. Apenas
referências remotas em cache não conseguem estabelecer a publicação. Manifestos
mais antigos mantêm a observação mais fraca de rastreamento remoto feita por
seu builder; atualizar o Console não fortalece nem reescreve esses comprovantes.
Faça um novo build para obter a nova observação. A política de stack
`requireOnRemote` existente continua avaliando o resultado registrado para que
uma atualização não invalide silenciosamente releases fixadas nem o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de
implantação associa esse namespace ao par projeto/stack canônico e escolhe o
registro mais recente. Registros conflitantes ou carimbos de data/hora inválidos
permanecem como incerteza explícita; nenhum registro adicional de projeto é
necessário.

O ponto de entrada compatível com navegador
`@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`,
`stackDeploymentHistory` e `readSourcePublication` para outros clientes. Ele
compõe as APIs existentes de stack e auditoria sem provisionar, iniciar, parar
ou implantar nada.

## Identidade das dependências {#dependency-identity}

Para desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou
atualizar o hook gerenciado do pnpm. Overrides relativos `file:` e `link:` são
resolvidos a partir do workspace consumidor no perfil de desenvolvimento,
incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes
publicados ou `omnitron sdk vendored` para arquivos compactados commitados no
repositório.

O bundle local reúne os pacotes do workspace e os overrides locais `file:`
baseados em arquivos compactados. Ele consulta o pnpm para obter os overrides
efetivos, verifica o nome do pacote em cada arquivo compactado e registra sua
versão e seu SHA-256 em `BUNDLE.json`. O destino instala exatamente esses mesmos
bytes. Um arquivo compactado ausente ou situado fora do workspace de origem faz
o build falhar, em vez de selecionar silenciosamente o pacote publicado. A cópia
é conferida novamente antes da conclusão do bundle; alterar um arquivo
compactado durante o empacotamento faz o build falhar. O conteúdo dos arquivos
compactados, a configuração de resolução e os lockfiles também participam do
cache de build da aplicação, incluindo substituições da mesma versão.

Dependências diretas e dependências opcionais usam o mesmo override que os
consumidores transitivos. Overrides de versão do registro também são mantidos.
Binários específicos de plataforma são instalados no destino; uma árvore
`node_modules` do macOS nunca é copiada para o Linux. Após publicar uma
dependência no npm, atualize sua versão e seu lockfile, remova o override local
baseado em arquivo compactado e verifique uma instalação limpa antes da
implantação.

### Verifique uma dependência no registro {#promoting-a-dependency-from-npm}

Em uma release coordenada do Xec ou do Kysera, compare cada versão exata com o
SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um
tarball disponível para download podem se tornar visíveis em momentos
diferentes. Baixe pelo nome do pacote e pela versão exata a partir de um cache
limpo para exercitar o mesmo índice usado em uma instalação. Se essa leitura
retornar `ETARGET` após o npm aceitar o upload, mantenha o comprovante original
e repita a leitura conforme o índice do registro for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade informada pelo
registro quanto com o comprovante de preparação. Assim que todo o lote
corresponder, atualize os manifestos e o lockfile em conjunto. Mantenha qualquer
exceção de idade mínima de release restrita a uma versão exata e verificada do
pacote. Execute dois builds a partir de checkouts limpos separados com o mesmo
executável do Node, a mesma versão do pnpm e o mesmo alvo. Compare o runtime,
os arquivos compactados da aplicação e os assets estáticos e, em seguida, teste
a admissão dos arquivos compactados resultantes no runtime de destino. Os
registros de releases ativas continuam se referindo aos seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute
`omnitron --json stack progress <project> [stack]`. Cada inicialização remota de
stack atribui um único ID de operação ao provisionamento e à entrega nos seus
nós. Expanda **Detalhes da transferência** para copiar esse ID, o carimbo de
data/hora ou a release selecionada. Duas stacks que compartilham um host e um
nome de aplicação têm observações separadas. O relatório mais recente de cada
stack, nó e aplicação é mantido na memória do controlador. Uma versão anterior
do controlador pode fornecer relatórios sem identidade de workspace. O Console
mantém esses relatórios atrás de um controle explícito. Use **Auditoria** para
consultar inicializações registradas e **Releases** para obter evidências de
qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron.
O builder de releases reproduz esse layout relativo com clones limpos de commits
fixados. As ferramentas da aplicação podem usar essa mesma validação por meio do
ponto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de código-fonte externas, alvos fora do
workspace e layouts que escapem do diretório isolado de build. As ferramentas
também precisam verificar se os links instalados e os manifestos de pacote
existem. Dependências publicadas não precisam de um layout de checkout irmão.
Não substitua essa validação por uma contagem permitida de links: adicionar um
módulo ao framework não altera se um layout é reproduzível.

## Verifique o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram sobre uma release em uma stack nomeada;
o sucesso do build, por si só, não comprova que a aplicação implantada funciona.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob seu lease de implantação. O projeto fornece a implementação das sondas.
O daemon registra os resultados e a procedência das fontes das sondas.

Para enviar um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um único modo de entrada: `--on-node` ou `--from`. O daemon verifica se a
atestação está atualizada em relação ao histórico de implantação. Uma falha de
sonda registrada continua sendo uma falha; armazenar o resultado não a
transforma em um gate aprovado.

## Mova uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no cofre. Os comandos de transferência usam o repositório de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` regrava objetos
quando o repositório é encontrado danificado; trata-se de uma operação explícita
de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em máquinas diferentes. Use o endpoint HTTPS quando os builders conseguirem acessá-lo diretamente. Para um serviço MinIO vinculado ao endereço de loopback, configure o builder no host de armazenamento com o endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket privado de encaminhamento para cada transferência. A CLI, os jobs de build e o Console compartilham a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja sua chave a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode referenciar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital do servidor SSH pelo registro do nó ou por outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja cada credencial de escrita aos objetos do próprio projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Build a release** para consultar o destino configurado. Essa inspeção apenas lê a configuração. Confirme a entrega real publicando uma release verificada, fazendo pull em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada interrompe a transferência. Repetir a operação confere o índice no S3. Endpoints de loopback em máquinas distintas apontam para serviços separados, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um repositório compartilhado, emita credenciais de escrita independentes para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos escritores permissão de PUT e GET condicionais nos objetos do próprio projeto. Mantenha a identidade administrativa no host de armazenamento. Teste o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do archive após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH dedicada apenas a encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite encaminhamento de socket Unix e encaminhamento reverso, encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e deixe as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste tanto um destino permitido quanto um destino recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres de seus respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer não assinado nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retenha artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o prune informa o que removeria. Quando aplicado, o prune protege
as releases citadas pelos registros de implantação mais recentes. Se esse
histórico estiver indisponível ou uma release registrada não tiver identidade,
a execução normal do prune aplicado é recusada. Essa proteção não atesta a
identidade atual dos processos; retenha explicitamente os artefatos de
recuperação e investigue implantações fora de banda antes da exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração com ferramentas do projeto {#project-tool-integration}

Sondas e ferramentas de conta específicas da aplicação pertencem ao repositório
da aplicação. O Omnitron fornece o transporte entre nós, a coordenação de
implantação e os endereços dos contêineres.

O ambiente dos contêineres usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace vem
do nome registrado do projeto, em maiúsculas e com a pontuação substituída por
sublinhados. Os valores usam o prefixo real de contêiner da stack. Um projeto
chamado `sample` recebe, portanto, `SAMPLE_PG_CONTAINER`, mesmo que seus
contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem incorporar sua identidade ao framework.

Ferramentas TypeScript do lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada de servidor/CLI: mantenha-o fora dos bundles de
navegador e deixe que o daemon mantenha as credenciais de transporte no seu
cofre. Os pipelines regulares da CLI e do Console continuam sendo a interface
para executar e acompanhar implantações.

### Verifique um recibo de implantação {#deployment-target}

Um Pipeline pode terminar com sucesso depois de preparar um build. Para saber se
ele também ativou a aplicação pretendida, verifique o alvo salvo e o recibo de
execução separadamente. Os auxiliares em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O alvo vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o alvo e o digest de revisão opcional. Uma execução parametrizada não pode se qualificar. |
| Houve relato de ativação? | `deploymentConfirmed` exige sucesso na execução e na única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Ele rejeita linhas não relacionadas vindas de controladores mais antigos
que ignoram o escopo. Uma rota salva não concede autoridade. Para o estado atual
do processo, consulte
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Gera o build dos commits fixados do projeto e do runtime |
| `omnitron release list` | Lista os artefatos do controlador e o histórico de implantação registrado |
| `omnitron release status <project>` | Observa o posicionamento da stack, o estado dos processos e o histórico de implantação separado |
| `omnitron release show <id>` | Inspeciona commits, gates e artefatos |
| `omnitron release attest <id>` | Registra os resultados das sondas para uma stack |
| `omnitron release push <id>` | Envia para o repositório de artefatos configurado |
| `omnitron release pull <id>` | Baixa e verifica uma release armazenada |
| `omnitron release prune` | Visualiza ou aplica a política de retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Prepare sem danificar o release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não limpa o diretório atualmente em execução. Uma falha na transferência, na conferência do arquivo compactado ou na checagem do destino mantém os arquivos existentes da aplicação no lugar. Releases verificados nunca instalam pacotes na chegada. O caminho explícito de bundle de desenvolvimento legado tem checagens separadas de instalação e de engine; ele não atua como fallback para um release verificado rejeitado.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o destino exato de execução e a vinculação física ao proprietário. A reutilização do recibo de outro proprietário é recusada mesmo quando os bytes do SDK coincidem. A preparação não avalia nenhum módulo da aplicação. Uma entrada instalada precisa passar pela checagem de recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em um app de desenvolvimento.

Em cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de boot. Se uma preparação falhar, nenhum candidato naquele nó será ativado. Migrações anteriores bem-sucedidas já podem ter sido confirmadas (commit): isso não é uma transação entre os bancos de dados das aplicações. Use alterações de esquema compatíveis com versões anteriores e backups verificados dos bancos de dados.

A publicação preserva as definições de aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização de host mantendo seus hooks e grava os arquivos privados de boot por meio de substituição atômica de arquivo. Um snapshot privado de registro no nó permite restaurar a configuração anterior após uma falha de publicação/registro. Uma publicação com múltiplos arquivos pode ser interrompida; o preflight de atualização de host recusa configurações inconsistentes. A restauração da configuração, por si só, não comprova que os processos em execução foram revertidos; inspecione a saúde da aplicação e o resultado da implantação.

### Faça o build à frente do checkout em execução {#published-source}

Suponha que um checkout registrado e limpo precise permanecer na revisão A enquanto a branch publicada já está pronta para a revisão B. Para uma operação `xec update stack-auto`, adicione um objeto `publishedSource` em `builder` dentro de uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua ref local de branch e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A ref local de rastreamento remoto e a branch anunciada pelo remoto devem apontar ambas para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor gera um snapshot limpo a partir da ref de rastreamento verificada, preservando o checkout registrado e suas dependências no lugar. Qualquer alteração em uma das revisões ou no remoto antes do envio bloqueia a atualização. Mantenha a mesma política durante a revisão, a preparação, a ativação e a reconciliação após uma resposta perdida. Uma mudança posterior de branch não informa se uma operação já enviada foi executada. Inspecione o recibo dessa operação antes de tomar outra decisão.

Esse modo exclui `--watch`. Omita `publishedSource` para acompanhar a branch local. Para um handoff de backend, verifique separadamente quaisquer [recibos de montagem históricos](./backend-handoff.md#historical-mounts).

### Faça o staging de um gateway enquanto o site antigo atende tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Files. A partir de um checkout de controlador já compilado e com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original continua no ar. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` checa a infraestrutura em execução e as árvores de origem e destino revisadas. Um retorno também checa a geração selecionada.

Se o release alterar um único módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua essa opção junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com modo `0644` pode ser alterado na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário confere os bytes montados, testa a configuração e permite um único reload após a verificação. Ele deve observar workers substitutos estáveis sob o mesmo master. Se faltar uma resposta ou os workers divergirem, preserve ambos os builds, o registro de parada e o journal do destinatário. Reconcilie a operação antes de executar outra ação. Não repita o reload.

`omnitron fleet publish-assets` retém separadamente os ativos públicos imutáveis. Escolha um ID de nó ou `--local` e informe `--request` com o proprietário e os inventários de origem fixados. O recibo relata os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis para os navegadores durante uma troca.

O protocolo de implantação usa três comandos ocultos do destinatário. `omnitron fleet stage-static` verifica uma árvore enviada, `omnitron fleet select-static` checa ou alterna o seletor direto e `omnitron fleet gateway-operation` trata uma publicação aprovada. Execute o fluxo de implantação revisado em vez de chamar esses workers manualmente. Consulte o [guia de atualização de host](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release desatualizados falham no preflight antes da parada do daemon. O executável real do Node de um daemon criado por fork é capturado e reutilizado na reinicialização controlada, sem alterar o link global do Node no host. Atualizações via Systemd preservam a vinculação de runtime da unidade capturada. As verificações de saúde específicas da aplicação devem passar após a restauração.

Novos nós sem um runtime usam o Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine das aplicações e use uma configuração de runtime ou de supervisor com escopo explícito ao atualizar um host que execute outros softwares.
