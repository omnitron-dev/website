---
id: "es/lumen/authoring"
slug: "/es/docs/lumen/authoring"
title: "Redacción con Lumen"
description: "Escribe una página de Lumen con enlaces, pestañas, ejemplos ejecutables, matemáticas y diagramas."
locale: "es"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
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

Una barra inicial convierte a `slug` en una ruta absoluta del sitio. Un slug relativo se resuelve a partir del directorio del documento. Un `index.md` utiliza su ruta padre. `id` nombra el documento en el corpus y la barra lateral; es independiente de la ruta pública.

Usa ID de encabezado explícitos cuando otras páginas o lectores externos dependan de un enlace. Los encabezados automáticos repetidos reciben sufijos numéricos únicos. Los ID explícitos duplicados provocan errores.

### Esquema de frontmatter y proyección de acceso {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con límites estrictos
`MAX_DOCUMENT_BYTES` = `10 MiB` y `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` y `locale`.

La proyección de acceso utiliza `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) y `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), fallando de forma cerrada
con `FRONTMATTER_INVALID_ACCESS` ante valores no reconocidos. También puedes restringir
un encabezado o bloque individual con un atributo `access` / `data-access`;
restringir un encabezado elimina toda su sección y sus subsecciones anidadas antes de la
exportación a HTML, búsqueda o Markdown.

## Una fuente, múltiples lectores {#one-source-multiple-readers}

Lumen admite seis tipos integrados de advertencia (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) mediante la sintaxis `:::<kind>{title="..."}`:

:::note{title="Mantén el contrato visible"}
Indica la propiedad del estado, los requisitos previos, el comportamiento ante fallos y la limpieza junto al ejemplo. La búsqueda y las exportaciones para agentes ven el mismo árbol público del documento.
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

Los diagramas de Mermaid utilizan el motor real del navegador, incluidos sus diseños ELK. El HTML
estático conserva el código fuente legible del diagrama. El cliente registra `MermaidDiagram` y
carga el motor cuando la isla se hace visible; los diagramas no válidos muestran un error
y conservan su código fuente. La utilidad compartida está disponible en
`@omnitron-dev/lumen-ast/diagrams`. Requiere un DOM de navegador para el renderizado SVG;
actualmente, las exportaciones a PDF y Markdown conservan el código fuente del diagrama. Coloca entre comillas las etiquetas con signos de puntuación, por ejemplo `A["Infrastructure (Docker / bare-metal)"]`. Los códigos de escape de Mermaid usan `#quot;` o `#40;`, sin el prefijo `&` de HTML. En pantallas estrechas, desplaza el diagrama horizontalmente o expande su código fuente.

## Árboles de archivos {#file-trees}

Usa el bloque integrado de árbol de archivos para representar estructuras de directorios. Mantén los nombres de archivo en código
en línea y las descripciones en Markdown normal. Desde Lumen 0.4.8, las carpetas con
elementos secundarios utilizan controles de despliegue nativos accesibles mediante teclado y comienzan expandidas.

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
opaco; el lector independiente ResearchDocument informa una directiva desconocida
en lugar de renderizar un árbol de archivos.

## Islas selectivas de React {#selective-react-islands}

Un widget PDX declara props literales. El punto de entrada del cliente del sitio registra su componente de React con `LumenShell`; el entorno de ejecución compartido del portal lo activa en el disparador declarado.

```jsx
<ApiExplorer hydrate="load" />
```

El [explorador de API](../reference/api-index.mdx) de este sitio es una isla funcional respaldada por un inventario generado de exportaciones públicas. El resto del documento permanece renderizado en el servidor y legible sin JavaScript.

Los disparadores de activación compatibles son `load`, `idle`, `visible`, `interaction` y
disparadores de eventos DOM personalizados (`on<event>`, p. ej. `onopen-inspector`, respaldados por
`setupEventTrigger`).
Las props atraviesan un límite JSON estricto compartido entre SSR y el navegador mediante
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, máximo
`64` niveles de anidamiento). Los valores no admitidos, los ciclos y las props demasiado grandes
fallan de forma explícita; no se convierten silenciosamente en otros valores. Las expresiones arbitrarias del documento no son código de aplicación. Importa y registra los componentes de la aplicación en el punto de entrada de cliente de confianza.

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
`ComponentExample`, su despliegue nativo Source y el control Reset están disponibles desde Lumen 0.4.8. El aislamiento de errores de la vista previa, el resaltado de sintaxis progresivo y el punto de entrada `@omnitron-dev/lumen-ast/highlight` requieren Lumen 0.4.9 o posterior.
:::

