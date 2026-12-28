---
sidebar_position: 2
id: "es/frontend/prism/components"
slug: "/es/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referencia por componente para los widgets en Prism."
locale: "es"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Catálogo de componentes {#components-catalog}

Elige una tarea, prueba el ejemplo y abre **Source code** para inspeccionar el TypeScript.
La referencia sigue estando disponible con JavaScript deshabilitado.

| Tarea | Ir a |
| --- | --- |
| Explicar un error o mostrar progreso | [Estado y retroalimentación](#status--feedback) |
| Ofrecer una recarga sin perder un borrador | [Avisos de actualización](#update-notices) |
| Presentar registros | [Visualización de datos](#data-display) |
| Moverse entre pantallas | [Navegación](#navigation) |
| Recopilar entrada | [Formularios](#input--form) |
| Organizar una página | [Utilidades de diseño](#layout--utility) o [diseños de página](./layouts.md) |
| Ensamblar un espacio de trabajo documental | [Diseño de documentos](#doclayout) o [espacios de trabajo de investigación](./research.md) |

Usa [bloques](./blocks.md) para secciones de pantalla completas.
Consulta las [importaciones](#per-component-subpaths) y el [comportamiento del teclado](#accessibility--across-the-catalog)
antes de integrar un componente.

## Estado y retroalimentación {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este ejemplo comienza en un estado válido. Selecciona **Show validation error** para inspeccionar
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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Controla el icono y el color |
| `title` | `ReactNode` | — | Línea inicial en negrita |
| `onClose` | `() => void` | — | Renderiza el botón de cierre |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Sobrescribir (o `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostrar el botón de cierre |

**`<FormAlert>`** es la superficie canónica para errores de formulario **en línea**;
los toast/snackbar se reservan para eventos transitorios en segundo plano.
Por defecto usa `severity="error"`; pasa el mensaje como
**children** (no hay una prop `error`). Combínalo con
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
aplicación y renderiza su aviso por encima del router. El lector pertenece a
tu aplicación. En este ejemplo el servidor publica `{ "version": "…" }`
en `/build.json` y el HTML contiene un `<meta name="build">` coincidente.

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

El lector anterior solo compara IDs de compilación. Para mantenimiento, usa un endpoint
de estado confiable que autorice o finalice explícitamente la retención. Decide cómo
mostrar cada estado antes de habilitar una respuesta bloqueante.

| Instantánea | Lo que ve el usuario | Cuándo cambia |
| --- | --- | --- |
| `current` | Sin aviso | También es la instantánea inicial del servidor, antes de la primera lectura. |
| `scheduled` | Un anuncio no bloqueante | El valor opcional `checkAt` en milisegundos de época solicita otra lectura. Alcanzarlo no puede iniciar una retención. |
| `holding` | Un modal con un `title` obligatorio | Un estado verificado o `updates.hold(data)` tras un rechazo de mantenimiento autenticado. |
| `unconfirmed` | El aviso bloqueante permanece abierto | Falló una lectura o se perdió la conectividad durante la retención. Ofrece `updates.refresh()`. |
| `available` / `load-error` | Un aviso no bloqueante con la acción que proporciones | Una compilación diferente o un error de precarga de Vite. Un error de recurso por sí solo no puede demostrar una actualización. |

`useUpdateMonitor` inicia y libera el observador junto con su componente.
Los intervalos predeterminados son 60 segundos normalmente y 5 segundos mientras está bloqueado.
Las lecturas agotan el tiempo de espera tras 5 segundos. Las pestañas ocultas o sin conexión dejan de consultar y
vuelven a comprobar al regresar. Una lectura fallida por sí sola no puede despejar una retención. Mantén el
formulario montado detrás del modal. La tecla Escape y los clics en el fondo no pueden cerrarlo.
El monitor nunca recarga la pestaña ni reintenta una operación del usuario.
Mira cómo [Console maneja una ruta fallida](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` también exporta `<NotificationCenter>`, un
diálogo de notificaciones accesible mediante teclado utilizado por Console y los espacios de trabajo
de investigación colaborativos. Abrir el diálogo nunca marca los elementos como leídos automáticamente;
el host proporciona los `items: NotificationCenterItem[]` autorizados y paginados,
`unreadCount`, el estado de filtro `unreadOnly`, `onOpenItem`, `onMarkRead` y
las devoluciones de llamada opcionales `onMarkAllRead`.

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

Notificaciones globales transitorias. `<PrismProvider>` **no** monta un
host de snackbar automáticamente: envuelve tu aplicación con `<SnackbarProvider>` (de
`@omnitron-dev/prism/components/snackbar` o `@omnitron-dev/prism`) antes de
llamar a `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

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

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` también expone los accesos directos `success` / `error` / `warning` /
`info` / `close`. Configura `defaultDuration`, `defaultPosition`,
`maxSnackbars` y `sx` en `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="es" />

`<ConfirmDialog>` es un componente controlado: pasa `open` /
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

`onConfirm` puede ser asíncrono: pasa `loading` para mostrar un indicador de carga
mientras se resuelve. También se exporta un preajuste `<DeleteDialog>`.

Para revisiones operativas largas donde el título y los botones de decisión deben permanecer
visibles mientras se desplaza por la evidencia, `@omnitron-dev/prism/components/confirm-dialog`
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
disparador al salir mediante `useOverlayFocusReturn`.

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

Barra de carga a pantalla completa; el uso típico es el fallback de Suspense:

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

Tanto `illustration` como `icon` reciben un `ReactNode` (no hay
ilustraciones con nombre integradas). `icon` se renderiza dentro de un
contenedor circular con color; `illustration` se renderiza tal cual.
`SearchEmptyContent` y `LoadingEmptyContent` son variantes
predefinidas.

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

Captura errores de renderizado síncronos. No captura errores asíncronos ni de
manejadores de eventos; esos pasan por los manejadores globales de errores de window.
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

Variantes lineal y circular; modos determinado e indeterminado.
(No existe una única exportación `<Progress>`: elige el
componente específico.)

`CountdownRing` realiza una cuenta regresiva hasta una **fecha límite** (`Date` o cadena
ISO), no durante una duración: sobrevive a un remontaje y a una
pestaña en segundo plano, aspectos en los que un temporizador de duración falla.
`totalMs` es únicamente el denominador para la fracción rellena; omítelo
y el anillo comienza lleno. Cambia a `warningColor` por debajo de
`warningThresholdMs` y a `expiredColor` pasada la fecha límite.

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
heredada de `Card`—, pero corresponde al *encabezado de la tarjeta*, no a la
estadística. Un bloque al que se le pasen `title` y `total` renderiza un encabezado con una
estadística vacía debajo, razón por la cual el par incorrecto no parece
roto a simple vista. En contenedores estrechos, `StatCard` usa una consulta de
contenedor en línea (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
cuando se proporciona `icon`): la columna de texto hace ajuste de línea limpiamente (`minWidth: 0`,
`overflowWrap: 'anywhere'`), los esqueletos de carga tienen un límite de `maxWidth: '100%'` y
el contenedor decorativo de `icon` (`aria-hidden="true"`) se oculta automáticamente por debajo de
`10rem`.

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título del encabezado de la tarjeta |
| `subheader` | `ReactNode` | — | Subtítulo del encabezado de la tarjeta |
| `headerAction` | `ReactNode` | — | Espacio superior derecho del encabezado |
| `actions` | `ReactNode` | — | Fila de acciones en el pie |
| `disablePadding` | `boolean` | `false` | Eliminar el relleno del contenido |

Card extiende `Card` de MUI, por lo que las props de MUI (`onClick`, `elevation`,
`sx`, …) se propagan directamente. También se exportan `CardSection` y `StatCard`.
Normalmente las tarjetas se organizan dentro de un `<Grid>`: `<Card>`
en sí no gestiona la disposición.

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

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL de la imagen; usa iniciales como alternativa |
| `name` | `string` | — | Se usa para las iniciales y el texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Punto indicador de estado |
| `badge` | `ReactNode` | — | Insignia en la esquina (p. ej., contador) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

El respaldo es **determinista**: el mismo nombre siempre genera
el mismo color y las mismas iniciales, de modo que los usuarios resultan visualmente identificables
incluso sin fotografía.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="es" />

`<Badge>` envuelve Badge de MUI (usa `badgeContent` / `variant="dot"`).
Para una superposición de contador, el helper `<CountBadge>` (con `count` /
`max`) es más ergonómico; `<StatusDot>` renderiza un punto de estado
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

`max` limita el valor mostrado con un sufijo `+` (`99+`);
`variant="dot"` muestra un punto de color sin número.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="es" />

La tabla de bajo nivel. Para la mayoría de las tablas de aplicación, prefiere
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (reexportado desde `components/admin-filters`),
que añaden filtrado, ordenación, paginación y acciones por fila.

`<Table>` se controla mediante configuración: pasa `columns` + `data` (no es
una composición al estilo MUI de `<TableRow>` / `<TableCell>`):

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

A partir de Prism 0.4.13, establece `rowHeader: true` en la columna que identifica cada registro. Sus celdas se convierten en encabezados de fila nativos, de modo que un lector de pantalla pueda identificar el registro mientras lee una medición en otra columna.
El componente también admite las props `selectable`, `sortable`, `paginated`
y `loading` (consulta `TableProps`). Tanto `Table` como `AdminDataTable` usan un
`TableViewport` delimitado y enfocable con el teclado, con un `scrollLabel` localizable.
La paginación permanece fuera de la región de desplazamiento y se adapta al ancho del contenedor;
`maxHeight` limita las filas. Las celdas de encabezado fijas usan una superficie opaca del tema.
Las filas con `onRowClick` aceptan Enter y Espacio cuando la propia fila tiene el foco;
los eventos de teclado de los controles anidados conservan su comportamiento original.

Usa `TableColumn.minWidth` o el `sx` de la tabla para obtener columnas legibles.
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

`useChart` combina tus sobrescrituras con los valores predeterminados del tema de Prism
(colores, líneas de cuadrícula, tooltips, tipografías). Úsalo siempre
en lugar de pasar opciones sin procesar de ApexCharts, ya que mantiene la coherencia
visual del tema.

El punto de entrada independiente `components/chart` mantiene los gráficos fuera del barrel
principal de componentes de una aplicación. La biblioteca de trazado se carga de forma diferida. Las alturas numéricas reservan el
espacio del gráfico durante la carga; el envoltorio puede contraerse dentro de espacios de trabajo flex/grid.
Los tooltips y las leyendas heredan el tema activo, incluidos los prefijos de variables CSS
personalizados. `prefers-reduced-motion` desactiva las animaciones incluso si quien invoca el componente las habilita.

Para series temporales operativas, usa líneas rectas, unidades explícitas y etiquetas horarias
locales/UTC. `{ x, y: null }` representa muestras ausentes; no sustituyas por cero ni conectes
huecos largos. Proporciona un nombre accesible (`role="img"`, `aria-label`) y una alternativa
tabular cuando los valores exactos importen. Los controles de selección deben ser botones habituales
operables con el teclado fuera de la imagen. `ChartLegends` ajusta automáticamente las etiquetas largas.

Valores admitidos para `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (No existe el tipo `column`: usa `bar`).

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="es" />

Las diapositivas se pasan como **children** (no mediante una prop de arreglo `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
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

Controla el estado de apertura/índice con `useLightbox` y luego propaga
`getLightboxProps()` sobre `<Lightbox>` (que recibe un arreglo `slides`).
No existe la prop `controller`:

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
contador y botones opcionales de descarga o uso compartido.

### Selector de puntos en el mapa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="es" />

Elige un punto en la capa GeoJSON local, desplaza el mapa o limpia la selección. El ejemplo se ejecuta con el worker de mapas empaquetado y sus propios datos.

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
respaldo en caso de error (URL `fallbackSrc` o un `fallback` ReactNode),
carga diferida de forma predeterminada (desactívala con `disableLazy`) y un
`placeholder` de carga opcional. (`ratio` es el nombre de la prop, no
`aspectRatio`).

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

Cada etiqueta es `{ id, name, slug, postCount, … }`; la nube dimensiona
las etiquetas de forma proporcional a `postCount`. `variant="list"` renderiza en su lugar una
lista ordenada por rango. `onTagClick` recibe el objeto completo de la etiqueta.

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

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | La ruta de migas de pan |
| `heading` | `string` | — | Encabezado de página encima de las migas de pan |
| `activeLast` | `boolean` | `false` | Mantiene el último elemento clicable |
| `backHref` | `string` | — | Muestra una flecha de retroceso antes del encabezado |
| `action` | `ReactNode` | — | Espacio de acción en el lado derecho |
| `linkComponent` | `ElementType` | — | Componente `Link` del router para navegación del lado del cliente |

Pasa `linkComponent` (por ejemplo, `Link` de react-router) para mantener
los enlaces de las migas de pan en el lado del cliente. Asigna destinos reales a los elementos ancestros y deja la página actual sin `href`. La página actual se anuncia con `aria-current="page"`. Este sitio incluye la corrección de Prism que mantiene ambos niveles legibles en el tema activo antes de la hidratación.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="es" />

Menú desplegable. Se combina con `<IconButton>` o cualquier disparador:

`<Menu>` se basa en configuración: pasa `items` (un `MenuItemDef[]`) y
controla el estado abierto/anclado con el hook `useMenu`. No hay
componentes hijos `<MenuItem>` ni `<MenuDivider>`:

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

Forma de cada elemento: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
También se exporta una variante `<ContextMenu>` para menús de clic derecho.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="es" />

Desplegable multicolumna para sitios con navegación profunda. Se basa en
configuración: pasa un arreglo `data` (no hay un componente hijo `<MegaMenuColumn>`).
Usa `MegaMenu` (automático) o las variantes explícitas
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Tarjetas compactas para centros de navegación. `<NavCard>` navega mediante
`to` + `linkComponent` (no `href`); `icon` es un `ReactNode`.
`<NavCardGrid>` se ajusta automáticamente según `minTileWidth` (no un número
fijo de `columns`):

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

Constructor de navegación para barra lateral. `<DashboardLayout>` lo usa
internamente; puedes usarlo de forma independiente:

Impulsado por una prop `data`: un arreglo de secciones, cada una con un
`subheader` opcional y un arreglo `items` (el estado activo se
deriva del router automáticamente):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
son las variantes de diseño explícitas.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="es" />

Barra de carga en la parte superior de la página: se muestra durante las transiciones de ruta.
Pásale el `pathname` actual (y opcionalmente `search`) del
router; se completa cuando estos cambian:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (por defecto 100ms) evita parpadeos en transiciones rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="es" />

`<Stepper>` se basa en configuración: pasa un arreglo `steps` (no hay
un componente `<Step>` separado):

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

Horizontal por defecto; pasa `orientation="vertical"` para un stepper
lateral. `StepperActions` + `useStepper` cubren la conexión de siguiente/anterior/reiniciar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="es" />

No hay un componente `<Tab>` separado. Pasa un arreglo `tabs`
de `{ value, label, content }`, o compón hijos `<TabPanel>`:
`<Tabs>` construye la barra de pestañas a partir de `value` / `label` de cada
panel y renderiza el activo. `onChange`
recibe el nuevo valor directamente.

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

El hook `useTabs` gestiona el estado del valor activo por ti cuando
lo necesitas fuera del componente.

Las pestañas no controladas seleccionan un elemento habilitado. Si todos los elementos están deshabilitados, no hay
ningún panel activo. Para una vista previa de solo lectura o una vista que espera hidratación, mantén la
selección en el estado controlado `value` y `onChange`. El contenido seleccionado permanece
legible mientras `disabled` impide la entrada; al habilitar las pestañas se conserva esa
selección.

Para pestañas que se puedan cerrar individualmente, establece `closable: true` en cada elemento y proporciona
`onClose(value)`. El icono de cierre forma parte de esa pestaña y **Delete** solicita el
cierre cuando la pestaña tiene el foco. Hacer clic en cerrar no selecciona una pestaña inactiva.
`closeDisabled` suspende el cierre mientras deja disponible la selección;
`closeLabel` proporciona un nombre accesible localizado. Las mismas opciones funcionan en los hijos
`TabPanel`. El cierre es una solicitud: quien invoca es responsable de la confirmación y la
eliminación, además de la selección en modo controlado. El foco pasa a la siguiente pestaña disponible
después de la eliminación, o a la pestaña anterior al cerrar la última. Cuando se eliminan todas las pestañas,
quien invoca debe enfocar su control de creación u otra acción siguiente
lógica. Las pestañas por defecto siguen sin poder cerrarse.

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

Envuelve el contenido en `<ScrollSpyProvider>`, marca cada región rastreada
con `<ScrollSpySection id="…">` y lee la sección visible
desde el hook `useScrollSpy()` (`activeId`) para controlar tu propia
navegación. No existe un widget de navegación todo en uno `<ScrollSpy items={…}>`:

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

Rastrea qué sección está visible mediante `activeId`. Utilizado por las páginas
de documentación.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="es" />

Desplaza la ventana de vuelta hacia arriba cada vez que cambia la ruta:
pasa el `pathname` actual desde el router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Esto restablece el desplazamiento al navegar; no es un botón flotante
de «volver arriba». Para eso, consulta el hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="es" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilizado multiplataforma del desplazamiento nativo. En dispositivos con puntero fino, el indicador deslizante es
transparente mientras está inactivo y aparece al pasar el cursor sobre el contenedor o al enfocar con el teclado en su interior.
La visibilidad no cambia el tamaño del área de desplazamiento. La entrada táctil y el modo de colores forzados
mantienen los controles nativos descubribles.

`autoHide` tiene el valor predeterminado `true`; establece `autoHide={false}` para un indicador persistente.
`hideScrollbar` sigue ocultando explícitamente la barra mientras conserva el desplazamiento.
La línea base CSS compartida otorga el mismo comportamiento a las regiones de desbordamiento anidadas.

## Entrada y formularios {#input--form}

### `Field` (espacio de nombres: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="es" />

`Field` es un **espacio de nombres** de campos de entrada integrados con react-hook-form: se utiliza `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc., y no un único elemento polimórfico `<Field>`. Cada campo lee del `FormProvider` de react-hook-form circundante mediante `name`:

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

Los miembros disponibles incluyen `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor`, entre otros.

Cada campo de texto extiende las props de `TextField` de MUI, además de:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Se asigna al campo de react-hook-form (obligatorio) |
| `rules` | `RegisterOptions` | Reglas de validación de react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Heredadas de `TextField` de MUI |

Cuando envuelves el formulario en [`<SchemaProvider>`](./forms.md), los mensajes del esquema Zod fluyen hacia los campos (con soporte de i18n); `rules` los sobrescribe por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="es" />

Una pequeña etiqueta (chip) de estado o categoría (no un elemento `<label>` de formulario HTML). Usa `color` + `variant` para indicadores de estado; `StatusLabel` y `BooleanLabel` son variantes predefinidas:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

El punto de entrada aislado es `@omnitron-dev/prism/components/label`. Las variantes son `soft` (predeterminada), `filled`, `outlined` e `inverted`. Las etiquetas `soft` con color miden el contraste frente a su relleno translúcido compuesto sobre la superficie paper del tema, en lugar de hacerlo solo frente al color paper. Seleccionan un tono con al menos 4.5:1 de contraste para texto pequeño, utilizando la escala tonal extendida de Prism cuando es necesario. Esto también contempla variantes predefinidas con roles tonales invertidos en modo oscuro. Las etiquetas `inverted` utilizan su superficie blanca para la comparación.

Los colores permanecen vinculados a las variables CSS del tema y al prefijo personalizado. Las paletas simples de MUI sin un tono adecuado, o los colores de marca que solo puede resolver el navegador, recurren al texto semántico. `sx` puede sobrescribir la presentación; al cambiar el color de la superficie o del texto, verifica el contraste resultante. Mantén un estado escrito junto al color y utiliza tamaños de texto legibles dentro de visualizaciones escaladas.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="es" />

Campo de búsqueda con debounce y botón para limpiar:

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

Cuando `debounce > 0`, `onChange` se dispara esa cantidad de milisegundos después de que el usuario deja de escribir (recibe la cadena sin procesar), lo que evita tener que conectar `useDebounce` en cada punto de llamada. Incluye un botón para limpiar integrado. `aria-label` nombra el campo de entrada independientemente de su placeholder; `clearTooltip` nombra el botón para limpiar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="es" />

`<DateRangePicker>` es un cuadro de diálogo controlado por el hook `useDateRangePicker`: propaga el valor devuelto por el hook sobre el componente (las fechas son valores de Day.js):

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

`variant` es `'input'` (predeterminado) o `'calendar'`; pasa `translations` para localizar el cuadro de diálogo. También se exporta `<DateRangeInput>` (el formulario en línea de dos campos).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="es" />

Para entradas de duración («cuánto tiempo», como TTL o tiempos de espera). El valor es una duración **en segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` recibe un `number | null` (segundos). Pasa `labels` para localizar las cadenas de las unidades.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="es" />

Lista desplegable de países ISO 3166 con banderas y búsqueda. Es **sin activos integrados** (*asset-free*): el consumidor proporciona la lista `options` (y opcionalmente un resolvedor `getFlagSrc`); Prism no empaqueta datos de países:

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

Editor de texto enriquecido basado en TipTap y renderizador de solo lectura. La prop `toolbar` acepta una **configuración predefinida** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) o una configuración explícita `{ items: [...] }`, no un arreglo simple:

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

Los cambios se entregan de forma síncrona en la transacción del editor; aplica debounce en el host para la persistencia o las vistas previas costosas, no en el borrador autoritativo.

El formato de almacenamiento es el documento JSON de TipTap: portátil entre edición y visualización, indexable para búsqueda de texto completo y más seguro que el HTML sin procesar. (La exportación del renderizador es `TipTapRenderer`, ten en cuenta la T mayúscula.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="es" />

Usa el punto de entrada dedicado para mostrar documentos de TipTap guardados, Markdown o HTML. Importa la hoja de estilos una vez en la entrada de la aplicación si el contenido incluye código resaltado. El renderizador selecciona el formato a partir del contenido que recibe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`, `markdownComponents` y `routerLinkComponent` (pasa un `Link` compatible con el enrutador para mantener los enlaces internos en el lado del cliente).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="es" />

Paleta de comandos estilo `Cmd+K`. Gestiona automáticamente su estado de apertura mediante `triggerKey` (por defecto `'k'` + la tecla meta de la plataforma); solo pasa `actions`:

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

Cada acción es `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Realiza coincidencias difusas por título y palabras clave; soporta teclas de flecha + Enter; Esc cierra la paleta. Pasa `open` / `onOpenChange` para usar el modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="es" />

Barra de herramientas de filtros sobre tablas de administración, con tipos de filtro `search`, `select`, `multi-select`, `date-range`, `boolean` y `number-range`. El estado está centralizado: declara `filters` (un `FilterConfig[]`), mantén un único objeto `values` y actualiza mediante un único `onChange`:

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

Cada filtro es `{ key, type, label, options?, … }`. El módulo también exporta `AdminDataTable`, `StatusChip` y `AmountCell` para superficies de tablas de administración. (No hay una exportación `<AdminFilters>` ni una función integrada para guardar como vista.) Los controles se ajustan dentro del ancho disponible. Un filtro `search` crece para aprovechar el espacio libre; los controles de selección y rango se encogen antes de desbordarse. Usa un único campo de búsqueda con debounce por barra de herramientas.

Los rangos de fechas almacenan `<key>From` y `<key>To`; los rangos numéricos almacenan `<key>Min` y `<key>Max`. Actualizar un rango de fechas emite ambos extremos en un solo `onChange`, preservando los demás valores de filtro. Pasa `dateRangeTranslations` y `dateRangePickerTranslations` en `<FilterToolbar>` para localizar las entradas `date-range` y los popovers de calendario; un `placeholder` por filtro en una entrada `date-range` sobrescribe el placeholder compartido de rango de fechas. Un rango parcial, incluido el cero numérico, cuenta como activo y puede restablecerse. `onReset` permite al host restaurar sus propios valores predeterminados.

## Diseño y utilidades {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="es" />

Panel lateral: izquierda, derecha, arriba o abajo:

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

Usa `width` para los anclajes izquierdo/derecho y `height` para superior/inferior (no hay una prop predefinida `size`). Variantes mediante la prop `variant`:
- `temporary` (predeterminada) — se superpone y se cierra al hacer clic en el fondo
- `persistent` — desplaza el contenido
- `permanent` — siempre visible

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="es" />

Un contenedor de contenido en pila vertical (`gap` de sección consistente y `fill` opcional). **No** renderiza un encabezado de título ni migas de pan: compón `<Breadcrumbs>` + un encabezado encima, o utiliza un layout. Para migas de pan, usa el componente independiente `<Breadcrumbs>` (arriba):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

Usa `DocSidebar` para las páginas y `DocSectionNav` para los encabezados dentro de la página actual. Asigna a cada página un ID estable y un `href` para que pueda abrirse en otra pestaña. Pasa el ID de la página actual como `activeId`. Para un capítulo que solo agrupa temas, proporciona sus `children` y omite `href`.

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

Con un layout estático de Lumen, `DocSidebar` registra automáticamente el inicializador para la página actual. Un índice personalizado puede usar el mismo comportamiento. Coloca su raíz **dentro** de un elemento desplazable `nav` o `aside`. Utiliza un título estable y un primer ID de elemento tanto en el servidor como en el cliente.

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

Lumen recopila un inicializador por documento. Respeta el foco del teclado, los destinos de fragmento dentro de la barra lateral y el desplazamiento manual del lector. El hook del servidor devuelve un objeto vacío cuando no hay un renderizador recopilador o cuando está deshabilitado. Con los scripts deshabilitados, el enlace actual sigue marcado y utilizable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="es" />

`<Accordion>` se basa en configuración: pasa un arreglo `items` (no existe un elemento hijo `<Accordion.Item>`). De apertura única por defecto; pasa `multiple` para permitir varios paneles abiertos:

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

Estructura de cada elemento: `{ id, title, subtitle?, content, icon?, disabled? }`. También se exporta un contenedor de conveniencia `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="es" />

El módulo `animate` exporta `AnimateBorder` —un `Box` con un borde degradado animado— y `MotionLazy`, un proveedor que carga de forma diferida las funcionalidades de framer-motion (no existe un contenedor genérico de entrada `<Animate type="fade-up">`):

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

Inserta un SVG en línea y aplica un color mediante máscara CSS (usa `currentColor` por defecto; pasa cualquier color CSS, por ejemplo un token del tema mediante `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Te permite teñir iconos sin tener que exportar copias por cada color.

### Panel de configuración — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="es" />

Panel lateral de configuración dentro de la aplicación (modo de tema, diseño, preajuste de color). Envuelve la aplicación en `<SettingsProvider>`, monta `<SettingsDrawer>` una sola vez y ábrelo mediante el hook `useSettingsDrawer`; no existe un único componente `<Settings>` con props `open`/`onClose`:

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

El estado está respaldado por el store de configuración de Prism (`useSettingsStore` de `@omnitron-dev/prism/state`), persistido en localStorage.

### Registro de cambios — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="es" />

Renderiza un flujo de cambios (no existe un único componente `<Changelog>`: compón un `<ChangelogTimeline>` con hijos `<ChangelogEntry>`):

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

## Accesibilidad en todo el catálogo {#accessibility--across-the-catalog}

Cada componente interactivo incluye:

- **Gestión del foco** — `useFocusTrap` en modales y paneles laterales, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) al cerrar.
- **Navegación por teclado** — soporte completo para menús, pestañas, asistentes paso a paso, paleta de comandos y visor lightbox.
- **Roles ARIA** — atributos `role` / `aria-*` correctos.
- **Texto para lectores de pantalla** — auxiliar de estilo `srOnly`, `SkipLink` y `announceToScreenReader` (`@omnitron-dev/prism/core`) para botones solo con icono e indicadores con estado.
- **Movimiento reducido** — las animaciones respetan `prefers-reduced-motion`.

Los botones, campos de entrada y selectores heredan la base de accesibilidad de MUI v9, que cumple de forma nativa con WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Cada componente de Prism expone su elemento DOM subyacente mediante la prop estándar `ref`. React 19 pasa `ref` directamente a través de las props: **no hay ningún contenedor `forwardRef`** que atravesar, y los puntos de llamada del consumidor tampoco necesitan `React.forwardRef`.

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

Los componentes que exponen un controlador imperativo adjuntan el tipo del controlador mediante un campo `ref?: Ref<HandleType>` en su interfaz de props: ergonomía idéntica en el punto de llamada y sin ceremonia de `useImperativeHandle` del lado del consumidor.

## Slot props de MUI v9 {#mui-v9-slot-props}

Para los componentes con slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …), Prism reexporta la API `slotProps` de MUI v9. Las formas heredadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` siguen funcionando por retrocompatibilidad, pero emiten una advertencia de obsolescencia en el modo de desarrollo de MUI v9; migra a `slotProps={{ input: { … } }}`, etc., a medida que modifiques cada consumidor.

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

La misma migración aplica a Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) y Autocomplete (`componentsProps` → `slotProps`).

## Importación de componentes {#per-component-subpaths}

Usa el barrel de componentes para los controles que aparecen a continuación. El [índice de paquetes](../../reference/api-index.mdx) enumera puntos de entrada dedicados para funcionalidades más grandes, como el mapa y el editor de investigación.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## También exportados {#also-exported}

Estos componentes se exportan desde `@omnitron-dev/prism/components` y no tenían entrada aquí. Se listan con sus firmas reales en lugar de ejemplos inventados; lo que faltaba era indicar que existen.

### Listas y diseño {#lists-and-layout}

| Componente | Firma | Qué es |
| ---------- | ----- | ------ |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista con ventana sobre `@tanstack/react-virtual`. Mide las filas a medida que se montan, por lo que **las alturas variables funcionan** y una fila puede expandirse sin romper el desplazamiento. `getKey` debe ser estable: es lo que sobrevive a un reordenamiento. Establece `maxHeight` cuando el padre no tiene altura acotada, por ejemplo, dentro de un Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envuelve cada hijo directo en una celda de cuadrícula |
| `ContentRoot` | `div` con estilos | El contenedor tipográfico en el que renderiza el renderizador de contenido |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegación de documentos](#doclayout) con un riel compacto opcional |

### Contenido {#content}

| Componente | Firma | Qué es |
| ---------- | ----- | ------ |
| `Markdown` | `{ children, className, … }` | Renderizador de Markdown utilizado por las páginas de contenido |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un emoji de un conjunto, sin cargar el conjunto de datos del selector |
| `FlagIcon` | `{ code, … }` | Bandera de país, tal como la usa `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recurre a un icono cuando la fuente falla |

### Retroalimentación y superposiciones {#feedback-and-overlays}

| Componente | Firma | Qué es |
| ---------- | ----- | ------ |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro del flujo en lugar de en el borde de la página. Para errores de formulario, consulta la política en [Formularios](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sin el proveedor, para una superficie que no tiene un `<PrismProvider>` por encima |
| `CustomPopover` | `{ … }` | El popover para el que está diseñado `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares superpuestos con un contador de desbordamiento |

### Gráficos {#charts}

| Componente | Firma | Qué es |
| ---------- | ----- | ------ |
| `ChartLegends` | `{ … }` | Filas de leyenda, utilizables por separado de un gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto con forma de gráfico |

### Internos de navegación {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` y `NavSectionMini` son la API de navegación y están documentados arriba. Las piezas a partir de las cuales se ensamblan —`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader`— se exportan para que un proyecto pueda construir una forma de navegación que los cuatro preajustes no cubran. Recurre a ellas solo en ese caso; los preajustes incluyen el comportamiento de accesibilidad.

### En otros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` y `MapCoverageLayer` tienen su propia página: [Mapas](./maps.md). Las entradas `Field.*` están en [Formularios](./forms.md).

## Documentos de investigación {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

`@omnitron-dev/prism/components/research` añade una ruta Markdown que preserva la fuente → documento tipado → React. Importa `@omnitron-dev/prism/components/research/styles.css` una vez. Admite GFM, anclas de encabezado Unicode estables, avisos, pestañas, KaTeX y diagramas Mermaid estrictos. `parseResearchMarkdown(source, documentId)` devuelve el árbol del documento, el esquema de encabezados y diagnósticos; los atributos de los nodos conservan las posiciones en la fuente.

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

Usa `$...$` / `$$...$$` para matemáticas, un bloque cercado `mermaid` para diagramas y un bloque cercado `prism` que contenga `{"type":"quantity","version":1,"props":{"value":3}}` para un widget registrado. `:::note`, `:::warning` y `:::tabs` con `:::tab{label="..."}` anidados usan sintaxis de directivas. Los widgets personalizados son componentes React ordinarios propiedad del host con validación explícita de props versionadas. La fuente no puede importar JavaScript, registrar componentes ni otorgar acceso. Los registros pertenecen a cada documento, no al estado global del proceso. `TipTapRenderer` también expone `nodeRenderers` e `inheritRegisteredNodes`; los registros globales existentes siguen siendo compatibles de forma predeterminada, mientras que `ResearchDocument` deshabilita la herencia.

El HTML sin procesar y las construcciones no compatibles permanecen inertes con diagnósticos de fuente. Los motores de diagramas no compatibles conservan su fuente; Pintora no se interpreta como Mermaid. TeX se ejecuta con la confianza deshabilitada y con límites de expansión y tamaño. La fuente de Mermaid no puede cambiar la configuración del renderizador; el SVG renderizado se sanea y se muestra como una imagen SVG aislada, preservando los estilos de diseño sin insertar CSS controlado por el documento en la página. Los elementos activos y los enlaces se eliminan; el límite de imagen del navegador deshabilita los scripts y los recursos externos. Los cambios de tema se serializan. Los diagramas se centran hasta su ancho natural y se reducen al 75 % en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores personalizados pueden reutilizar `diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` desde `@omnitron-dev/prism/components/doc-layout`. Pasa `sourceProfile="docusaurus"` al renderizar contenido que usa anclas de encabezado explícitas `{#id}` y enlaces de fragmento con espacio de nombres. Para el renderizado de mensajes no confiables o privados, `Markdown` desde `@omnitron-dev/prism/components/content-renderer` admite `embeddedMedia="text"` para mostrar descripciones de imágenes manteniendo los enlaces ordinarios clicables. Los límites de fuente/AST/bloque/borde acotan la entrada aceptada, **no el tiempo de ejecución**: Mermaid se ejecuta en el hilo principal del navegador. Los widgets propiedad del host deben cumplir de forma independiente las políticas de accesibilidad, recursos, red y permisos del host. Este renderizador proporciona presentación, no comprobación de demostraciones ni semántica de demostraciones específica del dominio. El host es propietario de la identidad de revisión inmutable, la verificación de resúmenes criptográficos, la autorización y la publicación. Los bloques desconocidos o con fallos conservan la fuente en lugar de hacerse pasar por una verificación exitosa.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Un editor científico orientado a bloques que usa Tiptap/ProseMirror y el mismo contrato de Markdown, matemáticas, diagramas y widgets que `ResearchDocument`.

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

`initialSource` es intencionadamente inicial, no una cadena controlada en cada pulsación de tecla. Reemplaza la `key` de React al cargar otra edición o al conciliar explícitamente un conflicto. `onChange` recibe una `ResearchSnapshot` inmutable síncrona (`format`, `blocks`, `getSource()`); una operación de guardado no espera una actualización con debounce. Persiste el Markdown devuelto, no el JSON interno de ProseMirror. El host es propietario de las revisiones, la autorización, las solicitudes de guardado, los conflictos y la colaboración.

| Prop | Propósito |
| ---- | --------- |
| `initialSource` | Markdown inicial. La fuente original se conserva para los bloques sin cambios. |
| `onChange` | Instantánea de transacción; conserva la última instantánea en una referencia para evitar volver a renderizar toda la aplicación. |
| `ref` | `getSnapshot()` y `focus()`. |
| `readOnly` | Bloquea tanto los controles como la superficie editable. |
| `maxSourceLength` | Límite de longitud de fuente en unidades de código UTF-16, acotado por el límite global del analizador de investigación. |
| `labels`, `previewLabels` | Controles del editor y etiquetas compartidas de vista previa científica. |
| `widgets` | Registro `ResearchWidgets` explícito y con ámbito definido. |
| `insertions` | Recetas de bloques adicionales `{ id, label, source, keywords? }` suministradas por el host. |
| `blockControls` | Muestra un margen contextual de bloque (`true` de forma predeterminada). Los comandos de teclado siguen disponibles cuando está oculto. |
| `className`, `sx` | Personalización de presentación compatible con el tema. |

Escribe `/` en un párrafo vacío para abrir la paleta de inserción. Los encabezados, las listas, las listas de tareas, el código, las ecuaciones en línea y las tablas GFM simples tienen estructura editable. Las ecuaciones de bloque, los diagramas, los widgets registrados y la sintaxis no compatible conservan la fuente como bloques atómicos con una vista previa científica y un diálogo de fuente. El margen contextual ofrece inserción y un menú de bloque en el bloque sobre el que se pasa el cursor o que está seleccionado. Arrastra el agarre para reordenar; usa el menú en dispositivos táctiles. Ctrl/Command + Alt + Arriba/Abajo mueve el bloque actual sin puntero. Las tres rutas comparten transacciones de ProseMirror basadas en identidad, rechazan identidades obsoletas y preservan el cursor dentro de un párrafo movido. Cada operación discreta de bloque es un paso de deshacer independiente, separado de la escritura adyacente. Las etiquetas `blockMenu` y `dragBlock` son localizables. Solo se monta un margen para el documento; el contenido científico no se copia en un segundo árbol DOM editable. Las ediciones de documento completo y de fuente de bloque son operaciones explícitas. Cambiar a `readOnly` cierra los diálogos de edición abiertos y bloquea los comandos de transacción. Los intervalos de tabla no compatibles y las operaciones fuera de presupuesto se rechazan, no se aplanan ni se truncan silenciosamente.

Los bloques intactos conservan los saltos de línea y la sintaxis originales. Los bloques compatibles editados se serializan con escape de Markdown. Esto **no** es una afirmación de preservación exacta de bytes después de cada edición: la transferencia HTML del portapapeles puede canonicalizar el Markdown ordinario. Se conservan los átomos de fórmula, la fuente científica opaca y el formato compatible. Los enlaces de estilo de referencia, las tablas alineadas y las construcciones desconocidas permanecen como bloques de fuente en lugar de aproximarse de forma destructiva. Los ID de bloque de sesión no son ID estables de publicación o cita; mantén la identidad de edición inmutable y los localizadores de fuente en el modelo de la aplicación.

Las vistas previas científicas se activan cerca del área de visualización. React no vuelve a renderizar el documento padre en cada transacción; la serialización de bloques sin cambios se almacena en caché por nodo inmutable de ProseMirror. La serialización y la validación estructural siguen teniendo costos proporcionales al documento, y las vistas de nodo de React tienen un costo. Mide la latencia de entrada del navegador por separado del análisis o la serialización; no se ofrece ninguna garantía de edición en tiempo constante ni de tamaño arbitrario del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

Una superficie configurable de React Flow para relaciones de conocimiento tipadas. El modelo de datos es independiente de las coordenadas de nodos de React Flow. Una relación es un nodo de primera clase con ocurrencias de entrada y salida ordenadas y con nombre; no se aplana en aristas por pares sin relación entre sí.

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

El componente no certifica la relación. El host determina si representa una cita, una hipótesis, una derivación u otra relación. Se conservan los participantes repetidos en distintos roles y se permiten los ciclos. La validación de entrada rechaza identidades duplicadas y referencias colgantes. Los ID de entidad y de relación tienen espacios de nombres independientes.

| Propiedad | Propósito |
| ---- | ------- |
| `data` | `KnowledgeGraphData` con entidades y relaciones. |
| `visibleBudget` | Máximo de nodos visibles de entidad + relación; valor predeterminado 300. |
| `labels` | Controles, instrucciones y diagnósticos localizados. |
| `onSelect` | Selección de entidad o relación, incluido el borrado de selección. |
| `layout` | Coordenadas proporcionadas por el host para una `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuales tras un arrastre; no es una mutación semántica del grafo. |
| `renderDetails` | Inspector del host para el objeto seleccionado. |
| `height` | Altura del mapa, 560px por defecto. |
| `edgeLabelGap` | Espacio mínimo en coordenadas del lienzo entre las etiquetas de rol medidas y los nodos; valor predeterminado 8. |
| `edgeLabelMaxWidth` | Ancho máximo de etiqueta antes del ajuste de línea, en unidades del lienzo; valor predeterminado 240. |
| `className`, `sx` | Integración de estilos y tema. |

El índice con búsqueda y el mapa comparten la selección. El control de expansión abre un espacio de trabajo accesible a pantalla completa cuyo diálogo toma su nombre accesible del título visible del grafo (`aria-labelledby`) conservando la selección y el diseño; Escape o Contraer cierran el diálogo y devuelven el foco del teclado al botón de expansión (`labels.title`, `labels.expand` y `labels.collapse` localizan estos controles). Los controles del índice accesibles por teclado y una vista de lista ofrecen alternativas a la navegación espacial. Una vecindad acotada admite una relación solo junto con todos sus extremos. La interfaz informa explícitamente sobre las relaciones omitidas. Un grafo grande comienza con un índice desde el cual el usuario elige una vecindad; una arista ausente en esa vista no significa una relación ausente. Pase únicamente datos autorizados: este presupuesto de presentación no es un control de acceso, un límite de almacenamiento ni un sustituto de la paginación del lado del servidor. La cuadrícula predeterminada es un diseño inicial determinista, no un ordenamiento causal. Use `entityNodeId` y `relationNodeId` al proporcionar coordenadas.

Las etiquetas de rol comparten una única capa de posicionamiento medido. Cada ocurrencia ordenada conserva su texto completo y su identidad, incluidos los participantes repetidos. Prism mide el cuadro de la etiqueta renderizada, ajusta las líneas de roles largos y coloca los cuadros libres de otras etiquetas y nodos. Las etiquetas desplazadas tienen una línea guía punteada hacia el punto medio de su propia ruta. El posicionamiento es determinista para la geometría medida; no afirma un diseño globalmente mínimo ni codifica prioridad semántica mediante la posición.

El componente recalcula el posicionamiento cuando cambian las rutas, el texto, las fuentes o las dimensiones de los nodos. El desplazamiento panorámico y el zoom transforman la misma geometría del mundo. El control de ajuste incluye las etiquetas fuera de los límites del nodo; las ediciones posteriores conservan la ventana gráfica del usuario. Todas las aristas admitidas permanecen montadas para que el recorte de la ventana gráfica no pueda descartar roles silenciosamente ni cambiar su posicionamiento. `visibleBudget` sigue limitando la proyección de incidencia admitida. Seleccione una línea para inspeccionar su relación y su lista completa de puertos ordenados; el índice con búsqueda sigue siendo una alternativa por teclado. Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` para gestionar la navegación por vecindades anidadas (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) conservando el foco.

### Elección de motores y alcance {#engine-choices-and-scope}

El editor científico extiende la pila existente de Tiptap/ProseMirror, evitando un segundo modelo de documento incompatible. BlockNote ofrece una experiencia de bloques lista para usar sobre ProseMirror; Lexical proporciona otro estado de editor y sistema de complementos; Slate/Plate, Milkdown, Editor.js y Quill ofrecen contratos de integración distintos. Ninguno es automáticamente más rápido para esta carga de trabajo. La vía elegida mantiene el diseño MUI propio del host de Prism, la preservación de Markdown y el renderizado científico bajo un mismo contrato. La [guía de rendimiento](https://tiptap.dev/docs/guides/performance) de Tiptap orientó las suscripciones a transacciones y el renderizado aislado de React.

React Flow se utiliza para diagramas de relaciones interactivos e inspeccionables. Su [guía de rendimiento](https://reactflow.dev/learn/advanced-use/performance) orienta los componentes de nodos estables, las proyecciones memorizadas y las vistas acotadas. Los renderizadores Canvas o WebGL como Cytoscape o Sigma siguen siendo opciones posibles a nivel de host para vistas generales agregadas tras medir la escala real. El componente actual no es un lienzo sin restricciones de millones de nodos ni un motor de razonamiento semántico. Ambos componentes admiten etiquetas, datos, políticas y registros de extensiones propiedad de la aplicación; ninguno requiere un backend de dominio concreto.

El editor de investigación de Prism es una interfaz implementada de forma independiente sobre el núcleo abierto de Tiptap/ProseMirror. No incluye la plantilla de pago Tiptap Notion. El estilo de interacción por bloques no es un formato de almacenamiento ni un modelo de demostración. La colaboración en tiempo real, las identidades duraderas de bloques, los borradores sin conexión, los comandos semánticos específicos del dominio y la verificación de pruebas requieren protocolos explícitos del host y no están implícitos en los controles de bloques. El conjunto de pruebas de aceptación en navegador cubre el arrastre real, el movimiento con teclado, los diseños oscuros estrechos, la accesibilidad y las instantáneas exactas de código fuente serializado. Una muestra independiente de escritura de 2000 bloques registra tiempos desde beforeinput hasta el fotograma de animación; son mediciones diagnósticas locales, no INP de campo ni una afirmación de ser el editor más rápido.

### Componentes exportados adicionales {#additional-exported-components}

| Componente / auxiliar | Punto de entrada | Propósito |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selector de emojis con búsqueda (conjunto de datos de ~80 kB gz; impórtelo mediante su subruta para mantenerlo limitado a la ruta) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra accesible de paginación por cursor opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservación del foco |
| `<Rail>` | `@omnitron-dev/prism/components` | Carril horizontal de elementos con ajuste por desplazamiento CSS, `itemWidth` adaptable y flechas de desplazamiento sensibles al puntero |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip de estado con cuenta regresiva adaptado a la configuración regional que pasa por `later` → `soon` → `urgent` → `overdue` con una descripción emergente `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Espacio de ubicación contraíble `tile`/`banner`/`compact` con estado de carga que preserva el diseño |
| `useAccordion` | `@omnitron-dev/prism/components` | Auxiliar de estado de acordeón controlado/no controlado |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Activador imperativo de límites de error y auxiliares de análisis de marcos de pila |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Complemento de spoilers en Markdown y auxiliares de conversión HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitivas y extensiones personalizables de barra de herramientas de TipTap |

## Importaciones opcionales de componentes {#opt-in-component-imports}

Console importa sus componentes mediante puntos de entrada dedicados del paquete. Cada entrada tiene tanto JavaScript como declaraciones en la compilación publicada, de modo que las aplicaciones pueden usar navegación, retroalimentación y tablas de datos sin cargar mapas ni editores de texto enriquecido.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Los siguientes grupos de componentes se pueden importar de forma independiente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (además de subrutas de hojas de estilos `*/styles.css` dedicadas para `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` y `research-editor`).

Use `@omnitron-dev/prism/core` para `PrismProvider` y sus hooks principales, `@omnitron-dev/prism/ui` para primitivas ligeras de MUI v9 y `PrismDatePicker`, `@omnitron-dev/prism/layouts` para composición de diseños, `@omnitron-dev/prism/state` para almacenes y `@omnitron-dev/prism/netron` para RPC y guardias de autenticación. El barril raíz sigue siendo compatible, pero las importaciones opcionales dan al consumidor un control más estricto de su grafo de dependencias.

## Véase también {#see-also}

- [Bloques](./blocks.md) — compuestos de página completa creados a partir de componentes
- [Diseños](./layouts.md) — componentes de estructura
- [Formularios](./forms.md) — `<Field>` + formularios basados en esquemas
- [Catálogo de hooks](./hooks-catalog.md) — los 55 hooks de React
- [Tema](./theme.md) — colores, tipografía y modo oscuro
