---
id: "es/lumen/overview"
slug: "/es/docs/lumen/overview"
title: "Descripción general de Lumen"
description: "Construye un sitio de documentación estático con Lumen y elige los paquetes que necesita tu publicación."
locale: "es"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen es el sistema de compilación y publicación de documentos de Omnitron. Convierte un corpus de documentos en Markdown y PDX en HTML estático, un índice de búsqueda local, espejos en Markdown y exportaciones legibles por agentes. Un árbol de documentos tipado y un grafo de corpus conectan esas salidas con rutas, encabezados, referencias y metadatos de acceso.

Úsalo para un sitio de documentación de producto, una base de conocimientos de ingeniería o una publicación técnica que necesite tanto páginas legibles como reutilización estructurada. Las islas de React añaden ejemplos interactivos donde resultan útiles. Este sitio web sigue ese enfoque con componentes de Prism; un documento normal sigue siendo legible antes de que se carguen sus controles interactivos.

## Comienza con la pregunta que necesitas responder {#start-with-the-question-you-need-to-answer}

| Pregunta | Qué leer a continuación |
| --- | --- |
| ¿Qué ocurre entre un archivo fuente y el navegador? | [Arquitectura](./architecture.md) detalla el análisis sintáctico, las comprobaciones, la proyección, el renderizado y la activación |
| ¿Qué partes están listas y cuáles requieren trabajo en la aplicación? | [Casos de uso](./use-cases.md) separa la publicación estática de los servicios autenticados |
| ¿Cómo se compara con otras herramientas de documentación? | [Comparativa técnica](./comparison.md) analiza el renderizado, la creación de contenido, la búsqueda y los costos operativos |
| ¿Con qué puedo interactuar realmente? | [Demostración](./showcase.md) contiene ejemplos funcionales y explica sus límites de ejecución |
| ¿Cómo escribo una página? | [Creación de contenido](./authoring.md) cubre directivas, ejemplos tipados, matemáticas y entornos interactivos |

## Elige el límite {#choose-the-boundary}

| Paquete | Responsabilidad |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análisis sintáctico de Markdown/PDX, nodos tipados, transformaciones a HTML/Markdown/Typst, resaltado de sintaxis, matemáticas y soporte de diagramas |
| `@omnitron-dev/lumen` | Grafo de corpus, puertas de verificación, generación estática y CLI |
| `@omnitron-dev/lumen-ui` | Diseños de documentación, interfaz de búsqueda local y un contexto de React compartido para islas activadas de forma selectiva |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servicios de documentos expuestos mediante Netron en una aplicación Titan, proyección de acceso, edición consciente de revisiones y un adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversión de contenido de Docusaurus y comparación de rutas y anclas |

Prism proporciona el sistema de componentes React, los tokens de diseño y los controles de investigación y documentos; Lumen proporciona el ciclo de vida de los documentos y de la publicación. Sus roles son complementarios.

Una compilación estática no necesita ningún servidor Titan. Añade Titan-Lumen solo cuando la aplicación necesite servicios de documentos autenticados. Un artefacto estático público es legible para cualquiera que reciba sus archivos; las compilaciones con privilegios requieren un límite de alojamiento acorde.

## Construye un sitio de documentación {#build-a-document-site}

Comienza con un documento y un archivo de configuración. El directorio de origen determina las rutas de los documentos. Con las reglas de enrutamiento predeterminadas, `docs/intro.md` se convierte en `/docs/intro`.

:::filetree{title="Manual de ingeniería"}
- `docs/` — fuentes de documentos públicos
  - `intro.md` — primera página
- `lumen.config.ts` — configuración de compilación
:::