Source utiliza un control de despliegue nativo y permanece legible antes de la hidratación. Reset vuelve a montar la vista previa manteniendo abierto el código fuente; un error de renderizado en el cliente permanece contenido en la vista previa para que Source y Reset sigan disponibles. El control de copia conserva el texto original, los comentarios y los saltos de línea. El [catálogo de Prism](../frontend/prism/components.md) utiliza este mismo marco.

`CodeBlock` añade colores de sintaxis claros y oscuros cuando su código fuente se hace visible. Utiliza el punto de entrada seguro para el navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode` y los tipos literales de tokens y carga bajo demanda la gramática del lenguaje solicitado. El compilador de TypeScript y Twoslash permanecen fuera del paquete del cliente. Los lenguajes desconocidos se mantienen como texto plano; si falla la descarga de una gramática, se muestra un estado junto al código fuente completo.

A partir de 0.4.12, los colores de sintaxis son independientes de la carga de la máquina. La tokenización utiliza un presupuesto de entrada determinista: hasta 2500 líneas (las primeras 400 para bloques más grandes), 2048 caracteres por línea y 131 072 caracteres en total. Se detiene antes de la primera línea que supere el presupuesto y mantiene esa línea y todo el código siguiente como texto plano. Al copiar se conserva siempre el código fuente original completo y los finales de línea.

Los bloques de código también admiten comentarios de línea mágicos (`parseCodeDirectives` en
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (línea añadida en diff),
`[!code --]` (línea eliminada en diff) y `[!code focus]` en comentarios `//`, `#` o `/* */`.

## Inspección de tipos inferidos {#inspect-inferred-types}

Un bloque delimitado `typescript twoslash` solicita análisis al servicio de lenguaje real de TypeScript. El símbolo de intercalación señala al símbolo de la línea anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

La anotación anterior se genera durante la compilación de este sitio. No es una etiqueta de tipo escrita a mano. El análisis utiliza las bibliotecas estándar empaquetadas del compilador en un archivo virtual independiente; no ejecuta el código ni importa las dependencias del espacio de trabajo de este sitio web.

## Documentos matemáticos {#mathematical-documents}

Las expresiones matemáticas en línea como $E = mc^2$ y las ecuaciones en bloque utilizan KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

El punto de entrada del cliente de este sitio importa `@omnitron-dev/prism/components/research/styles.css`, por lo que Vite publica la hoja de estilos matemática compartida y sus fuentes junto con el resto de los recursos locales. No se requiere ninguna CDN de fuentes.

### Entornos matemáticos formales y referencias cruzadas inteligentes {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` admite diez tipos de entornos matemáticos formales
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con los
atributos `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` y `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` y `QED_SYMBOL` gestionan la numeración automática y el enlace de
demostraciones entre documentos.

