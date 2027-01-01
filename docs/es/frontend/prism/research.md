---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema compartido de MUI."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, ecuaciones, diagramas de Mermaid independientes (`embeddedMedia="text"` con lista blanca estricta de diagramas de flujo de texto), artículos multipágina indexados, comparaciones paginadas (con navegación de cambios controlada/no controlada y `renderChangeActions`) y citas exactas mapeadas a la fuente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar bloques científicos, tablas y ecuaciones visuales en LaTeX con colaboración en tiempo real mediante Netron (`ResearchCollaboration`, `createNetronResearchTransport`), borradores durables sin conexión (`openResearchDraft`, `listResearchDrafts`), historial de revisiones, discusiones ancladas y sugerencias |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Diseñar rutas de revisión multietapa condicionales (`createResearchRoute`, `researchRouteError`), inspeccionar analíticas y tendencias de revisión (`exportReviewOverview`, `researchReviewMetrics`) y gestionar notificaciones de la bandeja de entrada personal |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeccionar entidades, relaciones tipadas y vecindarios anidados con navegación que preserva el foco y puertos acotados |

Importe el subcamino `styles.css` correspondiente para cada componente. Renderícelos
bajo el tema de Prism de la aplicación. Los botones, campos de búsqueda, diálogos de inserción
y menús de bloques usan MUI, por lo que las anulaciones de componentes y la configuración regional de la aplicación
también se aplican dentro del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un
renderizador de ecuaciones. Pase `sourceProfile="docusaurus"` a `ResearchDocument` o a
`parseResearchMarkdown` al renderizar documentos que declaran anclas de encabezado explícitas `{#id}`,
enlaces `#fragment` con espacio de nombres y avisos al estilo de Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, avisos anidados mediante
dos puntos adicionales en el par exterior, aperturas literales sin emparejar con límites de profundidad
aplicados antes del aplanamiento, bloques delimitados intactos dentro de código/matemáticas/HTML sin procesar y avisos
inmediatamente después de un comentario HTML completo o un `<div>` emparejado simple; los bloques HTML complejos
requieren una línea en blanco; el perfil predeterminado `'research'` trata los encabezados
de forma literal). El lector y el editor renderizan mediante la dependencia KaTeX declarada de Prism;
el tokenizador de Markdown se distribuye con Prism. Los consumidores no necesitan
anular una segunda versión del renderizador. Los diagramas se centran hasta su ancho natural
y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores
personalizados pueden compartir el mismo dimensionamiento mediante `diagramMediaStyle(viewBox, fit)` y
`useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`.

## Un único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo provienen de
`theme.shape.borderRadius`. Anule estos valores mediante el
[tema de Prism](./theme.md), en lugar de añadir CSS global para `button` o `input`.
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
configurables; pase un objeto `labels` para localizar sus controles. La ranura
`renderDetails` de un grafo puede contener información de revisión y verificación específica de la aplicación
sin acoplar Prism al backend de esa aplicación.

## Mantener separadas la semántica de documentos y de conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un
`ResearchSnapshot`; llame a `getSource()` para obtener el código fuente actual exacto.
El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo estado,
incluida la última transacción entregada. Si un filtro de ProseMirror rechaza una transacción de edición
de documento, código fuente de bloque o enlace, el editor emite
`source_rejected` y mantiene abierto el diálogo de edición con la entrada del usuario
intacta. Reemplace la clave de React al cargar
una edición diferente, o concilie explícitamente un borrador existente antes de reemplazarlo.
`readOnly` deshabilita la edición en la propia superficie `contenteditable`.

Los widgets científicos registrados utilizan entradas explícitas de tipo/versión. Un documento
no puede autorizar nuevos widgets ejecutables. Los bloques fuente no compatibles se mantienen
preservados, y cambiar el registro de widgets del anfitrión no descarta el borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidad y relación.
Las relaciones tienen puertos de entrada/salida ordenados: no se aplanan
en aristas arbitrarias por pares. El componente valida las referencias antes de
la proyección y acota el vecindario mostrado mediante `visibleBudget`.
Las relaciones omitidas se contabilizan explícitamente. Arrastrar cambia las coordenadas visuales
mediante `onLayoutChange`; no cambia la relación de conocimiento.

