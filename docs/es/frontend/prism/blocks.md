---
sidebar_position: 3
id: "es/frontend/prism/blocks"
slug: "/es/docs/frontend/prism/blocks"
title: "Bloques"
description: "Compuestos de página completa: inserta uno, rellena los slots y publica una pantalla."
locale: "es"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Bloques {#blocks}

Los bloques se sitúan un nivel por encima de los [diseños](./layouts.md) y los componentes.
Son compuestos de mayor nivel —formularios de autenticación + guardias, un
panel de dashboard plegable, un data-grid completo— que colocas
en una ruta, conectas a tus callbacks de datos y publicas.

Importa `AuthBlock`, `DashboardBlock` y `DataGridBlock` desde `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularios de autenticación + guardias de ruta {#authblock}

`AuthBlock` es un **espacio de nombres** con formularios de autenticación listos para usar:
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (los mismos
componentes también se exportan de forma individual como `LoginForm`,
`RegisterForm`, etc.). No existe un único componente `<AuthBlock mode="…">`:
renderiza el formulario que necesites y conecta su `onSubmit`:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="es" />

### Los formularios {#the-forms}

| Miembro (espacio de nombres) | Exportación independiente | Payload de envío |
| ---------------------------- | ------------------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props comunes de los formularios {#common-form-props}

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Manejador de envío del formulario |
| `loading` | `boolean` | Deshabilita y muestra progreso. Opcional; consulta más abajo |
| `disabled` | `boolean` | Deshabilita el formulario |
| `schema` | `z.ZodSchema` | Sobrescribe la validación integrada de Zod |
| `labels` | sobrescritura de etiquetas por campo | i18n / personalización de textos |
| `sx` | `SxProps<Theme>` | Estilos para el envoltorio del formulario |
| `slotProps` | `{ wrapper, submitButton, textField }` | Sobrescrituras de slots de MUI |

Los formularios usan react-hook-form + Zod internamente, por lo que obtienes validación
de correo electrónico y errores por campo sin configuración adicional.

**No tienes que pasar `loading` para evitar un doble envío.**
El formulario espera a tu `onSubmit` y recurre al propio
`isSubmitting` de react-hook-form, de modo que cada control permanece deshabilitado mientras la
promesa esté pendiente. Pasa `loading` cuando el *padre* gestione un estado
pendiente que el formulario no pueda ver —por ejemplo, una redirección que se ejecuta tras iniciar sesión,
donde el botón debe seguir deshabilitado más allá de la resolución de
`onSubmit`.

**Los mensajes de error de `onSubmit` se muestran sanitizados.** Un rechazo
se captura y su mensaje se renderiza encima del formulario, a menos que parezca
algo interno: una traza de pila, un errno, un fragmento SQL, una
ruta de archivo o el valor de una credencial filtrada. Comprueba el *valor*, así que
"Password must contain at least 2 digits" y "Reset token expired"
llegan al usuario; `password=hunter2` y un JWT, no.

### Props por formulario {#per-form-props}

| Formulario | Prop | Notas |
| ---------- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` y `showForgotPassword` tienen `true` por defecto |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` tiene `false` por defecto; `requireTerms` tiene `true` por defecto |
| Register / ResetPassword | `minPasswordLength` | Alimenta el esquema integrado (por defecto `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Por defecto 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Segundos antes de que Reenviar vuelva a habilitarse (por defecto 60) |

El reenvío está protegido contra un segundo clic mientras la primera petición
sigue abierta, por lo que un doble clic envía un código en lugar de dos; algo
importante en un endpoint con límite de tasa, donde el segundo intento es lo que
bloquea al usuario fuera del flujo que está completando.

### Guardias de ruta {#route-guards}

El bloque también exporta guardias de ruta componibles (cada uno recibe un
hook `useAuth` para que puedas conectar tu propio almacén de autenticación):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

`AuthGuard` también acepta `loadingComponent` y `unauthenticatedComponent`;
`GuestGuard` acepta `loadingComponent`, `onAuthenticated` y
`authenticatedComponent`; y `RoleBasedGuard` acepta además
`permissionStrategy` (`'any' | 'all'`, por defecto `'all'`),
`requireEmailVerified` (por defecto `false`) y `onAccessDenied` (invocado con
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Los helpers `hasRole`, `hasPermission` y `createConditionalRender`
se exportan para comprobaciones en línea. `hasRole` y `hasPermission` fallan de forma segura (fail closed):
pasar un array requerido vacío (`[]`) siempre devuelve `false`.

## `<DashboardBlock>` — panel de contenido plegable {#dashboardblock--collapsible-content-panel}

Usa `DashboardBlock` para una sección con título que carga, falla o se pliega de forma independiente respecto a sus vecinas. Proporciona el contenido y coloca los comandos secundarios en `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="es" />

| Prop | Tipo | Propósito |
| ---- | ---- | --------- |
| `title` / `subtitle` | `string` | Texto de la cabecera |
| `icon` | `ReactNode` | Icono inicial de la cabecera |
| `actions` | `ReactNode` | Slot superior derecho de la cabecera |
| `children` | `ReactNode` | Cuerpo del panel |
| `footer` | `ReactNode` | Slot del pie |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Estilo visual |
| `loading` | `boolean` | Muestra el esqueleto de carga |
| `loadingConfig` | `LoadingConfig` | Sobrescrituras de esqueleto/cargador (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Muestra el estado de error (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configuración de UI de error (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Muestra el estado vacío (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configuración de UI vacía (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Sobrescrituras de textos (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Envuelve el cuerpo en un `<ErrorBoundary>` interno con reintento; por defecto `true` |
| `disablePadding` | `boolean` | Elimina el relleno del cuerpo; por defecto `false` |
| `footerDivider` | `boolean` | Renderiza un divisor sobre `footer`; por defecto `true` |
| `collapsible` | `boolean` | Habilita los controles de plegado; por defecto `false` |
| `defaultCollapsed` | `boolean` | Estado inicial para un bloque no controlado |
| `mountOnEnter` | `boolean` | Monta al expandir por primera vez y conserva el estado en plegados posteriores |
| `slotProps` | `{ header?, content?, footer? }` | Sobrescrituras de slots, incluido `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Estado controlado y cambios solicitados |
| `sx` | `SxProps<Theme>` | Estilos para el contenedor del bloque |

Desde Prism 0.4.13, el título y el chevrón forman un único botón. Haz clic en cualquiera de los dos, pulsa en la fila del encabezado o enfócalo con Tab y presiona Enter o Espacio. Tab pasa luego a las acciones secundarias como **Actualizar**, que mantienen el panel en su estado actual. Los lectores de pantalla anuncian el título y el estado expandido. La misma versión añade `mountOnEnter` y `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` y
`DashboardBlockFooter` se exportan para una composición totalmente personalizada,
y `useDashboardBlock` gestiona los estados de plegado, carga y error (incluidos
`actions.setLoading()`, `actions.setError()`, `actions.clearError()` y
`actions.reset()`). Ten en cuenta que `EmptyConfig` y `DashboardBlockLabels` se
exportan desde el módulo interno del componente en lugar de reexportarse desde el
barrel `@omnitron-dev/prism/blocks`.

La capacidad y el estado están separados: sin `collapsible`, el bloque permanece
expandido, no renderiza ningún botón de plegado e ignora las acciones de plegado del contexto, incluso
si se proporcionó un estado plegado. Las cabeceras personalizadas leen el mismo indicador
`collapsible` desde `useDashboardBlockContext`. Un bloque habilitado pliega su cuerpo
completo, incluidos los estados de carga, error y vacío; su cabecera sigue disponible.

Usa `defaultCollapsed` para el estado interno, o combina `collapsed` con
`onCollapseChange` para un estado gestionado por el llamador. El callback notifica los cambios
solicitados en ambos modos. El hook público proporciona props de estado, así que habilita la
capacidad explícitamente al propagarlas:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Los controles externos pueden usar `actions.expand()`, `actions.collapse()` y
`actions.toggleCollapse()` del hook para actualizar ese mismo estado controlado.

## `<DataGridBlock>` — tabla filtrable / ordenable / paginada {#datagridblock--filterable--sortable--paginated-table}

El bloque más utilizado. Envuelve **MUI X DataGrid** y añade una
barra de herramientas, acciones por fila, selección y estados de vacío/error detrás de
una única API de props. Las columnas son `GridColDef` de MUI y las filas se pasan
directamente mediante la prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <span>{fDate(p.value)}</span> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="es" />

### Columnas {#columns}

Las columnas son `GridColDef` estándar de MUI X: `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, etc.
(No un `ColumnDef` específico.) La visibilidad de columnas se controla mediante
`columnVisibilityModel` / `onColumnVisibilityChange`, o mediante el selector
`columnVisibility` de la barra de herramientas. Los hijos de barra de herramientas personalizada o de slots dentro de
`<DataGridBlock>` pueden leer el estado de la tabla mediante `useDataGridBlockContext()` desde
`@omnitron-dev/prism/blocks`.

### Acciones de fila {#row-actions}

Cuando hay 1 o 2 acciones visibles para una fila, `rowActions` se renderiza como
`IconButton`s en línea con `Tooltip`s; cuando hay 3 o más acciones visibles, se
agrupan en un menú desplegable por fila. Cada acción tiene clave y recibe la
fila y el evento de clic (usa `rowActionsWidth`, por defecto `80`, para ajustar el
ancho de la columna de acciones):

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

Las acciones admiten `disabled` / `hidden` (booleano o `(row) =>
boolean`), `color` y un `divider`. (No hay ningún campo `confirm` integrado:
abre tu propio `<ConfirmDialog>` desde `onClick`.)

### Selección y operaciones en lote {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` informa el `GridRowSelectionModel` de MUI; controla
tu propia barra de acciones en lote a partir de esa selección.

### Configuración de la barra de herramientas {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

Por defecto, todos los controles de la barra de herramientas (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` y
`disableRowSelectionOnClick` tienen el valor `true`, y `height` es `500` por defecto.
`export.excel`, `export.fileName` y `columnVisibility.defaultModel` están
declarados en `DataGridToolbarConfig` por compatibilidad futura, pero no están conectados
a MUI X `DataGrid` en `v0.4.43`; pasa `columnVisibilityModel` o `slotProps`
directamente en `<DataGridBlock>` cuando necesites opciones personalizadas de visibilidad inicial o exportación.
Entre las props adicionales de `<DataGridBlock>` se incluyen `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps` y los interruptores
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Datos del lado del servidor — `useDataGridBlock` {#server-side-data--usedatagridblock}

Para paginación, ordenación y filtrado controlados por el servidor, usa el hook `useDataGridBlock`:
pasa un `fetcher` y conecta el estado y los manejadores devueltos al bloque en
modo de paginación de servidor. **No** propagues `grid` directamente sobre `<DataGridBlock>`:
`grid.error` es `Error | null`, mientras que la prop `error` de `<DataGridBlock>` es un
`boolean` (conviértela con `error={!!grid.error}` y `errorMessage={grid.error?.message}`),
y `total`, `refresh` y `reset` no son props de `DataGridBlock`:

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

La barra de herramientas aplica términos de búsqueda separados por espacios a
`filterModel.quickFilterValues`. Las tablas de cliente filtran sus filas inmediatamente
después de la ventana de debounce. Las tablas de servidor pasan los mismos términos al fetcher,
con `quickFilterValue` disponible como texto unido. Reenvía el
`signal` de la petición a tu cliente HTTP para cancelar trabajo obsoleto. La tabla muestra
solo la última respuesta, incluso cuando el servidor completa una petición anterior
más tarde. Escape limpia la búsqueda. Pasa `toolbar={{ show: false }}` para omitirla.

El hook también acepta `initialSortModel`, `initialFilterModel`, `autoFetch`
(por defecto `true`) y `keepPreviousData` (por defecto `true`), y devuelve `error`
(`Error | null`), `refresh()` y `reset()`. Para datos del lado del cliente, simplemente pasa
el array completo `rows` y usa el modo de paginación por defecto (`'client'`).

## Cuándo usar un bloque frente a componer el tuyo propio {#when-to-use-a-block-vs-compose-your-own}

| Usa un bloque cuando… | Compón componentes cuando… |
| ----------------------- | ------------------------ |
| La pantalla sigue un patrón estándar | El diseño difiere de la plantilla |
| Buscas coherencia entre muchas pantallas similares | La pantalla es única |
| La velocidad de iteración importa más que el control | La precisión al píxel importa más que la velocidad |
| Estás construyendo interfaces de administración / operación | Estás construyendo una página de marketing / presentación |

Los bloques son composiciones de componentes públicos + hooks, por lo que
prescindir de ellos tiene un coste bajo. Si `<DataGridBlock>` se te queda corto,
pasa directamente a `<DataGrid>` de MUI X (o a `<FilterToolbar>` + `<Table>` de Prism)
sin cambiar el resto de tu página.

## Importaciones de subrutas {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punto de entrada solo de guardas {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` cuando necesites guardas sin formularios ni dependencias de diseño:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

El punto de entrada exporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` y sus tipos. Los guardas son independientes del enrutador. Proporciona un hook de autenticación respaldado por la sesión de la aplicación y la política actual del servidor. `RoleBasedGuard` evalúa los permisos durante el renderizado, de modo que los hijos revocados no pueden aparecer en un renderizado obsoleto mientras un efecto actualiza el estado. Los guardas de interfaz de usuario nunca reemplazan a la autorización del backend.

Omnitron utiliza este punto de entrada con [capacidades derivadas de RPC](../../omnitron/access.md), preservando la misma política de roles en Console y en la CLI.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — de qué se componen
  los bloques
- [Diseños](./layouts.md) — contenedores que alojan bloques
- [Formularios](./forms.md) — `<AuthBlock>` utiliza estas primitivas
