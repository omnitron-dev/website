---
id: "pt-br/lumen/this-site"
slug: "/pt-br/docs/lumen/this-site"
title: "Como este manual é construído"
description: "Veja como o omnitron.dev constrói, verifica e publica suas páginas, a busca local e as exportações em Markdown."
locale: "pt-br"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Como este manual é construído {#how-this-manual-is-built}

Este repositório consome a CLI comum do Lumen. Seu layout utiliza componentes de navegação do Lumen e a identidade compartilhada do Prism usada pelo Omnitron Console.

## O fluxo de build {#the-build-path}

1. A tarefa nativa `build` do Xec executa o Lumen e, em seguida, verifica as rotas emitidas. O arquivo `lumen.config.ts` declara os diretórios de documentos e páginas, o layout SSR, o registro compartilhado de islands e o ponto de entrada do cliente.
2. O Lumen analisa o corpus, resolve as rotas públicas e verifica links internos e âncoras.
3. A projeção para o público externo fornece as exportações em HTML, busca e Markdown.
4. Os exemplos React registrados são renderizados com o contexto da página durante o build, incluindo módulos com carregamento tardio (lazy). O Vite empacota o ponto de entrada do cliente declarado; o `LumenShell` mantém a pré-visualização estática visível até que sua substituição interativa seja confirmada.
5. A geração concluída substitui a saída anterior depois que todo o seu inventário é gravado. Uma verificação de conteúdo com falha mantém a geração anterior.

Não é necessário nenhum RPC de aplicação para ler ou pesquisar neste manual estático.

Os comandos de build, verificação, pré-visualização, desenvolvimento e exportação do corpus carregam o mesmo grafo executável do projeto, incluindo `import.meta.glob` e importações de código-fonte bruto. Integrações programáticas usam `withLumenProject(root, async ({ config, build }) => { ... })` e concluem seu trabalho antes que esse callback retorne.

O Vite compila juntos a configuração confiável, o layout e o renderizador. Componentes locais e pacotes importados compartilham as dependências peer do React do projeto. O Lumen mantém os módulos de servidor compilados em memória durante os builds e a inicialização da pré-visualização, incluindo importações lazy. Isso evita uma gravação em disco por chunk JavaScript. Os arquivos publicados, o inventário e o snapshot de pré-visualização ainda precisam de espaço em disco.

Os recursos do navegador entram por meio de `clientEntry`, `stylesheets` ou `publicDir`. O CSS importado pelo layout do servidor ou por exemplos registrados, incluindo suas fontes e imagens relativas, entra na mesma geração de saída verificada. O compilador preserva as fronteiras dos módulos lazy, de modo que um componente de navegador adiado não seja avaliado durante o build de uma pré-visualização estática não relacionada. Importações de URLs de recursos em JavaScript no lado do servidor exigem ativos inline ou URLs públicas explícitas; arquivos emitidos conflitantes fazem o build falhar.

### Pré-carregue a fonte que o navegador vai usar {#client-asset-url}

Suponha que uma folha de estilo do cliente faça referência a `./book.woff2` e esse arquivo esteja ao lado do seu módulo de layout. O build do cliente pode renomeá-lo com um hash de conteúdo. No layout do servidor, solicite a URL emitida a `clientAssetUrl` para que o pré-carregamento e a folha de estilo requisitem o mesmo arquivo.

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

Essa consulta não emite novos arquivos. A URL já inclui o prefixo de implantação. Omita o pré-carregamento se o binário tiver sido incorporado inline, se a origem mapear para múltiplas saídas, se o arquivo estiver ausente ou se o cliente não possuir metadados de build. No painel de rede do navegador, filtre por `woff2` e verifique se o pré-carregamento e o CSS compartilham a mesma requisição em uma visita a frio.

Para folhas de estilo idênticas de servidor e cliente no mesmo diretório de ativos, o Lumen pode reutilizar uma única URL em ambas as posições. Manter ambos os links preserva a cascata. Diretórios diferentes podem resolver URLs relativas de forma distinta, portanto esses recursos permanecem separados.

O Lumen também coleta o [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e o [posicionamento da barra lateral](../frontend/prism/components.md#sidebar-position) do Prism ao renderizar uma página. Nenhum deles precisa de um segundo script do site.

### Substitua uma geração completa {#replace-generation}

A publicação persiste um pequeno diário de recuperação antes de mover a saída anterior. Após uma interrupção, o próximo build ou comando de serviço verifica a propriedade e os hashes dos arquivos antes de manter a nova geração completa ou restaurar a geração anterior completa. `lumen serve` mantém um snapshot verificado até ser encerrado; reinicie-o para pré-visualizar um build posterior. Não aponte outro servidor de desenvolvimento para a saída mutável durante a reconstrução. Trata-se de uma substituição recuperável de diretório em um sistema de arquivos local macOS ou Linux, com uma breve janela durante a renomeação; a publicação no Windows não é suportada.

## O que é interativo {#what-is-interactive}

- O cabeçalho abre a caixa de diálogo de busca local do Lumen.
- Exemplos comuns do Prism incluem sua pré-visualização inicial e o código-fonte no HTML estático. Seus controles são habilitados quando os manipuladores ficam prontos. Exemplos imediatos permitem que o carregamento assíncrono alcance a fronteira externa do Lumen, que preserva a pré-visualização estática completa; eles não a substituem por um marcador de carregamento. Exemplos que exigem bibliotecas exclusivas do navegador oferecem explicitamente **Carregar exemplo**, em vez de falharem silenciosamente durante o build.
- O [explorador de arquitetura do Lumen](./architecture.md#explore-the-pipeline) exibe saídas reproduzíveis do compilador e do corpus, além de uma interação local real em React, usando o mesmo registro de exemplos do Prism.
- O índice de API filtra os símbolos públicos gerados por pacote, caminho de importação e tipo.
- O guia de autoria executa JavaScript editável dentro de um worker QuickJS limitado e renderiza um diagrama Mermaid com o motor real do navegador.
- Anotações de tipo e tipografia matemática são geradas durante o build e permanecem legíveis sem JavaScript.
- O menu de tema oferece Claro, Escuro e Sistema. Ele memoriza o modo selecionado; Sistema acompanha alterações na preferência do sistema operacional. Tokens de cor compartilhados são aplicados antes da montagem do cliente, e o PrismProvider gerencia as atualizações de tema em tempo real.
- A marca no cabeçalho se desdobra ao passar o cursor ou receber foco pelo teclado e retorna em seguida. Ela permanece imóvel quando a preferência por movimento reduzido está ativa.
- O inventário de API é buscado apenas quando sua island está presente na página.
- A seção ativa acompanha o documento em desktop e dispositivos móveis. Os breadcrumbs apontam para as páginas pai publicadas. Em telas estreitas, **Nesta página** abre os links de seção e a exportação em Markdown. Páginas sem seções oferecem **Opções da página**.
- Anterior e Próximo seguem o menu esquerdo na ordem de leitura. Quando um link cruza o limite de uma categoria, a linha de direção indica a categoria de destino.
- A navegação e o conteúdo das páginas permanecem como links comuns e HTML estático. Os controles de tema e busca são habilitados depois que seus manipuladores de cliente ficam prontos; o documento e a navegação permanecem utilizáveis sem JavaScript.

O inventário de API é gerado a partir dos manifestos públicos dos pacotes e das reexportações TypeScript. Ele verifica se cada ponto de entrada possui um guia; ele não comprova que cada comportamento tenha um exemplo completo.

## Uma página para pessoas e ferramentas {#a-page-for-people-and-tools}

As abas interativas de formato de leitura e os links diretos para o espelho em Markdown nesta seção exigem o Lumen 0.4.8 ou posterior.

Escolha um formato para o guia de autoria. Todos os três links fazem parte do documento estático. Use as teclas de seta para alternar entre as abas, ou Home e End para ir diretamente ao início ou ao fim.

:::tabs{label="Formatos públicos de leitura"}
:::tab{label="HTML" value="html"}
Use o [guia de autoria](./authoring.md) para testar o diagrama e o playground.
:::
:::tab{label="Markdown" value="markdown"}
Leia o [guia de autoria em Markdown](/pt-br/docs/lumen/authoring.md) para reutilizar seu texto e código.
:::
:::tab{label="Índice de agentes" value="agents"}
Encontre documentos públicos no [índice de agentes](https://omnitron.dev/llms.txt).
:::
:::

O Markdown abaixo produz esse grupo. Adicione uma `syncKey` compartilhada a vários grupos na mesma página quando a mesma escolha precisar acompanhar o leitor. Dê às opções correspondentes o mesmo `value`.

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

A migração registra o inventário de rotas e âncoras do site construído anteriormente em `migration/url-contract.json`. A validação compara a nova saída com esse contrato e verifica os links internos no HTML emitido, incluindo os alvos de fragmento. Alterações de conteúdo devem preservar âncoras úteis externamente ou fornecer um redirecionamento explícito revisado.

### Pacotes de layout, busca e migração {#layout-search-and-migration-packages}

Este site compõe sua estrutura de página e a busca local a partir de `@omnitron-dev/lumen-ui` e preserva a paridade de rotas do Docusaurus com `@omnitron-dev/lumen-migrate`:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Execute `@omnitron-dev/lumen-migrate` pela linha de comando para converter um corpus existente do Docusaurus com preparação atômica e verificar a paridade exata de rotas e âncoras:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Como funcionam os guias interativos {#interactive-guides}

O [passo a passo HTTP](../getting-started/quickstart.md#inside-the-call) usa duas chamadas capturadas do SDK publicado. Ambas vão para o mesmo serviço Titan local. Apenas a versão solicitada pelo cliente muda. A página consegue exibir a requisição, a resposta e os identificadores correspondentes sem uma API ativa.

O [construtor de comandos de stack](../omnitron/cli.md#inspect-one-stack) formata nomes e opções somente leitura no navegador. O Lumen renderiza um exemplo no servidor e ativa os controles quando você chega até eles. O layout usa a paleta compartilhada do Prism, navegação por títulos e controles de cópia. Estilos SSR comuns recebem assinatura de hash (fingerprint) uma única vez por build. Listagens de código comuns omitem wrappers de linha extras, enquanto exemplos anotados os mantêm.

## Código-fonte e distribuição {#source-and-distribution}

O site e o framework ficam em repositórios separados. Os leitores podem usar o HTML, o Markdown e o índice de agentes sem uma conta. O build do Pages baixa pacotes anonimamente do [registro do Omnitron](../getting-started/package-registry.md). Ele verifica os pacotes do gerenciador contra seus lockfiles e checa as versões travadas com o OSV. Apenas a saída estática aprovada vai para o Pages.

A CI instala as versões publicadas do Lumen e do Prism a partir do lockfile do site e verifica a documentação contra o commit exato do Omni registrado em `src/data/api-index.json`. Esse commit pode incluir APIs mais recentes da plataforma, mas já deve estar disponível no GitHub antes de o site ser enviado. O índice de API usa a mesma revisão para links de declaração. Uma verificação bem-sucedida do código-fonte local não garante que a CI consiga obtê-lo.

Use o fluxo normal do SDK do Omnitron para um checkout de desenvolvimento e versões publicadas dos pacotes para distribuição. Um candidato de SDK não publicado deve ser qualificado explicitamente; um vínculo de dependência local não é evidência de uma instalação reproduzível a partir do registro. Exemplos ao vivo precisam funcionar com o renderizador travado no lockfile.

Consulte [contribuição](../community/contributing.md) para o fluxo de trabalho do projeto e [compatibilidade](../reference/compatibility.md) para as versões suportadas.


## Veja também {#see-also}

- [Arquitetura do Lumen](./architecture.md)
- [Vitrine funcional](./showcase.md)
- [Comparação de engenharia](./comparison.md)
- [Autoria](./authoring.md)
