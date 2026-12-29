---
id: "es/lumen/authoring"
slug: "/es/docs/lumen/authoring"
title: "Redacción con Lumen"
description: "Escribe una página de Lumen con enlaces, pestañas, ejemplos ejecutables, matemáticas y diagramas."
locale: "es"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Redacción con Lumen {#authoring-with-lumen}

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

Una barra diagonal inicial convierte a `slug` en una ruta absoluta del sitio. Un slug relativo se resuelve desde el directorio del documento. Un `index.md` usa su ruta padre. `id` nombra el documento en el corpus y en la barra lateral; es independiente de la ruta pública.

Usa IDs de encabezado explícitos cuando otras páginas o lectores externos dependan de un enlace. Los encabezados automáticos repetidos reciben sufijos numéricos únicos. Los IDs explícitos duplicados son errores.

### Esquema de frontmatter y proyección de acceso {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con límites estrictos
`MAX_DOCUMENT_BYTES` = `10 MiB` y `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` y `locale`.

La proyección de acceso usa `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) y `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), fallando de forma cerrada
con `FRONTMATTER_INVALID_ACCESS` ante valores no reconocidos. También puedes restringir
un encabezado o bloque individual con un atributo `access` / `data-access`:
restringir un encabezado elimina toda su sección y subsecciones anidadas antes
de la exportación a HTML, búsqueda o Markdown.

## Una fuente, múltiples lectores {#one-source-multiple-readers}

Lumen admite seis tipos integrados de avisos (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) usando la sintaxis `:::<kind>{title="..."}`:

:::note{title="Mantén el contrato visible"}
Propiedad del estado, prerrequisitos, comportamiento ante fallos y limpieza junto al ejemplo. La búsqueda y las exportaciones para agentes ven el mismo árbol de documentos públicos.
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

Abre **Fuente del diagrama** debajo del dibujo para ver su entrada de Mermaid. Es la misma entrada que renderiza el navegador.

Los diagramas de Mermaid usan el motor real del navegador, incluidos sus diseños ELK. El HTML
estático conserva el código fuente legible del diagrama. El cliente registra `MermaidDiagram` y
carga el motor cuando la isla se vuelve visible; los diagramas no válidos muestran un error
y conservan su código fuente. El asistente compartido está disponible desde
`@omnitron-dev/lumen-ast/diagrams`. Requiere un DOM del navegador para el renderizado SVG;
las exportaciones a PDF y Markdown actualmente conservan el código fuente del diagrama. Pon entre comillas las etiquetas con signos de puntuación, por ejemplo `A["Infrastructure (Docker / bare-metal)"]`. Los códigos de escape de Mermaid usan `#quot;` o `#40;`, sin prefijo `&` de HTML. En pantallas estrechas, desplaza el diagrama horizontalmente o expande su código fuente.

## Árboles de archivos {#file-trees}

Usa el bloque de árbol de archivos integrado para las estructuras de directorios. Mantén los nombres de archivo en código
en línea y las descripciones en Markdown común. Desde Lumen 0.4.8, las carpetas con
elementos hijos usan controles desplegables nativos accesibles por teclado y comienzan expandidas.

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

El bloque se renderiza como HTML estático. Las listas anidadas, los nombres de archivo y las anotaciones siguen siendo
legibles en la búsqueda y en las exportaciones a Markdown y PDF; los archivos no son enlaces simulados.
Esta es una directiva de compilación de Lumen. Prism ResearchEditor la conserva como código fuente
opaco; el lector independiente ResearchDocument informa de una directiva desconocida
en lugar de renderizar un árbol de archivos.

## Islas selectivas de React {#selective-react-islands}

Un widget PDX declara props literales. El punto de entrada del cliente del sitio registra su componente de React con `LumenShell`; el entorno de ejecución de portal compartido lo activa según el disparador declarado.

```jsx
<ApiExplorer hydrate="load" />
```

El [explorador de API](../reference/api-index.mdx) de este sitio es una isla funcional respaldada por un inventario público de exportaciones generado. El resto del documento permanece renderizado en el servidor y es legible sin JavaScript.

Los disparadores de activación compatibles son `load`, `idle`, `visible`, `interaction` y
disparadores de eventos personalizados del DOM (`on<event>`, p. ej., `onopen-inspector`, respaldados por
`setupEventTrigger`).
Las props cruzan un límite JSON estricto compartido entre SSR y el navegador a través de
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, máximo
`64` niveles de anidación). Los valores no compatibles, los ciclos y las props demasiado grandes
fallan explícitamente; no se convierten silenciosamente en valores diferentes. Las expresiones arbitrarias en un documento no son código de aplicación. Importa y registra los componentes de la aplicación en el punto de entrada confiable del cliente.

## Código fuente de componentes {#component-source}

