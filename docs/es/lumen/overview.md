---
id: "es/lumen/overview"
slug: "/es/docs/lumen/overview"
title: "Descripción general de Lumen"
description: "Crea un sitio de documentación estático con Lumen y elige los paquetes que necesita tu publicación."
locale: "es"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen es el compilador de documentos y sistema de publicación de Omnitron. Convierte un corpus de documentos Markdown y PDX en HTML estático, un índice de búsqueda local, espejos en Markdown y exportaciones legibles para agentes. Un árbol de documentos tipado y un grafo de corpus conectan esas salidas con rutas, encabezados, referencias y metadatos de acceso.

Úsalo para un sitio de documentación de producto, una base de conocimiento de ingeniería o una publicación técnica que necesite tanto páginas legibles como reutilización estructurada. Las islas de React añaden ejemplos interactivos donde resultan útiles. Este sitio web utiliza esa vía con componentes de Prism; un documento ordinario sigue siendo legible antes de que carguen sus controles interactivos.

## Empieza por la pregunta que necesitas responder {#start-with-the-question-you-need-to-answer}

| Pregunta | Lee a continuación |
| --- | --- |
| ¿Qué ocurre entre un archivo fuente y el navegador? | [Arquitectura](./architecture.md) sigue el análisis sintáctico, las comprobaciones, la proyección, el renderizado y la activación |
| ¿Qué partes están listas y cuáles requieren trabajo de aplicación? | [Casos de uso](./use-cases.md) separa la publicación estática de los servicios autenticados |
| ¿Cómo se compara con otras herramientas de documentación? | [Comparativa de ingeniería](./comparison.md) examina el renderizado, la autoría, la búsqueda y los costos operativos |
| ¿Con qué puedo interactuar realmente? | [Escaparate](./showcase.md) contiene ejemplos funcionales y explica sus límites de ejecución |
| ¿Cómo escribo una página? | [Autoría](./authoring.md) cubre directivas, ejemplos tipados, matemáticas y entornos de prueba |

## Elige el límite {#choose-the-boundary}

| Paquete | Responsabilidad |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análisis sintáctico de Markdown/PDX, nodos tipados, transformaciones a HTML/Markdown/Typst, resaltado de sintaxis, soporte de matemáticas y diagramas |
| `@omnitron-dev/lumen` | Grafo de corpus, puertas de verificación, generación estática y CLI |
| `@omnitron-dev/lumen-ui` | Diseños de documentación, interfaz de búsqueda local y un contexto de React compartido para islas activadas selectivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servicios de documentos expuestos mediante Netron en una aplicación Titan, proyección de acceso, edición con control de revisiones y un adaptador MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversión de contenido de Docusaurus y comparación de rutas y anclas |

Prism proporciona el sistema de componentes React, los tokens de diseño y los controles de investigación/documentos; Lumen proporciona el ciclo de vida del documento y de la publicación. Sus roles son complementarios.

Una compilación estática no necesita un servidor Titan. Añade Titan-Lumen solo cuando la aplicación requiera servicios de documentos autenticados. Un artefacto estático público es legible por cualquiera que reciba sus archivos; las compilaciones privilegiadas requieren un límite de alojamiento correspondiente.

## Construye un sitio de documentos {#build-a-document-site}

Empieza con un documento y un archivo de configuración. El directorio de origen determina las rutas de los documentos. Con las reglas de enrutamiento predeterminadas, `docs/intro.md` pasa a ser `/docs/intro`.

:::filetree{title="Manual de ingeniería"}
- `docs/` — fuentes de documentos públicos
  - `intro.md` — primera página
- `lumen.config.ts` — configuración de compilación
:::

Establece los directorios de entrada y salida de forma explícita:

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

`build` rechaza las rutas no válidas y los enlaces internos rotos antes de publicar su salida. `serve` previsualiza la compilación existente; no inicia un backend ni despliega el sitio. `dev` recompila el contenido observado y recarga la vista previa local. Reinícialo después de cambiar la configuración de compilación.

## Lee y reutiliza el corpus {#read-and-reuse-the-corpus}

Cada documento público tiene un espejo en Markdown. [Esta página como Markdown](/es/docs/lumen/overview.md), el [índice de agentes](https://omnitron.dev/llms.txt) y el [corpus público completo](https://omnitron.dev/llms-full.txt) se generan a partir de la misma proyección pública que el sitio.

Abre el espejo en Markdown junto a la página HTML y compara los encabezados. El índice de agentes enlaza a documentos individuales. El corpus completo los combina para clientes que necesitan una única descarga.

La audiencia estática predeterminada es anónima. Los documentos y secciones restringidos se excluyen en la proyección antes de producir el HTML, la búsqueda o las exportaciones para agentes. No pongas secretos en contenido público ni en props de cliente.

## Acceso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

El SDK oficial de MCP sirve `search_corpus`, `get_document` y
`lumen_inspect_ast`. Las rutas de recursos son relativas al corpus, por ejemplo
`lumen://corpus/docs/intro.md`. El endpoint local expone únicamente la
proyección anónima: los documentos y secciones restringidos están ausentes de la
búsqueda, los recursos y la salida AST. Rechaza corpus faltantes o no válidos al
iniciar.

El proceso que lo genera es dueño de este límite de confianza local. Los roles
proporcionados por el llamador no otorgan acceso. Usa el adaptador de Titan-Lumen
para llamadas en vivo autenticadas a través de Netron. Ambos adaptadores
comparten el contrato aislado exclusivo de Node `lumen-ast/mcp`; la raíz de AST
y la entrada de navegador no importan el SDK del servidor. Los diagnósticos van a
stderr y el transporte cierra una entrada que supere su límite de búfer de 1 MiB
incluso antes de que llegue un salto de línea.

## Límites actuales {#current-boundaries}

La CLI cuenta con generación estática funcional, comprobaciones del corpus, exportaciones públicas, MCP local, exportación a PDF y tipos de identificadores generados. Los servicios más avanzados son integraciones independientes: Titan-Lumen debe configurarse dentro de una aplicación, y un componente de editor no crea un servicio de persistencia por sí solo.

Los metadatos de idioma, las comprobaciones de desactualización de traducciones y la indexación de Pagefind por idioma vienen integrados (incluidos índices de títulos por idioma y una tabla verificada de segmentación en japonés cuando está presente la segmentación japonesa de ICU), mientras que los flujos de trabajo de redacción de traducciones, los controles de cambio de idioma en la interfaz y el versionado de documentación siguen siendo integraciones a nivel de sitio. Valida explícitamente la recuperación multilingüe. Del mismo modo, un bloque de código no es un programa probado: `codeExamplesGate` comprueba ejemplos de nivel superior vacíos, mientras que Twoslash analiza únicamente los bloques marcados explícitamente. Consulta los [límites de verificación](./architecture.md#what-checks-prove).

## Véase también {#continue}

- [Arquitectura y verificación](./architecture.md)
- [Opciones de despliegue y casos de uso](./use-cases.md)
- [Comparativa de ingeniería](./comparison.md)
- [Escaparate funcional](./showcase.md)
- [Referencia de autoría](./authoring.md)
- [La compilación de este sitio](./this-site.md)
- [Exportaciones públicas exactas de paquetes](../reference/api-index.mdx)
