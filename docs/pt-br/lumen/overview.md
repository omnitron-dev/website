---
id: "pt-br/lumen/overview"
slug: "/pt-br/docs/lumen/overview"
title: "Visão geral do Lumen"
description: "Crie um site de documentação estático com o Lumen e escolha os pacotes de que sua publicação precisa."
locale: "pt-br"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

O Lumen é o sistema de compilação e publicação de documentos da Omnitron. Ele transforma um corpus de documentos Markdown e PDX em HTML estático, um índice de busca local, espelhos em Markdown e exportações legíveis por agentes. Uma árvore de documentos tipada e um grafo de corpus conectam essas saídas a rotas, títulos, referências e metadados de acesso.

Use-o para um site de documentação de produto, uma base de conhecimento de engenharia ou uma publicação técnica que precise tanto de páginas legíveis quanto de reutilização estruturada. Ilhas React adicionam exemplos interativos onde forem úteis. Este site segue esse caminho com componentes do Prism; um documento comum permanece legível antes mesmo do carregamento de seus controles interativos.

## Comece pela pergunta que você precisa responder {#start-with-the-question-you-need-to-answer}

| Pergunta | Leia em seguida |
| --- | --- |
| O que acontece entre um arquivo-fonte e o navegador? | [Arquitetura](./architecture.md) acompanha análise sintática, verificações, projeção, renderização e ativação |
| Quais partes já estão prontas e quais exigem trabalho na aplicação? | [Casos de uso](./use-cases.md) separa a publicação estática dos serviços autenticados |
| Como ele se compara a outras ferramentas de documentação? | [Comparativo de engenharia](./comparison.md) analisa renderização, autoria, busca e custos operacionais |
| Com o que posso realmente interagir? | [Vitrine](./showcase.md) traz exemplos funcionais e explica seus limites de execução |
| Como escrevo uma página? | [Autoria](./authoring.md) cobre diretivas, exemplos tipados, matemática e playgrounds |

## Escolha a fronteira {#choose-the-boundary}

| Pacote | Responsabilidade |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análise sintática de Markdown/PDX, nós tipados, transformações HTML/Markdown/Typst, destaque de sintaxe, suporte a matemática e diagramas |
| `@omnitron-dev/lumen` | Grafo do corpus, gates de verificação, geração estática e CLI |
| `@omnitron-dev/lumen-ui` | Layouts de documentação, interface de busca local e um contexto React compartilhado para ilhas ativadas seletivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Serviços de documentos expostos via Netron em uma aplicação Titan, projeção de acesso, edição com reconhecimento de revisões e um adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversão de conteúdo do Docusaurus e comparação de rotas/âncoras |

O Prism fornece o sistema de componentes React, os design tokens e os controles de pesquisa e documentos; o Lumen fornece o ciclo de vida de documentos e publicações. Seus papéis são complementares.

Um build estático não precisa de servidor Titan. Adicione o Titan-Lumen apenas quando a aplicação precisar de serviços de documentos autenticados. Um artefato estático público pode ser lido por qualquer pessoa que receba seus arquivos; builds privilegiados exigem uma fronteira de hospedagem correspondente.

## Crie um site de documentação {#build-a-document-site}

Comece com um documento e um arquivo de configuração. O diretório de origem determina as rotas dos documentos. Com as regras de rota padrão, `docs/intro.md` se torna `/docs/intro`.

:::filetree{title="Manual de engenharia"}
- `docs/` — fontes de documentos públicos
  - `intro.md` — primeira página
- `lumen.config.ts` — configuração de build
:::

Defina explicitamente os diretórios de entrada e saída (`defineLumenConfig` define por padrão
`outDir` como `'dist'`, `url` como `'http://localhost:3000'`, `baseUrl` como `'/'`,
`trailingSlash` como `false` e `theme.defaultMode` como `'dark'`):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Principais opções de `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate`
(formato da aba do navegador contendo um `{title}` e no máximo um `{site}`, por exemplo
`'{title} · {site}'`, sem alterar `<h1>`, `og:title` ou espelhos em Markdown),
`tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`,
`publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`,
`islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`,
`sidebars` (`doc`/`link`/`category` com `collapsed`/`href`), `katexMacros`,
`locales`, `defaultLocale`, `llmsFull` (`{ mode: 'single' }` por padrão, ou
`{ mode: 'split', maxBytes }` para emitir um catálogo `llms-full.txt` por idioma
com partes `llms-full/<locale>/NNNN.txt` limitadas em tamanho), `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` e
`pdf: { paperSections }`.

`build` rejeita rotas inválidas e links internos quebrados antes de publicar sua saída. `serve` faz a pré-visualização do build existente; ele não inicia um backend nem implanta o site. `dev` recompila o conteúdo monitorado e recarrega a pré-visualização local. Reinicie-o após alterar a configuração de build.

## Leia e reutilize o corpus {#read-and-reuse-the-corpus}

