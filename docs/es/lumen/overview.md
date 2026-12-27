---
id: "es/lumen/overview"
slug: "/es/docs/lumen/overview"
title: "Descripción general de Lumen"
description: "Crea un sitio de documentación estático con Lumen y elige los paquetes que necesita tu publicación."
locale: "es"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen es el compilador de documentos y sistema de publicación de Omnitron. Convierte un corpus de documentos Markdown y PDX en HTML estático, un índice de búsqueda local, espejos en Markdown y exportaciones legibles por agentes. Un árbol de documentos tipado y un grafo de corpus conectan esas salidas con rutas, encabezados, referencias y metadatos de acceso.

Úsalo para un sitio de documentación de producto, una base de conocimiento de ingeniería o una publicación técnica que requiera tanto páginas legibles como reutilización estructurada. Las islas de React añaden ejemplos interactivos donde resultan útiles. Este sitio web sigue ese enfoque con componentes de Prism; un documento normal sigue siendo legible antes de que se carguen sus controles interactivos.

## Empieza por la pregunta que necesitas responder {#start-with-the-question-you-need-to-answer}

| Pregunta | Lee a continuación |
| --- | --- |
| ¿Qué ocurre entre un archivo fuente y el navegador? | [Arquitectura](./architecture.md) sigue el análisis, las comprobaciones, la proyección, el renderizado y la activación |
| ¿Qué partes están listas y cuáles requieren trabajo en la aplicación? | [Casos de uso](./use-cases.md) separa la publicación estática de los servicios autenticados |
| ¿Cómo se compara con otras herramientas de documentación? | [Comparativa de ingeniería](./comparison.md) examina el renderizado, la autoría, la búsqueda y los costes operativos |
| ¿Con qué puedo interactuar realmente? | [Escaparate](./showcase.md) contiene ejemplos funcionales y explica sus límites de ejecución |
| ¿Cómo escribo una página? | [Autoría](./authoring.md) cubre directivas, ejemplos tipados, matemáticas y entornos interactivos |

## Elige el límite {#choose-the-boundary}

| Paquete | Responsabilidad |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análisis de Markdown/PDX, nodos tipados, transformaciones a HTML/Markdown/Typst, resaltado de sintaxis y soporte para matemáticas y diagramas |
| `@omnitron-dev/lumen` | Grafo de corpus, puertas de verificación, generación estática y CLI |
| `@omnitron-dev/lumen-ui` | Diseños de documentación, interfaz de búsqueda local y un contexto de React compartido para islas activadas de forma selectiva |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servicios de documentos expuestos mediante Netron en una aplicación Titan, proyección de acceso, edición consciente de revisiones y un adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversión de contenido de Docusaurus y comparación de rutas/anclas |

Prism proporciona el sistema de componentes de React, los tokens de diseño y los controles de investigación y documentos; Lumen proporciona el ciclo de vida del documento y de la publicación. Sus roles son complementarios.

Una compilación estática no necesita ningún servidor Titan. Añade Titan-Lumen solo cuando la aplicación necesite servicios de documentos autenticados. Cualquier persona que reciba los archivos de un artefacto estático público puede leerlo; las compilaciones con privilegios requieren un límite de alojamiento correspondiente.

## Crea un sitio de documentación {#build-a-document-site}

Empieza con un documento y un archivo de configuración. El directorio fuente determina las rutas de los documentos. Con las reglas de rutas predeterminadas, `docs/intro.md` se convierte en `/docs/intro`.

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

`build` rechaza las rutas no válidas y los enlaces internos rotos antes de publicar su salida. `serve` previsualiza la compilación existente; no inicia un backend ni despliega el sitio. `dev` vuelve a compilar el contenido supervisado y recarga la vista previa local. Reinícialo después de cambiar la configuración de compilación.

## Lee y reutiliza el corpus {#read-and-reuse-the-corpus}

Cada documento público tiene un espejo en Markdown. [Esta página en Markdown](/es/docs/lumen/overview.md), el [índice para agentes](https://omnitron.dev/llms.txt) y el [corpus público completo](https://omnitron.dev/llms-full.txt) se generan a partir de la misma proyección pública que el sitio.

Abre el espejo en Markdown junto a la página HTML y compara los encabezados. El índice para agentes enlaza a documentos individuales. El corpus completo los combina para los clientes que necesitan una única descarga.

La audiencia estática predeterminada es anónima. Los documentos y secciones restringidos se excluyen en la proyección antes de generar el HTML, la búsqueda o las exportaciones para agentes. No pongas secretos en el contenido público ni en las props del cliente.

## Acceso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

El SDK oficial de MCP sirve `search_corpus`, `get_document` y
`lumen_inspect_ast`. Las rutas de recursos son relativas al corpus, por ejemplo
`lumen://corpus/docs/intro.md`. El endpoint local expone únicamente la proyección
anónima: los documentos y secciones restringidos están ausentes de la búsqueda,
los recursos y la salida del AST. Rechaza corpus ausentes o no válidos en el arranque.

El proceso que lo lanza es propietario de este límite de confianza local. Los roles
proporcionados por el llamante no conceden acceso. Usa el adaptador de Titan-Lumen
para llamadas en vivo autenticadas a través de Netron. Ambos adaptadores comparten
el punto de entrada aislado exclusivo de Node `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`,
`LumenMcpSearchResult`); la raíz del AST y el punto de entrada del navegador no
importan el SDK del servidor. Los diagnósticos se envían a stderr y el transporte
cierra una entrada que supere su límite de búfer de 1 MiB incluso antes de que
llegue un salto de línea.

## API programática de corpus y compilación {#programmatic-corpus-and-build-api}

Los sitios y las herramientas que integran Lumen directamente pueden invocar de
forma programática su grafo de corpus, puertas de verificación, compilador estático
y ejecutor de CLI:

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

## Límites actuales {#current-boundaries}

La CLI cuenta con generación estática funcional, comprobaciones de corpus, exportaciones públicas, MCP local, exportación a PDF y tipos de identificadores generados. Los servicios más avanzados son integraciones independientes: Titan-Lumen debe configurarse dentro de una aplicación y un componente de editor no crea por sí solo un servicio de persistencia.

Los metadatos de configuración regional, las comprobaciones de obsolescencia de traducciones y la indexación de Pagefind por configuración regional vienen integrados (incluidos los índices de títulos por configuración regional y una tabla de segmentación japonesa verificada cuando está presente la segmentación japonesa de ICU), mientras que los flujos de trabajo de autoría de traducciones, la interfaz del selector de idioma y el versionado de la documentación siguen siendo integraciones a nivel de sitio. Valida explícitamente la recuperación multilingüe. Del mismo modo, un bloque de código delimitado no es un programa probado: `codeExamplesGate` comprueba ejemplos de nivel superior vacíos, mientras que Twoslash analiza únicamente los bloques marcados explícitamente. Consulta los [límites de verificación](./architecture.md#what-checks-prove).

## Véase también {#continue}

- [Arquitectura y verificación](./architecture.md)
- [Opciones de despliegue y casos de uso](./use-cases.md)
- [Comparativa de ingeniería](./comparison.md)
- [Escaparate funcional](./showcase.md)
- [Referencia de autoría](./authoring.md)
- [La compilación de este sitio](./this-site.md)
- [Exportaciones públicas exactas de paquetes](../reference/api-index.mdx)
