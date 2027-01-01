---
id: "pt-br/lumen/authoring"
slug: "/pt-br/docs/lumen/authoring"
title: "Escrevendo com o Lumen"
description: "Escreva uma página Lumen com links, abas, exemplos executáveis, matemática e diagramas."
locale: "pt-br"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Escrevendo com o Lumen {#authoring-with-lumen}

Mantenha o documento útil como HTML estático. Adicione uma ilha onde a interação ajuda o leitor a inspecionar um resultado.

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

Uma barra inicial torna `slug` uma rota absoluta do site. Um slug relativo é resolvido a partir do diretório do documento. Um arquivo `index.md` usa a rota pai. `id` nomeia o documento no corpus e na barra lateral; ele é separado da rota pública.

Use IDs explícitos de título quando outras páginas ou leitores externos dependerem de um link. Títulos automáticos repetidos recebem sufixos numéricos exclusivos. IDs explícitos duplicados geram erros.

### Esquema de frontmatter e projeção de acesso {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, com limites rígidos
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` e `custom_edit_url` (com `.passthrough()`,
pelo qual chaves adicionais como `locale` passam para o carregador de corpus).

A projeção de acesso usa `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), falhando de forma
fechada com `FRONTMATTER_INVALID_ACCESS` para valores não reconhecidos. Você
também pode restringir um título ou bloco individual com um atributo `access` /
`data-access` — restringir um título remove toda a sua seção e subseções
aninhadas antes da exportação para HTML, busca ou Markdown.

## Uma fonte, múltiplos leitores {#one-source-multiple-readers}

O Lumen oferece suporte a seis tipos integrados de aviso (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) usando a sintaxe `:::<kind>{title="..."}`:

:::note{title="Mantenha o contrato visível"}
Mantenha a propriedade do estado, os pré-requisitos, o comportamento em falhas e a limpeza junto ao exemplo. A busca e as exportações para agentes veem a mesma árvore pública do documento.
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

Abra **Fonte do diagrama** abaixo do desenho para ver sua entrada Mermaid. É a mesma entrada que o navegador renderiza.

Diagramas Mermaid usam o mecanismo real do navegador, incluindo seus layouts ELK.
O HTML estático preserva o código-fonte legível do diagrama. O cliente registra
`MermaidDiagram` e carrega o mecanismo quando a ilha se torna visível; diagramas
inválidos exibem um erro e preservam seu código-fonte. O auxiliar compartilhado está
disponível em `@omnitron-dev/lumen-ast/diagrams`. Ele requer um DOM de navegador
para renderização SVG; atualmente, as exportações para PDF e Markdown preservam o
código-fonte do diagrama. Coloque rótulos com pontuação entre aspas, por exemplo
`A["Infrastructure (Docker / bare-metal)"]`. Códigos de escape do Mermaid usam
`#quot;` ou `#40;`, sem o prefixo HTML `&`. Em telas estreitas, role o diagrama
horizontalmente ou expanda seu código-fonte.

## Árvores de arquivos {#file-trees}

Use o bloco integrado de árvore de arquivos para estruturas de diretórios. Mantenha
os nomes de arquivos em código embutido e as descrições em Markdown comum. A partir
do Lumen 0.4.8, pastas com filhos usam controles nativos de exibição acessíveis
por teclado e iniciam expandidas.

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

O bloco é renderizado como HTML estático. Listas aninhadas, nomes de arquivos e
anotações permanecem legíveis na busca e nas exportações para Markdown e PDF;
arquivos não são links simulados. Esta é uma diretiva de compilação do Lumen. O
Prism ResearchEditor a preserva como fonte opaca; o leitor autônomo
ResearchDocument relata uma diretiva desconhecida em vez de renderizar uma árvore
de arquivos.

## Ilhas React seletivas {#selective-react-islands}

Um widget PDX declara props literais. O ponto de entrada de cliente do site registra seu componente React com `LumenShell`; o runtime compartilhado do portal o ativa no gatilho declarado.

```jsx
<ApiExplorer hydrate="load" />
```

O [explorador de API](../reference/api-index.mdx) deste site é uma ilha funcional apoiada por um inventário público de exportações gerado. O restante do documento permanece renderizado no servidor e legível sem JavaScript.

Os gatilhos de ativação suportados são `load`, `idle`, `visible`, `interaction` e
gatilhos de eventos DOM personalizados (`on<event>`, por exemplo `onopen-inspector`,
apoiado por `setupEventTrigger`).
As props atravessam uma fronteira JSON estrita compartilhada entre SSR e o navegador
por meio de `@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`,
máximo de `64` níveis de aninhamento). Valores não suportados, ciclos e props acima
do limite falham explicitamente; eles não são convertidos silenciosamente em valores
diferentes. Expressões arbitrárias de documento não são código de aplicação. Importe e
registre os componentes da aplicação no ponto de entrada confiável do cliente.

