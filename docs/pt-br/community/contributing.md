---
sidebar_position: 1
id: "pt-br/community/contributing"
slug: "/pt-br/docs/community/contributing"
title: "Como contribuir"
description: "Configure o repositório de código-fonte ou de documentação e verifique uma alteração pontual."
locale: "pt-br"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Como contribuir {#contributing}

A Omnitron mantém dois repositórios públicos:

| Repositório | Conteúdo |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacotes, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Este site de documentação |

Cada repositório possui seu próprio manifesto de pacotes e lockfile. Escolha suas localizações de forma independente. As verificações de código-fonte da documentação recebem o caminho para um checkout separado do Omni como argumento explícito; o website não o descobre a partir de um diretório pai. Substitua os caminhos absolutos de exemplo abaixo pelos seus próprios caminhos.

## Trabalhe no runtime {#work-on-the-runtime}

Use os [requisitos de runtime](../getting-started/installation.md#prerequisites) para os pacotes que você compilar e a versão do pnpm declarada no `package.json` do workspace.
O Docker é necessário para testes que utilizam serviços externos. [Verifique o acesso aos pacotes](../getting-started/package-registry.md#access) antes de instalar. O projeto roteia pacotes da plataforma e dependências de terceiros pelo registro da Omnitron. Instalações comuns não exigem conta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Execute as verificações de pacote relevantes antes das verificações amplas do workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

O comando `pnpm -F @omnitron-dev/omnitron typecheck` da Omnitron verifica a implementação em Node.js e todos os testes de servidor. `typecheck:tests` executa essa última verificação de forma isolada. As fixtures de servidor mantêm as configurações estritas do backend, com a resolução de módulos usada pelo Vitest. `pnpm -F @omnitron/console typecheck` verifica a implementação de navegador e todos os testes do Console em relação aos mesmos contratos do Prism e de navegador. Esses comandos são executados no job de typecheck de CI do workspace.
Um teste executado com sucesso também deve atender aos seus tipos públicos atuais; não oculte campos de fixture obsoletos nem evidências ausentes por meio de casts.

Passe caminhos de teste diretamente para os scripts do pnpm, por exemplo:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

O `pnpm test` na raiz executa a suíte do workspace. `pnpm test:ci` inicia um projeto Compose dedicado, executa essa suíte e remove os recursos de teste em caso de sucesso ou falha. A CI executa a suíte completa além de gates direcionados de release e segurança; um gate direcionado aprovado não substitui a execução completa. Para testes locais repetidos, use `pnpm test:up` e `pnpm test:down`. As suítes baseadas em Redis também utilizam infraestrutura de teste real na CI. `USE_MOCK_REDIS=true` é um modo explícito exclusivo para testes unitários; um Redis indisponível não o seleciona silenciosamente. Leia [Testes](../testing/index.md) para entender as distinções entre testes unitários, de integração e cross-runtime.

## Atualize dependências em conjunto {#update-dependencies-together}

Atualize os manifestos e o lockfile em um checkout isolado e, em seguida, compile e teste antes de alterar uma implantação em execução. Use a versão do gerenciador de pacotes fixada em `package.json`; uma versão mais antiga do pnpm não consegue ler todos os lockfiles produzidos pelo pnpm 12.
O workspace mantém regras de resolução, patches e permissões explícitas de scripts de ciclo de vida em `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Revise migrações de versão major e intervalos de peer dependencies. Um override de segurança transitivo entre versões major exige verificações de compatibilidade para a API consumidora real; alterar apenas sua resolução não garante compatibilidade. Mantenha as verificações de cadeia de suprimentos do gerenciador de pacotes e revise exceções específicas por versão. Execute verificações para os caminhos afetados do runtime, navegador e CLI.

O workspace usa o layout hoisted do pnpm declarado em `pnpm-workspace.yaml` (fixando o pnpm `12.31.0` em `package.json`, com `workspaces` e `overrides` na raiz para compatibilidade opcional com o Bun).
Ele habilita pacotes `bundledDependencies` padrão para a cadeia de ferramentas de extração de KB: `ts-morph` e sua árvore de dependências são empacotados a partir do lockfile testado. Isso mantém a implementação corrigida de glob no pacote publicado. Consumidores escolhem seu próprio layout de instalação e não precisam dos overrides de workspace da Omnitron. Reinstale com `pnpm install --frozen-lockfile` ao alterar o layout do workspace; uma configuração local do gerenciador de pacotes não deve sobrescrever o layout rastreado.

O workspace instala o compilador nativo TypeScript 7 como `@typescript/native` e a Compiler API compatível atual como `typescript` por meio do alias npm `@typescript/typescript6`. `tsc` usa o compilador nativo; ESLint e ferramentas baseadas na API usam o pacote de compatibilidade. Ambos são ferramentas de desenvolvimento, não requisitos de runtime para aplicações.

`pnpm check:packages` empacota cada workspace público e verifica se todas as exportações declaradas, tipos, source maps autocontidos e pontos de entrada de comando existem no arquivo empacotado (`pnpm exec xec check-packages --archives <inventory.json>` valida um inventário de release já empacotado sem reempacotar). A CI executa esse comando após a compilação. Adicione `--install-consumer /absolute/new/directory` para testar os arquivos em três instalações independentes. O runtime da CLI e o Lumen usam cada um o `npm install` comum. O SDK completo é instalado a partir de um lockfile novo com `npm ci`.
Cada instalação verifica os arquivos e audita suas dependências de produção.
A preparação de release exige essa auditoria e as verificações públicas de runtime, incluindo extração de TypeScript e uma escrita/leitura de journal SQLite. Uma auditoria indisponível ou uma vulnerabilidade reportada reprova a preparação; uma auditoria limpa do workspace não substitui essa verificação de consumidor.

Quando uma biblioteca incorpora uma dependência de desenvolvimento, liste seu nome exato em `package.json#tsup.noExternal` e use essa lista na compilação com tsup. A verificação de código-fonte aceita essa entrada de compilação; a verificação de arquivo empacotado rejeita qualquer importação JavaScript ou declaração de tipo que ainda exija o pacote na máquina de um consumidor.

O Netron React fornece declarações tanto para ESM quanto para CommonJS. O pacote de testes usa o suporte nativo `require(esm)` do Node.js 22.12+ para suas condições de entrada CommonJS. Valide aplicações consumidoras com os mesmos artefatos de pacote e garanta que o Titan seja resolvido para uma única instância por aplicação. Preserve o lockfile anterior, os artefatos e o snapshot de estado para rollback. Um experimento imutável que fixa um runtime mais antigo precisa de um registro separado para um ambiente atualizado; substituir seus hashes gravados altera o experimento em vez de reproduzi-lo.

O workspace da Omnitron fixa o Xec em seu manifesto raiz. Os manifestos de pacotes e o lockfile versionado identificam cada dependência e sua integridade. A configuração do workspace declara overrides e patches. Confira o release marcado por tag ao reproduzir compilações mais antigas, incluindo quaisquer arquivos registrados em `vendor/`. Execute as verificações de dependências e de consumidor de pacotes ao atualizar essas entradas; não adicione um segundo transporte SSH à Omnitron.

Desde a Omnitron 0.4.13, a recuperação de backup exige o contrato de ownership de execução do Xec Core 0.13.2. A preparação de release verifica tanto a dependência de aplicação declarada quanto o pacote instalado antes de alterar versões ou iniciar uma compilação. Compilações locais isoladas repetem essa verificação após a instalação congelada.
Ao atualizar esse contrato, publique o pacote Xec necessário e atualize o lockfile antes da preparação; um contrato ausente falha explicitamente. Arquivos selados existentes ainda podem ser inspecionados ou publicados sem recompilá-los. O driver do repositório continua sendo a CLI publicada e fixada; um binário Xec compilado localmente não substitui um contrato de runtime publicado obrigatório.

Um consumidor que desenvolve usando o código-fonte da Omnitron pode usar dependências `link:` relativas para um mesmo checkout. Mantenha seus manifestos e overrides de workspace em conformidade. O construtor de releases reproduz esse layout com clones Git limpos e verifica se cada link de framework resolve para dentro do clone selecionado. Lockfiles do pnpm 12 contêm documentos YAML separados para pacotes de ferramentas e de aplicação; as ferramentas de release leem o grafo de importadores da aplicação através desses documentos.

## Trabalhe na documentação {#work-on-the-documentation}

Clone o website em um diretório à sua escolha. Não é necessário um checkout do Omni para instalar, pré-visualizar ou compilar o site com seu renderizador publicado:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

O servidor de desenvolvimento exibe sua URL local. Execute as verificações a seguir a partir da raiz do repositório do website antes de enviar uma alteração:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

A compilação de produção rejeita links de página e âncoras quebrados. Teste a pesquisa em uma compilação de produção com `pnpm serve`; o índice de pesquisa local é gerado durante a compilação.

As verificações de inventário de código-fonte exigem adicionalmente a revisão do código-fonte do Omni registrada em `src/data/api-index.json`. Para uma alteração apenas de texto, os comandos a seguir criam um checkout separado do código-fonte nessa revisão. Execute-os na raiz do website e escolha um destino não utilizado para `OMNI_SOURCE_DIR`; ele não precisa compartilhar um diretório pai com o website:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Essas verificações de inventário não exigem instalar nem compilar o runtime do Omni.
Para um checkout de código-fonte existente, defina `OMNI_SOURCE_DIR` como seu caminho absoluto e verifique seu commit com `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` antes de executar `pnpm check:source "$OMNI_SOURCE_DIR"` a partir da raiz do website.

Essas verificações comparam inventários, comandos da CLI, subcaminhos de pacotes, padrões, nomes de serviço e cobertura de catálogo com o código-fonte. Elas também verificam o índice de API gerado em relação ao commit exato desse checkout. Elas não garantem que todos os exemplos da documentação sejam executados com sucesso; execute os exemplos que você alterar.

Ao documentar APIs públicas mais recentes, defina `OMNI_SOURCE_DIR` para o checkout limpo e com commits da plataforma contendo essas alterações. Na raiz do website, execute `pnpm docs:api "$OMNI_SOURCE_DIR"` e revise o índice gerado junto com as alterações do guia. Envie esse commit exato do Omni por push antes de enviar o website: a CI faz checkout dele antes de verificar a documentação, e os links de declaração apontam para ele. Uma revisão de código-fonte não publicada falha no checkout com `upload-pack: not our ref`; envie o código-fonte revisado por push e execute a verificação novamente sem alterar a versão fixada. O renderizador do site e os exemplos ao vivo continuam usando as versões publicadas do Lumen e do Prism no lockfile do website.

## Elabore uma página útil {#write-a-useful-page}

Apresente primeiro o resultado esperado e os pré-requisitos. Use nomes de arquivo completos para exemplos executáveis e identifique trechos parciais como excertos. Explique valores padrão de configuração, erros, comportamento de ciclo de vida e a próxima etapa operacional sempre que afetarem quem lê.

- Use capitalização de frase, linguagens de código explícitas e links relativos.
- Mantenha referências a terceiros relevantes para dependências ou integrações reais.
- Use nomes de exemplo neutros e domínios de exemplo reservados.
- Crie links para caminhos de código-fonte públicos que um checkout novo consiga resolver.
- Marque propostas como **Design RFC** e diferencie-as das APIs já entregues.
- Adicione a página em `src/data/sidebars.json` para que leitores possam encontrá-la.

## Altere o código {#change-the-code}

Siga as convenções existentes do pacote e as instruções do repositório. Durante refatorações, remova implementações substituídas, aliases e seus chamadores na mesma alteração. Atualize exportações públicas, testes e documentação em conjunto, e documente a migração quando o contrato público mudar. Para correções de bugs, adicione um teste de regressão que exercite o comportamento com falha.

Mantenha explícitas as importações somente de tipo e use extensões `.js` para importações ESM relativas. Use a configuração de lint e formatação do repositório.

## Envie uma alteração {#submit-a-change}

Abra um pull request focado no repositório que você alterou. Descreva o problema, o comportamento resultante e as verificações que você realmente executou. Vincule um PR de documentação relacionado quando o código e o manual precisarem mudar juntos.

Use um título descritivo no padrão conventional commit, como `fix(titan-cache): invalidate tagged entries` ou `docs(netron): explain HTTP startup`.

## Processo de lançamento {#release-process}

O repositório usa o Xec como mecanismo de scripts. Execute as receitas versionadas por meio da CLI fixada e instalada via `pnpm install --frozen-lockfile`; `pnpm release` é o mesmo ponto de entrada que `pnpm exec xec release`. Não é necessária nenhuma configuração temporária de publicação ou de shell pessoal.

As implementações ficam em `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` e `update`. Elas registram suas opções, argumentos e subcomandos de atualização diretamente no Xec; não há um segundo analisador de argumentos nem script alternativo de lançamento. Use `pnpm exec xec release --help`, `pnpm exec xec update --help` ou o `--help` de um subcomando específico. Opções desconhecidas, argumentos extras e operações de lançamento conflitantes falham antes da execução da ação.

A partir de uma branch `main` limpa, escolha uma `VERSION` estável não utilizada e registre as alterações em `## [Unreleased]` no arquivo `CHANGELOG.md`. Inspecione o inventário de pacotes e o plano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

A simulação (dry run) verifica a disponibilidade remota da tag e dos pacotes sem reservar a versão. Para um lançamento completo, o responsável designado pela publicação executa o próximo comando no host do operador. **Isso envia o código-fonte e uma tag, publica os pacotes e cria o lançamento no GitHub.** Os serviços em execução não são afetados.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` solicita a preparação para Linux no GitHub e aguarda a conclusão das etapas de CI de código-fonte exigidas para o commit exato. O Xec verifica o lote selado e a tag antes que o publicador local possa fazer o envio. O recibo final `complete: true` vem após as verificações de arquivo, versão, revisão Git e notas de lançamento. `--published` compara os metadados do registro público com a tag do GitHub e o inventário de forma independente dos arquivos locais.

### Preparar localmente {#prepare-a-release-locally}

Para uma preparação local separada e publicação posterior, comece com o commit exato do código-fonte.

```sh
pnpm exec xec release <version> --prepare
```

Esse comando faz o commit das versões públicas sincronizadas, compila e verifica os arquivos dos pacotes em uma exportação isolada do código-fonte e cria uma tag anotada local após a aceitação do consumidor. A publicação usa esses arquivos aceitos. A comparação independente de builds, o CI e a transição/reversão nativa pertencem à qualificação de runtime separada descrita abaixo; a publicação no npm não exige essa qualificação nem ativa uma instalação.

O produtor compila e congela seu runtime uma única vez. O Xec empacota cada pacote público uma vez, adiciona sua proveniência exata de código-fonte, valida-o (incluindo source maps autocontidos dentro dos arquivos empacotados) e retém o lote imutável resultante antes da aceitação do consumidor. As verificações do consumidor leem esses mesmos bytes de arquivo; elas nunca empacotam um substituto. Esse contrato exige o Xec Ops publicado. Para o Omnitron 0.4.51, o workspace e a CLI fixam pacotes Xec compatíveis em `^0.13.11`. Mantenha o lockfile versionado.

Se a aceitação falhar, repita `--prepare` a partir do mesmo commit limpo e das mesmas entradas. O Xec verifica `producer.json` e cada arquivo, e então executa a aceitação em um novo snapshot contendo apenas o código-fonte. Ele instala as ferramentas de verificação, mas não recompila o produtor. O arquivo final `release.json` é gravado somente após o sucesso da aceitação e da limpeza. Uma entrada alterada ou um arquivo danificado resulta em uma recusa explícita, não em uma falha de cache que inicia silenciosamente outro build.

A qualificação de runtime verifica o primeiro build aceito e executa mais um build a partir de um checkout limpo e de uma instalação congelada. Portanto, a preparação e a qualificação de runtime utilizam dois builds limpos independentes no total. Ambos usam o mesmo commit, versão do Node, plataforma, arquitetura, pnpm fixado e política de build, com leituras de cache de build desabilitadas. O ambiente é explicitamente substituído em vez de sobreposto: configurações obrigatórias de sistema/ferramentas/cache e entradas públicas do Vite são selecionadas; a autoridade do daemon e as credenciais de ambiente do Turbo são excluídas. Os recibos vinculam resumos (digests) de ambiente e configuração, o lockfile congelado e o fechamento dos drivers Xec instalados sem registrar valores de credenciais. `NODE_OPTIONS` pode definir limites de recursos e diagnóstico, mas não pode injetar carregadores externos no produtor. Ambos os produtores executam builds de dependências pendentes sob a política do pnpm versionada sem restaurar caches de efeitos colaterais nativos. O runtime selado, o Console e os arquivos de pacotes normalizados devem corresponder. Evidências de preparação ausentes, alteradas ou incompatíveis interrompem a qualificação. As execuções de CI e nativas ainda realizam seus próprios builds específicos de destino. A verificação autônoma `pnpm check:reproducibility` realiza dois builds limpos quando nenhuma preparação é fornecida.

Dentro de cada build do workspace, `pnpm build` executa `scripts/ci/workspace-build.mjs`, solicitando `build` e `build:titan` em um único grafo do Turbo e verificando as tarefas planejadas e os hashes de entrada em relação a `.turbo/runs/*.json`, de modo que os pré-requisitos compartilhados rodem uma vez enquanto a ordenação declarada permanece imposta. `pnpm exec xec verify --ci --serial` executa a suíte de verificação com `--concurrency=1` e `--workspace-concurrency=1` ao isolar construtores com recursos restritos. A execução completa de testes do workspace conclui esse build antes de rodar `pnpm test:ci --only` com `TURBO_FORCE=true`: todo teste normal de pacote é executado sem restaurar resultados em cache, e seus pré-requisitos de build já estão presentes. O comando comum para desenvolvedores `pnpm test:ci` continua compilando os pré-requisitos. Essas alterações eliminam trabalho duplicado; o tempo decorrido do lançamento depende das execuções locais e remotas concluídas.

A tarefa de reprodutibilidade no CI instala esse mesmo workspace congelado antes de executar `pnpm check:reproducibility`, que invoca o mecanismo Xec fixado. Um runner novo não depende de um Xec instalado globalmente nem da saída de build de outra tarefa.

Execute a qualificação de runtime para a transição de uma instalação gerenciada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` envia apenas a branch exata do código-fonte para o CI; omita-o quando a publicação no Git for tratada separadamente. A comparação independente de builds, o CI e a transição/reversão nativa são executados simultaneamente. `.xec/release-policy.mjs` seleciona o executor de CI e as versões exatas do Node. Este repositório usa o GitHub Actions; a implantação da aplicação não exige o GitHub.

A qualificação vincula cada resultado ao commit candidato, ao backend anterior, à política e à versão do Node de build. Ela exige todas as etapas de CI configuradas, além da transição e reversão nativas em cada Node configurado. Essas verificações aprovam atualizações de runtime; a aceitação no npm por si só não as satisfaz. Uma resposta perdida de disparo de workflow é reconciliada pela sua intenção salva; repetir o comando não dispara uma duplicata. Uma execução nativa com falha permanece marcada como falha. Inspecione-a antes de tentar novamente explicitamente a execução no GitHub; o Xec observa a nova tentativa quando a qualificação é retomada.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

As evidências de preparação são retidas em `.release-artifacts/qualification/<commit>/preparation/`: o arquivo `BUILD.json` do runtime registra a produção, enquanto `PREPARATION.json`, `sdk/` e `sdk-inventory.json` são finalizados somente depois que o Xec sela o lote aceito. O arquivo `BUILD.json` isolado não constitui aceitação do consumidor nem autoridade para publicação. O diretório de qualificação retém `qualification.json` com as evidências de cada estágio, além do `QUALIFICATION.json` do build independente aceito e dos arquivos do runtime e do SDK. Ao retomar, os estágios concluídos são verificados novamente e reutilizados. Um diretório de build parcial não é um recibo concluído. Repetir `--qualify` retoma essa qualificação de runtime; isso não publica os pacotes.

`pnpm exec xec release <version> --status` verifica os arquivos npm aceitos e os recibos de publicação sem executar builds, disparos de workflow ou alterações nos recibos. Ele informa a prontidão para publicação, não a prontidão para ativação do runtime.

O CI nativo retém os runtimes Linux reais testados. O Xec os baixa, verifica sua origem, execução, tentativa, checksum do arquivo e digest do runtime, e os extrai com o validador de arquivos do Omnitron. Para usar um volume de build externo, coloque o checkout de lançamento, o diretório temporário e os caches do gerenciador de pacotes nesse volume. No Unix, o Xec exige que `.release-artifacts` e seu diretório de versão sejam diretórios reais pertencentes ao operador de lançamento com modo `0700`. Conclua a partir desse checkout com `origin` apontando para o repositório do projeto.

A preparação dos pacotes exercita a CLI e o Netron React juntos, o SDK público completo e o Lumen de forma independente. As verificações de SSR, MCP e navegador do Lumen usam o pacote instalado e suas dependências opcionais. Inspecione `release.json`, os digests SHA-512 e `NOTES.md` em `.release-artifacts/<version>/<commit>/`.

Publique o lote selado:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

A publicação verifica o inventário de arquivos aceitos, os recibos canônicos de produtor e de aceitação, o commit de código-fonte, a receita, a política e o lockfile de dependências. Aceitação ausente, limpeza incompleta ou evidências alteradas impedem a publicação. Ela não repete builds, verificações de consumidor nem hashing da árvore de runtime; o processo de publicação pode usar uma versão do Node ou um ambiente diferente do produtor registrado.

Apenas o publicador gerenciado pode enviar os arquivos selados. O workflow do GitHub baixa dependências anonimamente e não pode publicar. O operador local precisa do push bem-sucedido no CI de código-fonte para a revisão exata na `main`, mesmo para um lote preparado separadamente.

### Acesso ao registro e recuperação {#browser-approval-for-a-package-batch}

Mantenha o commit da versão original, a tag anotada e o diretório `.release-artifacts/`.
Use `pnpm exec xec release "$VERSION" --status` para decidir o que ainda resta fazer.

| Observação | Próximo passo |
| --- | --- |
| `waiting-for-preparation` | Repita o `--ship --managed-registry` original no mesmo commit para localizar a solicitação registrada no GitHub. |
| `awaiting-acceptance` | Repita `--prepare` para uma preparação local. O Xec reutiliza os arquivos selados. |
| `prepared` | Use `--finish --managed-registry`. O Xec verifica todo o lote antes de enviar a tag. |
| `partial-publication` | Verifique os recibos originais de envio. Após resolver qualquer incerteza, use `--resume --managed-registry` com a tag remota exata. |
| `registry-receipts-complete` | Verifique `--published`. Recupere a release do GitHub separadamente se ela estiver ausente. |

Um envio incerto pode já ter sido concluído com sucesso. Confirme a versão armazenada
com o operador do registro antes de continuar. Mantenha o diário intacto.
Um segundo envio não é seguro como teste.

Para recuperar uma release ausente no GitHub, defina `CHECKOUT` como a raiz de um
checkout limpo da tag original com seus arquivos, notas e recibos originais.
O driver atual verifica a tag e os arquivos baixados e pode criar a release
no GitHub. Ele não pode enviar pacotes nem alterar uma release existente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Corrigir um rascunho não enviado {#correct-an-unsubmitted-draft}

Se a qualificação encontrar um defeito após a preparação local, preserve o commit
preparado em um checkout limpo do mesmo repositório com seus arquivos originais.
Faça o commit da correção na `main` e execute
`pnpm exec xec release <version> --supersede <old-checkout>` a partir da `main`.
O Xec verifica os artefatos selados antigos, recusa qualquer diário de publicação ou tag
remota e preserva o objeto anotado em `refs/release-attempts/` antes de remover a tag
local antiga com compare-and-swap. Ele nunca altera uma versão npm ou uma referência
remota. Em seguida, repita a preparação no novo commit. Uma release que já foi enviada
deve retomar exatamente seus mesmos bytes ou usar uma nova versão.

### Atualizações gerenciadas do controlador {#managed-controller-updates}

O Xec coordena a atualização por meio da API de ciclo de vida existente do Omnitron. O daemon
é responsável pelas verificações de função, pinos imutáveis de runtime, bloqueios de operação,
progresso e rollback. O Xec não interrompe serviços via SSH nem implementa outro
proprietário de processo.

A partir do checkout qualificado, prepare os nós remotos registrados selecionados para uma
versão de release publicada:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

A receita importa os runtimes nativos retidos, prepara as variantes correspondentes e
retorna o plano durável do Omnitron. Ela não os ativa. Revise esse plano e
seu impacto antes de aplicá-lo (fornecendo `--release <version>` para corresponder ao
plano revisado, além de `--managed-registry` ao puxar de um registro gerenciado):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Para qualificar uma versão publicada ou buscar o runtime de um commit antes do planejamento, use
`pnpm exec xec update qualify <version>` ou `pnpm exec xec update fetch <commit>`.

Uma operação bloqueada ou incerta mantém seu recibo e retorna um código de saída
diferente de zero com o motivo informado pelo controlador. A incompatibilidade de migração exige uma
transição separada do banco de dados; a receita não ignora essa recusa.

Use `--request-id <uuid>` para reutilizar uma solicitação de planejamento conhecida. Após uma
resposta de ativação perdida, inspecione ou reconcilie esse ID; nunca repita a ativação
às cegas. Um runtime já qualificado de outro construtor pode ser fornecido com
`--runtime <directory>`. `--cli <executable>` seleciona a CLI do controlador da frota.

Para um lote de desenvolvimento local concluído, use o comando nativo local-sync (ou
`local-auto` quando o escopo da stack local não tiver mudado):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

A preparação retorna uma revisão da supervisão, do Console e das seleções exatas da
stack local. Aplicar o digest pode reiniciar essas aplicações; revise primeiro o escopo
e as limitações de recuperação. Após uma interrupção, inspecione o status. Se o
candidato já estiver servindo o estado revisado, use
`local-sync --review <sha256> --reconcile`; ele observa a aceitação completa sem
reiniciar nada. Solicite a restauração com
`local-sync --review <sha256> --rollback` quando necessário. Uma observação de aceitação
expirada permanece não confirmada e não autoriza, por si só, outra reinicialização. Defina
`OMNITRON_DEV_CACHE` ou use `--cache-dir` para reter builds verificados entre lotes.
O status, a reconciliação e a recuperação reutilizam as evidências retidas e não iniciam um build.
Os comandos locais de suporte incluem `local-stage` (prepara artefatos candidatos sem
aplicar), `local-cleanup` (`--status` para inspecionar caches de build, ou `--installed --status`
e `--installed --review <sha256>` para remover runtimes instalados sem referência em
`$OMNITRON_HOME/runtime/releases/`, protegendo as 5 versões mais recentes, árvores
modificadas recentemente e referências ativas, de rollback e do Docker), `revalidate` (executa
`stack revalidate --checkout-restart` por meio de uma CLI selada com `--reader-commit`), `reattest`
(confirma a inicialização preservada de um projeto local; tanto `reattest` quanto `local-auto`
aceitam hashes completos SHA-1 ou SHA-256 de commits de consumidores correspondentes ao formato
de objeto do repositório, enquanto `--reader-commit` e commits de framework continuam sendo
SHA-1 de 40 caracteres, e `local-auto` verifica qualquer transferência `scopedReview` de
`stack-reattest` aceita separadamente via `omnitron --json sdk status --project-dir <root> --stack <stack>`
antes da preparação e antes da ativação), e
`local-sync --reserve-console` / `--discard-console` para gerenciar reservas de contêineres
do Console. Commits locais limpos reutilizam uma árvore `node_modules` congelada e verificada sob
`.runtime-build.lock`, enquanto as verificações de espaço de build amostram o espaço livre a cada 2 segundos
(incluindo detecção automática de volume de respaldo de imagem de disco no macOS; eleve o piso
de capacidade de 1/64, limitado entre 1 e 8 GiB, com `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Para implantações Linux autônomas e substituições diretas a frio do sistema do host A→C,
use os comandos unificados de implantação e o gerador de inicializador:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` lida com `kind: 'platform'` (transições Linux A→C diretas),
`kind: 'owner'` (`ownerAdapter` fornecido pelo projeto com manutenção do ingress do host)
e políticas de stack registradas (`stackAuto`). `xec host-client` grava um inicializador
`0700` que descarta privilégios de root via `runuser` para executar a CLI da conta de serviço
registrada. `xec publish-initial-runtime` qualifica/retoma ou importa uma distribuição Linux x64
`v24.10.0` de instalação inicial verificada com `@xec-sh/linux-fs` `0.13.10` fixado
em `$OMNITRON_HOME/initial-node-catalog/<artifact>` para **Install Omnitron** no Console.

Para uma transição apenas do backend, os comandos separados abaixo preservam o proprietário
de execução. O Xec executa o próprio Node e a CLI do candidato selado para que as verificações
de admissão compreendam seus requisitos; `--cli` não pode substituir por uma CLI mais antiga
essas operações locais de verificação/aplicação:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Esses comandos mantêm o proprietário de execução. Uma transição necessária de proprietário,
guardião ou esquema é relatada pelo Omnitron e deve seguir seu próprio plano revisado; ela
nunca é incorporada silenciosamente a uma atualização de backend. A atualização do contêiner do
Console também é uma operação de serviço separada quando exigida por sua configuração de implantação.

O ensaio de CI executa a release por meio da CLI real do Xec contra um registro de
loopback. Ele cobre publicação parcial, visibilidade atrasada, digests conflitantes
e referências Git exatas. Os testes de qualificação cobrem jobs com falha e ignorados,
respostas de despacho perdidas, builds retomados e evidências incompletas. Os testes de
atualização verificam que o planejamento não pode ativar um backend e que uma ativação
incerta não é repetida.

## Relatar um problema {#report-a-problem}

Inclua as versões dos pacotes, a versão do Node.js, o sistema operacional, o comportamento
esperado, o comportamento observado e uma reprodução mínima em uma
[issue no repositório de código](https://github.com/omnitron-dev/omni/issues/new).
Relate problemas de documentação no
[repositório do site](https://github.com/omnitron-dev/website/issues/new).
Para relatos de segurança, siga a [política de segurança](./security.md).

As contribuições seguem a licença MIT do projeto.
