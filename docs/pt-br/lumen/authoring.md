---
id: "pt-br/lumen/authoring"
slug: "/pt-br/docs/lumen/authoring"
title: "Escrevendo com o Lumen"
description: "Escreva uma página Lumen com links, abas, exemplos executáveis, matemática e diagramas."
locale: "pt-br"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Escrevendo com o Lumen {#authoring-with-lumen}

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

Uma barra inicial torna `slug` uma rota absoluta do site. Um slug relativo é resolvido a partir do diretório do documento. Um arquivo `index.md` usa a rota pai. `id` nomeia o documento no corpus e na barra lateral; ele é separado da rota pública.

Use IDs de título explícitos quando outras páginas ou leitores externos dependerem de um link. Títulos automáticos repetidos recebem sufixos numéricos exclusivos. IDs explícitos duplicados geram erro.

### Esquema de frontmatter e projeção de acesso {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, com limites rígidos
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` e `locale`.

A projeção de acesso usa `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), falhando de forma fechada
com `FRONTMATTER_INVALID_ACCESS` para valores não reconhecidos. Você também pode restringir
um título ou bloco individual com um atributo `access` / `data-access` —
restringir um título remove toda a sua seção e subseções aninhadas antes da
exportação para HTML, pesquisa ou Markdown.

## Uma fonte, múltiplos leitores {#one-source-multiple-readers}

O Lumen oferece suporte a seis tipos integrados de admonition (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) usando a sintaxe `:::<kind>{title="..."}`:

:::note{title="Mantenha o contrato visível"}
Informe a posse de estado, pré-requisitos, comportamento em falhas e limpeza ao lado do exemplo. A pesquisa e as exportações para agentes enxergam a mesma árvore pública de documentos.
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

Os diagramas Mermaid usam o mecanismo real do navegador, incluindo seus layouts ELK. O HTML
estático preserva o código-fonte legível do diagrama. O cliente registra `MermaidDiagram` e
carrega o mecanismo quando a ilha fica visível; diagramas inválidos exibem um erro
e mantêm seu código-fonte. O auxiliar compartilhado está disponível em
`@omnitron-dev/lumen-ast/diagrams`. Ele requer um DOM de navegador para renderização SVG;
atualmente, as exportações em PDF e Markdown preservam o código-fonte do diagrama. Coloque rótulos com pontuação entre aspas, por exemplo `A["Infrastructure (Docker / bare-metal)"]`. Os códigos de escape do Mermaid usam `#quot;` ou `#40;`, sem o prefixo `&` do HTML. Em telas estreitas, role o diagrama horizontalmente ou expanda seu código-fonte.

## Árvores de arquivos {#file-trees}

Use o bloco integrado de árvore de arquivos para estruturas de diretórios. Mantenha nomes de arquivos em código
em linha e descrições em Markdown comum. A partir do Lumen 0.4.8, pastas com
itens filhos usam controles nativos de exibição acessíveis por teclado e iniciam expandidas.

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

O bloco é renderizado como HTML estático. Listas aninhadas, nomes de arquivos e anotações permanecem
legíveis nas exportações de pesquisa, Markdown e PDF; arquivos não são links simulados.
Esta é uma diretiva de build do Lumen. O Prism ResearchEditor a preserva como fonte
opaca; o leitor autônomo ResearchDocument relata uma diretiva desconhecida
em vez de renderizar uma árvore de arquivos.

## Ilhas React seletivas {#selective-react-islands}

Um widget PDX declara props literais. A entrada do cliente do site registra seu componente React no `LumenShell`; o runtime de portal compartilhado o ativa no gatilho declarado.

```jsx
<ApiExplorer hydrate="load" />
```

O [explorador de API](../reference/api-index.mdx) deste site é uma ilha funcional apoiada por um inventário gerado de exportações públicas. O restante do documento permanece renderizado no servidor e legível sem JavaScript.

Os gatilhos de ativação suportados são `load`, `idle`, `visible`, `interaction` e
gatilhos de eventos DOM personalizados (`on<event>`, por exemplo `onopen-inspector`, apoiados por
`setupEventTrigger`).
As props cruzam uma fronteira JSON estrita compartilhada entre SSR e o navegador por meio de
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, máximo de
`64` níveis de aninhamento). Valores não suportados, ciclos e props acima do limite
falham explicitamente; eles não são convertidos silenciosamente em valores diferentes. Expressões arbitrárias de documento não são código de aplicação. Importe e registre os componentes da aplicação na entrada confiável do cliente.