Usa `ComponentExample` de `@omnitron-dev/lumen-ui/blocks` para mantener una vista previa de React confiable junto al módulo exacto que la implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisitos de versión"}
`ComponentExample`, su control desplegable nativo de código fuente y su control de reinicio están disponibles desde Lumen 0.4.8. El aislamiento de errores de la vista previa, el resaltado de sintaxis progresivo y la entrada `@omnitron-dev/lumen-ast/highlight` requieren Lumen 0.4.9 o posterior.
:::

El código fuente usa un control desplegable nativo y sigue siendo legible antes de la hidratación. El control de reinicio vuelve a montar la vista previa manteniendo abierto el código fuente; un error de renderizado en el cliente permanece en la vista previa para que el código fuente y el reinicio sigan disponibles. El control de copia conserva el texto original, los comentarios y los saltos de línea. El [catálogo de Prism](../frontend/prism/components.md) usa este mismo marco.

`CodeBlock` añade colores de sintaxis claros y oscuros cuando su código fuente se vuelve visible. Usa la entrada segura para el navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode(code, language?, { signal? })` y tipos literales de tokens, y carga bajo demanda la gramática del lenguaje solicitada. Pasar un `AbortSignal` comparte la descarga de la gramática entre los llamadores mientras omite la tokenización cuando la navegación o los cambios de props sustituyen al bloque (`CodeBlock` pasa automáticamente una señal vinculada al efecto). El compilador de TypeScript y Twoslash permanecen fuera del paquete del cliente. Los idiomas desconocidos permanecen como texto sin formato; un error al descargar la gramática muestra un estado junto al código fuente completo.

Desde la versión 0.4.12, los colores de sintaxis son independientes de la carga de la máquina. La tokenización usa un presupuesto de entrada determinista: hasta 2500 líneas (las primeras 400 para bloques más grandes), 2048 caracteres por línea y 131 072 caracteres en total. Se detiene antes de la primera línea que exceda el presupuesto y mantiene esa línea y todo el código fuente siguiente como un único nodo de texto sin formato, conservando las unidades de código UTF-16 exactas y los finales de línea `\n`/`\r\n`/`\r`. Al copiar siempre se conserva el código fuente original completo y los finales de línea. El controlador de copia de `LumenShell` (`DocumentCode`) rastrea la propiedad del anfitrión de forma incremental en un `WeakMap` (las eliminaciones de DOM no relacionadas no vuelven a escanear los bloques de código), oculta los controles de copia dentro de regiones `contenteditable="true"` y los restaura cuando finaliza el modo editable, y actualiza limpiamente los destinos de copia cuando un `<pre>` se reemplaza o se mueve dentro de `.lumen-doc`.

Los bloques de código también admiten comentarios mágicos de línea (`parseCodeDirectives` en
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff añadido),
`[!code --]` (diff eliminado) y `[!code focus]` en comentarios `//`, `#` o `/* */`.

## Inspección de tipos inferidos {#inspect-inferred-types}

Un bloque `typescript twoslash` solicita el análisis al servicio de lenguaje real de TypeScript. El cursor de intercalación señala el símbolo en la línea anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

La anotación anterior se genera durante la compilación de este sitio. No es una etiqueta de tipo escrita a mano. El análisis usa las bibliotecas estándar empaquetadas del compilador en un archivo virtual independiente; no ejecuta el código ni importa las dependencias del espacio de trabajo de este sitio web.

## Documentos matemáticos {#mathematical-documents}

Las expresiones matemáticas en línea como $E = mc^2$ y las ecuaciones en bloque usan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

El punto de entrada del cliente de este sitio importa `@omnitron-dev/prism/components/research/styles.css`, por lo que Vite publica la hoja de estilos matemática compartida y sus fuentes junto con los demás recursos locales. No se requiere ningún CDN de fuentes.

### Entornos matemáticos formales y referencias cruzadas inteligentes {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` admite diez tipos de entornos matemáticos formales
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con
los atributos `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` y `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` y `QED_SYMBOL` controlan la numeración automática y el enlace
de demostraciones entre documentos.

