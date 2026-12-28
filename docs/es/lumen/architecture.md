---
id: "es/lumen/architecture"
slug: "/es/docs/lumen/architecture"
title: "Arquitectura de Lumen"
description: "Sigue un documento a través del análisis sintáctico, la proyección de acceso, el renderizado estático, la búsqueda local y la activación en el navegador."
locale: "es"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Arquitectura de Lumen {#lumen-architecture}

Lumen separa el significado del documento, la publicación y el comportamiento en el navegador. El compilador produce un árbol tipado; el corpus asigna la identidad del documento y resuelve las referencias; el publicador emite los artefactos de una audiencia seleccionada. Luego, los componentes de React de confianza hacen interactivas las regiones seleccionadas. Esta separación permite que el mismo documento alimente una página web, un cliente Markdown, un índice de búsqueda o un PDF sin tratar la fuente como un módulo de aplicación.

## Explora el pipeline {#explore-the-pipeline}

Elige una etapa en este ejemplo funcional de Prism. Los paneles de análisis, resolución de enlaces, verificación, proyección y publicación muestran resultados capturados de las API de Lumen instaladas para un pequeño corpus ficticio. La etapa **Activate** contiene una actualización real de estado de React. La selección de etapa por sí sola no reconstruye un sitio ni inicia un servicio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="es" />

La etapa **Verify** compara un enlace aceptado con un destino faltante; **Project** muestra por qué eliminar contenido restringido antes de publicar difiere de ocultarlo en el navegador. **Render** te permite inspeccionar el HTML, el Markdown, los registros de búsqueda y el índice para agentes. El panel de código fuente expone el componente de ejemplo utilizado aquí.

## Sigue un documento {#follow-a-document}

| Etapa | Entrada | Salida | Se ejecuta en |
| --- | --- | --- | --- |
| Analizar | Markdown/PDX y frontmatter | `LumenDocumentAst`, posiciones y diagnósticos | Proceso de compilación; las API de análisis también pueden usarse de forma independiente |
| Ensamblar | Documentos analizados y configuración de rutas | `CorpusGraph` con IDs, rutas, anclas y relaciones declaradas | Proceso de compilación |
| Verificar | Grafo, árboles de documentos y compuertas seleccionadas | Resultados con nombre y errores o advertencias | CLI o tu propia integración |
| Proyectar | Corpus más roles de audiencia | Documentos y secciones permitidos, con metadatos derivados | Antes del renderizado público, la indexación y las exportaciones |
| Publicar | Documentos proyectados, diseño de confianza y registro de islas | HTML, recursos empaquetados, archivos de Pagefind, réplicas en Markdown y exportaciones para agentes | Proceso de compilación |
| Activar | HTML publicado, descriptores de islas y registro del cliente | Componentes interactivos bajo `LumenShell` | Navegador del lector |

Las etapas describen responsabilidades, no una promesa de que cada comando ejecute todas las compuertas. La [tabla de verificación](#what-checks-prove) explica esa distinción. La activación en el navegador no vuelve a analizar todo el corpus de origen ni inicia un servicio de Titan.

## Un documento son datos; un componente es código de confianza {#a-document-is-data-a-component-is-trusted-code}

La entrada pública `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nodos tipados y transformaciones. El analizador acepta Markdown, directivas compatibles y widgets PDX literales. No ejecuta importaciones de MDX, expresiones arbitrarias de JavaScript ni expresiones de manejadores de eventos desde el texto del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget nombra un componente en el registro de confianza del sitio y pasa datos serializables. La compilación necesita ese componente para producir una vista previa inicial útil; el navegador necesita el registro correspondiente para adjuntar el comportamiento. Un registro faltante es un error de integración, no un nuevo componente inferido a partir de su nombre.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` es el envoltorio de este sitio web alrededor de `ComponentExample` de Prism; no es una etiqueta integrada de Lumen disponible en todos los proyectos. Su código fuente y su vista previa provienen del mismo módulo de ejemplo. Consulta [creación de contenido](./authoring.md) para ver los detalles del registro y de la visualización del código fuente.

## El grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` almacena IDs de documentos, rutas de origen, rutas de salida, anclas de encabezados, objetos matemáticos y relaciones. Los enlaces pueden resolverse a través del grafo en lugar de depender únicamente de los nombres de archivo. Las aristas de dependencia explícitas participan en el ordenamiento de dependencias; los enlaces de navegación ordinarios pueden formar ciclos.

`lumen types --outDir generated` publica uniones de IDs de documentos públicos, rutas e IDs de objetos matemáticos. Las aplicaciones pueden consumir estas declaraciones donde necesiten comprobación de identificadores en tiempo de compilación. Esto no tipa automáticamente cada enlace de Markdown ni cada cadena arbitraria en el código de la aplicación.

## Qué demuestran las comprobaciones {#what-checks-prove}

| Comprobación | Evidencia implementada | Límite |
| --- | --- | --- |
| Análisis sintáctico y ensamblaje de rutas | Diagnósticos de sintaxis; se rechazan los IDs/rutas duplicados y las rutas no válidas | Un documento válido aún puede contener una afirmación incorrecta |
| `linksGate` y `anchorsGate` | Los destinos internos y fragmentos se resuelven en el corpus | Las URL externas y el comportamiento HTTP desplegado necesitan comprobaciones independientes |
| `codeDefaultsGate` | Los valores predeterminados documentados seleccionados se comparan con declaraciones de TypeScript compatibles, incluidos los archivos fuente referenciados explícitamente | No puede inferir todos los valores predeterminados en tiempo de ejecución ni todas las ramas de configuración |
| `undocumentedExportsGate` | Los símbolos declarados y las exportaciones de origen seleccionadas se cotejan con la evidencia de la documentación | La mención de un símbolo no garantiza cobertura de comportamiento |
| `codeExamplesGate` | Se rechazan los bloques de código de nivel superior vacíos | No compila ni ejecuta ejemplos |
| `mathKernelGate` | Integridad de dependencias y referencias matemáticas, comprobación de ciclos y diagnósticos de traducciones desactualizadas | No es un asistente de demostraciones ni un verificador de teoremas |
| Un bloque `typescript twoslash` | Análisis del servicio de lenguaje TypeScript de ese bloque con las bibliotecas estándar empaquetadas | No ejecuta el ejemplo ni resuelve las dependencias del espacio de trabajo de este sitio web |

`lumen check` ejecuta el conjunto de compuertas integradas y las compuertas personalizadas configuradas; `--gates` selecciona un subconjunto. `lumen build` realiza comprobaciones de análisis/rutas, comprobaciones configuradas de enlaces/anclas y compuertas personalizadas. No ejecuta implícitamente toda la suite de `check`. Configura los enlaces y anclas rotos como `throw` cuando la publicación deba detenerse ante esos errores.

Este repositorio añade comprobaciones de código fuente, importaciones, rutas y navegador para cubrir sus propias garantías. Esos scripts son integración del sitio web, no capacidades heredadas automáticamente por un nuevo proyecto de Lumen. Un fallo debe nombrar su evidencia: error de análisis sintáctico, ancla sin resolver, importación no válida, control inaccesible o prosa inexacta.

## Una proyección pública, varias salidas {#one-public-projection-several-outputs}

La audiencia predeterminada es anónima. `projectDocumentAst`, `projectCorpusDocument` y `projectCorpus` aplican reglas de acceso antes de derivar las salidas públicas. El árbol proyectado suministra contenido para HTML, texto de búsqueda, réplicas en Markdown y exportaciones para agentes. Los datos públicos de navegación y diseño deben usar el mismo corpus proyectado.

Un artefacto estático no tiene comprobación de identidad en tiempo de solicitud. Cualquiera que reciba una compilación privilegiada puede leer sus archivos, incluidos los fragmentos de búsqueda y las exportaciones en Markdown. Mantén los artefactos públicos y privilegiados en límites de publicación separados e inspecciona todos los formatos de salida. Ocultar un elemento de navegación no es una política de acceso.

Pagefind crea un índice local durante la compilación. El navegador recupera sus módulos y fragmentos publicados desde el host del sitio; las consultas ordinarias no requieren un SaaS de búsqueda ni un endpoint de Titan. Tus registros de alojamiento, islas personalizadas, analítica y proveedores de búsqueda adicionales siguen siendo decisiones de privacidad independientes. Pagefind indexa cada documento bajo su configuración regional canónica (recurriendo a la predeterminada configurada solo cuando se omite), emite índices de títulos por configuración regional (`lumen-titles.<tag>.<hash>.json`) y —cuando el soporte ICU japonés detecta límites inequívocos— emite una tabla verificada de segmentación japonesa (`lumen-segments.ja.<hash>.json`) cargada bajo demanda con verificación de resumen criptográfico. Tanto el cliente de búsqueda de Worker como el integrado en línea usan el SHA-256 de `pagefind-entry.json` como etiqueta de caché de metadatos, permiten 15 segundos de inactividad / 90 segundos en total por transferencia de archivo y realizan un reintento omitiendo la caché ante errores transitorios de red/408/429/5xx; despliega todo el directorio `pagefind/` junto y valida explícitamente los índices de idioma emitidos.

Para un manual alojado en `/manual/`, apunta un `LumenSearchDialog` personalizado a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 almacena las rutas relativas al índice y deja que Pagefind resuelva el prefijo de despliegue. Sus entradas públicas de `buildSearchIndex` incluyen la ruta completa del sitio y respetan `trailingSlash`.

## HTML estático y activación selectiva de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas de tiempo de ejecución de islas, componentes de navegación y de búsqueda. Las islas comparten el contexto del proveedor React de la shell. Su disparador `load`, `idle`, `visible`, `interaction` o `on<event>` personalizado controla el momento de activación (las props cruzan un límite JSON estricto limitado a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` y `64` niveles de anidamiento). El tiempo de ejecución conserva la vista previa del servidor hasta que su reemplazo se confirma; el HTML de origen permanece disponible mientras se carga el código diferido. Durante el traspaso de la vista previa, `replacePreview` comprueba si el destino de foco de reemplazo o cualquiera de sus ancestros está deshabilitado, oculto, inerte o tiene `aria-hidden="true"`, manteniendo el foco en el control de vista previa cuando un reemplazo está oculto para las tecnologías de asistencia.

Este manual proporciona un cliente para todo el sitio destinado a su cabecera, búsqueda y ejemplos. Para proyectos que usan el diseño y el cliente predeterminados, Lumen carga el cliente en las páginas que contienen pestañas de documento, diagramas o widgets. Un manual cuyo único control es un grupo `:::tabs` obtiene navegación por teclado, y las páginas Markdown simples en la misma compilación no necesitan script de cliente. Todos los paneles permanecen legibles antes de la activación. Durante la hidratación de pestañas, un panel que ya contiene el foco del teclado tiene prioridad sobre el fragmento de URL y propaga su valor a los grupos `syncKey` coincidentes, mientras que `LumenShell` pospone el colapso de los paneles de pestañas estáticos hasta que finaliza cualquier pulsación activa del puntero en cualquier lugar del documento, de modo que los enlaces debajo de un grupo de pestañas no se desplacen bajo un clic.

Una isla no es un entorno aislado de seguridad. Su código de componente de confianza tiene las capacidades ordinarias de tu aplicación cliente. El playground aislado de QuickJS es un mecanismo de ejecución independiente con un límite diferente. No uses la carga diferida de una isla como restricción de acceso.

Mermaid también es una carga de trabajo diferenciada en el navegador: su motor real convierte el código fuente del diagrama en SVG después de la activación. Sin JavaScript, los lectores conservan el código fuente de respaldo. El resaltado de sintaxis, el análisis Twoslash solicitado explícitamente y la composición tipográfica HTML de KaTeX pueden ocurrir durante la compilación. Estas operaciones tienen costos diferentes y no deben agruparse en la afirmación de que todas las funciones son estáticas.

### Renderizado de un corpus grande {#rendering-a-large-corpus}

A partir de Lumen 0.4.13, el renderizador procesa cuatro documentos a la vez de forma predeterminada. Establece `renderConcurrency` en `lumen.config.ts` para elegir un entero positivo diferente. El plazo de 30 segundos de una página comienza cuando inicia su renderizado. Si una página falla, Lumen cancela los renderizados activos y conserva la generación publicada anterior. Las rutas y las entradas del manifiesto siguen el orden del corpus incluso cuando una página posterior termina primero. El renderizador cede el control entre páginas para que las vistas previas de React suspendidas puedan terminar de cargarse durante una compilación paralela. Para compilaciones estáticas que utilizan una única identidad inmutable de Prism, `externalSsrStyles: true`, `cacheSsrThemes: true` (respaldado por `createPrismSsrThemeScope()` de `@omnitron-dev/prism/core`), `singleClientStylesheet: true` y `compactCodeLines: true` deduplican el CSS común y los envoltorios de línea entre páginas. Cuando `externalSsrStyles: true` está activo, la compilación del cliente mantiene juntos en el fragmento inicial (`$initial`) el arranque de traspaso de estilos SSR y sus importaciones estáticas para que los estilos renderizados en el servidor se adopten antes de que se inicialicen las cachés compartidas del cliente, mientras que los ejemplos interactivos diferidos continúan dividiéndose bajo demanda. Los consumidores programáticos envuelven la carga del corpus, las comprobaciones y el renderizado en `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos y puntos de entrada de ejecución {#formats-and-runtime-entry-points}

| Necesidad | Punto de entrada público o comando | Límite de integración |
| --- | --- | --- |
| Analizar o transformar un documento | `@omnitron-dev/lumen-ast` | Árbol tipado y transformaciones de salida |
| Resaltado en el navegador o diagramas | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Cargar la funcionalidad específica del navegador; evitar una importación amplia orientada al servidor |
| Proyecto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuración de compilación, corpus, diseño y despliegue |
| UI compartida e islas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registrar componentes y comportamiento del cliente explícitamente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker de Typst sin conexión exclusivo para Node; secciones de papel y fuentes seleccionadas |
| Acceso de agente local | `lumen mcp --stdio` | Proyección anónima del corpus local; contrato MCP exclusivo para Node |
| Documentos en vivo autenticados | `@omnitron-dev/titan-lumen` | Aplicación anfitriona, identidad Netron admitida, persistencia y políticas |

La exportación a PDF utiliza un compilador Typst real con fuentes empaquetadas y una fuente en memoria. No realiza búsquedas en registros de paquetes ni en fuentes del host. Las matemáticas no soportadas o los glifos faltantes producen errores; los diagramas conservan su código fuente en esta salida. Es una exportación de documento, no una captura de pantalla del diseño React del sitio.

Titan-Lumen expone `LumenService`, su fábrica de módulos, filtrado de acceso, edición en vivo con control de revisiones y `LumenMcpAdapter` (consulta la [guía del módulo Titan-Lumen](../titan/modules/lumen.mdx)). Los roles provienen de la invocación Netron admitida. El adaptador MCP HTTP delega a través del manejador Netron existente del host; no establece otra pila de autenticación ni otro listener. La búsqueda local de archivos es distinta de la búsqueda estática de Pagefind. Una base de conocimientos configurada opcionalmente añade una dependencia adicional de recuperación. La búsqueda actual del servidor acepta una opción `locale`, pero no la aplica a ninguna de las dos fuentes; no utilices esa opción como un filtro de idioma obligatorio. Corregir esto requiere un contrato de filtrado compartido que se aplique antes de los límites de resultados, incluida la recuperación desde la base de conocimientos.

## Reproducir el recorrido {#reproduce-the-walkthrough}

En este repositorio del sitio web, la tarea de Xec en `.xec/tasks/lumen-example.js` construye un corpus temporal de dos documentos utilizando exportaciones públicas de paquetes. Ejecuta el analizador real, el grafo, las compuertas de enlaces y anclas, la proyección de audiencia, los serializadores y el constructor de Pagefind, y luego captura sus resultados en `src/data/lumen-pipeline.json`.

Desde la raíz del repositorio del sitio web después de su instalación congelada de dependencias:

```bash
pnpm exec xec run check-lumen-example
```

La verificación compara el resultado capturado con el SDK instalado, incluyendo un enlace roto intencionalmente y la omisión de la nota del equipo del ejemplo en las salidas públicas. El comando normal `pnpm build` incluye esta verificación. Usa `pnpm exec xec run update-lumen-example` para regenerar el fixture para su revisión. Esta es una verificación de demostración del sitio web, no un comando integrado adicional de Lumen. El sitio estático completo sigue necesitando su propia compilación y verificación en el navegador.

## Revisar la implementación {#review-the-implementation}

Los límites principales del código fuente son `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` y `packages/titan-lumen/src`. Los manifiestos de paquete definen qué puntos de entrada son públicos. Lee la implementación y las pruebas para conocer el comportamiento en el que confías; los nombres de tipos exportados y los informes de auditoría históricos no establecen ese comportamiento por sí mismos.

## Véase también {#see-also}

- [Casos de uso y responsabilidades de despliegue](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Comandos de autoría y exportación](./authoring.md)
- [Implementación de este sitio web](./this-site.md)
