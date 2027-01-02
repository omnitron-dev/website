---
id: "es/lumen/architecture"
slug: "/es/docs/lumen/architecture"
title: "Arquitectura de Lumen"
description: "Sigue el recorrido de un documento a través del análisis sintáctico, la proyección de acceso, el renderizado estático, la búsqueda local y la activación en el navegador."
locale: "es"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Arquitectura de Lumen {#lumen-architecture}

Lumen separa el significado del documento, la publicación y el comportamiento en el navegador. El compilador produce un árbol tipado; el corpus asigna la identidad del documento y resuelve las referencias; el publicador emite los artefactos correspondientes a una audiencia seleccionada. Luego, componentes de React de confianza hacen interactivas las regiones seleccionadas. Esta separación permite que un mismo documento alimente una página web, un cliente de Markdown, un índice de búsqueda o un PDF sin tratar el código fuente como un módulo de aplicación.

## Explora el pipeline {#explore-the-pipeline}

Elige una etapa en este ejemplo funcional de Prism. Los paneles de análisis sintáctico, resolución de enlaces, verificación, proyección y publicación muestran resultados capturados de las API de Lumen instaladas para un pequeño corpus ficticio. La etapa **Activate** contiene una actualización real del estado de React. La selección de una etapa en sí no reconstruye un sitio ni inicia un servicio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="es" />

La etapa **Verify** compara un enlace aceptado con un destino faltante; **Project** muestra por qué eliminar el contenido restringido antes de publicar difiere de ocultarlo en el navegador. **Render** te permite inspeccionar el HTML, el Markdown, los registros de búsqueda y el índice de agentes. El panel de código fuente expone el componente de ejemplo utilizado aquí.

## Sigue un documento {#follow-a-document}

| Etapa | Entrada | Salida | Se ejecuta en |
| --- | --- | --- | --- |
| Análisis | Markdown/PDX y frontmatter | `LumenDocumentAst`, posiciones y diagnósticos | Proceso de compilación; las API de análisis también pueden usarse de forma independiente |
| Ensamblaje | Documentos analizados y configuración de rutas | `CorpusGraph` con ID, rutas, anclas y relaciones declaradas | Proceso de compilación |
| Verificación | Grafo, árboles de documentos y puertas seleccionadas | Resultados con nombre, con errores o advertencias | CLI o tu propia integración |
| Proyección | Corpus más roles de audiencia | Documentos y secciones permitidos, con metadatos derivados | Antes del renderizado público, la indexación y las exportaciones |
| Publicación | Documentos proyectados, diseño de confianza y registro de islas | HTML, recursos empaquetados, archivos de Pagefind, espejos de Markdown y exportaciones para agentes | Proceso de compilación |
| Activación | HTML publicado, descriptores de islas y registro de cliente | Componentes interactivos bajo `LumenShell` | Navegador del lector |

Las etapas describen responsabilidades, no una promesa de que cada comando ejecute cada puerta. La [tabla de verificación](#what-checks-prove) explica esa distinción. La activación en el navegador no vuelve a analizar todo el corpus fuente ni inicia un servicio Titan.

## Un documento son datos; un componente es código de confianza {#a-document-is-data-a-component-is-trusted-code}

El punto de entrada público `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nodos tipados y transformaciones. El analizador acepta Markdown, directivas compatibles y widgets PDX literales. No ejecuta importaciones MDX, expresiones JavaScript arbitrarias ni expresiones de manejadores de eventos desde el texto del documento.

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

`PrismExample` es el envoltorio de este sitio web alrededor de `ComponentExample` de Lumen UI (`@omnitron-dev/lumen-ui/blocks`); no es una etiqueta integrada de Lumen disponible en todos los proyectos. Su código fuente y su vista previa provienen del mismo módulo de ejemplo. Consulta [autoría](./authoring.md) para ver los detalles sobre el registro y la visualización del código fuente.

## El grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` almacena los ID de documentos, las rutas de origen, las rutas de salida, las anclas de encabezados, los objetos matemáticos y las relaciones. Los enlaces pueden resolverse a través del grafo en lugar de depender únicamente de los nombres de archivo. Las aristas de dependencia explícitas participan en el ordenamiento de dependencias; los enlaces de navegación ordinarios pueden formar ciclos.

`lumen types --outDir generated` publica uniones de ID de documentos públicos, rutas e ID de objetos matemáticos. Las aplicaciones pueden consumir estas declaraciones donde necesiten comprobación de identificadores en tiempo de compilación. Esto no tipa automáticamente cada enlace Markdown ni cada cadena arbitraria en el código de la aplicación.

## Qué demuestran las comprobaciones {#what-checks-prove}

| Comprobación | Evidencia implementada | Límite |
| --- | --- | --- |
| Análisis sintáctico y ensamblaje de rutas | Diagnósticos de sintaxis; se rechazan los ID/rutas duplicados y las rutas no válidas | Un documento válido aún puede contener una afirmación incorrecta |
| `linksGate` y `anchorsGate` | Los destinos internos y fragmentos se resuelven en el corpus | Las URL externas y el comportamiento HTTP desplegado necesitan comprobaciones separadas |
| `codeDefaultsGate` | Los valores predeterminados documentados seleccionados se comparan con declaraciones de TypeScript compatibles, incluidos archivos fuente referenciados explícitamente | No puede inferir cada valor predeterminado en tiempo de ejecución ni cada rama de configuración |
| `undocumentedExportsGate` | Los símbolos declarados y las exportaciones de origen seleccionadas se cotejan con la evidencia de la documentación | La mención de un símbolo no establece cobertura de comportamiento |
| `codeExamplesGate` | Se rechazan los bloques de código vacíos de nivel superior | No compila ni ejecuta los ejemplos |
| `mathKernelGate` | Integridad de dependencias/referencias matemáticas, comprobaciones de ciclos y diagnósticos de traducciones obsoletas | No es un asistente de demostraciones ni un verificador de teoremas |
| Un bloque `typescript twoslash` | Análisis del servicio de lenguaje de TypeScript de ese bloque con las bibliotecas estándar empaquetadas | No ejecuta el ejemplo ni resuelve las dependencias del espacio de trabajo de este sitio web |

`lumen check` ejecuta el conjunto de puertas integrado y las puertas personalizadas configuradas; `--gates` selecciona un subconjunto. `lumen build` realiza comprobaciones de análisis/rutas, comprobaciones configuradas de enlaces/anclas y puertas personalizadas. No ejecuta implícitamente toda la suite de `check`. Configura los enlaces y anclas rotos como `throw` cuando la publicación deba detenerse ante esos errores.

Este repositorio añade comprobaciones de código fuente, importaciones, rutas y navegador para cubrir sus propias garantías. Esos scripts forman parte de la integración del sitio web, no son capacidades heredadas automáticamente por un nuevo proyecto de Lumen. Un fallo debe indicar su evidencia: error de análisis sintáctico, ancla sin resolver, importación no válida, control inaccesible o prosa imprecisa.

## Una proyección pública, varias salidas {#one-public-projection-several-outputs}

La audiencia predeterminada es anónima. `projectDocumentAst`, `projectCorpusDocument` y `projectCorpus` aplican las reglas de acceso antes de derivar las salidas públicas, reconstruyendo `headers` a partir de los encabezados visibles y volviendo a derivar los títulos inferidos a partir del primer encabezado visible (o del ID del documento) para que las secciones restringidas nunca se filtren en `<title>`, `og:title`, `llms.txt` ni `llms-full.txt`. El árbol proyectado proporciona contenido para HTML, texto de búsqueda, espejos de Markdown y exportaciones para agentes (incluidas las partes divididas por idioma `llms-full/<locale>/NNNN.txt` cuando se configura `llmsFull: { mode: 'split', maxBytes }`). Los datos de navegación pública y de diseño deben usar el mismo corpus proyectado.

Un artefacto estático no tiene comprobación de identidad en tiempo de solicitud. Cualquiera que reciba una compilación privilegiada puede leer sus archivos, incluidos los fragmentos de búsqueda y las exportaciones de Markdown. Mantén los artefactos públicos y privilegiados en límites de publicación separados e inspecciona todos los formatos de salida. Ocultar un elemento de navegación no es una política de acceso.

Pagefind crea un índice local durante la compilación. El navegador recupera sus módulos y fragmentos publicados desde el host del sitio; las consultas ordinarias no requieren un SaaS de búsqueda ni un endpoint de Titan. Tus registros de alojamiento, islas personalizadas, analíticas y proveedores de búsqueda adicionales siguen siendo decisiones de privacidad separadas. Pagefind indexa cada documento bajo su locale canónico (recurriendo al valor predeterminado configurado solo cuando se omite), emite índices de títulos por locale (`lumen-titles.<tag>.<hash>.json`) y —cuando el soporte ICU para japonés detecta límites inequívocos— emite una tabla verificada de segmentación japonesa (`lumen-segments.ja.<hash>.json`) cargada bajo demanda con verificación de digest. Tanto el cliente de búsqueda Worker como el cliente en línea usan el SHA-256 de `pagefind-entry.json` como etiqueta de caché de metadatos, permiten 15 segundos de inactividad / 90 segundos en total por transferencia de archivo y realizan un reintento omitiendo la caché ante errores transitorios de red/408/429/5xx; despliega todo el directorio `pagefind/` en conjunto y valida explícitamente los índices de idioma emitidos.

Para un manual alojado en `/manual/`, apunta un `LumenSearchDialog` personalizado a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 almacena las rutas relativas al índice y deja que Pagefind resuelva el prefijo de despliegue. Sus entradas públicas de `buildSearchIndex` incluyen la ruta completa del sitio y respetan `trailingSlash`. `LumenSearchDialog` también acepta `describeResult` (junto con `resolveSearchSelection`) para validar las anclas de capítulos publicados contra un manifiesto e identificar el `contentLocale` del capítulo disponible cuando falta una traducción, sin solicitudes de red adicionales.

## HTML estático y activación selectiva de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas de tiempo de ejecución para islas y componentes de navegación y búsqueda. Las islas comparten el contexto del proveedor de React del shell. Su disparador `load`, `idle`, `visible`, `interaction` o un `on<event>` personalizado controla el momento de activación (las props cruzan un límite JSON estricto limitado a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` y `64` niveles de anidación). El tiempo de ejecución conserva la vista previa del servidor hasta que se confirma su reemplazo; el HTML fuente sigue disponible mientras se carga el código diferido. Durante el traspaso de la vista previa, `replacePreview` comprueba si el destino del foco de reemplazo o cualquiera de sus ancestros está deshabilitado, oculto, inerte o tiene `aria-hidden="true"`, manteniendo el foco en el control de vista previa cuando un reemplazo está oculto para las tecnologías de asistencia.

Este manual proporciona un cliente para todo el sitio destinado a su encabezado, búsqueda y ejemplos. En los proyectos que utilizan el diseño y el cliente predeterminados, Lumen carga el cliente en las páginas que contienen pestañas de documentos, diagramas o widgets. Un manual cuyo único control es un grupo `:::tabs` obtiene navegación por teclado, y las páginas Markdown simples de la misma compilación no necesitan ningún script de cliente. Todos los paneles siguen siendo legibles antes de la activación. Durante la hidratación de pestañas, un panel que ya contiene el foco del teclado tiene prioridad sobre el fragmento de URL y propaga su valor a los grupos `syncKey` coincidentes, mientras que `LumenShell` pospone el colapso de los paneles de pestañas estáticos hasta que finalice cualquier pulsación de puntero activa en cualquier parte del documento, de modo que los enlaces situados debajo de un grupo de pestañas no se desplacen bajo un clic.

Una isla no es un entorno aislado de seguridad (sandbox). Su código de componente de confianza tiene las capacidades habituales de su aplicación cliente. El entorno de pruebas aislado de QuickJS es un mecanismo de ejecución independiente con un límite diferente. No utilice la carga diferida de una isla como restricción de acceso.

Mermaid también es una carga de trabajo distinta del navegador: su motor real convierte el código fuente del diagrama en SVG después de la activación. Sin JavaScript, los lectores conservan el código fuente alternativo. El resaltado de sintaxis, el análisis de Twoslash solicitado explícitamente y la composición tipográfica HTML de KaTeX pueden realizarse durante la compilación. Estas operaciones tienen costes diferentes y no deben agruparse bajo la afirmación de que todas las funciones son estáticas.

### Renderizado de un corpus grande {#rendering-a-large-corpus}

A partir de Lumen 0.4.13, el renderizador procesa cuatro documentos a la vez de forma predeterminada. Configure `renderConcurrency` en `lumen.config.ts` para elegir un entero positivo diferente. El plazo límite de 30 segundos de una página comienza cuando se inicia su renderizado. Si una página falla, Lumen cancela los renderizados activos y conserva la generación publicada anterior. Las rutas y las entradas del manifiesto siguen el orden del corpus incluso cuando una página posterior termina primero. El renderizador cede el control entre páginas para que las vistas previas de React suspendidas puedan terminar de cargarse durante una compilación en paralelo. Para compilaciones estáticas que utilizan una única identidad inmutable de Prism, `externalSsrStyles: true`, `cacheSsrThemes: true` (respaldado por `createPrismSsrThemeScope()` de `@omnitron-dev/prism/core`), `singleClientStylesheet: true` y `compactCodeLines: true` deduplican el CSS común y los contenedores de líneas entre páginas. Cuando `externalSsrStyles: true` está activo, la compilación del cliente mantiene el arranque del traspaso de estilos SSR y sus importaciones estáticas juntos en el fragmento inicial (`$initial`) para que los estilos renderizados en el servidor se adopten antes de que se inicialicen las cachés compartidas del cliente, mientras que los ejemplos interactivos diferidos continúan dividiéndose bajo demanda. Las pruebas de generación publicadas en `.lumen-generation.json` ordenan las rutas del inventario de forma determinista, independientemente del orden en que finalicen los renderizados concurrentes. Los consumidores programáticos envuelven la carga del corpus, las comprobaciones y el renderizado en `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos y puntos de entrada en tiempo de ejecución {#formats-and-runtime-entry-points}

| Necesidad | Punto de entrada público o comando | Límite de integración |
| --- | --- | --- |
| Analizar o transformar un documento | `@omnitron-dev/lumen-ast` | Árbol tipado y transformaciones de salida |
| Resaltado o diagramas en el navegador | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Cargue la función específica del navegador; evite una importación amplia orientada al servidor |
| Proyecto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuración de compilación, corpus, diseño y despliegue |
| UI compartida e islas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registre componentes y comportamiento del cliente explícitamente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker de Typst sin conexión exclusivo para Node; secciones de papel y fuentes seleccionadas |
| Acceso local para agentes | `lumen mcp --stdio` | Proyección anónima del corpus local; contrato MCP exclusivo para Node |
| Documentos en vivo autenticados | `@omnitron-dev/titan-lumen` | Aplicación anfitriona, identidad de Netron admitida, persistencia y políticas |

La exportación a PDF utiliza un compilador Typst real con fuentes integradas y una fuente en memoria. No realiza búsquedas en registros de paquetes ni de fuentes del host. Las expresiones matemáticas no admitidas o los glifos faltantes fallan; los diagramas conservan su código fuente en esta salida. Es una exportación de documento, no una captura de pantalla del diseño de React del sitio.

Titan-Lumen expone `LumenService`, su fábrica de módulos, filtrado de acceso, edición en vivo consciente de revisiones y `LumenMcpAdapter` (consulte la [guía del módulo Titan-Lumen](../titan/modules/lumen.mdx)). Los roles provienen de la invocación admitida de Netron. El adaptador MCP HTTP delega a través del manejador de Netron existente del host; no establece otra pila de autenticación ni otro listener. La búsqueda local de archivos es distinta de la búsqueda estática de Pagefind. Una base de conocimientos configurada opcionalmente añade una dependencia de recuperación adicional. La búsqueda actual del servidor acepta una opción `locale`, pero no la aplica a ninguna de las dos fuentes; no utilice esa opción como un filtro de idioma aplicado. Corregir esto requiere un contrato de filtrado compartido que se aplique antes de los límites de resultados, incluida la recuperación de la base de conocimientos.

## Reproducir el recorrido práctico {#reproduce-the-walkthrough}

En este repositorio del sitio web, la tarea de Xec en `.xec/tasks/lumen-example.js` compila un corpus temporal de dos documentos utilizando exportaciones públicas de paquetes. Ejecuta el analizador real, el grafo, las puertas de enlaces/anclas, la proyección de audiencia, los serializadores y el compilador de Pagefind, y luego captura sus resultados en `src/data/lumen-pipeline.json`.

Desde la raíz del repositorio del sitio web tras la instalación de dependencias congeladas:

```bash
pnpm exec xec run check-lumen-example
```

La comprobación compara el resultado capturado con el SDK instalado, incluido un enlace roto de forma intencionada y la omisión de la nota del equipo del ejemplo en las salidas públicas. La ejecución normal de `pnpm build` incluye esta comprobación. Utilice `pnpm exec xec run update-lumen-example` para regenerar el archivo de prueba (fixture) para su revisión. Esta es una comprobación de demostración del sitio web, no un comando integrado adicional de Lumen. El sitio estático completo sigue necesitando su propia compilación y verificación en el navegador.

## Revisar la implementación {#review-the-implementation}

Los principales límites del código fuente son `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` y `packages/titan-lumen/src`. Los manifiestos de paquetes definen qué puntos de entrada son públicos. Lea la implementación y las pruebas para conocer el comportamiento del que depende; los nombres de tipos exportados y los informes de auditoría históricos no garantizan ese comportamiento por sí solos.

## Véase también {#see-also}

- [Casos de uso y responsabilidades de despliegue](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Comandos de autoría y exportación](./authoring.md)
- [Implementación de este sitio web](./this-site.md)