## Código-fonte de componentes {#component-source}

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
`ComponentExample`, seu controle nativo de exibição de código-fonte e o controle Reset estão disponíveis a partir do Lumen 0.4.8. O isolamento de erros da pré-visualização, o realce de sintaxe progressivo e a entrada `@omnitron-dev/lumen-ast/highlight` exigem o Lumen 0.4.9 ou posterior.
:::

O código-fonte usa um controle nativo de exibição e permanece legível antes da hidratação. Reset remonta a pré-visualização mantendo o código-fonte aberto; um erro de renderização no cliente permanece na pré-visualização para que Source e Reset continuem disponíveis. O controle de cópia preserva o texto original, os comentários e as quebras de linha. O [catálogo do Prism](../frontend/prism/components.md) usa essa mesma estrutura.

`CodeBlock` adiciona cores de sintaxe claras e escuras quando seu código-fonte fica visível. Ele usa a entrada segura para navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode(code, language?, { signal? })` e tipos literais de token, e carrega a gramática da linguagem solicitada sob demanda. Passar um `AbortSignal` compartilha o download da gramática entre os chamadores enquanto ignora a tokenização quando a navegação ou mudanças de props substituem o bloco (`CodeBlock` passa automaticamente um sinal com escopo de efeito). O compilador TypeScript e o Twoslash permanecem fora do bundle do cliente. Linguagens desconhecidas permanecem como texto simples; uma falha no download da gramática exibe um status ao lado do código-fonte completo.

A partir da versão 0.4.12, as cores de sintaxe independem da carga da máquina. A tokenização usa um orçamento de entrada determinístico: até 2.500 linhas (as primeiras 400 para blocos maiores), 2.048 caracteres por linha e 131.072 caracteres no total. Ela para antes da primeira linha que excede o orçamento e mantém essa linha e todo o código seguinte como um único nó de texto simples preservando unidades de código UTF-16 exatas e finais de linha `\n`/`\r\n`/`\r`. A cópia sempre preserva o código-fonte original completo e os finais de linha. O controlador de controle de cópia do `LumenShell` (`DocumentCode`) rastreia a posse do host de forma incremental em um `WeakMap` (remoções não relacionadas do DOM não reexaminam blocos de código), oculta controles de cópia dentro de regiões `contenteditable="true"` e os restaura quando o modo editável termina, além de atualizar os alvos de cópia de forma limpa quando um `<pre>` é substituído ou movido para `.lumen-doc`.

Blocos de código também oferecem suporte a comentários mágicos de linha (`parseCodeDirectives` em
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff adicionado),
`[!code --]` (diff removido) e `[!code focus]` em comentários `//`, `#` ou `/* */`.

## Inspecionar tipos inferidos {#inspect-inferred-types}

Um bloco `typescript twoslash` solicita análise diretamente do serviço de linguagem TypeScript real. O cursor circunflexo aponta para o símbolo na linha anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

A anotação acima é gerada durante o build deste site. Ela não é um rótulo de tipo escrito à mão. A análise usa as bibliotecas padrão empacotadas do compilador em um arquivo virtual autônomo; ela não executa o código nem importa as dependências de workspace deste site.

## Documentos matemáticos {#mathematical-documents}

Matemática em linha como $E = mc^2$ e equações em bloco usam KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

A entrada do cliente deste site importa `@omnitron-dev/prism/components/research/styles.css`, de modo que o Vite publica a folha de estilos matemática compartilhada e suas fontes junto com os outros ativos locais. Nenhuma CDN de fontes é necessária.

### Ambientes matemáticos formais e referências cruzadas inteligentes {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` oferece suporte a dez tipos formais de ambientes matemáticos
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) com
os atributos `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` conduzem a numeração automática e a vinculação
de provas entre documentos.

As **referências cruzadas inteligentes** em linha (`@<domain>:<target>`, como
`@thm:spectral-decomp` ou `@api:CorpusGraph#resolveAnchor`) são analisadas por
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e resolvidas
contra o grafo do corpus.

Para um artigo, defina `pdf.paperSections` com os IDs de documento ou caminhos de origem desejados e execute:

```bash
lumen pdf --outDir papers
```

