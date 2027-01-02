---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema MUI compartido."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderiza Markdown, ecuaciones, diagramas Mermaid independientes (lista de permitidos estricta de diagramas de flujo de texto con `embeddedMedia="text"`), artículos multipágina indexados, comparaciones paginadas (con navegación de cambios controlada/no controlada y `renderChangeActions`) y citas con mapeo exacto de origen (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edita bloques científicos, tablas y ecuaciones LaTeX visuales con colaboración en vivo mediante Netron (`ResearchCollaboration`, `createNetronResearchTransport`), borradores duraderos sin conexión (`openResearchDraft`, `listResearchDrafts`), historial de revisiones, discusiones ancladas y sugerencias |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Diseña rutas de revisión condicionales de múltiples etapas (`createResearchRoute`, `researchRouteError`), inspecciona análisis y tendencias de revisión (`exportReviewOverview`, `researchReviewMetrics`) y renderiza notificaciones personales de bandeja de entrada controladas por el controlador sin interfaz de usuario `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecciona entidades, relaciones tipadas y vecindarios anidados con navegación que preserva el foco y puertos acotados |

Importa la subruta `styles.css` correspondiente para cada componente. Renderízalos
bajo el tema Prism de la aplicación. Los botones, campos de búsqueda, diálogos de
inserción y menús de bloques utilizan MUI, por lo que las sobrescrituras de
componentes y la configuración regional de la aplicación también se aplican dentro
del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un
renderizador de ecuaciones. Pasa `sourceProfile="docusaurus"` a `ResearchDocument` o
`parseResearchMarkdown` al renderizar documentos que declaran anclas de encabezado
explícitas `{#id}`, enlaces `#fragment` con espacio de nombres y avisos de estilo
Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, avisos anidados
mediante dos puntos adicionales en el par exterior, aperturas literales sin pareja con
límites de profundidad aplicados antes del aplanamiento, delimitadores intactos dentro
de código/matemáticas/HTML sin procesar y avisos inmediatamente después de un comentario
HTML completo o un `<div>` emparejado simple; los bloques HTML complejos requieren una
línea en blanco; el perfil predeterminado `'research'` trata los encabezados de forma
literal). El lector y el editor renderizan mediante la dependencia KaTeX declarada por
Prism; el tokenizador de Markdown se distribuye con Prism. Los consumidores no necesitan
sobrescribir una segunda versión del renderizador. Los diagramas se centran hasta su ancho
natural y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente;
los renderizadores personalizados pueden compartir el mismo dimensionamiento mediante
`diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` de
`@omnitron-dev/prism/components/doc-layout`.

## Un único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo provienen
de `theme.shape.borderRadius`. Sobrescríbelos mediante el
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
la disposición. Los nodos de React Flow, los controles, las aristas y el índice con
búsqueda heredan la misma paleta. Los controles nativos del lienzo permanecen
acotados al grafo.

`className` y `sx` permiten la composición por instancia. Las etiquetas del grafo y
del editor son configurables; pasa un objeto `labels` para localizar sus controles. El
espacio `renderDetails` de un grafo puede contener información de revisión y verificación
específica de la aplicación sin acoplar Prism al backend de esa aplicación.

## Mantener separadas la semántica del documento y la del conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un
`ResearchSnapshot`; llama a `getSource()` para obtener el código fuente exacto actual.
El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo estado,
incluida la última transacción entregada. Si un filtro de ProseMirror rechaza una
transacción de edición de documento, origen de bloque o enlace, el editor emite
`source_rejected` y mantiene abierto el diálogo de edición con la entrada del usuario
intacta. Reemplaza la clave de React al cargar
una edición diferente, o concilia explícitamente un borrador existente antes de
reemplazarlo. `readOnly` deshabilita la edición en la propia superficie contenteditable.

Los widgets científicos registrados utilizan entradas explícitas de tipo/versión. Un
documento no puede autorizar nuevos widgets ejecutables. Los bloques de origen no
compatibles se conservan, y cambiar el registro de widgets del host no descarta el
borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidad y
relación. Las relaciones tienen puertos de entrada/salida ordenados: no se aplanan
en aristas arbitrarias por pares. El componente valida las referencias antes de la
proyección y acota el vecindario mostrado con `visibleBudget`. Las relaciones omitidas
se cuentan explícitamente. Arrastrar modifica las coordenadas visuales mediante
`onLayoutChange`; no altera la relación de conocimiento.

