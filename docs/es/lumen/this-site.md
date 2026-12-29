---
id: "es/lumen/this-site"
slug: "/es/docs/lumen/this-site"
title: "Cómo se construye este manual"
description: "Consulta cómo omnitron.dev compila, verifica y publica sus páginas, la búsqueda local y las exportaciones en Markdown."
locale: "es"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Cómo se construye este manual {#how-this-manual-is-built}

Este repositorio consume la CLI habitual de Lumen. Su diseño utiliza componentes de navegación de Lumen y la identidad compartida de Prism que emplea Omnitron Console.

## El flujo de compilación {#the-build-path}

1. La tarea nativa `build` de Xec ejecuta Lumen y luego verifica las rutas emitidas. `lumen.config.ts` declara los directorios de documentos y páginas, el diseño SSR, el registro de islas compartido y el punto de entrada del cliente.
2. Lumen analiza el corpus, resuelve las rutas públicas y comprueba los enlaces internos y las anclas.
3. La proyección de audiencia pública proporciona el HTML, la búsqueda y las exportaciones en Markdown.
4. Los ejemplos de React registrados se renderizan con el contexto de la página durante la compilación, incluidos los módulos diferidos. Vite empaqueta el punto de entrada del cliente declarado; `LumenShell` mantiene visible la vista previa estática hasta que se confirma su reemplazo interactivo.
5. La generación completada reemplaza la salida anterior después de escribir su inventario completo. Una comprobación de contenido fallida conserva la generación anterior.

No se requiere ningún RPC de aplicación para leer o buscar en este manual estático.

Los comandos de compilación, comprobación, vista previa, desarrollo y exportación de corpus cargan el mismo grafo ejecutable del proyecto, incluidos `import.meta.glob` y las importaciones de código fuente sin procesar. Las integraciones programáticas utilizan `withLumenProject(root, async ({ config, build }) => { ... })` y completan su trabajo antes de que retorne esa función de devolución de llamada.

Vite compila juntos la configuración de confianza, el diseño y el renderizador. Los componentes locales y los paquetes importados comparten las dependencias peer de React del proyecto. Lumen mantiene los módulos de servidor compilados en memoria durante las compilaciones y el inicio de la vista previa, incluidas las importaciones diferidas. Esto ahorra una escritura por cada fragmento de JavaScript. Los archivos publicados, el inventario y la instantánea de vista previa siguen necesitando espacio en disco.

Los recursos del navegador entran a través de `clientEntry`, `stylesheets` o `publicDir`. El CSS importado por el diseño del servidor o por los ejemplos registrados, incluidas sus fuentes e imágenes relativas, entra en la misma generación de salida verificada. El compilador conserva los límites de los módulos diferidos, por lo que un componente diferido del navegador no se evalúa mientras se compila una vista previa estática no relacionada. Las importaciones de URLs de recursos en JavaScript del lado del servidor requieren activos en línea o URLs públicas explícitas; los archivos emitidos en conflicto hacen que la compilación falle.

### Precarga la fuente que usará el navegador {#client-asset-url}

Supón que una hoja de estilos del cliente hace referencia a `./book.woff2` y ese archivo se encuentra junto a tu módulo de diseño. La compilación del cliente puede renombrarlo con un hash de contenido. En el diseño del servidor, solicita a `clientAssetUrl` la URL emitida para que la precarga y la hoja de estilos pidan el mismo archivo.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Esta consulta no emite archivos nuevos. La URL ya incluye el prefijo de despliegue. Omite la precarga si el binario se incluyó en línea, si el origen se asigna a múltiples salidas, si falta el archivo o si el cliente no tiene metadatos de compilación. En el panel de red del navegador, filtra por `woff2` y verifica que la precarga y el CSS compartan una solicitud en una visita en frío.

Para hojas de estilos de servidor y cliente idénticas en el mismo directorio de activos, Lumen puede reutilizar una única URL en ambas posiciones. Mantener ambos enlaces conserva la cascada. Directorios distintos pueden resolver las URLs relativas de manera diferente, por lo que esos recursos se mantienen separados.

Lumen también recopila el [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) y el [posicionamiento de la barra lateral](../frontend/prism/components.md#sidebar-position) de Prism mientras renderiza una página. Ninguno necesita un segundo script del sitio.

### Reemplazar una generación completa {#replace-generation}

La publicación persiste un pequeño diario de recuperación antes de mover la salida anterior. Tras una interrupción, la siguiente compilación o ejecución de servicio verifica la propiedad y los hashes de los archivos antes de conservar la nueva generación completa o restaurar la anterior completa. `lumen serve` mantiene una instantánea verificada hasta su cierre; reinícialo para previsualizar una compilación posterior. No apuntes otro servidor de desarrollo a la salida mutable mientras recompilas. Se trata de un reemplazo de directorio recuperable en un sistema de archivos local de macOS o Linux, con una breve brecha de renombrado; la publicación en Windows no es compatible.

## Qué es interactivo {#what-is-interactive}

- El encabezado abre el diálogo de búsqueda local de Lumen.
- Los ejemplos habituales de Prism incluyen su vista previa inicial y su código fuente en el HTML estático. Sus controles se habilitan cuando los manejadores están listos. Los ejemplos inmediatos permiten que la carga asíncrona llegue hasta el límite exterior de Lumen, el cual conserva la vista previa estática completa; no la reemplazan por un marcador de carga. Los ejemplos que requieren bibliotecas exclusivas del navegador ofrecen explícitamente **Cargar ejemplo**, en lugar de fallar silenciosamente durante la compilación.
- El [explorador de arquitectura de Lumen](./architecture.md#explore-the-pipeline) muestra salidas reproducibles del compilador/corpus y una interacción local real de React, utilizando el mismo registro de ejemplos de Prism.
- El índice de API filtra los símbolos públicos generados por paquete, ruta de importación y tipo.
- La guía de creación ejecuta JavaScript editable dentro de un worker acotado de QuickJS y renderiza un diagrama Mermaid con el motor real del navegador.
- Las anotaciones de tipo y la composición tipográfica matemática se generan durante la compilación y siguen siendo legibles sin JavaScript.
- El menú de tema ofrece Claro, Oscuro y Sistema. Recuerda el modo seleccionado; Sistema sigue los cambios en la preferencia del sistema operativo. Los tokens de color compartidos se aplican antes de que se monte el cliente, y PrismProvider gestiona las actualizaciones de tema en vivo.
- La marca del encabezado se despliega al pasar el cursor o al enfocar con el teclado y vuelve después. Permanece inmóvil cuando se solicita movimiento reducido.
- El inventario de la API se obtiene solo cuando su isla está presente en la página.
- La sección activa sigue al documento en escritorio y móvil. Las migas de pan enlazan a las páginas padre publicadas. En una pantalla estrecha, **En esta página** abre los enlaces de sección y la exportación en Markdown. Las páginas sin secciones ofrecen **Opciones de página**.
- Anterior y Siguiente siguen el menú izquierdo en orden de lectura. Cuando un enlace cruza un límite de categoría, la línea de dirección indica la categoría de destino.
- La navegación y el contenido de la página siguen siendo enlaces ordinarios y HTML estático. Los controles de tema y búsqueda se habilitan después de que sus manejadores de cliente estén listos; el documento y la navegación siguen siendo utilizables sin JavaScript.

El inventario de la API se genera a partir de los manifiestos de paquetes públicos y las reexportaciones de TypeScript. Comprueba que cada punto de entrada tenga una guía; no demuestra que cada comportamiento tenga un ejemplo completo.

## Una página para personas y herramientas {#a-page-for-people-and-tools}

Las pestañas interactivas de formato de lectura y los enlaces directos a copias en Markdown de esta sección requieren Lumen 0.4.8 o posterior.

Elige un formato para la guía de creación. Los tres enlaces forman parte del documento estático. Usa las teclas de flecha para cambiar de pestaña, o Inicio y Fin para saltar a cualquiera de los extremos.

:::tabs{label="Formatos públicos de lectura"}
:::tab{label="HTML" value="html"}
Usa la [guía de creación](./authoring.md) para probar el diagrama y el entorno de pruebas.
:::
:::tab{label="Markdown" value="markdown"}
Lee la [guía de creación en Markdown](/es/docs/lumen/authoring.md) para reutilizar su texto y código.
:::
:::tab{label="Índice de agentes" value="agents"}
Encuentra documentos públicos en el [índice de agentes](https://omnitron.dev/llms.txt).
:::
:::

El Markdown siguiente produce este grupo. Añade una `syncKey` compartida a varios grupos en una misma página cuando la misma elección deba acompañar al lector. Asigna el mismo `value` a las elecciones equivalentes.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Conservación de enlaces públicos {#preserving-public-links}

La migración registra el inventario de rutas y anclas del sitio compilado anterior en `migration/url-contract.json`. La validación compara la nueva salida contra ese contrato y comprueba los enlaces internos en el HTML emitido, incluidos los destinos de fragmento. Los cambios de contenido deben conservar las anclas útiles externamente o proporcionar una redirección explícita y revisada.

### Paquetes de diseño, búsqueda y migración {#layout-search-and-migration-packages}

Este sitio compone su estructura de página y su búsqueda local a partir de `@omnitron-dev/lumen-ui` y conserva la paridad de rutas de Docusaurus con `@omnitron-dev/lumen-migrate`:

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` y `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Ejecuta `@omnitron-dev/lumen-migrate` desde la línea de comandos para convertir un corpus de Docusaurus existente y verificar la paridad exacta de rutas y anclas:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contrato de migración y límites de seguridad (`@omnitron-dev/lumen-migrate`):**

- **Preparación y propiedad del destino:** `docusaurus` convierte primero los archivos en un directorio privado `.lumen-migrate-stage-*` y verifica la paridad de rutas/anclas antes de reclamar de forma exclusiva un `targetDir` **inexistente** (modo `mkdir` `0700`; los directorios existentes —incluso los vacíos— y los enlaces simbólicos se rechazan, y el directorio padre ya debe existir). Copiar dentro de `targetDir` **no** es un intercambio atómico de directorios: una copia fallida conserva tanto la ruta de preparación como cualquier destino incompleto reclamado para su inspección por parte del operador. El origen y el destino deben ser rutas físicas separadas y sin solapamiento; el origen permanece de solo lectura.
- **Alcance y límites de la conversión:** Selecciona `<sourceDir>/docs` cuando existe (de lo contrario `<sourceDir>`), convierte archivos `.md`/`.mdx`/`.pdx` a `.pdx` y copia otros activos byte a byte. El análisis de configuración y barras laterales es estrictamente estático: las expresiones JS/TS dinámicas fallan explícitamente, y los componentes React personalizados, plugins, temas y `package.json` no se convierten. Los límites de admisión (`DOCUMENTATION_LIMITS`) limitan las entradas a `10,000` elementos, `64` niveles de directorio, `16 MiB` por archivo y `128 MiB` en total. `verify` sale con el código `1` ante cualquier discrepancia de paridad de ruta o ancla faltante. Los tipos exportados clave incluyen `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` y la unión `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cómo funcionan las guías interactivas {#interactive-guides}

El [recorrido HTTP](../getting-started/quickstart.md#inside-the-call) utiliza dos llamadas capturadas del SDK publicado. Ambas van al mismo servicio local de Titan. Solo cambia la versión solicitada por el cliente. La página puede mostrar la solicitud, la respuesta y los identificadores coincidentes sin una API en vivo.

El [constructor de comandos de stack](../omnitron/cli.md#inspect-one-stack) formatea nombres y opciones de solo lectura en el navegador. Lumen renderiza un ejemplo en el servidor y luego activa los controles cuando llegas a ellos. El diseño utiliza la paleta compartida de Prism, la navegación por encabezados y los controles de copia. Los estilos SSR comunes se identifican por huella digital una vez por compilación. Los listados de código habituales omiten las envolturas de línea adicionales, mientras que los ejemplos anotados las conservan.

## Código fuente y distribución {#source-and-distribution}

El sitio web y el framework se encuentran en repositorios separados. Los lectores pueden utilizar el HTML, el Markdown y el índice para agentes sin necesidad de una cuenta. La compilación de Pages descarga los paquetes de forma anónima desde el [registro de Omnitron](../getting-started/package-registry.md). Verifica los archivos del gestor de paquetes frente a sus archivos de bloqueo y comprueba las versiones bloqueadas de los paquetes con OSV. Solo la salida estática aceptada se publica en Pages.

CI instala las versiones publicadas de Lumen y Prism a partir del archivo de bloqueo del sitio web y, a continuación, verifica la documentación frente al commit exacto de Omni registrado en `src/data/api-index.json`. Ese commit puede incluir API de la plataforma más recientes, pero ya debe estar disponible en GitHub antes de hacer push del sitio web. El índice de API utiliza la misma revisión para los enlaces a las declaraciones. Una comprobación local exitosa del código fuente no garantiza que CI pueda obtenerlo.

Utiliza el flujo de trabajo habitual del SDK de Omnitron para una copia de desarrollo y versiones publicadas de los paquetes para la distribución. Un candidato del SDK no publicado debe calificarse explícitamente; un enlace de dependencia local no demuestra que la instalación desde el registro sea reproducible. Los ejemplos en vivo deben funcionar con el renderizador bloqueado.

Consulta [contribución](../community/contributing.md) para conocer el flujo de trabajo del proyecto y [compatibilidad](../reference/compatibility.md) para ver las versiones compatibles.


## Véase también {#see-also}

- [Arquitectura de Lumen](./architecture.md)
- [Demostración funcional](./showcase.md)
- [Comparación de ingeniería](./comparison.md)
- [Redacción](./authoring.md)