Los roles de arista se miden y se colocan juntos, con cuadros de etiqueta que no se solapan
y que además evitan los límites de los nodos. Las líneas guía punteadas conservan la asociación con las etiquetas
desplazadas; los roles repetidos nunca se fusionan. `edgeLabelGap` y `edgeLabelMaxWidth`
configuran el espaciado y el ajuste de línea. El ajuste a la vista incluye la extensión de las etiquetas. Hacer clic
en una línea selecciona la relación; arrastrar sigue cambiando solo las coordenadas.
Expandir el grafo abre un diálogo a pantalla completa cuyo nombre accesible proviene
del título visible del grafo (`labels.title`), y pulsar Escape o Contraer
devuelve el foco del teclado al botón en línea Expandir (`labels.expand` /
`labels.collapse`).

El anfitrión es propietario de la persistencia, los permisos, la selección de revisiones y la comprobación de pruebas.
Una selección visual o una ecuación renderizada no es un certificado de prueba. Suministre
el estado verificado y los diagnósticos desde el anfitrión mediante `renderDetails` y
componentes ordinarios de Prism.

## Ecuaciones en su lugar {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haga clic en una ecuación o
entre en una ecuación en línea adyacente con una tecla de flecha. `Ctrl/Command + Shift + M`
inserta una ecuación en línea. `Escape` o `Enter` regresa al documento;
`Shift + Enter` permanece disponible para MathLive. Las flechas de límite navegan fuera de
la fórmula. Una ecuación en bloque sin ningún vecino de texto alcanzable crea un
párrafo editable al salir. Las ediciones de fórmulas participan en el historial de
deshacer/rehacer del documento, incluidas las ediciones desde el campo de código fuente LaTeX.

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

`math.labels` localiza los controles del anfitrión; `math.locale` selecciona la configuración regional
de MathLive. MathLive utiliza una configuración regional y un teclado virtual para todo el documento. Los editores en
una misma página deben compartir la configuración regional de la aplicación. El anfitrión puede configurar macros,
atajos en línea y combinaciones de teclas mediante `math.options`. Estos son ajustes iniciales
de confianza: vuelva a montar el campo de entrada para reemplazarlos. El texto de documentos importados
nunca suministra configuración ejecutable.

`MathInput` también puede usarse de forma independiente. Suministre `value` y
`onChange` controlados; devolver `false` rechaza la edición de forma síncrona. `onExit` devuelve
el foco al anfitrión, y `onHistory` delega deshacer/rehacer en su historial de transacciones.
`readOnly`, las etiquetas y el valor siguen siendo reactivos. El anfitrión es propietario del almacenamiento de borradores
y la resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/),
cargado en la primera edición. Las fuentes se empaquetan localmente; el componente no carga
recursos de CDN, archivos de sonido ni un motor de cálculo. Los controles de MUI y los colores del teclado
heredan el tema de Prism. Un sanitizador preserva el diseño matemático, el receptor de entrada
editable y los iconos SVG locales mientras elimina el marcado activo y las referencias a recursos
externos. Si falla la carga visual, el campo de código fuente LaTeX sigue siendo utilizable.

Un bloque intacto conserva su código fuente exacto, incluidos los saltos de línea. Un bloque
editado se serializa como Markdown/LaTeX; los bloques vecinos intactos permanecen
idénticos byte a byte. Los metadatos matemáticos no compatibles permanecen en el editor de bloques
que preserva la fuente. Una ranura visual vacía se almacena explícitamente como `\placeholder{}`. Los errores
de sintaxis permanecen visibles con su código fuente. Los límites de entrada y documento rechazan un
cambio de forma atómica en lugar de guardar una expresión truncada.

