---
sidebar_position: 1
id: "pt-br/community/contributing"
slug: "/pt-br/docs/community/contributing"
title: "Como contribuir"
description: "Configure o repositório de código-fonte ou de documentação e verifique uma alteração focada."
locale: "pt-br"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Como contribuir {#contributing}

O Omnitron mantém dois repositórios públicos:

| Repositório | Conteúdo |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacotes, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este site de documentação |

Cada repositório tem seu próprio manifesto de pacotes e lockfile. Escolha o local de cada um de forma independente. As verificações da fonte da documentação recebem o caminho para um checkout separado do Omni como argumento explícito; o site não o descobre a partir de um diretório pai. Substitua os caminhos absolutos de exemplo abaixo pelos seus próprios caminhos.

## Trabalhe no runtime {#work-on-the-runtime}

Use os [requisitos de runtime](../getting-started/installation.md#prerequisites) para os pacotes que você compila e a versão do pnpm declarada no `package.json` do workspace. O Docker é necessário para testes que usam serviços externos. [Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de instalar. O projeto roteia os pacotes da plataforma e as dependências de terceiros pelo registry do Omnitron. Instalações comuns não exigem conta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Execute as verificações relevantes do pacote antes das verificações amplas do workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

O comando `pnpm -F @omnitron-dev/omnitron typecheck` do Omnitron verifica a implementação Node.js e todos os testes de servidor. `typecheck:tests` executa apenas essa segunda verificação. As fixtures de servidor mantêm as configurações estritas do backend, com a resolução de módulos usada pelo Vitest. `pnpm -F @omnitron/console typecheck` verifica a implementação de navegador e todos os testes do Console em relação aos mesmos contratos do Prism e de navegador. Esses comandos rodam no job de typecheck da CI do workspace. Um teste executado com sucesso também precisa satisfazer os tipos públicos atuais; não esconda campos obsoletos de fixtures nem evidências ausentes atrás de casts.

Passe os caminhos dos testes diretamente para os scripts do pnpm, por exemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

O `pnpm test` na raiz executa a suíte do workspace. `pnpm test:ci` inicia um projeto Compose dedicado, executa essa suíte e remove seus recursos de teste em caso de sucesso ou falha. A CI executa a suíte completa além dos gates focados de release e segurança; a aprovação em um gate focado não substitui a execução completa. Para testes locais repetidos, use `pnpm test:up` e `pnpm test:down`. As suítes baseadas em Redis também usam infraestrutura de teste real na CI. `USE_MOCK_REDIS=true` é um modo explícito exclusivo para testes unitários; a indisponibilidade do Redis não o ativa silenciosamente. Leia [Testes](../testing/index.md) para entender as diferenças entre testes unitários, de integração e entre runtimes.

## Atualize as dependências em conjunto {#update-dependencies-together}

Atualize os manifestos e o lockfile em um checkout isolado e, em seguida, compile e teste antes de alterar uma implantação em execução. Use a versão do gerenciador de pacotes fixada em `package.json`; uma versão mais antiga do pnpm não consegue ler todos os lockfiles produzidos pelo pnpm 12. O workspace mantém regras de resolução, patches e permissões explícitas de scripts de ciclo de vida em `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revise migrações de versão principal e intervalos de dependências peer. Um override de segurança transitivo que cruza uma versão principal exige verificações de compatibilidade para a API consumidora real; alterar apenas a resolução não comprova compatibilidade. Mantenha as verificações de cadeia de suprimentos do gerenciador de pacotes e revise exceções específicas de versão. Execute verificações para os fluxos afetados de runtime, navegador e CLI.

O workspace usa o layout hoisted do pnpm declarado em `pnpm-workspace.yaml` (fixando o pnpm `12.31.0` em `package.json`, com `workspaces` e `overrides` na raiz para compatibilidade opcional com o Bun). Ele habilita arquivos `bundledDependencies` padrão para a cadeia de ferramentas de extração da KB: o `ts-morph` e sua árvore de dependências são empacotados a partir do lockfile testado. Isso mantém a implementação corrigida de glob no pacote publicado. Os consumidores escolhem seu próprio layout de instalação e não precisam dos overrides de workspace do Omnitron. Reinstale com `pnpm install --frozen-lockfile` ao alterar o layout do workspace; uma configuração local do gerenciador de pacotes não deve sobrescrever o layout versionado.

O workspace instala o compilador nativo TypeScript 7 como `@typescript/native` e a API de compilador compatível atual como `typescript` por meio do alias npm `@typescript/typescript6`. O `tsc` usa o compilador nativo; o ESLint e as ferramentas baseadas em API usam o pacote de compatibilidade. Ambos são ferramentas de desenvolvimento, não requisitos de runtime para aplicações.

`pnpm check:packages` empacota cada workspace público e verifica se todas as exportações declaradas, tipos, source maps autocontidos e pontos de entrada de comando existem no pacote (`pnpm exec xec check-packages --archives <inventory.json>` valida um inventário de release já empacotado sem reempacotar). A CI o executa após o build. Adicione `--install-consumer /absolute/new/directory` para testar os pacotes em três instalações independentes. O runtime da CLI e o Lumen usam, cada um, `npm install` comum. O SDK completo é instalado a partir de um lockfile novo com `npm ci`. Cada instalação verifica os pacotes e audita suas dependências de produção. A preparação de release exige essa auditoria e as verificações públicas de runtime, incluindo extração TypeScript e leitura/gravação no journal SQLite. Uma auditoria indisponível ou uma vulnerabilidade reportada faz a preparação falhar; uma auditoria limpa do workspace não substitui essa verificação de consumidor.

Quando uma biblioteca incorpora uma dependência de desenvolvimento, liste seu nome exato em `package.json#tsup.noExternal` e use essa lista no build do tsup. A verificação de código-fonte aceita essa entrada de build; a verificação do pacote empacotado rejeita qualquer importação JavaScript ou declaração de tipo que ainda exigiria o pacote na máquina do consumidor.

O Netron React fornece declarações tanto para ESM quanto para CommonJS. O pacote de testes usa o suporte nativo a `require(esm)` do Node.js 22.12+ para suas condições de entrada CommonJS. Valide as aplicações consumidoras em relação aos mesmos artefatos de pacote e garanta que o Titan seja resolvido para uma única instância por aplicação. Preserve o lockfile anterior, os artefatos e o snapshot de estado para rollback. Um experimento imutável que fixa um runtime mais antigo exige um registro separado para um ambiente atualizado; substituir os hashes registrados altera o experimento em vez de reproduzi-lo.

O workspace do Omnitron fixa o Xec em seu manifesto raiz. Os manifestos de pacotes e o lockfile versionado identificam cada dependência e sua integridade. A configuração do workspace declara overrides e patches. Confira a release marcada por tag ao reproduzir builds mais antigos, incluindo quaisquer arquivos compactados registrados em `vendor/`. Execute as verificações de dependências e de consumo de pacotes ao atualizar essas entradas; não adicione um segundo transporte SSH ao Omnitron.

Desde o Omnitron 0.4.13, a recuperação de backups exige o contrato de propriedade de execução do Xec Core 0.13.2. A preparação de release verifica tanto a dependência declarada da aplicação quanto o pacote instalado antes de alterar versões ou iniciar um build. Builds locais isolados repetem essa verificação após a instalação congelada. Ao atualizar esse contrato, publique o pacote Xec necessário e atualize o lockfile antes da preparação; a ausência do contrato falha explicitamente. Arquivos selados existentes ainda podem ser inspecionados ou publicados sem recompilá-los. O driver do repositório continua sendo a CLI publicada e fixada; um binário Xec compilado localmente não substitui um contrato de runtime publicado obrigatório.

Um consumidor que desenvolve usando o código-fonte do Omnitron pode usar dependências relativas `link:` apontando para um único checkout. Mantenha seus manifestos e overrides de workspace em concordância. O builder de releases reproduz esse layout com clones Git limpos e verifica se todo link de framework resolve para dentro do clone selecionado. Lockfiles do pnpm 12 contêm documentos YAML separados para pacotes de ferramentas e de aplicação; o ferramental de release lê o grafo de importadores da aplicação ao longo desses documentos.

## Trabalhe na documentação {#work-on-the-documentation}

Clone o site em um diretório de sua escolha. Não é necessário ter um checkout do Omni para instalar, pré-visualizar ou compilar o site com seu renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

O servidor de desenvolvimento exibe sua URL local. Execute as verificações a seguir na raiz do repositório do site antes de enviar uma alteração:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

O build de produção rejeita links internos e âncoras quebrados. Teste a busca em um build de produção com `pnpm serve`; o índice de busca local é gerado durante o build.

As verificações de inventário de código-fonte precisam, adicionalmente, da revisão do código-fonte do Omni registrada em `src/data/api-index.json`. Para alterações apenas de texto, os comandos a seguir criam um checkout separado do código-fonte nessa revisão. Execute-os a partir da raiz do site e escolha um destino não utilizado para `OMNI_SOURCE_DIR`; ele não precisa compartilhar um diretório pai com o site:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Essas verificações de inventário não exigem instalar nem compilar o runtime do Omni. Para um checkout de código-fonte existente, defina `OMNI_SOURCE_DIR` com seu caminho absoluto e verifique o commit com `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de executar `pnpm check:source "$OMNI_SOURCE_DIR"` na raiz do site.

Essas verificações comparam inventários, comandos da CLI, subcaminhos de pacotes, valores padrão, nomes de serviços e cobertura do catálogo com o código-fonte. Elas também validam o índice de API gerado em relação ao commit exato desse checkout. Elas não garantem que todos os exemplos da documentação sejam executados com sucesso; execute os exemplos que você alterar.

Ao documentar APIs públicas mais recentes, defina `OMNI_SOURCE_DIR` com o checkout limpo e comitado da plataforma que contém essas alterações. A partir da raiz do site, execute `pnpm docs:api "$OMNI_SOURCE_DIR"` e revise o índice gerado junto com as alterações no guia. Envie (push) exatamente esse commit do Omni antes de enviar o site: a CI faz checkout dele antes de verificar a documentação, e os links de declaração apontam para ele. Uma revisão de código-fonte não publicada falha no checkout com `upload-pack: not our ref`; envie o código-fonte revisado e execute a verificação novamente sem alterar a referência fixada. O renderizador do site e os exemplos ao vivo continuam usando as versões publicadas do Lumen e do Prism definidas no lockfile do site.

## Redija um guia prático {#write-a-useful-page}

Apresente primeiro o resultado esperado e os pré-requisitos. Use nomes completos de arquivo para exemplos executáveis e identifique trechos parciais como trechos. Explique valores padrão de configuração, erros, comportamento do ciclo de vida e a próxima etapa operacional sempre que afetarem quem lê.

- Use capitalização de frase, linguagens explícitas nos blocos de código e links relativos.
- Mantenha referências a terceiros relevantes para dependências ou integrações reais.
- Use nomes de exemplo neutros e domínios de exemplo reservados.
- Crie links para caminhos públicos de código-fonte que um checkout limpo consiga resolver.
- Marque propostas como **Design RFC** e diferencie-as de APIs já disponibilizadas.
- Adicione a entrada do guia em `src/data/sidebars.json` para que os leitores possam encontrá-lo.

## Altere o código {#change-the-code}

Siga as convenções existentes do pacote e as instruções do repositório. Durante refatorações, remova implementações substituídas, aliases e seus chamadores na mesma alteração. Atualize exportações públicas, testes e documentação em conjunto, e documente a migração quando o contrato público mudar. Para correções de bugs, adicione um teste de regressão que reproduza o comportamento defeituoso.

Mantenha explícitas as importações apenas de tipo e use extensões `.js` em importações ESM relativas. Use a configuração de lint e formatação do repositório.

## Envie uma alteração {#submit-a-change}

Abra um pull request focado no repositório que você alterou. Descreva o problema, o comportamento resultante e as verificações que você realmente executou. Vincule um PR de documentação relacionado quando o código e o manual precisarem mudar juntos.

Use um título descritivo no padrão Conventional Commits, como `fix(titan-cache): invalidate tagged entries` ou `docs(netron): explain HTTP startup`.

## Processo de lançamento {#release-process}

O repositório usa o Xec como seu mecanismo de scripts. Execute as receitas
versionadas por meio da CLI fixada instalada por `pnpm install --frozen-lockfile`;
`pnpm release` é o mesmo ponto de entrada que `pnpm exec xec release`. Não é
necessário nenhum publicador temporário nem configuração pessoal de shell.

As implementações ficam em `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Elas registram suas opções, argumentos
e subcomandos de atualização diretamente no Xec; não existe um segundo analisador
de argumentos nem um script de lançamento alternativo. Use
`pnpm exec xec release --help`, `pnpm exec xec update --help` ou o `--help` de
um subcomando específico. Opções desconhecidas, argumentos extras e operações de
lançamento conflitantes falham antes da execução da ação.

A partir de uma branch `main` limpa, escolha uma `VERSION` estável não utilizada
e registre as alterações em `## [Unreleased]` no arquivo `CHANGELOG.md`.
Inspecione o inventário de pacotes e o plano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

A simulação (dry run) verifica a disponibilidade remota da tag e dos pacotes sem
reservar a versão. Para um lançamento completo, o publicador designado executa o
próximo comando no host do operador. **Isso envia o código-fonte e uma tag,
publica os pacotes e cria o lançamento no GitHub.** Os serviços em execução não
são afetados.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita a preparação Linux via GitHub; o fluxo espera pela conclusão
das tarefas exigidas de CI do código-fonte no commit exato. O Xec verifica o lote
selado e a tag antes que o publicador local possa fazer o envio. O recibo final
`complete: true` vem após as verificações dos arquivos de pacote, da versão, da
revisão Git e das notas de lançamento. `--published` compara os metadados do
registro público com a tag e o inventário do GitHub, independentemente dos
arquivos de pacote locais.

### Preparar localmente {#prepare-a-release-locally}

Para realizar uma preparação local separada e publicar mais tarde, comece pelo
commit exato do código-fonte.

```sh
pnpm exec xec release <version> --prepare
```

Esse comando faz commit das versões públicas sincronizadas, compila e verifica
os arquivos de pacote em uma exportação isolada do código-fonte e cria uma tag
anotada local após a aceitação do consumidor. A publicação usa esses arquivos de
pacote aceitos. A comparação independente de builds, o CI e a transição/rollback
nativos pertencem à qualificação de runtime separada descrita abaixo; a
publicação no npm não exige essa qualificação nem ativa uma instalação.

O produtor compila e congela seu runtime uma única vez. O Xec empacota cada
pacote público uma vez, adiciona a proveniência exata do código-fonte, valida o
resultado (incluindo source maps autocontidos dentro dos arquivos empacotados) e
retém o lote imutável resultante antes da aceitação do consumidor. As verificações
de consumidor leem exatamente esses mesmos bytes de arquivo de pacote; elas
nunca empacotam um substituto. Esse contrato exige o Xec Ops publicado. Para o
Omnitron 0.4.45, o workspace e a CLI fixam pacotes Xec compatíveis em
`^0.13.11`. Mantenha o lockfile versionado.

Se a aceitação falhar, repita `--prepare` a partir do mesmo commit limpo e das
mesmas entradas. O Xec verifica `producer.json` e cada arquivo de pacote e, em
seguida, executa a aceitação em um novo snapshot contendo apenas o código-fonte.
Ele instala as ferramentas de verificação, mas não recompila o produtor. O
`release.json` final só é gravado após o sucesso da aceitação e da limpeza. Uma
entrada alterada ou um arquivo de pacote danificado gera uma recusa explícita,
não uma falha de cache que inicia silenciosamente outro build.

A qualificação de runtime verifica o primeiro build aceito e executa mais um
build a partir de um checkout novo e de uma instalação congelada. Portanto, a
preparação e a qualificação de runtime usam dois builds limpos independentes no
total. Ambos usam o mesmo commit, versão do Node, plataforma, arquitetura, pnpm
fixado e política de build, com as leituras de cache de build desabilitadas. O
ambiente é substituído explicitamente em vez de sobreposto: configurações
necessárias de sistema/ferramenta/cache e entradas públicas do Vite são
selecionadas; a autoridade de daemon e credenciais do Turbo presentes no
ambiente são excluídas. Os recibos vinculam os digests de ambiente e
configuração, o lockfile congelado e o fechamento (closure) dos drivers Xec
instalados sem registrar valores de credenciais. `NODE_OPTIONS` pode definir
limites de recursos e de diagnóstico, mas não pode injetar loaders externos no
produtor. Ambos os produtores executam os builds pendentes de dependências sob a
política versionada do pnpm sem restaurar caches de efeitos colaterais nativos.
O runtime selado, o Console e os arquivos de pacote normalizados devem
coincidir. Evidências de preparação ausentes, alteradas ou incompatíveis
interrompem a qualificação. Os jobs de CI e nativos ainda executam seus próprios
builds específicos de destino. A verificação independente
`pnpm check:reproducibility` executa dois novos builds quando nenhuma preparação
é fornecida.

Dentro de cada build do workspace, `pnpm build` executa
`scripts/ci/workspace-build.mjs`, solicitando `build` e `build:titan` em um único
grafo do Turbo e verificando as tarefas planejadas e os hashes de entrada em
`.turbo/runs/*.json`, de modo que os pré-requisitos compartilhados sejam
executados uma única vez enquanto a ordem declarada continua sendo aplicada.
`pnpm exec xec verify --ci --serial` executa a suíte de verificação com
`--concurrency=1` e `--workspace-concurrency=1` ao isolar ambientes de build com
recursos restritos. O job completo de testes do workspace conclui esse build
antes de executar `pnpm test:ci --only` com `TURBO_FORCE=true`: cada teste normal
de pacote é executado sem restaurar resultados em cache, e seus pré-requisitos de
build já estão presentes. O comando comum de desenvolvimento `pnpm test:ci`
continua compilando os pré-requisitos. Essas alterações eliminam trabalho
duplicado; o tempo decorrido de lançamento depende das execuções locais e
remotas concluídas.

O job de reprodutibilidade no CI instala esse mesmo workspace congelado antes de
executar `pnpm check:reproducibility`, que invoca o mecanismo Xec fixado. Um
runner novo não depende de um Xec instalado globalmente nem da saída de build de
outro job.

Execute a qualificação de runtime para a transição de uma instalação gerenciada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envia apenas a branch exata do código-fonte para o CI; omita essa
opção quando a publicação no Git for feita separadamente. A comparação
independente de builds, o CI e a transição/rollback nativos são executados de
forma concorrente. `.xec/release-policy.mjs` seleciona o executor de CI e as
versões exatas do Node. Este repositório usa GitHub Actions; a implantação da
aplicação não exige o GitHub.

A qualificação vincula cada resultado ao commit candidato, ao backend anterior,
à política e à versão do Node usada no build. Ela exige todos os jobs de CI
configurados, além de transição e rollback nativos em todas as versões do Node
configuradas. Essas verificações autorizam atualizações de runtime; a aceitação
no npm, por si só, não as satisfaz. Uma resposta perdida de disparo de workflow
é reconciliada pela intenção salva; repetir o comando não dispara uma execução
duplicada. Uma execução nativa com falha permanece marcada como falha.
Inspecione-a antes de tentar novamente a execução no GitHub de forma explícita;
o Xec observa a nova tentativa quando a qualificação é retomada.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

As evidências de preparação são mantidas em
`.release-artifacts/qualification/<commit>/preparation/`: o `BUILD.json` do
runtime registra a produção, enquanto `PREPARATION.json`, `sdk/` e
`sdk-inventory.json` só são finalizados depois que o Xec sela o lote aceito. O
`BUILD.json` isolado não representa aceitação do consumidor nem autoridade para
publicação. O diretório de qualificação mantém `qualification.json` com as
evidências de cada etapa, além de `QUALIFICATION.json`, do runtime e dos arquivos
de pacote do SDK do build independente aceito. Ao retomar, as etapas concluídas
são verificadas novamente e reutilizadas. Um diretório de build parcial não é um
recibo concluído. Repetir `--qualify` retoma essa qualificação de runtime; isso
não publica os pacotes.

`pnpm exec xec release <version> --status` verifica os arquivos de pacote npm
aceitos e os recibos de publicação sem executar builds, disparar workflows ou
alterar recibos. Ele informa a prontidão para publicação, não a prontidão para
ativação do runtime.

O CI nativo mantém os runtimes Linux efetivamente testados. O Xec faz o
download deles, verifica a origem, a execução, a tentativa, o checksum do
arquivo de pacote e o digest do runtime, e os extrai com o validador de
arquivos de pacote do Omnitron. Para usar um volume de build externo, coloque o
checkout de lançamento, o diretório temporário e os caches do gerenciador de
pacotes nesse volume. No Unix, o Xec exige que `.release-artifacts` e seu
diretório de versão sejam diretórios reais pertencentes ao operador de
lançamento com modo `0700`. Conclua a partir desse checkout com `origin`
apontando para o repositório do projeto.

A preparação de pacotes exercita a CLI e o Netron React em conjunto, o SDK
público completo e o Lumen de forma isolada. As verificações de SSR, MCP e
navegador do Lumen usam o pacote instalado e suas dependências opcionais.
Inspecione `release.json`, os digests SHA-512 e `NOTES.md` em
`.release-artifacts/<version>/<commit>/`.

Publique o lote selado:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

A publicação verifica o inventário de arquivos de pacote aceitos, os recibos
canônicos do produtor e de aceitação, o commit do código-fonte, a receita, a
política e o lockfile de dependências. Aceitação ausente, limpeza incompleta ou
evidência alterada impedem a publicação. Ela não repete builds, verificações de
consumidor nem o cálculo de hash da árvore do runtime; o processo de publicação
pode usar uma versão do Node ou um ambiente diferente dos registrados para o
produtor.

Somente o publicador gerenciado pode enviar os arquivos de pacote selados. O
workflow do GitHub baixa dependências anonimamente e não pode publicar. O
operador local precisa do push de CI do código-fonte bem-sucedido para a
revisão exata na branch `main`, mesmo para um lote preparado separadamente.

### Acesso ao registry e recuperação {#browser-approval-for-a-package-batch}

Mantenha o commit de versão original, a tag anotada e o diretório
`.release-artifacts/`. Use `pnpm exec xec release "$VERSION" --status` para
decidir o que resta.

| Observação | Próximo passo |
| --- | --- |
| `waiting-for-preparation` | Repita o `--ship --managed-registry` original no mesmo commit para localizar a solicitação registrada no GitHub. |
| `awaiting-acceptance` | Repita `--prepare` para uma preparação local. O Xec reutiliza os arquivos selados. |
| `prepared` | Use `--finish --managed-registry`. O Xec verifica todo o lote antes de enviar a tag. |
| `partial-publication` | Verifique os recibos de upload originais. Após resolver qualquer incerteza, use `--resume --managed-registry` com a tag remota exata. |
| `registry-receipts-complete` | Verifique `--published`. Recupere o release do GitHub separadamente se ele estiver ausente. |

Um upload incerto pode já ter sido concluído com sucesso. Confirme a versão
armazenada com o operador do registry antes de continuar. Mantenha o journal
intacto. Um segundo upload não é seguro como teste.

Para recuperar um release ausente do GitHub, defina `CHECKOUT` como a raiz de um
checkout limpo da tag original com seus arquivos, notas e recibos originais.
O driver atual verifica a tag e os arquivos baixados e pode criar o release do
GitHub. Ele não pode enviar pacotes nem alterar um release existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corrigir um rascunho não enviado {#correct-an-unsubmitted-draft}

Se a qualificação encontrar um defeito após a preparação local, preserve o
commit preparado em um checkout limpo do mesmo repositório com seus arquivos
originais. Faça commit da correção em `main` e depois execute
`pnpm exec xec release <version> --supersede <old-checkout>` a partir de `main`.
O Xec verifica os artefatos selados antigos, recusa qualquer journal de
publicação ou tag remota e preserva o objeto anotado em `refs/release-attempts/`
antes de remover a tag local antiga com compare-and-swap. Ele nunca altera uma
versão do npm nem uma referência remota. Em seguida, repita a preparação no novo
commit. Um release que já foi enviado deve retomar exatamente os mesmos bytes ou
usar uma nova versão.

### Atualizações gerenciadas do controlador {#managed-controller-updates}

O Xec coordena a atualização por meio da API de ciclo de vida existente do
Omnitron. O daemon é responsável pelas verificações de função, pins imutáveis de
runtime, bloqueios de operação, progresso e rollback. O Xec não interrompe
serviços via SSH nem implementa outro proprietário de processos.

A partir do checkout qualificado, prepare os nós remotos registrados
selecionados para uma versão de release publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

A receita importa os runtimes nativos retidos, coloca em stage as variantes
correspondentes e retorna o plano durável do Omnitron. Ela não os ativa. Revise
esse plano e seu impacto antes de aplicá-lo (fornecendo `--release <version>`
para corresponder ao plano revisado, além de `--managed-registry` ao baixar de um
registry gerenciado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para qualificar uma versão publicada ou obter o runtime de um commit antes do
planejamento, use `pnpm exec xec update qualify <version>` ou
`pnpm exec xec update fetch <commit>`.

Uma operação bloqueada ou incerta mantém seu recibo e retorna um status de saída
diferente de zero com o motivo informado pelo controlador. A incompatibilidade
de migração exige uma transição de banco de dados separada; a receita não
contorna essa recusa.

Use `--request-id <uuid>` para reutilizar uma solicitação de planejamento
conhecida. Após perder a resposta de ativação, inspecione ou reconcilie esse ID;
nunca repita a ativação às cegas. Um runtime já qualificado de outro builder
pode ser fornecido com `--runtime <directory>`. `--cli <executable>` seleciona
a CLI do controlador da frota.

Para um lote de desenvolvimento local concluído, use o comando nativo local-sync
(ou `local-auto` quando o escopo da stack local não tiver mudado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

A preparação retorna uma revisão da supervisão, do Console e das seleções exatas
das stacks locais. Aplicar o digest pode reiniciar essas aplicações; revise o
escopo e as limitações de recuperação primeiro. Após uma interrupção, inspecione
o status. Se o candidato já estiver servindo o estado revisado, use
`local-sync --review <sha256> --reconcile`; ele observa a aceitação completa
sem reiniciar nada. Solicite a restauração com
`local-sync --review <sha256> --rollback` quando necessário. Uma observação de
aceitação expirada permanece não confirmada e não autoriza, por si só, outro
reinício. Defina `OMNITRON_DEV_CACHE` ou use `--cache-dir` para reter builds
verificados entre lotes. Status, reconciliação e recuperação reutilizam as
evidências retidas e não iniciam um build. Os comandos locais de suporte incluem
`local-stage` (colocar artefatos candidatos em stage sem aplicar),
`local-cleanup` (`--status` para inspecionar caches de build, ou
`--installed --status` e `--installed --review <sha256>` para retirar runtimes
instalados não referenciados em `$OMNITRON_HOME/runtime/releases/`, protegendo
as 5 versões mais recentes, árvores alteradas recentemente e referências ativas,
de rollback e do Docker), `revalidate` (executar
`stack revalidate --checkout-restart` por meio de uma CLI selada com
`--reader-commit`), `reattest` (confirmar a inicialização preservada de um
projeto local) e `local-sync --reserve-console` / `--discard-console` para
gerenciar reservas do contêiner do Console. Commits locais limpos reutilizam uma
árvore `node_modules` congelada e verificada sob `.runtime-build.lock`, enquanto
as verificações de espaço de build fazem a amostragem do espaço livre a cada 2
segundos (incluindo detecção automática do volume de suporte de imagens de disco
do macOS; eleve o piso de capacidade de 1/64, limitado a 1–8 GiB, com
`OMNITRON_DEV_CACHE_RESERVE_MIB`).

Para implantações Linux não assistidas e substituições diretas a frio A→C do
sistema do host, use os comandos unificados de implantação e o gerador de
inicializador:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` lida com `kind: 'platform'` (transições Linux A→C diretas),
`kind: 'owner'` (`ownerAdapter` fornecido pelo projeto com manutenção do ingress
do host) e políticas de stack registradas (`stackAuto`). `xec host-client` grava
um inicializador `0700` que remove privilégios de root via `runuser` para
executar a CLI da conta de serviço cadastrada.

Para uma transição somente de backend, os comandos separados abaixo preservam o
proprietário de execução. O Xec executa o próprio Node e a própria CLI do
candidato selado para que as verificações de admissão compreendam seus
requisitos; `--cli` não pode substituí-la por uma CLI mais antiga nessas
operações locais de verificação/aplicação:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Esses comandos mantêm o proprietário de execução. Uma transição necessária de
proprietário, guardian ou esquema é reportada pelo Omnitron e deve seguir seu
próprio plano revisado; ela nunca é incorporada silenciosamente a uma atualização
de backend. Atualizar o contêiner do Console também é uma operação de serviço
separada quando exigido pela sua configuração de implantação.

O ensaio de CI executa o release por meio da CLI real do Xec em um registry de
loopback. Ele cobre publicação parcial, visibilidade atrasada, digests
conflitantes e refs Git exatas. Os testes de qualificação cobrem tarefas com
falha e ignoradas, respostas de despacho perdidas, builds retomados e evidências
incompletas. Os testes de atualização verificam que o planejamento não pode
ativar um backend e que uma ativação incerta não é repetida.

## Relatar um problema {#report-a-problem}

Inclua as versões dos pacotes, a versão do Node.js, o sistema operacional, o
comportamento esperado, o comportamento observado e uma reprodução mínima em uma
[issue no repositório de código-fonte](https://github.com/omnitron-dev/omni/issues/new).
Relate problemas de documentação no
[repositório do site](https://github.com/omnitron-dev/website/issues/new).
Para relatos de segurança, siga a [política de segurança](./security.md).

As contribuições utilizam a licença MIT do projeto.
