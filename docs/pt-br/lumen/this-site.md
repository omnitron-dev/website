---
id: "pt-br/lumen/this-site"
slug: "/pt-br/docs/lumen/this-site"
title: "Como este manual é construído"
description: "Veja como o omnitron.dev compila, verifica e publica suas páginas, pesquisa local e exportações em Markdown."
locale: "pt-br"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Como este manual é construído {#how-this-manual-is-built}

Este repositório consome a CLI comum do Lumen. Seu layout utiliza os componentes de navegação do Lumen e a identidade compartilhada do Prism usada pelo Omnitron Console.

## O fluxo de build {#the-build-path}

1. A tarefa nativa `build` do Xec executa o Lumen e, em seguida, verifica as rotas emitidas. `lumen.config.ts` declara os diretórios de documentos e páginas, `titleTemplate: '{title} · {site}'` para títulos consistentes nas abas do navegador, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` para um catálogo `llms-full.txt` por idioma com partes de 1 MiB em todos os 16 idiomas, o layout SSR, o registro compartilhado de islands e o ponto de entrada do cliente.
2. O Lumen analisa o corpus, resolve as rotas públicas e verifica links internos e âncoras.
3. A projeção de audiência pública fornece exportações em HTML, pesquisa e Markdown.
4. Os exemplos React registrados são renderizados com o contexto da página durante o build, incluindo módulos lazy. O Vite empacota o ponto de entrada do cliente declarado; o `LumenShell` mantém a pré-visualização estática visível até que sua substituição interativa seja concluída.
5. A geração concluída substitui a saída anterior após a gravação do inventário completo. Uma verificação de conteúdo que falhar mantém a geração anterior.

Não é necessário nenhum RPC de aplicação para ler ou pesquisar neste manual estático.

Os comandos de build, verificação, pré-visualização, desenvolvimento e exportação de corpus carregam o mesmo grafo executável do projeto, incluindo `import.meta.glob` e importações de código-fonte bruto. Integrações programáticas usam `withLumenProject(root, async ({ config, build }) => { ... })` e concluem seu trabalho antes do retorno desse callback.

O Vite compila juntos a configuração confiável, o layout e o renderizador. Componentes locais e pacotes importados compartilham as dependências peer do React do projeto. O Lumen mantém os módulos de servidor compilados em memória durante os builds e a inicialização da pré-visualização, incluindo importações lazy. Isso economiza uma gravação por chunk JavaScript. Os arquivos publicados, o inventário e o snapshot de pré-visualização ainda precisam de espaço em disco.

Os recursos do navegador entram por meio de `clientEntry`, `stylesheets` ou `publicDir`. O CSS importado pelo layout do servidor ou por exemplos registrados, incluindo suas fontes e imagens relativas, entra na mesma geração de saída verificada. O compilador preserva os limites de módulos lazy, de modo que um componente de navegador adiado não seja avaliado durante o build de uma pré-visualização estática não relacionada. Importações JavaScript no lado do servidor de URLs de recursos exigem ativos inline ou URLs públicas explícitas; arquivos emitidos conflitantes fazem o build falhar.

### Pré-carregue a fonte que o navegador usará {#client-asset-url}

Suponha que uma folha de estilo do cliente faça referência a `./book.woff2` e que esse arquivo esteja ao lado do seu módulo de layout. O build do cliente pode renomeá-lo com um hash de conteúdo. No layout do servidor, solicite a URL emitida a `clientAssetUrl` para que o preload e a folha de estilo requisitem o mesmo arquivo.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Essa consulta não emite novos arquivos. A URL já inclui o prefixo de implantação. Omita o preload se o binário tiver sido incorporado inline, se a origem mapear para múltiplas saídas, se o arquivo estiver ausente ou se o cliente não possuir metadados de build. No painel de rede do navegador, filtre por `woff2` e verifique se o preload e o CSS compartilham uma requisição em uma visita a frio.

Para folhas de estilo idênticas de servidor e cliente no mesmo diretório de ativos, o Lumen pode reutilizar uma única URL em ambas as posições. Manter os dois links preserva a cascata. Diretórios diferentes podem resolver URLs relativas de forma distinta, portanto esses recursos permanecem separados.

O Lumen também coleta o [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e o [posicionamento da barra lateral](../frontend/prism/components.md#sidebar-position) do Prism ao renderizar uma página. Nenhum dos dois precisa de um segundo script do site.

### Substituir uma geração completa {#replace-generation}

A publicação persiste um pequeno diário de recuperação antes de mover a saída anterior. Após uma interrupção, o próximo build ou execução de servidor verifica a propriedade e os hashes dos arquivos antes de manter a nova geração completa ou restaurar a geração anterior completa. `lumen serve` mantém um snapshot verificado até o encerramento; reinicie-o para pré-visualizar um build posterior. Não aponte outro servidor de desenvolvimento para a saída mutável durante um rebuild. Trata-se de uma substituição recuperável de diretório em um sistema de arquivos local macOS ou Linux, com uma breve janela durante a renomeação; não há suporte para publicação no Windows.

## O que é interativo {#what-is-interactive}

- O cabeçalho abre a caixa de diálogo de pesquisa local do Lumen.
- Exemplos comuns do Prism incluem sua pré-visualização inicial e código-fonte no HTML estático. Seus controles são habilitados quando os manipuladores estão prontos. Exemplos imediatos permitem que o carregamento assíncrono alcance o limite externo do Lumen, que mantém a pré-visualização estática completa; eles não a substituem por um marcador de carregamento. Exemplos que exigem bibliotecas exclusivas do navegador oferecem explicitamente **Carregar exemplo**, em vez de falhar silenciosamente durante o build.
- O [explorador de arquitetura do Lumen](./architecture.md#explore-the-pipeline) exibe saídas reproduzíveis do compilador/corpus e uma interação React local real, usando o mesmo registro de exemplos do Prism.
- O índice de API filtra os símbolos públicos gerados por pacote, caminho de importação e tipo.
- O guia de autoria executa JavaScript editável dentro de um worker QuickJS delimitado e renderiza um diagrama Mermaid com o motor real do navegador.
- Anotações de tipo e composição tipográfica matemática são geradas durante o build e permanecem legíveis sem JavaScript.
- O menu de tema oferece Claro, Escuro e Sistema. Ele memoriza o modo selecionado; Sistema acompanha as alterações na preferência do sistema operacional. Tokens de cor compartilhados são aplicados antes da montagem do cliente, e o PrismProvider gerencia as atualizações de tema em tempo real.
- A marca do cabeçalho se desdobra ao passar o cursor ou ao receber foco pelo teclado e retorna em seguida. Ela permanece imóvel quando a redução de movimento é solicitada.
- O inventário da API é buscado apenas quando sua island está presente na página.
- A seção ativa acompanha o documento no desktop e em dispositivos móveis. As trilhas de navegação (breadcrumbs) vinculam às páginas pai publicadas. Em telas estreitas, **Nesta página** abre os links das seções e a exportação em Markdown. Páginas sem seções oferecem **Opções da página**.
- Anterior e Próximo seguem o menu à esquerda na ordem de leitura. Quando um link cruza o limite de uma categoria, a linha de direção informa o nome da categoria de destino.
- A navegação e o conteúdo das páginas permanecem como links comuns e HTML estático. Os controles de tema e pesquisa são habilitados depois que seus manipuladores no cliente ficam prontos; o documento e a navegação permanecem utilizáveis sem JavaScript.

O inventário da API é gerado a partir dos manifestos públicos de pacotes e reexportações TypeScript. Ele verifica se cada ponto de entrada possui um guia; não comprova que todo comportamento tenha um exemplo completo.

## Uma página para pessoas e ferramentas {#a-page-for-people-and-tools}

As abas interativas de formato de leitura e os links diretos de espelho em Markdown nesta seção exigem o Lumen 0.4.8 ou posterior.

Escolha um formato para o guia de autoria. Todos os três links fazem parte do documento estático. Use as teclas de seta para alternar entre as abas, ou Home e End para ir para qualquer uma das extremidades.

:::tabs{label="Formatos de leitura públicos"}
:::tab{label="HTML" value="html"}
Use o [guia de autoria](./authoring.md) para experimentar o diagrama e o playground.
:::
:::tab{label="Markdown" value="markdown"}
Leia o [guia de autoria em Markdown](/pt-br/docs/lumen/authoring.md) para reutilizar seu texto e código.
:::
:::tab{label="Índice para agentes" value="agents"}
Encontre documentos públicos no [índice para agentes](https://omnitron.dev/llms.txt).
:::
:::

O Markdown abaixo produz esse grupo. Adicione uma `syncKey` compartilhada a vários grupos em uma página quando a mesma escolha dever acompanhar o leitor. Atribua o mesmo `value` às escolhas correspondentes.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Preservando links públicos {#preserving-public-links}

A migração registra o inventário de rotas e âncoras do site compilado anterior em `migration/url-contract.json`. A validação compara a nova saída com esse contrato e verifica os links internos no HTML emitido, incluindo alvos de fragmento. Alterações de conteúdo devem manter âncoras úteis externamente ou fornecer um redirecionamento explícito revisado.

### Pacotes de layout, pesquisa e migração {#layout-search-and-migration-packages}

Este site compõe sua estrutura de página e pesquisa local a partir de `@omnitron-dev/lumen-ui` e preserva a paridade de rotas com o Docusaurus usando `@omnitron-dev/lumen-migrate`:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (inclui `translationMissing` e `sectionMissing` em todos os 8 catálogos integrados), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` e `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Execute `@omnitron-dev/lumen-migrate` pela linha de comando para converter um corpus Docusaurus existente e verificar a paridade exata de rotas e âncoras:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contrato de migração e limites de segurança (`@omnitron-dev/lumen-migrate`):**

- **Staging e propriedade do destino:** `docusaurus` converte os arquivos primeiro em um diretório privado `.lumen-migrate-stage-*` e verifica a paridade de rotas/âncoras antes de reivindicar exclusivamente um `targetDir` **inexistente** (`mkdir` com modo `0700`; diretórios existentes — mesmo vazios — e links simbólicos são recusados, e o diretório pai já deve existir). A cópia para `targetDir` **não** é uma troca atômica de diretório: uma cópia com falha mantém tanto o caminho de staging quanto qualquer destino incompleto reivindicado para inspeção do operador. A origem e o destino devem ser caminhos físicos separados e sem sobreposição; a origem permanece somente leitura.
- **Escopo e limites de conversão:** Seleciona `<sourceDir>/docs` quando presente (caso contrário, `<sourceDir>`), converte arquivos `.md`/`.mdx`/`.pdx` para `.pdx` e copia outros ativos byte a byte. A análise de configuração e barras laterais é estritamente estática — expressões JS/TS dinâmicas falham explicitamente, e componentes React personalizados, plugins, temas e `package.json` não são convertidos. Os limites de admissão (`DOCUMENTATION_LIMITS`) restringem as entradas a `10,000` itens, `64` níveis de diretório, `16 MiB` por arquivo e `128 MiB` no total. `verify` sai com código `1` em qualquer rota ausente ou divergência na paridade de âncoras. Os principais tipos exportados incluem `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` e a união `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Como funcionam os guias interativos {#interactive-guides}

O [passo a passo HTTP](../getting-started/quickstart.md#inside-the-call) utiliza duas chamadas capturadas do SDK publicado. Ambas vão para o mesmo serviço local do Titan. Apenas a versão solicitada pelo cliente muda. A página consegue exibir a requisição, a resposta e os identificadores correspondentes sem uma API ativa.

O [construtor de comandos de stack](../omnitron/cli.md#inspect-one-stack) formata nomes e opções somente leitura no navegador. O Lumen renderiza um exemplo no servidor e ativa os controles quando você chega até eles. O layout usa a paleta compartilhada do Prism, navegação por títulos e controles de cópia. Estilos SSR comuns recebem fingerprint uma vez por build. Listagens de código comuns omitem invólucros extras de linha, enquanto exemplos anotados os mantêm.

## Código-fonte e distribuição {#source-and-distribution}

O site e o framework ficam em repositórios separados. Os leitores podem usar o HTML,
o Markdown e o índice para agentes sem precisar de uma conta. O build do Pages baixa
os pacotes anonimamente do [registro do Omnitron](../getting-started/package-registry.md).
Ele verifica os arquivos do gerenciador de pacotes em relação aos seus lockfiles e checa
as versões de pacotes fixadas com o OSV. Apenas a saída estática aceita vai para o Pages.

O CI instala as versões publicadas
do Lumen e do Prism a partir do lockfile do site e, em seguida, verifica a documentação
em relação ao commit exato do Omni registrado em `src/data/api-index.json`. Esse commit
pode incluir APIs mais recentes da plataforma, mas já deve estar disponível no GitHub antes
de o site ser enviado via push. O índice da API usa a mesma revisão para os links de
declaração. Uma verificação bem-sucedida do código-fonte local não garante que o CI consiga buscá-lo.

Use o fluxo de trabalho normal do SDK do Omnitron para um checkout de desenvolvimento e versões
de pacotes publicadas para distribuição. Um candidato a SDK não publicado deve ser
qualificado explicitamente; um link de dependência local não é evidência de uma instalação
reproduzível a partir do registro. Os exemplos ao vivo devem funcionar com o renderizador fixado.

Consulte [contribuição](../community/contributing.md) para ver o fluxo de trabalho do projeto e [compatibilidade](../reference/compatibility.md) para as versões compatíveis.


## Veja também {#see-also}

- [Arquitetura do Lumen](./architecture.md)
- [Demonstração funcional](./showcase.md)
- [Comparativo de engenharia](./comparison.md)
- [Autoria](./authoring.md)
