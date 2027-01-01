---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema MUI compartido."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, ecuaciones, diagramas de Mermaid independientes (`embeddedMedia="text"` con lista estricta permitida de diagramas de flujo de texto), artículos multipágina indexados, comparaciones paginadas (con navegación de cambios controlada o no controlada y `renderChangeActions`) y citas con mapeo exacto de origen (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar bloques científicos, tablas y ecuaciones visuales en LaTeX con colaboración en vivo mediante Netron (`ResearchCollaboration`, `createNetronResearchTransport`), borradores sin conexión persistentes (`openResearchDraft`, `listResearchDrafts`), historial de revisiones, discusiones ancladas y sugerencias |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Diseñar rutas de revisión condicionales en múltiples etapas (`createResearchRoute`, `researchRouteError`), inspeccionar análisis y tendencias de revisión (`exportReviewOverview`, `researchReviewMetrics`) y gestionar notificaciones de la bandeja de entrada personal |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeccionar entidades, relaciones tipadas y vecindades anidadas con navegación que preserva el foco y puertos acotados |

Importa el subpaquete `styles.css` correspondiente para cada componente. Renderízalos
bajo el tema de Prism de la aplicación. Los botones, campos de búsqueda, cuadros de diálogo
de inserción y menús de bloques usan MUI, por lo que las sobrescrituras de componentes y la
configuración regional de la aplicación también se aplican dentro del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un
renderizador de ecuaciones. Pasa `sourceProfile="docusaurus"` a `ResearchDocument` o a
`parseResearchMarkdown` cuando renderices documentos que declaren anclas de encabezado
explícitas `{#id}`, enlaces `#fragment` con espacio de nombres y avisos al estilo de Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, avisos anidados mediante
dos puntos adicionales en el par exterior, aperturas literales sin emparejar con límites de
profundidad aplicados antes del aplanamiento, bloques delimitados intactos dentro de código,
matemáticas o HTML sin procesar, y avisos inmediatamente después de un comentario HTML completo
o un `<div>` emparejado simple; los bloques HTML complejos requieren una línea en blanco; el perfil
predeterminado `'research'` trata los encabezados literalmente). El lector y el editor renderizan
mediante la dependencia KaTeX declarada de Prism; el tokenizador Markdown se incluye con Prism.
Los consumidores no necesitan sobrescribir una segunda versión del renderizador. Los diagramas se
centran hasta su ancho natural y se reducen al 75 % en pantallas estrechas antes de desplazarse
horizontalmente; los renderizadores personalizados pueden compartir el mismo dimensionamiento mediante
`diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` desde
`@omnitron-dev/prism/components/doc-layout`.

## Un sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo provienen de
`theme.shape.borderRadius`. Sobrescríbelos a través del
[tema de Prism](./theme.md), en lugar de añadir CSS global para `button` o `input`.
Los componentes científicos también exponen dos variables CSS heredadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La primera controla los límites estructurales. La segunda controla el foco del teclado
y el indicador de inserción del editor. La selección cambia el color sin desplazar el
diseño. Los nodos, controles, aristas y el índice con búsqueda de React Flow heredan la
misma paleta. Los controles nativos del lienzo permanecen restringidos al grafo.

`className` y `sx` permiten la composición por instancia. Las etiquetas del grafo y del editor
son configurables; pasa un objeto `labels` para localizar sus controles. La ranura
`renderDetails` de un grafo puede contener información de revisión y verificación específica de la
aplicación sin acoplar Prism al backend de esa aplicación.

## Mantener separadas la semántica del documento y del conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un
`ResearchSnapshot`; llama a `getSource()` para obtener el código fuente actual exacto.
El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo estado,
incluida la última transacción entregada. Si un filtro de ProseMirror rechaza una
transacción de edición de documento, código fuente de bloque o enlace, el editor emite
`source_rejected` y mantiene abierto el cuadro de diálogo de edición con la entrada del
usuario intacta. Reemplaza la clave de React cuando cargues una edición diferente, o
reconcilia explícitamente un borrador existente antes de reemplazarlo. `readOnly` deshabilita
la edición en la propia superficie `contenteditable`.

