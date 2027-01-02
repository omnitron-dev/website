---
sidebar_position: 2
id: "es/frontend/prism/components"
slug: "/es/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referencia por componente para los widgets en Prism."
locale: "es"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Catálogo de componentes {#components-catalog}

Elige una tarea, prueba el ejemplo y abre **Source code** para inspeccionar el TypeScript.
La referencia permanece disponible con JavaScript deshabilitado.

| Tarea | Ir a |
| --- | --- |
| Explicar un error o mostrar progreso | [Estado y retroalimentación](#status--feedback) |
| Ofrecer una recarga sin perder un borrador | [Avisos de actualización](#update-notices) |
| Presentar registros | [Visualización de datos](#data-display) |
| Moverse entre pantallas | [Navegación](#navigation) |
| Recopilar entrada | [Formularios](#input--form) |
| Organizar una página | [Utilidades de diseño](#layout--utility) o [diseños de página](./layouts.md) |
| Ensamblar un espacio de trabajo de documentos | [Diseño de documentos](#doclayout) o [espacios de trabajo de investigación](./research.md) |

Usa [bloques](./blocks.md) para secciones completas de pantalla.
Consulta las [importaciones](#per-component-subpaths) y el [comportamiento del teclado](#accessibility--across-the-catalog)
antes de integrar un componente.

## Estado y retroalimentación {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Esta muestra comienza en un estado válido. Selecciona **Show validation error** para inspeccionar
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Controla el icono y el color |
| `title` | `ReactNode` | — | Línea inicial en negrita |
| `onClose` | `() => void` | — | Callback de cierre (renderiza el botón de cierre solo cuando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Anulación (o `false` para ocultar) |
| `closable` | `boolean` | `false` | Muestra el botón de cierre (necesario para que `onClose` renderice un botón) |

**`<FormAlert>`** es la superficie canónica para errores de formulario **en línea** — toast/snackbar se reserva para eventos transitorios en segundo plano. Por defecto usa `severity="error"`; pasa el mensaje como **children** (no hay una prop `error`). Cuando `autoScroll` está habilitado, respeta `prefers-reduced-motion: reduce` (usando `behavior: 'instant'` en lugar de `'smooth'`). Combínalo con `react-hook-form`:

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
aplicación y renderiza su aviso sobre el enrutador. El lector pertenece a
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

El lector anterior solo compara IDs de compilación. Para mantenimiento, usa un
endpoint de estado confiable que autorice o finalice explícitamente la retención. Decide cómo
mostrar cada estado antes de habilitar una respuesta de bloqueo.

| Instantánea | Lo que ve el usuario | Cuándo cambia |
| --- | --- | --- |
| `current` | Ningún aviso | También es la instantánea inicial del servidor, antes de la primera lectura. |
| `scheduled` | Un anuncio no bloqueante | El `checkAt` opcional en milisegundos de época solicita otra lectura. Alcanzarlo no puede iniciar una retención. |
| `holding` | Un modal con un `title` obligatorio | Un estado verificado o `updates.hold(data)` después de un rechazo de mantenimiento autenticado. |
| `unconfirmed` | El aviso de bloqueo permanece abierto | Falló una lectura o se perdió la conectividad durante la retención. Ofrece `updates.refresh()`. |
| `available` / `load-error` | Un aviso no bloqueante con la acción que proporciones | Una compilación diferente o un error de precarga de Vite. Un error de recurso por sí solo no puede demostrar una actualización. |

`useUpdateMonitor` inicia y libera el observador junto con su componente.
Los intervalos predeterminados son 60 segundos normalmente y 5 segundos mientras está bloqueado.
Las lecturas agotan el tiempo de espera después de 5 segundos. Las pestañas ocultas o sin conexión dejan de sondear y
vuelven a comprobar al regresar. Una lectura fallida por sí sola no puede limpiar una retención. Mantén el
formulario montado detrás del modal. Las teclas Escape y los clics en el fondo no pueden cerrarlo. El monitor nunca recarga la pestaña ni reintenta una operación del usuario.
Para inicializar el monitor en un módulo de arranque temprano o en código neutral al servidor
sin importar React ni MUI, importa `createUpdateMonitor` (y sus tipos
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
desde `@omnitron-dev/prism/update-monitor` — exporta exactamente la misma fábrica
que `@omnitron-dev/prism/components/alert` mientras mantiene `useUpdateMonitor` y
`UpdateNotice` dentro del punto de entrada de UI.
Consulta cómo [Console maneja una ruta fallida](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` también exporta `<NotificationCenter>`, un
diálogo de notificaciones accesible por teclado utilizado por Console y los espacios de trabajo
de investigación colaborativa. Abrir el diálogo nunca marca los elementos como leídos automáticamente;
el host proporciona los elementos autorizados y paginados `items: NotificationCenterItem[]`,
`unreadCount`, el estado de filtro `unreadOnly`, `onOpenItem`, `onMarkRead` y los
callbacks opcionales `onMarkAllRead`.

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
host de snackbar automáticamente — envuelve tu aplicación con `<SnackbarProvider>` (desde
`@omnitron-dev/prism/components/snackbar` o `@omnitron-dev/prism`) antes
de llamar a `useSnackbar()`:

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
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` también expone los accesos directos `success` / `error` / `warning` /
`info` / `close`. Configura `defaultDuration`, `defaultPosition`
y `sx` en `<SnackbarProvider>` (`maxSnackbars` está declarado en el tipo de props
por compatibilidad pero se ignora en tiempo de ejecución: se renderiza como máximo un snackbar a la
vez, y cada `show()` reemplaza al actual).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="es" />

`<ConfirmDialog>` es un componente controlado — pasa `open` /
`onClose` / `onConfirm` (no hay un hook `useConfirmDialog`):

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

`onConfirm` puede ser asíncrono — pasa `loading` para mostrar un spinner
mientras se resuelve. Internamente `<ConfirmDialog>` protege tanto `onConfirm` como
`onClose` con una referencia síncrona `acting` para que los dobles clics rápidos o los
callbacks reentrantes se ignoren antes de que React aplique el estado deshabilitado, suprime las
repeticiones al mantener presionado `Enter` (`event.repeat`) en `DialogActions` y mueve el foco hacia
`[role="dialog"]` en `useLayoutEffect` cada vez que `open && loading` deshabilita un
botón de acción enfocado — o cuando `disabled` revoca la confirmación mientras **Confirm**
tiene el foco (dejando **Cancel** enfocado si **Cancel** tenía el foco) — para que el foco nunca
caiga en `document.body` (manteniendo `Escape` atrapado dentro del diálogo incluso ante
un rechazo inmediato o cambios de permisos a mitad de la revisión). También se exporta un preset `<DeleteDialog>`. Pasa
`mobileSheet` (por defecto `false`) en `<ConfirmDialog>` o `<DeleteDialog>` — o
aplica el helper exportado `mobileDialogSheetSx` desde
`@omnitron-dev/prism/components/confirm-dialog` en un `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` personalizado de MUI — para renderizar una hoja inferior
por debajo de `sm` (hasta `90dvh`, compatible con safe-area y `env(keyboard-inset-height)`,
con contenido desplazable y acciones con ajuste de línea) dejando sin cambios el escritorio, `fullScreen`
y `scroll="body"`.

Para revisiones operativas largas donde el título y los botones de decisión deben permanecer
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

Omite `onClose` mientras una revisión no pueda cerrarse de forma segura; el foco regresa al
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

Barra de carga a pantalla completa — el uso típico es el fallback de Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Pasa `portal` para renderizar a través de un portal, o anula el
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
`circular` / `rectangular`). Para marcadores compuestos usa las
exportaciones dedicadas `<CardSkeleton>` y `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="es" />

Tarjeta amigable de estado vacío. Úsala en toda lista que pueda estar vacía.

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
contenedor circular de color; `illustration` se renderiza tal cual.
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
manejadores de eventos — esos pasan por los manejadores globales de errores de window.
Omite `fallback` para usar la pantalla de error integrada (con detalles de pila
en modo desarrollo).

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
(No existe una única exportación `<Progress>` — elige el
componente específico.)

`CountdownRing` realiza una cuenta regresiva hasta una **fecha límite** (`Date` o cadena
ISO), no durante una duración: sobrevive a un remontaje y a una
pestaña en segundo plano, aspectos en los que un temporizador de duración falla.
`totalMs` es solo el denominador para la fracción rellena — omítelo
y el anillo comienza lleno. Cambia a `warningColor` por debajo de
`warningThresholdMs` y a `expiredColor` después de la fecha límite.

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
métrica estadística. Un bloque al que se le pasen `title` y `total` renderiza un encabezado con una
estadística vacía debajo, razón por la cual la combinación incorrecta no parece
rota a simple vista. En contenedores estrechos, `StatCard` utiliza una
container query en línea (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
cuando se proporciona `icon`): la columna de texto ajusta sus líneas limpiamente (`minWidth: 0`,
`overflowWrap: 'anywhere'`), los esqueletos de carga tienen un límite de `maxWidth: '100%'` y
el contenedor decorativo de `icon` (`aria-hidden="true"`) se oculta automáticamente por debajo de
`10rem`.

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título del encabezado de la tarjeta |
| `subheader` | `ReactNode` | — | Subtítulo del encabezado de la tarjeta |
| `headerAction` | `ReactNode` | — | Ranura superior derecha del encabezado |
| `actions` | `ReactNode` | — | Fila de acciones del pie |
| `disablePadding` | `boolean` | `false` | Elimina el relleno del contenido |

Card extiende el componente `Card` de MUI, por lo que las props de MUI (`onClick`, `elevation`,
`sx`, …) se propagan directamente. También se exportan `CardSection` y `StatCard`.
Las tarjetas suelen organizarse en un `<Grid>` — `<Card>`
por sí mismo no gestiona la disposición.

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
| ---- | ---- | -------------------- | ----- |
| `src` | `string` | — | URL de la imagen; recurre a las iniciales |
| `name` | `string` | — | Se usa para las iniciales + texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Punto indicador de estado |
| `badge` | `ReactNode` | — | Insignia en la esquina (p. ej., contador) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

El valor de respaldo es **determinista** — el mismo nombre siempre produce
el mismo color y las mismas iniciales, de modo que los usuarios son identificables visualmente
incluso sin fotografías.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="es" />

`<Badge>` envuelve a MUI Badge (use `badgeContent` / `variant="dot"`).
Para una superposición de conteo, el helper `<CountBadge>` (con `count` /
`max`) es más ergonómico; `<StatusDot>` renderiza un
punto de estado independiente:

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

La tabla de bajo nivel. Para la mayoría de las tablas de aplicación, prefiera
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (reexportado desde `components/admin-filters`),
que añaden filtrado, ordenación, paginación y acciones por fila.

`<Table>` se controla mediante configuración — pase `columns` + `data` (no es
una composición al estilo de MUI con `<TableRow>` / `<TableCell>`):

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

A partir de Prism 0.4.13, establezca `rowHeader: true` en la columna que identifica cada registro. Sus celdas se convierten en encabezados de fila nativos, de modo que un lector de pantalla puede identificar el registro mientras lee una medición en otra columna.
El componente también admite las props `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — que renderiza un
`<tbody>` etiquetado por grupo en la página actual con filas `data-group-header` no seleccionables,
omitidas por la navegación con teclas de flecha de `TableViewport` y excluidas de los
conteos de paginación, preservando los índices de página originales en los callbacks de fila)
y `loading` (consulte `TableProps`). Tanto `Table` como `AdminDataTable` utilizan un
`TableViewport` acotado y enfocable mediante teclado con un `scrollLabel` localizable.
La paginación permanece fuera de la región de desplazamiento y se adapta al ancho del contenedor
(ocultando el selector de filas por página cuando se omite `onRowsPerPageChange`,
deduplicando el tamaño de página activo y restableciendo el foco itinerante del menú de paginación
al reabrirlo);
`maxHeight` limita las filas. Las celdas de encabezado fijas utilizan una superficie de tema opaca.
Las filas con `onRowClick` aceptan `Enter` y `Space` sin repetición cuando la propia fila
tiene el foco (ignorando `event.repeat` al mantener pulsada la tecla); los eventos de teclado de
controles interactivos anidados (incluidos `[role="combobox"]` y `[role="option"]`)
conservan su comportamiento original.

Use `TableColumn.minWidth` o el `sx` de la tabla para mantener columnas legibles.
`AdminDataTable` acepta `minWidth` para la tabla y `ColumnDef.minWidth` para
columnas individuales. Para una tabla MUI compuesta, reutilice directamente el mismo viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenga la paginación fuera de `TableViewport`. Este proporciona la región de desplazamiento, no
los datos de las filas, la ordenación ni una segunda implementación de paginación.

Para comparaciones numéricas de rango compartido en las que los usuarios de lectores de pantalla y los
lectores videntes necesitan valores exactos junto a marcadores visuales, `@omnitron-dev/prism/components/table`
(también reexportado desde `@omnitron-dev/prism/components` y la raíz) exporta
`ComparisonScale` (con `ComparisonScaleProps` y `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` renderiza una `<table>` nativa con encabezados de fila, una pista
decorativa SVG de diagrama de puntos (`aria-hidden="true"`) y valores `<bdi>`. Cada fila utiliza
una de cuatro formas de marcador distintas (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` se renderiza al inicio del rango, `null` renderiza `missingLabel` (por defecto
`'—'`) sin marcador, y los límites inválidos, IDs duplicados, formas no admitidas o
valores fuera de rango lanzan `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (también
reexportado desde `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` y `@omnitron-dev/prism`) proporciona una
tabla administrativa con paginación en servidor, ordenación y selección, construida sobre
`TableViewport` con separación explícita del estado de lectura para que nunca se filtren
filas obsoletas ni totales prematuros entre cambios de consulta o autorización.

| Estado | Props | Comportamiento renderizado |
| --- | --- | --- |
| Primera lectura o cambio de ámbito | `loading={true}` (tiene prioridad sobre `refreshing`) | Establece `aria-busy="true"` en la tabla, renderiza una etiqueta `role="status"` (`loadingLabel`, por defecto `'Loading data…'`) fuera de la tabla ocupada, muestra filas esqueleto `aria-hidden` y oculta las filas anteriores, `loadError`, `renderExpanded`, `bulkActions` y `TablePagination` (suprimiendo totales prematuros `0–0 of 0`). |
| Actualización de la misma página autorizada | `refreshing={true}` con `data` confirmado (`loading={false}`) | Establece `aria-busy="true"`, anuncia `refreshingLabel` (por defecto `'Refreshing data…'`, con ajuste de línea limpio en viewports estrechos) fuera de la tabla, mantiene visibles en modo de solo lectura las filas y el rango actuales, deshabilita la ordenación, la selección, la navegación por teclado de `TableViewport` y la paginación (cerrando de inmediato cualquier menú portaleado de filas por página abierto mediante `<TablePagination key={busy ? 'pending' : 'ready'}>`), oculta `bulkActions` y el `loadError` parcial, establece `inert` en `<tbody>`, aparca el foco del teclado desde una fila con clave o una fila de detalle expandida con clave (`rowKey` o `row.id != null` / `data-keyed`, manteniendo las filas interactivas en `tabIndex={-1}` y prefijando las claves de fragmentos de grupo con `group:`) sobre `TableViewport` (`[role="region"]`) y restaura el foco a ese nodo exacto del DOM tras una actualización limpia (cancelando la restauración ante cambios de paginación/ordenación, interacción del usuario o ausencia de la fila), y bloquea eventos de puntero, clic, cambio, envío y activación por teclado desde **portales de React** dentro de celdas o filas expandidas (dejando activos `Tab` y `Escape` para el desplazamiento del foco y el cierre). |
| Actualización sin filas utilizables | `refreshing={true}` con `data={[]}` | Renderiza únicamente el estado `refreshingLabel` y esqueletos `aria-hidden`; oculta `emptyMessage`, `loadError`, la paginación y `Previous page`. |
| Consulta vacía confirmada | `data={[]}`, `total={0}`, `!loading && !refreshing`, sin `loadError` | Renderiza `<EmptyIcon />` y `emptyMessage` (`role="status"`), sin rango de paginación y con encabezados de ordenación simples no interactivos. |
| Página posterior vacía | `data={[]}`, `total > 0`, `!loading && !refreshing`, sin `loadError` | Anuncia `paginationLabels.emptyPage` (por defecto `'No rows on this page'`) y renderiza un botón enfocable `Previous page` (`paginationLabels.previousPage`) cuando `page > 0`, sin mostrar un rango engañoso. |
| Error de lectura | `loadError` no vacío, `!loading && !refreshing` | Con `data={[]}`: muestra `loadErrorLabels.empty` (`'Could not load this data'`) + detalle del error, suprime `emptyMessage` y la paginación, y mantiene habilitado `Previous page` cuando `page > 0`. Con `data.length > 0`: renderiza un banner de advertencia (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) sobre las filas existentes. |

`AdminDataTable` no mantiene ninguna caché interna de páginas anteriores. Pase `viewportRef`
(`Ref<HTMLDivElement>`) para referenciar la región de desplazamiento persistente `TableViewport`
(excluyendo la paginación) a través de los estados de carga, actualización, vacío y error —
por ejemplo, como un `fallbackFocusRef` de superposición cuando una fila de apertura abandona la
tabla mientras un panel de detalle está abierto. Dentro de un `TableViewport` desplazable
horizontalmente, los controles `:focus-visible` (`button`, `a[href]`,
`[role="button"]`) cuya caja o anillo de foco quede recortado en cualquiera de los bordes horizontales
se desplazan horizontalmente a la vista (`behavior: 'instant'`, tanto en LTR como en RTL)
sin desplazar la página ni mover el foco nuevamente (lo cual se omite durante la restauración programática
del foco tras una actualización). Su barra de herramientas de acciones masivas utiliza ajuste flex con
`marginInlineEnd: 'auto'` en el conteo seleccionado para que las acciones masivas se ajusten limpiamente en
LTR y RTL a `320px` y con un tamaño de texto del 200 % sin recortar los anillos de foco. Su
control de paginación oculta el selector de tamaño de página cuando se omite `onPageSizeChange`,
deduplica el `pageSize` activo, restablece el foco del menú al reabrirlo, cierra los menús de
tamaño de página abiertos si una lectura los interrumpe, aparca el foco de paginación iniciado por teclado
en `TableViewport` mientras `busy`/`loading` están activos y restaura el foco al
botón de paginación correspondiente una vez que llega la página solicitada (o al botón
**Previous page** de página vacía cuando una página posterior queda vacía). Active
`refreshing` **únicamente** cuando el usuario autenticado, los permisos, el espacio de trabajo,
los filtros, la ordenación y la página permanezcan sin cambios. Siempre que alguno de ellos cambie, limpie los
valores anteriores de `data`, `total`, `selectedKeys`, los menús de fila abiertos y `loadError`, establezca
`loading={true}` y descarte las respuestas tardías de solicitudes reemplazadas.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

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
(colores, líneas de cuadrícula, tooltips y fuentes). Úsalo siempre
en lugar de pasar opciones sin procesar de ApexCharts; esto mantiene
una apariencia coherente con el tema.

El punto de entrada independiente `components/chart` mantiene los gráficos fuera del
barril principal de componentes de la aplicación. La biblioteca de gráficos se carga de forma diferida. Las alturas numéricas reservan el
espacio del gráfico durante la carga; el envoltorio puede contraerse dentro de espacios de trabajo flex o grid.
Los tooltips y las leyendas heredan el tema activo, incluidos los prefijos
personalizados de variables CSS. `prefers-reduced-motion` desactiva las animaciones incluso si el código llamador las habilita.

Para series temporales operativas, utiliza líneas rectas, unidades explícitas y etiquetas de hora
local/UTC. `ChartSeries` acepta `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` y
`Array<{ x: string | number; y: [number, number] | null }>` (para intervalos de `rangeBar` y
`rangeArea`, mientras que `number[]` de nivel superior se mantiene numérico para gráficos circulares o de anillo). Usa `null` (`y: null`) para muestras faltantes; no las sustituyas por cero ni conectes
brechas largas. Proporciona un nombre accesible (`role="img"`, `aria-label`) y una alternativa
tabular cuando los valores exactos importen. Los controles de selección deben ser botones
ordinarios operables con teclado fuera de la imagen. `ChartLegends` ajusta las etiquetas largas en varias líneas.

Valores de `type` admitidos: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (No existe el tipo `column`; usa `bar`).

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="es" />

Las diapositivas se pasan como **children** (no como una prop de arreglo `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `children` | `ReactNode` (diapositivas) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="es" />

Controla el estado de apertura e índice con `useLightbox` y luego aplica
`getLightboxProps()` mediante spread sobre `<Lightbox>` (que recibe un arreglo
`slides`). No existe una prop `controller`:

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
contador y botones opcionales de descarga o para compartir.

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

Añade: contenedor con relación de aspecto mediante `ratio` (sin desplazamientos de diseño),
respaldo en caso de error (URL `fallbackSrc` o un ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, que se renderiza incluso cuando se muestra
`fallback` o cuando `src`/`srcSet` están vacíos),
carga diferida de forma predeterminada (desactívala con `disableLazy`) y un
`placeholder` de carga opcional. (`ratio` es el nombre de la prop, no
`aspectRatio`). Las actualizaciones de origen (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) avanzan una generación de renderizado interna que vuelve a montar el
`<img>` subyacente de forma síncrona e ignora los callbacks `onLoad`/`onError` obsoletos
de solicitudes reemplazadas, evitando destellos de píxeles antiguos en transiciones
rápidas `A → B → A`.

Para superficies interactivas de carga o cambio de avatares o banners, importa `<ImageAction>`
(junto con `Image` e `ImageWithDefault`) desde
`@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` envuelve `<Image>` en un único `ButtonBase` accesible con un
`CameraIcon` centrado (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); mantén cualquier acción de eliminación como
un botón hermano en lugar de anidar elementos interactivos en su interior.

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

Cada etiqueta tiene la forma `{ id, name, slug, postCount, … }`; la nube ajusta el tamaño de las
etiquetas de forma proporcional a `postCount`. `variant="list"` renderiza en su lugar una
lista clasificada. `onTagClick` recibe el objeto completo de la etiqueta.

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
| `heading` | `string` | — | Encabezado de página sobre las migas de pan |
| `activeLast` | `boolean` | `false` | Mantiene clicable el último elemento |
| `backHref` | `string` | — | Muestra una flecha de retroceso antes del encabezado |
| `action` | `ReactNode` | — | Espacio de acción en el lado derecho |
| `linkComponent` | `ElementType` | — | `Link` del enrutador para navegación en el cliente |

Pasa `linkComponent` (por ejemplo, `Link` de react-router) para mantener
los enlaces de las migas de pan en el lado del cliente. Asigna destinos reales a los elementos ancestros y deja la página actual sin `href`. La página actual se anuncia con `aria-current="page"`. Los enlaces de retroceso, de migas de pan y de desbordamiento contraído garantizan un tamaño mínimo de objetivo interactivo de `24 × 24` px. Este sitio incluye la corrección de Prism que mantiene ambos niveles legibles en el tema activo antes de la hidratación.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="es" />

Menú desplegable. Se combina con `<IconButton>` o cualquier disparador:

`<Menu>` se define por configuración: pasa `items` (un `MenuItemDef[]`) y
controla el estado de apertura y anclaje con el hook `useMenu`. No existen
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
También se exporta una variante `<ContextMenu>` para menús contextuales de clic derecho.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="es" />

Desplegable multicolumna para sitios con navegación profunda. Está
basado en configuración: pasa un arreglo `data` (no existe un componente hijo
`<MegaMenuColumn>`). Usa `MegaMenu` (automático) o las variantes explícitas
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
`<NavCardGrid>` ajusta las filas automáticamente según `minTileWidth` (no según un conteo fijo
de `columns`):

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

Constructor de navegación lateral. `<DashboardLayout>` lo usa
internamente y también puedes utilizarlo de forma independiente:

Se controla mediante una prop `data`: un arreglo de secciones, cada una con un
`subheader` opcional y un arreglo `items` (el estado activo se
deriva automáticamente del enrutador):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

Pasa elementos de íconos de React directamente, o pasa claves de íconos como cadenas junto con un mapa
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (sin
`render.navIcon`, las claves de cadena se renderizan como texto literal).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
son las variantes explícitas de disposición.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="es" />

Barra de carga en la parte superior de la página que se muestra durante las transiciones de ruta. Pásale
el `pathname` actual (y opcionalmente `search`) desde el
enrutador; se completa cuando estos cambian:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (100 ms por defecto) evita parpadeos en transiciones rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="es" />

`<Stepper>` se define por configuración: pasa un arreglo `steps` (no hay un
componente `<Step>` independiente):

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

Horizontal de forma predeterminada; pasa `orientation="vertical"` para un indicador de pasos
lateral. `StepperActions` + `useStepper` cubren el enlace de siguiente/anterior/reiniciar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="es" />

No existe un componente `<Tab>` separado. Puedes pasar un arreglo `tabs`
de `{ value, label, content }`, o bien componer hijos `<TabPanel>`:
`<Tabs>` construye la barra de pestañas a partir de `value` / `label` de cada panel
y renderiza el activo. `onChange`
recibe directamente el nuevo valor.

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

El hook `useTabs` gestiona el estado del valor activo por ti cuando lo
necesitas fuera del componente. Las sobrescrituras de tema `MuiTab` de Prism aplican un contorno interior
de foco de teclado (`outlineOffset: -4`) en `:focus-visible` /
`.Mui-focusVisible` para que los anillos de foco permanezcan sin recortes dentro de barras de pestañas desplazables
(`.MuiTabs-scroller`) en ambos bordes sin alterar las áreas de pulsación.

Las pestañas no controladas seleccionan un elemento habilitado. Si todos los elementos están deshabilitados, no hay ningún
panel activo. Las pestañas controladas cuyo `value` falta o está deshabilitado también dejan todos los
paneles en línea inactivos. Para una vista previa de solo lectura o una vista en espera de hidratación,
mantén la selección en el estado controlado de `value` y `onChange` mientras renderizas
el contenido inicial fuera de la barra de pestañas deshabilitada (o mediante un `panelId` externo);
al habilitar las pestañas se activará entonces esa selección. Pasa `panelId` en un `TabItem` para vincular una pestaña a un panel externo cuando
se omite `content`, y establece `compactBelow` (`Breakpoint | number`) para medir
el espacio flexible de la barra de pestañas (excluyendo `action`) mediante `ResizeObserver` y cambiar
a un `NativeSelect` por debajo del umbral; esto transfiere el foco limpiamente al cambiar de modo,
preserva la selección sin disparar `onChange` y cambia los roles de los paneles
a `role="region"` (las pestañas que se pueden cerrar siguen siendo pestañas en todos los anchos).

Para pestañas que se puedan cerrar individualmente, establece `closable: true` en cada elemento y proporciona
`onClose(value)`. El ícono de cierre forma parte de esa pestaña y **Delete** solicita
el cierre cuando la pestaña tiene el foco. Hacer clic en cerrar no selecciona una pestaña inactiva.
`closeDisabled` suspende el cierre mientras deja disponible la selección;
`closeLabel` proporciona un nombre accesible localizado. Las mismas opciones funcionan en
los hijos `TabPanel`. El cierre es una solicitud: quien llama es responsable de la confirmación y
la eliminación, además de la selección en modo controlado. El foco pasa a la siguiente pestaña
disponible tras la eliminación, o a la pestaña anterior al cerrar la última, únicamente si el
foco permaneció en la pestaña que se cierra o en `document.body`. Mover el foco a otro lugar
(o cancelar un cierre diferido) cancela la restauración pendiente del foco de la pestaña para que una
eliminación posterior nunca robe el foco. Cuando se eliminan todas las pestañas,
quien llama debe enfocar su control de creación u otra siguiente acción lógica.
De forma predeterminada, las pestañas siguen sin poder cerrarse.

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
con `<ScrollSpySection id="…">` y lee la sección visible en pantalla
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

Rastrea qué sección está visible mediante `activeId`. Se utiliza en páginas de
documentación.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="es" />

Desplaza la ventana de vuelta hacia arriba cada vez que cambia la ruta;
pasa el `pathname` actual desde el enrutador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Esto restablece el desplazamiento al navegar; no es un botón flotante para
«volver arriba». Para eso, consulta el hook `useBackToTop`).

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="es" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilizado multiplataforma para el desplazamiento nativo. En un puntero de precisión, el control deslizante es
transparente mientras está inactivo y aparece al pasar el cursor sobre el contenedor o al recibir foco de teclado en su interior.
Su visibilidad no modifica el tamaño del área de desplazamiento. La entrada táctil y el modo de colores forzados
mantienen visibles y detectables los controles nativos.

`autoHide` es `true` de forma predeterminada; establece `autoHide={false}` para un control deslizante persistente.
`hideScrollbar` sigue ocultando explícitamente la barra mientras conserva el desplazamiento.
La línea base CSS compartida otorga el mismo comportamiento a las regiones anidadas con desbordamiento.

## Entrada y formularios {#input--form}

### `Field` (espacio de nombres: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="es" />

`Field` es un **espacio de nombres** de entradas integradas con react-hook-form:
se usa `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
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

Cada campo de texto amplía las props de `TextField` de MUI además de:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Se asigna al campo de react-hook-form (obligatorio) |
| `rules` | `RegisterOptions` | Reglas de validación de react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Heredadas de `TextField` de MUI |

Cuando envuelves el formulario en [`<SchemaProvider>`](./forms.md), los mensajes
del esquema Zod fluyen hacia los campos (con soporte para i18n); `rules`
los sobrescribe por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="es" />

Un pequeño chip de estado/categoría (no una etiqueta `<label>` de formulario HTML). Usa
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
`soft` (predeterminada), `filled`, `outlined` e `inverted`. Las etiquetas soft de color
miden el contraste frente a su relleno translúcido compuesto sobre la superficie paper
del tema, en lugar de usar solo el color paper. Seleccionan un tono con al menos
4.5:1 de contraste para texto pequeño, usando la escala tonal extendida de Prism cuando
es necesario. Esto también gestiona los preajustes con roles tonales invertidos en modo oscuro. Las etiquetas
inverted usan su superficie blanca para la comparación.

Los colores permanecen vinculados a las variables CSS del tema y al prefijo personalizado. Las paletas
MUI simples sin un tono adecuado, o los colores de marca que solo puede resolver el
navegador, recurren al texto semántico. `sx` puede sobrescribir la presentación;
al cambiar el color de la superficie o del texto, comprueba el contraste resultante. Mantén un
estado escrito junto al color y usa tamaños de texto legibles dentro de visualizaciones
escaladas.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="es" />

Entrada de búsqueda con antirrebote (debounce) y botón para limpiar:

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
usuario deja de escribir (recibe la cadena sin procesar), lo que te ahorra
conectar `useDebounce` en cada punto de llamada. Incluye un botón para limpiar
integrado. `aria-label` da nombre a la entrada independientemente de su placeholder;
`clearTooltip` da nombre al botón para limpiar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="es" />

`<DateRangePicker>` es un diálogo controlado por el
hook `useDateRangePicker`: propaga el valor devuelto por el hook sobre él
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
`translations` para localizar el diálogo (incluyendo `loading`, `loadError` y
`retry` para el paquete bajo demanda `@mui/x-date-pickers` que se carga cuando el
diálogo se abre por primera vez: Escape y Cancelar permanecen habilitados durante la carga, Aplicar espera
hasta que los campos se carguen y validen, y un fallo de carga muestra un banner `role="alert"`
con un control Reintentar). También se exporta un `<DateRangeInput>` (el
formulario en línea de dos campos, que abre el diálogo con Enter o Espacio y sincroniza las actualizaciones externas de
`startDate`/`endDate` incluso mientras carga).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="es" />

Para entradas de «cuánto tiempo» (TTL, tiempos de espera). El valor es una duración
**en segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` recibe un `number | null` (segundos). Las cantidades personalizadas requieren un número
entero en `1..9999` (`/^\d+$/`); los borradores vacíos, cero, negativos, decimales, en notación científica o
fuera de rango permanecen inválidos sin emitir `onChange` — ni perder el foco
ni cambiar la unidad de tiempo reactiva un valor válido obsoleto. Los borradores inválidos renderizan un
mensaje visible `role="alert"` vinculado mediante `aria-describedby`, establecen la validez de restricción
nativa mediante `setCustomValidity` (bloqueando el envío del formulario al pulsar
`Enter`) y notifican a `onValidityChange?: (valid: boolean) => void` de forma síncrona
para que los formularios y diálogos padre puedan deshabilitar la confirmación mientras sea `false`. Las actualizaciones
reflejadas del padre mantienen editable el modo personalizado incluso cuando los segundos coinciden con un preajuste,
mientras que un cambio externo de `value` reemplaza el borrador sin redondear
valores no representables (por ejemplo, `1.5` horas muestra `1.5` e informa
`onValidityChange(false)` hasta que se corrija o se reemplace por un preajuste).

El selector de unidad usa el `Select` con restablecimiento de foco de Prism (de modo que al cancelar con
`Escape` y volver a abrir se restablece el foco móvil a la opción activa), el grupo de preajustes
lleva `aria-label={labels?.title ?? 'Duration'}`, y el ajuste flex basado en `rem`
mantiene los controles sin recorte a `320px` y 200 % de tamaño de texto. Pasa `labels`
(`DurationPickerLabels`) para localizar las leyendas de los preajustes (`presets`), las cadenas de
unidades personalizadas (`hours`, `days`, `weeks`, `months`), los nombres accesibles de los campos
(`amount`, `unit`) y el mensaje de validación (`invalidAmount`, valor predeterminado
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="es" />

Desplegable de países ISO 3166 con banderas y búsqueda. Es
**libre de activos** — el consumidor proporciona la lista `options` (y
opcionalmente un resolutor `getFlagSrc`); Prism no empaqueta datos de
países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

El valor / cambio corresponden al código ISO 3166-1 alfa-2 en minúsculas.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="es" />

Editor de texto enriquecido basado en TipTap y renderizador de solo lectura. La
prop `toolbar` acepta un **preajuste** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) o una configuración explícita
`{ items: [...] }` — no un arreglo simple:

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

Los cambios se entregan de forma síncrona en la transacción del editor; aplica debounce a la persistencia costosa o a las vistas previas en el host, no al borrador autoritativo.
Los elementos deshabilitados de la barra de herramientas reenvían `disabled` directamente a `ButtonBase` para que
los comandos no disponibles se omitan en la navegación con Tab y no puedan activarse;
`useToolbarState` evalúa `canUndo` y `canRedo` de forma independiente para que una pila de deshacer vacía
nunca deshabilite rehacer.

Para paquetes más pequeños cuando una ruta no necesita resaltado de sintaxis ni edición:

- Importa `Editor` desde `@omnitron-dev/prism/components/editor/plain` para los
  mismos preajustes de barra de herramientas y bloques de código editables planos (conservando el atributo de idioma del bloque de
  código) sin empaquetar las gramáticas de lowlight ni el selector de
  idioma.
- Importa `TipTapRenderer` y `registerTipTapNode` desde
  `@omnitron-dev/prism/components/tiptap-renderer` para visualización de solo lectura
  sin arrastrar dependencias del editor.

El formato de almacenamiento es el documento JSON de TipTap — portátil entre
edición/vista, indexable para búsqueda de texto completo y más seguro que HTML sin procesar.
(La exportación del renderizador es `TipTapRenderer` — fíjate en la T mayúscula.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="es" />

Usa el punto de entrada dedicado para mostrar documentos TipTap guardados, Markdown o HTML. Importa la hoja de estilos una vez en la entrada de la aplicación si el contenido incluye código resaltado. El renderizador selecciona el formato a partir del contenido que recibe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` y `routerLinkComponent` (pasa un
`Link` compatible con el enrutador para mantener los enlaces internos en el lado del cliente).

Al renderizar Markdown y HTML saneado sin gramáticas de resaltado de sintaxis,
importa `MarkdownView` (con `MarkdownProps`) desde
`@omnitron-dev/prism/components/markdown-view` — ejecuta `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizados y admite `embeddedMedia="text"`
y `math` opcional (cargando KaTeX de forma diferida junto con
`@omnitron-dev/prism/components/research/styles.css` para `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` y bloques cercados `math`/`latex`/`tex`, protegiendo al mismo tiempo
valores monetarios como `\$5` y copiando TeX limpio al portapapeles)
omitiendo `rehype-highlight` (`Markdown` en `content-renderer` envuelve
`MarkdownView` con resaltado de sintaxis y comparte la misma prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="es" />

Paleta de comandos estilo `Cmd+K`. Autogestiona el estado de apertura mediante
`triggerKey` (por defecto `'k'` + la tecla meta de la plataforma) — solo pasa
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
shortcut?, onSelect }`. Coincidencia aproximada por título + palabras clave; teclas de
flecha + Enter; Esc cierra. Pasa `open` / `onOpenChange` para
modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="es" />

Barra de herramientas de filtros sobre tablas de administración — tipos de filtro `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. El estado está centralizado: declara `filters` (un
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
superficies de tablas de administración (o importa solo `AdminDataTable` desde
`@omnitron-dev/prism/components/admin-filters/admin-data-table` y solo `StatusChip`
desde `@omnitron-dev/prism/components/admin-filters/status-chip` para mantener
la barra de herramientas de filtros completa y el barrel de iconos fuera de un chunk de ruta). Pasa
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) en
`AdminDataTable` para localizar las casillas de selección de fila y los anuncios de selección.
(No existe ninguna exportación `<AdminFilters>` ni ninguna función
integrada de guardar como vista.) Los controles se ajustan dentro de su ancho disponible. Un filtro `search`
crece para usar el espacio sobrante; los controles select y range se encogen antes de poder
desbordarse. Usa un campo de búsqueda con antirrebote por barra de herramientas — las ediciones pendientes con antirrebote
están vinculadas a su `searchKey`, de modo que cambiar de campo de búsqueda, recibir
actualizaciones externas de `values` o llamar a reset cancela las ediciones pendientes obsoletas
de inmediato, los envíos reflejados dejan intactas las pulsaciones más recientes y al dispararse combina
los últimos valores de filtros que no son de búsqueda sin reiniciar el temporizador de antirrebote en
renderizados de filtros no relacionados.

Los rangos de fechas almacenan `<key>From` y `<key>To`; los rangos numéricos almacenan `<key>Min` y
`<key>Max`. Actualizar un rango de fechas emite ambos extremos en un solo `onChange`, preservando
otros valores de filtro. Pasa `dateRangeTranslations` y
`dateRangePickerTranslations` en `<FilterToolbar>` para localizar las entradas `date-range`
y los popovers de calendario; un `placeholder` por filtro en una entrada `date-range`
sobrescribe el placeholder compartido de rango de fechas. Los chips de alternancia `boolean` exponen
`aria-pressed` y se ajustan limpiamente mediante `multilineChipSx` (`minHeight: '2rem'`),
mientras que los filtros `number-range` renderizan un `<fieldset>`/`<legend>` semántico con una
cuadrícula autoajustable de campos `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) que permanecen legibles a `320px` y 200 % de tamaño de texto. Un rango
parcial, incluido el cero numérico, cuenta como activo y se puede restablecer. `onReset` permite que
el host restaure sus propios valores predeterminados.

## Disposición y utilidades {#layout--utility}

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

Usa `width` para los anclajes izquierdo/derecho y `height` para los superior/inferior
(no existe una prop `size` preestablecida). Variantes mediante la prop `variant`:
- `temporary` (predeterminada) — se superpone, se cierra al hacer clic en el fondo
- `persistent` — desplaza el contenido
- `permanent` — siempre visible

Los drawers temporales establecen `aria-labelledby` automáticamente en el encabezado
`title` visible, a menos que proporciones `PaperProps['aria-label']` o
`PaperProps['aria-labelledby']`. Pasa `closeLabel` (por defecto `'Close drawer'`) para
localizar el botón de cierre de `44×44` del encabezado; además, `transitionDuration={0}` se
aplica automáticamente cuando `prefers-reduced-motion: reduce` está activo. Pasa
`returnFocusRef` y `fallbackFocusRef` (ya sea una única ref o un arreglo ordenado de refs
como `[viewportRef, searchRef]`) para delegar la restauración del foco al cerrar
a `useOverlayFocusReturn`, que comprueba la visibilidad frente a
`visualViewport`, los ancestros con desplazamiento que recortan y los hermanos superpuestos antes
de elegir el primer destino visible.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="es" />

Un contenedor de contenido de apilamiento vertical (`gap` de sección consistente,
`fill` opcional). **No** renderiza un encabezado de título/migas de pan —
compón `<Breadcrumbs>` + un encabezado encima de él, o usa una
disposición. Para migas de pan usa el componente independiente `<Breadcrumbs>`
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

Con una disposición estática de Lumen, `DocSidebar` registra el inicializador para
la página actual automáticamente. Un índice personalizado puede usar el mismo comportamiento.
Coloca su raíz **dentro** de un `nav` o `aside` desplazable. Usa un título
estable y un primer ID de elemento tanto en el servidor como en el cliente.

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
hook de servidor devuelve un objeto vacío sin un renderizador recopilador o cuando está
deshabilitado. Con los scripts deshabilitados, el enlace actual sigue marcado y utilizable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="es" />

`<Accordion>` está basado en configuración — pasa un arreglo `items` (no hay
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

Forma del elemento: `{ id, title, subtitle?, content, icon?, disabled? }`.
También se exporta un contenedor de conveniencia `<SimpleAccordion>`; asigna un
`id` y `aria-controls` deterministas basados en `useId()` en `AccordionSummary`,
manteniendo intacto cualquier `id` externo de enlace profundo entre SSR e hidratación.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="es" />

El módulo `animate` exporta `AnimateBorder` — un `Box` con un
borde degradado animado — y `MotionLazy`, un proveedor que
carga de forma diferida las funcionalidades de framer-motion (no existe un
contenedor de entrada genérico `<Animate type="fade-up">`):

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
`currentColor` por defecto — pasa cualquier color CSS, p. ej., un token de tema
mediante `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Te permite teñir iconos sin exportar copias para cada color.

### Panel lateral de configuración — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="es" />

Panel lateral de configuración en la aplicación (modo de tema, disposición, preajuste de color).
Envuelve la aplicación en `<SettingsProvider>`, monta `<SettingsDrawer>`
una vez y ábrelo mediante el hook `useSettingsDrawer` — no hay un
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
de `@omnitron-dev/prism/state`) — persistido en localStorage. Pasa `labels`
en `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) para localizar el encabezado del panel lateral
(vinculado a `aria-labelledby` del papel), los controles del panel y los nombres de los modos de tema.

### Registro de cambios — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="es" />

Renderiza un flujo de cambios (no existe un único componente `<Changelog>`
— compón un `<ChangelogTimeline>` con
hijos `<ChangelogEntry>`):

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

- **Gestión del foco** — `useFocusTrap` en modales/drawers,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) al cerrar.
- **Navegación por teclado** — completa para menús, pestañas,
  asistentes paso a paso, paleta de comandos y visor de imágenes.
- **Roles ARIA** — atributos `role` / `aria-*` correctos.
- **Texto para lectores de pantalla** — asistente de estilo `srOnly`, `SkipLink` y
  `announceToScreenReader` (`@omnitron-dev/prism/core`) para botones de solo icono
  e indicadores de estado.
- **Movimiento reducido** — las animaciones respetan `prefers-reduced-motion`.

Los botones / campos de entrada / selectores heredan la base de accesibilidad
de MUI v9, que cumple de forma nativa con WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Cada componente de prism expone su elemento DOM subyacente a través de
la prop estándar `ref`. React 19 enruta `ref` directamente a través de las props
— **no hay ningún contenedor `forwardRef`** que atravesar,
y los sitios de llamada del consumidor tampoco necesitan `React.forwardRef`.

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

Los componentes que exponen un controlador imperativo adjuntan el tipo del controlador
mediante un campo `ref?: Ref<HandleType>` en su interfaz de props
— ergonomía idéntica en el sitio de llamada, sin ceremonia de `useImperativeHandle`
en el lado del consumidor.

## Props de slots de MUI v9 {#mui-v9-slot-props}

Para los componentes que admiten slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism reexporta la API `slotProps` de MUI v9.
Las formas heredadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
siguen funcionando por compatibilidad hacia atrás, pero emiten una advertencia de
obsolescencia en el modo de desarrollo de MUI v9 — migra a `slotProps={{ input: { … } }}`,
etc., a medida que modifiques cada consumidor.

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

La misma migración se aplica a Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) y Autocomplete
(`componentsProps` → `slotProps`).

## Importaciones de componentes {#per-component-subpaths}

Usa el barrel de componentes para los controles siguientes. El [índice de paquetes](../../reference/api-index.mdx) enumera puntos de entrada dedicados para funcionalidades más grandes, como el mapa y el editor de investigación.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## También exportados {#also-exported}

Estos se exportan desde `@omnitron-dev/prism/components` y no tenían entrada
aquí. Se enumeran con sus firmas reales en lugar de ejemplos inventados — lo que
faltaba era indicar que existen.

### Listas y disposición {#lists-and-layout}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista con ventanas sobre `@tanstack/react-virtual`. Mide las filas a medida que se montan, por lo que **las alturas variables funcionan** y una fila puede expandirse sin romper el desplazamiento. Mantén `getKey` estable y pasa un nuevo arreglo `items` al reordenar para que las mediciones de fila en caché sobrevivan a los desplazamientos y a renderizados no relacionados del padre. Establece `maxHeight` cuando el padre no tiene altura acotada, p. ej., dentro de un Dialog (aplica `contain: 'content'` en lugar de `'strict'` para que los viewports de altura automática sigan siendo visibles). `onEndReached` mide la distancia real de desplazamiento frente a `loadMoreThreshold` y se dispara una vez por cada visita al umbral (y de nuevo cuando una cola añadida permanece dentro del rango) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envuelve cada hijo directo en una celda de cuadrícula |
| `ContentRoot` | `div` con estilos | El contenedor tipográfico dentro del cual pinta el renderizador de contenido |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegación de documentos](#doclayout) con un carril compacto opcional |

### Contenido {#content}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (en `@omnitron-dev/prism/components` y `content-renderer`) añade resaltado de sintaxis; `MarkdownView` se exporta **únicamente** desde `@omnitron-dev/prism/components/markdown-view` (no desde `@omnitron-dev/prism/components`) y renderiza Markdown + HTML saneado sin gramáticas de resaltado; ambos aceptan `math` para carga diferida de KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un emoji de un conjunto sin cargar el conjunto de datos del selector (subruta independiente `@omnitron-dev/prism/components/emoji`; el estado de fallo de SVG de Twemoji permanece aislado por glifo `native`) |
| `FlagIcon` | `{ code, … }` | Bandera de país, tal como la usa `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recurre a un icono cuando la fuente falla |

### Retroalimentación y superposiciones {#feedback-and-overlays}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro del flujo en lugar de en el borde de la página. Para errores de formulario consulta la política en [Formularios](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sin el proveedor — para una superficie que no tiene un `<PrismProvider>` encima |
| `CustomPopover` | `{ … }` | El popover para el que está construido `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares superpuestos con un contador de desbordamiento |

### Gráficos {#charts}

| Componente | Firma | Qué es |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Filas de leyenda, utilizables por separado de un gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto con forma de gráfico |

### Componentes internos de navegación {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` y `NavSectionMini`
son la API de navegación y están documentados arriba. Las partes a partir de las cuales se ensamblan
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — se
exportan para que un proyecto pueda construir una forma de navegación que los cuatro preajustes no
cubran. Recurre a ellas solo en ese caso; los preajustes incorporan el comportamiento
de accesibilidad.

### En otras páginas {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` y `MapCoverageLayer` tienen su propia
página: [Mapas](./maps.md). Los campos de entrada `Field.*` están en [Formularios](./forms.md).

## Documentos de investigación {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="es" />

`@omnitron-dev/prism/components/research` agrega una ruta Markdown → documento tipado → React que preserva el código fuente (y exporta el componente independiente `ResearchDiagram`, que admite `embeddedMedia?: 'inline' | 'text'` para aceptar diagramas de flujo estrictamente de solo texto antes de cargar Mermaid, manteniendo los motores que no son Mermaid como bloques de código fuente). Importa `@omnitron-dev/prism/components/research/styles.css` una sola vez. Es compatible con GFM, anclas de encabezados Unicode estables, advertencias, pestañas, KaTeX y diagramas Mermaid estrictos. `parseResearchMarkdown(source, documentId)` devuelve el árbol del documento, el esquema de encabezados y los diagnósticos; los atributos de los nodos conservan las posiciones en el origen.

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

Usa `$...$` / `$$...$$` para matemáticas, un bloque cercado `mermaid` para diagramas y un bloque cercado `prism` que contenga `{"type":"quantity","version":1,"props":{"value":3}}` para un widget registrado. `:::note`, `:::warning` y `:::tabs` con `:::tab{label="..."}` anidados utilizan sintaxis de directivas. Los widgets personalizados son componentes React ordinarios propiedad del host con validación explícita de props versionadas. El código fuente no puede importar JavaScript, registrar componentes ni otorgar acceso. Los registros pertenecen a cada documento, no al estado global del proceso. `TipTapRenderer` también expone `nodeRenderers` y `inheritRegisteredNodes`; los registros globales existentes siguen siendo compatibles de forma predeterminada, mientras que `ResearchDocument` deshabilita la herencia.

El HTML sin procesar y las construcciones no compatibles permanecen inertes con diagnósticos de origen. Los motores de diagramas no compatibles conservan su código fuente; Pintora no se interpreta como Mermaid. TeX se ejecuta con la confianza deshabilitada y con límites de expansión y tamaño. El código fuente de Mermaid no puede cambiar la configuración del renderizador; el SVG renderizado se sanea y se muestra como una imagen SVG aislada, conservando los estilos de diseño sin insertar CSS controlado por el documento en la página. Se eliminan los elementos activos y los enlaces; el límite de imagen del navegador deshabilita la ejecución de scripts y los recursos externos. Los cambios de tema se serializan. Los diagramas se centran hasta su ancho natural y se reducen al 75% en pantallas estrechas antes de desplazarse horizontalmente; los renderizadores personalizados pueden reutilizar `diagramMediaStyle(viewBox, fit)` y `useDiagramFontRevision(fontFamily)` desde `@omnitron-dev/prism/components/doc-layout`. Pasa `sourceProfile="docusaurus"` al renderizar contenido que utilice anclas de encabezado explícitas `{#id}`, enlaces de fragmentos con espacio de nombres y avisos al estilo de Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, avisos anidados con dos puntos adicionales, aperturas literales sin emparejar, bloques cercados intactos dentro de código/matemáticas/HTML sin procesar y avisos inmediatamente después de un comentario HTML completo o un `<div>` simple emparejado). Para el renderizado de mensajes no confiables o privados, `Markdown` de `@omnitron-dev/prism/components/content-renderer` y `MarkdownView` de `@omnitron-dev/prism/components/markdown-view` admiten `embeddedMedia="text"` para mostrar descripciones de imágenes manteniendo clicables los enlaces ordinarios. Los límites de código fuente/AST/bloques/aristas acotan la entrada aceptada, **no el tiempo de ejecución**: Mermaid se ejecuta en el hilo principal del navegador. Los widgets propiedad del host deben cumplir de forma independiente con las políticas de accesibilidad, recursos, red y permisos del host. Este renderizador proporciona presentación, no verificación de pruebas ni semántica de pruebas específica del dominio. El host es propietario de la identidad de revisión inmutable, la verificación de resúmenes criptográficos (digest), la autorización y la publicación. Los bloques desconocidos o con fallos conservan el código fuente en lugar de hacerse pasar por una verificación exitosa.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="es" />

Un editor científico orientado a bloques que utiliza Tiptap/ProseMirror y el mismo contrato de Markdown, matemáticas, diagramas y widgets que `ResearchDocument`.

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

`initialSource` es intencionalmente inicial, no una cadena controlada en cada pulsación de tecla. Reemplaza la `key` de React al cargar otra edición o al conciliar explícitamente un conflicto. `onChange` recibe un `ResearchSnapshot` síncrono e inmutable (`format`, `blocks`, `getSource()`); una operación de guardado no espera una actualización con debounce. Persiste el Markdown devuelto, no el JSON interno de ProseMirror. El host es propietario de las revisiones, la autorización, las solicitudes de guardado, los conflictos y la colaboración.

| Prop | Propósito |
| ---- | --------- |
| `initialSource` | Markdown inicial. Se conserva el código fuente original para los bloques sin cambios. |
| `onChange` | Instantánea de la transacción; conserva la última instantánea en una referencia (`ref`) para evitar volver a renderizar toda la aplicación. |
| `ref` | `getSnapshot()`, `focus()` y `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Bloquea tanto los controles como la superficie editable. |
| `maxSourceLength` | Límite de longitud del código fuente en unidades de código UTF-16, acotado por el límite global del analizador de investigación. |
| `labels`, `previewLabels` | Controles del editor y etiquetas compartidas de vista previa científica. |
| `widgets` | Registro `ResearchWidgets` explícito y con ámbito definido. |
| `insertions` | Recetas de bloques adicionales `{ id, label, source, keywords? }` suministradas por el host. |
| `blockControls` | Muestra un margen lateral contextual de bloques (por defecto `true`). Los comandos de teclado siguen disponibles cuando está oculto. |
| `className`, `sx` | Personalización de presentación compatible con el tema. |

Escribe `/` en un párrafo vacío para abrir la paleta de inserción. Los encabezados, las listas, las listas de tareas, el código, las ecuaciones en línea y las tablas GFM simples tienen una estructura editable. Las ecuaciones en bloque, los diagramas, los widgets registrados y la sintaxis no compatible conservan el código fuente como bloques atómicos con una vista previa científica y un diálogo de código fuente. El margen lateral contextual ofrece inserción y un menú de bloque en el bloque sobre el que pasa el cursor o que está seleccionado. Arrastra el controlador de agarre para reordenar; usa el menú en dispositivos táctiles. Ctrl/Command + Alt + Arriba/Abajo mueve el bloque actual sin necesidad de puntero. Las tres vías comparten transacciones de ProseMirror basadas en identidad, rechazan identidades obsoletas y conservan el cursor dentro de un párrafo movido. Cada operación discreta de bloque es un paso de deshacer independiente, separado de la escritura adyacente. Las etiquetas `blockMenu` y `dragBlock` son localizables. Solo se monta un margen lateral para el documento; el contenido científico no se copia en un segundo árbol DOM editable. Las ediciones del documento completo y del código fuente de bloques son operaciones explícitas. Cambiar a `readOnly` cierra los diálogos de edición abiertos y bloquea los comandos de transacción. Las combinaciones de celdas en tablas no compatibles y las operaciones que exceden el presupuesto se rechazan, no se aplanan ni truncan silenciosamente; si un filtro de ProseMirror rechaza una transacción de edición de documento, de código fuente de bloque o de enlace, el editor emite `source_rejected` y mantiene el diálogo abierto con la entrada del usuario intacta.

Los bloques intactos conservan los saltos de línea y la sintaxis originales. Los bloques compatibles editados se serializan con el escape de Markdown. Esto **no** pretende garantizar la preservación exacta de bytes después de cada edición: la transferencia del portapapeles HTML puede canonicalizar el Markdown ordinario. Se conservan los átomos de fórmula, el código fuente científico opaco y el formato compatible. Los enlaces de estilo de referencia, las tablas alineadas y las construcciones desconocidas permanecen como bloques de código fuente en lugar de aproximarse de forma destructiva. Los ID de bloque de sesión no son ID estables de publicación ni de citación; mantén la identidad de edición inmutable y los localizadores de origen en el modelo de la aplicación.

Las vistas previas científicas se activan cerca del área de visualización (viewport). React no vuelve a renderizar el documento padre en cada transacción; la serialización de los bloques sin cambios se almacena en caché por nodo inmutable de ProseMirror. La serialización y la validación estructural siguen teniendo costos proporcionales al documento, y las vistas de nodo de React tienen un costo. Mide la latencia de entrada del navegador por separado del análisis sintáctico o la serialización; no se ofrece ninguna garantía de edición en tiempo constante ni de tamaño arbitrario de documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="es" />

Una superficie configurable de React Flow para relaciones de conocimiento tipadas. El modelo de datos es independiente de las coordenadas de los nodos de React Flow. Una relación es un nodo de primera clase con ocurrencias de entrada y salida ordenadas y nombradas; no se aplana en aristas por pares no relacionadas.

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

El componente no certifica la relación. El host determina si representa una citación, una hipótesis, una derivación u otra relación. Se conservan los participantes repetidos en diferentes roles y se permiten los ciclos. La validación de entrada rechaza las identidades duplicadas y las referencias colgantes. Los ID de entidad y de relación tienen espacios de nombres independientes.

| Prop | Propósito |
| ---- | --------- |
| `data` | `KnowledgeGraphData` con entidades y relaciones. |
| `visibleBudget` | Número máximo de nodos de entidad + relación visibles; por defecto 300. |
| `labels` | Controles, instrucciones y diagnósticos localizados. |
| `onSelect` | Selección de entidad o relación, incluida la deselección. |
| `layout` | Coordenadas suministradas por el host para un `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuales después de arrastrar; no es una mutación semántica del grafo. |
| `renderDetails` | Inspector del host para el objeto seleccionado. |
| `height` | Altura del mapa, por defecto 560px. |
| `edgeLabelGap` | Separación mínima en el espacio del lienzo entre las etiquetas de rol medidas y los nodos; por defecto 8. |
| `edgeLabelMaxWidth` | Ancho máximo de la etiqueta antes del ajuste de línea, en unidades del lienzo; por defecto 240. |
| `className`, `sx` | Estilos e integración con el tema. |

El índice con capacidad de búsqueda y el mapa comparten la selección. El control de expandir abre un espacio de trabajo accesible a pantalla completa cuyo diálogo toma su nombre accesible del título visible del grafo (`aria-labelledby`), conservando la selección y el diseño; Escape o Contraer cierra el diálogo y restaura el foco del teclado en el botón de expandir (`labels.title`, `labels.expand` y `labels.collapse` localizan estos controles). Los controles del índice accesibles por teclado y una vista de lista proporcionan alternativas a la navegación espacial. Un vecindario acotado admite una relación solo junto con todos sus extremos. La interfaz de usuario informa explícitamente sobre las relaciones omitidas. Un grafo grande comienza con un índice a partir del cual el usuario elige un vecindario; una arista ausente en esa vista no significa una relación ausente. Pasa únicamente datos autorizados: este presupuesto de presentación no es un control de acceso, un límite de almacenamiento ni un sustituto de la paginación del lado del servidor. La cuadrícula predeterminada es un diseño inicial determinista, no un ordenamiento causal. Usa `entityNodeId` y `relationNodeId` al proporcionar coordenadas.

Las etiquetas de rol comparten una única capa de posicionamiento medido. Cada ocurrencia ordenada conserva su texto completo y su identidad, incluidos los participantes repetidos. Prism mide el cuadro de etiqueta renderizado, ajusta los roles largos y ubica los cuadros libres de otras etiquetas y nodos. Las etiquetas desplazadas tienen una línea guía punteada hasta el punto medio de su propia ruta. El posicionamiento es determinista para la geometría medida; no garantiza un diseño globalmente mínimo ni codifica prioridad semántica mediante la posición.

El componente recalcula el posicionamiento cuando cambian las rutas, el texto, las fuentes o las dimensiones de los nodos. El desplazamiento panorámico y el zoom transforman la misma geometría del mundo. El control de ajuste incluye las etiquetas fuera de los límites del nodo; las ediciones posteriores conservan el área de visualización del usuario. Todas las aristas admitidas permanecen montadas para que el recorte por área de visualización no pueda descartar roles silenciosamente ni cambiar su posicionamiento. `visibleBudget` sigue limitando la proyección de incidencia admitida. Selecciona una línea para inspeccionar su relación y su lista completa de puertos ordenados; el índice con capacidad de búsqueda sigue siendo una alternativa por teclado. Usa `useKnowledgeNavigation` desde `@omnitron-dev/prism/components/knowledge-graph` para gestionar la navegación anidada por vecindarios (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) conservando el foco.

### Elección de motores y alcance {#engine-choices-and-scope}

El editor científico amplía la pila existente de Tiptap/ProseMirror, evitando
un segundo modelo de documento incompatible. BlockNote proporciona una experiencia
de bloques lista para usar sobre ProseMirror; Lexical ofrece otro sistema de estado
de editor y complementos; Slate/Plate, Milkdown, Editor.js y Quill proponen distintos
contratos de integración. Ninguno es automáticamente más rápido para esta carga de
trabajo. La vía seleccionada mantiene el diseño MUI propio del host de Prism, la
preservación de Markdown y el renderizado científico bajo un único contrato. La
[guía de rendimiento](https://tiptap.dev/docs/guides/performance) de Tiptap orientó
las suscripciones a transacciones y el renderizado aislado en React.

React Flow se utiliza para diagramas interactivos de relaciones inspeccionables. Su
[guía de rendimiento](https://reactflow.dev/learn/advanced-use/performance)
orienta el uso de componentes de nodos estables, proyecciones memoizadas y vistas acotadas.
Los renderizadores Canvas o WebGL como Cytoscape o Sigma siguen siendo opciones válidas
a nivel de host para vistas agregadas tras medir la escala real. El componente actual
no es un lienzo sin restricciones para millones de nodos ni un motor de razonamiento
semántico. Ambos componentes admiten etiquetas, datos, políticas y registros de extensiones
propios de la aplicación; ninguno requiere un backend de dominio específico.

El editor de investigación de Prism es una interfaz implementada de forma independiente
sobre el núcleo abierto de Tiptap/ProseMirror. No incluye la plantilla de pago de Tiptap Notion.
El estilo de interacción por bloques no constituye un formato de almacenamiento ni un modelo de demostración.
La colaboración en tiempo real, las identidades de bloques duraderas, los borradores sin conexión, los comandos semánticos específicos del dominio
y la verificación de demostraciones requieren protocolos explícitos del host y no están implícitos en los
controles de bloque. La suite de aceptación en navegador cubre el arrastre real, el movimiento con teclado,
los diseños estrechos en modo oscuro, la accesibilidad y las instantáneas exactas de código fuente serializado.
Una muestra independiente de escritura de 2000 bloques registra tiempos desde beforeinput hasta el fotograma de animación;
se trata de mediciones diagnósticas locales, no de INP en campo ni de una afirmación de ser el editor más rápido.

### Componentes exportados adicionales {#additional-exported-components}

| Componente / auxiliar | Punto de entrada | Propósito |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selector de emojis con búsqueda (conjunto de datos de ~80 kB gz; impórtalo desde su subruta para mantenerlo limitado a la ruta) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderizador de un único glifo de emoji sin el catálogo de búsqueda del selector |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderizador saneado de Markdown + HTML sin gramáticas de resaltado de sintaxis (admite `math` para carga diferida de KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Imágenes con relación de aspecto y botones de acción accesibles para avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campos de formulario aislados para carga de archivos sin selectores de fecha/hora ni paquetes del editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Estilos reutilizables de hoja inferior móvil por debajo de `sm` para `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Auxiliar de estilos opcional para chips que ajusta etiquetas largas sin espacios manteniendo los iconos y controles de eliminación sin encoger |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Bloque independiente de diagramas Mermaid con lista blanca de diagramas de flujo de texto mediante `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Disposición de etiquetas de mapa sin solapamientos ordenada por prioridad alrededor de los controles de MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Visualización estructurada de TipTap de solo lectura sin dependencias del editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabla accesible de comparación numérica en rango compartido con formas SVG diferenciadas |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra accesible de paginación por cursor opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservación del foco |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Auxiliares independientes del servidor para el formato exacto de decimales y cantidades de monedas (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Fábrica de monitores de actualización independiente del servidor, sin React ni MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Carril horizontal de elementos con ajuste de desplazamiento CSS, `itemWidth` responsivo y flechas de desplazamiento sensibles al paso del puntero |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip de estado con cuenta atrás adaptada a la configuración regional que transita entre `later` → `soon` → `urgent` → `overdue` con un tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Espacio de ubicación plegable `tile`/`banner`/`compact` con estado de carga que preserva el diseño |
| `useAccordion` | `@omnitron-dev/prism/components` | Auxiliar de estado de acordeón controlado y no controlado |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Disparador imperativo de límites de error y auxiliares de análisis de marcos de pila |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Complemento de spoiler para Markdown y auxiliares de conversión entre HTML y Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitivas y extensiones personalizables de barra de herramientas para TipTap |

## Importaciones opcionales de componentes {#opt-in-component-imports}

Console importa sus componentes a través de puntos de entrada dedicados del paquete. Cada punto de entrada incluye tanto JavaScript como declaraciones de tipos en la compilación publicada, por lo que las aplicaciones pueden utilizar navegación, notificaciones y tablas de datos sin cargar mapas ni editores de texto enriquecido.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Los siguientes grupos de componentes se pueden importar de forma independiente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (además de las subrutas dedicadas de hojas de estilos `*/styles.css` para `content-renderer`, `knowledge-graph`, `map`, `research` y `research-editor`).

Utiliza `@omnitron-dev/prism/core` (o `@omnitron-dev/prism/core/ltr` para aplicaciones con dirección fija de izquierda a derecha sin `stylis-plugin-rtl`) para `PrismProvider` y sus hooks principales, `@omnitron-dev/prism/ui` para primitivas ligeras de MUI v9 y `PrismDatePicker`, `@omnitron-dev/prism/layouts` para la composición de diseños, `@omnitron-dev/prism/state` para almacenes de estado, `@omnitron-dev/prism/netron` para RPC y guardias de autenticación, y los módulos independientes del servidor `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` cuando se quieran evitar dependencias de interfaz de cliente. El archivo barril raíz sigue siendo compatible, pero las importaciones selectivas ofrecen al consumidor un control más estricto de su grafo de dependencias.

## Véase también {#see-also}

- [Bloques](./blocks.md) — composiciones de página completa construidas a partir de componentes
- [Diseños](./layouts.md) — componentes de estructura
- [Formularios](./forms.md) — `<Field>` + formularios basados en esquemas
- [Catálogo de hooks](./hooks-catalog.md) — los 55 hooks de React
- [Tema](./theme.md) — colores, tipografía, modo oscuro
