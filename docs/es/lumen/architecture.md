---
id: "es/lumen/architecture"
slug: "/es/docs/lumen/architecture"
title: "Arquitectura de Lumen"
description: "Sigue un documento a través del análisis sintáctico, la proyección de acceso, la renderización estática, la búsqueda local y la activación en el navegador."
locale: "es"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Arquitectura de Lumen {#lumen-architecture}

Lumen separa el significado del documento, la publicación y el comportamiento en el navegador. El compilador produce un árbol tipado; el corpus asigna la identidad del documento y resuelve las referencias; el publicador emite los artefactos de una audiencia seleccionada. Luego, componentes React de confianza hacen interactivas las regiones seleccionadas. Esta separación permite que un mismo documento alimente una página web, un cliente Markdown, un índice de búsqueda o un PDF sin tratar la fuente como un módulo de aplicación.

## Explora el pipeline {#explore-the-pipeline}

Elige una etapa en este ejemplo funcional de Prism. Los paneles de análisis sintáctico, resolución de enlaces, verificación, proyección y publicación muestran resultados capturados de las API de Lumen instaladas para un pequeño corpus ficticio. La etapa **Activar** contiene una actualización real de estado de React. La selección de etapa en sí no reconstruye un sitio ni inicia un servicio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="es" />

La etapa **Verificar** compara un enlace aceptado con un destino faltante; **Proyectar** muestra por qué eliminar contenido restringido antes de publicar difiere de ocultarlo en el navegador. **Renderizar** te permite inspeccionar HTML, Markdown, registros de búsqueda y el índice de agentes. El panel de código fuente expone el componente de ejemplo utilizado aquí.

## Sigue un documento {#follow-a-document}

| Etapa | Entrada | Salida | Se ejecuta en |
| --- | --- | --- | --- |
| Analizar | Markdown/PDX y frontmatter | `LumenDocumentAst`, posiciones y diagnósticos | Proceso de compilación; las API de análisis también se pueden usar de forma independiente |
| Ensamblar | Documentos analizados y configuración de rutas | `CorpusGraph` con IDs, rutas, anclas y relaciones declaradas | Proceso de compilación |
| Verificar | Grafo, árboles de documentos y compuertas seleccionadas | Resultados con nombre con errores o advertencias | CLI o tu propia integración |
| Proyectar | Corpus más roles de audiencia | Documentos y secciones permitidos, con metadatos derivados | Antes de la renderización pública, la indexación y las exportaciones |
| Publicar | Documentos proyectados, diseño de confianza y registro de islas | HTML, recursos empaquetados, archivos de Pagefind, réplicas en Markdown y exportaciones para agentes | Proceso de compilación |
| Activar | HTML publicado, descriptores de islas y registro del cliente | Componentes interactivos bajo `LumenShell` | Navegador del lector |

Las etapas describen responsabilidades, no la promesa de que cada comando ejecute cada compuerta. La [tabla de verificación](#what-checks-prove) explica esa distinción. La activación en el navegador ni vuelve a analizar todo el corpus fuente ni inicia un servicio de Titan.

## Un documento es datos; un componente es código de confianza {#a-document-is-data-a-component-is-trusted-code}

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

`PrismExample` es el envoltorio de este sitio web alrededor de `ComponentExample` de Prism; no es una etiqueta integrada de Lumen disponible en todos los proyectos. Su código fuente y vista previa provienen del mismo módulo de ejemplo. Consulta [autoría](./authoring.md) para obtener detalles sobre el registro y la visualización del código fuente.

## El grafo conecta los documentos {#the-graph-connects-documents}

`CorpusGraph` almacena IDs de documentos, rutas de origen, rutas de salida, anclas de encabezados, objetos matemáticos y relaciones. Los enlaces pueden resolverse a través del grafo en lugar de depender únicamente de los nombres de archivo. Las aristas de dependencia explícitas participan en el ordenamiento de dependencias; los enlaces de navegación ordinarios pueden formar ciclos.

`lumen types --outDir generated` publica uniones de IDs de documentos públicos, rutas e IDs de objetos matemáticos. Las aplicaciones pueden consumir estas declaraciones donde necesiten comprobación de identificadores en tiempo de compilación. Esto no tipa automáticamente cada enlace de Markdown ni cada cadena arbitraria en el código de la aplicación.

## Qué demuestran las comprobaciones {#what-checks-prove}

| Comprobación | Evidencia implementada | Límite |
| --- | --- | --- |
| Análisis sintáctico y ensamblaje de rutas | Diagnósticos de sintaxis; se rechazan los IDs/rutas duplicados y las rutas no válidas | Un documento válido aún puede contener una afirmación incorrecta |
| `linksGate` y `anchorsGate` | Los destinos internos y fragmentos se resuelven en el corpus | Las URL externas y el comportamiento HTTP desplegado requieren comprobaciones separadas |
| `codeDefaultsGate` | Los valores predeterminados documentados seleccionados se comparan con las declaraciones de TypeScript compatibles, incluidos los archivos fuente referenciados explícitamente | No puede inferir cada valor predeterminado en tiempo de ejecución ni cada rama de configuración |
| `undocumentedExportsGate` | Los símbolos declarados y las exportaciones de origen seleccionadas se cotejan con la evidencia de la documentación | La mención de un símbolo no establece cobertura de comportamiento |
| `codeExamplesGate` | Se rechazan los bloques de código de nivel superior vacíos | No compila ni ejecuta ejemplos |
| `mathKernelGate` | Integridad de dependencias/referencias matemáticas, comprobaciones de ciclos y diagnósticos de traducciones obsoletas | No es un asistente de pruebas ni un verificador de teoremas |
| Un bloque delimitado `typescript twoslash` | Análisis del servicio de lenguaje de TypeScript de ese bloque con las bibliotecas estándar empaquetadas | No ejecuta el ejemplo ni resuelve las dependencias del espacio de trabajo de este sitio web |

`lumen check` ejecuta el conjunto de compuertas integradas y las compuertas personalizadas configuradas; `--gates` selecciona un subconjunto. `lumen build` realiza comprobaciones de análisis/rutas, comprobaciones configuradas de enlaces/anclas y compuertas personalizadas. No ejecuta implícitamente toda la suite de `check`. Configura los enlaces y anclas rotos como `throw` cuando la publicación deba detenerse ante esos errores.

Este repositorio añade comprobaciones de origen, importación, ruta y navegador para cubrir sus propias promesas. Esos scripts son integración del sitio web, no capacidades heredadas automáticamente por un nuevo proyecto de Lumen. Un fallo debe nombrar su evidencia: error de análisis, ancla sin resolver, importación no válida, control inaccesible o prosa inexacta.

## Una proyección pública, varias salidas {#one-public-projection-several-outputs}

La audiencia predeterminada es anónima. `projectDocumentAst`, `projectCorpusDocument` y `projectCorpus` aplican reglas de acceso antes de derivar salidas públicas. El árbol proyectado suministra contenido para HTML, texto de búsqueda, réplicas en Markdown y exportaciones para agentes. Los datos públicos de navegación y diseño deben usar el mismo corpus proyectado.

Un artefacto estático no tiene comprobación de identidad en tiempo de solicitud. Cualquiera que reciba una compilación privilegiada puede leer sus archivos, incluidos los fragmentos de búsqueda y las exportaciones en Markdown. Mantén los artefactos públicos y privilegiados en límites de publicación separados e inspecciona todos los formatos de salida. Ocultar un elemento de navegación no es una política de acceso.

Pagefind crea un índice local durante la compilación. El navegador recupera sus módulos y fragmentos publicados desde el host del sitio; las consultas ordinarias no requieren un SaaS de búsqueda ni un endpoint de Titan. Tus registros de alojamiento, islas personalizadas, analíticas y proveedores de búsqueda adicionales siguen siendo decisiones de privacidad separadas. A partir de Lumen 0.4.13, Pagefind indexa cada documento bajo su configuración regional canónica, utilizando la predeterminada configurada solo para documentos que no tienen una. Valida los índices de idioma emitidos al publicar un sitio multilingüe.

Para un manual alojado en `/manual/`, apunta un `LumenSearchDialog` personalizado a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 almacena las rutas relativas al índice y deja que Pagefind resuelva el prefijo de despliegue. Sus entradas públicas de `buildSearchIndex` incluyen la ruta completa del sitio y respetan `trailingSlash`.

## HTML estático y activación selectiva de React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas del entorno de ejecución de islas, navegación y componentes de búsqueda. Las islas comparten el contexto del proveedor de React del shell. Su disparador `load`, `idle`, `visible` o `interaction` controla el momento de activación. El entorno de ejecución conserva la vista previa del servidor hasta que se confirma su reemplazo; el HTML de origen permanece disponible mientras se carga el código diferido.

Este manual proporciona un cliente para todo el sitio para su encabezado, búsqueda y ejemplos. Para los proyectos que usan el diseño y el cliente predeterminados, Lumen 0.4.13 carga el cliente en las páginas que contienen pestañas de documento, diagramas o widgets. Un manual cuyo único control es un grupo `:::tabs` obtiene navegación por teclado, y las páginas Markdown simples en la misma compilación no necesitan ningún script de cliente. Todos los paneles permanecen legibles antes de la activación.

Una isla no es un entorno aislado de seguridad. Su código de componente de confianza tiene las capacidades ordinarias de tu aplicación cliente. El playground aislado de QuickJS es un mecanismo de ejecución separado con un límite diferente. No utilices la carga diferida de una isla como una restricción de acceso.

Mermaid también es una carga de trabajo distinta en el navegador: su motor real convierte el código fuente del diagrama en SVG después de la activación. Sin JavaScript, los lectores conservan el código fuente alternativo. El resaltado de sintaxis, el análisis Twoslash solicitado explícitamente y la composición tipográfica HTML con KaTeX pueden ocurrir durante la compilación. Estas operaciones tienen costos diferentes y no deben agruparse en la afirmación de que cada característica es estática.

### Renderización de un corpus grande {#rendering-a-large-corpus}

A partir de Lumen 0.4.13, el renderizador procesa cuatro documentos a la vez de forma predeterminada. Establece `renderConcurrency` en `lumen.config.ts` para elegir un entero positivo diferente. El plazo límite de 30 segundos de una página comienza cuando inicia su renderización. Si una página falla, Lumen cancela las renderizaciones activas y conserva la generación publicada anterior. Las rutas y las entradas del manifiesto siguen el orden del corpus incluso cuando una página posterior termina primero. En la versión 0.4.15, el renderizador cede el control entre páginas para que las vistas previas de React suspendidas puedan terminar de cargarse durante una compilación paralela.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos y puntos de entrada en tiempo de ejecución {#formats-and-runtime-entry-points}

| Necesidad | Punto de entrada público o comando | Límite de integración |
| --- | --- | --- |
| Analizar o transformar un documento | `@omnitron-dev/lumen-ast` | Árbol tipado y transformaciones de salida |
| Resaltado o diagramas en el navegador | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carga la característica específica del navegador; evita una importación amplia orientada al servidor |
| Proyecto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuración de compilación, corpus, diseño y despliegue |
| Interfaz compartida e islas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra explícitamente los componentes y el comportamiento del cliente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker de Typst sin conexión solo para Node; secciones de papel y fuentes seleccionadas |
| Acceso local para agentes | `lumen mcp --stdio` | Proyección local anónima del corpus; contrato MCP solo para Node |
| Documentos en vivo autenticados | `@omnitron-dev/titan-lumen` | Aplicación anfitriona, identidad Netron admitida, persistencia y políticas |

La exportación a PDF utiliza un compilador real de Typst con fuentes empaquetadas y un origen en memoria. No realiza búsquedas en registros de paquetes ni en fuentes del host. Las matemáticas no compatibles o los glifos faltantes fallan; los diagramas conservan el código fuente en esta salida. Es una exportación de documento, no una captura de pantalla del diseño en React del sitio.

Titan-Lumen expone `LumenService`, su fábrica de módulos, filtrado de acceso, edición en vivo consciente de revisiones y `LumenMcpAdapter`. Los roles provienen de la invocación admitida de Netron. El adaptador MCP HTTP delega a través del manejador de Netron existente del host; no establece otra pila de autenticación ni otro listener. La búsqueda local de archivos es distinta de la búsqueda estática de Pagefind. Una base de conocimientos configurada opcional añade una dependencia de recuperación adicional. La búsqueda actual del servidor acepta una opción `locale`, pero no la aplica a ninguna de las dos fuentes; no utilices esa opción como un filtro de idioma obligatorio. Corregir esto requiere un contrato de filtrado compartido que se aplique antes de los límites de resultados, incluida la recuperación de la base de conocimientos.

## Reproducir el recorrido {#reproduce-the-walkthrough}

En este repositorio del sitio web, la tarea de Xec en `.xec/tasks/lumen-example.js` construye un corpus temporal de dos documentos utilizando las exportaciones públicas del paquete. Ejecuta el analizador real, el grafo, las compuertas de enlaces/anclas, la proyección de audiencia, los serializadores y el constructor de Pagefind, y luego captura sus resultados en `src/data/lumen-pipeline.json`.

Desde la raíz del repositorio del sitio web tras la instalación de sus dependencias congeladas:

```bash
pnpm exec xec run check-lumen-example
```

La verificación compara el resultado capturado con el SDK instalado, incluyendo un enlace roto intencionalmente y la omisión de la nota del equipo del ejemplo en las salidas públicas. El comando normal `pnpm build` incluye esta verificación. Usa `pnpm exec xec run update-lumen-example` para regenerar el fixture para su revisión. Esta es una verificación de demostración del sitio web, no un comando integrado adicional de Lumen. El sitio estático completo aún requiere su propia compilación y verificación en el navegador.

## Revisar la implementación {#review-the-implementation}

Los límites principales del código fuente son `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` y `packages/titan-lumen/src`. Los manifiestos de los paquetes definen qué puntos de entrada son públicos. Lee la implementación y las pruebas del comportamiento del que dependas; los nombres de tipos exportados y los informes de auditoría históricos no establecen ese comportamiento por sí solos.

## Véase también {#see-also}

- [Casos de uso y responsabilidades de despliegue](./use-cases.md)
- [Comparación de ingeniería](./comparison.md)
- [Demostración funcional](./showcase.md)
- [Comandos de creación y exportación](./authoring.md)
- [Implementación de este sitio web](./this-site.md)