## Código-fonte de componente {#component-source}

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
`ComponentExample`, seu controle nativo de exibição Source e o controle Reset estão disponíveis a partir do Lumen 0.4.8. O isolamento de erros da pré-visualização, o destaque progressivo de sintaxe e o ponto de entrada `@omnitron-dev/lumen-ast/highlight` exigem o Lumen 0.4.9 ou posterior.
:::

Source usa um controle de exibição nativo e permanece legível antes da hidratação. Reset remonta a pré-visualização mantendo o código-fonte aberto; um erro de renderização no cliente fica contido na pré-visualização para que Source e Reset continuem disponíveis. O controle de cópia preserva o texto original, os comentários e as quebras de linha. O [catálogo do Prism](../frontend/prism/components.md) usa essa mesma moldura.

`CodeBlock` adiciona cores de sintaxe claras e escuras quando seu código-fonte se torna visível. Ele usa o ponto de entrada seguro para navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode(code, language?, { signal? })` e tipos de tokens literais e carrega a gramática da linguagem solicitada sob demanda. Passar um `AbortSignal` compartilha o download da gramática entre chamadores enquanto ignora a tokenização quando a navegação ou alterações de props substituem o bloco (`CodeBlock` passa automaticamente um sinal com escopo de efeito). O compilador TypeScript e o Twoslash ficam fora do bundle do cliente. Linguagens desconhecidas permanecem como texto simples; uma falha no download da gramática exibe um status ao lado do código-fonte completo.

A partir da versão 0.4.12, as cores de sintaxe são independentes da carga da máquina. A tokenização usa um orçamento determinístico de entrada: até 2.500 linhas (as primeiras 400 para blocos maiores), 2.048 caracteres por linha e 131.072 caracteres no total. Ela para antes da primeira linha que excede o orçamento e mantém essa linha e todo o código-fonte seguinte como um único nó de texto simples, preservando as unidades de código UTF-16 exatas e as quebras de linha `\n`/`\r\n`/`\r`. A cópia sempre preserva o código-fonte original completo e as quebras de linha. O controlador de cópia do `LumenShell` (`DocumentCode`) rastreia a propriedade do host incrementalmente em um `WeakMap` (remoções não relacionadas do DOM não reexaminam os blocos de código), oculta os controles de cópia dentro de regiões `contenteditable="true"` e os restaura quando o modo editável termina, e atualiza os alvos de cópia de forma limpa quando um `<pre>` é substituído ou movido para dentro de `.lumen-doc`.

Blocos de código também suportam comentários mágicos de linha (`parseCodeDirectives` em
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (adição no diff),
`[!code --]` (remoção no diff) e `[!code focus]` em comentários `//`, `#` ou `/* */`.

## Inspecione tipos inferidos {#inspect-inferred-types}

Um bloco `typescript twoslash` solicita análise do serviço de linguagem real do TypeScript. O acento circunflexo aponta para o símbolo na linha anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

A anotação acima é gerada durante a compilação deste site. Ela não é um rótulo de tipo escrito à mão. A análise usa as bibliotecas padrão empacotadas do compilador em um arquivo virtual isolado; ela não executa o código nem importa as dependências do workspace deste site.

## Documentos matemáticos {#mathematical-documents}

Matemática em linha como $E = mc^2$ e equações em bloco usam KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

O ponto de entrada de cliente deste site importa `@omnitron-dev/prism/components/research/styles.css`, de modo que o Vite publica a folha de estilos matemática compartilhada e suas fontes junto com os demais recursos locais. Nenhuma CDN de fontes é necessária.

### Ambientes matemáticos formais e referências cruzadas inteligentes {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` oferece suporte a dez tipos de ambientes matemáticos formais
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) com os
atributos `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` conduzem a numeração automática e o vínculo de
provas entre documentos.

**Referências cruzadas inteligentes** em linha (`@<domain>:<target>`, como
`@thm:spectral-decomp` ou `@api:CorpusGraph#resolveAnchor`) são analisadas por
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e resolvidas
contra o grafo do corpus.

Para um artigo, defina `pdf.paperSections` com os IDs de documento ou caminhos de origem desejados e execute:

```bash
lumen pdf --outDir papers
```