Todo documento público tem um espelho em Markdown. [Esta página em Markdown](/pt-br/docs/lumen/overview.md), o [índice para agentes](https://omnitron.dev/llms.txt) e o [corpus público completo](https://omnitron.dev/llms-full.txt) são produzidos a partir da mesma projeção pública do site.

Abra o espelho em Markdown ao lado da página HTML e compare os títulos. O índice para agentes aponta para documentos individuais (e para o catálogo `llms-full.txt` quando o modo dividido está habilitado). Por padrão, `llms-full.txt` combina todos os documentos visíveis em um único arquivo; com `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` se torna um catálogo Markdown por idioma com links para partes `llms-full/<locale>/0001.txt` limitadas em tamanho, mantendo cada documento íntegro.

O público estático padrão é anônimo. Documentos e seções restritas são filtrados na projeção antes que HTML, índice de busca ou exportações para agentes sejam produzidos. Não coloque segredos em conteúdo público nem em props de cliente.

## Acesso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

O SDK oficial do MCP serve `search_corpus`, `get_document` e
`lumen_inspect_ast`. Os caminhos de recursos são relativos ao corpus, por exemplo
`lumen://corpus/docs/intro.md`. O endpoint local expõe apenas a projeção
anônima: documentos e seções restritas ficam ausentes da busca, dos
recursos e da saída de AST. Ele rejeita corpora ausentes ou inválidos na inicialização.

O processo que inicia o servidor detém essa fronteira de confiança local. Papéis fornecidos pelo chamador
não concedem acesso. Use o adaptador do Titan-Lumen para chamadas autenticadas ao vivo através do
Netron. Ambos os adaptadores compartilham o ponto de entrada isolado exclusivo para Node `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); a raiz
do AST e a entrada do navegador não importam o SDK de servidor. Os diagnósticos vão para stderr,
e o transporte fecha uma entrada que exceda seu limite de buffer de 1 MiB mesmo antes de
uma quebra de linha chegar.

`createLumenMcpServer(corpus, identity)` constrói um `McpServer` autônomo
com um limite global no servidor de `maxToolInputElements: 128`. Quando uma aplicação
já possui um `McpServer` (com suas próprias ferramentas, recursos e
`maxToolInputElements` do host), chame `registerLumenMcp(server, corpus)` **antes** de
`server.connect(transport)` (chamá-lo após a conexão lança um erro):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Cada ferramenta do Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) aplica
seu próprio teto recursivo de 128 elementos para argumentos antes da validação estrita com Zod,
preservando o JSON Schema exato de `tools/list` (um `maxToolInputElements`
menor no host ainda se aplica primeiro; limites de bytes do transporte são configurados
separadamente). `registerLumenMcp` reserva os nomes de ferramenta `search_corpus`,
`get_document` e `lumen_inspect_ast`, o template de recurso `'corpus'` e o
prefixo de URI `lumen://corpus/`. Em caso de qualquer conflito de nome (incluindo registrar um
segundo corpus no mesmo servidor), ele reverte todas as entradas adicionadas durante aquela
chamada e deixa intactos os recursos e handlers anteriores do servidor. A aplicação host
continua responsável pela autenticação, configuração do transporte, encerramento
e pelo fornecimento de uma projeção de corpus autorizada por servidor.

## API programática de corpus e build {#programmatic-corpus-and-build-api}

Sites e ferramentas que incorporam o Lumen diretamente podem invocar seu grafo de corpus,
gates de verificação, construtor estático e executor de CLI de forma programática:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Publicações matemáticas e alternativas de prova {#mathematical-publications}

O `CorpusGraph` pode rastrear afirmações matemáticas publicadas (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) entre edições e idiomas, e recalcular o suporte sempre que
um documento-fonte é substituído ou removido:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Consulte `projectCorpus(graph, { roles })` antes de verificar `getMathSupport` para um
público restrito, de modo que fontes excluídas não possam fornecer suporte de prova; use
`resolveMathRef(anchor, docId)` quando múltiplas edições compartilharem a mesma âncora.

## Limites atuais {#current-boundaries}

A CLI já conta com geração estática funcional, verificações de corpus, exportações públicas, MCP local, exportação para PDF e geração de tipos de identificadores. Serviços mais avançados são integrações separadas: o Titan-Lumen precisa ser configurado dentro de uma aplicação, e um componente de editor não cria um serviço de persistência por si só.

Metadados de idioma, verificações de desatualização de tradução e indexação Pagefind por idioma são integrados (incluindo índices de títulos por idioma e uma tabela verificada de segmentação japonesa quando a segmentação japonesa da ICU está presente), enquanto fluxos de autoria de tradução, interface de troca de idioma e versionamento de documentação permanecem integrações no nível do site. Valide explicitamente a recuperação multilíngue. Da mesma forma, um bloco de código não é um programa testado: `codeExamplesGate` verifica exemplos de nível superior vazios, enquanto o Twoslash analisa apenas blocos marcados explicitamente. Veja os [limites de verificação](./architecture.md#what-checks-prove).

## Veja também {#continue}

- [Arquitetura e verificação](./architecture.md)
- [Escolhas de implantação e casos de uso](./use-cases.md)
- [Comparativo de engenharia](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Referência de autoria](./authoring.md)
- [O build deste site](./this-site.md)
- [Exportações públicas exatas dos pacotes](../reference/api-index.mdx)
