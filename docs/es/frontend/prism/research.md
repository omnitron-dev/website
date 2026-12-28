---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema compartido de MUI."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, ecuaciones, diagramas, artículos multipágina indexados, comparaciones paginadas y citas exactas mapeadas al origen (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar bloques científicos, tablas y ecuaciones visuales en LaTeX con colaboración en vivo mediante Netron (`ResearchCollaboration`, `createNetronResearchTransport`), borradores sin conexión duraderos (`openResearchDraft`, `listResearchDrafts`), historial de revisiones, discusiones ancladas y sugerencias |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Diseñar rutas de revisión condicionales de múltiples etapas (`createResearchRoute`, `researchRouteError`), inspeccionar analíticas y tendencias de revisión (`exportReviewOverview`, `researchReviewMetrics`) y gestionar notificaciones de la bandeja de entrada personal |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeccionar entidades, relaciones tipadas y vecindarios anidados con navegación que preserva el foco y puertos acotados |

Importe la subruta `styles.css` correspondiente para cada componente. Renderícelos
bajo el tema de Prism de la aplicación. Los botones, campos de búsqueda, diálogos de inserción
y menús de bloques usan MUI, por lo que las anulaciones de componentes y la configuración regional
de la aplicación también se aplican dentro del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un
renderizador de ecuaciones. Pase `sourceProfile="docusaurus"` a `ResearchDocument` o
`parseResearchMarkdown` al renderizar documentos que declaran anclas de encabezado
explícitas `{#id}` y enlaces `#fragment` con espacio de nombres (el perfil predeterminado `'research'`
trata los encabezados de forma literal). El lector y el editor renderizan a través de la dependencia
KaTeX declarada de Prism; el tokenizador de Markdown se incluye con Prism. Los consumidores no necesitan
anular una segunda versión del renderizador. Los diagramas se centran hasta su ancho natural
y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores
personalizados pueden compartir el mismo dimensionamiento mediante `diagramMediaStyle(viewBox, fit)` y
`useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`.

## Un único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo provienen de
`theme.shape.borderRadius`. Anule estos valores mediante el
[tema de Prism](./theme.md), en lugar de agregar CSS global para `button` o `input`.
Los componentes científicos también exponen dos variables CSS heredadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La primera controla los límites estructurales. La segunda controla el foco del teclado
y el indicador de inserción del editor. La selección cambia el color sin desplazar
el diseño. Los nodos, controles, aristas y el índice buscable de React Flow heredan
la misma paleta. Los controles nativos del lienzo permanecen delimitados al grafo.

`className` y `sx` permiten la composición por instancia. Las etiquetas del grafo y del editor son
configurables; pase un objeto `labels` para localizar sus controles. El espacio `renderDetails` de un grafo
puede contener información de revisión y verificación específica de la aplicación
sin acoplar Prism al backend de esa aplicación.

## Mantener separadas la semántica del documento y la del conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un
`ResearchSnapshot`; llame a `getSource()` para obtener el código fuente actual exacto.
El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo estado,
incluida la última transacción entregada. Reemplace la clave de React al cargar
una edición diferente, o concilie explícitamente un borrador existente antes de reemplazarlo.
`readOnly` deshabilita la edición en la propia superficie contenteditable.

Los widgets científicos registrados usan entradas explícitas de tipo/versión. Un documento
no puede autorizar nuevos widgets ejecutables. Los bloques de origen no compatibles se conservan,
y cambiar el registro de widgets del host no descarta el borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidades y relaciones.
Las relaciones tienen puertos ordenados de entrada/salida: no se aplanan
en aristas arbitrarias por pares. El componente valida las referencias antes de
la proyección y acota el vecindario mostrado con `visibleBudget`.
Las relaciones omitidas se contabilizan explícitamente. Arrastrar cambia las coordenadas visuales
mediante `onLayoutChange`; no modifica la relación de conocimiento.

Los roles de las aristas se miden y colocan juntos, con cuadros de etiquetas no superpuestos
que también evitan los límites de los nodos. Las líneas de guía punteadas mantienen la asociación con las
etiquetas desplazadas; los roles repetidos nunca se fusionan. `edgeLabelGap` y `edgeLabelMaxWidth`
configuran el espaciado y el ajuste de línea. Ajustar a la vista incluye la extensión de las etiquetas. Hacer clic
en una línea selecciona la relación; arrastrar continúa cambiando solo las coordenadas.
Expandir el grafo abre un diálogo de pantalla completa cuyo nombre accesible proviene del
título visible del grafo (`labels.title`), y presionar Escape o Contraer
devuelve el foco del teclado al botón en línea Expandir (`labels.expand` /
`labels.collapse`).

El host es propietario de la persistencia, los permisos, la selección de revisiones y la comprobación de pruebas.
Una selección visual o una ecuación renderizada no es un certificado de prueba. Proporcione
el estado verificado y los diagnósticos desde el host a través de `renderDetails` y
componentes ordinarios de Prism.

## Ecuaciones in situ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haga clic en una ecuación o
entre en una ecuación en línea adyacente con una tecla de flecha. `Ctrl/Command + Shift + M`
inserta una ecuación en línea. `Escape` o `Enter` regresa al documento;
`Shift + Enter` permanece disponible para MathLive. Las flechas de límite navegan fuera de
la fórmula. Una ecuación en bloque sin un vecino de texto alcanzable crea un
párrafo editable al salir. Las ediciones de fórmulas participan en el historial de
deshacer/rehacer del documento, incluidas las ediciones desde el campo de origen LaTeX.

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