Los widgets científicos registrados utilizan entradas explícitas de tipo y versión. Un
documento no puede autorizar nuevos widgets ejecutables. Los bloques fuente no soportados
se conservan, y cambiar el registro de widgets del host no descarta el borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidades y
relaciones. Las relaciones tienen puertos de entrada y salida ordenados: no se aplanan
en aristas arbitrarias por pares. El componente valida las referencias antes de la
proyección y acota la vecindad mostrada con `visibleBudget`. Las relaciones omitidas se
cuentan explícitamente. Arrastrar cambia las coordenadas visuales mediante `onLayoutChange`;
no modifica la relación de conocimiento.

Los roles de las aristas se miden y posicionan conjuntamente, con cuadros de etiqueta que no se
superponen y que también evitan los límites de los nodos. Las líneas guía punteadas mantienen la
asociación con las etiquetas desplazadas; los roles repetidos nunca se fusionan. `edgeLabelGap` y
`edgeLabelMaxWidth` configuran el espaciado y el ajuste de línea. El ajuste a la vista incluye
la extensión de las etiquetas. Al hacer clic en una línea se selecciona la relación; arrastrar
sigue cambiando únicamente las coordenadas. Al expandir el grafo se abre un cuadro de diálogo en
pantalla completa cuyo nombre accesible proviene del título visible del grafo (`labels.title`),
y al pulsar Escape o Contraer se devuelve el foco del teclado al botón en línea Expandir
(`labels.expand` / `labels.collapse`).

El host es propietario de la persistencia, los permisos, la selección de revisiones y la
comprobación de pruebas. Una selección visual o una ecuación renderizada no es un certificado de
prueba. Proporciona el estado verificado y los diagnósticos desde el host mediante `renderDetails`
y componentes habituales de Prism.