O comando grava um PDF por documento público selecionado usando o compilador offline Typst (`compileTypst(ast, options)` de `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configuram `paperSize` (padrão `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizado (até `16` arquivos / `32 MiB`), `timeoutMs` (padrão `30_000`, máximo `120_000`) e `signal`. As fontes offline empacotadas são `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limites rígidos limitam o código-fonte Typst a `2 MiB`, o PDF emitido a `64 MiB`, equações individuais a `32 KiB` e a concorrência a `4` workers. O diretório de saída é obrigatório; uma seleção pública vazia ou uma entrada `pdf.paperSections` desconhecida falha antes da compilação. Os IDs dos documentos determinam os nomes de arquivo PDF dentro desse diretório; caminhos absolutos e travessia de diretórios são rejeitados. Comandos matemáticos não suportados falham explicitamente. `katexMacros` de HTML não definem macros de PDF; blocos de diagrama preservam seu código-fonte na saída em PDF.

Use `lumen types --outDir generated` para exportar uniões TypeScript de IDs de documentos públicos, rotas e IDs de objetos matemáticos. Um corpus intencionalmente vazio produz uniões `never`. Ambos os comandos de exportação rejeitam erros de análise e substituem toda a geração anterior por meio do publicador verificado do Lumen. Uma compilação com falha preserva a saída anterior. Use um diretório dedicado para cada exportação, separado da saída do site estático e de seus ancestrais ou descendentes.

O diretório de origem configurado (`docs` por padrão) deve existir. Ele pode estar vazio, incluindo um site que tenha conteúdo apenas em `pagesDir`; um diretório de páginas configurado explicitamente também deve existir. Um diretório ausente é um erro, não um corpus vazio.

## Execute um exemplo isolado {#run-an-isolated-example}

Este trecho de JavaScript é executado dentro de um worker de navegador dedicado com um runtime
QuickJS sem capacidades privilegiadas. Ele não tem rede, DOM, sistema de arquivos nem credenciais do host. Editar o
trecho altera apenas este exemplo local; ele não chama nenhum serviço do Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

O editor acima começa com o valor literal de `code` deste widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Execute a expressão inicial para produzir `[2, 4, 6]`. Altere o multiplicador e execute novamente. Redefina a expressão recarregando a página. Um tempo limite ou uma expressão inválida aparece na área de resultado; uma execução subsequente inicia uma nova execução.

Aplicações que incorporam seu próprio playground interativo podem usar `NetronPlayground`
e `executeSandboxedCode` de `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lendo conteúdo largo {#reading-wide-content}

Código, tabelas, diagramas e a lista de símbolos da API mantêm sua própria rolagem nativa.
As barras de rolagem internas permanecem finas e aparecem ao passar o mouse ou ao focar pelo teclado,
sem alterar o layout. Os modos de toque e alto contraste mantêm a visibilidade nativa.
Use Tab para alcançar um bloco de código, tabela ou diagrama e, em seguida, as setas do teclado para rolar;
as árvores de arquivos usam seus controles de expansão existentes. O HTML estático continua utilizável
sem JavaScript no cliente.

Em uma tabela Markdown, a linha de hifens marca os cabeçalhos das colunas. Adicione dois-pontos ao final para alinhar à direita uma coluna numérica, ou dois-pontos em ambas as extremidades para centralizá-la. Este manual traz a correção do renderizador do Lumen que preserva essas escolhas em HTML e PDF. Seu espelho em Markdown mantém o alinhamento original. Você pode inspecionar a tabela na [lista de pacotes](../reference/packages.md).

## Verifique o resultado {#verify-the-result}

Execute `lumen check` enquanto escreve e, depois, faça o build e inspecione a saída real. O fato de o parser aceitar um widget não garante que seu componente registrado foi carregado; teste-o na pré-visualização de produção. Verifique o foco pelo teclado, viewports estreitos e ambos os temas de cores.

## Pontos de entrada programáticos de AST e UI {#programmatic-ast-and-ui}

Ferramentas de build personalizadas, editores e ilhas interativas podem consumir diretamente o compilador
de AST subjacente e as primitivas de UI sem precisar chamar a CLI:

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
`'source'` ou `'source'` → `'text'`), admitindo apenas a normalização de quebras de linha CRLF/CR → LF
e retornando `{ kind: 'unavailable', reason }` sempre que as posições
estiverem ausentes, o texto tiver sido transformado, os limites forem inválidos ou uma fronteira dividir um
par CRLF/surrogate.

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Veja também {#see-also}

- [Arquitetura e limites de verificação](./architecture.md)
- [Demonstração funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [O build deste site](./this-site.md)
