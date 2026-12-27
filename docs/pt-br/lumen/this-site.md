---
id: "pt-br/lumen/this-site"
slug: "/pt-br/docs/lumen/this-site"
title: "Como este manual é construído"
description: "Veja como omnitron.dev compila, verifica e publica suas páginas, busca local e exportações em Markdown."
locale: "pt-br"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# Como este manual é construído {#how-this-manual-is-built}

Este repositório consome a CLI comum do Lumen. Seu layout utiliza componentes de navegação do Lumen e a identidade compartilhada do Prism usada pelo Omnitron Console.

## O fluxo de build {#the-build-path}

1. A tarefa nativa `build` do Xec executa o Lumen e, em seguida, verifica as rotas emitidas. `lumen.config.ts` declara os diretórios de documentos e páginas, o layout SSR, o registro compartilhado de islands e o ponto de entrada do cliente.
2. O Lumen analisa o corpus, resolve as rotas públicas e verifica links internos e âncoras.
3. A projeção de audiência pública fornece HTML, busca e exportações em Markdown.
4. Exemplos React registrados são renderizados com o contexto da página durante o build, incluindo módulos lazy. O Vite empacota o ponto de entrada de cliente declarado; `LumenShell` mantém a pré-visualização estática visível até que sua substituição interativa seja aplicada.
5. A geração concluída substitui a saída anterior depois que todo o seu inventário é gravado. Uma verificação de conteúdo com falha mantém a geração anterior.

Não é necessária nenhuma RPC de aplicação para ler ou pesquisar este manual estático.

Os comandos de build, verificação, pré-visualização, desenvolvimento e exportação de corpus carregam o mesmo grafo executável do projeto, incluindo `import.meta.glob` e importações de código-fonte bruto. Integrações programáticas utilizam `withLumenProject(root, async ({ config, build }) => { ... })` e concluem seu trabalho antes que esse callback retorne.

O Vite compila juntos a configuração confiável, o layout e o renderizador. Componentes locais e pacotes importados compartilham as dependências peer do React do projeto. O Lumen mantém os módulos de servidor compilados em memória durante os builds e a inicialização da pré-visualização, incluindo importações lazy. Isso economiza uma gravação por chunk JavaScript. Os arquivos publicados, o inventário e o snapshot de pré-visualização ainda precisam de espaço em disco.

Recursos do navegador entram por meio de `clientEntry`, `stylesheets` ou `publicDir`. O CSS importado pelo layout do servidor ou por exemplos registrados, incluindo suas fontes e imagens relativas, entra na mesma geração de saída verificada. O compilador preserva as fronteiras de módulos lazy, portanto um componente de navegador adiado não é avaliado durante a compilação de uma pré-visualização estática não relacionada. Importações JavaScript no lado do servidor de URLs de recursos exigem ativos inline ou URLs públicas explícitas; arquivos emitidos conflitantes fazem o build falhar.

### Pré-carregue a fonte que o navegador usará {#client-asset-url}

Suponha que uma folha de estilos do cliente faça referência a `./book.woff2` e que esse arquivo esteja ao lado do seu módulo de layout. O build do cliente pode renomeá-lo com um hash de conteúdo. No layout do servidor, solicite a URL emitida ao `clientAssetUrl` para que o pré-carregamento e a folha de estilos requisitem o mesmo arquivo.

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

Essa consulta não emite novos arquivos. A URL já inclui o prefixo de implantação. Omita o pré-carregamento se o binário tiver sido incorporado (inline), se a origem mapear para múltiplas saídas, se o arquivo estiver ausente ou se o cliente não possuir metadados de build. No painel de rede do navegador, filtre por `woff2` e verifique se o pré-carregamento e o CSS compartilham a mesma requisição em uma visita a frio.

Para folhas de estilos idênticas de servidor e cliente no mesmo diretório de ativos, o Lumen pode reutilizar uma única URL em ambas as posições. Manter os dois links preserva a cascata. Diretórios diferentes podem resolver URLs relativas de maneira distinta, portanto esses recursos permanecem separados.

