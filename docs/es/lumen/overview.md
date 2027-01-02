---
id: "es/lumen/overview"
slug: "/es/docs/lumen/overview"
title: "Visión general de Lumen"
description: "Construye un sitio de documentación estática con Lumen y elige los paquetes que necesita tu publicación."
locale: "es"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen es el compilador de documentos y sistema de publicación de Omnitron. Convierte un corpus de documentos Markdown y PDX en HTML estático, un índice de búsqueda local, espejos en Markdown y exportaciones legibles por agentes. Un árbol de documentos tipado y un grafo del corpus conectan esas salidas con rutas, encabezados, referencias y metadatos de acceso.

Úsalo para un sitio de documentación de producto, una base de conocimiento de ingeniería o una publicación técnica que requiera tanto páginas legibles como reutilización estructurada. Las islas de React añaden ejemplos interactivos donde resultan útiles. Este sitio web utiliza esa vía con componentes de Prism; un documento ordinario sigue siendo legible antes de que se carguen sus controles interactivos.

## Comienza por la pregunta que necesitas responder {#start-with-the-question-you-need-to-answer}

| Pregunta | Leer a continuación |
| --- | --- |
| ¿Qué ocurre entre un archivo fuente y el navegador? | [Arquitectura](./architecture.md) sigue el análisis sintáctico, las verificaciones, la proyección, el renderizado y la activación |
| ¿Qué partes están listas y cuáles requieren trabajo de aplicación? | [Casos de uso](./use-cases.md) separa la publicación estática de los servicios autenticados |
| ¿Cómo se compara con otras herramientas de documentación? | [Comparación de ingeniería](./comparison.md) examina el renderizado, la autoría, la búsqueda y los costos operativos |
| ¿Con qué puedo interactuar realmente? | [Demostración](./showcase.md) contiene ejemplos funcionales y explica sus límites de ejecución |
| ¿Cómo escribo una página? | [Autoría](./authoring.md) cubre directivas, ejemplos tipados, matemáticas y entornos de pruebas |

## Elige el límite {#choose-the-boundary}

| Paquete | Responsabilidad |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análisis sintáctico de Markdown/PDX, nodos tipados, transformaciones HTML/Markdown/Typst, resaltado, soporte matemático y de diagramas |
| `@omnitron-dev/lumen` | Grafo del corpus, puertas de verificación, generación estática y CLI |
| `@omnitron-dev/lumen-ui` | Diseños de documentación, interfaz de búsqueda local y un contexto de React compartido para islas activadas selectivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servicios de documentos expuestos por Netron en una aplicación Titan, proyección de acceso, edición consciente de revisiones y un adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversión de contenido de Docusaurus y comparación de rutas y anclas |

Prism proporciona el sistema de componentes React, los tokens de diseño y los controles de investigación y documentación; Lumen proporciona el ciclo de vida del documento y la publicación. Sus roles son complementarios.

Una compilación estática no necesita ningún servidor Titan. Añade Titan-Lumen solo cuando la aplicación necesite servicios de documentos autenticados. Un artefacto estático público es legible por cualquiera que reciba sus archivos; las compilaciones privilegiadas requieren un límite de alojamiento correspondiente.

## Construye un sitio de documentos {#build-a-document-site}

Comienza con un documento y un archivo de configuración. El directorio de origen determina las rutas de los documentos. Con las reglas de ruta predeterminadas, `docs/intro.md` se convierte en `/docs/intro`.

:::filetree{title="Manual de ingeniería"}
- `docs/` — fuentes de documentos públicos
  - `intro.md` — primera página
- `lumen.config.ts` — configuración de compilación
:::

Establece los directorios de entrada y salida explícitamente (`defineLumenConfig` usa por defecto `outDir` como `'dist'`, `url` como `'http://localhost:3000'`, `baseUrl` como `'/'`, `trailingSlash` como `false` y `theme.defaultMode` como `'dark'`):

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

Opciones clave de `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate`
(formato de pestaña del navegador que contiene un `{title}` y como máximo un `{site}`, p. ej.
`'{title} · {site}'`, sin cambiar `<h1>`, `og:title` ni los espejos en Markdown),
`tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`,
`publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`,
`islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`,
`sidebars` (`doc`/`link`/`category` con `collapsed`/`href`), `katexMacros`,
`locales`, `defaultLocale`, `llmsFull` (`{ mode: 'single' }` por defecto, o
`{ mode: 'split', maxBytes }` para emitir un catálogo `llms-full.txt` por idioma
con partes `llms-full/<locale>/NNNN.txt` acotadas en tamaño), `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` y
`pdf: { paperSections }`.

`build` rechaza rutas inválidas y enlaces internos rotos antes de publicar su salida. `serve` previsualiza la compilación existente; no inicia un backend ni despliega el sitio. `dev` recompila el contenido observado y recarga la vista previa local. Reinícialo después de cambiar la configuración de compilación.

## Lee y reutiliza el corpus {#read-and-reuse-the-corpus}

