---
id: "es/lumen/showcase"
slug: "/es/docs/lumen/showcase"
title: "Demostración de Lumen"
description: "Prueba ejemplos funcionales de Lumen y observa qué partes se renderizan durante la compilación o se ejecutan en el navegador."
locale: "es"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Demostración de Lumen {#lumen-showcase}

Estos ejemplos se ejecutan dentro de esta publicación de Lumen. Cada uno tiene un límite específico: navegación de documentos, estado del navegador o un worker aislado. Demuestran componentes e integración en lugar de controlar una instancia desplegada de Omnitron.

## Seguir el pipeline de publicación {#follow-the-publishing-pipeline}

Abre el [recorrido interactivo de la arquitectura](./architecture.md#explore-the-pipeline). Sus seis etapas exponen resultados reales capturados de la API para dos documentos: nodos analizados, anclas resueltas, ejecuciones de validación exitosas y fallidas, proyección anónima y artefactos de publicación. La etapa final añade un control de React en vivo con un interruptor explícito estático/interactivo.

Este es un modelo explicativo con fixtures reproducibles. No pretende compilar un sitio en el navegador. Usa **Missing target** para inspeccionar el diagnóstico real y compara **HTML**, **Markdown**, **Search** y **Agent index** para ver los límites de salida.

## Navegar por un documento pequeño {#navigate-a-small-document}

Elige **Prepare** o **Verify**, o usa el botón para moverte entre ellos. La sección seleccionada es estado de React dentro de `DocLayout` y `DocSidebar` de Prism. Esta es una vista previa funcional del componente; no cambia la ruta del sitio web. La barra lateral circundante y los enlaces de página son la navegación real del sitio.

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

El panel de código fuente del ejemplo muestra el mismo módulo TSX que renderiza la vista previa. Reset vuelve a montar el componente. Esta conexión entre la implementación y el código mostrado forma parte del envoltorio de ejemplos del sitio web, mediante `ComponentExample` de Prism.

## Editar un documento local {#edit-a-local-document}

Cambia el texto en el editor y elige **Save snapshot**. Expande **Saved Markdown** para inspeccionar el código fuente capturado. Esto actualiza únicamente la memoria del navegador: recargar descarta la edición y no se llama a ningún servicio de documentos.

<PrismExample example="research-editor" hydrate="visible" locale="es" />

`ResearchEditor` de Prism emite una instantánea del código fuente. Una aplicación de autoría en producción puede conectar ese valor al servicio con soporte de revisiones de Titan-Lumen, pero debe proporcionar autenticación, almacenamiento y manejo de conflictos. La frase sobre tiempos en la vista previa es texto de ejemplo, no una medición de rendimiento.

## Ejecutar un cálculo acotado {#execute-a-bounded-computation}

Cambia el multiplicador o el array y luego ejecuta la expresión. El resultado se produce mediante una ejecución nueva de QuickJS en un worker del navegador. No es una salida pregrabada. El ejemplo no recibe acceso al DOM, a la red, al sistema de archivos ni a credenciales del host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Un error de sintaxis aparece en el área de resultados. Una ejecución posterior inicia una nueva ejecución. Este entorno de pruebas demuestra el cálculo en JavaScript; no importa el SDK de Omnitron ni invoca un servicio remoto.

## Leer un documento en varios formatos {#read-one-document-in-several-formats}

Las siguientes pestañas son directivas de documento de Lumen. Su contenido está presente en el HTML estático; el comportamiento del navegador añade la selección y la navegación por teclado. Usa las teclas de flecha para cambiar de pestaña, o Inicio y Fin para ir a cualquiera de los extremos.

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

## Buscar en esta publicación {#search-this-publication}

Abre el control de búsqueda del encabezado y busca **Arquitectura de Lumen**. Sigue un resultado hasta el documento real. El cliente carga los recursos de Pagefind desde la salida publicada de este sitio; no interviene ningún servicio de búsqueda de Titan. El [índice de la API](../reference/api-index.mdx) es una vista interactiva independiente sobre un inventario de símbolos generado, con filtros de paquete y ruta de importación.

Buscar y filtrar responden preguntas diferentes. La búsqueda de texto completo encuentra una explicación; el índice de la API identifica una exportación pública. Ninguno de los dos establece que un comportamiento en tiempo de ejecución descrito haya sido probado.

## Inspeccionar los límites de renderizado {#inspect-rendering-boundaries}

La [guía de autoría](./authoring.md) incluye un diagrama real de Mermaid renderizado en el navegador, salida de KaTeX en tiempo de compilación y una consulta de tipos de Twoslash. Compara su HTML inicial y su estado activado. El respaldo de código fuente de un diagrama, el HTML tipografiado de una ecuación y una anotación generada por el compilador reflejan cada uno una etapa diferente del pipeline.

Para obtener detalles de implementación, consulta [la compilación de este sitio](./this-site.md). Para ver la sintaxis compatible y el registro, usa [autoría](./authoring.md). Estas demostraciones usan el tema de Prism y el entorno de ejecución de islas de Lumen existentes en el sitio; no añaden un framework de aplicaciones independiente.

## Véase también {#see-also}

- [Arquitectura](./architecture.md)
- [Ejemplos de autoría](./authoring.md)
- [Casos de uso](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Implementación de este sitio](./this-site.md)
