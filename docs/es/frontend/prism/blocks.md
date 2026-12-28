---
sidebar_position: 3
id: "es/frontend/prism/blocks"
slug: "/es/docs/frontend/prism/blocks"
title: "Bloques"
description: "Compuestos de página completa: inserta uno, rellena los slots y publica una pantalla."
locale: "es"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Bloques {#blocks}

Los bloques se sitúan un nivel por encima de los [layouts](./layouts.md) y los componentes.
Son compuestos de mayor nivel —formularios de autenticación con guards, un
panel de dashboard plegable, una tabla de datos completa— que insertas
en una ruta, conectas a tus callbacks de datos y publicas.

Importa `AuthBlock`, `DashboardBlock` y `DataGridBlock` desde `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formularios de autenticación + guards de ruta {#authblock}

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
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props comunes de los formularios {#common-form-props}

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Manejador de envío del formulario |
| `loading` | `boolean` | Deshabilita y muestra progreso. Opcional — ver más abajo |
| `disabled` | `boolean` | Deshabilita el formulario |
| `schema` | `z.ZodSchema` | Sobrescribe la validación Zod integrada |
| `labels` | sobrescritura de etiquetas por campo | Personalización de i18n / textos |
| `sx` | `SxProps<Theme>` | Estilos para el contenedor del formulario |
| `slotProps` | `{ wrapper, submitButton, textField }` | Sobrescritura de slots de MUI |

Los formularios usan react-hook-form + Zod internamente, por lo que obtienes validación
de correo electrónico y errores por campo sin configuración adicional.

**No tienes que pasar `loading` para evitar un doble envío.**
El formulario espera a tu `onSubmit` y recurre al propio `isSubmitting` de
react-hook-form, de modo que todos los controles quedan deshabilitados mientras la
promesa esté pendiente. Pasa `loading` cuando el *padre* gestione un estado
pendiente que el formulario no pueda ver; por ejemplo, una redirección tras iniciar sesión
en la que el botón deba permanecer deshabilitado después de resolverse `onSubmit`.

**Los mensajes de error de `onSubmit` se muestran sanitizados.** Si se produce un rechazo,
se captura y su mensaje se renderiza encima del formulario, salvo que parezca
información interna: un stack frame, un errno, un fragmento SQL, una
ruta de archivo o el valor de una credencial filtrada. Coincide por *valor*, así que
mensajes como "Password must contain at least 2 digits" y "Reset token expired"
llegan al usuario; `password=hunter2` y un JWT, no.

### Props por formulario {#per-form-props}

| Formulario | Prop | Notas |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Alimenta el esquema integrado |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Por defecto 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Segundos antes de rehabilitar el reenvío (por defecto 60) |

El reenvío está protegido contra un segundo clic mientras la primera solicitud
sigue abierta, de modo que un doble clic envía un código en lugar de dos, algo
fundamental en un endpoint con límite de tasa, donde el segundo intento es el que
bloquea al usuario fuera del flujo que está completando.

### Guards de ruta {#route-guards}

El bloque también exporta guards de ruta componibles (cada uno recibe un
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

Se exportan los helpers `hasRole` / `hasPermission` / `createConditionalRender`
para comprobaciones en línea.

## `<DashboardBlock>` — panel de contenido plegable {#dashboardblock--collapsible-content-panel}

Usa `DashboardBlock` para una sección con título que carga, falla o se pliega de forma independiente a sus vecinas. Proporciona el contenido y coloca los comandos secundarios en `actions`.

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
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | Texto de la cabecera |
| `icon` | `ReactNode` | Icono inicial de la cabecera |
| `actions` | `ReactNode` | Slot superior derecho de la cabecera |
| `children` | `ReactNode` | Cuerpo del panel |
| `footer` | `ReactNode` | Slot del pie |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Estilo visual |
| `loading` | `boolean` | Muestra el esqueleto de carga |
| `error` | `boolean` | Muestra el estado de error (`errorConfig`) |
| `collapsible` | `boolean` | Habilita los controles de plegado; por defecto `false` |
| `defaultCollapsed` | `boolean` | Estado inicial para un bloque no controlado |
| `mountOnEnter` | `boolean` | Monta en la primera expansión y conserva el estado en plegados posteriores |
| `slotProps.header.headingComponent` | `h1` a `h6` | Elige el nivel semántico del encabezado de forma independiente a su tamaño visual |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Estado controlado y cambios solicitados |

Desde Prism 0.4.13, el título y el chevron forman un único botón. Haz clic en cualquiera de ellos, toca la fila del encabezado o enfócala con Tab y pulsa Enter o Espacio. Luego Tab pasa a las acciones secundarias como **Refresh**, que mantienen el panel en su estado actual. Los lectores de pantalla anuncian el título y el estado expandido. La misma versión añade `mountOnEnter` y `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` y
`DashboardBlockFooter` se exportan para una composición totalmente personalizada,
y `useDashboardBlock` gestiona el estado de plegado y carga.

La capacidad y el estado están separados: sin `collapsible`, el bloque permanece
expandido, no renderiza botón de plegado e ignora las acciones de plegado del contexto, incluso
si se proporcionó un estado plegado. Las cabeceras personalizadas leen el mismo flag `collapsible`
desde `useDashboardBlockContext`. Un bloque habilitado pliega todo su
cuerpo, incluidos los estados de carga, error y vacío; su cabecera permanece disponible.

Usa `defaultCollapsed` para estado interno, o combina `collapsed` con
`onCollapseChange` para estado gestionado por el llamador. El callback informa los cambios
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

Las columnas son `GridColDef` estándar de MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, etc.
(No es un `ColumnDef` propio). La visibilidad de columnas se controla mediante
`columnVisibilityModel` / `onColumnVisibilityChange`, o mediante el selector
`columnVisibility` de la barra de herramientas. Los hijos personalizados de barra de herramientas o slots dentro de
`<DataGridBlock>` pueden leer el estado de la tabla mediante `useDataGridBlockContext()` de
`@omnitron-dev/prism/blocks`.

### Acciones por fila {#row-actions}

`rowActions` se renderiza en un menú por fila — cada acción lleva clave y recibe
la fila + el evento:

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
boolean`), `color` y `divider`. (No existe un campo `confirm`
integrado: abre tu propio `<ConfirmDialog>` desde `onClick`).