Todo documento público tiene un espejo en Markdown. [Esta página en Markdown](/es/docs/lumen/overview.md), el [índice de agentes](https://omnitron.dev/llms.txt) y el [corpus público completo](https://omnitron.dev/llms-full.txt) se producen a partir de la misma proyección pública que el sitio.

Abre el espejo en Markdown junto a la página HTML y compara los encabezados. El índice de agentes enlaza a documentos individuales (y al catálogo `llms-full.txt` cuando el modo dividido está habilitado). Por defecto, `llms-full.txt` combina todos los documentos visibles en un solo archivo; con `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` se convierte en un catálogo Markdown por idioma que enlaza a partes `llms-full/<locale>/0001.txt` con límite de tamaño manteniendo cada documento completo.

La audiencia estática predeterminada es anónima. Los documentos y secciones restringidos se proyectan fuera antes de producir el HTML, la búsqueda o las exportaciones para agentes. No pongas secretos en el contenido público ni en las props del cliente.

## Acceso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

El SDK oficial de MCP sirve `search_corpus`, `get_document` y
`lumen_inspect_ast`. Las rutas de recursos son relativas al corpus, por ejemplo
`lumen://corpus/docs/intro.md`. El punto de enlace local expone únicamente la
proyección anónima: los documentos y secciones restringidos están ausentes de la búsqueda,
los recursos y la salida del AST. Rechaza corpus faltantes o inválidos al iniciar.

El proceso que lo genera es dueño de este límite de confianza local. Los roles
proporcionados por el llamador no otorgan acceso. Usa el adaptador de Titan-Lumen para
llamadas autenticadas en vivo a través de Netron. Ambos adaptadores comparten el punto de
entrada aislado exclusivo de Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`,
`registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`);
la raíz del AST y el punto de entrada del navegador no importan el SDK del servidor. Los
diagnósticos van a stderr y el transporte cierra una entrada que supere su límite de búfer
de 1 MiB incluso antes de que llegue un salto de línea.

`createLumenMcpServer(corpus, identity)` construye un `McpServer` independiente
con un límite global del servidor `maxToolInputElements: 128`. Cuando una aplicación
ya posee un `McpServer` (con sus propias herramientas, recursos y `maxToolInputElements`
del host), llama a `registerLumenMcp(server, corpus)` **antes** de
`server.connect(transport)` (llamarlo después de conectar lanza un error):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Cada herramienta de Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) aplica
su propio límite recursivo de 128 elementos en los argumentos antes de la validación estricta
con Zod, preservando el JSON Schema exacto de `tools/list` (un `maxToolInputElements` menor
del host sigue aplicándose primero; los límites de bytes del transporte se configuran por
separado). `registerLumenMcp` reserva los nombres de herramientas `search_corpus`,
`get_document` y `lumen_inspect_ast`, la plantilla de recursos `'corpus'` y el prefijo de URI
`lumen://corpus/`. Ante cualquier conflicto de nombres (incluido registrar un segundo corpus
en el mismo servidor), revierte cada entrada añadida durante esa llamada y deja intactos los
manejadores y capacidades previos del servidor. La aplicación anfitriona sigue siendo responsable
de la autenticación, la configuración del transporte, el apagado y el suministro de una
proyección de corpus autorizada por servidor.

## API programática de corpus y compilación {#programmatic-corpus-and-build-api}

Los sitios y herramientas que integran Lumen directamente pueden invocar programáticamente
su grafo del corpus, puertas de verificación, compilador estático y ejecutor de CLI:

| Punto de entrada | Exportaciones clave |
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

### Publicaciones matemáticas y alternativas de demostración {#mathematical-publications}

`CorpusGraph` puede rastrear afirmaciones matemáticas publicadas (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) entre ediciones y configuraciones regionales, y recalcular el soporte
cada vez que se reemplaza o elimina un documento fuente:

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

Consulta `projectCorpus(graph, { roles })` antes de comprobar `getMathSupport` para una
audiencia restringida, de modo que las fuentes excluidas no puedan proporcionar soporte de
demostración; usa `resolveMathRef(anchor, docId)` cuando múltiples ediciones compartan la
misma ancla.

## Límites actuales {#current-boundaries}

La CLI cuenta con generación estática funcional, comprobaciones del corpus, exportaciones públicas, MCP local, exportación a PDF y tipos de identificadores generados. Los servicios más avanzados son integraciones separadas: Titan-Lumen debe configurarse dentro de una aplicación, y un componente de editor no crea un servicio de persistencia por sí mismo.

Los metadatos de configuración regional, las comprobaciones de obsolescencia de traducciones y la indexación con Pagefind por configuración regional están integrados (incluidos los índices de títulos por configuración regional y una tabla de segmentación de japonés verificada cuando está presente la segmentación japonesa de ICU), mientras que los flujos de trabajo de autoría de traducciones, la interfaz de cambio de idioma y el versionado de documentación siguen siendo integraciones a nivel de sitio. Valida explícitamente la recuperación multilingüe. Asimismo, un bloque de código no es un programa probado: `codeExamplesGate` comprueba ejemplos de nivel superior vacíos, mientras que Twoslash analiza únicamente bloques marcados explícitamente. Consulta los [límites de verificación](./architecture.md#what-checks-prove).

## Véase también {#continue}

- [Arquitectura y verificación](./architecture.md)
- [Opciones de despliegue y casos de uso](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Referencia de autoría](./authoring.md)
- [La compilación de este sitio](./this-site.md)
- [Exportaciones públicas exactas de paquetes](../reference/api-index.mdx)
