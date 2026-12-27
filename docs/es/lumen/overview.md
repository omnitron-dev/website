---
id: "es/lumen/overview"
slug: "/es/docs/lumen/overview"
title: "Descripción general de Lumen"
description: "Compile un sitio de documentación estática con Lumen y elija los paquetes que necesita su publicación."
locale: "es"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen es el compilador de documentos y sistema de publicación de Omnitron. Convierte un corpus de documentos Markdown y PDX en HTML estático, un índice de búsqueda local, espejos en Markdown y exportaciones legibles para agentes. Un árbol de documentos tipado y un grafo del corpus conectan esas salidas con rutas, encabezados, referencias y metadatos de acceso.

Úselo para un sitio de documentación de producto, una base de conocimiento de ingeniería o una publicación técnica que requiera tanto páginas legibles como reutilización estructurada. Las islas de React añaden ejemplos interactivos donde resultan útiles. Este sitio web utiliza esa vía con componentes de Prism; un documento normal sigue siendo legible antes de que se carguen sus controles interactivos.

## Empiece por la pregunta que necesita responder {#start-with-the-question-you-need-to-answer}

| Pregunta | Lea a continuación |
| --- | --- |
| ¿Qué ocurre entre un archivo fuente y el navegador? | [Arquitectura](./architecture.md) sigue el análisis sintáctico, las comprobaciones, la proyección, el renderizado y la activación |
| ¿Qué partes están listas y cuáles requieren trabajo en la aplicación? | [Casos de uso](./use-cases.md) separa la publicación estática de los servicios autenticados |
| ¿Cómo se compara con otras herramientas de documentación? | [Comparativa de ingeniería](./comparison.md) examina el renderizado, la redacción, la búsqueda y los costes operativos |
| ¿Con qué puedo interactuar realmente? | [Demostración](./showcase.md) contiene ejemplos funcionales y explica sus límites de ejecución |
| ¿Cómo redacto una página? | [Redacción](./authoring.md) cubre directivas, ejemplos tipados, matemáticas y entornos de prueba |

## Elija el límite {#choose-the-boundary}

| Paquete | Responsabilidad |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análisis sintáctico de Markdown/PDX, nodos tipados, transformaciones a HTML/Markdown/Typst, resaltado de sintaxis, soporte de matemáticas y diagramas |
| `@omnitron-dev/lumen` | Grafo del corpus, puertas de verificación, generación estática y CLI |
| `@omnitron-dev/lumen-ui` | Diseños de documentación, interfaz de búsqueda local y un contexto compartido de React para islas activadas de forma selectiva |
| `@omnitron-dev/titan-lumen` | Servicios de documentos expuestos mediante Netron en una aplicación de Titan, proyección de acceso, edición consciente de revisiones y un adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversión de contenido de Docusaurus y comparación de rutas/anclas |

Prism aporta el sistema de componentes React, los tokens de diseño y los controles de investigación y documentación; Lumen aporta el ciclo de vida de los documentos y de la publicación. Sus funciones son complementarias.

Una compilación estática no necesita ningún servidor Titan. Añada Titan-Lumen únicamente cuando la aplicación necesite servicios de documentos autenticados. Cualquier persona que reciba los archivos de un artefacto estático público puede leerlo; las compilaciones con privilegios requieren el límite de alojamiento correspondiente.

## Construya un sitio de documentación {#build-a-document-site}

Empiece con un documento y un archivo de configuración. El directorio fuente determina las rutas de los documentos. Con las reglas de enrutamiento predeterminadas, `docs/intro.md` se convierte en `/docs/intro`.

:::filetree{title="Manual de ingeniería"}
- `docs/` — fuentes de documentos públicos
  - `intro.md` — primera página
- `lumen.config.ts` — configuración de compilación
:::

Establezca explícitamente los directorios de entrada y salida:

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

`build` rechaza las rutas no válidas y los enlaces internos rotos antes de publicar su salida. `serve` previsualiza la compilación existente; no inicia un backend ni despliega el sitio. `dev` vuelve a compilar el contenido observado y recarga la vista previa local. Reinícielo después de modificar la configuración de compilación.

## Lea y reutilice el corpus {#read-and-reuse-the-corpus}

Cada documento público tiene un espejo en Markdown. [Esta página en Markdown](/es/docs/lumen/overview.md), el [índice para agentes](https://omnitron.dev/llms.txt) y el [corpus público completo](https://omnitron.dev/llms-full.txt) se generan a partir de la misma proyección pública que el sitio.

Abra el espejo en Markdown junto a la página HTML y compare los encabezados. El índice para agentes enlaza a documentos individuales. El corpus completo los combina para clientes que necesitan una única descarga.

La audiencia estática predeterminada es anónima. Los documentos y las secciones restringidos se excluyen en la proyección antes de producir el HTML, el índice de búsqueda o las exportaciones para agentes. No incluya secretos en el contenido público ni en las props del cliente.

## Acceso local por MCP {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

El SDK oficial de MCP ofrece `search_corpus`, `get_document` y
`lumen_inspect_ast`. Las rutas de los recursos son relativas al corpus, por ejemplo
`lumen://corpus/docs/intro.md`. El punto de enlace local expone únicamente la
proyección anónima: los documentos y las secciones restringidos están ausentes de la búsqueda,
los recursos y la salida del AST. Rechaza corpus ausentes o no válidos al inicio.

El proceso que lo lanza es propietario de este límite de confianza local. Los roles proporcionados por quien llama no
otorgan acceso. Utilice el adaptador de Titan-Lumen para llamadas en vivo autenticadas a través de
Netron. Ambos adaptadores comparten el contrato aislado exclusivo para Node `lumen-ast/mcp`;
la raíz del AST y el punto de entrada del navegador no importan el SDK del servidor. Los diagnósticos se envían a
stderr y el transporte cierra una entrada que supere su límite de búfer de 1 MiB incluso
antes de que llegue un salto de línea.

## Límites actuales {#current-boundaries}

La CLI cuenta con generación estática funcional, comprobaciones del corpus, exportaciones públicas, MCP local, exportación a PDF y tipos de identificadores generados. Los servicios más avanzados son integraciones independientes: Titan-Lumen debe configurarse dentro de una aplicación y un componente de editor no crea por sí solo un servicio de persistencia.

Existen metadatos de configuración regional y comprobaciones de desactualización de traducciones, pero Lumen no proporciona un flujo de trabajo completo de enrutamiento por idioma, gestión de traducciones ni versionado de documentación. El generador actual de Pagefind etiqueta su entrada de indexación con la configuración regional predeterminada. Valide explícitamente la recuperación multilingüe. Del mismo modo, un bloque de código no es un programa probado: `codeExamplesGate` comprueba los ejemplos de nivel superior vacíos, mientras que Twoslash analiza únicamente los bloques marcados de forma explícita. Consulte los [límites de verificación](./architecture.md#what-checks-prove).

## Véase también {#continue}

- [Arquitectura y verificación](./architecture.md)
- [Opciones de despliegue y casos de uso](./use-cases.md)
- [Comparativa de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Referencia de redacción](./authoring.md)
- [La compilación de este sitio](./this-site.md)
- [Exportaciones públicas exactas de los paquetes](../reference/api-index.mdx)
