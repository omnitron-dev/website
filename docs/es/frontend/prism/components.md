---
sidebar_position: 2
id: "es/frontend/prism/components"
slug: "/es/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referencia por componente para los widgets de Prism."
locale: "es"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Catálogo de componentes {#components-catalog}

Elige una tarea, prueba el ejemplo y abre **Código fuente** para inspeccionar el código TypeScript.
La referencia sigue disponible con JavaScript deshabilitado.

| Tarea | Ir a |
| --- | --- |
| Explicar un error o mostrar progreso | [Estado y retroalimentación](#status--feedback) |
| Ofrecer una recarga sin perder un borrador | [Avisos de actualización](#update-notices) |
| Presentar registros | [Visualización de datos](#data-display) |
| Moverse entre pantallas | [Navegación](#navigation) |
| Recopilar datos de entrada | [Formularios](#input--form) |
| Organizar una página | [Utilidades de diseño](#layout--utility) o [diseños de página](./layouts.md) |
| Ensamblar un espacio de trabajo documental | [Diseño documental](#doclayout) o [espacios de trabajo de investigación](./research.md) |

Usa [bloques](./blocks.md) para secciones completas de pantalla.
Consulta las [importaciones](#per-component-subpaths) y el [comportamiento del teclado](#accessibility--across-the-catalog)
antes de integrar un componente.

## Estado y retroalimentación {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este ejemplo comienza en un estado válido. Selecciona **Mostrar error de validación** para inspeccionar
`FormAlert`; el mensaje pertenece a este ejemplo.

<PrismExample example="alert" hydrate="visible" locale="es" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Define el icono y el color |
| `title` | `ReactNode` | — | Línea inicial en negrita |
| `onClose` | `() => void` | — | Renderiza el botón de cierre |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Sobrescribir (o `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostrar el botón de cierre |

**`<FormAlert>`** es la superficie canónica para errores **en línea** de
formularios — toast/snackbar se reserva para eventos transitorios en segundo
plano. Su valor predeterminado es `severity="error"`; pasa el mensaje como
**children** (no existe una prop `error`). Combínalo con
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Avisos de actualización {#update-notices}

Mantén el editor montado cuando llegue una nueva compilación. Crea un monitor por
aplicación y renderiza su aviso por encima del enrutador. El lector pertenece a
tu aplicación. En este ejemplo, el servidor publica `{ "version": "…" }`
en `/build.json` y el HTML contiene una etiqueta `<meta name="build">` coincidente.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

El lector anterior solo compara identificadores de compilación. Para mantenimiento, usa un endpoint de
estado confiable que autorice o finalice explícitamente la retención. Decide cómo
mostrar cada estado antes de habilitar una respuesta bloqueante.

| Instantánea | Lo que ve el usuario | Cuándo cambia |
| --- | --- | --- |
| `current` | Sin aviso | También es la instantánea inicial del servidor, antes de la primera lectura. |
| `scheduled` | Un anuncio no bloqueante | Un `checkAt` opcional en milisegundos de época solicita otra lectura. Alcanzarlo no puede iniciar una retención. |
| `holding` | Un modal con un `title` obligatorio | Un estado verificado o `updates.hold(data)` tras un rechazo de mantenimiento autenticado. |
| `unconfirmed` | El aviso bloqueante permanece abierto | Falló una lectura o se perdió la conectividad durante la retención. Ofrece `updates.refresh()`. |
| `available` / `load-error` | Un aviso no bloqueante con la acción que proporciones | Una compilación diferente o un error de precarga de Vite. Un error de recurso por sí solo no puede demostrar una actualización. |

`useUpdateMonitor` inicia y libera el observador junto con su componente.
Los intervalos predeterminados son de 60 segundos normalmente y 5 segundos mientras está bloqueado.
Las lecturas agotan el tiempo de espera tras 5 segundos. Las pestañas ocultas o sin conexión dejan de consultar y
vuelven a comprobar al regresar. Una lectura fallida por sí sola no puede limpiar una retención. Mantén el
formulario montado detrás del modal. La tecla Escape y los clics en el fondo no pueden descartarlo.
El monitor nunca recarga la pestaña ni reintenta una operación del usuario.
Consulta cómo [Console gestiona una ruta fallida](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` también exporta `<NotificationCenter>`, un
diálogo de notificaciones accesible por teclado utilizado por Console y por los espacios
de trabajo de investigación colaborativa. Abrir el diálogo nunca marca los elementos como leídos automáticamente;
el host proporciona los `items: NotificationCenterItem[]` autorizados y paginados,
`unreadCount`, el estado del filtro `unreadOnly`, y los callbacks `onOpenItem`, `onMarkRead` y el
opcional `onMarkAllRead`.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="es" />

Notificaciones globales transitorias. Montado una sola vez por `<PrismProvider>`;
dispáralo desde cualquier lugar:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` de MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` también expone los atajos `success` / `error` / `warning` /
`info` / `close`. El apilamiento máximo se configura a nivel de
proveedor (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="es" />

`<ConfirmDialog>` es un componente controlado — pasa `open` /
`onClose` / `onConfirm` (no existe un hook `useConfirmDialog`):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` puede ser asíncrono — pasa `loading` para mostrar un indicador giratorio
mientras se resuelve. También se exporta un ajuste preestablecido `<DeleteDialog>`.

Para revisiones operativas largas en las que el título y los botones de decisión deben permanecer
visibles mientras se desplaza la evidencia, `@omnitron-dev/prism/components/confirm-dialog`
también exporta `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Omite `onClose` mientras una revisión no pueda descartarse de forma segura; el foco regresa al
elemento activador tras salir mediante `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="es" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip estándar de MUI con integración del tema de Prism. Envuelve un
único elemento hijo (no un fragmento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="es" />

Barra de carga a pantalla completa — el uso habitual es como fallback de Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Pasa `portal` para renderizar a través de un portal, o sobrescribe el
indicador de progreso mediante `slots.progress` / `slotProps.progress`.
También se exportan `SplashScreen` (pantalla completa con marca) y `Spinner` (en línea).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="es" />

Marcador de posición animado mientras se cargan los datos.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` envuelve el Skeleton de MUI (`variant`: `text` /
`circular` / `rectangular`). Para marcadores de posición compuestos usa las
exportaciones dedicadas `<CardSkeleton>` y `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="es" />

Tarjeta amigable de estado vacío. Úsala en cada lista que pueda estar vacía.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

Tanto `illustration` como `icon` aceptan un `ReactNode` (no existen
ilustraciones integradas con nombre). `icon` se renderiza dentro de un
contenedor circular con color; `illustration` se renderiza tal cual.
`SearchEmptyContent` y `LoadingEmptyContent` son variantes
preestablecidas.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="es" />

`fallback` recibe un único objeto `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Captura errores síncronos de renderizado. No captura errores asíncronos ni de
manejadores de eventos — esos pasan por los manejadores globales de errores de window.
Omite `fallback` para usar la pantalla de error integrada (con detalles de pila
en modo de desarrollo).

Coloca un límite de ruta alrededor del outlet y mantén los editores persistentes
fuera de él. Si un nuevo valor de `resetKeys` provoca el fallo, el límite
muestra el fallback una vez. Un cambio posterior en las claves restablece un
fallback ya visible. Esto evita reintentar la ruta fallida durante
la misma actualización.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="es" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Variantes lineales y circulares; modos determinado e indeterminado.
(No existe una única exportación `<Progress>` — elige el
componente específico.)

`CountdownRing` realiza una cuenta regresiva hasta una **fecha límite** (`Date` o cadena
ISO), no durante una duración: sobrevive a un remontaje y a una
pestaña en segundo plano, aspectos en los que un temporizador por duración falla.
`totalMs` es únicamente el denominador para la fracción rellena — omítelo
y el anillo comenzará lleno. Cambia a `warningColor` por debajo de
`warningThresholdMs` y a `expiredColor` una vez superada la fecha límite.

## Visualización de datos {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="es" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` recibe `label` y `value` (ambos obligatorios), además de
`change` (un porcentaje, renderizado con dirección), `icon`,
`color`, `subtitle` y `loading`. Extiende
`Omit<CardProps, 'children'>`, por lo que `title` es una prop válida —
heredada de `Card` —, pero corresponde al *encabezado de la tarjeta*, no a la
estadística. Un bloque al que se le pasen `title` y `total` renderiza un encabezado con una
estadística vacía debajo, razón por la cual la pareja incorrecta no parece
rota a simple vista.

| Prop | Tipo | Predeterminado | Notas |
| ---- | ---- | -------------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título del encabezado de la tarjeta |
| `subheader` | `ReactNode` | — | Subtítulo del encabezado de la tarjeta |
| `headerAction` | `ReactNode` | — | Espacio superior derecho del encabezado |
| `actions` | `ReactNode` | — | Fila de acciones en el pie |
| `disablePadding` | `boolean` | `false` | Elimina el relleno del contenido |

Card extiende `Card` de MUI, por lo que las props de MUI (`onClick`, `elevation`,
`sx`, …) se transfieren directamente. También se exportan `CardSection` y `StatCard`.
Por lo general, las tarjetas se organizan en un `<Grid>` — `<Card>`
no gestiona la disposición por sí solo.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="es" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tipo | Predeterminado | Notas |
| ---- | ---- | -------------- | ----- |
| `src` | `string` | — | URL de la imagen; usa iniciales como alternativa |
| `name` | `string` | — | Se usa para iniciales y texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Punto indicador de estado |
| `badge` | `ReactNode` | — | Insignia en la esquina (p. ej., contador) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

La alternativa es **determinista**: el mismo nombre siempre produce
el mismo color y las mismas iniciales, de modo que los usuarios son identificables visualmente
incluso sin fotos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="es" />

`<Badge>` envuelve Badge de MUI (usa `badgeContent` / `variant="dot"`).
Para superponer un contador, el helper `<CountBadge>` (con `count` /
`max`) resulta más ergonómico; `<StatusDot>` renderiza un punto de estado
independiente:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` limita el valor mostrado con el sufijo `+` (`99+`);
`variant="dot"` muestra un punto de color sin número.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="es" />

La tabla de bajo nivel. Para la mayoría de las tablas de la aplicación, es preferible usar
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (reexportado desde `components/admin-filters`),
que añaden filtrado, ordenación, paginación y acciones por fila.

`<Table>` se controla mediante configuración: pasa `columns` + `data` (no es
una composición al estilo MUI con `<TableRow>` / `<TableCell>`):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Desde Prism 0.4.13, establece `rowHeader: true` en la columna que identifica cada registro. Sus celdas se convierten en encabezados de fila nativos, de modo que un lector de pantalla puede identificar el registro mientras lee una medición en otra columna.
El componente también admite las props `selectable`, `sortable`, `paginated`
y `loading` (consulta `TableProps`). Tanto `Table` como `AdminDataTable` utilizan un
`TableViewport` delimitado y enfocable con teclado con una etiqueta `scrollLabel` localizable.
La paginación permanece fuera de la región de desplazamiento y se adapta al ancho del contenedor;
`maxHeight` limita las filas. Las celdas de encabezado fijas utilizan una superficie opaca del tema.
Las filas con `onRowClick` aceptan Enter y Espacio cuando la propia fila tiene el foco;
los eventos de teclado de controles anidados conservan su comportamiento original.

Usa `TableColumn.minWidth` o `sx` de la tabla para obtener columnas legibles.
`AdminDataTable` acepta `minWidth` para la tabla y `ColumnDef.minWidth` para
columnas individuales. Para una tabla MUI compuesta, reutiliza directamente el mismo viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantén la paginación fuera de `TableViewport`. Este proporciona la región de desplazamiento, no los datos
de las filas, la ordenación ni una segunda implementación de paginación.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="es" />

Envoltorio de ApexCharts con valores predeterminados adaptados al tema.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` combina tus personalizaciones con los valores predeterminados del tema de Prism
(colores, líneas de cuadrícula, tooltips, tipografías). Úsalo siempre
en lugar de pasar opciones directas de ApexCharts para mantener la coherencia
del tema.

El punto de entrada independiente `components/chart` mantiene los gráficos fuera del archivo barrel principal de componentes de la aplicación. La librería de gráficos se carga de forma diferida. Las alturas numéricas reservan el espacio del gráfico durante la carga; el envoltorio puede encogerse dentro de espacios de trabajo flex/grid.
Los tooltips y las leyendas heredan el tema activo, incluidos los prefijos personalizados de variables CSS.
`prefers-reduced-motion` desactiva las animaciones incluso si el código llamador las habilita.

Para series temporales operativas, utiliza líneas rectas, unidades explícitas y etiquetas de hora local/UTC. `{ x, y: null }` representa muestras faltantes; no sustituyas por cero ni conectes brechas largas. Proporciona un nombre accesible (`role="img"`, `aria-label`) y una alternativa tabular cuando importen los valores exactos. Los controles de selección deben ser botones estándar operables con teclado fuera de la imagen. `ChartLegends` ajusta las etiquetas largas en varias líneas.

Valores compatibles de `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (No existe el tipo `column`; usa `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="es" />

Las diapositivas se pasan como **children** (no mediante una prop de arreglo `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Predeterminado |
| ---- | ---- | -------------- |
| `children` | `ReactNode` (diapositivas) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="es" />

Controla el estado de apertura e índice con `useLightbox` y luego aplica
`getLightboxProps()` sobre `<Lightbox>` (que recibe un arreglo
`slides`). No existe la prop `controller`:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Navegación por teclado (flechas, Esc), controles de zoom, miniaturas,
contador y botones opcionales para descargar o compartir.

### Selector de puntos en mapa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

Elige un punto en la capa GeoJSON local, desplaza el mapa o borra la selección. El ejemplo se ejecuta con el worker de mapa empaquetado y sus propios datos.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="es" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Añade: contenedor con relación de aspecto mediante `ratio` (sin desplazamiento de diseño),
alternativa ante errores (URL `fallbackSrc` o un ReactNode `fallback`),
carga diferida de forma predeterminada (desactívala con `disableLazy`) y un
`placeholder` de carga opcional. (`ratio` es el nombre de la prop, no
`aspectRatio`.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="es" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Cada etiqueta tiene la forma `{ id, name, slug, postCount, … }`; la nube ajusta el tamaño
de las etiquetas proporcionalmente a `postCount`. `variant="list"` renderiza en su lugar una
lista ordenada. `onTagClick` recibe el objeto de etiqueta completo.

## Navegación {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="es" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Tipo | Predeterminado | Notas |
| ---- | ---- | -------------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | La ruta de migas de pan |
| `heading` | `string` | — | Encabezado de página encima de las migas de pan |
| `activeLast` | `boolean` | `false` | Mantiene el último elemento clickable |
| `backHref` | `string` | — | Muestra una flecha de retroceso antes del encabezado |
| `action` | `ReactNode` | — | Ranura de acción en el lado derecho |
| `linkComponent` | `ElementType` | — | `Link` del enrutador para navegación en el cliente |

Pasa `linkComponent` (p. ej., `Link` de react-router) para mantener los enlaces de las migas de pan en el lado del cliente. Asigna destinos reales a los elementos ancestros y deja la página actual sin `href`. La página actual se anuncia con `aria-current="page"`. Este sitio incluye la corrección de Prism que mantiene ambos niveles legibles en el tema activo antes de la hidratación.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="es" />

Menú desplegable. Se combina con `<IconButton>` o cualquier disparador:

`<Menu>` está dirigido por configuración: pasa `items` (un `MenuItemDef[]`) y controla el estado de apertura y anclaje con el hook `useMenu`. No existen componentes hijos `<MenuItem>` / `<MenuDivider>`:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Estructura del elemento: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
También se exporta una variante `<ContextMenu>` para menús de clic derecho.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="es" />

Desplegable multicolumna para sitios con navegación profunda. Está dirigido por configuración: pasa un arreglo `data` (no existe un componente hijo `<MegaMenuColumn>`). Usa `MegaMenu` (automático) o las variantes explícitas `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="es" />

Tarjetas compactas para centros de navegación. `<NavCard>` navega mediante `to` + `linkComponent` (no `href`); `icon` es un `ReactNode`. `<NavCardGrid>` ajusta las filas automáticamente según `minTileWidth` (no un número fijo de `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="es" />

Constructor de navegación lateral. `<DashboardLayout>` lo usa internamente; puedes usarlo de forma independiente:

Dirigido por la prop `data`: un arreglo de secciones, cada una con un `subheader` opcional y un arreglo `items` (el estado activo se deriva automáticamente del enrutador):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` son las variantes explícitas de diseño.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="es" />

Barra de carga en la parte superior de la página: se muestra durante las transiciones de ruta. Pásale el `pathname` actual (y opcionalmente `search`) desde el enrutador; se completa cuando estos cambian:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (por defecto 100ms) evita parpadeos en transiciones rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="es" />

`<Stepper>` está dirigido por configuración: pasa un arreglo `steps` (no existe un componente `<Step>` separado):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Horizontal por defecto; pasa `orientation="vertical"` para un stepper lateral. `StepperActions` + `useStepper` cubren el cableado de siguiente/atrás/reinicio.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="es" />

No existe un componente `<Tab>` separado. Puedes pasar un arreglo `tabs` de `{ value, label, content }`, o componer hijos `<TabPanel>`: `<Tabs>` construye la barra de pestañas a partir de `value` / `label` de cada panel y renderiza el activo. `onChange` recibe directamente el nuevo valor.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

El hook `useTabs` gestiona el estado del valor activo por ti cuando lo necesitas fuera del componente.

Las pestañas no controladas seleccionan un elemento habilitado. Si todos los elementos están deshabilitados, no hay ningún panel activo. Para una vista previa de solo lectura o una vista en espera de hidratación, mantén la selección en el estado controlado de `value` y `onChange`. El contenido seleccionado permanece legible mientras `disabled` impide la interacción; al habilitar las pestañas después se conserva esa selección.

Para pestañas cerrables individualmente, establece `closable: true` en cada elemento y proporciona `onClose(value)`. El icono de cierre forma parte de esa pestaña y **Delete** solicita el cierre cuando la pestaña tiene el foco. Hacer clic en cerrar no selecciona una pestaña inactiva. `closeDisabled` suspende el cierre mientras deja disponible la selección; `closeLabel` proporciona un nombre accesible localizado. Las mismas opciones funcionan en los hijos `TabPanel`. El cierre es una solicitud: el llamador es responsable de la confirmación y la eliminación, además de la selección en modo controlado. El foco se mueve a la siguiente pestaña disponible tras la eliminación, o a la pestaña anterior al cerrar la última. Cuando se eliminan todas las pestañas, el llamador debe enfocar su control de creación u otra siguiente acción lógica. Por defecto, las pestañas siguen sin poderse cerrar.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="es" />

Envuelve el contenido en `<ScrollSpyProvider>`, marca cada región rastreada con `<ScrollSpySection id="…">` y lee la sección visible desde el hook `useScrollSpy()` (`activeId`) para controlar tu propia navegación. No existe un widget de navegación todo en uno `<ScrollSpy items={…}>`:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Rastrea qué sección está visible mediante `activeId`. Se utiliza en páginas de documentación.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="es" />

Desplaza la ventana de vuelta arriba cada vez que cambia la ruta: pasa el `pathname` actual desde el enrutador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Esto reinicia el desplazamiento al navegar; no es un botón flotante para «volver arriba». Para eso, consulta el hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="es" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilizado multiplataforma del desplazamiento nativo. Con un puntero preciso, el control deslizante permanece transparente en reposo y aparece al pasar el cursor sobre el contenedor o cuando hay foco de teclado en su interior. La visibilidad no cambia el tamaño del área de desplazamiento. La entrada táctil y el modo de colores forzados mantienen visibles los controles nativos.

`autoHide` es `true` por defecto; establece `autoHide={false}` para mantener el control deslizante siempre visible. `hideScrollbar` sigue ocultando explícitamente la barra mientras conserva el desplazamiento. La línea base de CSS compartida otorga el mismo comportamiento a las regiones con desbordamiento anidadas.

## Entradas y formularios {#input--form}

### `Field` (espacio de nombres: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="es" />

`Field` es un **espacio de nombres** de entradas integradas con react-hook-form:
utilizas `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
y no un único elemento polimórfico `<Field>`. Cada campo lee del
`FormProvider` de react-hook-form envolvente mediante `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Entre los miembros disponibles se incluyen `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` y más.

Cada campo de texto extiende las props de `TextField` de MUI más:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Se asigna al campo de react-hook-form (obligatorio) |
| `rules` | `RegisterOptions` | Reglas de validación por campo de react-hook-form |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Heredado de `TextField` de MUI |

Cuando envuelves el formulario en [`<SchemaProvider>`](./forms.md), los mensajes del
esquema Zod fluyen hacia los campos (con soporte para i18n); `rules`
sobrescribe la configuración por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="es" />

Un pequeño chip de estado o categoría (no una etiqueta `<label>` de formulario HTML). Usa
`color` + `variant` para píldoras de estado; `StatusLabel` y
`BooleanLabel` son preajustes:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

El punto de entrada aislado es `@omnitron-dev/prism/components/label`. Las variantes son
`soft` (predeterminada), `filled`, `outlined` e `inverted`. Las etiquetas soft con color
miden el contraste frente a su relleno translúcido compuesto sobre la superficie
paper del tema, en lugar de usar solo el color paper. Seleccionan un tono con al
menos un contraste de 4.5:1 para texto pequeño, utilizando la escala tonal extendida de Prism cuando
es necesario. Esto también gestiona los preajustes con roles tonales invertidos en modo oscuro. Las etiquetas
inverted usan su superficie blanca para la comparación.

Los colores permanecen vinculados a las variables CSS y al prefijo personalizado del tema. Las paletas básicas de MUI
sin un tono adecuado, o los colores de marca que solo puede resolver el
navegador, recurren al texto semántico. `sx` puede sobrescribir la presentación;
al cambiar el color de la superficie o del texto, comprueba el contraste resultante. Mantén un
estado escrito junto al color y utiliza tamaños de texto legibles dentro de visualizaciones
escaladas.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="es" />

Entrada de búsqueda con debounce y un botón para limpiar:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Cuando `debounce > 0`, `onChange` se dispara esa cantidad de ms después de que el
usuario deje de escribir (recibe la cadena sin procesar), lo que evita tener que
conectar `useDebouncedValue` en cada punto de llamada. Incluye un botón para limpiar
integrado. `aria-label` nombra la entrada independientemente de su placeholder;
`clearTooltip` nombra el botón para limpiar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="es" />

`<DateRangePicker>` es un diálogo controlado por el hook
`useDateRangePicker`: propaga el valor devuelto por el hook sobre él
(las fechas son valores de Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` es `'input'` (predeterminado) o `'calendar'`; pasa
`translations` para localizar el diálogo. También se exporta `<DateRangeInput>` (el
formulario en línea de dos campos).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="es" />

Para entradas de duración («cuánto tiempo», como TTL o tiempos de espera). El valor es una duración
**en segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` recibe un `number | null` (segundos). Pasa `labels`
para localizar las cadenas de las unidades.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="es" />

Desplegable de países ISO 3166 con banderas y búsqueda. Es
**libre de recursos estáticos** (*asset-free*): el consumidor proporciona la lista `options` (y
opcionalmente un resolvedor `getFlagSrc`); Prism no empaqueta datos de
países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

El valor y el evento de cambio corresponden al código ISO 3166-1 alfa-2 en minúsculas.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="es" />

Editor de texto enriquecido basado en TipTap y renderizador de solo lectura. La prop
`toolbar` acepta un **preajuste** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) o una configuración explícita
`{ items: [...] }`, no un arreglo directo:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Los cambios se entregan de forma síncrona en la transacción del editor; aplica debounce a las operaciones costosas de persistencia o vista previa en el host, no al borrador autoritativo.

El formato de almacenamiento es el documento JSON de TipTap: portable entre
edición y visualización, indexable para búsqueda de texto completo y más seguro que el HTML sin procesar.
(La exportación del renderizador es `TipTapRenderer`; ten en cuenta la T mayúscula.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="es" />

Usa el punto de entrada dedicado para mostrar documentos TipTap guardados, Markdown o HTML. Importa la hoja de estilos una vez en el punto de entrada de la aplicación si el contenido incluye código resaltado. El renderizador selecciona el formato a partir del contenido que recibe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` y `routerLinkComponent` (pasa un componente
`Link` integrado con el enrutador para mantener los enlaces internos en el lado del cliente).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="es" />

Paleta de comandos al estilo `Cmd+K`. Gestiona automáticamente el estado de apertura mediante
`triggerKey` (por defecto `'k'` + la tecla meta de la plataforma): solo pasa
`actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Cada acción es `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Realiza coincidencia aproximada (*fuzzy match*) por título + palabras clave; teclas de
flecha + Enter; Esc cierra. Pasa `open` / `onOpenChange` para
el modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="es" />

Barra de herramientas de filtros sobre tablas de administración — tipos de filtro `search`, `select`,
`multi-select`, `date-range`, `boolean` y `number-range`. El estado está centralizado: declara `filters` (un
`FilterConfig[]`), mantén un único objeto `values` y actualiza mediante
un solo `onChange`:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Cada filtro es `{ key, type, label, options?, … }`. El módulo
también exporta `AdminDataTable`, `StatusChip` y `AmountCell` para
superficies de tablas de administración. (No hay exportación `<AdminFilters>` ni
guardado como vista integrado.) Los controles se ajustan en varias líneas dentro del ancho disponible. Un filtro `search`
crece para aprovechar el espacio sobrante; los controles de selección y rango se encogen antes de poder
desbordarse. Usa un solo campo de búsqueda con debounce por barra de herramientas.

Los rangos de fechas almacenan `<key>From` y `<key>To`; los rangos numéricos almacenan `<key>Min` y
`<key>Max`. Actualizar un rango de fechas emite ambos extremos en un solo `onChange`, conservando
los demás valores de filtro. Un rango parcial, incluido el cero numérico, cuenta como activo
y se puede restablecer. `onReset` permite que el host restaure sus propios valores predeterminados.

## Diseño y utilidades {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="es" />

Panel lateral — izquierda, derecha, arriba, abajo:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Usa `width` para los anclajes izquierdo/derecho y `height` para superior/inferior
(no hay una prop predefinida `size`). Variantes mediante la prop `variant`:
- `temporary` (predeterminada) — se superpone y se cierra al hacer clic en el fondo
- `persistent` — empuja el contenido
- `permanent` — siempre visible

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="es" />

Un contenedor de contenido apilado verticalmente (`gap` de sección uniforme,
`fill` opcional). **No** renderiza una cabecera de título ni migas de pan:
compón `<Breadcrumbs>` + un encabezado encima de él, o utiliza un
diseño. Para las migas de pan usa el componente independiente `<Breadcrumbs>`
(arriba):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

Usa `DocSidebar` para las páginas y `DocSectionNav` para los encabezados dentro de la página
actual. Asigna a cada página un ID estable y un `href` para que pueda abrirse en otra pestaña.
Pasa el ID de la página actual como `activeId`. Para un capítulo que solo agrupa temas,
proporciona sus `children` y omite `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Restaurar la página actual antes de la activación {#sidebar-position}

Con un diseño estático de Lumen, `DocSidebar` registra el inicializador para
la página actual automáticamente. Un índice personalizado puede usar el mismo comportamiento.
Coloca su raíz **dentro** de un `nav` o `aside` desplazable. Usa un título
estable y un primer ID de elemento estables en el servidor y en el cliente.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen recopila un inicializador por documento. Respeta el foco del teclado,
los destinos de fragmento dentro de la barra lateral y el desplazamiento manual del lector. El
hook del servidor devuelve un objeto vacío sin un renderizador recopilador o cuando
está deshabilitado. Con los scripts deshabilitados, el enlace actual sigue marcado y utilizable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="es" />

`<Accordion>` se controla mediante configuración: pasa un arreglo `items` (no existe
un hijo `<Accordion.Item>`). De apertura única por defecto; pasa
`multiple` para permitir varios paneles abiertos:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Estructura del elemento: `{ id, title, subtitle?, content, icon?, disabled? }`.
También se exporta un envoltorio de conveniencia `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="es" />

El módulo `animate` exporta `AnimateBorder` — un `Box` con un
borde degradado animado — y `MotionLazy`, un proveedor que
carga de forma diferida las funcionalidades de framer-motion (no existe un envoltorio genérico de entrada
`<Animate type="fade-up">`):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="es" />

Inserta un SVG en línea y aplica un color mediante máscara CSS (usa
`currentColor` por defecto; pasa cualquier color CSS, p. ej., un token de
tema mediante `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Te permite teñir iconos sin exportar copias por cada color.

### Cajón de configuración — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="es" />

Cajón de configuración dentro de la aplicación (modo de tema, diseño, preajuste de color).
Envuelve la aplicación en `<SettingsProvider>`, monta `<SettingsDrawer>`
una vez y ábrelo mediante el hook `useSettingsDrawer`; no existe un
único componente `<Settings>` con props `open`/`onClose`:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

El estado está respaldado por el almacén de configuración de Prism (`useSettingsStore`
de `@omnitron-dev/prism/state`), persistido en localStorage.

### Registro de cambios — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="es" />

Renderiza un historial de cambios (no hay un único componente `<Changelog>`:
compón un `<ChangelogTimeline>` con hijos
`<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Accesibilidad — en todo el catálogo {#accessibility--across-the-catalog}

Cada componente interactivo:

- **Gestión del foco** — `useFocusTrap` en modales y cajones,
  `useReturnFocus` al cerrar.
- **Navegación por teclado** — soporte completo para menús, pestañas,
  asistentes paso a paso (*steppers*), paleta de comandos y visor (*lightbox*).
- **Roles ARIA** — atributos `role` / `aria-*` correctos.
- **Texto para lectores de pantalla** — `<VisuallyHidden>` para botones
  solo de icono e indicadores con estado.
- **Movimiento reducido** — las animaciones respetan `prefers-reduced-motion`.

Los botones, entradas y selectores heredan la base de accesibilidad de MUI v9,
que cumple con WCAG 2.1 AA de forma predeterminada.

## Refs (React 19) {#refs-react-19}

Cada componente de Prism expone su elemento DOM subyacente mediante
la prop estándar `ref`. React 19 enruta `ref` a través de las props
directamente: **no hay un envoltorio `forwardRef`** que atravesar,
y los puntos de llamada del consumidor tampoco necesitan `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Los componentes que exponen un manejador imperativo adjuntan el tipo del
manejador mediante un campo `ref?: Ref<HandleType>` en su interfaz de props:
ergonomía idéntica en el punto de llamada, sin ceremonia de `useImperativeHandle`
en el lado del consumidor.

## Props de slot de MUI v9 {#mui-v9-slot-props}

Para los componentes que admiten slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism reexporta la API `slotProps` de MUI v9.
Las formas heredadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
siguen funcionando por compatibilidad hacia atrás, pero emiten una advertencia
de obsolescencia en el modo de desarrollo de MUI v9; migra a `slotProps={{ input: { … } }}`
etc. a medida que modifiques cada consumidor.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

La misma migración aplica a Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) y Autocomplete
(`componentsProps` → `slotProps`).

## Importaciones de componentes {#per-component-subpaths}

Usa el archivo barrel de componentes para los controles que se muestran a continuación. El [índice de paquetes](../../reference/api-index.mdx) enumera puntos de entrada dedicados para funcionalidades más grandes, como el mapa y el editor de investigación.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## También exportados {#also-exported}

Estos se exportan desde `@omnitron-dev/prism/components` y no tenían una entrada
aquí. Se listan con sus firmas reales en lugar de ejemplos inventados; lo que
faltaba era indicar que existen.

### Listas y diseño {#lists-and-layout}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista con ventana virtual sobre `@tanstack/react-virtual`. Mide las filas al montarse, por lo que **las alturas variables funcionan** y una fila puede expandirse sin romper el desplazamiento. `getKey` debe ser estable, ya que es lo que sobrevive a un reordenamiento. Establece `maxHeight` cuando el elemento padre no tenga altura acotada, por ejemplo dentro de un Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envuelve cada hijo directo en una celda de cuadrícula |
| `ContentRoot` | `div` con estilos | El contenedor tipográfico en el que renderiza el renderizador de contenido |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegación de documentos](#doclayout) con un riel compacto opcional |

### Contenido {#content}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Renderizador de Markdown utilizado por las páginas de contenido |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un emoji de un conjunto, sin cargar el conjunto de datos del selector |
| `FlagIcon` | `{ code, … }` | Bandera de país, tal como la usa `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recurre a un icono cuando la fuente falla |

### Retroalimentación y superposiciones {#feedback-and-overlays}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro del flujo en lugar de en el borde de la página. Para errores de formularios, consulta la política en [Formularios](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sin el proveedor, para una superficie que no tiene un `<PrismProvider>` encima |
| `CustomPopover` | `{ … }` | El popover para el que está diseñado `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares superpuestos con un contador de excedente |

### Gráficos {#charts}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Filas de leyenda, utilizables por separado de un gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto con forma de gráfico |

### Componentes internos de navegación {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` y `NavSectionMini`
constituyen la API de navegación y están documentados arriba. Las piezas a partir
de las cuales se ensamblan — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — se
exportan para que un proyecto pueda construir una forma de navegación que los cuatro
preajustes no cubran. Recurre a ellas solo entonces; los preajustes ya incluyen
el comportamiento de accesibilidad.

### En otros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` y `MapCoverageLayer` tienen su propia
página: [Mapas](./maps.md). Los campos de entrada `Field.*` están en [Formularios](./forms.md).

## Documentos de investigación {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

`@omnitron-dev/prism/components/research` añade una ruta que preserva el código fuente de Markdown → documento tipado → React. Importa `@omnitron-dev/prism/components/research/styles.css` una sola vez. Admite GFM, anclajes de encabezado Unicode estables, avisos, pestañas, KaTeX y diagramas Mermaid estrictos. `parseResearchMarkdown(source, documentId)` devuelve el árbol del documento, el esquema de encabezados y los diagnósticos; los atributos de los nodos conservan las posiciones en el código fuente.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Usa `$...$` / `$$...$$` para matemáticas, un bloque cercado `mermaid` para diagramas y un bloque cercado `prism` que contenga `{"type":"quantity","version":1,"props":{"value":3}}` para un widget registrado. `:::note`, `:::warning` y `:::tabs` con `:::tab{label="..."}` anidados usan la sintaxis de directivas. Los widgets personalizados son componentes de React comunes pertenecientes al anfitrión con validación explícita de props versionadas. El código fuente no puede importar JavaScript, registrar componentes ni conceder acceso. Los registros pertenecen a cada documento, no al estado global del proceso. `TipTapRenderer` también expone `nodeRenderers` e `inheritRegisteredNodes`; los registros globales existentes siguen siendo compatibles de forma predeterminada, mientras que `ResearchDocument` desactiva la herencia.

El HTML sin procesar y las construcciones no compatibles permanecen inertes con diagnósticos de origen. Los motores de diagramas no compatibles conservan su fuente; Pintora no se interpreta como Mermaid. TeX se ejecuta con la confianza desactivada y con límites de expansión y tamaño. La fuente de Mermaid no puede cambiar la configuración del renderizador; el SVG renderizado se sanea y se muestra como una imagen SVG aislada, conservando los estilos de diseño sin insertar CSS controlado por el documento en la página. Se eliminan los elementos activos y los enlaces; el límite de imagen del navegador desactiva los scripts y los recursos externos. Los cambios de tema se serializan. Los diagramas se centran hasta su ancho natural y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores personalizados pueden reutilizar `diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` desde `@omnitron-dev/prism/components/doc-layout`. Pasa `sourceProfile="docusaurus"` al renderizar contenido que utilice anclajes de encabezado `{#id}` explícitos y enlaces de fragmento con espacio de nombres. Para el renderizado de mensajes no confiables o privados, `Markdown` de `@omnitron-dev/prism/components/content-renderer` admite `embeddedMedia="text"` para mostrar descripciones de imágenes manteniendo los enlaces ordinarios clicables. Los límites de fuente, AST, bloques y aristas acotan la entrada aceptada, **no el tiempo de ejecución**: Mermaid se ejecuta en el hilo principal del navegador. Los widgets pertenecientes al anfitrión deben cumplir de forma independiente con las políticas de accesibilidad, recursos, red y permisos del anfitrión. Este renderizador proporciona presentación, no comprobación de demostraciones ni semántica de demostración específica del dominio. El anfitrión es propietario de la identidad de revisión inmutable, la verificación de resúmenes criptográficos (digests), la autorización y la publicación. Los bloques desconocidos o con fallos conservan la fuente en lugar de hacerse pasar por una verificación exitosa.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Un editor científico orientado a bloques que utiliza Tiptap/ProseMirror y el mismo
contrato de Markdown, matemáticas, diagramas y widgets que `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` es intencionalmente inicial, no una cadena controlada en cada
pulsación de tecla. Reemplaza la `key` de React al cargar otra edición o al
reconciliar explícitamente un conflicto. `onChange` recibe un
`ResearchSnapshot` inmutable síncrono (`format`, `blocks`, `getSource()`); una operación de guardado no
espera una actualización con debounce. Persiste el Markdown devuelto, no el JSON interno
de ProseMirror. El anfitrión es propietario de las revisiones, la autorización, las solicitudes de guardado,
los conflictos y la colaboración.

| Prop | Propósito |
| ---- | --------- |
| `initialSource` | Markdown inicial. Se conserva la fuente original para los bloques sin cambios. |
| `onChange` | Instantánea de transacción; conserva la instantánea más reciente en una referencia (`ref`) para evitar volver a renderizar toda la aplicación. |
| `ref` | `getSnapshot()` y `focus()`. |
| `readOnly` | Bloquea tanto los controles como la superficie editable. |
| `maxSourceLength` | Límite de longitud de la fuente en unidades de código UTF-16, acotado por el límite global del analizador de investigación. |
| `labels`, `previewLabels` | Controles del editor y etiquetas compartidas de vista previa científica. |
| `widgets` | Registro explícito y con ámbito `ResearchWidgets`. |
| `insertions` | Recetas de bloques adicionales `{ id, label, source, keywords? }` proporcionadas por el anfitrión. |
| `blockControls` | Muestra un canal contextual de bloques (`true` por defecto). Los comandos de teclado siguen disponibles cuando está oculto. |
| `className`, `sx` | Personalización de presentación compatible con el tema. |

Escribe `/` en un párrafo vacío para abrir la paleta de inserción. Los encabezados, las listas,
las listas de tareas, el código, las ecuaciones en línea y las tablas GFM simples tienen estructura editable.
Las ecuaciones en bloque, los diagramas, los widgets registrados y la sintaxis no compatible conservan
la fuente como bloques atómicos con una vista previa científica y un diálogo de código fuente. El
canal contextual ofrece inserción y un menú de bloques en el bloque sobre el que está el cursor o que está seleccionado.
Arrastra el agarre para reordenar; usa el menú en dispositivos táctiles. Ctrl/Command +
Alt + Flecha arriba/abajo mueve el bloque actual sin puntero. Las tres rutas comparten
transacciones de ProseMirror basadas en identidad, rechazan identidades obsoletas y conservan
el cursor dentro de un párrafo movido. Cada operación discreta de bloque es un
paso de deshacer independiente, separado de la escritura adyacente. Las etiquetas `blockMenu` y `dragBlock`
son localizables. Solo se monta un canal para el documento; el contenido científico
no se copia en un segundo árbol DOM editable. Las ediciones del documento completo y de la fuente de un bloque
son operaciones explícitas. Cambiar a `readOnly` cierra los diálogos de edición abiertos
y bloquea los comandos de transacción. Los intervalos de tabla no compatibles y
las operaciones que superan el presupuesto se rechazan,
no se aplana ni se trunca su contenido de forma silenciosa.

Los bloques intactos conservan los saltos de línea y la sintaxis originales. Los bloques compatibles
editados se serializan con escape de Markdown. Esto **no** es una garantía de preservación exacta
de bytes después de cada edición: la transferencia HTML del portapapeles puede canonizar
el Markdown ordinario. Se conservan los átomos de fórmula, la fuente científica opaca y el formato
compatible. Los enlaces de estilo de referencia, las tablas alineadas y las construcciones desconocidas
permanecen como bloques de código fuente en lugar de aproximarse de forma destructiva.
Los ID de bloque de sesión no son ID de publicación ni de cita estables; mantén la identidad
inmutable de la edición y los localizadores de fuente en el modelo de la aplicación.

Las vistas previas científicas se activan cerca de la ventana gráfica. React no vuelve a renderizar
el documento padre en cada transacción; la serialización de los bloques sin cambios se almacena
en caché por nodo inmutable de ProseMirror. La serialización y la validación estructural
siguen teniendo costos proporcionales al documento, y las vistas de nodo de React tienen un
costo. Mide la latencia de entrada del navegador por separado del análisis o la serialización;
no se ofrece ninguna garantía de edición en tiempo constante ni de tamaño arbitrario del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

Una superficie React Flow configurable para relaciones de conocimiento tipadas. El modelo de datos es independiente de las coordenadas de los nodos de React Flow. Una relación es un nodo de primera clase con ocurrencias de entrada y salida ordenadas y con nombre; no se aplana en aristas por pares sin relación entre sí.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

El componente no certifica la relación. El host determina si representa una citación, una hipótesis, una derivación u otra relación. Se preservan los participantes repetidos en distintos roles y se permiten los ciclos. La validación de entrada rechaza identidades duplicadas y referencias colgantes. Los ID de entidad y de relación tienen espacios de nombres independientes.

| Prop | Propósito |
| ---- | ------- |
| `data` | `KnowledgeGraphData` con entidades y relaciones. |
| `visibleBudget` | Número máximo de nodos visibles de entidad + relación; 300 por defecto. |
| `labels` | Controles, instrucciones y diagnósticos localizados. |
| `onSelect` | Selección de entidad o relación, incluido el borrado de la selección. |
| `layout` | Coordenadas proporcionadas por el host para una `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuales tras un arrastre; no es una mutación semántica del grafo. |
| `renderDetails` | Inspector del host para el objeto seleccionado. |
| `height` | Altura del mapa, 560px por defecto. |
| `edgeLabelGap` | Separación mínima en el espacio del lienzo entre las etiquetas de rol medidas y los nodos; 8 por defecto. |
| `edgeLabelMaxWidth` | Ancho máximo de etiqueta antes del ajuste de línea, en unidades del lienzo; 240 por defecto. |
| `className`, `sx` | Estilos e integración con el tema. |

El índice con búsqueda y el mapa comparten la selección. El control de expansión abre un espacio de trabajo accesible a pantalla completa cuyo diálogo toma su nombre accesible del título visible del grafo (`aria-labelledby`) mientras conserva la selección y el diseño; Escape o Contraer cierra el diálogo y devuelve el foco del teclado al botón de expansión (`labels.title`, `labels.expand` y `labels.collapse` localizan estos controles). Los controles del índice accesibles mediante teclado y una vista de lista ofrecen alternativas a la navegación espacial. Un vecindario acotado admite una relación solo junto con todos sus extremos. La interfaz de usuario informa explícitamente las relaciones omitidas. Un grafo grande comienza con un índice desde el cual el usuario elige un vecindario; la ausencia de una arista en esa vista no significa que no exista una relación. Pase únicamente datos autorizados: este presupuesto de presentación no es un control de acceso, un límite de almacenamiento ni un sustituto de la paginación en el servidor. La cuadrícula predeterminada es un diseño inicial determinista, no un ordenamiento causal. Use `entityNodeId` y `relationNodeId` al proporcionar coordenadas.

Las etiquetas de rol comparten una única capa de posicionamiento medido. Cada ocurrencia ordenada conserva su texto completo y su identidad, incluidos los participantes repetidos. Prism mide el cuadro de etiqueta renderizado, ajusta las líneas de roles largos y ubica los cuadros sin superponerse con otras etiquetas y nodos. Las etiquetas desplazadas tienen una línea guía punteada hacia el punto medio de su propia ruta. El posicionamiento es determinista para la geometría medida; no afirma un diseño globalmente mínimo ni codifica prioridad semántica mediante la posición.

El componente recalcula el posicionamiento cuando cambian las rutas, el texto, las fuentes o las dimensiones de los nodos. El desplazamiento y el zoom transforman la misma geometría del mundo. El control de ajuste incluye las etiquetas que quedan fuera de los límites del nodo; las ediciones posteriores preservan la ventana gráfica del usuario. Todas las aristas admitidas permanecen montadas para que el recorte de la ventana gráfica no pueda descartar roles silenciosamente ni alterar su posicionamiento. `visibleBudget` sigue limitando la proyección de incidencia admitida. Seleccione una línea para inspeccionar su relación y su lista ordenada completa de puertos; el índice con búsqueda sigue siendo una alternativa por teclado. Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` para gestionar la navegación por vecindarios anidados (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando el foco.

### Elección de motores y alcance {#engine-choices-and-scope}

El editor científico amplía la pila existente de Tiptap/ProseMirror, evitando un segundo modelo de documento incompatible. BlockNote ofrece una experiencia de bloques lista para usar sobre ProseMirror; Lexical proporciona otro estado de editor y sistema de plugins; Slate/Plate, Milkdown, Editor.js y Quill ofrecen contratos de integración distintos. Ninguno es automáticamente más rápido para esta carga de trabajo. La ruta elegida mantiene el diseño MUI propiedad del host de Prism, la preservación de Markdown y el renderizado científico bajo un mismo contrato. La [guía de rendimiento](https://tiptap.dev/docs/guides/performance) de Tiptap orientó las suscripciones a transacciones y el renderizado aislado en React.

React Flow se utiliza para diagramas interactivos de relaciones inspeccionables. Su [guía de rendimiento](https://reactflow.dev/learn/advanced-use/performance) orienta los componentes de nodo estables, las proyecciones memorizadas y las vistas acotadas. Los renderizadores Canvas o WebGL como Cytoscape o Sigma siguen siendo posibles opciones a nivel de host para vistas generales agregadas tras medir la escala real. El componente actual no es un lienzo ilimitado de millones de nodos ni un motor de razonamiento semántico. Ambos componentes admiten etiquetas, datos, políticas y registros de extensiones propiedad de la aplicación; ninguno requiere un backend de dominio concreto.

El editor de investigación de Prism es una interfaz implementada de forma independiente sobre el núcleo abierto de Tiptap/ProseMirror. No incluye la plantilla de pago Notion de Tiptap. El estilo de interacción por bloques no es un formato de almacenamiento ni un modelo de demostración. La colaboración en tiempo real, las identidades duraderas de bloques, los borradores sin conexión, los comandos semánticos específicos del dominio y la verificación de pruebas requieren protocolos explícitos del host y no están implícitos en los controles de bloques. La suite de aceptación en navegador cubre arrastre real, movimiento con teclado, diseños oscuros estrechos, accesibilidad e instantáneas exactas del código fuente serializado. Una muestra independiente de escritura de 2000 bloques registra los tiempos desde beforeinput hasta animation-frame; estas son mediciones de diagnóstico locales, no métricas INP de campo ni una afirmación de ser el editor más rápido.

## Importaciones opcionales de componentes {#opt-in-component-imports}

Console importa sus componentes a través de puntos de entrada dedicados del paquete. Cada entrada tiene tanto JavaScript como declaraciones en la compilación publicada, por lo que las aplicaciones pueden usar navegación, retroalimentación y tablas de datos sin cargar mapas ni editores de texto enriquecido.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Los siguientes grupos de componentes se pueden importar de forma independiente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Use `@omnitron-dev/prism/core` para `PrismProvider` y sus hooks principales, `@omnitron-dev/prism/layouts` para la composición de diseños, `@omnitron-dev/prism/state` para los almacenes y `@omnitron-dev/prism/auth` para los guardias. Los mapas y editores conservan sus subrutas explícitas existentes y pueden cargarse solo en las rutas que los necesiten. El barril raíz sigue siendo compatible, pero las importaciones opcionales otorgan al consumidor un control más estricto de su grafo de dependencias.

## Véase también {#see-also}

- [Bloques](./blocks.md) — compuestos de página completa construidos a partir de componentes
- [Diseños](./layouts.md) — componentes de estructura base
- [Formularios](./forms.md) — `<Field>` + formularios dirigidos por esquemas
- [Catálogo de hooks](./hooks-catalog.md) — más de 25 hooks de React
- [Tema](./theme.md) — colores, tipografía y modo oscuro