Establece explícitamente los directorios de entrada y salida:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` rechaza rutas inválidas y enlaces internos rotos antes de publicar su salida. `serve` previsualiza la compilación existente; no inicia un backend ni despliega el sitio. `dev` recompila el contenido supervisado y recarga la vista previa local. Reinícialo después de cambiar la configuración de compilación.

## Lee y reutiliza el corpus {#read-and-reuse-the-corpus}

Cada documento público tiene un espejo en Markdown. [Esta página en Markdown](/es/docs/lumen/overview.md), el [índice para agentes](https://omnitron.dev/llms.txt) y el [corpus público completo](https://omnitron.dev/llms-full.txt) se generan a partir de la misma proyección pública que el sitio.

Abre el espejo en Markdown junto a la página HTML y compara los encabezados. El índice para agentes enlaza a documentos individuales. El corpus completo los combina para clientes que necesitan una única descarga.

La audiencia estática predeterminada es anónima. Los documentos y secciones restringidos se excluyen en la proyección antes de generar el HTML, la búsqueda o las exportaciones para agentes. No incluyas secretos en contenido público ni en propiedades del cliente.

## Acceso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

El SDK oficial de MCP sirve `search_corpus`, `get_document` y `lumen_inspect_ast`. Las rutas de recursos son relativas al corpus, por ejemplo `lumen://corpus/docs/intro.md`. El endpoint local expone únicamente la proyección anónima: los documentos y secciones restringidos están ausentes de la búsqueda, los recursos y la salida del AST. Rechaza corpus faltantes o inválidos al iniciar.

El proceso que lo inicia es dueño de este límite de confianza local. Los roles proporcionados por quien llama no conceden acceso. Usa el adaptador de Titan-Lumen para llamadas autenticadas en vivo a través de Netron. Ambos adaptadores comparten el punto de entrada aislado exclusivo para Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); la raíz del AST y la entrada del navegador no importan el SDK del servidor. Los diagnósticos se envían a stderr, y el transporte cierra cualquier entrada que supere su límite de búfer de 1 MiB incluso antes de que llegue un salto de línea.

## API programática de corpus y compilación {#programmatic-corpus-and-build-api}

Los sitios y herramientas que integran Lumen directamente pueden invocar de forma programática su grafo de corpus, sus puertas de verificación, el compilador estático y el ejecutor de la CLI:

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

`CorpusGraph` puede rastrear afirmaciones matemáticas publicadas (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) entre ediciones y configuraciones regionales, y recalcular el respaldo cada vez que se reemplaza o elimina un documento fuente:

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

Consulta `projectCorpus(graph, { roles })` antes de comprobar `getMathSupport` para una audiencia restringida, de modo que las fuentes excluidas no puedan aportar respaldo de demostración; usa `resolveMathRef(anchor, docId)` cuando múltiples ediciones compartan la misma ancla.

## Límites actuales {#current-boundaries}

La CLI cuenta con generación estática funcional, comprobaciones de corpus, exportaciones públicas, MCP local, exportación a PDF y tipos de identificadores generados. Los servicios más avanzados son integraciones separadas: Titan-Lumen debe configurarse dentro de una aplicación, y un componente editor no crea por sí mismo un servicio de persistencia.

Los metadatos de configuración regional, las comprobaciones de desactualización de traducciones y la indexación de Pagefind por configuración regional están integrados (incluidos índices de títulos por configuración regional y una tabla verificada de segmentación japonesa cuando está presente la segmentación japonesa de ICU), mientras que los flujos de trabajo de redacción de traducciones, la interfaz del selector de idioma y el versionado de la documentación siguen siendo integraciones a nivel de sitio. Valida explícitamente la recuperación multilingüe. Asimismo, un bloque de código delimitado no es un programa probado: `codeExamplesGate` comprueba ejemplos de nivel superior vacíos, mientras que Twoslash analiza únicamente los bloques marcados explícitamente. Consulta los [límites de verificación](./architecture.md#what-checks-prove).

## Véase también {#continue}

- [Arquitectura y verificación](./architecture.md)
- [Opciones de despliegue y casos de uso](./use-cases.md)
- [Comparativa técnica](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Referencia de creación de contenido](./authoring.md)
- [Compilación de este sitio](./this-site.md)
- [Exportaciones públicas exactas de los paquetes](../reference/api-index.mdx)