Esto es edición de notación. No establece equivalencia matemática,
no valida una prueba ni otorga un certificado; esas operaciones pertenecen al servicio de
verificación del anfitrión. Los límites de longitud no establecen un límite de tiempo para LaTeX
arbitrario ni para macros de confianza definidas por el usuario.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan `badges: readonly KnowledgeBadge[]` opcional.
Cada insignia tiene un `label` y un `tone` opcional de MUI (`default`, `info`, `success`, `warning`, `error`).
El lienzo y el índice renderizan los mismos chips de MUI con ajuste de línea; el texto de las insignias participa en la búsqueda del índice.
Actualizar las observaciones preserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones suministradas por el anfitrión. Prism no infiere la validez de una prueba ni la vigencia de una dependencia
a partir de un color, una relación o un diseño exitoso. Mantenga separadas las dimensiones independientes, por ejemplo
`Judgment verified` y `Review dependencies`, y conserve la identidad exacta de la observación en el inspector.

Utilice `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
al navegar por vecindarios anidados (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que el foco y los límites de puertos repetidos
se mantengan predecibles entre transiciones del grafo. El mismo subcamino exporta
utilidades del modelo de grafos `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` y `defaultKnowledgeGraphLabels` para validar y proyectar
vistas acotadas fuera de React.

## Edición colaborativa, borradores y flujos de revisión {#collaborative-editing-and-reviews}

Cuando se combina con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` proporciona primitivas de
edición colaborativa y revisión de publicaciones de extremo a extremo:

- **Colaboración en vivo y borradores sin conexión:** `CollaborativeResearchEditor` envuelve
  `ResearchEditor` con `ResearchCollaboration` y
  `createNetronResearchTransport`, transmitiendo en streaming ediciones por rango, selecciones de pares
  (`ResearchPeerSelection`), historial de revisiones (`ResearchHistoryTransport`) y
  resolución de conflictos a nivel de región (`ResearchMergePlan`), mientras persiste
  borradores duraderos sin conexión mediante `openResearchDraft` y `listResearchDrafts`
  (lanzando `ResearchDraftConflictError` o `ResearchDraftRevokedError` en
  sesiones concurrentes o revocadas).
- **Artículos extensos, diagramas, comparaciones y matemáticas visuales:** `createResearchArticle` /
  `createResearchArticleAsync` indexan manuscritos científicos extensos en
  páginas posicionadas según el origen (`ResearchArticle`, `ResearchComparison` — con soporte para
  `initialChangeIndex`, `changeIndex` controlado / `onChangeIndexChange(index, change)`
  y `renderChangeActions(change, index)` — `ResearchDiagram` independiente con
  `embeddedMedia?: 'inline' | 'text'` que permite diagramas de flujo estrictamente de solo texto antes
  de cargar Mermaid mientras mantiene los motores que no son Mermaid como bloques de código fuente,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; cuando se
  proporciona un `signal` a `createResearchArticleAsync`, cede una microtarea
  antes del primer análisis síncrono para que las ediciones reemplazadas en el mismo turno omitan trabajo y
  limpia su temporizador de inmediato al abortar), mientras que `ResearchEditor` admite la edición
  entre páginas del artículo, la reestructuración de tablas en TipTap y la conservación de borradores
  de ecuaciones durante la reindexación.
- **Discusiones, sugerencias y flujos de trabajo (tipos de configuración/transporte):** las
  interfaces de TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` y `ResearchNotifications` (exportaciones exclusivas de tipos pasadas como
  props a `CollaborativeResearchEditor`) conectan hilos anclados a pasajes,
  menciones con `@`, cambios propuestos y estados de aprobación multietapa a los transportes
  RPC de Titan-Lumen.
- **Rutas de revisión, analítica y bandeja de entrada:** `ResearchRouteBuilder` edita rutas
  condicionales anidadas de aprobación y etapas de revisión (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` y `ResearchReviewInsights`
  filtran ventanas de revisión en vivo (limitando las cargas de página concurrentes a un máximo de 2 por
  visita y fusionando las actualizaciones finales), navegan desde las barras de tendencia hacia los
  documentos coincidentes y exportan informes CSV/JSON autorizados (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` y `ResearchInbox`
  muestran elementos personales de la bandeja de entrada y sincronizan los acuses de lectura a través de Netron.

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