Las **referencias cruzadas inteligentes** en línea (`@<domain>:<target>`, como
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) se analizan mediante
`parseSmartRef` y `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) y se resuelven
frente al grafo del corpus.

Para un artículo, establece `pdf.paperSections` con los ID de documento o las rutas de origen que desees y luego ejecuta:

```bash
lumen pdf --outDir papers
```

El comando escribe un PDF por cada documento público seleccionado mediante el compilador sin conexión de Typst (`compileTypst(ast, options)` de `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configuran `paperSize` (por defecto `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizado (hasta `16` archivos / `32 MiB`), `timeoutMs` (por defecto `30_000`, máximo `120_000`) y `signal`. Las fuentes sin conexión incluidas son `NewCM10-*`, `NewCMMath-Regular.otf` y `DejaVuSansMono.ttf`; los límites estrictos restringen el código fuente Typst a `2 MiB`, el PDF emitido a `64 MiB`, las ecuaciones individuales a `32 KiB` y la concurrencia a `4` workers. El directorio de salida es obligatorio; una selección pública vacía o una entrada desconocida en `pdf.paperSections` falla antes de la compilación. Los ID de documento determinan los nombres de archivo PDF dentro de ese directorio; las rutas absolutas y el traversal se rechazan. Los comandos matemáticos no compatibles fallan de forma explícita. `katexMacros` de HTML no define macros para PDF; los bloques de diagramas conservan su código fuente en la salida PDF.

Usa `lumen types --outDir generated` para exportar uniones de TypeScript con los ID de documentos públicos, rutas e ID de objetos matemáticos. Un corpus intencionadamente vacío produce uniones `never`. Ambos comandos de exportación rechazan los errores de análisis y reemplazan por completo su generación anterior mediante el publicador verificado de Lumen. Una compilación fallida conserva la salida anterior. Usa un directorio dedicado para cada exportación, separado de la salida del sitio estático y de sus directorios ancestros o descendientes.

El directorio de origen configurado (`docs` por defecto) debe existir. Puede estar vacío, incluso en un sitio que solo tenga contenido en `pagesDir`; un directorio de páginas configurado explícitamente también debe existir. Un directorio inexistente es un error, no un corpus vacío.

## Ejecutar un ejemplo aislado {#run-an-isolated-example}

Este fragmento de JavaScript se ejecuta dentro de un worker dedicado del navegador con un entorno de ejecución
QuickJS sin capacidades privilegiadas. No tiene acceso a red, DOM, sistema de archivos ni credenciales del host. Editar el
fragmento solo modifica este ejemplo local; no llama a ningún servicio de Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

El editor anterior comienza con el valor literal de `code` de este widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Ejecuta la expresión inicial para producir `[2, 4, 6]`. Cambia el multiplicador y vuelve a ejecutarla. Restablece la expresión recargando la página. Un tiempo de espera agotado o una expresión no válida aparece en el área de resultados; una ejecución posterior inicia una ejecución nueva.

Las aplicaciones que incorporen su propio entorno interactivo pueden usar `NetronPlayground`
y `executeSandboxedCode` de `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lectura de contenido ancho {#reading-wide-content}

El código, las tablas, los diagramas y la lista de símbolos de la API conservan su propio desplazamiento nativo.
Las barras de desplazamiento internas se mantienen finas y se muestran al pasar el cursor o al recibir el foco del teclado sin
alterar el diseño. Los modos táctiles y de alto contraste conservan la visibilidad nativa.
Usa Tab para llegar a un bloque de código, una tabla o un diagrama y luego las teclas de flecha para desplazarte; los árboles de
archivos utilizan sus propios controles de despliegue. El HTML estático sigue siendo utilizable sin JavaScript en el cliente.

En una tabla de Markdown, la línea de guiones marca los encabezados de columna. Añade dos puntos al final para alinear a la derecha una columna numérica, o dos puntos en ambos extremos para centrarla. Este manual incluye la corrección del renderizador de Lumen que conserva esas opciones en HTML y PDF. Su réplica en Markdown conserva la alineación original. Puedes inspeccionar la tabla en [la lista de paquetes](../reference/packages.md).

## Verificación del resultado {#verify-the-result}

Ejecuta `lumen check` mientras redactas y luego compila e inspecciona la salida real. Que un analizador acepte un widget no garantiza que su componente registrado se haya cargado; pruébalo en la vista previa de producción. Comprueba el foco del teclado, los viewports estrechos y ambos temas de color.

## Puntos de entrada programáticos de AST y UI {#programmatic-ast-and-ui}

Las herramientas de compilación personalizadas, los editores y las islas
interactivas pueden consumir directamente el compilador de AST subyacente y las
primitivas de UI sin tener que invocar la CLI:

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
semiabiertos de índice cero (`LumenTextRange`) en cualquier dirección (`'text'` →
`'source'` o `'source'` → `'text'`), admitiendo únicamente la normalización de
saltos de línea CRLF/CR → LF y devolviendo `{ kind: 'unavailable', reason }`
siempre que falten posiciones, el texto haya sido transformado, los límites no
sean válidos o un límite divida un par CRLF o subrogado.

| Punto de entrada | Exportaciones clave |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` y `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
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
