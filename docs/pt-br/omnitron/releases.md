---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Compile a partir de commits fixados do projeto e do runtime, verifique artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "5f0f087436352d88"
---

# Releases e verificação {#releases-and-verification}

`omnitron release` separa a compilação de um artefato da sua implantação. Um
release registra o **commit do projeto** e o **commit do Omnitron** usados para
compilar suas aplicações. O build é executado em clones limpos e armazena seus
gates, artefatos e manifesto.

## Desenvolvimento local do SDK e implantações via registro {#local-sdk-development-and-registry-deployments}

[Configure o registro](../getting-started/package-registry.md#project) para o seu workspace. Forneça ao runner de build um leitor separado. Verifique se as versões fixadas estão disponíveis antes de criar um release.

Faça commit das versões exatas da plataforma no seu catálogo do pnpm e do
lockfile de registro resultante. Com um checkout local do framework,
`omnitron sdk init` prepara um pequeno hook do pnpm para o repositório
consumidor. Faça commit desse hook e do seu lockfile atualizado. Pare as
aplicações da árvore de trabalho antes de alternar suas dependências
instaladas. A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando compila os pacotes selecionados e verifica sua resolução física entre
os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais e o lock do pnpm para instalações normais, comandos de
teste e IDEs. Mantenha o comando em execução enquanto edita a plataforma. Ele
observa alterações no código-fonte, aguarda builds bem-sucedidos e, em seguida,
atualiza as aplicações online afetadas cuja política de observação esteja
habilitada na stack local indicada. Um frontend Vite pode servir os módulos
compilados dos pacotes selecionados por meio do seu caminho normal de HMR. Omita
`--stack` para gerenciar o recarregamento das aplicações por conta própria. Use
`--no-watch` para instalar o perfil separadamente. Retome com
`omnitron sdk dev --stack dev`. A seleção salva persiste, mas o watcher é um
processo em primeiro plano: ele para quando esse comando é encerrado.

Alterar a seleção primeiro retém a instalação atual de dependências e as saídas
de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups de banco de dados das aplicações: ela permite que `sdk recover` restaure
exatamente os bytes anteriores do SDK sem um rebuild nem outra resolução de
dependências. Coloque o cache em um volume de desenvolvimento com espaço
suficiente para os bytes retidos informados. Um rebuild pontual explícito ou uma
inicialização revisada também retém uma cópia de recuperação quando a seleção já
está ativa. Um acerto de cache do Turbo ainda pode substituir arquivos no
diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK informa o nome da
próxima fase e exibe a duração da fase concluída junto com o tempo total
decorrido. O inventário mede os arquivos selecionados. A retenção os copia e
verifica as cópias. A verificação confere novamente os arquivos originais e
salva a prova de recuperação. A contagem informada em MiB abrange dependências e
saídas geradas.

Leituras de arquivos, verificações de entrada e cópias independentes são
executadas com concorrência limitada. A prova registra conteúdo, modos e links
simbólicos em ordem determinística. Se a cópia falhar, todos os gravadores
ativos são concluídos antes que o diretório privado de staging seja removido. A
recuperação recusa edições externas ou uma gravação interrompida cuja
propriedade não possa ser estabelecida. Pare os consumidores de código-fonte
antes da recuperação; um timeout não é prova de que um gravador antigo parou.

Para uma stack da árvore de trabalho parada intencionalmente, primeiro confirme
que a última parada reteve a infraestrutura. Obtenha uma nova revisão de
inicialização nesse estado parado e, em seguida, forneça o digest correspondente
ao watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O watcher compila o SDK e solicita uma única inicialização para essa parada. As
primeiras gerações confirmadas das aplicações estabelecem os recibos do SDK. Se
a resposta for perdida, inspecione o estado informado antes de tentar novamente.
Aplicações que gerenciam seu próprio HMR (`watch: false`) são informadas
separadamente. Adicione `--no-watch` para uma única inicialização revisada.

`omnitron --json sdk status` informa a origem ativa e a contagem de importações
verificadas. Adicione `--stack dev` para conferir os recibos existentes em
relação às gerações atuais do proprietário.
Após parar as aplicações que usam o SDK de desenvolvimento, escolha o comando que corresponde à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile de registro congelado. |
| Arquivos compactados do SDK com commit | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos dos pacotes instalados e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada em builds de release. Para um release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O builder verifica os arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Recompilando um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e, em seguida,
aplica as declarações do arquivo de ecossistema com precedência em caso de
colisão de nomes. A seleção de artefatos, os programas de migração de banco de
dados e os arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de
stack inválido interrompe o build.

Registre o diretório que contém a configuração do ecossistema. O builder clona
o repositório inteiro no commit selecionado e lê essa configuração a partir do
seu caminho registrado. Começando dali, ele encontra o `pnpm-lock.yaml` com
commit mais próximo até a raiz do repositório. O diretório desse lockfile é o
responsável pela instalação de dependências, pelos builds do workspace e pelos
gates. Uma configuração aninhada pode compartilhar o lockfile do monorepo. O
manifesto registra seu caminho relativo em `project.directory`.

Declare `@omnitron-dev/titan` como uma dependência de runtime de toda aplicação
de bootstrap. Durante o empacotamento, o builder resolve seu ponto de entrada
público dentro do grafo da aplicação instalada. Uma dependência do Titan
fornecida apenas por um workspace pai falha nessa verificação antes que um
arquivo compactado seja gravado.

Compile a partir de commits limpos do projeto e do framework com os lockfiles
registrados no repositório e o gerenciador de pacotes fixado por eles. O
timestamp de build em um pacote limpo do framework é a hora do commit; o
registro do release informa quando o build realmente foi executado. Uma
exportação de código-fonte sem metadados Git pode fornecer `SOURCE_DATE_EPOCH`
em segundos Unix inteiros para o carimbo de build. A CI compara o SHA-256 de
dois arquivos compactados compilados e empacotados de forma independente e
verifica se alterar o conteúdo do arquivo ou a permissão de execução muda o
hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não
identificam, por si só, um processo em execução nem provam que dependências
nativas compiladas para macOS serão executadas no Linux. Use o recibo de
inicialização e o runtime do destino ao verificar uma stack.

### Escolha o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a limpeza
usam a mesma variável `OMNITRON_RELEASES_DIR`. Sem ela, os releases ficam em
`$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa
variável no ambiente tanto do controlador quanto da CLI para colocar checkouts
de código-fonte, dependências de build instaladas, logs e artefatos em um disco
dedicado.

Primeiro, crie os diretórios em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ser absoluto e já existir. Um disco indisponível
faz a operação falhar; o Omnitron não cria um caminho de montagem substituto
nem recorre ao disco do sistema. As saídas temporárias de build usam um
diretório privado exclusivo sob a raiz temporária do sistema operacional
(`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows). Cada processo filho recebe
esse diretório privado; a conclusão normal, a falha e o cancelamento o removem.
O encerramento abrupto do processo de build pode deixar dados temporários para
trás. Mantenha o caminho da raiz temporária curto quando os testes criarem
sockets Unix. `--keep-source` mantém os checkouts de código-fonte, mas não os
arquivos temporários.

A seleção de armazenamento pertence ao host. Substituições de ambiente por
build não podem alterar esses caminhos. Mudar o diretório não migra um catálogo
existente: preserve seus artefatos e registros e coordene qualquer realocação
com os builds e implantações ativos. Um controlador em execução deve receber a
mesma configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão alvo do Node e a
versão do pnpm fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um
link simbólico para todo o `node_modules` de outro checkout também reutiliza o
estado do workspace e os links daquele checkout; lockfiles correspondentes, por
si só, não tornam isso uma instalação deste checkout. Em vez disso, compartilhe
o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure)
do gerenciador de pacotes. Em um checkout limpo, execute normalmente as
verificações declaradas pelo projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os
pacotes necessários. Um pacote ausente é um pré-requisito que falhou. Mantenha
intactos o lockfile, as verificações de integridade dos arquivos compactados e
os scripts de build permitidos. Executar diretamente um binário de teste
subjacente pode ajudar a diagnosticar uma falha, mas não prova que o ponto de
entrada normal do gerenciador de pacotes passou. As dependências nativas devem
corresponder ao Node, ao sistema operacional e à arquitetura selecionados.