Los roles de arista se miden y colocan juntos, con cuadros de etiqueta sin
solapamiento que también evitan los límites de los nodos. Las líneas guía punteadas
conservan la asociación con las etiquetas desplazadas; los roles repetidos nunca se
fusionan. `edgeLabelGap` y `edgeLabelMaxWidth` configuran el espaciado y el ajuste de
línea. El ajuste a la vista incluye la extensión de las etiquetas. Hacer clic en una
línea selecciona la relación; arrastrar sigue modificando únicamente las coordenadas.
Expandir el grafo abre un diálogo a pantalla completa cuyo nombre accesible proviene
del título visible del grafo (`labels.title`), y pulsar Escape o Contraer devuelve el
foco del teclado al botón Expandir en línea (`labels.expand` /
`labels.collapse`).

El host gestiona la persistencia, los permisos, la selección de revisiones y la
comprobación de demostraciones. Una selección visual o una ecuación renderizada no
constituye un certificado de demostración. Proporciona el estado verificado y los
diagnósticos desde el host mediante `renderDetails` y componentes habituales de Prism.

## Ecuaciones in situ {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haz clic en una
ecuación o entra en una ecuación en línea adyacente con una tecla de flecha.
`Ctrl/Command + Shift + M` inserta una ecuación en línea. `Escape` o `Enter` vuelve
al documento; `Shift + Enter` sigue disponible para MathLive. Las flechas de límite
permiten salir de la fórmula. Una ecuación en bloque sin ningún vecino de texto
alcanzable crea un párrafo editable al salir. Las ediciones de fórmulas participan en
el historial de deshacer/rehacer del documento, incluidas las ediciones realizadas
desde el campo de código fuente LaTeX.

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

`math.labels` localiza los controles del host; `math.locale` selecciona la
configuración regional de MathLive. MathLive utiliza una configuración regional y un
teclado virtual para todo el documento. Los editores en una misma página deben
compartir la configuración regional de la aplicación. El host puede configurar macros,
atajos en línea y combinaciones de teclas mediante `math.options`. Son ajustes
iniciales de confianza: vuelve a montar el campo de entrada para reemplazarlos. El
texto importado de un documento nunca proporciona configuración ejecutable.

`MathInput` también puede utilizarse de forma independiente. Proporciona `value` y
`onChange` controlados; devolver `false` rechaza la edición de forma síncrona. `onExit`
devuelve el foco al host, y `onHistory` delega deshacer/rehacer a su historial de
transacciones. `readOnly`, las etiquetas y el valor permanecen reactivos. El host
gestiona el almacenamiento de borradores y la resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/),
que se carga en la primera edición. Las fuentes se empaquetan localmente; el
componente no carga recursos desde CDN, archivos de sonido ni un motor de cálculo.
Los controles MUI y los colores del teclado heredan el tema de Prism. Un sanitizador
conserva la disposición matemática, el receptor de entrada editable y los iconos SVG
locales mientras elimina el marcado activo y las referencias a recursos externos. Si
falla la carga visual, el campo de código fuente LaTeX sigue siendo utilizable.

Un bloque sin modificar conserva su código fuente exacto, incluidos los saltos de
línea. Un bloque editado se serializa como Markdown/LaTeX; los bloques vecinos sin
modificar permanecen idénticos byte a byte. Los metadatos matemáticos no compatibles
permanecen en el editor de bloques que conserva el código fuente. Un hueco visual
vacío se almacena explícitamente como `\placeholder{}`. Los errores de sintaxis
permanecen visibles junto con su código fuente. Los límites de entrada y de
documento rechazan un cambio de forma atómica en lugar de guardar una expresión
truncada.