`math.labels` localiza los controles del host; `math.locale` selecciona la configuración regional
de MathLive. MathLive utiliza una configuración regional y un teclado virtual para todo el documento. Los editores en
una misma página deben compartir la configuración regional de la aplicación. El host puede configurar macros,
atajos en línea y combinaciones de teclas mediante `math.options`. Estas son configuraciones iniciales
de confianza: vuelva a montar la entrada para reemplazarlas. El texto de documento importado
nunca proporciona configuración ejecutable.

`MathInput` también puede utilizarse de forma independiente. Proporcione `value` y
`onChange` controlados; devolver `false` rechaza la edición de forma síncrona. `onExit` devuelve
el foco al host, y `onHistory` delega deshacer/rehacer a su historial de transacciones.
`readOnly`, las etiquetas y el valor permanecen reactivos. El host es propietario del almacenamiento de borradores y la resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/),
cargado en la primera edición. Las fuentes se empaquetan localmente; el componente no carga
recursos de CDN, archivos de sonido ni un motor de cálculo. Los controles de MUI y los colores del teclado
heredan el tema de Prism. Un sanitizador preserva el diseño matemático, el receptor de entrada
editable y los iconos SVG locales mientras elimina el marcado activo y las referencias a recursos
externos. Si falla la carga visual, el campo de origen LaTeX sigue siendo utilizable.

Un bloque sin modificar conserva su fuente exacta, incluidos los saltos de línea. Un bloque editado
se serializa como Markdown/LaTeX; los bloques vecinos sin modificar permanecen
idénticos byte a byte. Los metadatos matemáticos no compatibles permanecen en el editor de bloques que preserva
la fuente. Un espacio visual vacío se almacena explícitamente como `\placeholder{}`. Los errores de sintaxis
permanecen visibles con su fuente. Los límites de entrada y de documento rechazan un
cambio de forma atómica en lugar de guardar una expresión truncada.

Esto es edición de notación. No establece equivalencia matemática,
valida una prueba ni otorga un certificado; esas operaciones pertenecen al servicio de verificación del host.
Los límites de longitud no establecen un límite de tiempo para
LaTeX arbitrario ni para macros de confianza definidas por el usuario.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan `badges: readonly KnowledgeBadge[]` opcional.
Cada insignia tiene un `label` y un `tone` de MUI opcional (`default`, `info`, `success`, `warning`, `error`).
El lienzo y el índice renderizan los mismos chips envolventes de MUI; el texto de la insignia participa en la búsqueda del índice.
Actualizar las observaciones preserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones proporcionadas por el host. Prism no infiere la validez de una prueba ni la vigencia de las dependencias
a partir de un color, una relación o una disposición exitosa. Mantenga separadas las dimensiones independientes, por ejemplo
`Judgment verified` y `Review dependencies`, y conserve la identidad exacta de la observación en el inspector.

Utilice `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
al navegar por vecindarios anidados (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que el foco y los límites de puertos repetidos
se mantengan predecibles entre transiciones del grafo. La misma subruta exporta
las utilidades de modelo de grafo `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` y `defaultKnowledgeGraphLabels` para validar y proyectar
vistas acotadas fuera de React.

## Edición colaborativa, borradores y flujos de revisión {#collaborative-editing-and-reviews}

Cuando se combina con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` proporciona primitivas completas de
edición colaborativa y revisión de publicaciones:

- **Colaboración en vivo y borradores sin conexión:** `CollaborativeResearchEditor` envuelve a
  `ResearchEditor` con `ResearchCollaboration` y
  `createNetronResearchTransport`, transmitiendo ediciones por rango, selecciones de pares
  (`ResearchPeerSelection`), historial de revisiones (`ResearchHistoryTransport`) y
  resolución de conflictos a nivel de región (`ResearchMergePlan`), mientras persiste
  borradores sin conexión duraderos mediante `openResearchDraft` y `listResearchDrafts`
  (lanzando `ResearchDraftConflictError` o `ResearchDraftRevokedError` en
  sesiones concurrentes o revocadas).
- **Artículos extensos, tablas y matemáticas visuales:** `createResearchArticle` /
  `createResearchArticleAsync` indexan manuscritos científicos extensos en
  páginas posicionadas según el origen (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`),
  mientras que `ResearchEditor` admite la edición entre páginas del artículo, la reestructuración
  de tablas en TipTap y la retención de borradores de ecuaciones tras la reindexación.
- **Discusiones, sugerencias y flujos de trabajo:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` y `ResearchNotifications` conectan
  hilos de pasajes anclados, menciones con `@`, cambios propuestos y estados de aprobación de
  múltiples etapas a transportes RPC de Titan-Lumen.
- **Rutas de revisión, analíticas y bandeja de entrada:** `ResearchRouteBuilder` edita rutas de
  aprobación anidadas condicionales y etapas de revisores (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` y `ResearchReviewInsights`
  filtran ventanas de revisión en vivo, navegan desde las barras de tendencias hasta los documentos coincidentes y
  exportan informes CSV/JSON autorizados (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` y `ResearchInbox`
  muestran elementos de la bandeja de entrada personal y sincronizan confirmaciones de lectura sobre Netron.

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
