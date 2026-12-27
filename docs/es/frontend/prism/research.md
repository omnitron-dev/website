---
sidebar_position: 12
id: "es/frontend/prism/research"
slug: "/es/docs/frontend/prism/research"
title: "Espacios de trabajo de investigación"
description: "Documentos científicos, edición por bloques y grafos de conocimiento tipados con un tema MUI compartido."
locale: "es"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Espacios de trabajo de investigación {#research-workspaces}

Prism proporciona componentes componibles de forma independiente para aplicaciones de investigación:

| Componente | Importación | Responsabilidad |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, ecuaciones, diagramas, artículos multipágina indexados, comparaciones paginadas y citas exactas mapeadas al origen (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar bloques científicos, tablas y ecuaciones visuales en LaTeX con colaboración en vivo sobre Netron (`ResearchCollaboration`, `createNetronResearchTransport`), borradores persistentes sin conexión (`openResearchDraft`, `listResearchDrafts`), historial de revisiones, discusiones ancladas y sugerencias |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Diseñar rutas de revisión condicionales multietapa (`createResearchRoute`, `researchRouteError`), inspeccionar análisis y tendencias de revisión (`exportReviewOverview`, `researchReviewMetrics`) y gestionar notificaciones personales de la bandeja de entrada |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeccionar entidades, relaciones tipadas y vecindarios anidados con navegación que preserva el foco y puertos acotados |

Importa la subruta `styles.css` correspondiente para cada componente. Renderízalos
bajo el tema de Prism de la aplicación. Los botones, campos de búsqueda, diálogos
de inserción y menús de bloques utilizan MUI, por lo que las sobrescrituras de
componentes y la configuración regional de la aplicación también se aplican
dentro del espacio de trabajo.

`parseResearchMarkdown` reconoce ecuaciones en línea y en bloque sin cargar un
renderizador de ecuaciones. Pasa `sourceProfile="docusaurus"` a `ResearchDocument`
o `parseResearchMarkdown` al renderizar documentos que declaran anclas explícitas
`{#id}` en los encabezados y enlaces `#fragment` con espacio de nombres (el perfil
predeterminado `'research'` trata los encabezados literalmente). El lector y el
editor renderizan mediante la dependencia KaTeX declarada de Prism; el tokenizador
de Markdown se incluye con Prism. Los consumidores no necesitan sobrescribir una
segunda versión del renderizador. Los diagramas se centran hasta su ancho natural
y se reducen al 75% en pantallas estrechas antes de desplazarse horizontalmente;
los renderizadores personalizados pueden compartir el mismo ajuste de tamaño
mediante `diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)`
desde `@omnitron-dev/prism/components/doc-layout`.

## Un único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Los colores provienen de `theme.palette`; los radios del editor y del grafo
provienen de `theme.shape.borderRadius`. Sobrescríbelos a través del
[tema de Prism](./theme.md), en lugar de añadir CSS global para `button` o `input`.
Los componentes científicos también exponen dos variables CSS heredadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La primera controla los límites estructurales. La segunda controla el foco de
teclado y el indicador de inserción del editor. La selección cambia el color sin
mover la disposición. Los nodos, controles, aristas y el índice buscable de React
Flow heredan la misma paleta. Los controles nativos del lienzo permanecen
acotados al grafo.

`className` y `sx` permiten la composición por instancia. Las etiquetas del grafo
y del editor son configurables; pasa un objeto `labels` para localizar sus
controles. La ranura `renderDetails` de un grafo puede contener información de
revisión y verificación específica de la aplicación sin acoplar Prism al backend
de dicha aplicación.

## Mantener separadas la semántica del documento y del conocimiento {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

`ResearchEditor` acepta `initialSource`. Su callback `onChange` entrega un
`ResearchSnapshot`; llama a `getSource()` para obtener el código fuente actual
exacto. El método imperativo `ResearchEditorHandle.getSnapshot()` lee el mismo
estado, incluida la última transacción entregada. Reemplaza la clave de React al
cargar una edición diferente, o reconcilia explícitamente un borrador existente
antes de reemplazarlo. `readOnly` deshabilita la edición directamente en la propia
superficie contenteditable.

Los widgets científicos registrados utilizan entradas explícitas de tipo/versión.
Un documento no puede autorizar nuevos widgets ejecutables. Los bloques de origen
no admitidos se conservan, y cambiar el registro de widgets del host no descarta
el borrador.

`KnowledgeGraph` recibe `KnowledgeGraphData` con identidades estables de entidades
y relaciones. Las relaciones tienen puertos ordenados de entrada/salida: no se
aplanan en aristas arbitrarias por pares. El componente valida las referencias
antes de la proyección y acota el vecindario mostrado mediante `visibleBudget`.
Las relaciones omitidas se contabilizan de forma explícita. Arrastrar modifica
las coordenadas visuales mediante `onLayoutChange`; no altera la relación de
conocimiento.

Los roles de las aristas se miden y se colocan juntos, con cuadros de etiqueta que
no se solapan y que también evitan los límites de los nodos. Las líneas guía
punteadas mantienen la asociación con las etiquetas desplazadas; los roles
repetidos nunca se fusionan. `edgeLabelGap` y `edgeLabelMaxWidth` configuran el
espaciado y el ajuste de línea. El ajuste a la vista incluye la extensión de las
etiquetas. Hacer clic en una línea selecciona la relación; arrastrar continúa
modificando solo las coordenadas. Expandir el grafo abre un diálogo a pantalla
completa cuyo nombre accesible proviene del título visible del grafo
(`labels.title`), y pulsar Escape o Contraer devuelve el foco de teclado al botón
Expandir en línea (`labels.expand` / `labels.collapse`).

El host es responsable de la persistencia, los permisos, la selección de
revisiones y la comprobación de pruebas. Una selección visual o una ecuación
renderizada no es un certificado de prueba. Proporciona el estado verificado y
los diagnósticos desde el host a través de `renderDetails` y componentes
ordinarios de Prism.

## Ecuaciones en el lugar {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

Las ecuaciones en línea y en bloque se abren dentro del documento. Haz clic en
una ecuación o entra en una ecuación en línea adyacente con una tecla de flecha.
`Ctrl/Command + Shift + M` inserta una ecuación en línea. `Escape` o `Enter`
regresan al documento; `Shift + Enter` permanece disponible para MathLive. Las
flechas en los límites salen de la fórmula. Una ecuación en bloque sin ningún
vecino de texto alcanzable crea un párrafo editable al salir. Las ediciones de
fórmulas participan en el historial de deshacer/rehacer del documento, incluidas
las ediciones desde el campo de origen LaTeX.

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
configuración regional de MathLive. MathLive utiliza una configuración regional y
un teclado virtual globales para todo el documento. Los editores en una misma
página deben compartir la configuración regional de la aplicación. El host puede
configurar macros, atajos en línea y combinaciones de teclas mediante
`math.options`. Estos son ajustes iniciales de confianza: vuelve a montar la
entrada para reemplazarlos. El texto de un documento importado nunca proporciona
configuración ejecutable.

`MathInput` también puede utilizarse de forma independiente. Proporciona `value`
y `onChange` controlados; devolver `false` rechaza la edición de forma síncrona.
`onExit` devuelve el foco al host, y `onHistory` delega deshacer/rehacer en su
historial de transacciones. `readOnly`, las etiquetas y el valor permanecen
reactivos. El host es propietario del almacenamiento de borradores y de la
resolución de conflictos.

El motor visual es [MathLive](https://mathlive.io/mathfield/guides/integration/),
que se carga en la primera edición. Las fuentes se empaquetan localmente; el
componente no carga recursos desde CDN, archivos de sonido ni un motor de
cálculo. Los controles de MUI y los colores del teclado heredan el tema de Prism.
Un sanitizador conserva la disposición matemática, el receptor de entrada editable
y los iconos SVG locales mientras elimina el marcado activo y las referencias a
recursos externos. Si falla la carga visual, el campo de origen LaTeX sigue
siendo utilizable.

Un bloque sin modificar conserva su fuente exacta, incluidos los saltos de línea.
Un bloque editado se serializa como Markdown/LaTeX; los bloques vecinos sin
modificar permanecen idénticos byte a byte. Los metadatos matemáticos no
admitidos permanecen en el editor de bloques que preserva el código fuente. Una
ranura visual vacía se almacena explícitamente como `\placeholder{}`. Los errores
de sintaxis permanecen visibles con su fuente. Los límites de entrada y de
documento rechazan un cambio de forma atómica en lugar de guardar una expresión
truncada.

Esto es edición de notación. No establece equivalencia matemática, no valida una
prueba ni otorga un certificado; esas operaciones corresponden al servicio de
verificación del host. Los límites de longitud no establecen un límite temporal
para LaTeX arbitrario ni para macros de usuario de confianza.

### Insignias de observación en grafos de conocimiento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` y `KnowledgeRelation` aceptan `badges: readonly KnowledgeBadge[]` opcional.
Cada insignia tiene un `label` y un `tone` de MUI opcional (`default`, `info`, `success`, `warning`, `error`).
El lienzo y el índice renderizan los mismos chips envolventes de MUI; el texto de las insignias participa en la búsqueda del índice.
Actualizar las observaciones conserva la identidad del objeto, la selección y la estructura de incidencia.

Las insignias son observaciones suministradas por el host. Prism no infiere validez de pruebas ni actualidad de dependencias a partir de un color, una relación o una disposición exitosa. Mantén separadas las dimensiones independientes, por ejemplo `Judgment verified` y `Review dependencies`, y conserva la identidad exacta de la observación en el inspector.

Usa `useKnowledgeNavigation` desde `@omnitron-dev/prism/components/knowledge-graph`
al navegar por vecindarios anidados (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que el foco y los límites
de puertos repetidos sigan siendo predecibles entre transiciones del grafo.

## Edición colaborativa, borradores y flujos de revisión {#collaborative-editing-and-reviews}

Cuando se combina con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` proporciona primitivas completas
de edición colaborativa y revisión de publicaciones:

- **Colaboración en vivo y borradores sin conexión:** `CollaborativeResearchEditor`
  envuelve a `ResearchEditor` con `ResearchCollaboration` y
  `createNetronResearchTransport`, transmitiendo ediciones de rango, selecciones de
  pares (`ResearchPeerSelection`), historial de revisiones
  (`ResearchHistoryTransport`) y resolución de conflictos a nivel de región
  (`ResearchMergePlan`), a la vez que persiste borradores duraderos sin conexión
  mediante `openResearchDraft` y `listResearchDrafts` (lanzando
  `ResearchDraftConflictError` o `ResearchDraftRevokedError` en sesiones
  concurrentes o revocadas).
- **Artículos extensos, tablas y matemáticas visuales:** `createResearchArticle` /
  `createResearchArticleAsync` indexan manuscritos científicos extensos en páginas
  posicionadas según el código fuente (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), mientras que `ResearchEditor` admite la edición
  entre páginas de artículos, la reestructuración de tablas en TipTap y la
  conservación de borradores de ecuaciones durante la reindexación.
- **Discusiones, sugerencias y flujos de trabajo:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` y `ResearchNotifications` conectan
  hilos anclados a pasajes, menciones `@`, cambios propuestos y estados de
  aprobación multietapa con transportes RPC de Titan-Lumen.
- **Rutas de revisión, análisis y bandeja de entrada:** `ResearchRouteBuilder`
  edita rutas de aprobación anidadas condicionales y etapas de revisor;
  `ResearchReviewDashboard` y `ResearchReviewInsights` filtran ventanas de
  revisión en vivo, navegan desde barras de tendencia hasta los documentos
  coincidentes y exportan informes CSV/JSON autorizados (`exportReviewOverview`);
  `ResearchNotificationCenter` y `ResearchInbox` muestran elementos personales
  de la bandeja de entrada y sincronizan confirmaciones de lectura a través de
  Netron.
