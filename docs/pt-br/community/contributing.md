---
sidebar_position: 1
id: "pt-br/community/contributing"
slug: "/pt-br/docs/community/contributing"
title: "Como contribuir"
description: "Configure o repositório de código-fonte ou de documentação e verifique uma alteração pontual."
locale: "pt-br"
canonicalId: "community/contributing"
canonicalSha256: "9704c3f4b9207475"
---

# Como contribuir {#contributing}

O Omnitron mantém dois repositórios públicos:

| Repositório | Conteúdo |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacotes, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este site de documentação |

Cada repositório tem seu próprio manifesto de pacotes e lockfile. Escolha o local de cada um de forma independente. As verificações de código-fonte da documentação recebem o caminho para um checkout obtido separadamente do Omni como argumento explícito; o site não o descobre a partir de um diretório pai. Substitua os caminhos absolutos de exemplo abaixo pelos seus próprios caminhos.

## Trabalhe no runtime {#work-on-the-runtime}

Use os [requisitos do runtime](../getting-started/installation.md#prerequisites) para os pacotes que você compila e a versão do pnpm declarada no `package.json` do workspace.
O Docker é necessário para testes que usam serviços externos. [Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de instalar. O projeto direciona os pacotes da plataforma e dependências de terceiros pelo registro do Omnitron. Instalações comuns não exigem conta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Execute as verificações relevantes do pacote antes das verificações mais amplas do workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

O comando `pnpm -F @omnitron-dev/omnitron typecheck` do Omnitron verifica a implementação Node.js e todos os testes de servidor. O `typecheck:tests` executa apenas a segunda verificação. As fixtures de servidor mantêm as configurações estritas do backend, com a resolução de módulos usada pelo Vitest. O comando `pnpm -F @omnitron/console typecheck` verifica a implementação de navegador e todos os testes do Console em relação aos mesmos contratos do Prism e de navegador. Esses comandos são executados na tarefa de verificação de tipos da CI do workspace.
Um teste executado com sucesso também precisa satisfazer seus tipos públicos atuais; não esconda campos de fixture obsoletos nem evidências ausentes atrás de casts.

Passe caminhos de teste diretamente para os scripts do pnpm, por exemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

O `pnpm test` na raiz executa a suíte do workspace. O `pnpm test:ci` inicia um projeto Compose dedicado, executa essa suíte e remove seus recursos de teste em caso de sucesso ou falha. A CI executa a suíte completa além dos gates focados de release e segurança; a aprovação em um gate focado não substitui a execução completa. Para testes locais repetidos, use `pnpm test:up` e `pnpm test:down`. Suítes baseadas em Redis também usam infraestrutura real de teste na CI. `USE_MOCK_REDIS=true` é um modo explícito exclusivo para testes unitários; a indisponibilidade do Redis não o seleciona silenciosamente. Leia [Testes](../testing/index.md) para entender as distinções entre testes unitários, de integração e entre runtimes.

## Atualize dependências em conjunto {#update-dependencies-together}

Atualize os manifestos e o lockfile em um checkout isolado e, em seguida, compile e teste antes de alterar uma implantação em execução. Use a versão do gerenciador de pacotes fixada no `package.json`; uma versão mais antiga do pnpm não consegue ler todos os lockfiles produzidos pelo pnpm 12.
O workspace mantém regras de resolução, patches e permissões explícitas de scripts de ciclo de vida em `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revise migrações de versão principal (major) e intervalos de peer dependencies. Um override de segurança transitivo entre versões principais exige verificações de compatibilidade na API consumidora real; alterar apenas sua resolução não estabelece compatibilidade. Mantenha as verificações de cadeia de suprimentos do gerenciador de pacotes e revise exceções específicas de versão. Execute as verificações para os caminhos afetados de runtime, navegador e CLI.

O workspace usa o layout hoisted do pnpm declarado em `pnpm-workspace.yaml` (fixando o pnpm `12.31.0` em `package.json`, com `workspaces` e `overrides` na raiz para compatibilidade opcional com o Bun).
Ele habilita arquivos `bundledDependencies` padrão para a cadeia de ferramentas de extração da KB: o `ts-morph` e sua árvore de dependências são empacotados a partir do lockfile testado. Isso mantém a implementação corrigida de glob no pacote publicado. Os consumidores escolhem seu próprio layout de instalação e não precisam dos overrides do workspace do Omnitron. Reinstale com `pnpm install --frozen-lockfile` ao alterar o layout do workspace; uma configuração local do gerenciador de pacotes não deve sobrescrever o layout versionado.

O workspace instala o compilador nativo TypeScript 7 como `@typescript/native` e a Compiler API compatível atual como `typescript` por meio do alias npm `@typescript/typescript6`. O `tsc` usa o compilador nativo; o ESLint e as ferramentas baseadas em API usam o pacote de compatibilidade. Ambos são ferramentas de desenvolvimento, não requisitos de runtime para aplicações.

O comando `pnpm check:packages` empacota cada workspace público e verifica se todos os exports declarados, tipos, source maps autocontidos e pontos de entrada de comando existem no arquivo empacotado (`pnpm exec xec check-packages --archives <inventory.json>` valida um inventário de release já empacotado sem reempacotar). A CI executa esse comando após a compilação. Adicione `--install-consumer /absolute/new/directory` para testar os arquivos em três instalações independentes. O runtime da CLI e o Lumen usam `npm install` comum. O SDK completo é instalado a partir de um novo lockfile com `npm ci`. Cada instalação verifica os arquivos e audita suas dependências de produção. A preparação de release exige essa auditoria e as verificações públicas do runtime, incluindo extração de TypeScript e escrita/leitura de journal SQLite. Uma auditoria indisponível ou uma vulnerabilidade relatada faz a preparação falhar; uma auditoria limpa do workspace não substitui essa verificação de consumidor.

Quando uma biblioteca incorpora uma dependência de desenvolvimento, liste seu nome exato em `package.json#tsup.noExternal` e use essa lista no build do tsup. A verificação de código-fonte aceita essa entrada de build; a verificação do arquivo empacotado rejeita qualquer import JavaScript ou declaração de tipo que ainda exigiria o pacote na máquina do consumidor.

O Netron React fornece declarações tanto em ESM quanto em CommonJS. O pacote de testes usa o suporte nativo `require(esm)` do Node.js 22.12+ para suas condições de entrada CommonJS. Valide as aplicações consumidoras com os mesmos artefatos de pacote e garanta que o Titan seja resolvido para uma única instância por aplicação. Preserve o lockfile anterior, os artefatos e o snapshot de estado para rollback. Um experimento imutável que fixa um runtime mais antigo precisa de um registro separado para um ambiente atualizado; substituir seus hashes registrados altera o experimento em vez de reproduzi-lo.

O workspace do Omnitron fixa o Xec em seu manifesto raiz. Os manifestos de pacote e o lockfile commitado identificam cada dependência e sua integridade. A configuração do workspace declara overrides e patches. Confira a release com tag ao reproduzir builds mais antigos, incluindo quaisquer arquivos registrados em `vendor/`. Execute as verificações de dependência e de pacote de consumidor ao atualizar essas entradas; não adicione um segundo transporte SSH ao Omnitron.

Desde o Omnitron 0.4.13, a recuperação de backup exige o contrato de propriedade de execução do Xec Core 0.13.2. A preparação de release verifica tanto a dependência declarada da aplicação quanto o pacote instalado antes de alterar versões ou iniciar um build. Os builds locais isolados repetem essa verificação após a instalação com lockfile congelado. Ao atualizar esse contrato, publique o pacote Xec necessário e atualize o lockfile antes da preparação; a ausência do contrato falha explicitamente. Arquivos selados existentes ainda podem ser inspecionados ou publicados sem recompilá-los. O driver do repositório continua sendo a CLI publicada e fixada; um binário Xec compilado localmente não substitui um contrato de runtime publicado obrigatório.

Um consumidor que desenvolve com base no código-fonte do Omnitron pode usar dependências relativas `link:` apontando para um checkout. Mantenha seus manifestos e overrides de workspace alinhados. O construtor de release reproduz esse layout com clones Git limpos e verifica se cada link de framework é resolvido dentro do clone selecionado. Os lockfiles do pnpm 12 contêm documentos YAML separados para ferramentas e pacotes de aplicação; as ferramentas de release leem o grafo de importadores da aplicação entre esses documentos.

## Trabalhe na documentação {#work-on-the-documentation}

Clone o site no diretório que preferir. Não é necessário ter um checkout do Omni para instalar, pré-visualizar ou compilar o site com seu renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

O servidor de desenvolvimento exibe sua URL local. Execute as seguintes verificações na raiz do repositório do site antes de enviar uma alteração:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

O build de produção rejeita links e âncoras de página quebrados. Teste a busca em um build de produção com `pnpm serve`; o índice de busca local é gerado durante o build.

As verificações de inventário de código-fonte exigem ainda a revisão de código-fonte do Omni registrada em `src/data/api-index.json`. Para uma alteração apenas de texto, os comandos a seguir criam um checkout separado do código-fonte nessa revisão. Execute-os na raiz do site e escolha um destino ainda não utilizado para `OMNI_SOURCE_DIR`; ele não precisa compartilhar um diretório pai com o site:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Essas verificações de inventário não exigem instalar nem compilar o runtime do Omni.
Para um checkout existente do código-fonte, defina `OMNI_SOURCE_DIR` com seu caminho absoluto e verifique seu commit com `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de executar `pnpm check:source "$OMNI_SOURCE_DIR"` na raiz do site.

Essas verificações comparam inventários, comandos da CLI, subcaminhos de pacotes, valores padrão, nomes de serviços e cobertura de catálogo com o código-fonte. Elas também verificam o índice de API gerado em relação ao commit exato desse checkout. Elas não garantem que todos os exemplos da documentação executem corretamente; execute os exemplos que você alterar.

Ao documentar APIs públicas mais recentes, defina `OMNI_SOURCE_DIR` para o checkout limpo e commitado da plataforma que contém essas alterações. Na raiz do site, execute `pnpm docs:api "$OMNI_SOURCE_DIR"` e revise o índice gerado junto com as alterações no guia. Faça push desse commit exato do Omni antes de fazer push do site: a CI faz o checkout dele antes de verificar a documentação, e os links de declaração apontam para ele. Uma revisão de código-fonte não publicada falha no checkout com `upload-pack: not our ref`; faça push do código-fonte revisado e execute a verificação novamente sem alterar a revisão fixada. O renderizador do site e os exemplos ao vivo ainda usam as versões publicadas do Lumen e do Prism no lockfile do site.

## Escreva uma página útil {#write-a-useful-page}

Apresente primeiro o resultado esperado e os pré-requisitos. Use nomes de arquivo completos para exemplos executáveis e identifique trechos parciais como trechos. Explique os valores padrão de configuração, erros, comportamento do ciclo de vida e o próximo passo operacional sempre que afetarem quem está lendo.

- Use capitalização de frase (sentence case), linguagens explícitas nos blocos de código e links relativos.
- Mantenha referências a terceiros relevantes para dependências ou integrações reais.
- Use nomes de exemplo neutros e domínios de exemplo reservados.
- Crie links para caminhos públicos de código-fonte que um checkout limpo consiga resolver.
- Marque propostas como **Design RFC** e diferencie-as das APIs já entregues.
- Adicione a página em `src/data/sidebars.json` para que os leitores possam encontrá-la.

## Altere o código {#change-the-code}

Siga as convenções existentes do pacote e as instruções do repositório. Durante refatorações, remova implementações substituídas, aliases e seus chamadores na mesma alteração. Atualize exports públicos, testes e documentação em conjunto, e documente a migração quando o contrato público mudar. Para correções de bugs, adicione um teste de regressão que exercite o comportamento que falhou.

Mantenha explícitos os imports apenas de tipo e use extensões `.js` para imports ESM relativos. Use a configuração de lint e formatação do repositório.

## Envie uma alteração {#submit-a-change}

Abra um pull request focado no repositório que você alterou. Descreva o problema, o comportamento resultante e as verificações que você realmente executou. Crie um link para um PR de documentação relacionado quando o código e o manual precisarem mudar juntos.

Use um título descritivo no padrão Conventional Commits, como
`fix(titan-cache): invalidate tagged entries` ou
`docs(netron): explain HTTP startup`.

## Processo de release {#release-process}

O repositório usa o Xec como mecanismo de scripts. Execute as receitas versionadas por
meio da CLI fixada e instalada por `pnpm install --frozen-lockfile`; `pnpm release` é o
mesmo ponto de entrada que `pnpm exec xec release`. Não é necessário nenhum publicador
temporário nem configuração pessoal de shell.

As implementações ficam em `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Elas registram suas opções, argumentos
e subcomandos de atualização diretamente no Xec; não há um segundo parser de argumentos nem script
de release alternativo. Use `pnpm exec xec release --help`,
`pnpm exec xec update --help` ou o `--help` de um subcomando específico. Opções desconhecidas,
argumentos extras e operações de release conflitantes falham antes de qualquer ação.

A partir de uma branch `main` limpa, escolha uma `VERSION` estável ainda não utilizada e registre as alterações
em `## [Unreleased]` no `CHANGELOG.md`. Inspecione o inventário de pacotes e o plano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

A execução simulada (dry run) verifica a disponibilidade da tag remota e dos pacotes sem reservar a
versão. Para uma release completa, o publicador designado executa o próximo
comando no host operador. **Isso envia o código-fonte e uma tag, publica
pacotes e cria a release do GitHub.** Ele não interfere nos serviços em execução.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita a preparação em Linux por meio do GitHub, esperando que sejam concluídas
as tarefas obrigatórias da CI para o código-fonte no commit exato. O Xec verifica o lote selado e a
tag antes que o publicador local possa fazer o upload. O recibo final `complete: true`
vem após as verificações dos arquivos empacotados, da versão, da revisão Git e das notas de release.
`--published` compara os metadados do registro público com a tag do GitHub e o
inventário independentemente dos arquivos locais.

### Preparar localmente {#prepare-a-release-locally}

Para uma preparação local separada e publicação posterior, comece a partir do commit exato
do código-fonte.

```sh
pnpm exec xec release <version> --prepare
```

Este comando faz commit das versões públicas sincronizadas, compila e verifica os arquivos de
pacote em uma exportação isolada do código-fonte e cria uma tag anotada local após
a aceitação do consumidor. A publicação usa esses arquivos aceitos. A comparação independente de
build, a CI e a transição/rollback nativos pertencem à qualificação de runtime separada
abaixo; a publicação no npm não exige essa qualificação nem
ativa uma instalação.

O produtor compila e congela seu runtime uma única vez. O Xec empacota cada pacote público
uma única vez, adiciona sua proveniência exata de código-fonte, valida-o (incluindo
source maps autocontidos dentro dos arquivos empacotados) e retém o lote
imutável resultante antes da aceitação do consumidor. As verificações do consumidor leem esses mesmos
bytes de arquivo; elas nunca empacotam um substituto. Esse contrato exige o
Xec Ops publicado. Para o Omnitron 0.4.48, o workspace e a CLI fixam pacotes Xec
compatíveis em `^0.13.11`. Mantenha o lockfile versionado.

Se a aceitação falhar, repita `--prepare` a partir do mesmo commit limpo e das mesmas entradas.
O Xec verifica `producer.json` e cada arquivo, e então executa a aceitação em um novo
snapshot contendo apenas o código-fonte. Ele instala as ferramentas de verificação, mas não recompila o
produtor. O arquivo `release.json` final só é gravado após a conclusão bem-sucedida da aceitação e da
limpeza. Uma entrada alterada ou um arquivo danificado resulta em recusa explícita, não em uma falha
de cache que inicia silenciosamente outro build.

A qualificação de runtime verifica o primeiro build aceito e executa mais um
build a partir de um checkout novo e uma instalação congelada. A preparação e a qualificação
de runtime usam, portanto, dois builds limpos e independentes no total. Ambos usam o
mesmo commit, versão do Node,
plataforma, arquitetura, pnpm fixado e política de build, com leituras de cache de build
desativadas. O ambiente é explicitamente substituído em vez de sobreposto: configurações obrigatórias
de sistema/ferramenta/cache e entradas públicas do Vite são selecionadas; a autoridade do daemon
e as credenciais ambientes do Turbo são excluídas. Os recibos vinculam digests de ambiente e
configuração, o lockfile congelado e o fechamento (closure) de drivers do Xec instalado
sem registrar valores de credenciais. `NODE_OPTIONS` pode definir limites de recursos e diagnóstico,
mas não pode injetar loaders externos no produtor. Ambos os produtores executam
builds pendentes de dependências sob a política versionada do pnpm sem restaurar caches de efeitos colaterais nativos. O runtime selado, o Console
e os arquivos de pacote normalizados devem corresponder. Evidências de preparação ausentes, alteradas ou incompatíveis
interrompem a qualificação.
As tarefas da CI e nativas ainda executam seus próprios builds específicos de destino. A verificação independente
`pnpm check:reproducibility` executa dois builds novos quando nenhuma preparação
é fornecida.

Em cada build do workspace, `pnpm build` executa `scripts/ci/workspace-build.mjs`,
solicitando `build` e `build:titan` em um único grafo do Turbo e verificando as tarefas
planejadas e os hashes de entrada em relação a `.turbo/runs/*.json`, de modo que pré-requisitos compartilhados executem
uma única vez enquanto sua ordenação declarada permanece garantida. `pnpm exec xec verify --ci --serial`
executa a suíte de verificação com `--concurrency=1` e `--workspace-concurrency=1`
ao isolar ambientes de build com recursos restritos. A tarefa completa de testes do workspace conclui esse build antes de executar
`pnpm test:ci --only` com `TURBO_FORCE=true`: todo teste normal de pacote é executado
sem restaurar resultados em cache, e seus pré-requisitos de build já estão presentes.
O comando comum de desenvolvimento `pnpm test:ci` continua compilando os pré-requisitos. Essas
mudanças eliminam trabalho duplicado; o tempo decorrido da release depende das execuções
locais e remotas concluídas.

A tarefa de reprodutibilidade da CI instala esse mesmo workspace congelado antes de executar
`pnpm check:reproducibility`, que invoca o mecanismo Xec fixado. Um runner novo
não depende de um Xec instalado globalmente nem da saída de build de outra tarefa.

Execute a qualificação de runtime para a transição de uma instalação gerenciada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envia apenas a branch exata do código-fonte para a CI; omita-o quando a publicação
Git for tratada separadamente. A comparação independente de build, a CI e a transição/rollback
nativos são executados simultaneamente. `.xec/release-policy.mjs` seleciona o executor
da CI e as versões exatas do Node. Este repositório usa GitHub Actions; a implantação
de aplicações não exige o GitHub.

A qualificação vincula cada resultado ao commit candidato, ao backend anterior, à
política e à versão do Node de build. Ela exige todas as tarefas configuradas da CI e transição
e rollback nativos em todas as versões configuradas do Node. Essas verificações admitem atualizações de runtime; a aceitação
no npm por si só não as satisfaz. Uma resposta perdida ao disparar o workflow é
reconciliada pela intenção salva; repetir o comando não dispara uma duplicata.
Uma execução nativa com falha permanece marcada como falha. Inspecione-a antes de repetir explicitamente a
execução do GitHub; o Xec observa a nova tentativa quando a qualificação é retomada.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

As evidências de preparação são mantidas em
`.release-artifacts/qualification/<commit>/preparation/`: o `BUILD.json` do runtime
registra a produção, enquanto `PREPARATION.json`, `sdk/` e `sdk-inventory.json`
são finalizados somente após o Xec selar o lote aceito. `BUILD.json` por si só
não representa aceitação do consumidor nem autoridade de publicação. O diretório de qualificação mantém
`qualification.json` com as evidências de cada etapa, além de `QUALIFICATION.json`, do runtime e dos
arquivos do SDK do build independente aceito. Ao retomar, as etapas
concluídas são reverificadas e reutilizadas. Um diretório de build parcial não é um recibo
concluído. Repetir `--qualify` retoma essa qualificação de runtime; isso não
publica os pacotes.

`pnpm exec xec release <version> --status` verifica os arquivos npm aceitos e os
recibos de publicação sem executar builds, disparar workflows nem alterar recibos. Ele
informa a prontidão para publicação, não a prontidão para ativação do runtime.

A CI nativa mantém os runtimes Linux efetivamente testados. O Xec faz o download deles, verifica
sua origem, execução, tentativa, checksum do arquivo e digest do runtime e os extrai
com o validador de arquivos do Omnitron. Para usar um volume de build externo, coloque o
checkout de release, o diretório temporário e os caches do gerenciador de pacotes nesse volume.
No Unix, o Xec exige que `.release-artifacts` e seu diretório de versão sejam diretórios
reais pertencentes ao operador de release com permissão `0700`. Conclua a partir desse
checkout com `origin` apontando para o repositório do projeto.

A preparação de pacotes exercita juntos a CLI e o Netron React, o SDK público
completo e o Lumen isoladamente. As verificações de SSR, MCP e navegador do Lumen usam o
pacote instalado e suas dependências opcionais. Inspecione `release.json`, os
digests SHA-512 e `NOTES.md` em `.release-artifacts/<version>/<commit>/`.

Publique o lote selado:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

A publicação verifica o inventário de arquivos aceitos, os recibos canônicos do produtor e de
aceitação, o commit do código-fonte, a receita, a política e o lockfile de dependências. Aceitação
ausente, limpeza incompleta ou evidências alteradas impedem a publicação. Ela não
repete builds, verificações de consumidor nem cálculo de hash da árvore do runtime; o processo de publicação
pode usar uma versão do Node ou um ambiente diferente do produtor registrado.

Apenas o publicador gerenciado pode enviar os arquivos selados. O workflow do GitHub
baixa dependências de forma anônima e não pode publicar. O operador
local precisa do push da CI do código-fonte concluído com sucesso para a revisão exata em
`main`, mesmo para um lote preparado separadamente.

### Acesso ao registro e recuperação {#browser-approval-for-a-package-batch}

Mantenha o commit da versão original, a tag anotada e o diretório
`.release-artifacts/`. Use `pnpm exec xec release "$VERSION" --status` para
decidir o que ainda falta.

| Observação | Próximo passo |
| --- | --- |
| `waiting-for-preparation` | Repita o comando `--ship --managed-registry` original no mesmo commit para localizar a solicitação registrada no GitHub. |
| `awaiting-acceptance` | Repita `--prepare` para uma preparação local. O Xec reutiliza os arquivos compactados selados. |
| `prepared` | Use `--finish --managed-registry`. O Xec verifica todo o lote antes de enviar a tag. |
| `partial-publication` | Verifique os recibos originais de envio. Após resolver qualquer incerteza, use `--resume --managed-registry` com a tag remota exata. |
| `registry-receipts-complete` | Verifique `--published`. Recupere o release do GitHub separadamente caso esteja ausente. |

Um envio incerto pode já ter sido concluído com sucesso. Confirme a versão
armazenada com o operador do registro antes de continuar. Mantenha o journal
intacto. Um segundo envio não é seguro como teste.

Para recuperar um release ausente do GitHub, defina `CHECKOUT` como a raiz de um
checkout limpo da tag original com seus arquivos compactados, notas e recibos
originais. O driver atual verifica a tag e os arquivos compactados baixados e
pode criar o release do GitHub. Ele não pode enviar pacotes nem alterar um
release existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corrigir um rascunho não enviado {#correct-an-unsubmitted-draft}

Se a qualificação encontrar um defeito após a preparação local, preserve o
commit preparado em um checkout limpo do mesmo repositório com seus arquivos
compactados originais. Faça o commit da correção em `main` e depois execute
`pnpm exec xec release <version> --supersede <old-checkout>` a partir de `main`.
O Xec verifica os artefatos selados antigos, recusa qualquer journal de
publicação ou tag remota e preserva o objeto anotado em
`refs/release-attempts/` antes de remover a tag local antiga com
compare-and-swap. Ele nunca altera uma versão do npm nem uma referência remota.
Em seguida, repita a preparação no novo commit. Um release que já foi enviado
deve retomar seus bytes exatos ou usar uma nova versão.

### Atualizações gerenciadas do controlador {#managed-controller-updates}

O Xec coordena a atualização por meio da API de ciclo de vida existente do
Omnitron. O daemon é responsável pelas verificações de função, pins imutáveis
de runtime, bloqueios de operação, progresso e reversão (rollback). O Xec não
interrompe serviços via SSH nem implementa outro proprietário de processos.

A partir do checkout qualificado, prepare os nós remotos registrados
selecionados para uma versão publicada de release:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

A receita importa os runtimes nativos retidos, coloca em staging as variantes
correspondentes e retorna o plano durável do Omnitron. Ela não os ativa. Revise
esse plano e seu impacto antes de aplicá-lo (fornecendo `--release <version>`
para corresponder ao plano revisado, além de `--managed-registry` ao baixar de
um registro gerenciado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para qualificar uma versão publicada ou buscar o runtime de um commit antes do
planejamento, use `pnpm exec xec update qualify <version>` ou
`pnpm exec xec update fetch <commit>`.

Uma operação bloqueada ou incerta mantém seu recibo e retorna um código de saída
diferente de zero com o motivo do controlador. A incompatibilidade de migração
exige uma transição separada de banco de dados; a receita não contorna essa
recusa.

Use `--request-id <uuid>` para reutilizar uma solicitação de planejamento
conhecida. Após a perda de uma resposta de ativação, inspecione ou reconcilie
esse ID; nunca repita a ativação às cegas. Um runtime já qualificado de outro
builder pode ser fornecido com `--runtime <directory>`. `--cli <executable>`
seleciona a CLI do controlador da frota.

Para um lote de desenvolvimento local concluído, use o comando nativo
local-sync (ou `local-auto` quando o escopo da stack local não tiver mudado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

A preparação retorna uma revisão da supervisão, do Console e das seleções exatas
da stack local. Aplicar o digest pode reiniciar essas aplicações; revise
primeiro o escopo e as limitações de recuperação. Após uma interrupção,
inspecione o status. Se o candidato já estiver servindo o estado revisado, use
`local-sync --review <sha256> --reconcile`; ele observa a aceitação completa
sem reiniciar nada. Solicite a restauração com
`local-sync --review <sha256> --rollback` quando necessário. Uma observação de
aceitação expirada permanece não confirmada e, por si só, não autoriza outra
reinicialização. Defina `OMNITRON_DEV_CACHE` ou use `--cache-dir` para reter
builds verificados entre lotes. Status, reconciliação e recuperação reutilizam
as evidências retidas e não iniciam um build. Os comandos locais de apoio
incluem `local-stage` (coloca artefatos candidatos em staging sem aplicar),
`local-cleanup` (`--status` para inspecionar caches de build, ou
`--installed --status` e `--installed --review <sha256>` para retirar runtimes
instalados não referenciados em `$OMNITRON_HOME/runtime/releases/`, protegendo
as 5 versões mais recentes, árvores modificadas recentemente e referências
ativas, de rollback e do Docker), `revalidate` (executa
`stack revalidate --checkout-restart` via uma CLI `--reader-commit` selada),
`reattest` (confirma a inicialização preservada de um projeto local; tanto
`reattest` quanto `local-auto` aceitam commits completos SHA-1 ou SHA-256 de
consumidores correspondentes ao formato de objeto do repositório, enquanto
`--reader-commit` e os commits do framework permanecem como SHA-1 de 40
caracteres) e `local-sync --reserve-console` / `--discard-console` para
gerenciar reservas de contêiner do Console. Commits locais limpos reutilizam
uma árvore `node_modules` congelada e verificada sob `.runtime-build.lock`,
enquanto as verificações de espaço de build fazem amostragem do espaço livre a
cada 2 segundos (incluindo detecção automática do volume subjacente da imagem
de disco do macOS; aumente o piso de capacidade de 1/64, limitado entre 1 e 8
GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Para implantações Linux desassistidas e substituições diretas a frio de
sistemas de host A→C, use os comandos unificados de implantação e o gerador de
inicializador (launcher):

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` lida com `kind: 'platform'` (transições Linux diretas A→C),
`kind: 'owner'` (`ownerAdapter` fornecido pelo projeto com manutenção do ingress
do host) e políticas registradas de stack (`stackAuto`). `xec host-client` grava
um inicializador `0700` que descarta privilégios de root via `runuser` para
executar a CLI da conta de serviço registrada.

Para uma transição somente do backend, os comandos separados abaixo preservam o
proprietário de execução. O Xec executa o próprio Node e a própria CLI do
candidato selado para que as verificações de admissão compreendam seus
requisitos; `--cli` não pode substituir por uma CLI mais antiga nessas operações
locais de verificação e aplicação:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Esses comandos mantêm o proprietário de execução. Uma transição necessária de
proprietário, guardian ou esquema é reportada pelo Omnitron e deve seguir seu
próprio plano revisado; ela nunca é incorporada silenciosamente em uma
atualização do backend. Atualizar o contêiner do Console também é uma operação
de serviço separada quando exigido pela sua configuração de implantação.

O ensaio de CI executa o release por meio da CLI real do Xec contra um registro
loopback. Ele cobre publicação parcial, visibilidade atrasada, digests
conflitantes e referências Git exatas. Os testes de qualificação cobrem tarefas
com falha e ignoradas, respostas de despacho perdidas, builds retomados e
evidências incompletas. Os testes de atualização verificam que o planejamento
não consegue ativar um backend e que uma ativação incerta não é repetida.

## Reportar um problema {#report-a-problem}

Inclua as versões dos pacotes, a versão do Node.js, o sistema operacional, o
comportamento esperado, o comportamento observado e uma reprodução mínima em uma
[issue no código-fonte](https://github.com/omnitron-dev/omni/issues/new).
Reporte problemas de documentação no
[repositório do site](https://github.com/omnitron-dev/website/issues/new).
Para relatos de segurança, siga a [política de segurança](./security.md).

As contribuições utilizam a licença MIT do projeto.
