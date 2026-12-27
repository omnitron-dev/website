---
id: "pt-br/lumen/authoring"
slug: "/pt-br/docs/lumen/authoring"
title: "Escrevendo com Lumen"
description: "Escreva uma página no Lumen com links, abas, exemplos executáveis, fórmulas matemáticas e diagramas."
locale: "pt-br"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Escrevendo com Lumen {#authoring-with-lumen}

Mantenha o documento útil como HTML estático. Adicione uma ilha onde a interação ajude o leitor a inspecionar um resultado.

## Rotas e títulos estáveis {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Uma barra inicial torna o `slug` uma rota absoluta do site. Um slug relativo é resolvido a partir do diretório do documento. Um `index.md` usa a sua rota pai. `id` nomeia o documento no corpus e na barra lateral; ele é separado da rota pública.

Use IDs de título explícitos quando outras páginas ou leitores externos dependerem de um link. Títulos automáticos repetidos recebem sufixos numéricos únicos. IDs explícitos duplicados são erros.

## Uma fonte, múltiplos leitores {#one-source-multiple-readers}

:::note{title="Mantenha o contrato visível"}
Informe a propriedade do estado, os pré-requisitos, o comportamento em falhas e a limpeza ao lado do exemplo. A pesquisa e as exportações para agentes veem a mesma árvore de documentos pública.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Abra **Diagram source** abaixo do desenho para ver sua entrada Mermaid. É a mesma entrada que o navegador renderiza.

Os diagramas Mermaid usam a engine real do navegador, incluindo seus layouts ELK. O HTML estático preserva o código-fonte legível do diagrama. O cliente registra `MermaidDiagram` e carrega a engine quando a ilha se torna visível; diagramas inválidos exibem um erro e mantêm seu código-fonte. O auxiliar compartilhado está disponível em `@omnitron-dev/lumen-ast/diagrams`. Ele exige um DOM de navegador para renderização em SVG; as exportações em PDF e Markdown atualmente mantêm o código-fonte do diagrama. Coloque rótulos com pontuação entre aspas, por exemplo `A["Infrastructure (Docker / bare-metal)"]`. Códigos de escape do Mermaid usam `#quot;` ou `#40;`, sem o prefixo `&` do HTML. Em telas estreitas, role o diagrama horizontalmente ou expanda seu código-fonte.

## Árvores de arquivos {#file-trees}

Use o bloco de árvore de arquivos integrado para layouts de diretórios. Mantenha os nomes de arquivo em código em linha e as descrições em Markdown comum. A partir do Lumen 0.4.8, pastas com filhos usam controles nativos de expansão acessíveis por teclado e iniciam expandidas.

:::filetree{title="my-service/"}
- `src/` — código-fonte da aplicação
  - `main.ts` — ponto de entrada
  - `modules/`
    - `users.module.ts` — módulo de funcionalidade
- `package.json` — dependências e comandos
:::

Copie este Markdown para reproduzir a árvore:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

O bloco é renderizado como HTML estático. Listas aninhadas, nomes de arquivo e anotações permanecem legíveis na pesquisa e nas exportações em Markdown e PDF; arquivos não são links falsos. Esta é uma diretiva de build do Lumen. O Prism ResearchEditor a preserva como código-fonte opaco; o leitor autônomo ResearchDocument relata uma diretiva desconhecida em vez de renderizar uma árvore de arquivos.

## Ilhas React seletivas {#selective-react-islands}

Um widget PDX declara props literais. A entrada de cliente do site registra seu componente React com o `LumenShell`; o runtime de portal compartilhado o ativa no gatilho declarado.

```jsx
<ApiExplorer hydrate="load" />
```

O [explorador de API](../reference/api-index.mdx) deste site é uma ilha funcional apoiada por um inventário gerado de exportações públicas. O restante do documento permanece renderizado no servidor e legível sem JavaScript.

Os gatilhos de ativação suportados são `load`, `idle`, `visible` e `interaction`. As props atravessam um limite estrito de JSON compartilhado entre SSR e navegador por meio de `@omnitron-dev/lumen-ast/islands`. Valores não suportados, ciclos e props acima do limite de tamanho falham explicitamente; eles não são convertidos silenciosamente em valores diferentes. Expressões arbitrárias de documento não são código de aplicação. Importe e registre componentes de aplicação na entrada de cliente confiável.

## Código-fonte do componente {#component-source}

Use `ComponentExample` de `@omnitron-dev/lumen-ui/blocks` para manter uma pré-visualização React confiável ao lado do módulo exato que a implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisitos de versão"}
`ComponentExample`, seu controle expansível nativo Source e o controle Reset estão disponíveis a partir do Lumen 0.4.8. O isolamento de erros da pré-visualização, o destaque de sintaxe progressivo e o ponto de entrada `@omnitron-dev/lumen-ast/highlight` exigem o Lumen 0.4.9 ou posterior.
:::

Source usa um controle expansível nativo e permanece legível antes da hidratação. Reset remonta a pré-visualização mantendo o código-fonte aberto; um erro de renderização no cliente permanece na pré-visualização para que Source e Reset continuem disponíveis. O controle de cópia preserva o texto original, os comentários e as quebras de linha. O [catálogo do Prism](../frontend/prism/components.md) usa essa mesma moldura.

`CodeBlock` adiciona cores de sintaxe claras e escuras quando seu código-fonte se torna visível. Ele usa o ponto de entrada seguro para navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode` e tipos literais de token e carrega a gramática da linguagem solicitada sob demanda. O compilador TypeScript e o Twoslash ficam fora do bundle de cliente. Linguagens desconhecidas permanecem como texto simples; uma falha no download da gramática exibe um status ao lado do código-fonte completo.

A partir da versão 0.4.12, as cores de sintaxe são independentes da carga da máquina. A tokenização usa um orçamento de entrada determinístico: até 2.500 linhas (as primeiras 400 para blocos maiores), 2.048 caracteres por linha e 131.072 caracteres no total. Ela para antes da primeira linha que exceder o orçamento e mantém essa linha e todo o código seguinte como texto simples. A cópia sempre preserva o código-fonte original completo e as quebras de linha.

## Inspecionar tipos inferidos {#inspect-inferred-types}

Um bloco cercado `typescript twoslash` solicita análise diretamente do serviço de linguagem real do TypeScript. O acento circunflexo aponta para o símbolo na linha anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

A anotação acima é gerada durante o build deste site. Ela não é um rótulo de tipo escrito à mão. A análise usa as bibliotecas padrão empacotadas do compilador em um arquivo virtual isolado; ela não executa o código nem importa as dependências de workspace deste site.

## Documentos matemáticos {#mathematical-documents}

Matemática em linha, como $E = mc^2$, e equações em bloco usam KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

A entrada de cliente deste site importa `@omnitron-dev/prism/components/research/styles.css`, portanto o Vite publica a folha de estilos matemática compartilhada e suas fontes junto com os demais ativos locais. Nenhuma CDN de fontes é necessária.

Para gerar um artigo, defina `pdf.paperSections` com os IDs de documento ou caminhos de origem desejados e execute:

```bash
lumen pdf --outDir papers
```

O comando grava um PDF por documento público selecionado usando o compilador offline Typst. O diretório de saída é obrigatório; uma seleção pública vazia ou uma entrada desconhecida em `pdf.paperSections` falha antes da compilação. Os IDs dos documentos determinam os nomes dos arquivos PDF dentro desse diretório; caminhos absolutos e travessia de diretório são rejeitados. Comandos matemáticos não suportados falham explicitamente. `katexMacros` do HTML não definem macros de PDF; blocos de diagrama mantêm seu código-fonte na saída PDF.

Use `lumen types --outDir generated` para exportar uniões TypeScript de IDs de documentos públicos, rotas e IDs de objetos matemáticos. Um corpus intencionalmente vazio produz uniões `never`. Ambos os comandos de exportação rejeitam erros de parsing e substituem toda a geração anterior pelo publicador verificado do Lumen. Uma compilação malsucedida preserva a saída anterior. Use um diretório dedicado para cada exportação, separado da saída do site estático e de seus ancestrais ou descendentes.

O diretório de origem configurado (`docs` por padrão) deve existir. Ele pode estar vazio, incluindo um site que tenha conteúdo apenas em `pagesDir`; um diretório de páginas configurado explicitamente também deve existir. Um diretório ausente é um erro, não um corpus vazio.

## Executar um exemplo isolado {#run-an-isolated-example}

Este trecho JavaScript é executado dentro de um worker dedicado do navegador com um runtime QuickJS sem capacidades privilegiadas. Ele não tem acesso à rede, DOM, sistema de arquivos ou credenciais do host. Editar o trecho altera apenas este exemplo local; ele não chama nenhum serviço do Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

O editor acima começa com o valor literal de `code` deste widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Execute a expressão inicial para produzir `[2, 4, 6]`. Altere o multiplicador e execute novamente. Redefina a expressão recarregando a página. Um tempo limite excedido ou uma expressão inválida aparece na área de resultado; uma execução subsequente inicia uma nova execução.

## Leitura de conteúdo largo {#reading-wide-content}

Código, tabelas, diagramas e a lista de símbolos da API mantêm sua própria rolagem nativa. As barras de rolagem internas permanecem finas e aparecem ao passar o mouse ou ao receber foco pelo teclado, sem alterar o layout. Os modos de toque e alto contraste mantêm a visibilidade nativa. Use Tab para alcançar um bloco de código, tabela ou diagrama e, em seguida, as setas para rolar; árvores de arquivos usam seus controles de expansão existentes. O HTML estático permanece utilizável sem JavaScript no cliente.

Em uma tabela Markdown, a linha de hífens marca os cabeçalhos das colunas. Adicione dois-pontos à direita para alinhar à direita uma coluna numérica, ou dois-pontos em ambas as extremidades para centralizá-la. Este manual traz a correção do renderizador do Lumen que preserva essas escolhas em HTML e PDF. Seu espelho Markdown mantém o alinhamento original. Você pode inspecionar a tabela na [lista de pacotes](../reference/packages.md).

## Verificar o resultado {#verify-the-result}

Execute `lumen check` durante a escrita e, em seguida, faça o build e inspecione a saída real. Um parser aceitar um widget não é evidência de que seu componente registrado foi carregado; exercite-o na pré-visualização de produção. Verifique o foco pelo teclado, viewports estreitos e ambos os temas de cores.

## Pontos de entrada programáticos de AST e UI {#programmatic-ast-and-ui}

Ferramentas de build personalizadas, editores e ilhas interativas podem consumir diretamente o compilador AST subjacente e as primitivas de UI sem precisar invocar a CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Veja também {#see-also}

- [Arquitetura e limites de verificação](./architecture.md)
- [Vitrine funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [O build deste site](./this-site.md)