## Ecuaciones en contexto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haz clic en una ecuación o
entra en una ecuación en línea adyacente con una tecla de flecha. `Ctrl/Command + Shift + M`
inserta una ecuación en línea. `Escape` o `Enter` regresa al documento;
`Shift + Enter` permanece disponible para MathLive. Las flechas de límite navegan fuera de la
fórmula. Una ecuación en bloque sin ningún vecino de texto alcanzable crea un párrafo editable
al salir. Las ediciones de fórmulas participan en el historial de deshacer/rehacer del documento,
incluidas las ediciones desde el campo de código fuente LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` localiza los controles del host; `math.locale` selecciona la configuración
regional de MathLive. MathLive utiliza una configuración regional y un teclado virtual a nivel de
documento. Los editores en una misma página deben compartir la configuración regional de la
aplicación. El host puede configurar macros, accesos directos en línea y atajos de teclado mediante
`math.options`. Estos son ajustes iniciales de confianza: vuelve a montar la entrada para
reemplazarlos. El texto de documento importado nunca proporciona configuración ejecutable.

`MathInput` también puede usarse de forma independiente. Proporciona `value` y `onChange`
controlados; devolver `false` rechaza la edición de forma síncrona. `onExit` devuelve el foco
al host, y `onHistory` delega deshacer/rehacer en su historial de transacciones. `readOnly`, las
etiquetas y el valor siguen siendo reactivos. El host es propietario del almacenamiento de borradores
y la resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/), que se carga
en la primera edición. Las fuentes se empaquetan localmente; el componente no carga recursos de
CDN, archivos de sonido ni un motor de cómputo. Los controles MUI y los colores del teclado
heredan el tema de Prism. Un sanitizador preserva la disposición matemática, el receptor de entrada
editable y los iconos SVG locales mientras elimina el marcado activo y las referencias a recursos
externos. Si falla la carga visual, el campo de código fuente LaTeX sigue siendo utilizable.

Un bloque sin modificar conserva su código fuente exacto, incluidos los saltos de línea. Un bloque
editado se serializa como Markdown/LaTeX; los bloques vecinos sin modificar permanecen idénticos
byte a byte. Los metadatos matemáticos no soportados permanecen en el editor de bloques que preserva
el código fuente. Una ranura visual vacía se almacena explícitamente como `\placeholder{}`. Los
errores de sintaxis permanecen visibles junto con su código fuente. Los límites de entrada y de
documento rechazan un cambio de forma atómica en lugar de guardar una expresión truncada.

Esto es edición de notación. No establece equivalencia matemática, no valida una prueba ni
otorga un certificado; esas operaciones pertenecen al servicio de verificación del host. Los límites
de longitud no establecen un límite de tiempo para LaTeX arbitrario ni para macros de confianza
definidas por el usuario.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan `badges: readonly KnowledgeBadge[]` opcional.
Cada insignia tiene un `label` y un `tone` de MUI opcional (`default`, `info`, `success`, `warning`, `error`).
El lienzo y el índice renderizan los mismos chips MUI con ajuste de línea; el texto de las insignias participa en la búsqueda del índice.
Actualizar las observaciones preserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones proporcionadas por el host. Prism no infiere validez de pruebas ni vigencia de dependencias
a partir de un color, una relación o un diseño satisfactorio. Mantén separadas las dimensiones independientes, por ejemplo
`Judgment verified` y `Review dependencies`, y conserva la identidad exacta de la observación en el inspector.

Usa `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
cuando navegues por vecindades anidadas (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que el foco y los límites de
puertos repetidos permanezcan predecibles entre transiciones del grafo. El mismo subpaquete exporta
las utilidades del modelo de grafos `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` y `defaultKnowledgeGraphLabels` para validar y proyectar vistas acotadas fuera de React.

## Edición colaborativa, borradores y flujos de revisión {#collaborative-editing-and-reviews}

Cuando se combina con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` proporciona primitivas integrales
de edición colaborativa y revisión de publicaciones:

- **Colaboración en vivo y borradores sin conexión:** `CollaborativeResearchEditor`
  envuelve `ResearchEditor` con `ResearchCollaboration` y
  `createNetronResearchTransport`, transmitiendo ediciones por rango, selecciones
  de pares (`ResearchPeerSelection`), historial de revisiones (`ResearchHistoryTransport`)
  y resolución de conflictos a nivel de región (`ResearchMergePlan`), mientras
  persiste borradores duraderos sin conexión mediante `openResearchDraft` y
  `listResearchDrafts` (lanzando `ResearchDraftConflictError` o
  `ResearchDraftRevokedError` en sesiones concurrentes o revocadas).
- **Artículos extensos, diagramas, comparaciones y matemáticas visuales:**
  `createResearchArticle` / `createResearchArticleAsync` indexan manuscritos
  científicos extensos en páginas con posición en el código fuente
  (`ResearchArticle`, `ResearchComparison` — que admite `initialChangeIndex`,
  `changeIndex` / `onChangeIndexChange(index, change)` controlado y
  `renderChangeActions(change, index)` — `ResearchDiagram` independiente con
  `embeddedMedia?: 'inline' | 'text'` que permite diagramas de flujo estrictamente
  de solo texto antes de cargar Mermaid mientras mantiene los motores distintos de
  Mermaid como bloques de código fuente, `createResearchQuoteMapper`,
  `researchArticleLimits`, `researchLimits`; cuando se proporciona un `signal` a
  `createResearchArticleAsync`, cede una microtarea antes del primer análisis
  síncrono para que las ediciones reemplazadas en el mismo turno omitan trabajo y
  limpia su temporizador inmediatamente al abortar), mientras que `ResearchEditor`
  admite la edición entre páginas del artículo, la reestructuración de tablas en
  TipTap y la conservación de borradores de ecuaciones durante la reindexación.
- **Discusiones, sugerencias y flujos de trabajo:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` y `ResearchNotifications` conectan
  hilos anclados a pasajes, menciones con `@`, cambios propuestos y estados de
  aprobación multietapa a transportes RPC de Titan-Lumen.
- **Rutas de revisión, analíticas y bandeja de entrada:** `ResearchRouteBuilder`
  edita rutas de aprobación anidadas condicionales y etapas de revisor
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` y
  `ResearchReviewInsights` filtran ventanas de revisión en vivo (limitando las
  cargas concurrentes de páginas a un máximo de 2 por visita y fusionando las
  actualizaciones finales), navegan desde barras de tendencia hacia los
  documentos coincidentes y exportan informes CSV/JSON autorizados
  (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter`
  y `ResearchInbox` muestran elementos de la bandeja de entrada personal y
  sincronizan confirmaciones de lectura sobre Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