O comando grava um PDF por documento público selecionado usando o compilador offline Typst (`compileTypst(ast, options)` de `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configuram `paperSize` (padrão `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizado (até `16` arquivos / `32 MiB`), `timeoutMs` (padrão `30_000`, máximo `120_000`) e `signal`. As fontes offline incluídas são `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limites rígidos limitam o código-fonte Typst a `2 MiB`, o PDF emitido a `64 MiB`, equações individuais a `32 KiB` e a concorrência a `4` workers. O diretório de saída é obrigatório; uma seleção pública vazia ou uma entrada `pdf.paperSections` desconhecida falha antes da compilação. Os IDs dos documentos determinam os nomes dos arquivos PDF dentro desse diretório; caminhos absolutos e travessia de diretórios são rejeitados. Comandos matemáticos sem suporte falham explicitamente. `katexMacros` de HTML não definem macros de PDF; blocos de diagrama preservam seu código-fonte na saída em PDF.

Use `lumen types --outDir generated` para exportar uniões TypeScript de IDs de documentos públicos, rotas e IDs de objetos matemáticos. Um corpus intencionalmente vazio produz uniões `never`. Ambos os comandos de exportação rejeitam erros de análise e substituem completamente a geração anterior por meio do publicador verificado do Lumen. Uma compilação com falha preserva a saída anterior. Use um diretório dedicado para cada exportação, separado da saída do site estático e de seus ancestrais ou descendentes.

O diretório de origem configurado (`docs` por padrão) deve existir. Ele pode estar vazio, inclusive em um site que tenha conteúdo apenas em `pagesDir`; um diretório de páginas explicitamente configurado também deve existir. Um diretório ausente é um erro, não um corpus vazio.

## Execute um exemplo isolado {#run-an-isolated-example}

Este trecho JavaScript é executado dentro de um worker dedicado do navegador com um
runtime QuickJS sem capacidades privilegiadas. Ele não tem acesso à rede, DOM, sistema
de arquivos nem credenciais do host. Editar o trecho altera apenas este exemplo local;
ele não faz chamadas a nenhum serviço Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

O editor acima inicia com o valor literal de `code` deste widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Execute a expressão inicial para produzir `[2, 4, 6]`. Altere o multiplicador e execute novamente. Redefina a expressão recarregando a página. Um tempo limite esgotado ou uma expressão inválida aparece na área de resultados; uma execução subsequente inicia uma nova execução limpa.

Aplicações que incorporam seu próprio playground interativo podem usar `NetronPlayground`
e `executeSandboxedCode` de `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Leitura de conteúdo largo {#reading-wide-content}

Código, tabelas, diagramas e a lista de símbolos da API mantêm sua própria rolagem nativa.
As barras de rolagem internas permanecem finas e aparecem ao passar o cursor ou ao receber foco via teclado sem
alterar o layout. Os modos de toque e alto contraste mantêm a visibilidade nativa.
Use Tab para alcançar um bloco de código, tabela ou diagrama e, em seguida, as setas para rolar; árvores
de arquivos usam seus controles de expansão existentes. O HTML estático continua utilizável
sem JavaScript no cliente.

Em uma tabela Markdown, a linha de hifens marca os cabeçalhos das colunas. Adicione dois-pontos ao final para alinhar uma coluna numérica à direita, ou dois-pontos em ambas as extremidades para centralizá-la. Este manual inclui a correção do renderizador do Lumen que preserva essas escolhas em HTML e PDF. Seu espelho em Markdown mantém o alinhamento original. Você pode inspecionar a tabela na [lista de pacotes](../reference/packages.md).

## Verifique o resultado {#verify-the-result}

Execute `lumen check` enquanto escreve e, depois, faça o build e inspecione a saída real. Um parser aceitar um widget não é evidência de que o componente registrado foi carregado; exercite-o na pré-visualização de produção. Verifique o foco via teclado, viewports estreitas e ambos os temas de cores.

## Pontos de entrada programáticos de AST e UI {#programmatic-ast-and-ui}

Ferramentas de build personalizadas, editores e ilhas interativas podem consumir o compilador
de AST subjacente e os primitivos de UI diretamente, sem precisar chamar a CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` mapeia intervalos UTF-16
semiabertos baseados em zero (`LumenTextRange`) em qualquer direção (`'text'` →
`'source'` ou `'source'` → `'text'`), admitindo apenas normalização de quebras de linha CRLF/CR → LF
e retornando `{ kind: 'unavailable', reason }` sempre que as posições
estiverem ausentes, o texto tiver sido transformado, os limites forem inválidos ou uma fronteira dividir um
par CRLF/surrogate.

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` e guardas de tipo da AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (mantém a seleção por teclado e `aria-activedescendant` restritos às linhas visíveis durante a rolagem), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Veja também {#see-also}

- [Arquitetura e limites de verificação](./architecture.md)
- [Demonstração funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [Build deste site](./this-site.md)
