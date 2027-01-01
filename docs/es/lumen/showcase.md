---
id: "es/lumen/showcase"
slug: "/es/docs/lumen/showcase"
title: "Escaparate de Lumen"
description: "Prueba ejemplos funcionales de Lumen y observa qué partes se renderizan durante la compilación o se ejecutan en el navegador."
locale: "es"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Escaparate de Lumen {#lumen-showcase}

Estos ejemplos se ejecutan dentro de esta publicación de Lumen. Cada uno tiene un límite específico: navegación de documentos, estado del navegador o un worker aislado. Demuestran componentes e integración en lugar de controlar una instancia de Omnitron desplegada.

## Sigue el pipeline de publicación {#follow-the-publishing-pipeline}

Abre el [recorrido interactivo de la arquitectura](./architecture.md#explore-the-pipeline). Sus seis etapas exponen resultados reales capturados de la API para dos documentos: nodos analizados, anclas resueltas, ejecuciones de compuerta exitosas y fallidas, proyección anónima y artefactos de publicación. La etapa final añade un control de React en vivo con un conmutador explícito entre estático e interactivo.

Este es un modelo explicativo con datos de prueba reproducibles. No pretende compilar un sitio en el navegador. Usa **Objetivo faltante** para inspeccionar el diagnóstico real y compara **HTML**, **Markdown**, **Búsqueda** e **Índice de agentes** para ver los límites de salida.

## Navega por un documento pequeño {#navigate-a-small-document}

Elige **Preparar** o **Verificar**, o usa el botón para moverte entre ellos. La sección seleccionada es estado de React dentro de `DocLayout` y `DocSidebar` de Prism. Esta es una vista previa de componente funcional; no cambia la ruta del sitio web. La barra lateral circundante y los enlaces de la página forman parte de la navegación real del sitio.

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

El panel de código fuente del ejemplo muestra el mismo módulo TSX que renderiza la vista previa. Restablecer vuelve a montar el componente. Esta conexión entre la implementación y el código mostrado forma parte del envoltorio de ejemplos del sitio web, usando `ComponentExample` de Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Edita un documento local {#edit-a-local-document}

Cambia el texto en el editor y elige **Guardar instantánea**. Expande **Markdown guardado** para inspeccionar el código fuente capturado. Esto solo actualiza la memoria del navegador: recargar descarta la edición y no se llama a ningún servicio de documentos.

<PrismExample example="research-editor" hydrate="visible" locale="es" />

El componente `ResearchEditor` de Prism emite una instantánea del código fuente. Una aplicación de autoría en producción puede conectar ese valor al servicio con control de revisiones de Titan-Lumen, pero debe proporcionar autenticación, almacenamiento y gestión de conflictos. La frase sobre tiempos en la vista previa es texto de ejemplo, no una medición de rendimiento.

## Ejecuta un cálculo acotado {#execute-a-bounded-computation}

Cambia el multiplicador o el arreglo y luego ejecuta la expresión. El resultado es producido por una ejecución nueva de QuickJS en un worker del navegador. No es una salida pregrabada. El ejemplo no recibe DOM, red, sistema de archivos ni credenciales del host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Un error de sintaxis aparece en el área de resultados. Una ejecución posterior inicia una nueva ejecución. Este entorno interactivo demuestra el cálculo en JavaScript; no importa el SDK de Omnitron ni invoca un servicio remoto.

## Lee un documento en varios formatos {#read-one-document-in-several-formats}

Las siguientes pestañas son directivas de documento de Lumen. Su contenido está presente en el HTML estático; el comportamiento del navegador añade selección y navegación por teclado. Usa las teclas de flecha para cambiar de pestaña, o Inicio y Fin para ir a cualquiera de los extremos.

:::tabs{label="Inspeccionar un documento de Lumen"}
:::tab{label="HTML" value="html"}
Lee la [arquitectura](./architecture.md) con sus encabezados, tablas y navegación.
:::
:::tab{label="Markdown" value="markdown"}
Abre el [espejo Markdown de la arquitectura](/es/docs/lumen/architecture.md) e inspecciona el mismo texto público.
:::
:::tab{label="Índice de agentes" value="agents"}
Usa el [índice de agentes](https://omnitron.dev/llms.txt) para descubrir documentos sin hacer scraping de la navegación.
:::
:::

## Busca en esta publicación {#search-this-publication}

Abre el control de búsqueda del encabezado y busca **Arquitectura de Lumen**. Sigue un resultado hasta el documento real. El cliente carga los recursos de Pagefind desde la salida publicada de este sitio; no interviene ningún servicio de búsqueda de Titan. El [índice de API](../reference/api-index.mdx) es una vista interactiva independiente sobre un inventario de símbolos generado, con filtros por paquete y ruta de importación.

Buscar y filtrar responden preguntas diferentes. La búsqueda de texto completo encuentra una explicación; el índice de API identifica una exportación pública. Ninguno de los dos establece que un comportamiento de ejecución descrito haya sido probado.

## Inspecciona los límites de renderizado {#inspect-rendering-boundaries}

La [guía de autoría](./authoring.md) incluye un diagrama de Mermaid real renderizado en el navegador, salida de KaTeX generada en tiempo de compilación y una consulta de tipos de Twoslash. Compara su HTML inicial y su estado activado. El texto alternativo de un diagrama, el HTML maquetado de una ecuación y una anotación generada por el compilador reflejan cada uno una etapa diferente del pipeline.

Para detalles de implementación, consulta [la compilación de este sitio](./this-site.md). Para sintaxis admitida y registro, usa [autoría](./authoring.md). Estas demostraciones utilizan el tema existente de Prism del sitio y el entorno de ejecución de islas de Lumen; no añaden un framework de aplicación separado.

## Véase también {#see-also}

- [Arquitectura](./architecture.md)
- [Ejemplos de autoría](./authoring.md)
- [Casos de uso](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Implementación de este sitio](./this-site.md)
