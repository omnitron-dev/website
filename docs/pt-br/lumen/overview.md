---
id: "pt-br/lumen/overview"
slug: "/pt-br/docs/lumen/overview"
title: "Visão geral do Lumen"
description: "Crie um site de documentação estática com o Lumen e escolha os pacotes de que a sua publicação precisa."
locale: "pt-br"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

O Lumen é o sistema de compilação e publicação de documentos da Omnitron. Ele transforma um corpus de documentos em Markdown e PDX em HTML estático, um índice de busca local, espelhos em Markdown e exportações legíveis por agentes. Uma árvore de documentos tipada e um grafo de corpus conectam essas saídas a rotas, títulos, referências e metadados de acesso.

Use-o para um site de documentação de produto, uma base de conhecimento de engenharia ou uma publicação técnica que precise tanto de páginas legíveis quanto de reutilização estruturada. Ilhas React adicionam exemplos interativos onde são úteis. Este site segue esse caminho com componentes do Prism; um documento comum permanece legível antes mesmo de seus controles interativos carregarem.

## Comece pela pergunta que você precisa responder {#start-with-the-question-you-need-to-answer}

| Pergunta | Leia a seguir |
| --- | --- |
| O que acontece entre um arquivo-fonte e o navegador? | [Arquitetura](./architecture.md) acompanha análise sintática, verificações, projeção, renderização e ativação |
| Quais partes já estão prontas e quais exigem trabalho na aplicação? | [Casos de uso](./use-cases.md) separa a publicação estática dos serviços autenticados |
| Como ele se compara a outras ferramentas de documentação? | [Comparação de engenharia](./comparison.md) analisa renderização, autoria, busca e custos operacionais |
| Com o que posso realmente interagir? | [Vitrine](./showcase.md) contém exemplos funcionais e explica seus limites de execução |
| Como escrevo uma página? | [Autoria](./authoring.md) aborda diretivas, exemplos tipados, matemática e playgrounds |

## Escolha a fronteira {#choose-the-boundary}

| Pacote | Responsabilidade |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análise sintática de Markdown/PDX, nós tipados, transformações para HTML/Markdown/Typst, realce de sintaxe, suporte a matemática e diagramas |
| `@omnitron-dev/lumen` | Grafo de corpus, portões de verificação, geração estática e CLI |
| `@omnitron-dev/lumen-ui` | Layouts de documentação, interface de busca local e um contexto React compartilhado para ilhas ativadas seletivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Serviços de documentos expostos via Netron em uma aplicação Titan, projeção de acesso, edição com reconhecimento de revisão e um adaptador MCP sobre HTTP |
| `@omnitron-dev/lumen-migrate` | Conversão de conteúdo do Docusaurus e comparação de rotas/âncoras |

O Prism fornece o sistema de componentes React, os tokens de design e os controles de pesquisa e documento; o Lumen fornece o ciclo de vida do documento e da publicação. Seus papéis são complementares.

Uma compilação estática não precisa de um servidor Titan. Adicione o Titan-Lumen apenas quando a aplicação exigir serviços de documentos autenticados. Um artefato estático público pode ser lido por qualquer pessoa que receba seus arquivos; compilações privilegiadas exigem uma fronteira de hospedagem correspondente.

## Crie um site de documentação {#build-a-document-site}

Comece com um documento e um arquivo de configuração. O diretório de origem determina as rotas dos documentos. Com as regras de rota padrão, `docs/intro.md` torna-se `/docs/intro`.

:::filetree{title="Manual de engenharia"}
- `docs/` — fontes dos documentos públicos
  - `intro.md` — primeira página
- `lumen.config.ts` — configuração de build
:::

Defina explicitamente os diretórios de entrada e saída (`defineLumenConfig` usa como padrão `'dist'` para `outDir`, `'http://localhost:3000'` para `url`, `'/'` para `baseUrl`, `false` para `trailingSlash` e `'dark'` para `theme.defaultMode`):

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

Principais opções de `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` com `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` e `pdf: { paperSections }`.

`build` rejeita rotas inválidas e links internos quebrados antes de publicar a saída. `serve` faz a pré-visualização da compilação existente; ele não inicia um backend nem implanta o site. `dev` recompila o conteúdo monitorado e recarrega a pré-visualização local. Reinicie-o após alterar a configuração de build.

## Leia e reutilize o corpus {#read-and-reuse-the-corpus}

