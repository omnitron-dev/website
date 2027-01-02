---
id: "es/lumen/this-site"
slug: "/es/docs/lumen/this-site"
title: "Cómo se construye este manual"
description: "Vea cómo omnitron.dev compila, verifica y publica sus páginas, la búsqueda local y las exportaciones a Markdown."
locale: "es"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Cómo se construye este manual {#how-this-manual-is-built}

Este repositorio utiliza la CLI estándar de Lumen. Su diseño emplea los componentes de navegación de Lumen y la identidad compartida de Prism usada por Omnitron Console.

## La ruta de compilación {#the-build-path}

1. La tarea nativa `build` de Xec ejecuta Lumen y, a continuación, verifica las rutas emitidas. `lumen.config.ts` declara los directorios de documentos y páginas, `titleTemplate: '{title} · {site}'` para mantener títulos consistentes en las pestañas del navegador, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` para un catálogo `llms-full.txt` por idioma con fragmentos de 1 MiB en las 16 configuraciones regionales, el diseño SSR, el registro compartido de islas y el punto de entrada del cliente.
2. Lumen analiza el corpus, resuelve las rutas públicas y comprueba los enlaces internos y las anclas.
3. La proyección de audiencia pública proporciona HTML, búsqueda y exportaciones a Markdown.
4. Los ejemplos de React registrados se renderizan con el contexto de la página durante la compilación, incluidos los módulos diferidos. Vite empaqueta el punto de entrada del cliente declarado; `LumenShell` mantiene visible la vista previa estática hasta que se confirma su reemplazo interactivo.
5. La generación completada reemplaza la salida anterior una vez que se ha escrito todo su inventario. Si falla una comprobación de contenido, se conserva la generación anterior.

No se requiere ningún RPC de aplicación para leer o buscar en este manual estático.

Los comandos de compilación, comprobación, vista previa, desarrollo y exportación de corpus cargan el mismo grafo ejecutable del proyecto, incluidos `import.meta.glob` y las importaciones de código fuente sin procesar. Las integraciones programáticas utilizan `withLumenProject(root, async ({ config, build }) => { ... })` y finalizan su trabajo antes de que retorne esa función de devolución de llamada.

Vite compila juntos la configuración de confianza, el diseño y el renderizador. Los componentes locales y los paquetes importados comparten las dependencias pares de React del proyecto. Lumen mantiene los módulos compilados del servidor en memoria durante las compilaciones y el inicio de la vista previa, incluidas las importaciones diferidas. Esto ahorra una escritura por cada fragmento de JavaScript. Los archivos publicados, el inventario y la instantánea de vista previa siguen necesitando espacio en disco.

Los recursos del navegador entran a través de `clientEntry`, `stylesheets` o `publicDir`. El CSS importado por el diseño del servidor o por los ejemplos registrados, incluidas sus fuentes e imágenes relativas, entra en la misma generación de salida verificada. El compilador preserva los límites de los módulos diferidos, por lo que un componente diferido del navegador no se evalúa mientras se compila una vista previa estática no relacionada. Las importaciones de URL de recursos en JavaScript del lado del servidor requieren activos integrados o URL públicas explícitas; los archivos emitidos en conflicto hacen fallar la compilación.

### Precargar la fuente que usará el navegador {#client-asset-url}

Suponga que una hoja de estilos del cliente hace referencia a `./book.woff2` y ese archivo se encuentra junto a su módulo de diseño. La compilación del cliente puede renombrarlo con un hash de contenido. En el diseño del servidor, solicite a `clientAssetUrl` la URL emitida para que la precarga y la hoja de estilos soliciten el mismo archivo.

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

Esta búsqueda no emite archivos nuevos. La URL ya incluye el prefijo de despliegue. Omita la precarga si el binario se integró en línea, el origen se asigna a múltiples salidas, falta el archivo o el cliente no tiene metadatos de compilación. En el panel de red del navegador, filtre por `woff2` y verifique que la precarga y el CSS compartan una petición en una visita en frío.

Para hojas de estilos idénticas de servidor y cliente en el mismo directorio de activos, Lumen puede reutilizar una URL en ambas posiciones. Mantener ambos enlaces preserva la cascada. Directorios distintos pueden resolver las URL relativas de manera diferente, por lo que esos recursos se mantienen separados.

Lumen también recopila el [inicializador de tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) y el [posicionamiento de la barra lateral](../frontend/prism/components.md#sidebar-position) de Prism mientras renderiza una página. Ninguno de los dos necesita un segundo script del sitio.

### Reemplazar una generación completa {#replace-generation}

La publicación persiste un pequeño registro de recuperación antes de mover la salida anterior. Tras una interrupción, la siguiente compilación o ejecución de servicio verifica la propiedad y los hashes de los archivos antes de conservar la nueva generación completa o restaurar la anterior completa. `lumen serve` mantiene una instantánea verificada hasta su cierre; reinícielo para previsualizar una compilación posterior. No apunte otro servidor de desarrollo a la salida mutable mientras recompila. Se trata de un reemplazo de directorio recuperable en un sistema de archivos local de macOS o Linux, con una breve ventana durante el renombrado; la publicación en Windows no está soportada.

## Qué es interactivo {#what-is-interactive}

- La cabecera abre el diálogo de búsqueda local de Lumen.
- Los ejemplos ordinarios de Prism incluyen su vista previa inicial y su código fuente en el HTML estático. Sus controles se habilitan cuando los manejadores están listos. Los ejemplos inmediatos permiten que la carga asíncrona alcance el límite exterior de Lumen, que conserva la vista previa estática completa; no la reemplazan con un marcador de carga. Los ejemplos que requieren bibliotecas exclusivas del navegador ofrecen explícitamente **Cargar ejemplo**, en lugar de fallar silenciosamente durante la compilación.
- El [explorador de arquitectura de Lumen](./architecture.md#explore-the-pipeline) muestra salidas reproducibles del compilador y del corpus y una interacción local real de React, utilizando el mismo registro de ejemplos de Prism.
- El índice de API filtra los símbolos públicos generados por paquete, ruta de importación y tipo.
- La guía de autoría ejecuta JavaScript editable dentro de un worker acotado de QuickJS y renderiza un diagrama de Mermaid con el motor real del navegador.
- Las anotaciones de tipos y la tipografía matemática se generan durante la compilación y siguen siendo legibles sin JavaScript.
- El menú de temas ofrece Claro, Oscuro y Sistema. Recuerda el modo seleccionado; Sistema sigue los cambios en la preferencia del sistema operativo. Los tokens de color compartidos se aplican antes de que se monte el cliente, y PrismProvider gestiona las actualizaciones de tema en vivo.
- La marca de la cabecera se despliega al pasar el cursor o al recibir el foco del teclado y vuelve después a su estado inicial. Permanece inmóvil cuando se solicita movimiento reducido.
- El inventario de API se obtiene únicamente cuando su isla está presente en la página.
- La sección activa sigue al documento en escritorio y móvil. Las migas de pan enlazan a las páginas padre publicadas. En una pantalla estrecha, **En esta página** abre los enlaces de sección y la exportación a Markdown. Las páginas sin secciones ofrecen **Opciones de página**.
- Anterior y Siguiente siguen el menú izquierdo en orden de lectura. Cuando un enlace cruza el límite de una categoría, la línea de dirección indica el nombre de la categoría de destino.
- La navegación y el contenido de la página siguen siendo enlaces ordinarios y HTML estático. Los controles de tema y búsqueda se habilitan cuando sus manejadores de cliente están listos; el documento y la navegación siguen siendo utilizables sin JavaScript.

El inventario de API se genera a partir de los manifiestos de paquetes públicos y las reexportaciones de TypeScript. Comprueba que cada punto de entrada tenga una guía; no demuestra que cada comportamiento cuente con un ejemplo completo.

## Una página para personas y herramientas {#a-page-for-people-and-tools}

Las pestañas interactivas de formato de lectura y los enlaces espejo directos a Markdown de esta sección requieren Lumen 0.4.8 o posterior.

Elija un formato para la guía de autoría. Los tres enlaces forman parte del documento estático. Use las teclas de flecha para cambiar de pestaña, o Inicio y Fin para saltar a cualquiera de los extremos.

:::tabs{label="Formatos de lectura públicos"}
:::tab{label="HTML" value="html"}
Use la [guía de autoría](./authoring.md) para probar el diagrama y el entorno interactivo.
:::
:::tab{label="Markdown" value="markdown"}
Lea la [guía de autoría en Markdown](/es/docs/lumen/authoring.md) para reutilizar su texto y código.
:::
:::tab{label="Índice para agentes" value="agents"}
Encuentre documentos públicos en el [índice para agentes](https://omnitron.dev/llms.txt).
:::
:::

El Markdown siguiente produce este grupo. Agregue un `syncKey` compartido a varios grupos de una misma página cuando la misma elección deba seguir al lector. Asigne el mismo `value` a las opciones coincidentes.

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

## Preservar los enlaces públicos {#preserving-public-links}

La migración registra el inventario de rutas y anclas del sitio compilado anterior en `migration/url-contract.json`. La validación compara la nueva salida con ese contrato y comprueba los enlaces internos en el HTML emitido, incluidos los destinos de fragmento. Los cambios de contenido deben conservar las anclas útiles externamente o proporcionar una redirección explícita revisada.

### Paquetes de diseño, búsqueda y migración {#layout-search-and-migration-packages}

Este sitio compone la estructura de su página y su búsqueda local con `@omnitron-dev/lumen-ui` y preserva la paridad de rutas de Docusaurus con `@omnitron-dev/lumen-migrate`:

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (incluye `translationMissing` y `sectionMissing` en los 8 catálogos integrados), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` y `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Ejecute `@omnitron-dev/lumen-migrate` desde la línea de comandos para convertir un corpus existente de Docusaurus y verificar la paridad exacta de rutas y anclas:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contrato de migración y límites de seguridad (`@omnitron-dev/lumen-migrate`):**

- **Preparación y propiedad del destino:** `docusaurus` convierte primero los archivos en un directorio privado `.lumen-migrate-stage-*` y verifica la paridad de rutas y anclas antes de reclamar de forma exclusiva un `targetDir` **inexistente** (`mkdir` con modo `0700`; se rechazan los directorios existentes —incluso los vacíos— y los enlaces simbólicos, y el directorio padre debe existir previamente). Copiar en `targetDir` **no** es un intercambio atómico de directorios: una copia fallida conserva tanto la ruta de preparación como cualquier destino incompleto reclamado para que el operador los inspeccione. El origen y el destino deben ser rutas físicas separadas y sin solapamiento; el origen permanece en modo de solo lectura.
- **Alcance y límites de la conversión:** Selecciona `<sourceDir>/docs` cuando está presente (de lo contrario, `<sourceDir>`), convierte los archivos `.md`/`.mdx`/`.pdx` a `.pdx` y copia otros activos byte a byte. El análisis de la configuración y de las barras laterales es estrictamente estático: las expresiones dinámicas de JS/TS fallan explícitamente, y los componentes personalizados de React, los complementos, los temas y `package.json` no se convierten. Los límites de admisión (`DOCUMENTATION_LIMITS`) restringen las entradas a `10,000` elementos, `64` niveles de directorio, `16 MiB` por archivo y `128 MiB` en total. `verify` termina con el código `1` ante cualquier ruta faltante o discrepancia en la paridad de anclas. Los tipos clave exportados incluyen `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` y la unión `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Cómo funcionan las guías interactivas {#interactive-guides}

El [recorrido HTTP](../getting-started/quickstart.md#inside-the-call) utiliza dos llamadas capturadas del SDK publicado. Ambas se dirigen al mismo servicio local de Titan. Solo cambia la versión solicitada por el cliente. La página puede mostrar la petición, la respuesta y los identificadores coincidentes sin necesidad de una API en vivo.

El [constructor de comandos de pila](../omnitron/cli.md#inspect-one-stack) formatea nombres y opciones de solo lectura en el navegador. Lumen renderiza un ejemplo en el servidor y luego activa los controles cuando usted llega a ellos. El diseño utiliza la paleta compartida de Prism, la navegación por encabezados y los controles de copia. Los estilos SSR comunes se marcan con huella digital una sola vez por compilación. Los listados de código ordinarios omiten envoltorios de línea adicionales, mientras que los ejemplos anotados los conservan.

## Origen y distribución {#source-and-distribution}

El sitio web y el framework son repositorios separados. Los lectores pueden usar
el HTML, el Markdown y el índice de agentes sin una cuenta. La compilación de
Pages descarga los paquetes de forma anónima desde el
[registro de Omnitron](../getting-started/package-registry.md). Verifica los
archivos del gestor de paquetes con sus lockfiles y comprueba las versiones
fijadas de los paquetes con OSV. Solo la salida estática aceptada pasa a Pages.

CI instala las versiones publicadas de Lumen y Prism desde el lockfile del
sitio web y luego verifica la documentación con el commit exacto de Omni
registrado en `src/data/api-index.json`. Ese commit puede incluir API de
plataforma más recientes, pero ya debe estar disponible en GitHub antes de hacer
push del sitio web. El índice de API usa la misma revisión para los enlaces de
declaración. Una comprobación local de código fuente exitosa no garantiza que CI
pueda obtenerlo.

Usa el flujo de trabajo normal del SDK de Omnitron para una copia de trabajo de
desarrollo y las versiones publicadas de los paquetes para la distribución. Un
candidato de SDK no publicado debe calificarse explícitamente; un enlace de
dependencia local no constituye prueba de una instalación reproducible desde el
registro. Los ejemplos en vivo deben funcionar con el renderizador fijado.

Consulta [contribuir](../community/contributing.md) para ver el flujo de trabajo del proyecto y [compatibilidad](../reference/compatibility.md) para conocer las versiones compatibles.


## Véase también {#see-also}

- [Arquitectura de Lumen](./architecture.md)
- [Escaparate funcional](./showcase.md)
- [Comparativa de ingeniería](./comparison.md)
- [Creación de contenido](./authoring.md)