### Selección y operaciones masivas {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` informa el `GridRowSelectionModel` de MUI; controla
tu propia barra de acciones masivas a partir de esa selección.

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

### Datos en servidor — `useDataGridBlock` {#server-side-data--usedatagridblock}

Para paginación/ordenación/filtrado impulsados por el servidor, usa el
hook `useDataGridBlock`: pasa un `fetcher` y propaga su valor devuelto
sobre el bloque (modo de paginación en servidor):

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

La barra de herramientas aplica los términos de búsqueda separados por espacios a
`filterModel.quickFilterValues`. Las tablas en cliente filtran sus filas inmediatamente
después de la ventana de debounce. Las tablas en servidor pasan los mismos términos al fetcher,
con `quickFilterValue` disponible como texto unido. Reenvía el `signal` de la
solicitud a tu cliente HTTP para cancelar trabajo superado. La tabla muestra
solo la respuesta más reciente, incluso cuando el servidor completa una solicitud anterior
más tarde. Escape limpia la búsqueda. Pasa `toolbar={{ show: false }}` para omitirla.

El hook también devuelve `refresh()` y `reset()`. Para datos en el lado
del cliente, basta con pasar el array completo `rows` y usar el modo de
paginación predeterminado (`'client'`).

## Cuándo usar un bloque o componer los tuyos propios {#when-to-use-a-block-vs-compose-your-own}

| Elige un bloque cuando… | Compón componentes cuando… |
| ----------------------- | ------------------------ |
| La pantalla coincide con un patrón estándar | El diseño difiere de la plantilla |
| Quieres coherencia entre muchas pantallas similares | La pantalla es única |
| La velocidad de iteración importa más que el control | La precisión al píxel importa más que la velocidad |
| Estás construyendo interfaces de administración / operación | Estás construyendo una página de marketing / folleto |

Los bloques son composiciones de componentes públicos + hooks, por lo que
salirse de ellos es sencillo. Si `<DataGridBlock>` se te queda corto, baja a
MUI X `<DataGrid>` directamente (o `<FilterToolbar>` + `<Table>` de
Prism) sin cambiar el resto de tu página.

## Importaciones de subrutas {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Punto de entrada solo de guards {#guard-only-entry-point}

Usa `@omnitron-dev/prism/auth` cuando necesites guards sin dependencias de formularios ni de layout:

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

Este punto de entrada exporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` y sus tipos. Los guards son independientes del enrutador. Proporciona un hook de autenticación respaldado por la sesión de la aplicación y la política actual del servidor. `RoleBasedGuard` evalúa los permisos durante el renderizado, de modo que los hijos revocados no pueden aparecer en un renderizado obsoleto mientras un efecto actualiza el estado. Los guards de interfaz de usuario nunca sustituyen a la autorización del backend.

Omnitron usa este punto de entrada con [capacidades derivadas de RPC](../../omnitron/access.md), manteniendo la misma política de roles en Console y CLI.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — de qué están
  compuestos los bloques
- [Layouts](./layouts.md) — contenedores que alojan bloques
- [Formularios](./forms.md) — `<AuthBlock>` usa estas primitivas