Esto es edición de notación. No establece equivalencia matemática, no valida una
demostración ni otorga un certificado; esas operaciones pertenecen al servicio de
verificación del host. Los límites de longitud no establecen una cota temporal para
LaTeX arbitrario ni para macros de confianza definidas por el usuario.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan la propiedad opcional `badges: readonly KnowledgeBadge[]`.
Cada insignia tiene una `label` y un `tone` opcional de MUI (`default`, `info`, `success`, `warning`, `error`).
El lienzo y el índice renderizan los mismos chips de MUI con ajuste de línea; el texto de las insignias participa en la búsqueda del índice.
Actualizar las observaciones preserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones proporcionadas por el host. Prism no infiere la validez de una demostración ni la vigencia de las dependencias
a partir de un color, una relación o una disposición correcta. Mantén separadas las dimensiones independientes, por ejemplo
`Judgment verified` y `Review dependencies`, y conserva la identidad exacta de la observación en el inspector.

Usa `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
al navegar por vecindarios anidados (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que el foco y los límites
de puertos repetidos sigan siendo predecibles entre transiciones del grafo. La misma
subruta exporta las utilidades del modelo de grafos `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` y `defaultKnowledgeGraphLabels` para
validar y proyectar vistas acotadas fuera de React.

## Edición colaborativa, borradores y flujos de revisión {#collaborative-editing-and-reviews}

Cuando se combina con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` proporciona primitivas integrales
de edición colaborativa y revisión de publicaciones:

- **Colaboración en vivo y borradores sin conexión:** `CollaborativeResearchEditor`
  envuelve a `ResearchEditor` con `ResearchCollaboration` y
  `createNetronResearchTransport`, transmitiendo ediciones por rango, selecciones de
  pares (`ResearchPeerSelection`), historial de revisiones (`ResearchHistoryTransport`)
  y resolución de conflictos a nivel de región (`ResearchMergePlan`), mientras persiste
  borradores durables sin conexión mediante `openResearchDraft` y `listResearchDrafts`
  (lanzando `ResearchDraftConflictError` o `ResearchDraftRevokedError` en sesiones
  concurrentes o revocadas).
- **Artículos extensos, diagramas, comparaciones y matemáticas visuales:**
  `createResearchArticle` / `createResearchArticleAsync` indexan manuscritos científicos
  extensos en páginas posicionadas respecto al origen (`ResearchArticle`,
  `ResearchComparison` — compatible con `initialChangeIndex`, `changeIndex` /
  `onChangeIndexChange(index, change)` controlados y
  `renderChangeActions(change, index)` — `ResearchDiagram` independiente con
  `embeddedMedia?: 'inline' | 'text'` que permite diagramas de flujo estrictamente de
  solo texto antes de cargar Mermaid mientras mantiene los motores que no son de Mermaid
  como bloques fuente, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`; cuando se proporciona `signal` a `createResearchArticleAsync`, cede
  una microtarea antes del primer análisis síncrono para que las ediciones sustituidas en
  el mismo turno omitan trabajo y limpia su temporizador de inmediato al abortar),
  mientras que `ResearchEditor` admite la edición entre páginas del artículo, la
  reestructuración de tablas en TipTap y la conservación de borradores de ecuaciones
  durante la reindexación.
- **Discusiones, sugerencias y flujos de trabajo (tipos de configuración/transporte):**
  las interfaces de TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` y `ResearchNotifications` (exportaciones exclusivas de tipos
  pasadas como props a `CollaborativeResearchEditor`) conectan hilos de pasajes
  anclados, menciones con `@`, cambios propuestos y estados de aprobación multietapa
  con transportes RPC de Titan-Lumen.
- **Rutas de revisión, analíticas y bandeja de entrada:** `ResearchRouteBuilder` edita
  rutas de aprobación anidadas condicionales y etapas de revisor (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` y `ResearchReviewInsights` filtran
  ventanas de revisión en vivo (limitando las cargas concurrentes de páginas a un máximo
  de 2 por visita y fusionando las actualizaciones finales), navegan desde barras de
  tendencia hacia los documentos correspondientes y exportan informes autorizados en
  CSV/JSON (`exportReviewOverview`, `researchReviewMetrics`);
  `<ResearchNotificationCenter inbox={...} />` renderiza elementos personales de la
  bandeja de entrada controlados por la clase controladora sin interfaz de usuario
  `ResearchInbox` (`new ResearchInbox(transport)`), que sincroniza los acuses de lectura
  a través de Netron.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
