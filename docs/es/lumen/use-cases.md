---
id: "es/lumen/use-cases"
slug: "/es/docs/lumen/use-cases"
title: "Casos de uso de Lumen"
description: "Elige un flujo de publicación para un manual, una referencia interactiva o un servicio de documentos autenticado."
locale: "es"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Casos de uso de Lumen {#lumen-use-cases}

Elige Lumen según el ciclo de vida que necesite tu contenido. Una guía publicada, una referencia interactiva de componentes y un servicio de edición autenticado comparten estructuras de documentos, pero requieren distinto trabajo de despliegue y verificación.

## Elige el límite mínimo útil {#choose-the-smallest-useful-boundary}

| Situación | Base disponible | Trabajo que corresponde a la aplicación |
| --- | --- | --- |
| Documentación pública de producto o SDK | Páginas estáticas, comprobaciones de corpus, Pagefind, réplicas y exportaciones para agentes | Navegación, ejemplos, verificación de código fuente, publicación y redirecciones |
| Referencia privada de ingeniería | Proyección por audiencia y artefactos estáticos independientes | Autenticación en el límite de alojamiento, política de caché y separación de artefactos |
| Documentación interactiva de componentes | Islas React registradas, `ComponentExample` de Prism y visualización del código fuente | Ejemplos compatibles con SSR, registro en el cliente, comprobaciones de teclado y navegador |
| Publicación matemática o técnica | KaTeX, objetos matemáticos numerados, grafo de referencias y PDF sin conexión con Typst | Revisión editorial, notación soportada, cobertura tipográfica e inspección de la exportación |
| Documentación en vivo dentro de una aplicación Titan | `LumenModule`, `LumenService`, política de acceso, servicio de edición en vivo y adaptador MCP | Admisión de identidad, almacenamiento, manejo de conflictos de revisión y despliegue del servicio |
| Portal de producto multilingüe y multiversión | Metadatos de idioma, evidencia de obsolescencia de traducciones y diseños personalizados | Rutas por idioma, instantáneas de versión, selectores, interfaz traducida y validación de recuperación |

La última fila representa un proyecto de integración. Si el requisito principal son flujos de trabajo listos para usar para múltiples idiomas y versiones, compara directamente esas capacidades con [Docusaurus, Starlight, Rspress y otros sistemas](./comparison.md#locales-and-versions).

## Publica una guía con comprobaciones repetibles {#publish-a-guide-with-repeatable-checks}

Mantén los archivos fuente de los documentos y el código de confianza del sitio bajo control de versiones. Ejecuta las comprobaciones del corpus antes de generar una publicación completa. Puedes ver una configuración mínima en la [descripción general](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Inspecciona el HTML generado, el resultado de búsqueda, la réplica en Markdown y la entrada para agentes de una página representativa. En una guía de SDK, compila los ejemplos con importaciones frente a las versiones de paquetes que instalarán los lectores; `codeExamplesGate` no realiza esa compilación por ti. En una migración, compara las rutas y fragmentos generados con los de la publicación anterior, incluidos los anclajes referenciados desde fuera del sitio.

El resultado puede servirse como archivos estáticos. El sistema de publicación sigue necesitando un servidor de alojamiento, certificados, reglas de caché y un método de reversión. El reemplazo local de la salida de Lumen no es un servicio de despliegue.

## Explica una API con un componente funcional {#explain-an-api-with-a-working-component}

Coloca el ejemplo en un módulo normal de React en TypeScript. Usa los controles y tokens de tema de Prism, registra el componente en Lumen y muestra el código fuente desde ese mismo módulo. Así el lector puede inspeccionar la implementación exacta en lugar de una aproximación mantenida por separado.

El renderizado inicial necesita una vista previa estática útil. Los controles deben volverse utilizables solo después de que sus manejadores hayan sido adjuntados. Las dependencias exclusivas del navegador requieren una ruta de carga explícita. La [demostración](./showcase.md) muestra la navegación, la edición y la ejecución aislada, e indica qué acciones afectan únicamente a la memoria del navegador.

Para código que simplemente ilustra un resultado, usa un bloque de código. Usa Twoslash cuando una anotación de tipo generada por el compilador ayude a la explicación. Usa el entorno de pruebas aislado para un cálculo pequeño y editable en JavaScript. Son distintos tipos de evidencia: una captura de pantalla, una anotación de tipo y una ejecución exitosa no son intercambiables.

## Publica un artículo de investigación o ingeniería {#publish-a-research-or-engineering-paper}

Mantén la narrativa, las ecuaciones y las relaciones matemáticas declaradas dentro del árbol del documento. Un grafo puede detectar una referencia sin resolver o un ciclo de dependencias; los revisores deben seguir evaluando el argumento y su evidencia.

Configura `pdf.paperSections` y ejecuta `lumen pdf --outDir papers`. Inspecciona las páginas resultantes, las fuentes tipográficas, las ecuaciones y las alternativas de origen para los diagramas. Las transformaciones a HTML y PDF responden a contextos de lectura distintos, por lo que no se garantiza paridad visual. Consulta [autoría matemática](./authoring.md#mathematical-documents).

Lumen no incluye un pipeline de ejecución para Jupyter/Knitr. Para investigaciones basadas en cuadernos de Python/R/Julia, compara Quarto o MyST y sus flujos de reproducibilidad antes de decidir si se justifica una integración personalizada.

## Agrega servicios autenticados cuando sea necesario {#add-authenticated-services-when-needed}

Titan-Lumen es una integración opcional de servidor. `LumenService` lee y busca en los documentos permitidos, expone documentos editables mediante llamadas admitidas y soporta ediciones conscientes de revisiones y hashes. `LumenMcpAdapter` enruta las lecturas MCP a través del manejador Netron del host existente. El servidor MCP de la CLI local sigue siendo una interfaz anónima sobre un corpus de archivos.

Un producto de edición utilizable necesita un host autenticado, persistencia configurada, permisos, un editor conectado al servicio y una experiencia para gestionar conflictos y reintentos. `ResearchEditor` de Prism proporciona una interfaz de edición; no toma esas decisiones de despliegue. Una base de conocimiento configurada es una ruta de búsqueda adicional, no algo que una compilación estática inicie automáticamente.

Valida la ruta completa de la solicitud con los roles reales del llamante, incluyendo lecturas denegadas, una revisión de edición obsoleta y un resultado de búsqueda restringido. No presentes un editor en memoria del navegador como edición colaborativa durable.

## Qué medir antes de adoptar {#what-to-measure-before-adopting}

Usa tu propio corpus y lectores representativos. Registra el tiempo de publicación, el tamaño de los artefactos, el código de cliente de cada ruta importante, el tamaño de transferencia y la relevancia de la búsqueda, el tiempo hasta que los controles son utilizables, el comportamiento del teclado y el esfuerzo necesario para reproducir la compilación. Prueba la ruta de alojamiento y exportación elegida con contenido de acceso restringido cuando corresponda.

Estas mediciones son evidencia para tomar decisiones, no clasificaciones universales. Un índice local intercambia la dependencia de un servicio externo por la generación de artefactos y descargas en el cliente. Una isla personalizada otorga control y también crea código que mantener. Un compilador compartido reduce las transformaciones duplicadas, pero cada formato exportado sigue necesitando validación.

## Véase también {#see-also}

- [Arquitectura y límites de verificación](./architecture.md)
- [Comparación de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Autoría](./authoring.md)
- [Framework de aplicaciones Titan](../titan/overview.md)