As verificações da cópia de trabalho cobrem os arquivos presentes durante
aquela execução. Para um release, faça commit do código-fonte pretendido e use
o builder existente. Ele cria clones limpos, instala a partir do lockfile
congelado e registra os gates e artefatos declarados. Para arquivos compactados
vendored do framework, forneça sua revisão completa de código-fonte e um
repositório local que a contenha; o builder reproduz e verifica seus bytes. A
reprodução executa o `pnpm run build` declarado do framework, incluindo
quaisquer etapas auxiliares de geração e declaração, com leituras de cache do
Turbo desabilitadas. Ela não substitui isso por uma lista parcial de tarefas. O
resultado deve corresponder ao SHA-512 de cada arquivo compactado com commit
antes da execução da instalação da aplicação ou dos gates. Um repositório Git
local é uma origem suportada e não exige push.

Os builds atuais de pacotes do SDK resolvem o compilador a partir do lockfile
do workspace. Para um SDK histórico, mantenha as ferramentas de build exigidas
por essa revisão no `PATH` do builder isolado. Se seus scripts de build chamarem
`npx`, inclua a CLI do npm empacotada com a distribuição fixada do Node.js.
Execute o build declarado do pacote na mesma imagem, com o mesmo `PATH` e a
mesma política de rede, antes de qualificar o release completo. O recibo do
build completo identifica os artefatos resultantes.

Um diretório isolado de controlador mantém os registros e saídas de
qualificação fora do registro de um controlador em execução. Crie um novo
diretório para a tentativa, deixe seu daemon parado e use o mesmo diretório para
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
`package.json` do workspace ou em seu `scripts/gates.mjs` existente, nunca em
ambos. Sem nenhum dos dois, o manifesto registra `not-run`; um artefato não é
evidência de que os testes passaram. `OMNITRON_HOME` isola o estado do
controlador, não bancos de dados de teste, portas de aplicação ou serviços
externos. Configure esses itens separadamente para as verificações do projeto.

### Mantenha a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a
partir de seu lockfile congelado. A reutilização de builds calcula o hash das
regras efetivas de override do pnpm, da ordenação dessas regras e do conteúdo
dos arquivos empacotados de override locais. Arquivos qualificados por versão,
aliases, seletores específicos de pacote pai e remoções de dependências
participam, portanto, da mesma identidade de build sem serem convertidos para
as regras de outro gerenciador de pacotes. Alterar os bytes do arquivo
empacotado no mesmo caminho invalida a reutilização; um checkout idêntico em
outro caminho temporário, não. Os arquivos empacotados de override locais devem
permanecer dentro do workspace selecionado e preservar seus bytes verificados.