Las **referencias cruzadas inteligentes** en línea (`@<domain>:<target>`, como
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) son analizadas por
`parseSmartRef` y `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) y se resuelven
respecto al grafo del corpus.

Para un artículo, configura `pdf.paperSections` con los IDs de documento o las rutas de origen que desees y luego ejecuta:

```bash
lumen pdf --outDir papers
```

El comando escribe un PDF por cada documento público seleccionado usando el compilador Typst sin conexión (`compileTypst(ast, options)` de `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configuran `paperSize` (por defecto `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizado (hasta `16` archivos / `32 MiB`), `timeoutMs` (por defecto `30_000`, máx. `120_000`) y `signal`. Las fuentes integradas sin conexión son `NewCM10-*`, `NewCMMath-Regular.otf` y `DejaVuSansMono.ttf`; los límites estrictos restringen el código fuente de Typst a `2 MiB`, el PDF emitido a `64 MiB`, las ecuaciones individuales a `32 KiB` y la concurrencia a `4` workers. El directorio de salida es obligatorio; una selección pública vacía o una entrada desconocida en `pdf.paperSections` falla antes de la compilación. Los IDs de documento determinan los nombres de archivo PDF dentro de ese directorio; las rutas absolutas y el recorrido de directorios se rechazan. Los comandos matemáticos no compatibles fallan explícitamente. Las macros HTML `katexMacros` no definen macros de PDF; los bloques de diagrama conservan su código fuente en la salida PDF.

Usa `lumen types --outDir generated` para exportar uniones de TypeScript de IDs de documentos públicos, rutas e IDs de objetos matemáticos. Un corpus intencionadamente vacío produce uniones `never`. Ambos comandos de exportación rechazan errores de análisis y reemplazan su generación anterior completa mediante el publicador verificado de Lumen. Una compilación fallida conserva la salida anterior. Usa un directorio dedicado para cada exportación, separado de la salida del sitio estático y de sus ancestros o descendientes.

El directorio de origen configurado (`docs` por defecto) debe existir. Puede estar vacío, incluso en un sitio que solo tenga contenido en `pagesDir`; un directorio de páginas configurado explícitamente también debe existir. Un directorio faltante es un error, no un corpus vacío.

## Ejecutar un ejemplo aislado {#run-an-isolated-example}

Este fragmento de JavaScript se ejecuta dentro de un worker de navegador dedicado con un entorno de ejecución
QuickJS sin capacidades. No tiene red, DOM, sistema de archivos ni credenciales del anfitrión. Editar el
fragmento cambia solo este ejemplo local; no llama a ningún servicio de Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

El editor anterior comienza con el valor literal de `code` de este widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Ejecuta la expresión inicial para producir `[2, 4, 6]`. Cambia el multiplicador y ejecútalo de nuevo. Restablece la expresión recargando la página. Un tiempo de espera agotado o una expresión no válida aparece en el área de resultados; una ejecución posterior inicia una ejecución nueva.

Las aplicaciones que incrustan su propio entorno interactivo pueden usar `NetronPlayground`
y `executeSandboxedCode` de `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lectura de contenido ancho {#reading-wide-content}

El código, las tablas, los diagramas y la lista de símbolos de la API conservan su propio desplazamiento nativo.
Las barras de desplazamiento internas permanecen delgadas y se muestran al pasar el cursor o al recibir el foco del teclado sin
alterar el diseño. Los modos táctiles y de alto contraste conservan la visibilidad nativa.
Use Tab para llegar a un bloque de código, una tabla o un diagrama y, luego, las teclas de flecha para desplazarse; los árboles
de archivos usan sus controles de despliegue existentes. El HTML estático sigue siendo utilizable
sin JavaScript en el cliente.

En una tabla de Markdown, la línea de guiones marca los encabezados de columna. Agregue dos puntos al final para alinear a la derecha una columna numérica, o dos puntos en ambos extremos para centrarla. Este manual incluye la corrección del renderizador de Lumen que preserva esas elecciones en HTML y PDF. Su réplica en Markdown conserva la alineación original. Puede inspeccionar la tabla en [la lista de paquetes](../reference/packages.md).

## Verificar el resultado {#verify-the-result}

Ejecute `lumen check` mientras redacta y, luego, compile e inspeccione la salida real. Que un analizador acepte un widget no es prueba de que su componente registrado se haya cargado; pruébelo en la vista previa de producción. Verifique el foco del teclado, los viewports estrechos y ambos temas de color.

## Puntos de entrada programáticos del AST y la interfaz de usuario {#programmatic-ast-and-ui}

Las herramientas de compilación personalizadas, los editores y las islas interactivas pueden consumir directamente
el compilador de AST subyacente y las primitivas de interfaz de usuario sin invocar la CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` asigna rangos UTF-16
semiabiertos basados en cero (`LumenTextRange`) en cualquier dirección (`'text'` →
`'source'` o `'source'` → `'text'`), admitiendo únicamente la normalización de saltos de línea CRLF/CR → LF
y devolviendo `{ kind: 'unavailable', reason }` siempre que falten posiciones,
el texto haya sido transformado, los límites no sean válidos o un límite divida un
par CRLF o subrogado.

| Punto de entrada | Exportaciones principales |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` y `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Véase también {#see-also}

- [Arquitectura y límites de verificación](./architecture.md)
- [Demostración funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [La compilación de este sitio](./this-site.md)
