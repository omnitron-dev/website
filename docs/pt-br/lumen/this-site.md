---
id: "pt-br/lumen/this-site"
slug: "/pt-br/docs/lumen/this-site"
title: "Como este manual é construído"
description: "Veja como o omnitron.dev compila, verifica e publica suas páginas, a busca local e as exportações em Markdown."
locale: "pt-br"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Como este manual é construído {#how-this-manual-is-built}

Este repositório utiliza a CLI comum do Lumen. Seu layout usa os componentes de navegação do Lumen e a identidade visual compartilhada do Prism utilizada pelo Omnitron Console.

## O caminho de compilação {#the-build-path}

1. A tarefa nativa `build` do Xec executa o Lumen e, em seguida, verifica as rotas emitidas. `lumen.config.ts` declara os diretórios de documentos e páginas, o layout SSR, o registro compartilhado de islands e o ponto de entrada do cliente.
2. O Lumen analisa o corpus, resolve rotas públicas e verifica links internos e âncoras.
3. A projeção de público-alvo público fornece HTML, busca e exportações em Markdown.
4. Exemplos em React registrados são renderizados com o contexto da página durante a compilação, incluindo módulos lazy. O Vite empacota o ponto de entrada de cliente declarado; `LumenShell` mantém a visualização estática visível até que sua substituição interativa seja confirmada.
5. A geração concluída substitui a saída anterior depois que seu inventário completo é gravado. Uma verificação de conteúdo com falha mantém a geração anterior.

Não há necessidade de RPC de aplicação para ler ou pesquisar este manual estático.

Os comandos de compilação, verificação, visualização prévia, desenvolvimento e exportação de corpus carregam o mesmo grafo de projeto executável, incluindo `import.meta.glob` e importações de código-fonte bruto. Integrações programáticas usam `withLumenProject(root, async ({ config, build }) => { ... })` e concluem seu trabalho antes que esse callback retorne.

O Vite compila a configuração confiável, o layout e o renderizador juntos. Componentes locais e pacotes importados compartilham as dependências peer do React do projeto. O Lumen mantém módulos de servidor compilados em memória durante compilações e inicializações de visualização prévia, incluindo importações lazy. Isso economiza uma gravação por chunk JavaScript. Os arquivos publicados, o inventário e o snapshot de visualização prévia ainda precisam de espaço em disco.

Recursos do navegador entram por meio de `clientEntry`, `stylesheets` ou `publicDir`. O CSS importado pelo layout do servidor ou por exemplos registrados, incluindo suas fontes e imagens relativas, entra na mesma geração de saída verificada. O compilador preserva os limites de módulos lazy, portanto um componente adiado do navegador não é avaliado durante a compilação de uma visualização estática não relacionada. Importações em JavaScript no lado do servidor de URLs de recursos exigem ativos inline ou URLs públicas explícitas; arquivos emitidos conflitantes causam falha na compilação.

### Pré-carregue a fonte que o navegador usará {#client-asset-url}

Suponha que uma folha de estilos do cliente faça referência a `./book.woff2` e que esse arquivo esteja ao lado do seu módulo de layout. A compilação do cliente pode renomeá-lo com um hash de conteúdo. No layout do servidor, peça a `clientAssetUrl` a URL emitida para que o pré-carregamento e a folha de estilos solicitem o mesmo arquivo.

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

Essa consulta não emite novos arquivos. A URL já inclui o prefixo de implantação. Omita o pré-carregamento se o binário tiver sido incorporado inline, se a origem mapear para múltiplas saídas, se o arquivo estiver ausente ou se o cliente não possuir metadados de compilação. No painel de rede do navegador, filtre por `woff2` e verifique se o pré-carregamento e o CSS compartilham uma solicitação em uma visita fria.

Para folhas de estilos idênticas no servidor e no cliente no mesmo diretório de ativos, o Lumen pode reutilizar uma URL em ambas as posições. Manter ambos os links preserva a cascata. Diretórios diferentes podem resolver URLs relativas de maneira distinta, portanto esses recursos permanecem separados.

O Lumen também coleta o [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e o [posicionamento da barra lateral](../frontend/prism/components.md#sidebar-position) do Prism enquanto renderiza uma página. Nenhum dos dois precisa de um segundo script de site.

### Substitua uma geração completa {#replace-generation}

A publicação persiste um pequeno diário de recuperação antes de mover a saída anterior. Após uma interrupção, a próxima compilação ou inicialização de servidor verifica a propriedade e os hashes dos arquivos antes de manter a nova geração completa ou restaurar a anterior completa. `lumen serve` mantém um snapshot verificado até ser encerrado; reinicie-o para visualizar uma compilação posterior. Não aponte outro servidor de desenvolvimento para a saída mutável durante a recompilação. Trata-se de uma substituição de diretório recuperável em um sistema de arquivos local macOS ou Linux, com uma breve janela durante a renomeação; não há suporte para publicação no Windows.

## O que é interativo {#what-is-interactive}

- O cabeçalho abre a caixa de diálogo de busca local do Lumen.
- Exemplos comuns do Prism incluem sua visualização inicial e código-fonte no HTML estático. Seus controles são habilitados quando os manipuladores estão prontos. Exemplos imediatos permitem que o carregamento assíncrono alcance o limite externo do Lumen, que mantém a visualização estática completa; eles não a substituem por um espaço reservado de carregamento. Exemplos que exigem bibliotecas exclusivas do navegador oferecem explicitamente **Carregar exemplo**, em vez de falhar silenciosamente durante a compilação.
- O [explorador de arquitetura do Lumen](./architecture.md#explore-the-pipeline) exibe saídas reproduzíveis do compilador/corpus e uma interação local real em React, usando o mesmo registro de exemplos do Prism.
- O índice de API filtra os símbolos públicos gerados por pacote, caminho de importação e tipo.
- O guia de autoria executa JavaScript editável dentro de um worker QuickJS limitado e renderiza um diagrama Mermaid com o motor real do navegador.
- Anotações de tipo e formatação matemática são geradas durante a compilação e permanecem legíveis sem JavaScript.
- O menu de tema oferece Claro, Escuro e Sistema. Ele lembra o modo selecionado; Sistema acompanha alterações na preferência do sistema operacional. Tokens de cor compartilhados são aplicados antes da montagem do cliente, e PrismProvider gerencia as atualizações de tema em tempo real.
- A marca do cabeçalho se desdobra ao passar o mouse ou focar pelo teclado e retorna depois. Ela permanece imóvel quando a redução de movimento é solicitada.
- O inventário de API é buscado apenas quando sua island está presente na página.
- A seção ativa acompanha o documento no desktop e em dispositivos móveis. Breadcrumbs vinculam às páginas pai publicadas. Em uma tela estreita, **Nesta página** abre os links de seção e a exportação em Markdown. Páginas sem seções oferecem **Opções da página**.
- Anterior e Próximo seguem o menu esquerdo na ordem de leitura. Quando um link cruza um limite de categoria, a linha de direção nomeia a categoria de destino.
- A navegação e o conteúdo da página permanecem como links comuns e HTML estático. Os controles de tema e busca são habilitados depois que seus manipuladores de cliente estão prontos; o documento e a navegação permanecem utilizáveis sem JavaScript.

O inventário de API é gerado a partir de manifestos de pacotes públicos e reexportações TypeScript. Ele verifica se cada ponto de entrada possui um guia; ele não comprova que cada comportamento tenha um exemplo completo.

## Uma página para pessoas e ferramentas {#a-page-for-people-and-tools}

As abas interativas de formato de leitura e os links diretos para espelhos em Markdown nesta seção exigem o Lumen 0.4.8 ou posterior.

Escolha um formato para o guia de autoria. Todos os três links fazem parte do documento estático. Use as teclas de seta para trocar de aba, ou Home e End para ir para qualquer extremidade.

:::tabs{label="Formatos de leitura públicos"}
:::tab{label="HTML" value="html"}
Use o [guia de autoria](./authoring.md) para experimentar o diagrama e o playground.
:::
:::tab{label="Markdown" value="markdown"}
Leia o [guia de autoria em Markdown](/pt-br/docs/lumen/authoring.md) para reutilizar seu texto e código.
:::
:::tab{label="Índice de agentes" value="agents"}
Encontre documentos públicos no [índice de agentes](https://omnitron.dev/llms.txt).
:::
:::

O Markdown abaixo produz este grupo. Adicione uma `syncKey` compartilhada a vários grupos em uma página quando a mesma escolha deve acompanhar o leitor. Dê o mesmo `value` às escolhas correspondentes.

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

A migração registra o inventário de rotas e âncoras do site compilado anteriormente em `migration/url-contract.json`. A validação compara a nova saída com esse contrato e verifica os links internos no HTML emitido, incluindo destinos de fragmento. Alterações de conteúdo devem manter âncoras úteis externamente ou fornecer um redirecionamento explícito revisado.

### Pacotes de layout, busca e migração {#layout-search-and-migration-packages}

Este site compõe sua estrutura de página e busca local a partir de `@omnitron-dev/lumen-ui` e preserva a paridade de rotas do Docusaurus com `@omnitron-dev/lumen-migrate`:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (inclui `translationMissing` e `sectionMissing` em todos os 8 catálogos integrados), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` e `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Execute `@omnitron-dev/lumen-migrate` pela linha de comando para converter um corpus existente do Docusaurus e verificar a paridade exata de rotas e âncoras:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contrato de migração e limites de segurança (`@omnitron-dev/lumen-migrate`):**

- **Preparação e propriedade do destino:** `docusaurus` converte arquivos primeiro em um diretório privado `.lumen-migrate-stage-*` e verifica a paridade de rotas/âncoras antes de reivindicar exclusivamente um `targetDir` **inexistente** (`mkdir` com modo `0700`; diretórios existentes — mesmo vazios — e links simbólicos são recusados, e o diretório pai já deve existir). Copiar para `targetDir` **não** é uma troca atômica de diretório: uma cópia com falha mantém tanto o caminho de preparação quanto qualquer destino incompleto reivindicado para inspeção do operador. Origem e destino devem ser caminhos físicos separados e sem sobreposição; a origem permanece somente leitura.
- **Escopo e limites da conversão:** Seleciona `<sourceDir>/docs` quando presente (caso contrário `<sourceDir>`), converte arquivos `.md`/`.mdx`/`.pdx` para `.pdx` e copia outros ativos byte a byte. A análise de configuração e barra lateral é estritamente estática — expressões JS/TS dinâmicas falham explicitamente, e componentes React personalizados, plugins, temas e `package.json` não são convertidos. Os limites de admissão (`DOCUMENTATION_LIMITS`) limitam as entradas a `10,000` itens, `64` níveis de diretório, `16 MiB` por arquivo e `128 MiB` no total. `verify` sai com código `1` em qualquer rota ausente ou divergência de paridade de âncora. Os principais tipos exportados incluem `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` e a união `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Como os guias interativos funcionam {#interactive-guides}

O [passo a passo HTTP](../getting-started/quickstart.md#inside-the-call) usa duas chamadas capturadas do SDK publicado. Ambas vão para o mesmo serviço Titan local. Apenas a versão solicitada pelo cliente muda. A página pode mostrar a solicitação, a resposta e os identificadores correspondentes sem uma API ativa.

O [construtor de comandos de stack](../omnitron/cli.md#inspect-one-stack) formata nomes e opções somente leitura no navegador. O Lumen renderiza um exemplo no servidor e, em seguida, ativa os controles quando você chega até eles. O layout usa a paleta compartilhada do Prism, navegação por títulos e controles de cópia. Estilos SSR comuns recebem fingerprint uma vez por compilação. Listagens de código comuns omitem invólucros extras de linha, enquanto exemplos anotados os mantêm.

## Código-fonte e distribuição {#source-and-distribution}

O site e o framework ficam em repositórios separados. Os leitores podem usar o HTML,
o Markdown e o índice para agentes sem precisar de uma conta. O build do Pages baixa
os pacotes anonimamente do [registro do Omnitron](../getting-started/package-registry.md).
Ele verifica os arquivos compactados do gerenciador de pacotes em relação aos respectivos
lockfiles e checa as versões fixadas dos pacotes com o OSV. Apenas a saída estática aprovada vai para o Pages.

A CI instala as versões lançadas
do Lumen e do Prism a partir do lockfile do site e, em seguida, verifica a documentação
em relação ao commit exato do Omni registrado em `src/data/api-index.json`. Esse commit
pode incluir APIs de plataforma mais recentes, mas já precisa estar disponível no GitHub
antes do push do site. O índice da API usa a mesma revisão para os links de
declaração. Uma verificação local bem-sucedida do código-fonte não garante que a CI consiga obtê-lo.

Use o fluxo de trabalho normal do SDK do Omnitron para um checkout de desenvolvimento e versões
de pacotes publicadas para distribuição. Um candidato a SDK não publicado precisa ser
qualificado explicitamente; um vínculo de dependência local não é evidência de uma instalação
reproduzível pelo registro. Os exemplos interativos precisam funcionar com o renderizador fixado.

Consulte [contribuição](../community/contributing.md) para ver o fluxo de trabalho do projeto e [compatibilidade](../reference/compatibility.md) para conferir as versões suportadas.


## Veja também {#see-also}

- [Arquitetura do Lumen](./architecture.md)
- [Vitrine funcional](./showcase.md)
- [Comparativo de engenharia](./comparison.md)
- [Autoria](./authoring.md)
