---
id: "es/lumen/authoring"
slug: "/es/docs/lumen/authoring"
title: "Creación de contenido con Lumen"
description: "Escribe una página de Lumen con enlaces, pestañas, ejemplos ejecutables, matemáticas y diagramas."
locale: "es"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Creación de contenido con Lumen {#authoring-with-lumen}

Mantén el documento útil como HTML estático. Añade una isla donde la interacción ayude al lector a inspeccionar un resultado.

## Rutas y encabezados estables {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Una barra inicial convierte a `slug` en una ruta absoluta del sitio. Un slug relativo se resuelve desde el directorio del documento. Un archivo `index.md` usa su ruta padre. `id` nombra al documento en el corpus y en la barra lateral; es independiente de la ruta pública.

Usa IDs de encabezado explícitos cuando otras páginas o lectores externos dependan de un enlace. Los encabezados automáticos repetidos reciben sufijos numéricos únicos. Los IDs explícitos duplicados provocan errores.

## Una fuente, múltiples lectores {#one-source-multiple-readers}

:::note{title="Mantén el contrato visible"}
Indica la propiedad, los requisitos previos, el comportamiento ante fallos y la limpieza junto al ejemplo. Las exportaciones de búsqueda y de agentes ven el mismo árbol público de documentos.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Abre **Fuente del diagrama** debajo del gráfico para ver su entrada de Mermaid. Es la misma entrada que renderiza el navegador.

Los diagramas de Mermaid usan el motor real del navegador, incluidos sus diseños ELK. El HTML estático conserva el código fuente legible del diagrama. El cliente registra `MermaidDiagram` y carga el motor cuando la isla pasa a ser visible; los diagramas no válidos muestran un error y conservan su código fuente. El asistente compartido está disponible en `@omnitron-dev/lumen-ast/diagrams`. Requiere un DOM de navegador para el renderizado SVG; las exportaciones a PDF y Markdown actualmente conservan el código fuente del diagrama. Pon entre comillas las etiquetas con signos de puntuación, por ejemplo `A["Infrastructure (Docker / bare-metal)"]`. Los códigos de escape de Mermaid usan `#quot;` o `#40;`, sin el prefijo HTML `&`. En pantallas estrechas, desplaza el diagrama horizontalmente o expande su código fuente.

## Árboles de archivos {#file-trees}

Usa el bloque integrado de árbol de archivos para estructuras de directorios. Mantén los nombres de archivo en código en línea y las descripciones en Markdown normal. Desde Lumen 0.4.8, las carpetas con elementos secundarios usan controles de despliegue nativos accesibles mediante teclado y comienzan expandidas.

:::filetree{title="my-service/"}
- `src/` — código fuente de la aplicación
  - `main.ts` — punto de entrada
  - `modules/`
    - `users.module.ts` — módulo de funcionalidad
- `package.json` — dependencias y comandos
:::

Copia este Markdown para reproducir el árbol:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

El bloque se renderiza como HTML estático. Las listas anidadas, los nombres de archivo y las anotaciones siguen siendo legibles en la búsqueda y en las exportaciones a Markdown y PDF; los archivos no son enlaces simulados. Esta es una directiva de compilación de Lumen. ResearchEditor de Prism la conserva como código fuente opaco; el lector independiente ResearchDocument informa de una directiva desconocida en lugar de renderizar un árbol de archivos.

## Islas de React selectivas {#selective-react-islands}

Un widget PDX declara propiedades literales. El punto de entrada del cliente del sitio registra su componente de React con `LumenShell`; el tiempo de ejecución compartido del portal lo activa en el disparador declarado.

```jsx
<ApiExplorer hydrate="load" />
```

El [explorador de API](../reference/api-index.mdx) de este sitio es una isla funcional respaldada por un inventario generado de exportaciones públicas. El resto del documento permanece renderizado en el servidor y legible sin JavaScript.

Los disparadores de activación compatibles son `load`, `idle`, `visible` e `interaction`. Las propiedades cruzan un límite JSON estricto compartido por SSR y el navegador a través de `@omnitron-dev/lumen-ast/islands`. Los valores no compatibles, los ciclos y las propiedades demasiado grandes fallan de forma explícita; no se convierten silenciosamente en valores diferentes. Las expresiones arbitrarias en documentos no son código de aplicación. Importa y registra los componentes de la aplicación en el punto de entrada de cliente de confianza.

## Código fuente de componentes {#component-source}

Usa `ComponentExample` de `@omnitron-dev/lumen-ui/blocks` para mantener una vista previa de React de confianza junto al módulo exacto que la implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisitos de versión"}
`ComponentExample`, su control nativo desplegable de código fuente y el control de reinicio están disponibles desde Lumen 0.4.8. El aislamiento de errores de vista previa, el resaltado de sintaxis progresivo y la entrada `@omnitron-dev/lumen-ast/highlight` requieren Lumen 0.4.9 o posterior.
:::

El código fuente usa un elemento desplegable nativo y permanece legible antes de la hidratación. El reinicio vuelve a montar la vista previa manteniendo abierto el código fuente; un error de renderizado en el cliente permanece contenido en la vista previa para que el código fuente y el reinicio sigan disponibles. El control de copia conserva el texto original, los comentarios y los saltos de línea. El [catálogo de Prism](../frontend/prism/components.md) utiliza este mismo marco.

`CodeBlock` añade colores de sintaxis claros y oscuros cuando su código fuente pasa a ser visible. Utiliza la entrada segura para navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode` y tipos de tokens literales, y carga bajo demanda la gramática del lenguaje solicitado. El compilador de TypeScript y Twoslash permanecen fuera del paquete del cliente. Los lenguajes desconocidos permanecen como texto plano; una descarga de gramática fallida muestra un estado junto al código fuente completo.

Desde la versión 0.4.12, los colores de sintaxis son independientes de la carga de la máquina. La tokenización usa un presupuesto de entrada determinista: hasta 2.500 líneas (las primeras 400 para bloques más grandes), 2.048 caracteres por línea y 131.072 caracteres en total. Se detiene antes de la primera línea que supere el presupuesto y mantiene esa línea y todo el código siguiente como texto plano. La copia siempre conserva el código fuente original completo y los finales de línea.

## Inspeccionar tipos inferidos {#inspect-inferred-types}

Un bloque de código `typescript twoslash` solicita análisis al servicio de lenguaje real de TypeScript. El símbolo de intercalación apunta al símbolo de la línea anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

La anotación anterior se genera durante la compilación de este sitio. No es una etiqueta de tipo escrita a mano. El análisis utiliza las bibliotecas estándar empaquetadas del compilador en un archivo virtual independiente; no ejecuta el código ni importa las dependencias del espacio de trabajo de este sitio web.

## Documentos matemáticos {#mathematical-documents}

Las matemáticas en línea como $E = mc^2$ y las ecuaciones en bloque utilizan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

El punto de entrada del cliente de este sitio importa `@omnitron-dev/prism/components/research/styles.css`, de modo que Vite publica la hoja de estilos matemática compartida y sus fuentes junto con el resto de recursos locales. No se requiere ningún CDN de fuentes.

Para un artículo, configura `pdf.paperSections` con los IDs de documento o las rutas de origen que desees y luego ejecuta:

```bash
lumen pdf --outDir papers
```

El comando escribe un PDF por cada documento público seleccionado utilizando el compilador sin conexión Typst. El directorio de salida es obligatorio; una selección pública vacía o una entrada `pdf.paperSections` desconocida falla antes de la compilación. Los IDs de documento determinan los nombres de archivo PDF dentro de ese directorio; las rutas absolutas y el recorrido de directorios se rechazan. Los comandos matemáticos no compatibles fallan de forma explícita. Las macros HTML `katexMacros` no definen macros de PDF; los bloques de diagrama conservan su código fuente en la salida PDF.

Usa `lumen types --outDir generated` para exportar uniones de TypeScript de IDs de documentos públicos, rutas e IDs de objetos matemáticos. Un corpus intencionadamente vacío produce uniones `never`. Ambos comandos de exportación rechazan errores de análisis y reemplazan su generación anterior completa mediante el publicador verificado de Lumen. Una compilación fallida conserva la salida anterior. Usa un directorio dedicado para cada exportación, separado de la salida del sitio estático y de sus directorios superiores o descendientes.

El directorio de origen configurado (`docs` por defecto) debe existir. Puede estar vacío, incluso en un sitio que solo tenga contenido en `pagesDir`; un directorio de páginas configurado explícitamente también debe existir. Un directorio ausente es un error, no un corpus vacío.

## Ejecutar un ejemplo aislado {#run-an-isolated-example}

Este fragmento de JavaScript se ejecuta dentro de un worker dedicado del navegador con un entorno de ejecución QuickJS sin capacidades. No tiene acceso a la red, al DOM, al sistema de archivos ni a credenciales del host. Editar el fragmento solo cambia este ejemplo local; no llama a ningún servicio de Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

El editor anterior comienza con el valor literal `code` de este widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Ejecuta la expresión inicial para producir `[2, 4, 6]`. Cambia el multiplicador y ejecútala de nuevo. Restablece la expresión recargando la página. Un tiempo de espera agotado o una expresión no válida aparece en el área de resultados; una ejecución posterior inicia una ejecución nueva.

## Lectura de contenido ancho {#reading-wide-content}

El código, las tablas, los diagramas y la lista de símbolos de la API mantienen su propio desplazamiento nativo. Las barras de desplazamiento internas permanecen delgadas y se muestran al pasar el cursor o al enfocar con el teclado sin cambiar el diseño. Los modos táctiles y de alto contraste conservan la visibilidad nativa. Usa Tab para llegar a un bloque de código, una tabla o un diagrama, y luego las teclas de flecha para desplazarte; los árboles de archivos usan sus controles de despliegue existentes. El HTML estático sigue siendo utilizable sin JavaScript en el cliente.

En una tabla de Markdown, la línea de guiones marca los encabezados de columna. Añade dos puntos al final para alinear a la derecha una columna numérica, o dos puntos en ambos extremos para centrarla. Este manual incluye la corrección del renderizador de Lumen que conserva esas elecciones en HTML y PDF. Su réplica en Markdown conserva la alineación original. Puedes inspeccionar la tabla en [la lista de paquetes](../reference/packages.md).

## Verificar el resultado {#verify-the-result}

Ejecuta `lumen check` mientras redactas, luego compila e inspecciona la salida real. Que un analizador acepte un widget no es prueba de que su componente registrado se haya cargado; pruébalo en la vista previa de producción. Comprueba el enfoque del teclado, las ventanas gráficas estrechas y ambos temas de color.

## Puntos de entrada programáticos de AST y UI {#programmatic-ast-and-ui}

Las herramientas de compilación personalizadas, los editores y las islas interactivas pueden consumir directamente el compilador AST subyacente y las primitivas de UI sin invocar la CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Véase también {#see-also}

- [Arquitectura y límites de verificación](./architecture.md)
- [Demostración funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [Compilación de este sitio](./this-site.md)