Um pacote de código-fonte instalável via npm é uma saída diferente. Suas formas
de override suportadas são mais restritas. Em particular, a sintaxe
`parent>child` do pnpm tem como alvo um filho imediato, enquanto um override
aninhado do npm também afeta descendentes mais profundos. O Omnitron recusa uma
conversão não suportada em vez de ampliar seu efeito. Arquivos empacotados
locais qualificados por versão também exigem o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o alvo selecionado. Essa
operação não flexibiliza as verificações de admissão de código-fonte, lockfile,
arquivo empacotado ou runtime. Consulte a
[semântica nativa de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e a [semântica de overrides em bundles do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenha a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório tornam-se proveniência pública de build na CLI, no
Console e em manifestos exportados. Use um auxiliar de credenciais do Git ou um
agente SSH para autenticação. Os builds de release rejeitam URLs remotas que
contenham informações de usuário HTTP, senhas, parâmetros de consulta ou
fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositório locais continuam sendo suportados.

Um manifesto existente inseguro ou malformado é reportado como **manifesto
inválido**, com um motivo de recusa seguro; ele não é apresentado como um build
inacabado. O catálogo não expõe seus metadados brutos, incluindo manifestos de
produtor incorporados. A admissão verifica as mesmas identidades sem alterar
seus bytes fixados. Restaure um manifesto original verificado ou crie uma nova
release com um remoto sem credenciais; editar um manifesto escolhido faz com
que o digest correspondente deixe de ser válido.

### Operações independentes de projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build ao controlador pela CLI ou em **Releases → Build** no Console. Ambos enviam a solicitação ao mesmo serviço Netron. O ID do job retornado identifica o trabalho entre os clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte a publicação. A caixa de diálogo de build no Console lê as mesmas capacidades e respeita controladores mais antigos com um único builder exclusivo. Projetos diferentes podem gerar builds simultaneamente. Um envio duplicado é recusado retornando o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um builder de CPU única. Defina `releaseBuildConcurrency` na configuração da instância para acompanhar a capacidade de CPU, memória, disco e serviços de teste. Projetos adicionais aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou execução. Cada job em execução tem seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global mostra jobs ativos entre projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Overrides de ambiente exigem acesso de administrador. O histórico de jobs mantém os nomes das variáveis de ambiente e omite seus valores. Após uma reinicialização do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Use um novo envio para tentar novamente.

#### Implante uma release qualificada {#deploy-a-qualified-release}

Gere o build em uma máquina correspondente ao alvo de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` oferece suporte a builders de CI isolados sem um controlador em funcionamento. Um armazenamento compartilhado de releases compatível com S3, devidamente configurado, transporta releases qualificadas entre um builder e um controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice no formato 2 usando um PUT condicional no S3. Publicadores concorrentes com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições concorrentes do mesmo build são mescladas com o índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um armazenamento compartilhado antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou emitir um reparo publica um snapshot verificado no formato 2. Aplicações já instaladas usam sua seleção local. O endpoint S3 deve suportar PUTs condicionais e ETags fortes.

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

**Releases → Gerar build de uma release** oferece a opção **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates são aprovados e os artefatos solicitados são gerados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um builder isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Implantar** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão no alvo. A preparação também disponibiliza em estágio os arquivos empacotados instalados para uma stack local. Operadores em stacks diferentes que solicitem a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um comando explícito `stack start --release` pode buscar a release diretamente do armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem observações atualizadas dos nós e das aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não conclui a inicialização. Após a implantação, inspecione os recibos de inicialização e a prontidão da aplicação. O rollback usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e retenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de implantação protegem recursos diferentes. Em nós disjuntos, os projetos são implantados de forma independente. Implantações imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. O valor zero reporta contenção imediatamente. `stack progress` e a visualização de implantação no Console mostram o nó ocupado e a stack que detém o lease. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para que seus leases sejam adquiridos em uma implantação imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de implantação multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecione a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra o pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica os arquivos de
migração rastreados; `migrationPrograms` identifica os módulos de entrada
declarados explicitamente, incluindo registros cujos nomes de arquivo não
contêm `migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 provenientes do fechamento empacotado
real. O builder usa a mesma propriedade de banco de dados e os mesmos
overrides de stack da implantação. Com `--for <stack>`, ele registra as
declarações dessa stack. Sem uma stack selecionada, ele combina as stacks
configuradas e recusa vinculações conflitantes. Ele verifica arquivos físicos e
bytes de código-fonte registrados em commit sem avaliar código da aplicação ou de
migração.

A proveniência de programas não comprova quais migrações foram executadas em um
banco de dados, nem inventaria todos os arquivos de código-fonte importados.
Um registro pode mudar ao adicionar uma migração; sua impressão digital é
separada do mapa imutável de arquivos de migração. O executor compartilhado
Kysera continua responsável por comparar o corpo das migrações aplicadas com
o histórico do banco de dados. Aplicações importadas mantêm os registros do
produtor. Registros ausentes em um artefato mais antigo significam
**desconhecido**, e um mapa vazio de arquivos de migração não comprova a
ausência de programas de migração.

### Inspecione um arquivo empacotado sem executá-lo {#inspect-an-archive-without-running-it}

Use o ponto de entrada público `@omnitron-dev/omnitron/release-archive` quando
ferramentas precisarem inspecionar módulos compilados, binários nativos ou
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
consumidor, seu produtor e alvo originais, o fechamento verificado e o tamanho e
SHA-256 de cada arquivo solicitado. O armazenamento padrão pode ser substituído
com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a
verificação completa do fechamento. Ela aceita um alvo diferente da máquina de
inspeção e nunca importa código da aplicação, inicia um proprietário nem
registra uma instalação. Os arquivos solicitados devem ser membros físicos
regulares. O cálculo de hash é feito em streaming; `includeContents` habilita
a inclusão de no máximo 4 MiB por arquivo e 16 MiB por solicitação. Pode haver
até 64 arquivos solicitados, além do ponto de entrada de inicialização. Cópias
temporárias privadas são removidas tanto em caso de sucesso quanto de falha. Os
limites de recursos existentes do verificador de árvore completa continuam
aplicáveis.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão
de implantação, aprovação nos gates de release, comportamento da aplicação ou
segurança de migrações. Um arquivo empacotado legado sem registro de
inicialização compilada, fechamento ou alvo é recusado. O carregador
compartilhado verifica todos os arquivos empacotados da release selecionada;
portanto, um artefato irmão ausente ou corrompido também faz a inspeção ser
recusada.

### Corresponder ao alvo de execução {#match-the-execution-target}

Um arquivo de aplicação verificado contém seu código compilado, dependências de
produção, pacotes opcionais instalados e dependências peer resolvidas. Gere-o com
o sistema operacional, a arquitetura, o binário do Node e a libc de destino.
`omnitron release show <release>` e **Releases → Compilado com** exibem o alvo.
Manifestos mais antigos exibem *Alvo não registrado*. A saída JSON também inclui
o digest do executável do Node.

A aplicação possui seu próprio SDK completo e seu adaptador de bootstrap.
As instalações local e remota preservam o mesmo grafo de dependências arquivado:
bytes dos pacotes, dependências peer, dependências opcionais e identidades de módulo
permanecem os mesmos admitidos pelo build. Um proprietário atualizado de forma
independente fornece a supervisão de processos e o executável exato do Node; ele
não substitui os pacotes Titan ou Omnitron da aplicação. O commit do SDK da
aplicação e o commit do proprietário são identidades distintas e podem diferir.

Ambos os caminhos usam a mesma extração delimitada de arquivo e a mesma verificação
de fechamento. Antes da execução, verificam o digest e o tamanho do arquivo, o
ponto de entrada compilado de inicialização, o grafo privado de pacotes, o payload
completo, o alvo e as opções permitidas do Node. A entrega verificada executa
offline, sem instalar dependências nem revincular o grafo. Uma incompatibilidade
recusa a operação informando a causa; recompile para o alvo necessário ou corrija
a entrada declarada em vez de modificar um arquivo instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada
do proprietário. Ela verifica o supervisor registrado, o processo ativo, o runtime
selado e o protocolo privado de execução residente 1 do Netron. A sonda mede o
alvo com o executável real do Node do proprietário, independentemente do
controlador e do shell de login SSH. A admissão compara plataforma, arquitetura,
versão do Node, ABI nativa, SHA-256 do executável e libc com o produtor de cada
artefato. Um commit de framework correspondente não substitui essa evidência;
commits de framework diferentes são válidos.

O backend receptor fornece o extrator a partir do seu runtime atestado; o
proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a
época do controlador são verificados antes da entrega, do registro e da
inicialização. Um protocolo desconhecido, um daemon acoplado ou uma concessão
alterada recusa a operação. Essas verificações preservam os requisitos existentes
de papel e de fencing de destinatário; elas não formam uma transação entre nós.
Um proprietário mais antigo pode executar o próprio SDK compatível da aplicação
sem declarar recursos mais recentes de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve
corresponder ao valor registrado no arquivo. Caminhos de módulo adicionais,
loaders e preloads não podem ser atestados. Após a inicialização, o proprietário
verifica o ponto de entrada da aplicação, o runtime e a árvore de arquivos
instalada. O recibo de inicialização permite que a CLI e o Console diferenciem
o histórico de entregas da release que um processo está realmente executando.

### Interpretar uma inicialização remota após perda de resposta {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a integridade da aplicação antes de repetir uma inicialização.

O controlador consegue ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele diferencia um resultado pendente, um timeout, uma perda de conexão com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações pendentes forem as primeiras sondas de integridade do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixar uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout do
desenvolvedor. A release selecionada identifica o arquivo e o manifesto usados
em inicializações futuras. A configuração do projeto registrado continua
fornecendo os diretórios de trabalho, o ambiente, os locais de dados e a
infraestrutura. Uma stack que nunca teve uma release selecionada continua
iniciando a partir da árvore de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da
release. Importações relativas podem acessar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os
diretórios de configuração distribuídos participam da verificação. Tanto um link
simbólico utilizado quanto o destino resolvido participam: alterar apenas o link
não pode selecionar silenciosamente outra configuração com os mesmos bytes atuais.
Todo link utilizado deve ser rastreado, incluindo links em caminhos de diretório;
seu destino resolvido deve permanecer dentro do mesmo repositório e não pode ser
uma entrada de código-fonte ignorada. As mesmas regras se aplicam a links usados
por arquivos de configuração distribuídos. Links não rastreados ou que escapem do
repositório, destinos ignorados, código importado fora do repositório e código-fonte
dentro de um submódulo Git sem vinculação própria verificada recusam a admissão.

Um erro no inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos comuns de runtime
ignorados, como segredos locais da máquina lidos explicitamente pela
configuração, continuam sendo entradas de runtime cujos bytes não são verificados
em relação ao commit da release. Essa exceção não torna admissível código
importado ignorado nem o destino ignorado de um link simbólico utilizado. Um
recibo de código-fonte não atesta todos os arquivos ou serviços externos que o
código de configuração confiável pode ler.

1. Compile a release do projeto para o alvo de execução local. Cada aplicação
   precisa de um ponto de entrada empacotado e de um grafo completo de dependências
   de produção. Aplicações de bootstrap devem resolver seu próprio adaptador
   compatível de Titan e Omnitron. Por padrão, o bootstrap empacotado é
   `dist/bootstrap.js`. Defina `releaseEntry` na aplicação para selecionar um
   arquivo JavaScript compilado diferente dentro do pacote.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos e os posiciona em um diretório privado. Ela
   pode ser executada enquanto a stack atende tráfego. Uma preparação bem-sucedida
   pode retornar `prepared: true`, `ok: false`, `state: "requires-stop"`. Os
   arquivos estão prontos, mas as aplicações ativas ainda usam o código anterior.
   Para uma stack local com proprietário independente, `declarations: "refresh-required"`
   significa que o controlador precisa das declarações desse candidato específico
   antes de revisar a preservação. Um administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual está em operação. Inspecione quaisquer falhas de captura por
   aplicação. Verifique a admissão novamente e execute `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` para revisar os recursos reais antes de
   agendar a parada. Um posicionamento que exige parada continua informando esse
   estado.
3. Registre a seleção atual obtida com `omnitron --json stack status <project> <stack>`
   e combine uma janela de manutenção da aplicação. Para manter bancos de dados e
   outros contêineres da stack em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso para as aplicações,
   desativa a retomada automática e preserva a propriedade da infraestrutura e a
   release selecionada. Confirme todos os recibos de parada antes de prosseguir.
   Omita `--keep-infrastructure` apenas quando o plano revisado incluir a remoção
   de contêineres. Mantenha a release anterior ou a árvore de trabalho disponível
   para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`. Verifique
   a prontidão das aplicações e as verificações de integridade específicas da
   origem. Uma inicialização subsequente simples, incluindo a recuperação do
   controlador, seleciona o mesmo manifesto. Recarregamentos do projeto preservam
   a entrada física da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações em fencing enquanto suas definições mudam. Se o
proprietário perder uma confirmação durante a troca, inspecione a stack antes de
emitir uma inicialização explícita para concluir a operação. Conteúdos alterados
ou ausentes da release bloqueiam a inicialização.

Antes de testar a recuperação após falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou
iniciar uma aplicação torna inválido o certificado anterior. Uma falha antes do
próximo certificado deixa o proprietário residente atendendo suas aplicações e o
supervisor aguardando reconciliação. Consulte [Recuperação após uma falha do
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas pararam e execute o mesmo
comando de inicialização com o ID da release anterior. Se a origem original era
a árvore de trabalho, use `omnitron stack start <project> <stack> --working-tree`.
Essa escolha afeta as reinicializações posteriores. Migrações de banco de dados,
gravações externas e eventos que chegaram durante o tempo de inatividade precisam
de um plano próprio de compatibilidade e recuperação. Uma reversão de código não
restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no
macOS ou Linux e o digest do executável do Node registrado no momento do build.
Uma alocação pertencente a outro controlador obtém a release desse controlador.
Um gateway local que serve um diretório estático mutável da árvore de trabalho
não pode usar essa seleção de release. Uma aplicação que depende de um script ou
link simbólico fora do arquivo deve empacotar essa dependência antes de poder
ser fixada.

### Alterar os aplicativos de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita
quando uma stack local adicionar ou remover aplicativos. Uma stack de
desenvolvimento não fixada usa o mesmo contrato de owner com sua configuração
registrada. O owner deve anunciar `stoppedStackReconciliation@1`. O comando
`stack prepare-release` da CLI e a admissão de release no Console mostram quais
registros mantidos serão retirados. Um owner mais antigo informa a atualização
necessária do owner antes que o release selecionado seja alterado.

1. Mantenha a configuração anterior, o release anterior e o plano de recuperação
   de dados. Prepare a nova configuração e o novo release, incluindo arquivos
   empacotados completos dos produtores para quaisquer aplicativos importados. O
   hash do script de um worker compartilhado, por si só, não fixa o SDK que ele
   importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário mantido
   inclui aplicativos que já foram removidos da configuração de destino. Use
   `--keep-infrastructure` quando seus bancos de dados e outros contêineres
   precisarem permanecer ativos.
3. Inicie o novo release explicitamente. O owner verifica as gerações paradas
   exatas, descarta observações de código-fonte obsoletas, atualiza as
   definições mantidas e retira os registros fora do grafo de destino. Em seguida,
   ele admite a inicialização normal ordenada por dependências. Logs, artefatos
   e infraestrutura são preservados.
4. Verifique o release observado e a saúde de cada aplicativo. Após uma
   interrupção do controlador, inspecione o estado real do owner e tente
   novamente de forma explícita a inicialização selecionada. A recuperação a frio
   lê a mesma seleção do SQLite. A inicialização do sistema e a retomada
   automática nunca removem aplicativos mantidos por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e
selecione explicitamente o release anterior. Registros retirados anteriormente
são criados a partir desses artefatos selados originais. Um plano desatualizado,
encerramento de processo não confirmado, operação inacabada ou falha em gravação
durável bloqueia a transição; nada disso é tratado como uma remoção bem-sucedida.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack
de serviços compartilhados mantém seu grafo de produtores selado. Dividir uma
stack mista existente ainda exige uma parada revisada de todos os aplicativos
pertencentes a essa stack antiga. Isso não oferece parada ou seleção de origem
pública persistente por aplicativo, e não torna segura uma troca da stack
inteira sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e release selecionado {#development-mode-and-a-selected-release}

Uma stack local pode executar tanto sua árvore de trabalho registrada quanto um
release selecionado. Um host local, um checkout do projeto usado como `cwd` e
`watch: true` não implicam que o código em execução venha desse checkout.
Inspecione a identidade do release observado e o ponto de entrada de cada
aplicativo. Um servidor web estático empacotado não executa o Vite nem fornece
HMR; editar o checkout não pode atualizar esse servidor.

A seleção persistente atual se aplica a **toda a stack**.
`stack start --working-tree` altera as inicializações posteriores para todos os
seus aplicativos e exige uma parada revisada dessa stack. `project reread`
preserva um release selecionado. Atualmente não existe uma alternância durável
por aplicativo entre código da árvore de trabalho e código de release. Não
substitua um payload instalado nem redefina uma entrada de owner de forma
privada para simular isso: essa prática ignora a seleção e pode ser perdida na
recuperação.

Uma transição confiável por aplicativo exige a mesma seleção de origem
persistida na inicialização, na releitura e nos diagnósticos, juntamente com uma
transição do owner restrita aos aplicativos selecionados. Ela deve preservar as
identidades dos demais processos, sobreviver a uma interrupção do controlador e
reter a origem anterior para rollback. Até que esse contrato seja implementado e
qualificado, uma stack contendo serviços científicos ou de produção
compartilhados não deve ser alternada para o modo de desenvolvimento como
correção de frontend.

### Usar um aplicativo de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar um aplicativo de um release de produtor construído de
forma independente. O release do produtor já deve existir no repositório de
releases do controlador. Obtenha seu ID e o `manifestSha256` exato com
`omnitron --json release show <release-id>`; o Console exibe o mesmo digest em
**Releases → Construído com → SHA-256 do manifesto**. Registre ambos os valores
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

Gere o build do consumidor por meio do comando comum `omnitron release build`.
Ele verifica os gates do produtor, o tamanho e o digest do arquivo empacotado, a
entrada congelada, a origem do pacote e o destino de execução. Um arquivo
empacotado antigo sem esses registros não pode ser importado. Um alias de
consumidor altera o nome do aplicativo em sua stack; ele não recompila o arquivo
empacotado nem substitui o SDK do produtor. O consumidor carrega os bytes exatos
do manifesto do produtor e seu arquivo empacotado, permanecendo autossuficiente
caso o release independente do produtor seja removido posteriormente do
repositório. Importações aninhadas preservam cada referência de produtor e seus
resultados de gate independentes.

Em **Releases → Artefatos**, expanda a origem de um aplicativo para ver o
repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de
manifestos. A saída em texto e JSON da CLI mostra a mesma origem por aplicativo.
Os campos de origem de nível superior do consumidor continuam descrevendo seu
próprio build. Essas são entradas de build registradas; as observações da
inicialização atual permanecem em **Estado de implantação**.

Aplicativos importados usam atualmente a instalação de release **local**
verificada. Prepare e selecione o release do consumidor conforme descrito acima.
O executável Node, a ABI e a plataforma do produtor devem corresponder ao owner
de execução local, e seu próprio adaptador e dependências devem permanecer
dentro do arquivo empacotado. Seu diretório de trabalho padrão é o pacote
instalado. Um `cwd` explícito pode apontar para dados mutáveis externos, mas não
deve reintroduzir código de execução ou dependências de um checkout de
desenvolvimento. Uma entrada `releaseFrom` também não pode sobrescrever
`bootstrap`, `script`, `releaseEntry` ou `releaseRoot`, nem habilitar um watcher.

A preparação verifica o código sem executar o bootstrap do produtor. Os detalhes
de pré-requisitos e topologia permanecem desconhecidos até que sua declaração
esteja disponível por meio do ciclo de vida normal do aplicativo; uma importação
não resolvida é informada explicitamente. Ao substituir um release selecionado,
as verificações de migração comparam o pacote real do produtor e seus arquivos
de migração existentes. Proveniência anterior ausente ou migrações já aplicadas
que foram alteradas bloqueiam a atualização.

A implantação remota de um aplicativo importado é recusada antes de qualquer
provisionamento ou alteração de registro. Ela requer declarações de implantação
capturadas pelo produtor e um owner remoto compatível; uma importação local não
concede esses recursos. Owners locais mais antigos podem executar o pacote
verificado sem informar um recibo de inicialização. O release selecionado e os
arquivos inspecionados continuam sendo evidências úteis, mas nenhum dos dois é
apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço como um gateway precisar
de arquivos incluídos em um artefato de aplicativo. Por exemplo, um gateway pode
servir o diretório `dist/public` de um aplicativo fixado chamado `web`:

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
arquivos e a stack não dever iniciar nenhum processo web. O construtor de
release inclui o artefato referenciado, verifica a declaração de montagem e
registra quaisquer programas de migração declarados. Gerar o build do primeiro
release do consumidor não exige uma stack em execução nem uma instalação
existente do consumidor.

Antes de iniciar a stack, prepare e selecione o release do consumidor. O
Omnitron verifica o payload instalado e monta seu diretório em modo somente
leitura em `target`. O diagnóstico da stack na CLI e no Console informa o
aplicativo, o serviço e o destino que ainda aguardam seleção. A topologia pode
exibir o serviço declarado antes que seu artefato seja instalado.

### Ler a origem do aplicativo em execução {#read-the-executing-applications-origin}

Um aplicativo empacotado pode usar o ponto de entrada público
`@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes
admitidos para sua inicialização. O bootstrap normal do Omnitron fornece
`RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes que os
provedores imediatos (eager) sejam inicializados. Isso não adiciona uma
dependência do Omnitron ao próprio Titan.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento do aplicativo |
| --- | --- | --- |
| `verified` | O ponto de entrada compilado, o payload instalado, o vínculo do SDK, o executável Node e as opções permitidas correspondem ao recibo privado de instalação. | Registrar a identidade do produtor e do consumidor junto às novas saídas. |
| `unavailable` | O ambiente de desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informar proveniência desconhecida ou recusar uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam
`RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto
indisponível. Filhos de bootstrap verificado devem carregar módulos compilados
da mesma instalação verificada. O desenvolvimento na árvore de trabalho mantém
seu caminho comum de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos
importados preservam o release, o manifesto, o arquivo empacotado, o commit do
projeto e o commit do SDK do produtor original. O consumidor registra o release
selecionado e o alias do aplicativo separadamente. A preparação local e a
geração de recibos remotos usam o mesmo mapeamento de origem. Quando um owner
compatível verifica um vínculo de consumidor, a CLI e o Console agrupam seus
aplicativos sob esse release selecionado e preservam cada produtor original nas
evidências expandidas. Produtores diferentes dentro de um mesmo release de
consumidor não são, portanto, confundidos com implantações conflitantes.
Evidências de consumidor ausentes ou malformadas nunca se tornam uma seleção
confirmada; recibos de inicialização legados mantêm seu significado original.
Importações remotas permanecem sujeitas às restrições de implantação descritas
acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na
inicialização não é um recibo de inicialização do owner de processo nem uma
verificação contínua da memória em execução. Um owner mais antigo pode executar
o aplicativo enquanto sua identidade de inicialização permanece não declarada. Esse
SDK do aplicativo não pode adicionar recursos não suportados pelo owner.

Para um script compilado independente, chame
`verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho.
Isso verifica o ponto de entrada real do script; variáveis de ambiente, o Git
HEAD de um checkout de código-fonte e a versão de um pacote não são substitutos.
DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e
`parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem
importar APIs de sistema de arquivos ou de processo. A análise (parsing) verifica
os seis campos de identidade; ela não admite um artefato nem prova que o
chamador forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto
antes de abrir um stream externo e preserve a identidade dessa sessão durante o
processamento subsequente. Não rotule novamente linhas históricas nem mensagens
de outro produtor com o runtime atual do agregador. Mantenha explícitas as
evidências históricas ausentes.

### Empacotar um release específico do projeto {#package-a-project-specific-release}

Use o ponto de entrada headless `@omnitron-dev/omnitron/release-archive` quando
um projeto adicionar seu próprio manifesto assinado ou artefatos nativos.
Preencha um novo diretório de staging com os arquivos aprovados e, em seguida,
gere os hashes antes de adicionar seu manifesto.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivo empacotado
também oferece suporte a links relativos internos para grafos de dependências,
ordena as entradas, preserva os bits de execução e remove os carimbos de
data/hora do sistema de arquivos. A criação exclusiva protege um release
existente quando dois construtores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça commit do seu `pnpm-lock.yaml`. O commit do projeto
selecionado determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importador do
  workspace. O controlador resolve a configuração de registro do projeto,
  compara os arquivos compactados originais com os digests SHA-512 do lockfile,
  verifica o commit de origem comum entre eles e confere os arquivos dos pacotes
  instalados. Não é necessário manter um checkout irmão do Omnitron. Os arquivos
  compactados precisam conter um `gitHead` completo; pacotes mais antigos sem
  essa evidência não conseguem comprovar seu commit do framework. As credenciais
  do registro pertencem à configuração do gerenciador de pacotes, não ao
  manifesto da release.
- **Arquivos do framework versionados.** Um workspace pode fixar tarballs locais
  do framework no Git. Informe o commit de origem exato com
  `--omni-commit <sha>`. O construtor de releases compila esse commit de forma
  independente a partir da fonte escolhida, compara o conteúdo dos pacotes com
  os arquivos compactados, confere os digests SHA-512 no lockfile e verifica os
  arquivos dos pacotes instalados. Nenhum provedor de hospedagem ou nome de
  branch é obrigatório. Um manifesto escrito pelo projeto consumidor não
  comprova a origem do pacote por si só.
- **Checkout vinculado.** Para desenvolver o framework, aponte os links do
  workspace para um único checkout do Omnitron. O controlador compila os pacotes
  vinculados a partir do seu clone limpo. Misturar pacotes do framework
  vinculados e vindos de registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto mantido significa que o empacotamento terminou; isso não significa
que a release passou nas verificações. A CLI e o Console interpretam os mesmos
resultados registrados de gates e artefatos. `release build` encerra com código
**0** apenas quando todas as verificações registradas passaram e nenhum artefato
falhou, **1** quando alguma verificação ou artefato falha e **2** quando há
verificações ausentes ou inacabadas (incluindo `--skip-gates`, tempos limite
excedidos e verificações encerradas à força). Uma falha tem precedência sobre
verificações inacabadas. Sinais e exceções anteriores no build mantêm seus
códigos de saída diferentes de zero habituais.

O Console marca um build malsucedido com falha, exibe o motivo específico do
gate ou do artefato e mantém o ID da release, o manifesto, os logs e os
resultados individuais para diagnóstico. Verificações de build bem-sucedidas não
autorizam a implantação: a admissão de destino, origem, runtime, função e ciclo
de vida ainda é executada ao selecionar a release.

### Escolher uma fonte do SDK {#choose-an-sdk-source}

A localização do repositório e a confiança são questões distintas. O Omnitron
usa Git, e não a API de um provedor de hospedagem, para inspecionar o histórico
do código-fonte. GitHub, GitLab, servidores privados, espelhos e repositórios
locais seguem o mesmo contrato. O repositório do pacote oficial é um padrão
fornecido pelos seus metadados, não uma exigência da plataforma.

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

`repository` define a fonte real do SDK. `ref` é opcional: um valor completo
`refs/heads/...` exige que o commit exato pertença a essa branch; um valor
completo `refs/tags/...` exige que ele corresponda a essa tag. Omitir esse campo
não implica `main`. A configuração é lida a partir do commit do projeto
selecionado. A escolha segue uma única ordem: uma substituição no build, o
campo `omnitron.framework` gravado no commit e, por fim, os metadados de
repositório do pacote do framework fixado no lockfile. Pacotes legados sem
metadados de repositório usam o repositório declarado do pacote construtor. O
desenvolvimento vinculado usa o checkout vinculado, a menos que uma fonte
explícita seja escolhida. Uma configuração explícita inválida falha em vez de
escolher outra fonte silenciosamente.

Uma substituição deliberada por build substitui essa escolha:

Pelo Console ou por RPC, selecionar outro repositório do SDK ou fornecer
qualquer substituição de ambiente não vazia exige uma sessão de administrador
atual e uma intenção de auditoria durável antes do início do build. Scripts de
origem e configurações de ambiente para Git, gerenciadores de pacotes ou
interpretadores podem executar código como o usuário do sistema operacional do
controlador. A auditoria registra os nomes das variáveis de ambiente, nunca seus
valores. Um objeto de ambiente vazio não constitui uma substituição. Operadores
ainda podem compilar projetos registrados usando as configurações de fonte
gravadas no commit e o ambiente existente do controlador. A CLI local opera com
o acesso existente do usuário do sistema operacional que a invoca; a validação
de ambiente continua sendo aplicada.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários no navegador podem validar a mesma solicitação com a
função pura `parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs
ambíguas e credenciais; ela não busca código nem concede permissão para
compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **Fonte do
SDK**. Builds comuns não precisam de campos extras. A CLI e o Console informam o
repositório escolhido, a ref e o commit exato no progresso do build. As
substituições são registradas com a solicitação de build, e o manifesto
resultante mantém o repositório resolvido, o commit exato e qualquer ref
obrigatória. O Console desabilita substituições sem acesso de administrador
atual ou quando um controlador mais antigo não informa suporte; esses
controladores mantêm o comportamento anterior de seleção de fonte.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do
Git; URLs contendo senhas ou tokens HTTP são rejeitadas antes do registro da
solicitação.

Os downloads do registro usam a própria configuração, a autenticação e o cliente
HTTP do pnpm. O workspace limpo selecionado fornece `pnpm-workspace.yaml` e
`.npmrc`; a configuração do usuário fornece as credenciais, incluindo comandos
`tokenHelper` exclusivos do usuário. Registros de escopo, TLS e opções de proxy
seguem a mesma precedência da instalação congelada. A verificação de download
nunca executa hooks de ciclo de vida do pacote nem `.pnpmfile`. Os bytes
compactados originais devem corresponder ao SHA-512 gravado no commit antes que
seu conteúdo possa comprovar a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório
ou de objetos do Git, como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação
da fonte recusa essas substituições porque elas podem alterar qual repositório é
inspecionado. O executor de releases herda as chaves do ambiente atual. Uma
solicitação interna ao registro que exija excluir uma chave é recusada antes de
iniciar um worker; um ambiente parcial não é tratado como um ambiente de
processo isolado. Auxiliares de credenciais do Git e a configuração SSH
continuam disponíveis.

### Compilar a partir de fontes locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit escolhido; não é
necessário um serviço de hospedagem de projetos acessível para clonar essas
entradas locais. Use um repositório local do SDK explicitamente quando o commit
dele estiver disponível apenas na máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O construtor continua criando clones limpos, executando a instalação congelada e
os gates declarados e verificando o conteúdo dos arquivos compactados. É
necessário ter dependências preparadas ou um registro acessível; escolher Git
local não torna pacotes ausentes disponíveis. Para um build totalmente offline,
prepare antes essas dependências e quaisquer fixtures dos gates.

A publicação da fonte é uma observação separada, feita em tempo de build. Um
repositório local pode ser uma entrada de build válida sem estar publicado
remotamente. Uma falha de rede ou ancestralidade indisponível fica
**não verificada**, não sendo evidência de que um commit não foi publicado.
Branches de rastreamento remoto em cache, sozinhas, não comprovam a publicação.
A política `release.requireOnRemote` da stack decide se a publicação remota
confirmada é obrigatória para a implantação. Quando omitida ou definida como
`false`, a publicação não é um pré-requisito; a release ainda precisa atender a
todos os outros requisitos. Um `true` explícito continua sendo exigido,
inclusive para produtores importados. Substituições de fonte não ignoram gates,
verificações de checksum nem essa política. Esses estados nunca indicam onde
uma aplicação está em execução. O uso offline também exige que as fontes
escolhidas, as dependências e os gates declarados estejam disponíveis nesse
ambiente.

No Console, **Releases → Compilado com** e o comando da CLI
`omnitron release show` identificam a fonte do framework e a contagem de
pacotes. Use `--json` na CLI para inspecionar as versões npm e os digests de
integridade registrados. Em uma stack remota, uma release vinda de registro
exige um proprietário de execução verificado e um destino Node compatível. O SDK
da aplicação permanece sendo o grafo empacotado exato identificado pelo
produtor; ele não precisa compartilhar o commit de SDK do proprietário. Uma
atualização apenas do backend pode deixar um proprietário mais antigo no
controle das aplicações.

A admissão da release obtém evidência nativa por meio das mesmas credenciais
SSH registradas, da verificação de host e do endpoint privado do Netron usados
na instalação. Ela não infere compatibilidade a partir da versão pública do
daemon nem exige que uma aplicação use o SDK do controlador. A sonda atual de
proprietário gerenciado remoto oferece suporte a instalações Linux com systemd;
a instalação local verifica o proprietário residente e o executável nativo no
host local. A alteração do proprietário ou da concessão do controlador anula a
prova. Um proprietário indisponível, um destino incompleto ou um daemon
acoplado gera uma recusa antes de qualquer migração ou reinicialização da
aplicação. Corrija a condição indicada e repita a verificação da release;
alterar um carimbo de build não comprova compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para fontes vinculadas,
`--omni-commit` escolhe uma revisão. Para pacotes vindos de registro, ele
confere o commit exato já fixado pelos respectivos arquivos compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente de gateway dessa
stack. A implantação preserva os diretórios de build montados por gateways em
execução e parados, incluindo gateways mais antigos que montam um build
diretamente. Um link `current-<project>-<stack>` ausente não identifica outro
build: a montagem original permanece protegida contra a limpeza por retenção.
Abas do navegador já abertas mantêm acesso aos seus assets com hash de conteúdo
quando um build mais novo é publicado.

`--keep-source` mantém os clones de build após o sucesso. `--skip-gates`
registra os gates como não executados; isso não produz uma release verificada
adequada a uma stack que exija esses gates.

Para executar as verificações existentes do workspace como gates de release,
declare os nomes dos scripts delas no `package.json` do workspace. Por exemplo,
defina `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando ambos
os scripts existirem. Cada um é executado em ordem via `pnpm run`. Um script
com falha ou interrompido deixa cada gate posterior marcado como `not-run`. Use
uma única definição de gates por workspace. Um projeto que fornece tanto essa
lista quanto `scripts/gates.mjs` falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O
manifesto descreve o que foi compilado; a trilha de auditoria do daemon descreve
qual release uma stack adotou.

## Entenda o que foi compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui várias stacks. Uma release é um build armazenado que pode ser
implantado em várias stacks; compilá-la ou baixá-la não inicia nenhuma aplicação.
Mantenha estas observações separadas:

| Evidência | O que ela estabelece |
| --- | --- |
| Manifesto da release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagem de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente para aquela stack |
| Atestação | O que as sondas mediram, em qual stack e em qual momento |
| Snapshot de publicação Git | O resultado registrado de publicação do código-fonte no momento do build; novos builds consultam a origem declarada |

No Console, selecione o projeto e abra **Releases**. **Estado de implantação** lista
suas stacks, alocação, contagem de aplicações em execução/configuradas e a última
implantação registrada. A mesma visualização aparece nos detalhes de release e de
stack. Links de stack e de release conectam essas visualizações. A lista de artefatos
contabiliza o armazenamento no controlador, dentro do filtro de projeto selecionado.
Ela não é uma contagem de implantações ativas. **Carga alta do host** registra quando
a média de carga de cinco minutos de um host de build ficou acima do número de núcleos
de CPU quando as verificações foram concluídas; os resultados dos gates permanecem
separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas
stacks configuradas com apenas a stack remota em execução. Uma release histórica ao
lado de `test` não prova que esses processos ainda usam aquele build após atualizações
posteriores. Proprietários atualizados reportam recibos de inicialização verificados:
o ID da release, o SHA-256 do manifesto original, o SHA-256 do artefato, o ID de
inicialização e o horário da verificação acompanham cada observação de processo. O
Console exibe **Release de inicialização verificada** apenas quando todas as
aplicações em execução observadas têm evidências de inicialização completas e
consistentes. Pares ausentes, proprietários legados, manifestos conflitantes e
releases mistas permanecem explícitos. Um recibo identifica o artefato admitido na
inicialização; ele não inspeciona continuamente o código já carregado em memória. Nunca
infira a identidade de inicialização a partir do último registro de auditoria, do nome
de um diretório ou de um marcador de cache de build. Um nó inacessível ou uma
solicitação de inventário com falha permanece com estado desconhecido, e não parado
nem vazio. Os recibos de inicialização confiam no nó, no proprietário do processo e no
sistema de arquivos local; eles não são atestações remotas assinadas contra um host
comprometido ou outro processo com os mesmos privilégios de usuário do sistema
operacional.

O proprietário também reporta a `generation` atual da aplicação, independentemente do
`launchId` do seu recibo. O leitor compartilhado exige que esses valores coincidam
quando o proprietário fornece uma geração. Isso abrange workers de thread, pools de
processos e aplicações exclusivamente de worker que não têm um único PID principal;
`pid: null` não significa que tal aplicação tenha parado. A substituição de um
processo filho torna o recibo atual inválido. Para aplicações instaladas, a
substituição automática repete a verificação original do executável e do ambiente do
carregador antes de iniciar o novo processo. Assim que a composição se estabiliza, o
proprietário verifica novamente a release instalada e confirma apenas os processos
filhos exatos e ativos do supervisor e os workers do pool observados durante toda
essa verificação. Um arquivo alterado, falha de admissão, worker ausente ou parada
simultânea mantém o motivo explicitamente **não reportado**. A reciclagem normal de
workers pode, portanto, recuperar um recibo verificado sem reiniciar a aplicação
inteira. Um redimensionamento concluído parcialmente pode confirmar os membros reais;
a prontidão e a contagem solicitada de workers permanecem observações separadas.

Uma geração desatualizada ou malformada não pode ser salva por um PID positivo.
Proprietários mais antigos sem uma geração mantêm sua leitura baseada em PID;
aplicações sem um PID principal permanecem **não reportadas** até que um proprietário
atualizado possa observar sua inicialização. Uma atualização apenas do backend não
consegue inventar essa evidência ausente. Para stacks distribuídas, cada réplica
física carrega sua própria geração e seu próprio recibo; uma linha agregada nunca
substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0`
significa que as observações disponíveis resolvem o relatório; `2` significa
evidência incompleta, incluindo uma release atual não reportada ou
histórico/inventário indisponível; `1` significa falha do comando. O JSON separa
`inventory`, `history` e `runningRelease` por stack. Os JSONs mais antigos de `list`
e `show` mantêm `deployedOn` por compatibilidade e identificam seu significado com
`deploymentEvidence: "audit-history"`.

Quando faltarem evidências de inicialização ou uma instalação puder ter sido alterada,
use **Inspecionar arquivos instalados** na linha de Estado de implantação da stack,
ou `--inspect-installed` na CLI. Esta é uma operação explícita e somente leitura
disponível para visualizadores; ela nunca é executada durante o polling de status e
nunca reinicia aplicações. O nó vincula sua leitura a observações recentes do
proprietário sobre o processo, o horário de início e o ponto de entrada e, em seguida,
calcula o hash dos arquivos compactados mantidos e do bootstrap atual. O controlador
compara o SHA-256 **e a contagem de bytes** do arquivo compactado com cada manifesto
correspondente do projeto.

O resultado separa uma release base mantida das modificações instaladas. Um bootstrap
alterado ou um build de framework reportado diferente é classificado como
**modificado**. Artefatos reutilizados podem corresponder a várias releases: todos os
candidatos permanecem visíveis como ambíguos. Um bootstrap correspondente é apenas uma
verificação parcial da instalação; outros arquivos e a memória carregada não foram
comprovados. Observações em disco nunca criam recibos de inicialização. Arquivos
compactados ausentes, backends de nó não suportados, carimbos de build indisponíveis,
erros de catálogo e alterações durante a inspeção permanecem explícitos, em vez de se
tornarem uma falsa correspondência. O JSON adiciona uma coleção `installed` separada
sem alterar `runningRelease`; modificações, ambiguidade ou inspeção incompleta também
retornam o código de saída `2`.

A inspeção tem limites definidos: uma varredura por nó, no máximo 32 handles de
aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo compactado e
2 GiB de entrada de arquivos compactados por nó. Os subprocessos de arquivos
compactados têm prazos de dez segundos e saída limitada; o trabalho em disco do nó tem
um prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro solicitações
simultâneas e reporta quaisquer nós excluídos pelo orçamento de tempo. Instalações
maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum
caminho de arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito
do visualizador.

O rótulo neutro **Histórico: test** significa uma implantação registrada.
**Git: publicação registrada** significa que o manifesto registrou um resultado
positivo de publicação do código-fonte. **Git: código-fonte não publicado** significa
que ele registrou um resultado negativo, incluindo uma origem explicitamente local.
**Git: não verificado** significa que o construtor não conseguiu estabelecer a
publicação. Esses rótulos descrevem evidências do código-fonte, e não execução em
localhost, status de upload no armazenamento de artefatos ou disponibilidade atual de
um servidor Git.

Novos builds consultam as branches e tags atuais da origem declarada. Referências
remotas em cache, por si sós, não conseguem estabelecer a publicação. Manifestos mais
antigos mantêm a observação mais fraca de rastreamento remoto feita por seu
construtor; atualizar o Console não fortalece nem reescreve esses recibos. Compile
novamente para obter a nova observação. A política de stack existente
`requireOnRemote` continua avaliando o resultado registrado para que uma atualização
não torne inválidas silenciosamente as releases fixadas nem o rollback.

Configurações importadas mantêm seu namespace de tempo de execução. O status de
implantação associa esse namespace ao par projeto/stack canônico e escolhe o registro
mais recente. Registros conflitantes ou carimbos de data/hora inválidos permanecem
como incerteza explícita; nenhum registro extra de projeto é necessário.

O ponto de entrada compatível com navegadores `@omnitron-dev/omnitron/release-reading`
exporta `readReleaseDeploymentState`, `stackDeploymentHistory` e
`readSourcePublication` para outros clientes. Ele compõe as APIs existentes de stack e
auditoria sem provisionar, iniciar, parar ou implantar nada.

## Identidade de dependências {#dependency-identity}

Para o desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Overrides relativos `file:` e `link:` são resolvidos a partir do workspace do consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos compactados versionados.

O bundle local carrega pacotes do workspace e overrides locais de arquivos compactados
`file:`. Ele solicita ao pnpm os overrides efetivos, valida o nome do pacote de cada
arquivo compactado e registra sua versão e seu SHA-256 em `BUNDLE.json`. O destino
instala esses mesmos bytes. Um arquivo compactado ausente ou fora do seu workspace de
origem faz o build falhar em vez de selecionar silenciosamente o pacote publicado. A
cópia é verificada novamente antes da conclusão do bundle; alterar um arquivo
compactado durante o empacotamento faz o build falhar. O conteúdo dos arquivos
compactados, a configuração de resolução e os lockfiles também participam do cache de
build da aplicação, incluindo substituições da mesma versão.

Dependências diretas e dependências opcionais usam o mesmo override que os
consumidores transitivos. Overrides de versão do registro também são mantidos.
Binários específicos de plataforma são instalados no destino; uma árvore
`node_modules` do macOS nunca é copiada para o Linux. Após publicar uma dependência no
npm, atualize sua versão e seu lockfile, remova seu override local de arquivo
compactado e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência no registro {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o
SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um tarball
disponível para download podem se tornar visíveis em momentos diferentes. Faça o
download pelo nome do pacote e pela versão exata usando um cache novo para exercitar o
mesmo índice de uma instalação. Se essa leitura retornar `ETARGET` depois que o npm
aceitar o upload, mantenha o recibo original e tente a leitura novamente conforme o
índice do registro é atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registro quanto com o
recibo de preparação. Assim que todo o lote corresponder, atualize os manifestos e o
lockfile juntos. Mantenha qualquer exceção de idade mínima de release restrita a uma
versão exata e verificada do pacote. Execute dois builds a partir de checkouts limpos
separados com o mesmo executável do Node, versão do pnpm e destino. Compare o runtime,
os arquivos compactados da aplicação e os ativos estáticos e, em seguida, teste a
admissão dos arquivos compactados resultantes em relação ao runtime de destino. Os
registros de releases ativas continuam fazendo referência aos seus digests originais.

### Acompanhe uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute
`omnitron --json stack progress <project> [stack]`. Cada inicialização de stack remota
atribui um ID de operação ao provisionamento e à entrega em todos os seus nós.
Expanda **Detalhes da transferência** para copiar esse ID, o carimbo de data/hora ou a
release selecionada. Duas stacks que compartilham um host e um nome de aplicação têm
observações separadas. O relatório mais recente de cada stack, nó e aplicação é
mantido na memória do controlador. Um controlador anterior pode fornecer relatórios sem
identidade de workspace. O Console mantém esses relatórios atrás de um controle
explícito. Use **Auditoria** para inicializações registradas e **Releases** para
evidências de qual artefato um processo carregou.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O
construtor de releases reproduz esse layout relativo com clones limpos de commits
fixados. As ferramentas da aplicação podem usar a mesma validação por meio do ponto de
entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes de código-fonte externas, destinos que não
pertencem ao workspace e layouts que escapem do diretório de build isolado. As
ferramentas também devem verificar se os links instalados e os manifestos de pacotes
existem. Dependências publicadas não precisam de um layout de checkout irmão. Não
substitua essa validação por uma contagem permitida de links: adicionar um módulo de
framework não altera se um layout é reproduzível.

## Verifique o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram sobre uma release em uma stack nomeada.
Apenas o sucesso do build não comprova que a aplicação implantada funciona.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob o lease de implantação dela. O projeto fornece sua implementação de sondas.
O daemon registra os resultados e a procedência das fontes das sondas.

Para enviar, em vez disso, um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use um modo de entrada: `--on-node` ou `--from`. O daemon verifica se a
atestação está atualizada em relação ao histórico de implantações. Uma falha
de sonda registrada continua sendo uma falha; armazenar o resultado não a
transforma em um gate aprovado.

## Mova uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no vault. Os comandos de transferência usam o armazenamento de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera o diretório raiz local de releases. `push --repair`
reescreve objetos quando um armazenamento é encontrado danificado; trata-se de
uma operação explícita de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em máquinas diferentes. Use seu endpoint HTTPS quando os builders conseguirem alcançá-lo diretamente. Para um serviço MinIO vinculado ao loopback, configure o builder no host de armazenamento com seu endpoint local. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket de encaminhamento privado para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço de loopback numérico e a porta declarados. Restrinja a chave dela a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode indicar uma entrada do vault em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital do servidor SSH pelo registro do nó ou por outro canal confiável. A chave S3 controla o acesso de forma independente. Restrinja o escopo de um gravador aos objetos do seu projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Build a release** para ver o destino configurado. Essa inspeção lê a configuração. Confirme a entrega efetiva publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em máquinas diferentes apontam para serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um armazenamento compartilhado, emita credenciais independentes de gravação para o prefixo de cada projeto e credenciais somente leitura para seus consumidores. Conceda aos gravadores PUT e GET condicionais nos objetos do respectivo projeto. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao gravar, um builder deve falhar ao gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH dedicada apenas ao encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite encaminhamento de socket Unix e reverso, encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um recusado. Mantenha as credenciais SSH e as credenciais S3 nos respectivos vaults dos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer não assinado nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retenha artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o comando prune informa o que removeria. A limpeza aplicada
protege as releases indicadas pelos registros de implantação mais recentes.
Se esse histórico estiver indisponível ou se uma release registrada não tiver
identidade, a limpeza aplicada normal recusa a operação. Essa proteção não
atesta a identidade do processo atual; retenha explicitamente os artefatos de
recuperação e investigue implantações fora de banda antes de excluir.

Reter um artefato é apenas uma parte da recuperação. Uma aplicação anterior
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração de ferramentas do projeto {#project-tool-integration}

Sondas e ferramentas de conta específicas da aplicação pertencem ao repositório
da aplicação. O Omnitron fornece o transporte de nós, a coordenação de
implantação e os endereços dos contêineres.

O ambiente do contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace
vem do nome do projeto registrado, em letras maiúsculas e com a pontuação
substituída por sublinhados. Os valores usam o prefixo real dos contêineres da
stack. Portanto, um projeto chamado `sample` recebe `SAMPLE_PG_CONTAINER`,
mesmo que seus contêineres usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada continue sendo um ambiente de
testes de integração sem tornar sua identidade parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada para servidor/CLI: mantenha-o fora dos bundles do
navegador e deixe o daemon reter as credenciais de transporte no seu vault.
A CLI padrão e os Pipelines do Console continuam sendo a interface para
executar e acompanhar implantações.

### Verifique um recibo de implantação {#deployment-target}

Um Pipeline pode concluir com sucesso após preparar um build. Para saber se
ele também ativou a aplicação pretendida, verifique o destino salvo e o recibo
de execução separadamente. Os helpers em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o destino e o digest de revisão opcional. Uma execução parametrizada não se qualifica. |
| Ele reportou ativação? | `deploymentConfirmed` exige sucesso da execução e da única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Ele rejeita linhas não relacionadas de controladores mais antigos que
ignoram o escopo.
Uma rota salva não concede autoridade. Para obter o estado atual do processo,
siga [a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Faz o build dos commits fixados do projeto e do runtime |
| `omnitron release list` | Lista os artefatos do controlador e o histórico de implantações registrado |
| `omnitron release status <project>` | Observa o posicionamento da stack, o estado do processo e o histórico de implantações separado |
| `omnitron release show <id>` | Inspeciona commits, gates e artefatos |
| `omnitron release attest <id>` | Registra resultados de sondas para uma stack |
| `omnitron release push <id>` | Envia para o armazenamento de artefatos configurado |
| `omnitron release pull <id>` | Busca e verifica uma release armazenada |
| `omnitron release prune` | Visualiza ou aplica a retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não limpa o diretório em execução no momento. Uma falha de transferência, validação do arquivo compactado ou verificação do destino deixa os arquivos existentes da aplicação no lugar. Releases verificadas nunca instalam pacotes na chegada. O caminho explícito de bundle de desenvolvimento legado possui verificações próprias de instalação e de engine; ele não serve como fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades de produtor e consumidor, o destino exato de execução e a vinculação ao proprietário físico. Reutilizar o recibo de outro proprietário é recusado mesmo quando os bytes do SDK coincidem. A preparação não avalia nenhum módulo da aplicação. Uma entrada instalada deve passar pela verificação do seu recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Em cada nó, todos os artefatos selecionados devem ser instalados e migrados com sucesso antes da publicação de novas definições de boot. Se uma preparação falhar, nenhum candidato naquele nó será ativado. Migrações anteriores bem-sucedidas já podem ter sido confirmadas: isso não é uma transação entre bancos de dados de aplicações. Use alterações de esquema retrocompatíveis e backups verificados de banco de dados.

A publicação preserva as definições das aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização de host mantendo seus hooks e grava arquivos privados de boot por meio de substituição atômica de arquivo. Um snapshot privado de registro no nó permite restaurar a configuração anterior após uma falha de publicação/registro. Uma publicação de múltiplos arquivos pode ser interrompida; a verificação prévia de atualização de host recusa configurações inconsistentes. A restauração da configuração não comprova, por si só, que os processos em execução foram revertidos; inspecione a saúde das aplicações e o resultado da implantação.

### Gere o build à frente do checkout em execução {#published-source}

Suponha que um checkout limpo e registrado precise permanecer na revisão A enquanto sua branch publicada já está pronta para a revisão B. Para uma única operação `xec update stack-auto`, adicione um objeto `publishedSource` em `builder` em uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua ref local de branch e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A ref local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor gera o build de um snapshot limpo a partir da ref de rastreamento verificada, mantendo intactos o checkout registrado e suas dependências. Qualquer alteração em qualquer uma das revisões ou no remoto antes do envio bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma alteração posterior na branch não indica se uma operação enviada chegou a ser executada. Inspecione o recibo dela antes de tomar outra decisão.

Esse modo exclui `--watch`. Omita `publishedSource` para seguir a branch local. Para uma transferência de backend, verifique separadamente quaisquer [recibos de montagem históricos](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds no emissor e bundles offline {#selective-tests-and-issuer-builds}

- **Pré-visualização e execução de testes seletivos:** pré-visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (passar o `--test-scope <digest>` retornado vincula o build exatamente a essa seleção; observe que clones rasos sem histórico de `--test-base` não conseguem comprovar um conjunto afetado). Projetos que implementam gates seletivos expõem
  `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor também podem exigir
  `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds no emissor e bundles offline de registro:** delegue o build da release para um nó emissor registrado com
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Para builds em emissores Linux x64 sem acesso direto ao registro, forneça um espelho offline verificado via
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação de subárvore web offline e `sourceStamp` nativo:**
  `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }`
  para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK em vendor e preparação de reversão:** inclua em vendor uma revisão limpa do Omnitron
  com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  e adote-a via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Antes de alternar uma stack consumidora para uma nova release de SDK do registro, prepare seu snapshot de reversão com
  `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pools imutáveis de ativos estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando usuários mantêm abas abertas entre implantações de frontend, retenha ativos anteriores com hash no pool imutável de ativos do host em
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 completo do diretório. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação após falhas e serve respostas `404` genuínas com `Cache-Control: no-store` para ativos ausentes (nunca um fallback SPA HTML). Scripts de implantação no servidor podem usar `RemoteDeployer.carryPreviousBuildForward` (com escopo do proprietário), `immutableAssetsRoot(owner)` e `publishLocalAssets` de `@omnitron-dev/omnitron/operations`.

### Prepare um gateway enquanto o site antigo atende tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Files. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original continua no ar. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores de origem e destino revisadas. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua-o junto com `--stage-direct-gateway` na primeira preparação. Apenas um arquivo regular `lua/<name>.lua` com permissão `0644` pode ser alterado na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada mantida, o destinatário verifica os bytes montados, testa a configuração e permite um único reload após a validação. Ele deve observar workers substitutos estáveis sob o mesmo processo mestre. Se uma resposta estiver ausente ou os workers divergirem, mantenha ambos os builds, o registro da parada e o diário do destinatário. Reconcilie a operação antes de executar outra ação. Não repita o reload.

Se um envio para o gateway direto for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o diário do destinatário sem modificar o seletor ativo nem as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa apenas dos arquivos estáticos:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de staging do diário de preparação. A revisão verifica a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 verifica o único envio rejeitado e intocado comparando o tamanho do arquivo compactado e o SHA-256; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa prepara apenas a árvore estática, sem reinstalar aplicações, alternar o seletor nem recarregar o gateway.

Para uma stack local em árvore de trabalho com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma alteração local em `lua/*.lua` comparando-a com commits Git e arquivos ativos montados.

`omnitron fleet publish-assets` retém separadamente os ativos públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados. Isso pode manter chunks antigos com hash disponíveis para navegadores após uma alternância.

O protocolo de implantação usa comandos ocultos do destinatário executados como a conta de serviço registrada, com descritores privados `0600` de arquivo compactado (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade de descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de bloqueio, `omnitron fleet receive-static` transmite e valida o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` executa uma publicação aprovada. Execute o fluxo de implantação revisado em vez de chamar esses workers manualmente. Consulte o [guia de atualização de host](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem preparar uma release de retorno compatível com o mesmo SDK (`xec recovery-handlers`), verificar programas históricos de migração do registro (`reviewRegistryCliRelease`) e coordenar um proprietário de dados PostgreSQL registrado (`xec migrate-release`), consulte [Migrações aditivas do PostgreSQL revisadas](./migrations.md#reviewed-additive-postgres-migrations).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham na verificação prévia antes de parar o daemon. O executável Node real de um daemon em fork é capturado e reutilizado para a reinicialização controlada, sem alterar o link global do Node no host. Atualizações via systemd preservam a vinculação de runtime da unidade capturada. As verificações de saúde específicas de cada aplicação devem passar após a restauração.

Novos nós sem um runtime usam Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine das aplicações e use uma configuração de runtime ou de supervisor com escopo explícito ao atualizar um host que executa outros softwares.
