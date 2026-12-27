---
sidebar_position: 1
id: "pt-br/community/contributing"
slug: "/pt-br/docs/community/contributing"
title: "Como contribuir"
description: "Configure o repositório de código-fonte ou de documentação e verifique uma alteração específica."
locale: "pt-br"
canonicalId: "community/contributing"
canonicalSha256: "2bb8ee6922de33de"
---

# Como contribuir {#contributing}

A Omnitron mantém dois repositórios públicos:

| Repositório | Conteúdo |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacotes, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este site de documentação |

Cada repositório tem seu próprio manifesto de pacote e lockfile. Escolha os locais
deles de forma independente. As verificações de código-fonte da documentação recebem o caminho para um
checkout do Omni obtido separadamente como argumento explícito; o site não o descobre a partir de um
diretório pai. Substitua os caminhos absolutos de exemplo abaixo pelos seus próprios caminhos.

## Trabalhe no runtime {#work-on-the-runtime}

Use os [requisitos do runtime](../getting-started/installation.md#prerequisites) para os pacotes que você compilar e a versão do pnpm declarada no `package.json` do workspace.
O Docker é necessário para testes que usam serviços externos. [Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de instalar. O projeto roteia pacotes da plataforma e dependências de terceiros pelo registro da Omnitron. Instalações comuns não exigem conta.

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

O comando `pnpm -F @omnitron-dev/omnitron typecheck` da Omnitron verifica a implementação
em Node.js e todos os testes de servidor. `typecheck:tests` executa esta última verificação
por conta própria. As fixtures de servidor mantêm as configurações estritas do backend, com a
resolução de módulos usada pelo Vitest. `pnpm -F @omnitron/console typecheck` verifica
a implementação de navegador e todos os testes do Console em relação aos mesmos contratos do Prism e
de navegador. Esses comandos são executados na tarefa de typecheck de CI do workspace.
Um teste que executa com sucesso também deve satisfazer seus tipos públicos atuais;
não oculte campos de fixture obsoletos nem evidências ausentes por trás de casts.

Passe os caminhos de teste diretamente aos scripts do pnpm, por exemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

O comando `pnpm test` na raiz executa a suíte do workspace. `pnpm test:ci` inicia um projeto
Compose dedicado, executa essa suíte e remove seus recursos de teste em caso de sucesso ou
falha. A CI executa a suíte completa além de portões focados em release e
segurança; um portão focado aprovado não substitui a execução completa. Para testes locais
repetidos, use `pnpm test:up` e `pnpm test:down`. Suítes baseadas em Redis também
usam infraestrutura de teste real na CI. `USE_MOCK_REDIS=true` é um modo explícito apenas
para testes unitários; um Redis indisponível não o seleciona silenciosamente. Leia
[Testes](../testing/index.md) para entender as distinções entre testes unitários,
de integração e entre runtimes.

## Atualize dependências em conjunto {#update-dependencies-together}

Atualize os manifestos e o lockfile em um checkout isolado e, em seguida, compile e teste
antes de alterar uma implantação em execução. Use a versão do gerenciador de pacotes fixada no
`package.json`; uma versão mais antiga do pnpm não consegue ler todos os lockfiles produzidos pelo pnpm 12.
O workspace mantém regras de resolução, patches e permissões explícitas de scripts de ciclo de vida
em `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revise migrações de versão principal e intervalos de peer dependencies. Uma sobrescrita de segurança transitiva
entre versões principais exige verificações de compatibilidade para a API consumidora real;
alterar apenas a sua resolução não garante compatibilidade. Mantenha as verificações da cadeia de suprimentos
do gerenciador de pacotes e revise exceções específicas de versão. Execute verificações para os
caminhos afetados de runtime, navegador e CLI.

O workspace usa o layout hoisted do pnpm declarado em `pnpm-workspace.yaml`.
Ele habilita pacotes padrão com `bundledDependencies` para o toolchain de extração da KB:
o `ts-morph` e sua árvore de dependências são empacotados a partir do lockfile testado. Isso mantém
a implementação corrigida do glob no pacote publicado. Consumidores escolhem seu
próprio layout de instalação e não precisam das sobrescritas do workspace da Omnitron. Reinstale
com `pnpm install --frozen-lockfile` ao alterar o layout do workspace; uma configuração local
do gerenciador de pacotes não deve sobrescrever o layout rastreado.

O workspace instala o compilador nativo TypeScript 7 como `@typescript/native`
e a Compiler API compatível atual como `typescript` por meio do
alias npm `@typescript/typescript6`. `tsc` usa o compilador nativo; ESLint e
ferramentas baseadas em API usam o pacote de compatibilidade. Ambos são ferramentas de desenvolvimento,
não requisitos de runtime para aplicações.

`pnpm check:packages` empacota cada workspace público e verifica se todas as
exportações declaradas, tipos e pontos de entrada de comando existem no arquivo empacotado. A CI o executa após
a compilação. Adicione `--install-consumer /absolute/new/directory` para testar os pacotes
em três instalações independentes. O runtime da CLI e o Lumen usam `npm install` comum.
O SDK completo é instalado a partir de um lockfile novo com `npm ci`.
Cada instalação verifica os pacotes e audita suas dependências de produção.
A preparação de release exige essa auditoria e as verificações públicas de runtime, incluindo
extração de TypeScript e uma escrita/leitura de journal SQLite. Uma auditoria indisponível ou uma
vulnerabilidade relatada faz a preparação falhar; uma auditoria limpa do workspace não substitui
essa verificação do consumidor.

Quando uma biblioteca incorpora uma dependência de desenvolvimento, liste seu nome exato em
`package.json#tsup.noExternal` e use essa lista no build do tsup. A verificação de código-fonte
aceita essa entrada de build; a verificação de pacote rejeita uma importação JavaScript ou
declaração de tipo que ainda exigiria o pacote na máquina do consumidor.

O Netron React fornece declarações ESM e CommonJS. O pacote de
testes usa o suporte nativo `require(esm)` do Node.js 22.12+ para suas condições de entrada
CommonJS. Valide
aplicações consumidoras com os mesmos artefatos de pacote e garanta que o Titan
seja resolvido para uma única instância por aplicação. Preserve o lockfile anterior,
os artefatos e o snapshot de estado para rollback. Um experimento imutável que fixa
um runtime mais antigo precisa de um registro separado para um ambiente atualizado;
substituir seus hashes gravados altera o experimento em vez de reproduzi-lo.

O workspace da Omnitron fixa o Xec em seu manifesto raiz. Os manifestos dos pacotes e o lockfile commitado identificam cada dependência e sua integridade. A configuração do workspace declara sobrescritas e patches. Verifique a release marcada ao reproduzir compilações mais antigas, incluindo quaisquer arquivos registrados em `vendor/`. Execute as verificações de dependências e de consumidor de pacotes
ao atualizar essas entradas; não adicione um segundo transporte SSH à Omnitron.

Desde o Omnitron 0.4.13, a recuperação de backups exige o contrato de
propriedade de execução do Xec Core 0.13.2. A preparação de release verifica tanto a dependência
declarada da aplicação quanto o pacote instalado antes de alterar versões ou
iniciar uma compilação. Compilações locais isoladas repetem essa verificação após uma instalação congelada.
Ao atualizar esse contrato, publique o pacote Xec necessário e atualize o
lockfile antes da preparação; um contrato ausente falha explicitamente. Arquivos selados existentes ainda podem ser inspecionados ou publicados
sem recompilá-los. O driver do repositório continua sendo a CLI publicada fixada;
um binário local do Xec não substitui um contrato de runtime publicado obrigatório.

Um consumidor que desenvolve usando o código-fonte da Omnitron pode usar dependências
`link:` relativas em um único checkout. Mantenha seus manifestos e sobrescritas do workspace em
concordância. O construtor de release reproduz esse layout com clones Git limpos e
verifica se cada link de framework aponta para o clone selecionado. Lockfiles do pnpm 12
contêm documentos YAML separados para pacotes de ferramentas e de aplicação;
as ferramentas de release leem o grafo de importadores de aplicação entre esses documentos.

## Trabalhe na documentação {#work-on-the-documentation}

Clone o site em um diretório à sua escolha. Não é necessário um checkout do Omni
para instalar, visualizar ou compilar o site com seu renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

O servidor de desenvolvimento imprime sua URL local. Execute as seguintes verificações a partir da
raiz do repositório do site antes de enviar uma alteração:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

O build de produção rejeita links de página e âncoras quebrados. Teste a busca
em um build de produção com `pnpm serve`; o índice de busca local é
gerado durante o build.

As verificações de inventário de código-fonte exigem ainda a revisão do código-fonte do Omni registrada em
`src/data/api-index.json`. Para uma alteração apenas de texto, os comandos a seguir criam
um checkout de código-fonte separado nessa revisão. Execute-os a partir da raiz do site e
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
Para um checkout de código-fonte existente, defina `OMNI_SOURCE_DIR` com seu caminho absoluto e
verifique seu commit com `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de executar
`pnpm check:source "$OMNI_SOURCE_DIR"` na raiz do site.

Essas verificações comparam inventários, comandos da CLI, subcaminhos de pacotes, valores padrão,
nomes de serviços e cobertura do catálogo com o código-fonte. Elas também verificam o índice da API
gerado em relação ao commit exato desse checkout. Elas não garantem que todos os
exemplos da documentação funcionem; execute os exemplos que você alterar.

Ao documentar APIs públicas mais novas, defina `OMNI_SOURCE_DIR` para o checkout limpo e commitado
da plataforma que contém essas alterações. Na raiz do site, execute
`pnpm docs:api "$OMNI_SOURCE_DIR"` e revise o índice gerado junto com as alterações
do guia. Envie esse commit exato do Omni antes de enviar o site: a CI faz o checkout dele
antes de verificar a documentação,
e os links de declaração apontam para ele. Uma revisão de código-fonte não publicada falha no
checkout com `upload-pack: not our ref`; envie o código-fonte revisado e execute novamente
a verificação sem alterar a fixação. O renderizador do site e os exemplos ao vivo ainda
usam as versões publicadas do Lumen e do Prism no lockfile do site.

## Escreva uma página útil {#write-a-useful-page}

Apresente o resultado e os pré-requisitos primeiro. Use nomes de arquivo completos para
exemplos executáveis e rotule trechos como trechos. Explique valores padrão de
configuração, erros, comportamento de ciclo de vida e a próxima etapa operacional quando
afetarem o leitor.

- Use capitalização de frase (sentence case), linguagens de código explícitas e links relativos.
- Mantenha referências a terceiros relevantes para dependências ou integrações reais.
- Use nomes de exemplo neutros e domínios de exemplo reservados.
- Crie links para caminhos públicos de código-fonte que um checkout novo consiga resolver.
- Marque propostas como **Design RFC** e diferencie-as de APIs já lançadas.
- Adicione a página em `src/data/sidebars.json` para que os leitores possam descobri-la.

## Altere o código {#change-the-code}

Siga as convenções existentes do pacote e as instruções do repositório. Durante
uma refatoração, remova implementações superadas, aliases e seus chamadores na
mesma alteração. Atualize exportações públicas, testes e documentação em conjunto e
documente a migração quando o contrato público mudar. Para uma correção de bug, adicione um
teste de regressão que exercite o comportamento que falhou.

Mantenha importações apenas de tipo explícitas e use extensões `.js` para importações
ESM relativas. Use a configuração de lint e formatação do repositório.

## Envie uma alteração {#submit-a-change}

Abra um pull request focado no repositório que você alterou. Descreva o
problema, o comportamento resultante e as verificações que você realmente executou. Vincule um
PR de documentação relacionado quando o código e o manual precisarem mudar juntos.

Use um título descritivo no padrão conventional commit, como
`fix(titan-cache): invalidate tagged entries` ou
`docs(netron): explain HTTP startup`.

## Processo de lançamento {#release-process}

O repositório usa o Xec como motor de scripts. Execute as receitas versionadas por meio da CLI fixada instalada pelo comando `pnpm install --frozen-lockfile`; `pnpm release` é o mesmo ponto de entrada que `pnpm exec xec release`. Nenhuma configuração temporária de publicação ou ajuste pessoal de shell é necessário.

As implementações ficam em `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` e `update`. Elas registram suas opções, argumentos e subcomandos de atualização diretamente no Xec; não há um segundo analisador de argumentos nem script alternativo de lançamento. Use `pnpm exec xec release --help`, `pnpm exec xec update --help` ou o `--help` de um subcomando específico. Opções desconhecidas, argumentos extras e operações de lançamento conflitantes falham antes da execução da ação.

A partir de uma branch `main` limpa, escolha uma `VERSION` estável ainda não utilizada e registre as alterações sob `## [Unreleased]` em `CHANGELOG.md`. Inspecione o inventário de pacotes e o plano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

A simulação (dry run) verifica a disponibilidade remota da tag e dos pacotes sem reservar a versão. Para um lançamento completo, o publicador designado executa o próximo comando no host do operador. **Isso envia o código-fonte e uma tag, publica os pacotes e cria o lançamento no GitHub.** Os serviços em execução permanecem intactos.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita a preparação em Linux via GitHub e espera pela conclusão das etapas obrigatórias de CI do código-fonte no commit exato. O Xec verifica o lote selado e a tag antes que o publicador local possa fazer o envio. O recibo final `complete: true` é emitido após as verificações de arquivo, versão, revisão Git e notas de lançamento. `--published` compara os metadados do registro público com a tag do GitHub e o inventário de forma independente dos arquivos locais.

### Preparar localmente {#prepare-a-release-locally}

Para fazer uma preparação local separada e publicar posteriormente, comece com o commit exato do código-fonte.

```sh
pnpm exec xec release <version> --prepare
```

Esse comando confirma versões públicas sincronizadas, compila e verifica os pacotes compactados em uma exportação isolada do código-fonte e cria uma tag anotada local após a aceitação de consumo. A publicação utiliza esses pacotes aceitos. A comparação independente de builds, a CI e a transição/reversão nativa pertencem à qualificação de runtime separada descrita abaixo; a publicação no npm não exige essa qualificação nem ativa uma instalação.

O produtor compila e congela seu runtime uma única vez. O Xec empacota cada pacote público uma vez, adiciona a proveniência exata do código-fonte, valida o resultado e retém o lote imutável antes da aceitação de consumo. As verificações de consumo leem exatamente esses mesmos bytes de arquivo; elas nunca geram um pacote substituto. Esse contrato exige o Xec Ops publicado. Para o Omnitron 0.4.41, o workspace e a CLI fixam pacotes Xec compatíveis em `^0.13.10`. Mantenha o lockfile versionado.

Se a aceitação falhar, repita `--prepare` a partir do mesmo commit limpo e das mesmas entradas. O Xec verifica `producer.json` e todos os arquivos compactados e, em seguida, executa a aceitação em um snapshot limpo contendo apenas o código-fonte. Ele instala as ferramentas de verificação, mas não recompila o produtor. O `release.json` final só é gravado após o sucesso da aceitação e da limpeza. Uma entrada alterada ou um arquivo corrompido resulta em uma recusa explícita, e não em uma falha de cache que inicia outra compilação silenciosamente.

A qualificação de runtime verifica a primeira compilação aceita e executa mais uma compilação a partir de um checkout limpo e de uma instalação congelada. A preparação e a qualificação de runtime usam, portanto, duas compilações limpas independentes no total. Ambas usam o mesmo commit, versão do Node, plataforma, arquitetura, versão fixada do pnpm e política de build, com as leituras do cache de compilação desativadas. O ambiente é explicitamente substituído em vez de sobreposto: as configurações necessárias de sistema/ferramenta/cache e as entradas públicas do Vite são selecionadas; a autoridade do daemon e as credenciais ambientes do Turbo são excluídas. Os recibos vinculam os resumos criptográficos (digests) de ambiente e configuração, o lockfile congelado e o fechamento de drivers do Xec instalados sem registrar valores de credenciais. `NODE_OPTIONS` pode definir limites de recursos e diagnóstico, mas não pode injetar carregadores externos no produtor. Ambos os produtores executam compilações de dependências pendentes sob a política do pnpm versionada sem restaurar caches de efeitos colaterais nativos. O runtime selado, o Console e os arquivos de pacote normalizados devem coincidir. Evidências de preparação ausentes, alteradas ou incompatíveis interrompem a qualificação.
As tarefas de CI e nativas ainda realizam suas próprias compilações específicas para cada alvo. A verificação isolada `pnpm check:reproducibility` executa duas compilações limpas quando nenhuma preparação é fornecida.

Em cada compilação do workspace, `pnpm build` solicita `build` e `build:titan` em um único grafo do Turbo, de modo que os pré-requisitos compartilhados são executados uma única vez enquanto a ordenação declarada continua garantida. A tarefa completa de testes do workspace conclui essa compilação antes de executar `pnpm test:ci --only` com `TURBO_FORCE=true`: cada teste normal de pacote é executado sem restaurar resultados em cache, e seus pré-requisitos de build já estão presentes. O comando comum de desenvolvimento `pnpm test:ci` continua compilando os pré-requisitos. Essas alterações eliminam trabalho duplicado; o tempo total do lançamento depende da conclusão das execuções locais e remotas.

A tarefa de reprodutibilidade na CI instala esse mesmo workspace congelado antes de executar `pnpm check:reproducibility`, que invoca o motor Xec fixado. Um runner limpo não depende de um Xec instalado globalmente nem da saída de compilação de outra tarefa.

Execute a qualificação de runtime para a transição de uma instalação gerenciada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envia apenas a branch exata do código-fonte para a CI; omita essa opção quando a publicação Git for tratada separadamente. A comparação independente de builds, a CI e a transição/reversão nativa são executadas em paralelo. `.xec/release-policy.mjs` seleciona o executor de CI e as versões exatas do Node. Este repositório usa GitHub Actions; a implantação da aplicação não exige o GitHub.

A qualificação vincula cada resultado ao commit candidato, ao backend anterior, à política e à versão do Node de compilação. Ela exige todas as tarefas de CI configuradas, além de transição e reversão nativas em cada versão do Node configurada. Essas verificações aprovam as atualizações de runtime; a aceitação no npm por si só não as substitui. Uma resposta perdida de disparo de workflow é reconciliada pela intenção salva; repetir o comando não dispara uma execução duplicada. Uma execução nativa com falha permanece marcada como falha. Inspecione-a antes de tentar novamente a execução no GitHub de forma explícita; o Xec observa a nova tentativa quando a qualificação é retomada.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

As evidências da preparação são mantidas em `.release-artifacts/qualification/<commit>/preparation/`: o arquivo `BUILD.json` do runtime registra a produção, enquanto `PREPARATION.json`, `sdk/` e `sdk-inventory.json` são finalizados apenas após o Xec selar o lote aceito. O `BUILD.json` sozinho não constitui aceitação de consumo nem autoridade de publicação. O diretório de qualificação mantém `qualification.json` com as evidências de cada estágio, além do `QUALIFICATION.json`, do runtime e dos arquivos do SDK da compilação independente aceita. Ao retomar, os estágios concluídos são verificados novamente e reutilizados. Um diretório de compilação parcial não é um recibo concluído. Repetir `--qualify` retoma essa qualificação de runtime; isso não publica os pacotes.

`pnpm exec xec release <version> --status` verifica os arquivos npm aceitos e os recibos de publicação sem executar compilações, disparos de workflow ou alterações nos recibos. Ele informa a prontidão para publicação, e não a prontidão para ativação do runtime.

A CI nativa retém os runtimes Linux efetivamente testados. O Xec faz o download deles, verifica sua origem, execução, tentativa, checksum do arquivo e resumo criptográfico (digest) do runtime, e os extrai com o validador de arquivos do Omnitron. Para usar um volume de compilação externo, coloque o checkout de lançamento, o diretório temporário e os caches do gerenciador de pacotes nesse volume. No Unix, o Xec exige que `.release-artifacts` e seu diretório de versão sejam diretórios reais pertencentes ao operador de lançamento com permissão `0700`. Conclua a partir desse checkout com `origin` apontando para o repositório do projeto.

A preparação de pacotes exercita a CLI e o Netron React em conjunto, o SDK público completo e o Lumen de forma independente. As verificações de SSR, MCP e navegador do Lumen usam o pacote instalado e suas dependências opcionais. Inspecione `release.json`, os digests SHA-512 e `NOTES.md` em `.release-artifacts/<version>/<commit>/`.

Publique o lote selado:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

A publicação verifica o inventário de pacotes aceito, os recibos canônicos de produtor e aceitação, o commit de origem, a receita, a política e o lockfile de dependências. Aceitação ausente, limpeza incompleta ou evidência alterada impedem a publicação. Ela não repete compilações, verificações de consumo nem o cálculo de hash da árvore de runtime; o processo de publicação pode usar uma versão do Node ou um ambiente diferente do produtor registrado.

Apenas o publicador gerenciado pode enviar os pacotes selados. O workflow do GitHub baixa as dependências anonimamente e não pode publicar. O operador local precisa do push bem-sucedido na CI do código-fonte para a revisão exata em `main`, mesmo para um lote preparado separadamente.

### Acesso ao registro e recuperação {#browser-approval-for-a-package-batch}

Mantenha o commit de versão original, a tag anotada e o diretório
`.release-artifacts/`. Use `pnpm exec xec release "$VERSION" --status` para
decidir o que falta fazer.

| Observação | Próximo passo |
| --- | --- |
| `waiting-for-preparation` | Repita o comando `--ship --managed-registry` original no mesmo commit para localizar a solicitação registrada no GitHub. |
| `awaiting-acceptance` | Repita `--prepare` para uma preparação local. O Xec reutiliza os arquivos selados. |
| `prepared` | Use `--finish --managed-registry`. O Xec verifica todo o lote antes de enviar a tag. |
| `partial-publication` | Verifique os recibos de envio originais. Após resolver qualquer incerteza, use `--resume --managed-registry` com a tag remota exata. |
| `registry-receipts-complete` | Verifique `--published`. Recupere a release do GitHub separadamente caso ela esteja ausente. |

Um envio incerto pode já ter sido concluído com sucesso. Confirme a versão
armazenada com o operador do registro antes de continuar. Mantenha o diário
intacto. Um segundo envio não é seguro como teste.

Para recuperar uma release do GitHub ausente, defina `CHECKOUT` como a raiz de
um checkout limpo da tag original com seus arquivos, notas e recibos originais.
O driver atual verifica a tag e os arquivos baixados e pode criar a release no
GitHub. Ele não pode enviar pacotes nem alterar uma release existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corrigir um rascunho não enviado {#correct-an-unsubmitted-draft}

Se a qualificação encontrar um defeito após a preparação local, preserve o
commit preparado em um checkout limpo do mesmo repositório com seus arquivos
originais. Faça o commit da correção em `main` e, em seguida, execute
`pnpm exec xec release <version> --supersede <old-checkout>` a partir de `main`.
O Xec verifica os artefatos selados antigos, recusa qualquer diário de
publicação ou tag remota e preserva o objeto anotado em
`refs/release-attempts/` antes de remover a tag local antiga com
compare-and-swap. Ele nunca altera uma versão npm nem uma referência remota.
Em seguida, repita a preparação no novo commit. Uma release que já foi enviada
deve retomar seus bytes exatos ou usar uma nova versão.

### Atualizações gerenciadas do controlador {#managed-controller-updates}

O Xec coordena a atualização por meio da API de ciclo de vida existente do
Omnitron. O daemon é responsável pelas verificações de função, pinos imutáveis
de runtime, bloqueios de operação, progresso e rollback. O Xec não interrompe
serviços via SSH nem implementa outro proprietário de processo.

A partir do checkout qualificado, prepare os nós remotos registrados selecionados:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

A receita importa os runtimes nativos retidos, prepara as variantes
correspondentes e retorna o plano durável do Omnitron. Ela não os ativa. Revise
esse plano e seu impacto antes de aplicá-lo:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Uma operação bloqueada ou incerta retém seu recibo e retorna um status de saída
diferente de zero com o motivo do controlador. A incompatibilidade de migração
exige uma transição de banco de dados separada; a receita não contorna essa
recusa.

Use `--request-id <uuid>` para reutilizar uma solicitação de planejamento
conhecida. Após uma resposta de ativação perdida, inspecione ou reconcilie esse
ID; nunca repita a ativação às cegas. Um runtime já qualificado de outro
builder pode ser fornecido com `--runtime <directory>`. `--cli <executable>`
seleciona a CLI do controlador da frota.

Para um lote concluído de desenvolvimento local, use o comando nativo
local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

A preparação retorna uma revisão da supervisão, do Console e das seleções
exatas da stack local. Aplicar o digest pode reiniciar essas aplicações; revise
primeiro o escopo e as limitações de recuperação. Após uma interrupção,
inspecione o status. Se o candidato já estiver servindo o estado revisado, use
`local-sync --review <sha256> --reconcile`; ele observa a aceitação completa sem
reiniciar nada. Solicite a restauração com
`local-sync --review <sha256> --rollback` quando necessário. Uma observação de
aceitação expirada permanece não confirmada e, por si só, não autoriza outra
reinicialização. Defina `OMNITRON_DEV_CACHE` ou use `--cache-dir` para reter
builds verificados entre os lotes. Status, reconciliação e recuperação
reutilizam evidências retidas e não iniciam um build.

Para uma transição apenas do backend, os comandos separados abaixo preservam o
proprietário de execução. O Xec executa o Node e a CLI do próprio candidato
selado para que as verificações de admissão compreendam seus requisitos; `--cli`
não pode substituir uma CLI mais antiga para essas operações locais de
verificação/aplicação:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Esses comandos mantêm o proprietário de execução. Uma transição necessária de
proprietário, guardião ou esquema é relatada pelo Omnitron e deve seguir seu
próprio plano revisado; ela nunca é incorporada silenciosamente a uma atualização
do backend. Atualizar o contêiner do Console também é uma operação de serviço
separada quando exigido pela sua configuração de implantação.

O ensaio de CI executa a release por meio da CLI real do Xec contra um registro
de loopback. Ele cobre publicação parcial, visibilidade atrasada, digests
conflitantes e refs Git exatas. Os testes de qualificação cobrem tarefas que
falharam ou foram ignoradas, respostas de despacho perdidas, builds retomados e
evidências incompletas. Os testes de atualização verificam que o planejamento não
pode ativar um backend e que uma ativação incerta não é repetida.

## Relatar um problema {#report-a-problem}

Inclua as versões dos pacotes, a versão do Node.js, o sistema operacional, o
comportamento esperado, o comportamento observado e uma reprodução mínima em uma
[issue do código-fonte](https://github.com/omnitron-dev/omni/issues/new).
Relate problemas de documentação no
[repositório do website](https://github.com/omnitron-dev/website/issues/new).
Para relatos de segurança, siga a [política de segurança](./security.md).

As contribuições usam a licença MIT do projeto.
