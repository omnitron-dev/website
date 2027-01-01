---
id: "es/lumen/architecture"
slug: "/es/docs/lumen/architecture"
title: "Arquitectura de Lumen"
description: "Siga un documento a través del análisis sintáctico, la proyección de acceso, el renderizado estático, la búsqueda local y la activación en el navegador."
locale: "es"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Arquitectura de Lumen {#lumen-architecture}

Lumen separa el significado del documento, la publicación y el comportamiento en el navegador. El compilador produce un árbol tipado; el corpus asigna la identidad del documento y resuelve las referencias; el publicador emite los artefactos de una audiencia seleccionada. Luego, los componentes React de confianza hacen interactivas las regiones seleccionadas. Esta separación permite que el mismo documento alimente una página web, un cliente Markdown, un índice de búsqueda o un PDF sin tratar el código fuente como un módulo de aplicación.

## Explore el flujo de procesamiento {#explore-the-pipeline}

Elija una etapa en este ejemplo funcional de Prism. Los paneles de análisis sintáctico, resolución de enlaces, verificación, proyección y publicación muestran resultados capturados de las API de Lumen instaladas para un pequeño corpus ficticio. La etapa **Activar** contiene una actualización real de estado en React. La selección de una etapa en sí misma no reconstruye un sitio ni inicia un servicio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="es" />

La etapa **Verificar** compara un enlace aceptado con un destino inexistente; **Proyectar** muestra por qué eliminar el contenido restringido antes de publicar difiere de ocultarlo en el navegador. **Renderizar** le permite inspeccionar el HTML, Markdown, registros de búsqueda y el índice de agentes. El panel de código fuente expone el componente de ejemplo utilizado aquí.

## Siga un documento {#follow-a-document}

| Etapa | Entrada | Salida | Se ejecuta en |
| --- | --- | --- | --- |
| Analizar | Markdown/PDX y frontmatter | `LumenDocumentAst`, posiciones y diagnósticos | Proceso de compilación; las API de análisis también pueden usarse de forma independiente |
| Ensamblar | Documentos analizados y configuración de rutas | `CorpusGraph` con IDs, rutas, anclas y relaciones declaradas | Proceso de compilación |
| Verificar | Grafo, árboles de documentos y puertas de validación seleccionadas | Resultados con nombre, con errores o advertencias | CLI o su propia integración |
| Proyectar | Corpus más roles de audiencia | Documentos y secciones permitidos, con metadatos derivados | Antes del renderizado público, la indexación y las exportaciones |
| Publicar | Documentos proyectados, diseño de confianza y registro de islas | HTML, recursos empaquetados, archivos de Pagefind, réplicas en Markdown y exportaciones para agentes | Proceso de compilación |
| Activar | HTML publicado, descriptores de islas y registro de cliente | Componentes interactivos bajo `LumenShell` | Navegador del lector |

Las etapas describen responsabilidades, no una promesa de que cada comando ejecute todas las puertas de validación. La [tabla de verificación](#what-checks-prove) explica esa distinción. La activación en el navegador no vuelve a analizar todo el corpus fuente ni inicia un servicio Titan.

## Un documento es datos; un componente es código de confianza {#a-document-is-data-a-component-is-trusted-code}

La entrada pública `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nodos tipados y transformaciones. El analizador acepta Markdown, directivas compatibles y widgets PDX literales. No ejecuta importaciones MDX, expresiones JavaScript arbitrarias ni expresiones de manejadores de eventos desde el texto del documento.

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

`PrismExample` es la envoltura de este sitio web alrededor de `ComponentExample` de Prism; no es una etiqueta integrada de Lumen disponible en todos los proyectos. Su código fuente y su vista previa provienen del mismo módulo de ejemplo. Consulte [creación de contenido](./authoring.md) para obtener detalles sobre el registro y la visualización del código fuente.

## El grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` almacena IDs de documentos, rutas de origen, rutas de salida, anclas de encabezados, objetos matemáticos y relaciones. Los enlaces pueden resolverse a través del grafo en lugar de depender únicamente de los nombres de archivo. Las aristas de dependencia explícitas participan en el ordenamiento de dependencias; los enlaces de navegación ordinarios pueden formar ciclos.

`lumen types --outDir generated` publica uniones de IDs públicos de documentos, rutas e IDs de objetos matemáticos. Las aplicaciones pueden consumir estas declaraciones donde necesiten comprobación de identificadores en tiempo de compilación. Esto no tipa automáticamente cada enlace de Markdown ni cada cadena arbitraria en el código de la aplicación.

## Qué demuestran las comprobaciones {#what-checks-prove}

| Comprobación | Evidencia implementada | Límite |
| --- | --- | --- |
| Análisis sintáctico y ensamblaje de rutas | Diagnósticos de sintaxis; se rechazan los IDs/rutas duplicados y las rutas no válidas | Un documento válido aún puede contener una afirmación incorrecta |
| `linksGate` y `anchorsGate` | Los destinos internos y fragmentos se resuelven en el corpus | Las URL externas y el comportamiento HTTP desplegado requieren comprobaciones separadas |
| `codeDefaultsGate` | Los valores predeterminados documentados seleccionados se comparan con las declaraciones de TypeScript compatibles, incluidos los archivos fuente referenciados explícitamente | No puede inferir cada valor predeterminado en tiempo de ejecución ni cada rama de configuración |
| `undocumentedExportsGate` | Los símbolos declarados y las exportaciones de origen seleccionadas se cotejan con la evidencia de la documentación | La mención de un símbolo no establece una cobertura de comportamiento |
| `codeExamplesGate` | Se rechazan los bloques de código de nivel superior vacíos | No compila ni ejecuta los ejemplos |
| `mathKernelGate` | Integridad de dependencias y referencias matemáticas, comprobación de ciclos y diagnósticos de traducciones desactualizadas | No es un asistente de demostración ni un verificador de teoremas |
| Un bloque `typescript twoslash` | Análisis del servicio de lenguaje de TypeScript de ese bloque con las bibliotecas estándar empaquetadas | No ejecuta el ejemplo ni resuelve las dependencias del espacio de trabajo de este sitio web |

`lumen check` ejecuta el conjunto de puertas integradas y las puertas personalizadas configuradas; `--gates` selecciona un subconjunto. `lumen build` realiza comprobaciones de análisis/rutas, comprobaciones de enlaces/anclas configuradas y puertas personalizadas. No ejecuta implícitamente toda la suite `check`. Configure los enlaces y anclas rotos como `throw` cuando la publicación deba detenerse ante esos errores.

Este repositorio agrega comprobaciones de código fuente, importaciones, rutas y navegador para cubrir sus propias promesas. Esos scripts forman parte de la integración del sitio web, no capacidades heredadas automáticamente por un nuevo proyecto de Lumen. Un fallo debe indicar su evidencia: error de análisis sintáctico, ancla sin resolver, importación no válida, control inaccesible o prosa inexacta.

## Una proyección pública, varias salidas {#one-public-projection-several-outputs}

La audiencia predeterminada es anónima. `projectDocumentAst`, `projectCorpusDocument` y `projectCorpus` aplican reglas de acceso antes de derivar las salidas públicas. El árbol proyectado suministra contenido para HTML, texto de búsqueda, réplicas en Markdown y exportaciones para agentes. La navegación pública y los datos de diseño deben utilizar el mismo corpus proyectado.

Un artefacto estático no tiene verificación de identidad en tiempo de solicitud. Cualquiera que reciba una compilación privilegiada puede leer sus archivos, incluidos los fragmentos de búsqueda y las exportaciones en Markdown. Mantenga los artefactos públicos y privilegiados en límites de publicación separados e inspeccione todos los formatos de salida. Ocultar un elemento de navegación no es una política de acceso.

Pagefind crea un índice local durante la compilación. El navegador recupera sus módulos y fragmentos publicados desde el host del sitio; las consultas ordinarias no requieren un SaaS de búsqueda ni un endpoint de Titan. Sus registros de alojamiento, islas personalizadas, analíticas y proveedores de búsqueda adicionales siguen siendo decisiones de privacidad independientes. Pagefind indexa cada documento bajo su configuración regional canónica (recurriendo al valor predeterminado configurado solo cuando se omite), emite índices de títulos por configuración regional (`lumen-titles.<tag>.<hash>.json`) y —cuando la compatibilidad con ICU en japonés detecta límites inequívocos— emite una tabla de segmentación japonesa verificada (`lumen-segments.ja.<hash>.json`) cargada bajo demanda con verificación de resumen criptográfico. Tanto los clientes de búsqueda en Worker como en línea utilizan el SHA-256 de `pagefind-entry.json` como su etiqueta de caché de metadatos, permiten 15 segundos de inactividad / 90 segundos en total por transferencia de archivo y realizan un reintento omitiendo la caché ante errores transitorios de red/408/429/5xx; despliegue todo el directorio `pagefind/` en conjunto y valide explícitamente los índices de idioma emitidos.

Para un manual alojado en `/manual/`, apunte un `LumenSearchDialog` personalizado a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 almacena las rutas de forma relativa al índice y deja que Pagefind resuelva el prefijo de despliegue. Sus entradas públicas `buildSearchIndex` incluyen la ruta completa del sitio y respetan `trailingSlash`. `LumenSearchDialog` también acepta `describeResult` (emparejado con `resolveSearchSelection`) para validar las anclas de capítulos publicados contra un manifiesto e identificar el `contentLocale` del capítulo disponible cuando falta una traducción, sin solicitudes de red adicionales.

## HTML estático y activación selectiva de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas del entorno de ejecución de islas, componentes de navegación y búsqueda. Las islas comparten el contexto del proveedor de React del shell. Su disparador `load`, `idle`, `visible`, `interaction` o `on<event>` personalizado controla el momento de activación (las propiedades cruzan un límite JSON estricto con un máximo de `MAX_ISLAND_PROPS_BYTES` = `256 KiB` y `64` niveles de anidamiento). El entorno de ejecución conserva la vista previa del servidor hasta que se confirma su reemplazo; el HTML de origen permanece disponible mientras se carga el código diferido. Durante el traspaso de la vista previa, `replacePreview` comprueba si el destino del foco de reemplazo o cualquiera de sus ancestros está deshabilitado, oculto, inerte o tiene `aria-hidden="true"`, manteniendo el foco en el control de vista previa cuando un reemplazo está oculto para la tecnología de asistencia.

Este manual suministra un cliente para todo el sitio destinado a su encabezado, búsqueda y ejemplos. Para proyectos que utilizan el diseño y el cliente predeterminados, Lumen carga el cliente en páginas que contienen pestañas de documentos, diagramas o widgets. Un manual cuyo único control es un grupo `:::tabs` obtiene navegación por teclado, y las páginas Markdown simples en la misma compilación no necesitan script de cliente. Todos los paneles siguen siendo legibles antes de la activación. Durante la hidratación de pestañas, un panel que ya contiene el foco del teclado tiene prioridad sobre el fragmento de URL y propaga su valor a los grupos con `syncKey` coincidente, mientras que `LumenShell` pospone el colapso de los paneles de pestañas estáticos hasta que finalice cualquier pulsación de puntero activa en cualquier parte del documento, de modo que los enlaces debajo de un grupo de pestañas no se desplacen bajo un clic.

Una isla no es un entorno aislado de seguridad. Su código de componente de confianza tiene las capacidades ordinarias de su aplicación cliente. El entorno de pruebas aislado de QuickJS es un mecanismo de ejecución independiente con un límite diferente. No utilice la carga diferida de una isla como una restricción de acceso.

Mermaid también constituye una carga de trabajo distinta en el navegador: su motor real convierte el código fuente del diagrama en SVG después de la activación. Sin JavaScript, los lectores conservan el respaldo de código fuente. El resaltado de sintaxis, el análisis Twoslash solicitado explícitamente y la composición HTML de KaTeX pueden ocurrir durante la compilación. Estas operaciones tienen costos diferentes y no deben agruparse bajo la afirmación de que cada funcionalidad es estática.

### Renderizado de un corpus grande {#rendering-a-large-corpus}

A partir de Lumen 0.4.13, el renderizador procesa cuatro documentos a la vez de forma predeterminada. Establezca
`renderConcurrency` en `lumen.config.ts` para elegir otro entero positivo.
El límite de tiempo de 30 segundos de una página comienza cuando inicia su renderizado. Si una página
falla, Lumen cancela los renderizados activos y conserva la generación publicada
anterior. Las rutas y las entradas del manifiesto siguen el orden del corpus incluso cuando una página
posterior termina primero. El renderizador cede el control entre páginas para que las vistas previas de React suspendidas
puedan terminar de cargarse durante una compilación paralela. Para compilaciones estáticas que utilizan una única
identidad inmutable de Prism, `externalSsrStyles: true`, `cacheSsrThemes: true`
(respaldado por `createPrismSsrThemeScope()` de `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` y `compactCodeLines: true` desduplican el CSS común
y los contenedores de línea entre páginas. Cuando `externalSsrStyles: true` está activo,
la compilación del cliente mantiene el arranque de traspaso de estilos SSR y sus importaciones estáticas
juntos en el fragmento inicial (`$initial`) para que los estilos renderizados en el servidor se
adopten antes de que se inicialicen las cachés compartidas del cliente, mientras que los ejemplos interactivos diferidos
continúan dividiéndose bajo demanda. Los consumidores programáticos envuelven la carga del corpus,
las comprobaciones y el renderizado en `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos y puntos de entrada de tiempo de ejecución {#formats-and-runtime-entry-points}

| Necesidad | Punto de entrada público o comando | Límite de integración |
| --- | --- | --- |
| Analizar o transformar un documento | `@omnitron-dev/lumen-ast` | Árbol tipado y transformaciones de salida |
| Resaltado en navegador o diagramas | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carga la funcionalidad específica del navegador; evita una importación amplia orientada al servidor |
| Proyecto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuración de compilación, corpus, diseño y despliegue |
| Interfaz de usuario compartida e islas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra componentes y comportamiento del cliente de forma explícita |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker de Typst sin conexión solo para Node; secciones de papel y fuentes seleccionadas |
| Acceso de agente local | `lumen mcp --stdio` | Proyección anónima del corpus local; contrato MCP solo para Node |
| Documentos activos autenticados | `@omnitron-dev/titan-lumen` | Aplicación anfitriona, identidad de Netron admitida, persistencia y políticas |

La exportación a PDF utiliza un compilador Typst real con fuentes empaquetadas y una fuente en memoria. No realiza búsquedas en registros de paquetes ni en fuentes del host. Las expresiones matemáticas no compatibles o los glifos faltantes producen errores; los diagramas conservan su código fuente en esta salida. Es una exportación de documento, no una captura de pantalla del diseño de React del sitio.

Titan-Lumen expone `LumenService`, su fábrica de módulos, el filtrado de acceso, la edición en vivo con control de revisiones y `LumenMcpAdapter` (consulta la [guía del módulo Titan-Lumen](../titan/modules/lumen.mdx)). Los roles provienen de la invocación admitida de Netron. El adaptador MCP HTTP delega a través del manejador de Netron existente del host; no establece otra pila de autenticación ni otro listener. La búsqueda de archivos locales es distinta de la búsqueda estática de Pagefind. Una base de conocimientos configurada de forma opcional añade una dependencia adicional de recuperación. La búsqueda actual del servidor acepta una opción `locale`, pero no la aplica a ninguna de las fuentes; no uses esa opción como un filtro de idioma obligatorio. Corregir esto requiere un contrato de filtrado compartido que se aplique antes de los límites de resultados, incluida la recuperación de la base de conocimientos.

## Reproducir el recorrido {#reproduce-the-walkthrough}

En este repositorio del sitio web, la tarea de Xec en `.xec/tasks/lumen-example.js` construye un corpus temporal de dos documentos utilizando exportaciones públicas de paquetes. Ejecuta el analizador real, el grafo, las compuertas de enlaces y anclas, la proyección de audiencia, los serializadores y el compilador de Pagefind, y luego captura sus resultados en `src/data/lumen-pipeline.json`.

Desde la raíz del repositorio del sitio web tras su instalación de dependencias congelada:

```bash
pnpm exec xec run check-lumen-example
```

La comprobación compara el resultado capturado con el SDK instalado, incluido un enlace intencionalmente roto y la omisión de la nota del equipo del ejemplo en las salidas públicas. El comando normal `pnpm build` incluye esta comprobación. Usa `pnpm exec xec run update-lumen-example` para regenerar el fixture para su revisión. Esta es una comprobación de demostración del sitio web, no un comando integrado adicional de Lumen. El sitio estático completo sigue necesitando su propia compilación y verificación en el navegador.

## Revisar la implementación {#review-the-implementation}

Los principales límites de código fuente son `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` y `packages/titan-lumen/src`. Los manifiestos de los paquetes definen qué puntos de entrada son públicos. Lee la implementación y las pruebas del comportamiento en el que confías; los nombres de tipos exportados y los informes históricos de auditoría no garantizan ese comportamiento por sí solos.

## Ver también {#see-also}

- [Casos de uso y responsabilidades de despliegue](./use-cases.md)
- [Comparativa de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Comandos de creación y exportación](./authoring.md)
- [Implementación de este sitio web](./this-site.md)