O Lumen também coleta o [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e o [posicionamento da barra lateral](../frontend/prism/components.md#sidebar-position) do Prism ao renderizar uma página. Nenhum dos dois precisa de um segundo script do site.

### Substitua uma geração completa {#replace-generation}

A publicação persiste um pequeno diário de recuperação antes de mover a saída anterior. Após uma interrupção, o próximo build ou serve verifica a propriedade e os hashes dos arquivos antes de manter a nova geração completa ou restaurar a anterior completa. `lumen serve` mantém um snapshot verificado até o encerramento; reinicie-o para pré-visualizar um build posterior. Não aponte outro servidor de desenvolvimento para a saída mutável durante a recompilação. Trata-se de substituição recuperável de diretório em um sistema de arquivos local macOS ou Linux, com uma breve janela durante a renomeação; a publicação no Windows não é suportada.

## O que é interativo {#what-is-interactive}

- O cabeçalho abre a caixa de diálogo de busca local do Lumen.
- Exemplos comuns do Prism incluem sua pré-visualização inicial e o código-fonte no HTML estático. Seus controles são habilitados quando os manipuladores ficam prontos. Exemplos imediatos permitem que o carregamento assíncrono alcance a fronteira externa do Lumen, que mantém a pré-visualização estática completa; eles não a substituem por um marcador de carregamento. Exemplos que exigem bibliotecas exclusivas de navegador oferecem explicitamente **Carregar exemplo**, em vez de falharem silenciosamente durante o build.
- O [explorador de arquitetura do Lumen](./architecture.md#explore-the-pipeline) exibe saídas reproduzíveis do compilador/corpus e uma interação React local real, utilizando o mesmo registro de exemplos do Prism.
- O índice da API filtra os símbolos públicos gerados por pacote, caminho de importação e tipo.
- O guia de autoria executa JavaScript editável dentro de um worker QuickJS limitado e renderiza um diagrama Mermaid com o motor real do navegador.
- Anotações de tipo e composição tipográfica matemática são geradas durante o build e permanecem legíveis sem JavaScript.
- O menu de temas oferece Claro, Escuro e Sistema. Ele memoriza o modo selecionado; Sistema acompanha alterações na preferência do sistema operacional. Os tokens de cor compartilhados são aplicados antes da montagem do cliente, e o PrismProvider gerencia as atualizações de tema em tempo real.
- A marca do cabeçalho se desdobra ao passar o cursor ou ao receber foco pelo teclado e retorna em seguida. Ela permanece imóvel quando a preferência de movimento reduzido está ativa.
- O inventário da API é buscado apenas quando sua island está presente na página.
- A seção ativa acompanha o documento em desktop e dispositivos móveis. Os breadcrumbs vinculam às páginas-pai publicadas. Em telas estreitas, **Nesta página** abre os links de seção e a exportação em Markdown. Páginas sem seções oferecem **Opções da página**.
- Anterior e Próxima seguem o menu à esquerda na ordem de leitura. Quando um link cruza uma fronteira de categoria, a linha de direção indica a categoria de destino.
- A navegação e o conteúdo das páginas permanecem como links comuns e HTML estático. Os controles de tema e busca são habilitados depois que seus manipuladores de cliente ficam prontos; o documento e a navegação continuam utilizáveis sem JavaScript.

O inventário da API é gerado a partir dos manifestos públicos de pacotes e reexportações TypeScript. Ele verifica se cada ponto de entrada possui um guia; ele não comprova que todo comportamento tenha um exemplo completo.

## Uma página para pessoas e ferramentas {#a-page-for-people-and-tools}

As abas interativas de formato de leitura e os links diretos para o espelho em Markdown nesta seção exigem o Lumen 0.4.8 ou posterior.

Escolha um formato para o guia de autoria. Todos os três links fazem parte do documento estático. Use as teclas de seta para alternar entre as abas, ou Home e End para ir diretamente para qualquer uma das extremidades.

:::tabs{label="Formatos públicos de leitura"}
:::tab{label="HTML" value="html"}
Use o [guia de autoria](./authoring.md) para testar o diagrama e o playground.
:::
:::tab{label="Markdown" value="markdown"}
Leia o [guia de autoria em Markdown](/pt-br/docs/lumen/authoring.md) para reutilizar seu texto e código.
:::
:::tab{label="Índice para agentes" value="agents"}
Encontre documentos públicos no [índice para agentes](https://omnitron.dev/llms.txt).
:::
:::

O Markdown abaixo produz este grupo. Adicione uma `syncKey` compartilhada a vários grupos em uma mesma página quando a mesma escolha deve acompanhar o leitor. Dê o mesmo `value` às opções correspondentes.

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

A migração registra o inventário de rotas e âncoras do site compilado anteriormente em `migration/url-contract.json`. A validação compara a nova saída com esse contrato e verifica os links internos no HTML emitido, incluindo alvos de fragmento. Alterações de conteúdo devem manter âncoras externamente úteis ou fornecer um redirecionamento explícito revisado.

### Pacotes de layout, busca e migração {#layout-search-and-migration-packages}

Este site compõe sua estrutura de página e busca local a partir de `@omnitron-dev/lumen-ui` e preserva a paridade de rotas do Docusaurus com `@omnitron-dev/lumen-migrate`:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Como funcionam os guias interativos {#interactive-guides}

O [passo a passo HTTP](../getting-started/quickstart.md#inside-the-call) usa duas chamadas capturadas do SDK publicado. Ambas vão para o mesmo serviço Titan local. Apenas a versão solicitada pelo cliente muda. A página consegue exibir a requisição, a resposta e os identificadores correspondentes sem uma API ativa.

O [construtor de comandos de stack](../omnitron/cli.md#inspect-one-stack) formata nomes e opções somente leitura no navegador. O Lumen renderiza um exemplo no servidor e ativa os controles quando você chega até eles. O layout utiliza a paleta compartilhada do Prism, navegação por títulos e controles de cópia. Estilos SSR comuns recebem impressão digital (fingerprint) uma vez por build. Listagens de código comuns omitem invólucros extras de linha, enquanto exemplos anotados os mantêm.

## Código-fonte e distribuição {#source-and-distribution}

O site e o framework ficam em repositórios separados. Leitores podem usar o HTML, o Markdown e o índice para agentes sem precisar de conta. O build do Pages baixa os pacotes anonimamente do [registro da Omnitron](../getting-started/package-registry.md). Ele verifica os arquivos compactados do gerenciador de pacotes em relação aos seus lockfiles e checa as versões fixadas com o OSV. Apenas a saída estática aceita vai para o Pages.

O CI instala as versões lançadas do Lumen e do Prism a partir do lockfile do site e, em seguida, verifica a documentação em relação ao commit exato do Omni registrado em `src/data/api-index.json`. Esse commit pode incluir APIs mais recentes da plataforma, mas já deve estar disponível no GitHub antes que o site seja enviado. O índice da API usa a mesma revisão para links de declaração. Uma verificação bem-sucedida do código-fonte local não garante que o CI consiga buscá-lo.

Use o fluxo normal do SDK da Omnitron para um checkout de desenvolvimento e versões lançadas de pacotes para distribuição. Um candidato a SDK não publicado deve ser qualificado explicitamente; um link de dependência local não é evidência de uma instalação reproduzível via registro. Exemplos ao vivo devem funcionar com o renderizador fixado no lockfile.

Consulte [contribuindo](../community/contributing.md) para ver o fluxo de trabalho do projeto e [compatibilidade](../reference/compatibility.md) para as versões suportadas.


## Veja também {#see-also}

- [Arquitetura do Lumen](./architecture.md)
- [Vitrine funcional](./showcase.md)
- [Comparação de engenharia](./comparison.md)
- [Autoria](./authoring.md)
