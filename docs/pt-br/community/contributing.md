---
sidebar_position: 1
id: "pt-br/community/contributing"
slug: "/pt-br/docs/community/contributing"
title: "Contribuindo"
description: "Configure o repositório de código-fonte ou de documentação e verifique uma alteração específica."
locale: "pt-br"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Contribuindo {#contributing}

A Omnitron mantém dois repositórios públicos:

| Repositório | Conteúdo |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacotes, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este site de documentação |

Cada repositório tem seu próprio manifesto de pacote e lockfile. Escolha o local de
cada um de forma independente. As verificações de código-fonte da documentação recebem o caminho para um
checkout do Omni obtido separadamente como argumento explícito; o site não o descobre a partir de um
diretório pai. Substitua os caminhos absolutos de exemplo abaixo pelos seus próprios caminhos.

## Trabalhe no runtime {#work-on-the-runtime}

Use os [requisitos de runtime](../getting-started/installation.md#prerequisites) para os pacotes que você compilar e a versão do pnpm declarada no `package.json` do workspace.
O Docker é necessário para testes que usam serviços externos. [Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de instalar. O projeto roteia os pacotes da plataforma e as dependências de terceiros pelo registro da Omnitron. Instalações comuns não exigem conta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Execute as verificações dos pacotes relevantes antes das verificações amplas do workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

O comando `pnpm -F @omnitron-dev/omnitron typecheck` da Omnitron verifica a implementação em Node.js
e todos os testes de servidor. `typecheck:tests` executa apenas essa última
verificação. As fixtures de servidor mantêm as configurações estritas do backend, com a
resolução de módulos usada pelo Vitest. `pnpm -F @omnitron/console typecheck` verifica
a implementação de navegador e todos os testes do Console em relação aos mesmos contratos do Prism e
do navegador. Esses comandos são executados no trabalho de typecheck da CI do workspace.
Um teste executado com sucesso também deve atender aos seus tipos públicos atuais;
não oculte campos de fixture obsoletos nem evidências ausentes por trás de casts.

Passe os caminhos de teste diretamente para os scripts do pnpm, por exemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

O `pnpm test` na raiz executa a suíte do workspace. `pnpm test:ci` inicia um projeto
Compose dedicado, executa essa suíte e remove seus recursos de teste em caso de sucesso ou
falha. A CI executa a suíte completa além de verificações específicas de lançamento e
segurança; uma verificação específica bem-sucedida não substitui a execução completa. Para
testes locais repetidos, use `pnpm test:up` e `pnpm test:down`. As suítes baseadas em Redis
também usam infraestrutura de teste real na CI. `USE_MOCK_REDIS=true` é um modo explícito
exclusivo para testes unitários; a indisponibilidade do Redis não o seleciona silenciosamente. Leia
[Testes](../testing/index.md) para entender as diferenças entre testes unitários,
de integração e entre runtimes.

## Atualize as dependências em conjunto {#update-dependencies-together}

Atualize os manifestos e o lockfile em um checkout isolado e, em seguida, compile e teste
antes de alterar uma implantação em execução. Use a versão do gerenciador de pacotes fixada no
`package.json`; uma versão mais antiga do pnpm não consegue ler todos os lockfiles produzidos pelo pnpm 12.
O workspace mantém as regras de resolução, patches e permissões explícitas de scripts de ciclo de vida
em `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revise as migrações de versão principal e os intervalos de peer dependencies. Uma substituição de segurança transitiva
entre versões principais requer verificações de compatibilidade para a API consumidora real;
alterar apenas a resolução não garante compatibilidade. Mantenha as verificações de cadeia de suprimentos
do gerenciador de pacotes e revise as exceções específicas de versão. Execute verificações para os
caminhos afetados do runtime, do navegador e da CLI.

O workspace usa o layout hoisted do pnpm declarado em `pnpm-workspace.yaml`.
Ele habilita arquivos padrão `bundledDependencies` para o conjunto de ferramentas de extração da KB:
`ts-morph` e sua árvore de dependências são empacotados a partir do lockfile testado. Isso mantém
a implementação corrigida de glob no pacote publicado. Os consumidores escolhem seu
próprio layout de instalação e não precisam das substituições de workspace da Omnitron. Reinstale
com `pnpm install --frozen-lockfile` ao alterar o layout do workspace; uma configuração
local do gerenciador de pacotes não deve sobrescrever o layout rastreado.

O workspace instala o compilador nativo do TypeScript 7 como `@typescript/native`
e a Compiler API compatível atual como `typescript` por meio do alias npm
`@typescript/typescript6`. O `tsc` usa o compilador nativo; o ESLint e as
ferramentas baseadas em API usam o pacote de compatibilidade. Ambos são ferramentas de desenvolvimento,
não requisitos de runtime para aplicações.

`pnpm check:packages` empacota cada workspace público e verifica se todas as
exportações, tipos e pontos de entrada de comando declarados existem no arquivo empacotado. A CI executa esse comando após
a compilação. Adicione `--install-consumer /absolute/new/directory` para testar os pacotes
em três instalações independentes. O runtime da CLI e o Lumen usam um
`npm install` comum. O SDK completo é instalado a partir de um lockfile novo com `npm ci`.
Cada instalação verifica os pacotes e audita suas dependências de produção.
A preparação de lançamento exige essa auditoria e as verificações públicas de runtime, incluindo
a extração de TypeScript e uma operação de escrita/leitura de diário SQLite. Uma auditoria indisponível ou uma
vulnerabilidade relatada faz a preparação falhar; uma auditoria limpa no workspace não substitui
essa verificação de consumidor.

Quando uma biblioteca incorpora uma dependência de desenvolvimento, liste o nome exato dela em
`package.json#tsup.noExternal` e use essa lista na compilação do tsup. A verificação de código-fonte
aceita essa entrada de compilação; a verificação de pacote rejeita uma importação JavaScript ou
declaração de tipo que ainda exigiria o pacote na máquina do consumidor.

O Netron React fornece declarações tanto para ESM quanto para CommonJS. O pacote de testes
usa o suporte nativo `require(esm)` do Node.js 22.12+ para suas condições de entrada
CommonJS. Valide as
aplicações consumidoras com os mesmos artefatos de pacote e garanta que o Titan
seja resolvido para uma única instância por aplicação. Preserve o lockfile, os
artefatos e o snapshot de estado anteriores para rollback. Um experimento imutável que fixa
um runtime mais antigo precisa de um registro separado para um ambiente atualizado;
substituir seus hashes registrados altera o experimento em vez de reproduzi-lo.

O workspace da Omnitron fixa o Xec em seu manifesto raiz. Os manifestos de pacotes e o lockfile versionado identificam cada dependência e sua integridade. A configuração do workspace declara substituições e patches. Verifique a versão marcada por tag ao reproduzir compilações mais antigas, incluindo quaisquer arquivos registrados em `vendor/`. Execute as verificações de dependências e de consumidor de pacotes
ao atualizar essas entradas; não adicione um segundo transporte SSH à Omnitron.

Desde a Omnitron 0.4.13, a recuperação de backups exige o contrato de propriedade de execução do Xec Core 0.13.2. A preparação de lançamento verifica tanto a dependência
declarada da aplicação quanto o pacote instalado antes de alterar versões ou
iniciar uma compilação. Compilações locais isoladas repetem essa verificação após a instalação congelada.
Ao atualizar esse contrato, publique o pacote Xec necessário e atualize o
lockfile antes da preparação; um contrato ausente falha explicitamente. Arquivos selados existentes ainda podem ser inspecionados ou publicados
sem recompilá-los. O driver do repositório continua sendo a CLI publicada fixada;
um binário Xec compilado localmente não substitui um contrato de runtime publicado obrigatório.

Um consumidor que desenvolve usando o código-fonte da Omnitron pode usar dependências `link:`
relativas para um único checkout. Mantenha seus manifestos e substituições de workspace em
concordância. O construtor de lançamentos reproduz esse layout com clones Git limpos e
verifica se todo link de framework é resolvido para o clone selecionado. Lockfiles do pnpm 12
contêm documentos YAML separados para pacotes de ferramentas e de aplicação; as
ferramentas de lançamento leem o grafo de importadores da aplicação entre esses documentos.

## Trabalhe na documentação {#work-on-the-documentation}

Clone o site em um diretório de sua escolha. Um checkout do Omni não é necessário
para instalar, visualizar previamente ou compilar o site com seu renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

O servidor de desenvolvimento exibe sua URL local. Execute as verificações a seguir na
raiz do repositório do site antes de enviar uma alteração:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

A compilação de produção rejeita links de página e âncoras quebrados. Teste a pesquisa
em uma compilação de produção com `pnpm serve`; o índice de pesquisa local é
gerado durante a compilação.

As verificações de inventário de código-fonte também precisam da revisão do código-fonte do Omni registrada em
`src/data/api-index.json`. Para uma alteração apenas de texto, os comandos a seguir criam
um checkout separado do código-fonte nessa revisão. Execute-os na raiz do site e
escolha um destino não utilizado para `OMNI_SOURCE_DIR`; ele não precisa compartilhar um diretório pai
com o site:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Essas verificações de inventário não exigem a instalação nem a compilação do runtime do Omni.
Para um checkout de código-fonte existente, defina `OMNI_SOURCE_DIR` com o caminho absoluto dele e
verifique seu commit com `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de executar
`pnpm check:source "$OMNI_SOURCE_DIR"` a partir da raiz do site.

Essas verificações comparam inventários, comandos de CLI, subcaminhos de pacotes, valores padrão,
nomes de serviços e cobertura de catálogo com o código-fonte. Elas também verificam o índice de API gerado
em relação ao commit exato desse checkout. Elas não garantem que todo
exemplo da documentação seja executado com sucesso; execute os exemplos que você alterar.

Ao documentar APIs públicas mais recentes, defina `OMNI_SOURCE_DIR` para o checkout limpo e com commit
da plataforma que contém essas alterações. Na raiz do site, execute
`pnpm docs:api "$OMNI_SOURCE_DIR"` e revise o índice gerado junto com as alterações do guia.
Envie esse commit exato do Omni por push antes de enviar o site: a CI faz o checkout dele
antes de verificar a documentação,
e os links de declaração apontam para ele. Uma revisão de código-fonte não publicada falha no
checkout com `upload-pack: not our ref`; envie o código-fonte revisado por push e execute
a verificação novamente sem alterar a referência fixada. O renderizador do site e os exemplos ao vivo continuam
usando as versões publicadas do Lumen e do Prism no lockfile do site.

## Escreva uma página proveitosa {#write-a-useful-page}

Apresente primeiro o resultado esperado e os pré-requisitos. Use nomes de arquivo completos para
exemplos executáveis e identifique trechos parciais como trechos. Explique os padrões de configuração,
erros, comportamento do ciclo de vida e a próxima etapa operacional quando
afetarem quem lê.

- Use capitalização de frase, linguagens de código explícitas e links relativos.
- Mantenha referências a terceiros relevantes para dependências ou integrações reais.
- Use nomes de exemplo neutros e domínios de exemplo reservados.
- Crie links para caminhos de código-fonte públicos que um checkout novo consiga resolver.
- Marque propostas como **Design RFC** e diferencie-as das APIs já entregues.
- Adicione a página em `src/data/sidebars.json` para que os leitores possam encontrá-la.

## Altere o código {#change-the-code}

Siga as convenções existentes do pacote e as instruções do repositório. Durante
refatorações, remova implementações substituídas, aliases e seus chamadores na
mesma alteração. Atualize exportações públicas, testes e documentação em conjunto, e
documente a migração quando o contrato público mudar. Para uma correção de bug, adicione um
teste de regressão que exercite o comportamento que falhou.

Mantenha explícitas as importações somente de tipos e use extensões `.js` para importações ESM
relativas. Use a configuração de lint e formatação do repositório.

## Envie uma alteração {#submit-a-change}

Abra um pull request específico no repositório que você alterou. Descreva o
problema, o comportamento resultante e as verificações que você realmente executou. Vincule um
PR de documentação relacionado quando o código e o manual precisarem mudar juntos.

Use um título descritivo no padrão conventional commit, como
`fix(titan-cache): invalidate tagged entries` ou
`docs(netron): explain HTTP startup`.

## Processo de lançamento {#release-process}

O repositório usa o Xec como mecanismo de scripting. Execute as receitas versionadas por meio da CLI fixada e instalada via `pnpm install --frozen-lockfile`; `pnpm release` aponta para o mesmo ponto de entrada que `pnpm exec xec release`. Não é necessário nenhum publicador temporário nem configuração pessoal de shell.

As implementações ficam em `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` e `update`. Elas registram suas opções, argumentos e subcomandos de atualização diretamente no Xec; não há um segundo analisador de argumentos nem um script alternativo de lançamento. Use `pnpm exec xec release --help`, `pnpm exec xec update --help` ou o `--help` de um subcomando específico. Opções desconhecidas, argumentos extras e operações de lançamento conflitantes falham antes da execução da ação.

A partir de uma branch `main` limpa, escolha uma `VERSION` estável ainda não utilizada e registre as alterações sob `## [Unreleased]` em `CHANGELOG.md`. Inspecione o inventário de pacotes e o plano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

A simulação verifica a disponibilidade da tag remota e dos pacotes sem reservar a versão. Para um lançamento completo, o publicador designado executa o próximo comando no host do operador. **Isso envia o código-fonte e uma tag, publica os pacotes e cria o release no GitHub.** Os serviços em execução permanecem intactos.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita a preparação em Linux no GitHub e espera a conclusão das tarefas de CI de origem exigidas para o commit exato. O Xec verifica o lote selado e a tag antes que o publicador local possa fazer o envio. O recibo final `complete: true` vem após as verificações de arquivo, versão, revisão Git e notas de lançamento. `--published` compara os metadados do registro público com a tag e o inventário do GitHub de forma independente dos arquivos locais.

### Preparar localmente {#prepare-a-release-locally}

Para uma preparação local separada com publicação posterior, comece pelo commit exato de origem.

```sh
pnpm exec xec release <version> --prepare
```

Esse comando realiza o commit das versões públicas sincronizadas, compila e verifica os arquivos de pacotes em uma exportação isolada do código-fonte e cria uma tag anotada local após a aceitação do consumidor. A publicação utiliza esses arquivos aceitos. A comparação independente de builds, o CI e a transição/reversão nativa pertencem à qualificação de runtime separada descrita abaixo; a publicação no npm não exige essa qualificação nem ativa uma instalação.

O produtor compila e congela seu runtime uma única vez. O Xec empacota cada pacote público uma única vez, adiciona sua proveniência exata de origem, valida o pacote e retém o lote imutável resultante antes da aceitação do consumidor. As verificações de consumidor leem esses mesmos bytes de arquivo; elas nunca empacotam um substituto. Esse contrato exige o Xec Ops publicado. Para o Omnitron 0.4.43, o workspace e a CLI fixam pacotes Xec compatíveis em `^0.13.10`. Mantenha o lockfile versionado.

Se a aceitação falhar, repita `--prepare` a partir do mesmo commit limpo e das mesmas entradas. O Xec verifica `producer.json` e cada arquivo e, em seguida, executa a aceitação em um novo snapshot apenas com o código-fonte. Ele instala as ferramentas de verificação, mas não recompila o produtor. O arquivo `release.json` final só é gravado após o sucesso da aceitação e da limpeza. Uma entrada alterada ou um arquivo danificado resulta em recusa explícita, e não em uma falha de cache que inicia outro build silenciosamente.

A qualificação de runtime verifica o primeiro build aceito e executa mais um build a partir de um checkout novo e de uma instalação congelada. A preparação e a qualificação de runtime usam, portanto, dois builds limpos independentes no total. Ambos usam o mesmo commit, versão do Node, plataforma, arquitetura, pnpm fixado e política de build, com leituras do cache de build desabilitadas. O ambiente é explicitamente substituído em vez de sobreposto: configurações obrigatórias de sistema/ferramentas/cache e entradas públicas do Vite são selecionadas; a autoridade do daemon e credenciais ambientes do Turbo são excluídas. Os recibos vinculam resumos de ambiente e configuração, o lockfile congelado e o fechamento de drivers do Xec instalado sem registrar valores de credenciais. `NODE_OPTIONS` pode definir limites de recursos e diagnóstico, mas não pode injetar loaders externos no produtor. Ambos os produtores executam builds pendentes de dependências sob a política do pnpm versionada sem restaurar caches nativos de efeitos colaterais. O runtime selado, o Console e os arquivos de pacotes normalizados devem coincidir. Evidências de preparação ausentes, alteradas ou incompatíveis interrompem a qualificação. Os jobs de CI e nativos ainda executam seus próprios builds específicos de destino. A verificação autônoma `pnpm check:reproducibility` executa dois builds novos quando nenhuma preparação é fornecida.

Em cada build do workspace, `pnpm build` solicita `build` e `build:titan` em um único grafo do Turbo, de modo que os pré-requisitos compartilhados são executados uma única vez enquanto a ordenação declarada permanece garantida. O job completo de testes do workspace conclui esse build antes de executar `pnpm test:ci --only` com `TURBO_FORCE=true`: todo teste normal de pacote é executado sem restaurar resultados em cache, e seus pré-requisitos de build já estão presentes. O comando comum de desenvolvimento `pnpm test:ci` continua compilando os pré-requisitos. Essas alterações eliminam trabalho duplicado; o tempo decorrido do lançamento depende das execuções locais e remotas concluídas.

O job de reprodutibilidade do CI instala esse mesmo workspace congelado antes de executar `pnpm check:reproducibility`, que invoca o mecanismo fixado do Xec. Um runner novo não depende de um Xec instalado globalmente nem da saída de build de outro job.

Execute a qualificação de runtime para a transição de uma instalação gerenciada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envia apenas a branch exata de origem para o CI; omita a flag quando a publicação Git for tratada separadamente. A comparação independente de builds, o CI e a transição/reversão nativa são executados em paralelo. `.xec/release-policy.mjs` seleciona o executor de CI e as versões exatas do Node. Este repositório usa GitHub Actions; a implantação da aplicação não exige GitHub.

A qualificação vincula cada resultado ao commit candidato, ao backend anterior, à política e à versão do Node de build. Ela exige todos os jobs de CI configurados, além de transição e reversão nativas em cada Node configurado. Essas verificações autorizam atualizações de runtime; a aceitação no npm por si só não as satisfaz. Uma resposta perdida de disparo de workflow é reconciliada por sua intenção salva; repetir o comando não dispara uma duplicata. Uma execução nativa com falha permanece marcada como falha. Inspecione-a antes de tentar novamente a execução no GitHub de forma explícita; o Xec observa sua nova tentativa quando a qualificação é retomada.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

As evidências de preparação são mantidas em `.release-artifacts/qualification/<commit>/preparation/`: o arquivo `BUILD.json` do runtime registra a produção, enquanto `PREPARATION.json`, `sdk/` e `sdk-inventory.json` são finalizados somente depois que o Xec sela o lote aceito. `BUILD.json` sozinho não constitui aceitação do consumidor nem autoridade de publicação. O diretório de qualificação mantém `qualification.json` com as evidências de cada estágio, além do `QUALIFICATION.json`, do runtime e dos arquivos do SDK do build independente aceito. Na retomada, os estágios concluídos são reverificados e reutilizados. Um diretório de build parcial não é um recibo concluído. Repetir `--qualify` retoma essa qualificação de runtime; isso não publica os pacotes.

`pnpm exec xec release <version> --status` verifica os arquivos npm aceitos e os recibos de publicação sem executar builds, disparos de workflow nem alterações nos recibos. Ele informa a prontidão para publicação, e não a prontidão para ativação do runtime.

O CI nativo retém os runtimes Linux reais que foram testados. O Xec faz o download deles, verifica sua origem, execução, tentativa, soma de verificação do arquivo e resumo do runtime, e os extrai com o validador de arquivos do Omnitron. Para usar um volume de build externo, coloque o checkout de lançamento, o diretório temporário e os caches do gerenciador de pacotes nesse volume. No Unix, o Xec exige que `.release-artifacts` e seu diretório de versão sejam diretórios reais pertencentes ao operador de lançamento com permissão `0700`. Conclua a partir desse checkout com `origin` apontando para o repositório do projeto.

A preparação de pacotes exercita a CLI e o Netron React juntos, o SDK público completo e o Lumen isoladamente. As verificações de SSR, MCP e navegador do Lumen usam o pacote instalado e suas dependências opcionais. Inspecione `release.json`, os resumos SHA-512 e `NOTES.md` em `.release-artifacts/<version>/<commit>/`.

Publique o lote selado:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

A publicação verifica o inventário de arquivos aceitos, os recibos canônicos de produtor e de aceitação, o commit de origem, a receita, a política e o lockfile de dependências. Aceitação ausente, limpeza incompleta ou evidências alteradas impedem a publicação. Ela não repete builds, verificações de consumidor nem hashing da árvore de runtime; o processo de publicação pode usar uma versão do Node ou um ambiente diferente do produtor registrado.

Somente o publicador gerenciado pode enviar os arquivos selados. O workflow do GitHub baixa as dependências anonimamente e não pode publicar. O operador local precisa do push bem-sucedido de CI de origem para a revisão exata na `main`, mesmo para um lote preparado separadamente.

### Acesso ao registro e recuperação {#browser-approval-for-a-package-batch}

Mantenha o commit de versão original, a tag anotada e o diretório
`.release-artifacts/`. Use `pnpm exec xec release "$VERSION" --status` para decidir o que
resta.

| Observação | Próxima etapa |
| --- | --- |
| `waiting-for-preparation` | Repita o comando `--ship --managed-registry` original no mesmo commit para localizar a solicitação registrada no GitHub. |
| `awaiting-acceptance` | Repita `--prepare` para uma preparação local. O Xec reutiliza os arquivos selados. |
| `prepared` | Use `--finish --managed-registry`. O Xec verifica todo o lote antes de enviar a tag. |
| `partial-publication` | Verifique os recibos de envio originais. Após resolver qualquer incerteza, use `--resume --managed-registry` com a tag remota exata. |
| `registry-receipts-complete` | Verifique `--published`. Recupere o lançamento do GitHub separadamente caso esteja ausente. |

Um envio incerto pode já ter sido concluído com sucesso. Confirme a versão armazenada
com o operador do registro antes de continuar. Mantenha o diário intacto.
Um segundo envio é inseguro como teste.

Para recuperar um lançamento ausente do GitHub, defina `CHECKOUT` para a raiz de um
checkout limpo da tag original com seus arquivos, notas e recibos originais.
O driver atual verifica a tag e os arquivos baixados e pode criar
o lançamento no GitHub. Ele não pode enviar pacotes nem alterar um lançamento existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corrigir um rascunho não enviado {#correct-an-unsubmitted-draft}

Se a qualificação encontrar um defeito após a preparação local, preserve o commit
preparado em um checkout limpo do mesmo repositório com seus arquivos originais.
Faça o commit da correção em `main` e execute
`pnpm exec xec release <version> --supersede <old-checkout>` a partir de `main`.
O Xec verifica os artefatos selados antigos, recusa qualquer diário de publicação ou tag
remota e preserva o objeto anotado em `refs/release-attempts/` antes de
remover a tag local antiga com compare-and-swap. Ele nunca altera uma versão npm
ou referência remota. Em seguida, repita a preparação no novo commit. Um lançamento que
já foi enviado deve retomar seus bytes exatos ou usar uma nova versão.

### Atualizações gerenciadas do controlador {#managed-controller-updates}

O Xec coordena a atualização por meio da API de ciclo de vida existente do Omnitron. O daemon
gerencia verificações de função, pinos imutáveis de runtime, bloqueios de operação, progresso e reversão.
O Xec não interrompe serviços por SSH nem implementa outro proprietário de processo.

A partir do checkout qualificado, prepare os nós remotos registrados selecionados para uma
versão de lançamento publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

A receita importa os runtimes nativos retidos, prepara variantes correspondentes e
retorna o plano durável do Omnitron. Ela não os ativa. Revise esse plano e
seu impacto antes de aplicá-lo (fornecendo `--release <version>` para corresponder ao
plano revisado, além de `--managed-registry` ao extrair de um registro gerenciado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para qualificar uma versão publicada ou buscar um runtime de commit antes do planejamento, use
`pnpm exec xec update qualify <version>` ou `pnpm exec xec update fetch <commit>`.

Uma operação bloqueada ou incerta retém seu recibo e retorna um status de saída
diferente de zero com o motivo do controlador. A incompatibilidade de migração exige uma transição
de banco de dados separada; a receita não ignora essa recusa.

Use `--request-id <uuid>` para reutilizar uma solicitação de planejamento conhecida. Após uma resposta de
ativação perdida, inspecione ou reconcilie esse ID; nunca repita a ativação
às cegas. Um runtime já qualificado de outro construtor pode ser fornecido com
`--runtime <directory>`. `--cli <executable>` seleciona a CLI do controlador de frota.

Para um lote de desenvolvimento local concluído, use o comando nativo local-sync (ou
`local-auto` quando o escopo da stack local não tiver mudado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

A preparação retorna uma revisão da supervisão, do Console e das seleções exatas da stack
local. Aplicar o digest pode reiniciar essas aplicações; revise o escopo
e as limitações de recuperação primeiro. Após uma interrupção, inspecione o status. Se o
candidato já servir o estado revisado, use
`local-sync --review <sha256> --reconcile`; ele observa a aceitação completa sem
reiniciar nada. Solicite a restauração com
`local-sync --review <sha256> --rollback` quando necessário. Uma observação de aceitação
expirada permanece não confirmada e, por si só, não autoriza outra reinicialização. Defina
`OMNITRON_DEV_CACHE` ou use `--cache-dir` para reter compilações verificadas entre lotes.
Status, reconciliação e recuperação reutilizam evidências retidas e não iniciam uma compilação.
Comandos locais de suporte incluem `local-stage` (prepara artefatos candidatos sem
aplicar), `local-cleanup` (`--status` para inspecionar artefatos locais retidos) e
`local-sync --reserve-console` / `--discard-console` para gerenciar reservas de contêiner
do Console.

Para uma transição somente do backend, os comandos separados abaixo preservam o proprietário
de execução. O Xec executa o próprio Node e a CLI do candidato selado para que as verificações de admissão
entendam seus requisitos; `--cli` não pode substituir por uma CLI mais antiga para essas
operações locais de verificação/aplicação:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Esses comandos retêm o proprietário de execução. Uma transição necessária de proprietário, guardian ou esquema
é relatada pelo Omnitron e deve seguir seu próprio plano revisado; ela nunca
é incorporada silenciosamente a uma atualização de backend. Atualizar o contêiner do Console também é
uma operação de serviço separada quando exigida por sua configuração de implantação.

O ensaio de CI executa o lançamento por meio da CLI real do Xec contra um
registro de loopback. Ele cobre publicação parcial, visibilidade atrasada, digests
conflitantes e referências Git exatas. Os testes de qualificação cobrem trabalhos com falha e ignorados,
respostas de envio perdidas, compilações retomadas e evidências incompletas. Os testes de atualização
verificam que o planejamento não pode ativar um backend e que a ativação incerta não
é repetida.

## Relatar um problema {#report-a-problem}

Inclua as versões dos pacotes, a versão do Node.js, o sistema operacional, o comportamento
esperado, o comportamento observado e uma reprodução mínima em uma
[issue do código-fonte](https://github.com/omnitron-dev/omni/issues/new).
Relate problemas de documentação no
[repositório do site](https://github.com/omnitron-dev/website/issues/new).
Para relatórios de segurança, siga a [política de segurança](./security.md).

As contribuições usam a licença MIT do projeto.
