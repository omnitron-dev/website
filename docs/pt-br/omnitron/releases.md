---
id: "pt-br/omnitron/releases"
slug: "/pt-br/docs/omnitron/releases"
title: "Releases e verificação"
description: "Faça o build a partir de commits fixados do projeto e do runtime, verifique os artefatos, ateste em uma stack e mantenha um caminho de recuperação."
locale: "pt-br"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Releases e verificação {#releases-and-verification}

O comando `omnitron release` separa o build de um artefato da sua implantação. Uma release
registra o **commit do projeto** e o **commit do Omnitron** usados no build de suas
aplicações. O build é executado em clones limpos e armazena seus gates, artefatos
e manifesto.

## Desenvolvimento local do SDK e implantações via registry {#local-sdk-development-and-registry-deployments}

[Configure o registry](../getting-started/package-registry.md#project) para o seu workspace. Forneça ao executor de build um acesso de leitura separado. Verifique se as versões fixadas estão disponíveis antes de criar uma release.

Faça commit das versões exatas da plataforma no seu catálogo do pnpm e no
lockfile de registry resultante. Com um checkout local do framework, `omnitron sdk init` prepara um pequeno
hook do pnpm para o repositório consumidor. Faça commit desse hook e do lockfile atualizado.
Pare as aplicações da árvore de trabalho antes de trocar suas dependências instaladas.
A partir do workspace consumidor:

```sh
omnitron sdk dev /work/framework --stack dev
```

O comando faz o build dos pacotes selecionados e verifica a resolução física deles
entre os importadores do workspace. Um perfil privado em `.omnitron/dev-sdk` fornece
as substituições locais e o lock do pnpm para instalações normais, comandos de teste e IDEs.
Mantenha o comando em execução enquanto edita a plataforma. Ele observa alterações no código-fonte,
aguarda builds bem-sucedidos e, em seguida, atualiza as aplicações online afetadas cuja
política de observação esteja habilitada na stack local indicada. Um frontend Vite pode servir os
módulos gerados pelo build dos pacotes selecionados pelo seu fluxo normal de HMR. Omita `--stack`
para controlar você mesmo o recarregamento das aplicações. Use `--no-watch` para instalar o perfil
separadamente. Retome com `omnitron sdk dev --stack dev`. A seleção salva persiste,
mas o watcher é um processo em primeiro plano: ele para quando esse comando é encerrado.

Ao alterar a seleção, o comando primeiro preserva a instalação atual de dependências e
as saídas de build em `OMNITRON_DEV_CACHE`. Essa cópia de recuperação é separada dos
backups do banco de dados da aplicação: ela permite que `sdk recover` restaure exatamente
os bytes anteriores do SDK sem um novo build nem outra resolução de dependências. Coloque o
cache em um volume de desenvolvimento com espaço suficiente para os bytes retidos informados.
Um rebuild único explícito ou uma inicialização revisada também preserva uma cópia de recuperação
quando a seleção já está ativa. Um acerto de cache do Turbo ainda pode substituir arquivos
no diretório de saída.

A partir do Omnitron 0.4.13, cada linha de progresso do SDK indica a próxima fase e
mostra a duração da fase concluída junto ao tempo total decorrido.
O inventário mede os arquivos selecionados. A retenção os copia e verifica as
cópias. A verificação confere novamente os arquivos originais e salva a prova de recuperação.
A contagem em MiB informada abrange dependências e saídas geradas.

Leituras de arquivo, verificações de entrada e cópias independentes são executadas com concorrência limitada.
A prova registra conteúdo, modos de arquivo e links simbólicos em ordem determinística.
Se a cópia falhar, todos os gravadores ativos são concluídos antes que o diretório
privado de staging seja removido. A recuperação recusa edições externas ou uma
gravação interrompida cuja propriedade não possa ser estabelecida. Pare os consumidores
da origem antes da recuperação; um timeout não comprova que um gravador antigo parou.

Para uma stack da árvore de trabalho parada intencionalmente, confirme primeiro se a última
parada preservou a infraestrutura. Obtenha uma nova revisão de inicialização sobre esse estado
parado e, em seguida, forneça o digest dela ao watcher do SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

O watcher faz o build do SDK e solicita uma inicialização para essa parada. As primeiras
gerações confirmadas das aplicações estabelecem os recibos do SDK. Se a resposta for
perdida, inspecione o estado informado antes de tentar novamente. As aplicações que gerenciam
o próprio HMR (`watch: false`) são relatadas separadamente. Adicione `--no-watch` para
uma única inicialização revisada.

O comando `omnitron --json sdk status` informa a origem ativa e a contagem verificada de importações.
Adicione `--stack dev` para comparar os recibos existentes com as gerações atuais
do responsável.
Depois de parar as aplicações que usam o SDK de desenvolvimento, escolha o comando correspondente à distribuição no lockfile do projeto.

| Distribuição do projeto | Retorno do desenvolvimento | Verificação |
| --- | --- | --- |
| Pacotes npm | `omnitron sdk registry` | As versões instaladas e o SHA-512 correspondem ao lockfile congelado do registry. |
| Arquivos compactados do SDK com commit | `omnitron sdk vendored` | Os blobs Git dos arquivos compactados, os hashes do lockfile, os arquivos instalados dos pacotes e as dependências transitivas do framework correspondem. |

Defina `omnitron.release.frameworkInput` no manifesto do pacote raiz como `"registry"` ou `"vendored"` para exigir essa entrada nos builds de release. Para uma release vendored, forneça a revisão completa do framework com `--omni-commit` e o repositório de origem para reprodução. O builder verifica os arquivos compactados antes de instalar o projeto. Use `omnitron sdk recover` se uma troca de distribuição tiver sido interrompida.

## Reconstruindo um artefato {#rebuilding-an-artifact}

Um build direcionado resolve os mesmos nomes de stack que o daemon. Ele lê
`omnitron.stacks.json` do diretório registrado no checkout limpo e,
em seguida, aplica as declarações do arquivo de ecossistema com precedência em caso de
colisão de nomes. A seleção de artefatos, os programas de migração de banco de dados e os
arquivos estáticos do gateway usam esse mapa resolvido. Um arquivo de stack inválido interrompe o build.

Registre o diretório que contém a configuração do ecossistema. O builder
clona todo o repositório no commit selecionado e lê essa configuração
a partir do caminho registrado. Começando nesse ponto, ele localiza o
`pnpm-lock.yaml` com commit mais próximo até a raiz do repositório. O diretório desse lockfile
controla a instalação de dependências, os builds do workspace e os gates. Uma configuração aninhada pode
compartilhar o lockfile do monorepo. O manifesto registra seu caminho relativo em
`project.directory`.

Declare `@omnitron-dev/titan` como uma dependência de runtime de toda aplicação de
bootstrap. Durante o empacotamento, o builder resolve o ponto de entrada público dele
dentro do grafo instalado da aplicação. Uma dependência de Titan fornecida apenas por um
workspace pai falha nessa verificação antes que um arquivo compactado seja gravado.

Faça o build a partir de commits limpos do projeto e do framework com os lockfiles versionados no repositório e
o gerenciador de pacotes fixado por eles. O timestamp de build em um pacote limpo do framework é
a data e hora do commit; o registro da release armazena quando o build realmente foi executado. Uma exportação
de código-fonte sem metadados do Git pode fornecer `SOURCE_DATE_EPOCH` em segundos Unix inteiros
para o carimbo de build. A CI compara o SHA-256 de dois arquivos compactados compilados e
empacotados de forma independente e verifica se alterar o conteúdo de um arquivo ou a permissão de execução
altera o hash.

Hashes iguais de arquivos compactados identificam os bytes entregues. Eles não identificam,
isoladamente, um processo em execução, nem comprovam que dependências nativas compiladas para macOS
serão executadas no Linux. Use o recibo de inicialização e o runtime de destino ao verificar uma stack.

### Escolha o armazenamento de build {#choose-build-storage}

O builder nativo, o catálogo de releases, a inspeção de artefatos e a limpeza (pruning) usam a
mesma variável `OMNITRON_RELEASES_DIR`. Sem ela, as releases ficam em
`$OMNITRON_HOME/releases` (padrão: `~/.omnitron/releases`). Defina essa variável no
ambiente tanto do controlador quanto da CLI para colocar checkouts de código-fonte,
dependências de build instaladas, logs e artefatos em um disco dedicado.

Crie os diretórios primeiro em um disco de build montado. Por exemplo:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

O diretório de releases deve ter um caminho absoluto e já existir. Um disco indisponível
faz a operação falhar; o Omnitron não cria um caminho de montagem substituto nem recorre
ao disco do sistema. As saídas temporárias de build usam um diretório privado exclusivo
sob a raiz temporária do sistema operacional (`TMPDIR` no macOS/Linux, `TEMP`/`TMP` no Windows).
Cada processo filho recebe esse diretório privado; conclusão normal, falha e
cancelamento o removem. O encerramento abrupto do processo de build pode deixar
dados temporários para trás. Mantenha o caminho da raiz temporária curto quando os testes criarem sockets
Unix. `--keep-source` preserva os checkouts de código-fonte, mas não os arquivos temporários.

A seleção do armazenamento pertence ao host. Substituições de ambiente por build não podem
alterar esses caminhos. Alterar o diretório não migra um catálogo existente:
preserve seus artefatos e registros, e coordene qualquer realocação com
builds e implantações ativos. Um controlador em execução deve receber a mesma
configuração por meio de sua ativação normal e revisada.

### Qualifique uma cópia de trabalho separada {#qualify-a-separate-working-copy}

Instale as dependências em cada checkout usando a versão de destino do Node e a versão do pnpm
fixadas pelo projeto. Mantenha `verifyDepsBeforeRun: error`. Um symlink para todo o
`node_modules` de outro checkout também reutiliza o estado do workspace e os links
daquele checkout; lockfiles iguais, isoladamente, não tornam essa a instalação deste checkout.
Em vez disso, compartilhe o [armazenamento endereçável por conteúdo](https://pnpm.io/symlinked-node-modules-structure)
do gerenciador de pacotes. Em um checkout recém-criado, execute normalmente as verificações declaradas do projeto:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Use `--offline` na instalação quando o armazenamento já contiver todos os pacotes
necessários. Um pacote ausente é um pré-requisito não atendido. Mantenha o lockfile, as verificações
de integridade dos arquivos compactados e os scripts de build permitidos intactos. Executar diretamente
um binário de teste subjacente pode ajudar a diagnosticar uma falha, mas não comprova que o ponto de entrada
normal do gerenciador de pacotes passou. As dependências nativas devem corresponder ao
Node, ao sistema operacional e à arquitetura selecionados.

As verificações na cópia de trabalho cobrem os arquivos presentes durante aquela execução. Para uma release,
faça commit do código-fonte desejado e use o builder existente. Ele cria clones limpos,
instala a partir do lockfile congelado e registra os gates e artefatos declarados.
Para arquivos compactados vendored do framework, forneça a revisão completa de origem e um repositório
local que a contenha; o builder reproduz e verifica seus bytes.
A reprodução executa o `pnpm run build` declarado pelo framework, incluindo quaisquer
etapas auxiliares de geração/declaração, com as leituras de cache do Turbo desabilitadas. Ela não
substitui isso por uma lista parcial de tarefas. O resultado deve corresponder ao SHA-512 de cada
arquivo compactado com commit antes que a instalação da aplicação ou os gates sejam executados.
Um repositório Git local é uma origem suportada e não exige push.

Os builds atuais dos pacotes do SDK resolvem o compilador a partir do lockfile do workspace. Para
um SDK histórico, mantenha as ferramentas de build exigidas por aquela revisão no `PATH` do
builder isolado. Se os scripts de build chamarem `npx`, inclua a CLI do npm incluída
na distribuição fixada do Node.js. Execute o build declarado do pacote na
mesma imagem, com o mesmo `PATH` e a mesma política de rede, antes de qualificar a release
completa. O recibo do build completo identifica os artefatos resultantes.

Um diretório isolado para o controlador mantém os registros e a saída da qualificação fora
do registro de um controlador em execução. Crie um diretório novo para a tentativa,
deixe seu daemon parado e use o mesmo diretório para ambos os comandos:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registre o diretório que contém `omnitron.config.ts`, que pode estar aninhado em um
monorepo. Declare os gates por meio de `omnitron.release.gates` no `package.json`
do workspace ou no `scripts/gates.mjs` existente, nunca em ambos. Sem nenhum dos dois,
o manifesto registra `not-run`; um artefato não é evidência de que os testes passaram.
`OMNITRON_HOME` isola o estado do controlador, não os bancos de dados de teste, as portas
da aplicação ou os serviços externos. Configure-os separadamente para as verificações do projeto.

### Mantenha a semântica de resolução do gerenciador de pacotes {#keep-package-manager-resolution-semantics}

Uma release verificada preserva o grafo de dependências de produção instalado a
partir de seu lockfile congelado. A reutilização de build gera o hash das regras
efetivas de override do pnpm, de sua ordenação e do conteúdo dos arquivos locais
de override. Arquivos qualificados por versão, aliases, seletores específicos de
pacote pai e remoções de dependências participam, portanto, da mesma identidade
de build sem serem convertidos para as regras de outro gerenciador de pacotes.
Alterar os bytes de um arquivo no mesmo caminho invalida a reutilização; um
checkout idêntico em outro caminho temporário não. Os arquivos locais de
override devem permanecer dentro do workspace selecionado e preservar seus bytes
verificados.

Um bundle de código-fonte instalável pelo npm é uma saída diferente. Suas formas
de override suportadas são mais restritas. Em particular, `parent>child` no pnpm
visa um filho imediato, enquanto um override aninhado no npm também afeta
descendentes mais profundos. O Omnitron recusa uma conversão não suportada em
vez de ampliar seu efeito. Arquivos locais qualificados por versão também exigem
o caminho de release verificada:

```bash
omnitron release build <project>
```

Isso empacota o grafo instalado verificado para o alvo selecionado. Não relaxa
as verificações de admissão de código-fonte, lockfile, arquivo ou runtime.
Consulte a documentação nativa sobre
[semântica de overrides do pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
e
[semântica de overrides em bundles do npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Mantenha a identidade do repositório separada das credenciais {#keep-repository-identity-separate-from-credentials}

Os endereços de repositório tornam-se proveniência pública de build na CLI, no
Console e nos manifestos exportados. Use um auxiliar de credenciais do Git ou um
agente SSH para autenticação. Os builds de release rejeitam URLs remotas que
contenham informações de usuário HTTP, senhas, parâmetros de consulta ou
fragmentos antes de clonar ou registrar esses endereços. Nomes de usuário SSH
comuns e caminhos de repositório local continuam suportados.

Um manifesto existente que seja inseguro ou malformado é reportado como
**manifesto inválido**, com um motivo seguro de recusa; ele não é apresentado
como um build inacabado. O catálogo retém seus metadados brutos, incluindo
manifestos de produtor incorporados. A admissão verifica as mesmas identidades
sem alterar seus bytes fixados. Restaure um manifesto original verificado ou crie
uma nova release com um remoto sem credenciais; editar um manifesto selecionado
invalida seu digest.

### Operações independentes de projeto {#independent-project-operations}

Uma equipe de projeto pode enviar um build ao controlador pela CLI ou em **Releases → Build** no Console. Ambos enviam para o mesmo serviço Netron. O ID do job retornado identifica o trabalho entre os clientes. Fechar o cliente mantém o job sob supervisão do controlador.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Execute `omnitron --json release preflight` para inspecionar as ferramentas instaladas, os slots de build e o suporte a publicação. A caixa de diálogo de build no Console lê as mesmas capacidades e respeita controladores mais antigos com um único ambiente de build exclusivo. Projetos diferentes podem gerar builds simultaneamente. Um envio duplicado é recusado com o ID do job existente. Use esse ID para acompanhar ou cancelar o job. Por padrão, o controlador inicia até dois builds, ou um em um ambiente de build com uma única CPU. Defina `releaseBuildConcurrency` na configuração da instância de acordo com a capacidade de CPU, memória, disco e serviços de teste. Projetos adicionais aguardam na ordem de envio. Cancelar um job na fila o remove antes da instalação ou execução. Cada job em execução possui seu próprio diretório de código-fonte, logs, grupos de processos e sinal de cancelamento.

Os jobs na fila e em execução aparecem na visualização **Releases** do projeto. O workspace global exibe os jobs ativos entre todos os projetos. Operadores podem cancelar um job. Visualizadores podem inspecionar seu progresso. Overrides de variáveis de ambiente exigem acesso de administrador. O histórico de jobs mantém os nomes das variáveis de ambiente e omite seus valores. Após uma reinicialização do controlador, um manifesto final recupera o resultado. Um job incompleto é identificado como interrompido e fica disponível para inspeção. Faça um novo envio para tentar novamente.

#### Implante uma release qualificada {#deploy-a-qualified-release}

Gere o build em uma máquina correspondente ao alvo de execução, incluindo o executável do Node, a ABI e a libc. O ponto de entrada em primeiro plano `release build` oferece suporte a ambientes de build de CI isolados sem um controlador funcional. Um armazenamento de releases compartilhado compatível com S3 e devidamente configurado transporta releases qualificadas entre um ambiente de build e um controlador. O índice é publicado depois que todos os bytes chegam. Os gravadores atuais endereçam cada payload por SHA-256 e confirmam um índice de formato 2 usando um PUT condicional do S3. Publicadores simultâneos com builds diferentes sob o mesmo ID não conseguem sobrescrever o payload vencedor. Medições simultâneas do mesmo build são mescladas com o índice atual. Os leitores verificam cada payload e o manifesto antes de instalar a release.

Atualize os controladores que publicam ou baixam de um armazenamento compartilhado antes de habilitar gravações no formato 2. Os leitores atuais também aceitam o formato 1. Um índice legado inalterado permanece no formato 1. Atualizar seu conteúdo ou executar um reparo publica um snapshot verificado no formato 2. As aplicações já instaladas continuam usando sua seleção local. O endpoint S3 deve suportar PUTs condicionais e ETags fortes.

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

**Releases → Gerar build de uma release** oferece **Publicar build verificado no armazenamento compartilhado** quando o controlador anuncia um destino configurado. Ambos os clientes enviam o mesmo job. A publicação começa depois que todos os gates passam e os artefatos solicitados são gerados. O recibo final inclui o SHA-256 do índice. Se um controlador perder a resposta, inspecione o job e use `release push <id>` para reconciliar o build concluído. Um ambiente de build isolado ainda pode executar um build em primeiro plano e publicar seu diretório verificado com `release push` a partir de uma máquina configurada.

**Releases → Deploy** e a caixa de diálogo de release da stack aceitam uma seleção do catálogo ou um ID de release exato. A verificação inicial é somente leitura. **Buscar e verificar** transfere uma release ausente para o catálogo do controlador e repete a admissão no alvo. A preparação também disponibiliza os arquivos instalados para uma stack local. Operadores em stacks diferentes que solicitam a mesma release ausente compartilham o download. Um diretório local incompleto permanece intacto para investigação. Um comando explícito `stack start --release` pode buscar a release diretamente do armazenamento configurado. A retomada automática usa a seleção instalada.

Durante uma inicialização, a CLI interativa e o Console exibem observações atualizadas de nós e aplicações para o projeto, a stack e a release selecionados. A caixa de diálogo pode abrir a stack enquanto a execução continua. Uma transferência concluída ou um feed de progresso indisponível não conclui a inicialização. Após o deploy, inspecione os recibos de inicialização e a prontidão das aplicações. A reversão (rollback) usa a release verificada anterior por meio das mesmas operações de admissão e inicialização. Verifique a compatibilidade do banco de dados e mantenha um ponto de recuperação específico da stack quando uma migração alterar dados persistidos.

Slots de build e leases de deploy protegem recursos diferentes. Em nós disjuntos, os projetos fazem deploy de forma independente. Deploys imutáveis aguardam até cinco minutos por um gravador identificado em um nó compartilhado. Defina `settings.deploymentLeaseWaitSeconds` de 0 a 1800 na declaração da stack. Zero reporta a contenção imediatamente. `stack progress` e a visualização de deploy do Console mostram o nó ocupado e a stack que o detém. Outros nós já adquiridos são liberados durante a espera. Uma nova verificação de admissão precede a primeira mutação após a contenção. Um comando remoto não resolvido exige inspeção. Todos os nós de destino devem estar acessíveis para adquirir seus leases em um deploy imutável.

O design do plano de controle descreve os limites de propriedade e os cenários de falha para hosts compartilhados. [Auditoria e design de deploy multiprojeto](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspecione a proveniência das migrações {#inspect-migration-provenance}

Um artefato de aplicação registra seu pacote Git proprietário em
`artifacts[].packageSource`. O mapa `migrations` identifica arquivos de migração
rastreados; `migrationPrograms` identifica os módulos de entrada declarados
explicitamente, incluindo registros cujos nomes de arquivo não contêm
`migrations`.

Cada entrada declarada registra o caminho de origem, o blob Git e o SHA-256,
além do caminho compilado e do SHA-256 do fechamento empacotado real. O ambiente
de build usa a mesma propriedade de banco de dados e os mesmos overrides de
stack do deploy. Com `--for <stack>`, ele registra as declarações dessa stack.
Sem uma stack selecionada, ele combina as stacks configuradas e recusa vínculos
conflitantes. Ele verifica arquivos físicos e bytes de origem confirmados em
commit sem avaliar código de aplicação ou de migração.

A proveniência do programa não comprova quais migrações foram executadas em um
banco de dados, nem inventaria todos os arquivos-fonte importados. Um registro
pode mudar ao adicionar uma migração; sua impressão digital é separada do mapa
imutável de arquivos de migração. O executor compartilhado Kysera continua
responsável por comparar o corpo das migrações aplicadas com o histórico do
banco de dados. Aplicações importadas preservam os registros do produtor.
Registros ausentes em um artefato mais antigo significam **desconhecido**, e um
mapa de arquivos de migração vazio não comprova a ausência de programas de
migração.

### Inspecione um arquivo sem executá-lo {#inspect-an-archive-without-running-it}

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

Obtenha `trustedManifestSha256` a partir da seleção de release revisada,
independentemente do armazenamento inspecionado. O resultado inclui o artefato
consumidor, seu produtor e alvo originais, o fechamento verificado, além do
tamanho e do SHA-256 de cada arquivo solicitado. O armazenamento padrão pode ser
substituído com `releasesRoot`.

A inspeção reutiliza o carregamento de release, a extração limitada e a
verificação completa do fechamento. Ela aceita um alvo diferente da máquina de
inspeção e nunca importa código da aplicação, inicia um proprietário nem
registra uma instalação. Os arquivos solicitados devem ser membros físicos
regulares. O cálculo de hash é feito em streaming; `includeContents` permite
optar por incluir no máximo 4 MiB por arquivo e 16 MiB por solicitação. É
possível solicitar até 64 arquivos, além do ponto de entrada de inicialização.
Cópias temporárias privadas são removidas tanto em caso de sucesso quanto de
falha. Os limites de recursos existentes do verificador de árvore completa
continuam sendo aplicados.

Isso comprova a integridade em relação ao manifesto confiável, e não permissão
de deploy, aprovação nos gates de release, comportamento da aplicação ou
segurança de migrações. Um arquivo legado sem inicialização compilada,
fechamento ou alvo registrado é recusado. O carregador compartilhado verifica
todos os arquivos da release selecionada; portanto, um artefato irmão ausente
ou corrompido também faz a inspeção ser recusada.

### Alinhe o alvo de execução {#match-the-execution-target}

Um arquivo compactado verificado da aplicação contém seu código compilado, as
dependências de produção, os pacotes opcionais instalados e as dependências peer
resolvidas. Faça o build com o sistema operacional, a arquitetura, o binário do Node
e a libc de destino. `omnitron release show <release>` e
**Releases → Compilada com** exibem o alvo. Manifestos mais antigos exibem *Alvo não
registrado*. A saída JSON também inclui o digest do executável do Node.

A aplicação detém seu SDK completo e seu adaptador de bootstrap. As instalações local
e remota preservam o mesmo grafo de dependências arquivado: bytes de pacote,
dependências peer, dependências opcionais e identidades de módulo permanecem aqueles
admitidos pelo build. Um proprietário atualizado de forma independente fornece a
supervisão de processos e o executável exato do Node; ele não substitui os pacotes
Titan ou Omnitron da aplicação. O commit do SDK da aplicação e o commit do
proprietário são identidades separadas e podem ser diferentes.

Ambos os caminhos usam a mesma extração delimitada de arquivo compactado e a mesma
verificação de fechamento. Antes da execução, eles verificam o digest e o tamanho do
arquivo compactado, o ponto de entrada de inicialização compilado, o grafo privado de
pacotes, o payload completo, o alvo e as opções permitidas do Node. A entrega
verificada é executada offline, sem instalar dependências nem revincular o grafo. Uma
divergência recusa a operação informando sua causa; refaça o build para o alvo exigido
ou corrija a entrada declarada em vez de modificar um arquivo compactado instalado.

A admissão remota e a entrega verificada usam a mesma sonda nativa autenticada do
proprietário. Ela verifica o supervisor registrado, o processo ativo, o runtime selado
e o protocolo privado de execução residente 1 do Netron. A sonda mede o alvo com o
executável real do Node do proprietário, independentemente do controlador e do shell
de login SSH. A admissão compara plataforma, arquitetura, versão do Node, ABI nativa,
SHA-256 do executável e libc com o produtor de cada artefato. Um commit de framework
correspondente não pode substituir essa evidência; commits de framework diferentes são
válidos.

O backend receptor fornece o extrator a partir de seu runtime atestado; o
proprietário fornece a vinculação de execução. O ID do proprietário, o PID e a época
do controlador são verificados antes da entrega, do registro e da inicialização.
Um protocolo desconhecido, um daemon acoplado ou uma concessão alterada recusa a
operação. Essas verificações preservam os requisitos existentes de função e de
isolamento (fencing) de destinatários; elas não constituem uma transação entre nós.
Um proprietário mais antigo pode executar o próprio SDK compatível da aplicação sem
reivindicar recursos mais recentes de recibo de inicialização.

A configuração opcional `NODE_OPTIONS=--max-old-space-size=<MiB>` deve corresponder ao
valor registrado no arquivo compactado. Caminhos de módulo, loaders e preloads
adicionais não podem ser atestados. Após a inicialização, o proprietário verifica o
ponto de entrada da aplicação, o runtime e a árvore de arquivos instalada. O recibo de
inicialização permite que a CLI e o Console distingam o histórico de entrega da
release que um processo está realmente executando.

### Interprete uma inicialização remota após uma resposta perdida {#remote-start-evidence}

Uma conexão interrompida deixa duas perguntas distintas em aberto. O nó receptor iniciou a aplicação? O controlador consegue confirmar qual release está em execução? Verifique o recibo de inicialização do receptor, a contagem de aplicações online e a saúde da aplicação antes de repetir uma inicialização.

O controlador pode ler o diagnóstico com escopo do receptor após a perda de uma resposta SSH. Ele distingue um resultado pendente, um tempo esgotado, uma perda de conexão com o daemon e uma configuração alterada. Uma inicialização parcial pode incluir o número de aplicações online. A saída bruta da CLI permanece no nó receptor.

O provisionamento pode aguardar até dois minutos quando as únicas verificações não concluídas forem as primeiras sondas de saúde do Docker. Ele verifica as mesmas identidades de contêiner e o resultado completo do provisionamento antes da instalação da aplicação.

### Fixe uma stack local {#pin-a-local-stack}

Uma stack local pode manter o código da aplicação separado do checkout do
desenvolvedor. A release selecionada identifica o arquivo compactado e o manifesto
usados em inicializações futuras. A configuração registrada do projeto continua
fornecendo seus diretórios de trabalho, ambiente, locais de dados e infraestrutura.
Uma stack que nunca selecionou uma release continua iniciando a partir de sua árvore
de trabalho.

A admissão compara as entradas de código-fonte da configuração com o commit da
release. Importações relativas podem alcançar configurações irmãs ou arquivos
compartilhados em qualquer lugar do mesmo repositório; esses arquivos e os diretórios
de configuração distribuídos participam da verificação. Tanto o link simbólico usado
quanto seu destino resolvido participam: alterar apenas o link não pode selecionar
silenciosamente outra configuração com bytes atuais idênticos. Todo link usado deve
ser rastreado, incluindo links em caminhos de diretório; seu destino resolvido deve
permanecer dentro do mesmo repositório e não pode ser uma entrada de código-fonte
ignorada. As mesmas regras abrangem links usados pelos arquivos de configuração
distribuídos. Links não rastreados ou que escapam do repositório, destinos ignorados,
código importado fora do repositório e código-fonte dentro de um submódulo Git sem
sua própria vinculação verificada recusam a admissão.

Um erro de inventário de entradas interrompe a preparação; ele não reduz
silenciosamente o conjunto de arquivos verificados. Arquivos comuns de runtime
ignorados, como segredos locais da máquina lidos explicitamente pela configuração,
permanecem como entradas de runtime cujos bytes não são verificados em relação ao
commit da release. Essa exceção não torna admissível código importado ignorado nem o
destino ignorado de um link simbólico usado. Um recibo de código-fonte não atesta
todos os arquivos ou serviços externos que um código de configuração confiável pode
ler.

1. Faça o build da release do projeto para o alvo de execução local. Cada aplicação
   precisa de um ponto de entrada empacotado e de um grafo completo de dependências
   de produção. Aplicações bootstrap devem resolver seu próprio adaptador Titan e
   Omnitron compatível. Por padrão, o bootstrap empacotado é `dist/bootstrap.js`.
   Defina `releaseEntry` na aplicação para selecionar outro arquivo JavaScript
   compilado dentro do pacote dela.
2. Execute `omnitron --json stack prepare-release <project> <stack> <release>`.
   A preparação verifica os arquivos compactados e os posiciona em um diretório
   privado. Ela pode ser executada enquanto a stack atende tráfego. Uma preparação
   bem-sucedida pode relatar `prepared: true`, `ok: false`, `state: "requires-stop"`.
   Os arquivos estão prontos, mas as aplicações ativas ainda usam o código anterior.
   Para uma stack local com proprietário independente,
   `declarations: "refresh-required"` significa que o controlador precisa das
   declarações desse candidato específico antes de poder revisar a preservação. Um
   administrador executa
   `omnitron topology refresh <project> <stack> --release <release>` enquanto a
   implantação atual está atendendo. Inspecione quaisquer falhas de captura por
   aplicação. Verifique a admissão novamente e execute
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   para revisar os recursos reais antes de agendar a parada. Um posicionamento que
   exige uma parada continua relatando esse estado.
3. Registre a seleção atual obtida com
   `omnitron --json stack status <project> <stack>` e combine uma janela de
   manutenção da aplicação. Para manter bancos de dados e outros contêineres da stack
   em execução, revise
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` e, em
   seguida, execute o mesmo modo com `--review <digest>`. Isso interrompe as
   aplicações, desabilita a retomada automática e preserva a propriedade da
   infraestrutura e a release selecionada. Confirme todos os recibos de parada antes
   de prosseguir. Omita `--keep-infrastructure` apenas quando o plano revisado incluir
   a remoção de contêineres. Mantenha a release anterior ou a árvore de trabalho
   disponível para recuperação.
4. Execute `omnitron stack start <project> <stack> --release <release>`. Verifique a
   prontidão das aplicações e as verificações de saúde específicas da origem. Uma
   inicialização posterior simples, incluindo a recuperação do controlador, seleciona
   o mesmo manifesto. Recarregamentos do projeto preservam o ponto de entrada físico
   da release.

O controlador armazena o ID selecionado e o SHA-256 do manifesto no SQLite. O
proprietário mantém as aplicações isoladas (fenced) enquanto suas definições mudam.
Se o proprietário perder uma confirmação durante a troca, inspecione a stack antes de
emitir uma inicialização explícita para concluir a operação. Conteúdos de release
alterados ou ausentes bloqueiam a inicialização.

Antes de testar a recuperação após falha do controlador, verifique se
`execution.recovery.status` está como `ready` para a nova geração. Parar ou iniciar
uma aplicação invalida o certificado anterior. Uma falha antes do próximo certificado
deixa o proprietário residente atendendo suas aplicações e o supervisor aguardando
reconciliação. Consulte [Recuperação após uma falha do backend](./backend-handoff.md#recovery-after-a-backend-crash).

Para reverter, confirme que as aplicações afetadas foram interrompidas e execute o
mesmo comando de inicialização com o ID da release anterior. Se a origem original era
a árvore de trabalho, use
`omnitron stack start <project> <stack> --working-tree`. A escolha afeta
reinicializações posteriores. Migrações de banco de dados, gravações externas e
eventos que chegaram durante o tempo de inatividade precisam de seu próprio plano de
compatibilidade e recuperação. Uma reversão de código não restaura esses dados.

Uma fixação local exige um proprietário de execução independente conectado no macOS ou
Linux e o digest do executável do Node registrado no momento do build. Uma alocação
de propriedade de outro controlador obtém sua release desse controlador. Um gateway
local que atende um diretório estático mutável na árvore de trabalho não pode usar
essa seleção de release. Uma aplicação que depende de um script ou link simbólico
fora do arquivo compactado deve empacotar essa dependência antes de poder ser fixada.

### Alterando as aplicações de uma stack local {#changing-a-local-stacks-applications}

Use a mesma preparação de release, parada revisada e inicialização explícita quando uma stack local adiciona ou remove aplicações. Uma stack de desenvolvimento sem release fixada usa o mesmo contrato de owner com sua configuração registrada. O owner deve anunciar `stoppedStackReconciliation@1`. O comando `stack prepare-release` da CLI e a admissão de release do Console mostram quais registros mantidos serão retirados. Um owner mais antigo informa a necessidade de atualização do owner antes que a release selecionada seja alterada.

1. Mantenha a configuração anterior, a release e o plano de recuperação de dados. Prepare a nova configuração e a nova release, incluindo os arquivos completos do produtor para quaisquer aplicações importadas. O hash do script de um worker compartilhado, por si só, não fixa o SDK que ele importa.
2. Revise e conclua a parada de **toda a stack antiga**. Seu inventário mantido inclui aplicações já removidas da configuração de destino. Use `--keep-infrastructure` quando seus bancos de dados e outros contêineres precisarem permanecer ativos.
3. Inicie a nova release explicitamente. O owner verifica as gerações exatas que foram paradas, descarta observadores de código-fonte obsoletos, atualiza as definições mantidas e retira registros fora do grafo de destino. Em seguida, ele admite a inicialização normal ordenada por dependências. Logs, artefatos e infraestrutura são preservados.
4. Verifique a release observada e a saúde de cada aplicação. Após uma interrupção do controlador, inspecione o estado real do owner e tente novamente, de forma explícita, a inicialização selecionada. A recuperação a frio lê a mesma seleção no SQLite. O boot e a retomada automática nunca removem aplicações mantidas por conta própria.

Para fazer rollback, pare a stack atual, restaure a configuração anterior e selecione explicitamente a release anterior. Registros retirados anteriormente são criados a partir daqueles artefatos selados originais. Um plano desatualizado, um encerramento de processo não confirmado, uma operação inacabada ou uma falha em uma gravação durável bloqueia a transição; nada disso é tratado como uma remoção bem-sucedida.

Uma stack de desenvolvimento separada pode então fornecer HMR enquanto uma stack de serviços compartilhados mantém seu grafo selado de produtores. Dividir uma stack mista existente ainda exige uma parada revisada de todas as aplicações pertencentes àquela stack antiga. Isso não oferece parada pública persistente nem seleção de origem por aplicação, e não torna segura a troca da stack inteira sem revisar os serviços compartilhados que ela afeta.

### Modo de desenvolvimento e uma release selecionada {#development-mode-and-a-selected-release}

Uma stack local pode executar sua árvore de trabalho registrada ou uma release selecionada. Um host local, um checkout de projeto usado como `cwd` e `watch: true` não significam que o código em execução vem desse checkout. Inspecione a identidade da release observada e o ponto de entrada de cada aplicação. Um servidor web estático empacotado não executa o Vite nem fornece HMR; editar o checkout não atualiza esse servidor.

A seleção persistente atual se aplica a **toda a stack**. `stack start --working-tree` altera inicializações futuras de todas as suas aplicações e exige uma parada revisada dessa stack. `project reread` preserva uma release selecionada. Atualmente, não existe uma alternância durável por aplicação entre código da árvore de trabalho e código de release. Não substitua um payload instalado nem redefina uma entrada do owner de forma privada para simular isso: essa prática ignora a seleção e pode ser perdida na recuperação.

Uma transição confiável por aplicação exige a mesma seleção de origem persistida na inicialização, na releitura e nos diagnósticos, juntamente com uma transição do owner restrita às aplicações selecionadas. Ela deve preservar as identidades dos demais processos, sobreviver a uma interrupção do controlador e manter a origem anterior para rollback. Até que esse contrato seja implementado e qualificado, uma stack que contenha serviços científicos ou de produção compartilhados não deve ser alternada para o modo de desenvolvimento como correção de frontend.

### Usar uma aplicação de outro projeto {#use-an-application-from-another-project}

Um consumidor pode fixar uma aplicação de uma release de produtor compilada de forma independente. A release do produtor já deve existir no repositório de releases do controlador. Obtenha o ID e o `manifestSha256` exato com `omnitron --json release show <release-id>`; o Console mostra o mesmo digest em **Releases → Built with → Manifest SHA-256**. Registre ambos os valores na configuração do consumidor:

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

Compile o consumidor por meio do comando comum `omnitron release build`. Ele verifica os gates do produtor, o tamanho e o digest do arquivo, o ponto de entrada congelado, a origem do pacote e o destino de execução. Um arquivo antigo sem esses registros não pode ser importado. Um alias no consumidor altera o nome da aplicação em sua stack; ele não recompila o arquivo nem substitui o SDK do produtor. O consumidor carrega os bytes exatos do manifesto do produtor e o respectivo arquivo, permanecendo autossuficiente caso a release independente do produtor seja removida posteriormente do repositório. Importações aninhadas preservam cada referência de produtor e seus resultados independentes de gate.

Em **Releases → Artifacts**, expanda a origem de uma aplicação para ver o repositório e o commit do produtor, o commit do SDK, o destino e a cadeia de manifestos. As saídas em texto e JSON da CLI mostram a mesma origem por aplicação. Os campos de origem de nível superior do consumidor continuam descrevendo o próprio build. Esses são dados de entrada registrados do build; as observações da inicialização atual permanecem em **Deployment state**.

Aplicações importadas usam atualmente a instalação de release **local** verificada. Prepare e selecione a release do consumidor conforme descrito acima. O executável do Node, a ABI e a plataforma do produtor devem corresponder ao owner de execução local, e seu próprio adaptador e suas dependências devem permanecer dentro do arquivo. Seu diretório de trabalho padrão é o pacote instalado. Um `cwd` explícito pode apontar para dados mutáveis externos, mas não deve reintroduzir código de execução ou dependências de um checkout de desenvolvimento. Uma entrada `releaseFrom` também não pode sobrescrever `bootstrap`, `script`, `releaseEntry`, `releaseRoot` nem habilitar um watcher.

A preparação verifica o código sem executar o bootstrap do produtor. Detalhes de pré-requisitos e topologia permanecem desconhecidos até que sua declaração esteja disponível por meio do ciclo de vida normal da aplicação; uma importação não resolvida é informada explicitamente. Ao substituir uma release selecionada, as verificações de migração comparam o pacote real do produtor e seus arquivos de migração existentes. Proveniência anterior ausente ou migrações aplicadas alteradas bloqueiam a atualização.

A implantação remota de uma aplicação importada é recusada antes que haja alterações de provisionamento ou de registro. Ela exige declarações de implantação capturadas pelo produtor e um owner remoto compatível; uma importação local não concede essas capacidades. Owners locais mais antigos podem executar o pacote verificado sem informar um recibo de inicialização. A release selecionada e os arquivos inspecionados continuam sendo evidências úteis, mas nenhum dos dois é apresentado como uma identidade confirmada do processo atual.

### Montar um artefato de release em um serviço Docker local {#mount-a-release-artifact-in-a-local-docker-service}

Use `infrastructure.artifactVolumes` quando um serviço, como um gateway, precisar de arquivos enviados em um artefato de aplicação. Por exemplo, um gateway pode servir o diretório `dist/public` de uma aplicação fixada chamada `web`:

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

Declare `web` em `apps`. Defina `enabled: false` quando o gateway servir seus arquivos e a stack não dever iniciar nenhum processo web. O construtor de releases inclui o artefato referenciado, verifica a declaração de montagem e registra quaisquer programas de migração declarados. Compilar a primeira release do consumidor não exige uma stack em execução nem uma instalação existente do consumidor.

Antes de iniciar a stack, prepare e selecione a release do consumidor. O Omnitron verifica o payload instalado e monta seu diretório em modo somente leitura em `target`. O diagnóstico da stack na CLI e no Console identifica a aplicação, o serviço e o destino que ainda aguardam seleção. A topologia pode mostrar o serviço declarado antes que seu artefato seja instalado.

### Ler a origem da aplicação em execução {#read-the-executing-applications-origin}

Uma aplicação empacotada pode usar o ponto de entrada público `@omnitron-dev/omnitron/runtime` para associar sua saída durável aos bytes admitidos para sua inicialização. O bootstrap normal do Omnitron fornece `RUNTIME_CONTEXT` por meio da injeção de dependências do Titan antes que os provedores eager sejam inicializados. Isso não adiciona ao próprio Titan uma dependência do Omnitron.

`InstalledRuntimeContext` possui dois estados explícitos:

| Estado | Significado | Comportamento da aplicação |
| --- | --- | --- |
| `verified` | O ponto de entrada compilado, o payload instalado, o vínculo do SDK, o executável do Node e as opções permitidas correspondem ao recibo privado de instalação. | Registre a identidade do produtor e do consumidor junto com novas saídas. |
| `unavailable` | O desenvolvimento ou uma instalação legada não possui um contrato de origem compatível. | Informe proveniência desconhecida ou recuse uma operação que a exija. |

Metadados malformados, um payload alterado ou um runtime incompatível lançam `RuntimeOriginVerificationError`. Essas falhas nunca se tornam um contexto indisponível. Filhos verificados do bootstrap devem carregar módulos compilados da mesma instalação verificada. O desenvolvimento na árvore de trabalho mantém seu caminho comum de carregamento.

O contexto verificado contém `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` e `observedAt`. Artefatos importados preservam a release, o manifesto, o arquivo, o commit do projeto e o commit do SDK do produtor original. O consumidor registra separadamente a release selecionada e o alias da aplicação. A preparação local e a geração de recibos remotos usam o mesmo mapeamento de origem. Quando um owner compatível verifica um vínculo de consumidor, a CLI e o Console agrupam suas aplicações sob essa release selecionada e preservam cada produtor original nas evidências expandidas. Produtores diferentes dentro de uma mesma release de consumidor, portanto, não são confundidos com implantações conflitantes. Evidências ausentes ou malformadas do consumidor nunca se tornam uma seleção confirmada; recibos de inicialização legados mantêm seu significado original. Importações remotas permanecem sujeitas às restrições de implantação descritas acima.

`ownerAttestation` é explicitamente `null`: a verificação do payload na inicialização não é um recibo de inicialização do owner do processo nem uma verificação contínua da memória em execução. Um owner mais antigo pode executar a aplicação enquanto sua identidade de inicialização permanece ausente; o SDK da aplicação não pode adicionar capacidades sem suporte ao owner.

Para um script compilado independente, chame `verifyInstalledRuntime(new URL(import.meta.url))` antes de iniciar o trabalho. Isso verifica o ponto de entrada real do script; variáveis de ambiente, o Git HEAD de um checkout de origem e a versão de um pacote não substituem essa verificação. DTOs de navegador podem usar `ArtifactIdentity`, `assertArtifactIdentity` e `parseArtifactIdentity` de `@omnitron-dev/omnitron/runtime/identity` sem importar APIs de sistema de arquivos ou de processo; o parsing verifica os seis campos de identidade e não admite um artefato nem prova que o chamador forneceu metadados verdadeiros.

Para um coletor de dados, confirme uma sessão de ingestão com esse contexto antes de abrir um stream externo e preserve a identidade dessa sessão ao longo do processamento posterior. Não rotule novamente linhas históricas nem mensagens de outro produtor com o runtime do agregador atual. Mantenha explícita a ausência de evidências históricas.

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

`releaseFileHashes` rejeita links simbólicos. O gravador de arquivos também oferece suporte a links relativos internos para grafos de dependências, ordena as entradas, preserva os bits de execução e remove os timestamps do sistema de arquivos. A criação exclusiva protege uma release existente quando dois construtores terminam ao mesmo tempo.

## Compilar e inspecionar {#build-and-inspect}

Registre o projeto e faça o commit do `pnpm-lock.yaml`. O commit selecionado do
projeto determina como o controlador obtém o framework.

- **Registro de pacotes.** Declare `@omnitron-dev/omnitron` em um importer do workspace.
  O controlador resolve a configuração de registro do projeto, confere os arquivos compactados
  originais em relação aos digests SHA-512 do lockfile, verifica o commit de origem comum
  e confere os arquivos instalados do pacote. Não é necessário manter um checkout irmão do
  Omnitron. Os arquivos compactados precisam conter um `gitHead` completo; pacotes mais antigos
  sem essa evidência não conseguem comprovar o commit do framework. As credenciais do registro
  pertencem à configuração do gerenciador de pacotes, não ao manifesto da release.
- **Arquivos compactados do framework commitados.** Um workspace pode fixar tarballs
  locais do framework no Git. Informe o commit de origem exato com `--omni-commit <sha>`.
  O builder de release compila esse commit de forma independente a partir da origem selecionada,
  compara o conteúdo dos pacotes com os arquivos compactados, confere os digests SHA-512
  do lockfile e verifica os arquivos instalados do pacote. Nenhum provedor de hospedagem nem nome
  de branch é obrigatório. Um manifesto escrito pelo projeto consumidor não consegue comprovar
  a origem do pacote sozinho.
- **Checkout vinculado.** Para desenvolver o framework, aponte os links do workspace para um
  único checkout do Omnitron. O controlador compila os pacotes vinculados a partir de seu
  clone limpo. Misturar pacotes do framework vinculados e vindos do registro faz o build falhar.

### Ler o resultado do build {#read-the-build-result}

Um manifesto retido significa que o empacotamento foi concluído; não significa que a release
passou nas verificações. A CLI e o Console interpretam os mesmos resultados registrados de gates
e artefatos. `release build` retorna código de saída **0** apenas quando todas as verificações
registradas passaram e nenhum artefato falhou, **1** quando uma verificação ou artefato falhou e
**2** quando as verificações estão ausentes ou inacabadas (incluindo `--skip-gates`, timeouts e
verificações encerradas). Uma falha tem precedência sobre verificações inacabadas. Sinais e
exceções anteriores do build mantêm seus códigos de saída não nulos usuais.

O Console marca um build malsucedido como falho, exibe o motivo específico do gate ou
artefato e retém o ID da release, o manifesto, os logs e os resultados individuais
para diagnóstico. Verificações de build bem-sucedidas não autorizam a implantação:
a admissão de destino, origem, runtime, função e ciclo de vida ainda é executada ao
selecionar a release.

### Escolher uma origem do SDK {#choose-an-sdk-source}

A localização do repositório e a confiança nele são questões separadas. O Omnitron usa Git,
e não a API de um provedor de hospedagem, para inspecionar o histórico do código-fonte.
GitHub, GitLab, servidores privados, espelhos e repositórios locais usam o mesmo contrato.
O repositório do pacote oficial é um padrão fornecido pelos seus metadados, não um requisito
da plataforma.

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
`refs/tags/...` completo exige que ele corresponda a essa tag. Omiti-lo não implica `main`.
A configuração é lida a partir do commit selecionado do projeto. A seleção segue uma única
ordem: uma substituição de build, `omnitron.framework` commitado e, por fim, os metadados
de repositório do pacote do framework fixado no lockfile. Pacotes legados sem metadados de
repositório usam o repositório declarado no pacote do builder. O desenvolvimento vinculado usa
seu checkout vinculado, a menos que uma origem explícita seja selecionada. Uma configuração
explícita inválida falha em vez de selecionar outra origem silenciosamente.

Uma substituição intencional por build prevalece sobre essa seleção:

Pelo Console ou por RPC, selecionar outro repositório do SDK ou fornecer qualquer
substituição de ambiente não vazia exige uma sessão de administrador atual e uma
intenção de auditoria durável antes do início do build. Scripts de origem e configurações
de ambiente para Git, gerenciadores de pacotes ou interpretadores podem executar código
como o usuário do sistema operacional do controlador. A auditoria registra os nomes das
variáveis de ambiente, nunca seus valores. Um objeto de ambiente vazio não constitui uma
substituição. Operadores ainda podem compilar projetos registrados usando as configurações
de origem commitadas e o ambiente existente do controlador. A CLI local opera com o acesso
existente do usuário do sistema operacional que a invoca; a validação de ambiente continua
sendo aplicada.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrações e formulários de navegador podem validar a mesma requisição com a função pura
`parseFrameworkSource` de `@omnitron-dev/omnitron/release-source`.
Ela retorna o contrato `FrameworkSource` e rejeita campos desconhecidos, refs
ambíguas e credenciais; ela não busca código nem concede permissão para compilar.

A caixa de diálogo de build do Console expõe as mesmas opções em **Origem do SDK**. Builds
comuns não precisam de campos extras. A CLI e o Console informam o repositório selecionado,
a ref e o commit exato no progresso do build. As substituições são registradas junto à
requisição de build, e o manifesto resultante retém o repositório resolvido, o commit exato
e qualquer ref exigida. O Console desabilita as substituições quando não há acesso de
administrador atual ou quando um controlador mais antigo não informa suporte; esses
controladores mantêm o comportamento anterior de seleção de origem.
As credenciais devem permanecer no agente SSH ou no auxiliar de credenciais do Git; URLs
contendo senhas ou tokens HTTP são rejeitadas antes do registro da requisição em log.

Os downloads do registro usam a própria configuração, autenticação e cliente HTTP do pnpm.
O workspace limpo selecionado fornece `pnpm-workspace.yaml` e `.npmrc`; a configuração
do usuário fornece as credenciais, incluindo comandos `tokenHelper` exclusivos do usuário.
Registros por escopo, opções de TLS e proxy seguem a mesma precedência da instalação
congelada. A verificação de download nunca executa hooks de ciclo de vida de pacotes nem
hooks de `.pnpmfile`. Os bytes compactados originais devem corresponder ao SHA-512 commitado
antes que seu conteúdo possa estabelecer a identidade do pacote.

Execute o controlador em um ambiente comum, sem redirecionamentos de repositório/objetos
do Git como `GIT_DIR` ou `GIT_OBJECT_DIRECTORY`. A verificação de origem recusa essas
substituições porque elas podem alterar qual repositório é inspecionado. O executor de
release herda as chaves do ambiente atual. Uma requisição interna ao registro que exija
excluir uma chave é recusada antes de iniciar um worker; um ambiente parcial não é tratado
como um ambiente de processo isolado. Auxiliares de credenciais do Git e a configuração SSH
continuam disponíveis.

### Compilar a partir de origens locais {#build-from-local-sources}

O checkout Git local do projeto registrado fornece o commit selecionado; não é necessário
ter um serviço de hospedagem do projeto acessível para clonar essas entradas locais.
Use explicitamente um repositório local do SDK quando o commit estiver disponível apenas na
máquina de build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

O builder ainda cria clones limpos, executa a instalação congelada e os gates declarados,
e verifica o conteúdo dos arquivos compactados. Dependências preparadas ou um registro
acessível são necessários; escolher Git local não disponibiliza pacotes ausentes.
Para um build totalmente offline, prepare primeiro essas dependências e quaisquer fixtures
dos gates.

A publicação da origem é uma observação separada, feita em tempo de build. Um repositório
local pode ser uma entrada de build válida sem estar publicado remotamente. Uma falha de rede
ou ancestralidade indisponível fica no estado **não verificado**, não sendo evidência de que um commit
não foi publicado. Branches de rastreamento remoto em cache, sozinhas, não comprovam a
publicação. A política `release.requireOnRemote` da stack decide se a publicação remota
confirmada é obrigatória para a implantação. Quando omitida ou definida como `false`, a
publicação não é um pré-requisito; a release ainda precisa atender a todos os demais requisitos.
Um valor explícito `true` continua sendo aplicado, inclusive para produtores importados.
Substituições de origem não pulam gates, verificações de checksum nem essa política. Esses
estados nunca indicam onde uma aplicação está em execução. O uso offline também exige que as
origens selecionadas, as dependências e os gates declarados estejam disponíveis nesse ambiente.

No Console, **Releases → Compilado com** e o comando da CLI `omnitron release show`
identificam a origem do framework e a contagem de pacotes. Use `--json` na CLI para
inspecionar as versões npm registradas e os digests de integridade. Em uma stack remota,
uma release vinda do registro exige um responsável pela execução verificado e um destino
Node compatível. O SDK da aplicação continua sendo exatamente o grafo empacotado
identificado pelo produtor; ele não precisa compartilhar o commit do SDK desse responsável.
Apenas atualizar o backend pode deixar um responsável mais antigo no controle das aplicações.

A admissão da release obtém evidências nativas por meio das mesmas credenciais SSH
registradas, verificação de host e endpoint Netron privado usados na instalação. Ela
não infere compatibilidade a partir da versão pública do daemon nem exige que uma
aplicação use o SDK do controlador. A sondagem remota atual de responsável gerenciado
dá suporte a instalações Linux com systemd; a instalação local verifica seu responsável
residente e executável nativo no host local. Uma alteração no responsável ou na concessão
do controlador invalida a prova. Um responsável indisponível, um destino incompleto ou um
daemon acoplado produz uma recusa antes de qualquer migração ou reinicialização da aplicação.
Corrija a condição informada e repita a verificação da release; alterar um carimbo de build
não comprova compatibilidade.

Fixe `--project-commit` para reproduzir um build. Para origens vinculadas,
`--omni-commit` seleciona uma revisão. Para pacotes do registro, ele verifica o commit
exato já fixado pelos arquivos compactados.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` inclui o bundle estático para o ambiente do gateway dessa stack.
A implantação retém os diretórios de build montados por gateways em execução e parados,
incluindo gateways mais antigos que montam um build diretamente. Um link
`current-<project>-<stack>` ausente não identifica outro build: a montagem original
permanece protegida contra a limpeza de retenção. As abas abertas no navegador mantêm
acesso aos seus recursos com hash de conteúdo quando um build mais novo é publicado.

`--keep-source` retém os clones de build após o sucesso. `--skip-gates` registra
os gates como não executados; isso não produz uma release verificada adequada para uma
stack que exija esses gates.

Para executar as verificações existentes do workspace como gates de release, declare
os nomes dos seus scripts no `package.json` do workspace. Por exemplo, defina
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` quando ambos os scripts
existirem. Cada um é executado por meio de `pnpm run` em ordem. Um script falho ou
interrompido deixa cada gate posterior marcado como `not-run`. Use uma única definição
de gates por workspace. Um projeto que forneça tanto essa lista quanto `scripts/gates.mjs`
falha na validação.

Leia os resultados dos gates e a lista de artefatos antes da implantação. O manifesto
descreve o que foi compilado; a trilha de auditoria do daemon descreve qual release
uma stack adotou.

## Entenda o que foi compilado e o que está em execução {#understand-what-is-built-and-what-is-running}

Um projeto possui múltiplas stacks. Uma release é um build armazenado que pode ser implantado em várias stacks; compilá-lo ou baixá-lo não inicia nenhuma aplicação. Mantenha estas observações separadas:

| Evidência | O que estabelece |
| --- | --- |
| Manifesto de release | Commits de origem, gates de build e artefatos empacotados |
| Inventário atual da stack | Estado observado dos processos, contagens de aplicações e acessibilidade dos nós |
| Última implantação registrada | O registro de auditoria `stack.start` mais recente dessa stack |
| Atestação | O que as sondas mediram, em qual stack e em qual momento |
| Snapshot de publicação no Git | O resultado registrado da publicação do código-fonte no momento do build; novos builds consultam a origem declarada |

No Console, selecione o projeto e abra **Releases**. **Estado de implantação** lista as stacks do projeto, o posicionamento nos nós, a contagem de aplicações em execução/configuradas e a última implantação registrada. A mesma visualização aparece nos detalhes de releases e de stacks. Links de stack e de release conectam essas visualizações. A lista de artefatos contabiliza o armazenamento no controlador, dentro do filtro do projeto selecionado. Ela não é uma contagem de implantações ativas. **Alta carga no host** registra quando a carga média de cinco minutos de um host de build ficou acima da quantidade de núcleos de CPU ao término das verificações; os resultados dos gates permanecem separados.

Por exemplo, `dev: stopped, Apps 0/6` e `test: running, Apps 6/6` descrevem duas stacks configuradas em que apenas a stack remota está em execução. Uma release histórica ao lado de `test` não prova que esses processos ainda usem aquele build após atualizações posteriores. Proprietários atualizados reportam comprovantes de inicialização verificados: o ID da release, o SHA-256 do manifesto original, o SHA-256 do artefato, o ID de inicialização e o horário da verificação acompanham cada observação de processo. O Console exibe **Release de inicialização verificada** somente quando cada aplicação em execução observada possui evidências de inicialização completas e consistentes. Pares ausentes, proprietários legados, manifestos conflitantes e releases mistas permanecem explícitos. Um comprovante identifica o artefato admitido na inicialização; ele não inspeciona continuamente o código já carregado em memória. Nunca infira a identidade de inicialização a partir do último registro de auditoria, de um nome de diretório ou de um marcador de cache de build. Um nó inacessível ou uma requisição de inventário que falhou permanece desconhecido, e não parado ou vazio. Os comprovantes de inicialização confiam no nó, em seu proprietário de processos e no sistema de arquivos local; eles não são atestações remotas assinadas contra um host comprometido ou outro processo com os mesmos privilégios de usuário do sistema operacional.

O proprietário também reporta a `generation` atual da aplicação, independentemente do `launchId` do seu comprovante. O leitor compartilhado exige que esses valores coincidam quando o proprietário fornece uma geração. Isso abrange workers em thread, pools de processos e aplicações exclusivas de workers que não possuem um único PID principal; `pid: null` não significa que esse tipo de aplicação parou. A substituição de um processo filho invalida o comprovante atual. Para aplicações instaladas, a substituição automática repete a verificação original do executável e do ambiente do carregador antes de iniciar o novo processo. Assim que a composição se estabiliza, o proprietário verifica novamente a release instalada e confirma apenas os processos filhos exatos e ativos do supervisor e os workers do pool observados durante toda essa verificação. Um arquivo alterado, uma admissão com falha, um worker ausente ou uma parada concorrente mantêm o motivo explicitamente como **não reportado**. Portanto, a reciclagem normal de workers pode recuperar um comprovante verificado sem reiniciar a aplicação inteira. Um redimensionamento concluído parcialmente pode confirmar os membros reais; a prontidão e a contagem de workers solicitada permanecem observações separadas.

Uma geração obsoleta ou malformada não pode ser compensada por um PID positivo. Proprietários mais antigos sem suporte a geração mantêm a leitura baseada em PID; aplicações sem um PID principal permanecem como **não reportado** até que um proprietário atualizado consiga observar sua inicialização. Uma atualização apenas do backend não consegue inventar essa evidência ausente. Em stacks distribuídas, cada réplica física carrega sua própria geração e seu próprio comprovante; uma linha agregada nunca substitui uma réplica indisponível.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Este comando somente leitura usa o mesmo modelo do Console. O código de saída `0` significa que as observações disponíveis resolvem o relatório; `2` significa evidência incompleta, incluindo uma release atual não reportada ou histórico/inventário indisponível; `1` significa falha do comando. A saída JSON separa `inventory`, `history` e `runningRelease` por stack. As saídas JSON mais antigas de `list` e `show` mantêm `deployedOn` por compatibilidade e identificam seu significado com `deploymentEvidence: "audit-history"`.

Quando evidências de inicialização estiverem ausentes ou uma instalação puder ter sido alterada, use **Inspecionar arquivos instalados** na linha de Estado de implantação da stack, ou `--inspect-installed` na CLI. Esta é uma operação explícita e somente leitura disponível para visualizadores; ela nunca é executada durante a sondagem de status e nunca reinicia aplicações. O nó vincula sua leitura a observações recentes do proprietário sobre o processo, o horário de início e o ponto de entrada e, em seguida, calcula o hash dos arquivos compactados retidos e do bootstrap atual. O controlador compara o SHA-256 do arquivo compactado **e a contagem de bytes** com cada manifesto de projeto correspondente.

O resultado separa uma release base retida das modificações instaladas. Um bootstrap alterado ou um build de framework reportado diferente aparece como **modificado**. Artefatos reutilizados podem corresponder a várias releases: todos os candidatos permanecem visíveis como ambíguos. Um bootstrap correspondente é apenas uma verificação parcial da instalação; outros arquivos e a memória carregada não foram comprovados. Observações em disco nunca criam comprovantes de inicialização. Arquivos compactados ausentes, backends de nó sem suporte, carimbos de build indisponíveis, erros de catálogo e alterações durante a inspeção permanecem explícitos, em vez de virarem uma falsa correspondência. A saída JSON adiciona uma coleção `installed` separada sem alterar `runningRelease`; modificações, ambiguidade ou inspeção incompleta também encerram com código `2`.

A inspeção possui limites: uma varredura por nó, no máximo 32 handles de aplicação, oito arquivos compactados por instalação, 512 MiB por arquivo compactado e 2 GiB de entrada de arquivos compactados por nó. Os subprocessos que processam arquivos compactados têm prazos de dez segundos e saída limitada; o trabalho em disco do nó tem prazo de 45 segundos. Uma stack inspeciona no máximo 16 nós com quatro requisições simultâneas e reporta quaisquer nós excluídos pelo limite de tempo. Instalações maiores ou fontes ausentes exigem uma investigação de integridade separada. Nenhum caminho de arquivo, variável de ambiente ou conteúdo de arquivo compactado é aceito do visualizador.

O rótulo neutro **Histórico: test** indica uma implantação registrada. **Git: publicação registrada** indica que o manifesto registrou um resultado positivo de publicação do código-fonte. **Git: código-fonte não publicado** indica que foi registrado um resultado negativo, incluindo uma origem explicitamente local. **Git: não verificado** indica que o builder não conseguiu comprovar a publicação. Esses rótulos descrevem evidências do código-fonte, e não execução em localhost, status de upload no armazenamento de artefatos ou disponibilidade atual de um servidor Git.

Novos builds consultam as branches e tags atuais da origem declarada. Referências remotas em cache, por si sós, não conseguem comprovar a publicação. Manifestos mais antigos mantêm a observação mais fraca de rastreamento remoto feita pelo builder da época; atualizar o Console não fortalece nem reescreve esses comprovantes. Execute um novo build para obter a nova observação. A política de stack `requireOnRemote` existente continua avaliando o resultado registrado para que uma atualização não invalide silenciosamente releases fixadas ou o rollback.

Configurações importadas mantêm seu namespace de runtime. O status de implantação associa esse namespace ao par canônico projeto/stack e seleciona o registro mais recente. Registros conflitantes ou timestamps inválidos permanecem como incerteza explícita; nenhum registro adicional de projeto é necessário.

O ponto de entrada compatível com navegador `@omnitron-dev/omnitron/release-reading` exporta `readReleaseDeploymentState`, `stackDeploymentHistory` e `readSourcePublication` para outros clientes. Ele compõe as APIs existentes de stack e auditoria sem provisionar, iniciar, parar ou implantar nada.

## Identidade de dependências {#dependency-identity}

Para desenvolvimento local do SDK, execute `omnitron sdk init` para instalar ou atualizar o hook gerenciado do pnpm. Overrides relativos `file:` e `link:` são resolvidos a partir do workspace consumidor no perfil de desenvolvimento, incluindo dependências transitivas. Use `omnitron sdk registry` para pacotes publicados ou `omnitron sdk vendored` para arquivos compactados versionados no repositório.

O bundle local inclui os pacotes do workspace e os overrides locais de arquivos compactados `file:`. Ele consulta o pnpm para obter os overrides efetivos, valida o nome do pacote de cada arquivo compactado e registra sua versão e SHA-256 em `BUNDLE.json`. O destino instala exatamente esses mesmos bytes. Um arquivo compactado ausente ou fora do seu workspace de origem faz o build falhar em vez de selecionar silenciosamente o pacote publicado. A cópia é verificada novamente antes de o bundle ser concluído; alterar um arquivo compactado durante o empacotamento faz o build falhar. O conteúdo dos arquivos compactados, a configuração de resolução e os lockfiles também participam do cache de build da aplicação, incluindo substituições de mesma versão.

Dependências diretas e dependências opcionais usam o mesmo override que os consumidores transitivos. Overrides de versão do registro também são preservados. Binários específicos de plataforma são instalados no destino; uma árvore `node_modules` do macOS nunca é copiada para Linux. Após publicar uma dependência no npm, atualize sua versão e seu lockfile, remova o override de arquivo compactado local e verifique uma instalação limpa antes da implantação.

### Verifique uma dependência no registro {#promoting-a-dependency-from-npm}

Para uma release coordenada do Xec ou do Kysera, compare cada versão exata com o SHA-512 salvo pelo publicador. Um upload aceito, uma tag de distribuição e um tarball disponível para download podem ficar visíveis em momentos diferentes. Faça o download usando o nome do pacote e a versão exata a partir de um cache limpo para exercitar o mesmo índice de uma instalação. Se essa leitura retornar `ETARGET` depois que o npm aceitou o upload, mantenha o comprovante original e tente a leitura novamente conforme o índice do registro for atualizado.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Compare o SHA-512 dos bytes baixados tanto com a integridade do registro quanto com o comprovante de preparação. Assim que todo o lote coincidir, atualize os manifestos e o lockfile em conjunto. Mantenha qualquer exceção de idade mínima de release restrita a uma versão exata e verificada do pacote. Execute dois builds a partir de checkouts limpos separados usando o mesmo executável do Node, a mesma versão do pnpm e o mesmo destino. Compare o runtime, os arquivos compactados das aplicações e os ativos estáticos e, em seguida, teste a admissão dos arquivos compactados resultantes no runtime de destino. Os registros de releases ativas continuam apontando para seus digests originais.

### Acompanhando uma transferência remota {#following-a-remote-transfer}

Abra **Implantações** no workspace do projeto ou execute `omnitron --json stack progress <project> [stack]`. Cada inicialização remota de stack atribui um ID de operação ao provisionamento e à entrega entre seus nós. Expanda **Detalhes da transferência** para copiar esse ID, o timestamp ou a release selecionada. Duas stacks que compartilham um host e um nome de aplicação possuem observações separadas. O relatório mais recente de cada stack, nó e aplicação é mantido na memória do controlador. Um controlador anterior pode fornecer relatórios sem identidade de workspace. O Console mantém esses relatórios atrás de um controle explícito. Use **Auditoria** para consultar inicializações registradas e **Releases** para verificar evidências de qual artefato foi carregado por um processo.

## Valide checkouts de código-fonte vinculados {#validate-linked-source-checkouts}

Aplicações em desenvolvimento podem compartilhar um checkout irmão do Omnitron. O builder de releases reproduz esse layout relativo com clones limpos de commits fixados. As ferramentas da aplicação podem usar a mesma validação por meio do ponto de entrada exclusivo para Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

O planejador rejeita múltiplas raízes externas de código-fonte, alvos fora do workspace e layouts que escapem do diretório de build isolado. As ferramentas também devem verificar se os links instalados e os manifestos de pacote existem. Dependências publicadas não precisam de um layout de checkout irmão. Não substitua essa validação por uma contagem permitida de links: adicionar um módulo ao framework não altera se um layout é reproduzível.

## Verifique o sistema implantado {#verify-the-deployed-system}

Uma atestação registra o que as sondas mediram para uma release na stack indicada. Apenas concluir o build com êxito não comprova que a aplicação implantada esteja funcionando.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` prepara as próprias sondas da release no nó da stack e as executa
sob o lease de implantação da stack. O projeto fornece a implementação das sondas.
O daemon registra os resultados e a proveniência das fontes das sondas.

Se preferir enviar um resultado já coletado:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Use apenas um modo de entrada: `--on-node` ou `--from`. O daemon verifica se a
atestação está atualizada em relação ao histórico de implantações. Uma falha de sonda
registrada continua sendo uma falha; armazenar o resultado não a transforma em um
gate aprovado.

## Mova uma release entre máquinas {#move-a-release-between-machines}

Configure `releaseStore` na configuração do daemon e mantenha sua credencial
no cofre. Os comandos de transferência usam o armazenamento de artefatos:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Um pull verifica a release recebida antes de disponibilizá-la localmente.
`--root <dir>` altera a raiz local de releases. `push --repair` reescreve objetos
quando um armazenamento é encontrado danificado; trata-se de uma operação explícita
de reparo.

### S3 privado em um nó de build {#private-s3-on-a-build-node}

Um único bucket S3 pode atender builders em máquinas diferentes. Use o endpoint HTTPS dele quando os builders conseguirem acessá-lo diretamente. Para um serviço MinIO vinculado ao endereço de loopback, configure o builder no host de armazenamento com o endpoint local correspondente. Nos demais builders, adicione uma rota SSH para o mesmo bucket na configuração do daemon. O Omnitron usa o Xec para abrir um socket privado de encaminhamento para cada transferência. A CLI, os jobs de build e o Console usam a mesma configuração.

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

A conta de serviço SSH precisa apenas de encaminhamento local para o endereço numérico de loopback e a porta declarados. Restrinja a chave dela a esse destino. Mantenha sessões de shell, encaminhamento de agente, PTYs e encaminhamento remoto desabilitados. Uma chave privada criptografada pode referenciar uma entrada do cofre em `ssh.passphrase`. Antes de habilitar a rota, verifique a impressão digital (fingerprint) do servidor SSH por meio do registro do nó ou de outro canal confiável. A chave S3 controla o acesso de forma independente. Limite cada credencial de escrita aos objetos do próprio projeto e conceda aos leitores apenas o acesso necessário para buscar releases verificadas.

Execute `omnitron release preflight` ou abra **Releases → Compilar uma release** para ver o destino configurado. Essa inspeção lê apenas a configuração. Confirme a entrega efetiva publicando uma release verificada, fazendo pull dela em outro host e comparando o SHA-256 do índice. Uma rota SSH fechada aborta a transferência. Repetir a operação verifica o índice S3. Endpoints de loopback em máquinas diferentes apontam para serviços distintos, a menos que a rota esteja configurada. Atualize todos os clientes participantes antes de introduzir a configuração SSH opcional ou gravar índices no formato 2 em um bucket compartilhado.

Para um armazenamento compartilhado, emita credenciais de escrita independentes para o prefixo de cada projeto e credenciais somente leitura para os respectivos consumidores. Conceda a essas credenciais permissão de PUT e GET condicionais nos objetos do respectivo projeto. Mantenha a identidade administrativa no host de armazenamento. Valide o acesso com uma release sintética antes de atribuir um perfil de trabalho. Um leitor deve falhar ao tentar gravar, um builder deve falhar ao tentar gravar no prefixo de outro projeto e um GET anônimo de um índice conhecido deve falhar. Compare o digest real do índice e os bytes do arquivo compactado após um pull em cada host participante e após uma transferência interrompida.

Uma conta OpenSSH dedicada apenas a encaminhamento pode usar `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` e `MaxSessions 0`. Desabilite encaminhamento de socket Unix e reverso, encaminhamento de agente, X11 e alocação de PTY para essa conta. Emita uma chave separada por nó e torne as chaves públicas autorizadas legíveis pela conta. Confirme a política efetiva com `sshd -T -C` e teste um destino permitido e um destino recusado. Mantenha as credenciais SSH e as credenciais S3 nos cofres dos seus respectivos nós.

Verifique o suporte de segurança do servidor S3, bem como sua compatibilidade com gravações condicionais. A imagem arquivada do MinIO Community de setembro de 2025 aceita gravações forjadas com trailer não assinado nas condições documentadas no aviso do fornecedor. Um bucket isolado e uma rede privada não verificam a assinatura de uma requisição. [Aviso de segurança do MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Retenha artefatos recuperáveis {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Sem `--yes`, o prune informa o que seria removido. Quando aplicado, o prune protege
as releases referenciadas pelos registros de implantação mais recentes. Se esse
histórico estiver indisponível ou se uma release registrada não tiver identidade, o
prune aplicado normal recusa a operação. Essa proteção não atesta a identidade do
processo atual; retenha explicitamente os artefatos de recuperação e investigue
implantações fora de banda antes da exclusão.

Reter um artefato é apenas uma parte da recuperação. Uma versão anterior da aplicação
ainda precisa ser compatível com o esquema atual. Consulte
[Prontidão para produção](../deployment/production-readiness.md).

## Integração com ferramentas do projeto {#project-tool-integration}

Sondas específicas da aplicação e ferramentas de conta pertencem ao repositório
da aplicação. O Omnitron fornece o transporte para os nós, a coordenação de
implantações e os endereços dos contêineres.

O ambiente do contêiner usa `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` e `<PROJECT>_GATEWAY_CONTAINER`. O namespace
vem do nome registrado do projeto, em maiúsculas e com a pontuação substituída
por sublinhados. Os valores usam o prefixo real dos contêineres da stack. Um
projeto chamado `sample` recebe, portanto, `SAMPLE_PG_CONTAINER`, mesmo que
os contêineres dele usem um prefixo personalizado.

Esse contrato permite que uma aplicação privada permaneça como ambiente de testes
de integração sem tornar a identidade dela parte do framework.

Ferramentas TypeScript no lado do operador podem importar `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` e
`StackInfrastructureManager` de `@omnitron-dev/omnitron/operations`.
Esse é um ponto de entrada para servidor/CLI: mantenha-o fora dos bundles de
navegador e deixe que o daemon retenha as credenciais de transporte no cofre dele.
A CLI e os pipelines regulares do Console continuam sendo a interface para executar
e acompanhar implantações.

### Verifique um recibo de implantação {#deployment-target}

Um Pipeline pode terminar com êxito depois de preparar um build. Para saber se ele
também ativou a aplicação pretendida, verifique separadamente o destino salvo e o
recibo de execução. Os utilitários em
`@omnitron-dev/omnitron/deployment-target` respondem a três perguntas.

| Pergunta | Verificação |
| --- | --- |
| Esta é a rota pretendida? | `registeredDeploymentTarget` lê `OMNITRON_DEPLOYMENT_TARGET` de uma única etapa Xec incondicional, sem novas tentativas nem dependências. O destino vincula projeto, stack, ID do nó, commit do operador, revisão e digest do artefato. O nó deve corresponder à etapa. |
| Esta foi a solicitação revisada? | `matchesDeploymentRequest` compara os IDs da execução e do Pipeline, a revisão esperada da definição, o destino e o digest de revisão opcional. Uma execução parametrizada não se qualifica. |
| Ela relatou ativação? | `deploymentConfirmed` exige êxito na execução e na única etapa Xec, código de saída zero e uma linha JSON final contendo apenas `status: "confirmed"` e o `deployment` correspondente. |

Use `checkedDeploymentCatalog` nos dois primeiros resultados da descoberta com
escopo. Ele rejeita linhas não relacionadas vindas de controladores mais antigos
que ignoram o escopo. Uma rota salva não concede autoridade. Para o estado atual
do processo, consulte
[a release em execução](#understand-what-is-built-and-what-is-running).

## Referência de comandos {#command-reference}

| Comando | Finalidade |
| --- | --- |
| `omnitron release build <project>` | Compilar commits fixados do projeto e do runtime |
| `omnitron release list` | Listar artefatos do controlador e histórico de implantações registrado |
| `omnitron release status <project>` | Observar o posicionamento da stack, o estado do processo e o histórico de implantações separado |
| `omnitron release show <id>` | Inspecionar commits, gates e artefatos |
| `omnitron release attest <id>` | Registrar resultados das sondas para uma stack |
| `omnitron release push <id>` | Enviar para o armazenamento de artefatos configurado |
| `omnitron release pull <id>` | Buscar e verificar uma release armazenada |
| `omnitron release prune` | Pré-visualizar ou aplicar a retenção |

Use `--help` em um comando para ver o conjunto completo de opções.

## Prepare sem danificar a release em execução {#prepare-without-damaging-the-running-release}

A instalação remota de aplicações usa um diretório separado, identificado pela versão do pacote e pelo digest do artefato. Reinstalar uma versão de pacote não limpa o diretório em execução no momento. Uma falha na transferência, na validação do arquivo compactado ou na verificação de destino mantém intactos os arquivos de aplicação existentes. Releases verificadas nunca instalam pacotes ao chegar. O caminho explícito do bundle de desenvolvimento legado possui verificações próprias de instalação e de engine; ele não é um fallback para uma release verificada rejeitada.

O recibo de instalação registra o SDK e o payload inalterados da aplicação, as identidades do produtor e do consumidor, o alvo exato de execução e o vínculo físico com o proprietário. Reutilizar o recibo de outro proprietário é recusado mesmo quando os bytes do SDK coincidem. A preparação não avalia nenhum módulo de aplicação. Uma entrada instalada precisa passar na verificação do seu recibo antes da introspecção de bootstrap ou da execução de scripts; um recibo ausente ou modificado não pode transformá-la silenciosamente em uma aplicação de desenvolvimento.

Para cada nó, todos os artefatos selecionados precisam ser instalados e migrados com sucesso antes da publicação de novas definições de inicialização. Se uma preparação falhar, nenhum candidato nesse nó é ativado. Migrações bem-sucedidas anteriores já podem ter sido confirmadas: esta não é uma transação distribuída entre os bancos de dados das aplicações. Use alterações de esquema compatíveis com versões anteriores e backups verificados dos bancos de dados.

A publicação preserva as definições de aplicações fora da implantação selecionada, atualiza os caminhos de release do contrato explícito de atualização de host mantendo seus hooks e grava arquivos privados de inicialização por meio de substituição atômica. Um snapshot privado de registro no nó permite restaurar a configuração anterior após uma falha de publicação ou registro. Uma publicação com múltiplos arquivos pode ser interrompida; a verificação prévia de atualização de host recusa configurações inconsistentes. A restauração da configuração, por si só, não comprova que os processos em execução foram revertidos; inspecione a saúde das aplicações e o resultado da implantação.

### Gere builds à frente do checkout em execução {#published-source}

Suponha que um checkout registrado e limpo precise permanecer na revisão A enquanto sua branch publicada já está pronta para a revisão B. Para uma única operação `xec update stack-auto`, coloque um objeto `publishedSource` sob `builder` em uma política privada separada. Ele aceita exatamente três campos.

| Campo | Evidência obrigatória |
| --- | --- |
| `localCommit` | SHA completo de A. A branch em checkout, sua ref local de branch e HEAD devem coincidir. |
| `commit` | SHA completo de B, um commit diferente descendente de A. A ref local de rastreamento remoto e a branch anunciada pelo remoto devem ambas apontar para B. |
| `remoteSha256` | SHA-256 em letras minúsculas da URL de fetch aprovada, sem quebra de linha ao final. O remoto deve ter uma única URL de fetch e uma única URL de push idêntica. |

O emissor compila um snapshot limpo a partir da ref de rastreamento verificada, mantendo intactos o checkout registrado e suas dependências. Uma alteração em qualquer uma das revisões ou no remoto antes do despacho bloqueia a atualização. Mantenha a mesma política para revisão, preparação, ativação e reconciliação após uma resposta perdida. Uma alteração posterior na branch não informa se uma operação despachada foi executada. Inspecione o recibo antes de tomar outra decisão.

Este modo exclui `--watch`. Omita `publishedSource` para seguir a branch local. Para uma transferência de backend, verifique separadamente quaisquer [recibos de montagem históricos](./backend-handoff.md#historical-mounts).

### Testes seletivos, builds no emissor e bundles offline {#selective-tests-and-issuer-builds}

- **Pré-visualização e execução de testes seletivos:** visualize quais gates de teste um build executaria em uma revisão fixada antes de iniciá-lo: `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]` (passar o `--test-scope <digest>` retornado vincula o build exatamente a essa seleção; observe que clones rasos sem histórico de `--test-base` não conseguem comprovar o conjunto afetado). Projetos que implementam gates seletivos expõem `scripts/gates.mjs --only=...`. Stacks que importam artefatos de produtor também podem exigir `release.requiredProducerGates` em `StackReleaseRequirements`.
- **Builds no emissor e bundles offline de registro:** delegue a compilação da release a um nó emissor cadastrado com `omnitron release build ... --issuer <node-id> --run-id <uuid>` (ou inspecione o plano de build com `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Para builds em emissores Linux x64 sem acesso direto ao registro, forneça um espelho offline verificado via `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Verificação offline de subárvore web e de `sourceStamp` nativo:** `inspectReleaseArtifact` verifica tanto `subtree: { directory, manifestSha256, artifactSha256 }` para builds web estáticos quanto `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) para artefatos nativos.
- **Adoção de SDK embutido e preparação para rollback:** incorpore uma revisão limpa do Omnitron com `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` e adote-a via `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Antes de migrar uma stack consumidora para uma nova release de SDK do registro, prepare seu snapshot de rollback com `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pools imutáveis de assets estáticos {#immutable-static-asset-pools}

Para evitar `ChunkLoadError` quando os usuários mantêm abas abertas durante implantações de frontend, retenha os assets anteriores com hash no pool imutável de assets do host em `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Cada requisição declara o proprietário `(project, stack, app)` e um manifesto SHA-256 completo do diretório. A publicação recusa colisões de URL com bytes diferentes, registra um manifesto pendente durável para recuperação após falhas e serve respostas `404` genuínas com `Cache-Control: no-store` para assets ausentes (nunca um fallback HTML de SPA). Scripts de implantação no servidor podem usar `RemoteDeployer.carryPreviousBuildForward` (com escopo de proprietário), `immutableAssetsRoot(owner)` e `publishLocalAssets` de `@omnitron-dev/omnitron/operations`.

### Prepare um gateway enquanto o site antigo atende ao tráfego {#prepare-gateway}

Para um gateway direto, solicite o staging durante a **primeira** entrega de Arquivos. A partir de um checkout compilado do controlador com uma política de aplicação revisada, pare na preparação para inspecionar o resultado antes de alternar.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

A preparação verifica a árvore candidata enquanto o site original continua no ar. Uma preparação existente mantém suas entradas originais. Na ativação, a transição `preserve` verifica a infraestrutura em execução e as árvores revisadas de origem e de destino. Um retorno também verifica a geração selecionada.

Se a release alterar um módulo OpenResty existente, ambos os pares devem oferecer suporte a `--stage-gateway-lua`. Inclua essa flag junto com `--stage-direct-gateway` na primeira preparação. Apenas um único arquivo regular `lua/<name>.lua` com permissão `0644` pode ser alterado na árvore montada. O diretório deve permanecer montado como somente leitura no mesmo contêiner de gateway.

Durante a parada retida, o destinatário verifica os bytes montados, testa a configuração e permite um único reload após a validação. Ele deve observar workers substitutos estáveis sob o mesmo processo mestre. Se faltar uma resposta ou houver divergência entre os workers, mantenha ambos os builds, o registro de parada e o journal do destinatário. Reconcilie a operação antes de qualquer outra ação. Não repita o reload.

Se o envio para um gateway direto for recusado antes da publicação, a CLI receptora encerra com `GATEWAY_UPLOAD_REFUSED` e preserva o journal do destinatário sem modificar o seletor ativo nem as aplicações em execução. Tanto o controlador quanto a CLI receptora podem revisar uma única nova tentativa apenas dos arquivos estáticos:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Omita `--stage-direct-gateway` e `--stage-gateway-lua` na revisão e na nova tentativa; o Xec recupera as entradas originais de staging a partir do journal de preparação. A revisão verifica a requisição original, ambas as árvores de aplicação instaladas no destinatário, o seletor ativo e a evidência de recusa (o protocolo 1 verifica o único envio rejeitado e intacto quanto ao tamanho do arquivo compactado e ao SHA-256; o protocolo 2 verifica o selo tipado de recusa). A nova tentativa prepara apenas a árvore estática, sem reinstalar aplicações, alternar o seletor nem recarregar o gateway.

Para uma stack local em working tree com contêineres preservados, consulte [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) para revisar e atestar uma alteração local em `lua/*.lua` em relação aos commits do Git e aos arquivos montados ativos. Após uma inicialização a frio em uma stack local desativada sem monitor de infraestrutura ativo, primeiro revise os contêineres retidos com `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (o que marca `coldGateway: true` e exige um `--review <digest>` explícito para registrar `retainedGatewaySha256`) e, em seguida, execute `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Confirmar o gateway a frio mantém as aplicações paradas (`savedStart: null`, `launch: "separate-review-required"`) e não autoriza inicialização, atualização de SDK, backup nem migração de banco de dados.

`omnitron fleet publish-assets` retém separadamente assets públicos imutáveis. Escolha um ID de nó ou `--local` e forneça `--request` com o proprietário e os inventários de origem fixados. O recibo informa os arquivos adicionados e reutilizados. Isso permite manter chunks antigos com hash disponíveis para os navegadores durante uma alternância.

O protocolo de implantação usa comandos ocultos no destinatário, executados com a conta de serviço cadastrada e com descritores privados `0600` do arquivo compactado (`O_CREAT|O_EXCL|O_NOFOLLOW`, limite de 512 MiB) e verificações de identidade do descritor antes da publicação: `omnitron fleet verify-published` verifica ambas as árvores de aplicação instaladas e a evidência do proprietário, `omnitron fleet probe-static` verifica a conta de serviço e o diretório privado de bloqueio, `omnitron fleet receive-static` transmite e valida o arquivo compactado via stdin, `omnitron fleet review-static` inspeciona a evidência de recusa em modo somente leitura, `omnitron fleet select-static` verifica ou alterna o seletor direto e `omnitron fleet gateway-operation` executa uma publicação aprovada. Execute o fluxo de implantação revisado em vez de chamar esses workers manualmente. Consulte o [guia de atualização de host](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Para migrações aditivas do PostgreSQL que exigem preparar uma release de retorno compatível com o mesmo SDK (`xec recovery-handlers`), verificar programas históricos de migração do registro (`reviewRegistryCliRelease`) e coordenar um proprietário de dados PostgreSQL cadastrado (`xec migrate-release`), consulte [Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Verifique a próxima inicialização do daemon {#verify-daemon-startup}

Antes de uma atualização controlada do daemon, o Omnitron compara o inventário em atendimento com a configuração que um novo daemon carregaria do disco. Aplicações ausentes ou caminhos de release obsoletos falham na verificação prévia antes de parar o daemon. O executável Node real de um daemon em fork é capturado e reutilizado para a reinicialização controlada, sem alterar o link global do Node no host. Atualizações do systemd preservam o vínculo de runtime capturado da unidade. As verificações de saúde específicas de cada aplicação devem passar após a restauração.

Novos nós sem um runtime usam o Node 22.23.4 por padrão. Runtimes existentes não são substituídos globalmente por uma implantação. Verifique a compatibilidade de engine das aplicações e use uma configuração de runtime ou de supervisor com escopo explícito ao atualizar um host que executa outros softwares.