Todo documento público possui um espelho em Markdown. [Esta página em Markdown](/pt-br/docs/lumen/overview.md), o [índice para agentes](https://omnitron.dev/llms.txt) e o [corpus público completo](https://omnitron.dev/llms-full.txt) são produzidos a partir da mesma projeção pública do site.

Abra o espelho em Markdown ao lado da página HTML e compare os títulos. O índice para agentes aponta para os documentos individuais. O corpus completo os combina para clientes que precisam de um único download.

O público estático padrão é anônimo. Documentos e seções restritas são removidos na projeção antes que o HTML, a busca ou as exportações para agentes sejam produzidos. Não coloque segredos em conteúdo público nem em props de cliente.

## Acesso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

O SDK oficial do MCP serve `search_corpus`, `get_document` e `lumen_inspect_ast`. Os caminhos de recurso são relativos ao corpus, por exemplo `lumen://corpus/docs/intro.md`. O endpoint local expõe apenas a projeção anônima: documentos e seções restritas ficam ausentes da busca, dos recursos e da saída de AST. Ele rejeita corpora ausentes ou inválidos na inicialização.

O processo que inicia a execução detém essa fronteira de confiança local. Papéis fornecidos pelo chamador não concedem acesso. Use o adaptador do Titan-Lumen para chamadas autenticadas ao vivo por meio da Netron. Ambos os adaptadores compartilham o ponto de entrada isolado e exclusivo para Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); a raiz de AST e o ponto de entrada para navegador não importam o SDK do servidor. Os diagnósticos vão para stderr, e o transporte fecha uma entrada que exceda seu limite de buffer de 1 MiB mesmo antes da chegada de uma quebra de linha.

`createLumenMcpServer(corpus, identity)` constrói um `McpServer` independente com limite global no servidor de `maxToolInputElements: 128`. Quando uma aplicação já possui um `McpServer` (com suas próprias ferramentas, recursos e `maxToolInputElements` do host), chame `registerLumenMcp(server, corpus)` **antes** de `server.connect(transport)` (chamá-lo após a conexão lança uma exceção):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Cada ferramenta do Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) impõe seu próprio teto recursivo de 128 elementos nos argumentos antes da validação estrita com Zod, preservando o JSON Schema exato de `tools/list` (um `maxToolInputElements` menor no host ainda se aplica primeiro; os limites de bytes do transporte são configurados separadamente). `registerLumenMcp` reserva os nomes de ferramenta `search_corpus`, `get_document` e `lumen_inspect_ast`, o template de recurso `'corpus'` e o prefixo de URI `lumen://corpus/`. Em caso de qualquer conflito de nomes (incluindo registrar um segundo corpus no mesmo servidor), ele reverte todas as entradas adicionadas durante aquela chamada e deixa intactas as capacidades e os manipuladores anteriores do servidor. A aplicação host continua responsável pela autenticação, configuração do transporte, encerramento e fornecimento de uma projeção de corpus autorizada por servidor.

## API programática de corpus e build {#programmatic-corpus-and-build-api}

Sites e ferramentas que incorporam o Lumen diretamente podem invocar seu grafo de corpus, portões de verificação, construtor estático e executor de CLI de forma programática:

| Ponto de entrada | Principais exportações |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Publicações matemáticas e alternativas de demonstração {#mathematical-publications}

`CorpusGraph` pode rastrear afirmações matemáticas publicadas (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) entre edições e localidades e recalcular o suporte sempre que um documento-fonte é substituído ou removido:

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

Consulte `projectCorpus(graph, { roles })` antes de verificar `getMathSupport` para um público restrito, de modo que fontes excluídas não possam fornecer suporte à demonstração; use `resolveMathRef(anchor, docId)` quando múltiplas edições compartilharem a mesma âncora.

## Fronteiras atuais {#current-boundaries}

A CLI conta com geração estática funcional, verificações de corpus, exportações públicas, MCP local, exportação para PDF e tipos de identificadores gerados. Serviços mais completos são integrações separadas: o Titan-Lumen deve ser configurado dentro de uma aplicação, e um componente de editor não cria um serviço de persistência por si só.

Metadados de localidade, verificações de desatualização de tradução e indexação Pagefind por localidade são integrados (incluindo índices de títulos por localidade e uma tabela verificada de segmentação japonesa quando a segmentação japonesa do ICU está presente), enquanto fluxos de autoria de tradução, interface de troca de idioma e versionamento de documentação permanecem como integrações no nível do site. Valide explicitamente a recuperação multilíngue. Da mesma forma, um bloco de código delimitado não é um programa testado: `codeExamplesGate` verifica exemplos vazios de nível superior, enquanto o Twoslash analisa apenas blocos explicitamente marcados. Veja as [fronteiras de verificação](./architecture.md#what-checks-prove).

## Veja também {#continue}

- [Arquitetura e verificação](./architecture.md)
- [Opções de implantação e casos de uso](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Referência de autoria](./authoring.md)
- [Build deste site](./this-site.md)
- [Exportações públicas exatas dos pacotes](../reference/api-index.mdx)
