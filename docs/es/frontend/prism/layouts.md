---
sidebar_position: 4
id: "es/frontend/prism/layouts"
slug: "/es/docs/frontend/prism/layouts"
title: "Diseños"
description: "DashboardLayout, los tres diseños de autenticación y las primitivas centrales de diseño."
locale: "es"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "81d8c74ae0a92b2c"
---

# Diseños {#layouts}

Los diseños son componentes de estructura de página: gestionan el marco de la
interfaz (barra lateral, encabezado y pie de página) e insertan el contenido de
tus rutas (habitualmente un `<Outlet />` de react-router).

Todo reside bajo una **única** subruta, `@omnitron-dev/prism/layouts`.
**No** existen importaciones profundas `/layouts/dashboard`, `/layouts/auth` ni
`/layouts/core`: el mapa `exports` del paquete solo declara `./layouts`, por lo
que las importaciones profundas no se resolverán.

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| Exportación | Qué es |
| ----------- | ------ |
| `DashboardLayout` | Estructura completa de aplicación: barra lateral, barra superior o combinada + encabezado + contenido |
| `DashboardContent` | Contenedor de contenido con relleno para usar dentro del `<main>` del panel |
| `PanelLayout` / `SidebarToggle` | Navegación anidada con estado de contracción independiente y un control lateral compartido |
| `Sidenav` / `MobileSidenav` | La barra lateral de escritorio y móvil (renderizada por `DashboardLayout`) |
| `AuthCenteredLayout` | Estructura de autenticación con tarjeta centrada (inicio de sesión / registro / restablecimiento) |
| `AuthSplitLayout` | Estructura de autenticación en pantalla dividida (ilustración + formulario) |
| `AuthSimpleLayout` | Estructura mínima para autenticación, errores o mantenimiento |
| `LayoutProvider` | Proveedor de contexto que almacena la configuración de diseño y el estado de navegación |
| `LayoutSection` / `MainSection` | Primitivas estructurales para estructuras personalizadas |
| `HeaderSection` / `HeaderToolbar` | Encabezado fijo basado en espacios (slots) |
| `UserMenu` | Menú desplegable de cuenta activado por avatar para el `rightArea` del encabezado |
| `LayoutGlobalStyles` | Auxiliar de variables CSS globales de diseño (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` es un componente interno renderizado por `DashboardLayout` para los
modos `'topnav'` y `'combo'`, y no se exporta desde
`@omnitron-dev/prism/layouts`.)

**No** existe un único componente `<AuthLayout>` (solo los _tipos_
`AuthLayoutProps` / `AuthLayoutVariant`), y tampoco existe un `<CoreLayout>`: la
estructura mínima se compone con `LayoutSection` + `HeaderSection`, o bien
puedes recurrir a `AuthSimpleLayout`.

## Navegación secundaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un único `DashboardLayout` de aplicación y coloca `PanelLayout` en su
interior para contenidos de corpus, navegación de documentos, índices de grafos
o herramientas de administración. Cada panel puede contraerse de forma
independiente. El editor principal permanece montado cuando un panel se contrae
o cuando se abre su cajón móvil. Renderiza el panel como una función para
ofrecer una navegación compacta conservando el mismo componente y su estado. Un
nodo de React simple permanece montado pero oculto al contraerse. Los cajones
móviles conservan su contenido entre aperturas.

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` no requiere un enrutador. `navigationKey` cierra el cajón móvil
después de que el contenedor principal cambie la selección; las aplicaciones
basadas en rutas pueden pasar `useLocation().key`. No restablece la preferencia
de escritorio. Usa valores de `persistKey` distintos para la barra lateral de
la aplicación y para cada tipo de panel anidado.

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (obligatorio) | Contenido de la navegación secundaria |
| `title` | `string` | — (obligatorio) | Título del encabezado del panel y del cajón móvil |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (obligatorio) | Etiquetas accesibles para los controles |
| `children` | `ReactNode` | — (obligatorio) | Contenido principal del área de trabajo |
| `defaultCollapsed` | `boolean` | `false` | Estado inicial contraído en escritorio |
| `persistKey` | `string` | — | Clave opcional de persistencia en el almacén de configuración |
| `navigationKey` | `string \| number` | — | Cierra el cajón móvil cuando cambia |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Anchos del raíl expandido y compacto (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Anulación para superficies incrustadas, como un grafo |
| `layoutQuery` | `Breakpoint` | `'md'` | Punto de interrupción de escritorio para raíl persistente frente a cajón móvil |
| `offset` | `number` | `88` | Desplazamiento superior fijo (px) |
| `sx` | `SxProps<Theme>` | — | Estilos para el contenedor exterior |

`DocSidebar` admite `compact`, etiquetas completas de información emergente y
accesibilidad, identidad del destino activo y valores opcionales `shortLabel`
por elemento. Oculta los controles de búsqueda auxiliares en lugar de
desmontarlos cuando importe conservar el estado de su entrada. El panel y los
paneles anidados comparten `SidebarToggle` (`collapsed`,
`labels: { expand, collapse }`) y el componente `Scrollbar` con tema; el estilo
de las barras de desplazamiento también se aplica a las regiones anidadas con
desbordamiento mediante la línea base CSS de Prism. Con un puntero fino, los
indicadores de desplazamiento se muestran al pasar el cursor o al recibir el
foco del teclado dentro de la región sin alterar el diseño. La entrada táctil
mantiene visibles los controles nativos; el modo de colores forzados conserva los
colores y dimensiones nativos.

Utiliza controles nativos de MUI y el almacén de configuración compartido de
Prism, incluida su alternativa ante fallos de almacenamiento. El cuerpo del panel
puede volver a montarse al cruzar el punto de interrupción móvil; eleva los
borradores duraderos y el estado de búsqueda hacia la funcionalidad propietaria.

`DashboardLayout.labels` localiza la apertura/cierre de la navegación, la
contracción/expansión, la región principal (landmark) y el enlace para saltar al
contenido. `slotProps.main.id` y `className` se integran con el enfoque y la
navegación por fragmentos de la aplicación. Su cajón móvil se cierra al
producirse una navegación real del enrutador; los destinos contraídos conservan
los nombres accesibles y los valores `aria-current`. Un sitio web público y un
espacio de trabajo deben renderizar estructuras separadas, en lugar de colocar
la aplicación completa dentro de un contenedor de marketing acotado.

## `<DashboardLayout>` {#dashboardlayout}

Contenedor para consolas de administración u operación. Envuelve a sus hijos en un
[`LayoutProvider`](#layoutprovider) y renderiza un encabezado más una barra de navegación
lateral, una barra de navegación superior o ambas, según `initialConfig.navigationMenuType`
(`'sidenav'` de forma predeterminada).

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### Espacios de trabajo acotados {#bounded-workspaces}

Para terminales, editores y consolas de infraestructura, establezca `contentMode="workspace"`. El contenedor utiliza `100dvh`, mantiene su encabezado y pie de página dentro de la altura disponible y asigna a la región principal `minHeight: 0` y desbordamiento oculto. Los elementos hijos deben usar dimensionamiento flexible con `minHeight: 0` y `minWidth: 0`; coloque el desplazamiento en el panel al que corresponda. Para desplazar páginas comunes dentro del mismo contenedor, utilice `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. El modo predeterminado `document` conserva el desplazamiento normal de página para otras aplicaciones.

### Propiedades {#props}

| Propiedad | Tipo | Valor predeterminado | Notas |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Contenido de la página (su `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flujo de documento o un contenedor acotado al viewport cuyos paneles gestionan su propio desplazamiento |
| `navData` | `LayoutNavData` | — | Árbol de navegación: `LayoutNavSection[]` (véase más abajo) |
| `headerSlots` | `HeaderSlots` | — | Contenido del encabezado por ranura (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logotipo mostrado en la barra lateral de escritorio y dentro del encabezado del cajón móvil (pase `headerSlots.leftArea` para mostrar un logotipo en la barra de encabezado superior) |
| `compactLogo` | `ReactNode` | — | Logotipo compacto mostrado en carriles de navegación contraídos o mini |
| `labels` | `Partial<DashboardLabels>` | — | Etiquetas accesibles localizadas para los controles de navegación del contenedor |
| `footer` | `ReactNode` | — | Se renderiza en la parte inferior de la columna principal |
| `sidenavFooter` | `ReactNode` | — | Contenido de pie de página fijado dentro de la barra lateral |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punto de corte a partir del cual se muestra la barra lateral de escritorio y se oculta el cajón o botón de menú móvil |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuración inicial del diseño (tipo de navegación, variante de barra lateral, color de navegación, …) |
| `persistKey` | `string` | — | Cuando se establece, el estado contraído de la barra lateral persiste en `localStorage` bajo esta clave. Utilice una clave única por diseño (por ejemplo, `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` se reenvía a `HeaderSection`; `main` acepta `{ id, className, sx, disablePadding, maxWidth }` |

**No** existen propiedades `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. El encabezado se compone mediante
`headerSlots`, el logotipo se pasa a través de `logo` y la navegación usa `navData`.
Filtre previamente `navData` según la visibilidad por rol o permiso antes de pasarlo a
`DashboardLayout` (los elementos predeterminados de `Sidenav` / `Topnav` no evalúan
`allowedRoles` ni `allowedPermissions` automáticamente; véase
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="El botón del menú móvil es automático"}
Cuando hay una barra lateral activa, `DashboardLayout` inyecta un botón hamburguesa
`<IconButton>` en el área `leftArea` del encabezado por debajo de `layoutQuery` (este
alterna el cajón móvil). No necesita añadir uno manualmente:
cualquier elemento que pase en `headerSlots.leftArea` se renderiza **después** de él.
:::

### `LayoutNavData` {#layoutnavdata}

La navegación es una lista de **secciones**, cada una con un subencabezado opcional
y una lista de elementos:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

La barra lateral y la navegación superior resaltan la sección correspondiente a la ruta actual. Desde Prism 0.4.15, un enlace interno puede incluir un filtro o fragmento y seguir marcando su sección como activa. Por ejemplo, un enlace a `/projects/reports/apps?stack=dev` permanece resaltado en `/projects/reports/apps/dev/api`.

- La **coincidencia exacta** compara los segmentos de la ruta tras eliminar la consulta, el fragmento y la barra final.
- **`deepMatch`** también coincide con las rutas hijas de forma predeterminada. Utilice `deepMatch: false` en una vista general del espacio de trabajo para que, al abrir una sección hija, el resaltado se desplace hacia allí.
- **`selectionPrefix`** añade un prefijo literal para una URL alternativa. Una entrada en `/communities` puede usar `selectionPrefix: '/c/'` para mantenerse activa en `/c/opensource`. La barra final distingue este prefijo de `/calendar`.
- **`current`** (`'page' | 'location' | false`) permite que la selección resuelta por el enrutador anule la coincidencia de rutas integrada (y establezca `aria-current`) de manera uniforme en `Sidenav`, `MobileSidenav` y `Topnav`.
- **`LayoutNavSection.collapsible: true`** pliega las secciones inactivas con múltiples elementos que declaran un `subheader` en `Sidenav` y `MobileSidenav` (compartiendo el estado abierto en `LayoutContext`); la sección activa, las secciones de un solo elemento y el carril compacto de solo iconos permanecen expandidos.

`children`, `allowedRoles`, `allowedPermissions`, `badge` y `external` son
campos de metadatos a nivel de tipo en `LayoutNavItem` en `v0.4.46`: los renderizadores
integrados de elementos `Sidenav`, `MobileSidenav` y `Topnav` renderizan elementos planos y
**no** expanden `children`, no evalúan `allowedRoles`/`allowedPermissions` ni
renderizan atributos `badge`/`external` automáticamente. Filtre previamente `navData` según
los roles o permisos del usuario antes de pasarlo a `DashboardLayout`, o construya un
`Sidenav` personalizado con `renderNavItem` y `useNavActive(pathname).isNestedActive`
cuando necesite grupos anidados expandibles.

### Comportamiento {#behaviour}

- **Tipo de navegación** — `initialConfig.navigationMenuType` selecciona
  `'sidenav'` (predeterminado), `'topnav'` o `'combo'` (ambas). Sidenav y
  combo renderizan `Sidenav` + `MobileSidenav`; topnav y combo renderizan la
  barra `Topnav`.
- **Variantes de barra lateral** — `initialConfig.sidenavVariant` es `'default'`,
  `'mini'` o `'stacked'`; los anchos provienen de `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). En `v0.4.46`, `'stacked'` solo ajusta el ancho del cajón
  (no renderiza un carril secundario de dos columnas).
- **Diseño adaptable** — en `layoutQuery` o por encima, se muestra el `Sidenav` de
  escritorio y el contenido principal se desplaza según el ancho del cajón; por debajo, la
  barra lateral pasa a ser un cajón `MobileSidenav` alternado por el botón de menú
  inyectado en el encabezado. `MobileSidenav` resuelve los puntos de corte mediante
  `useTheme()` (funcionando tanto con un tema personalizado como con el tema MUI
  predeterminado), se cierra con `transitionDuration: 0` (liberando inmediatamente su
  trampa de enfoque modal y el bloqueo de desplazamiento del cuerpo) cuando el viewport
  se amplía hasta `layoutQuery` o `prefers-reduced-motion` está activo, y se cierra con
  normalidad al cambiar de ruta en dispositivos móviles.
- **Persistencia al contraer** — al alternar el estado contraído, este persiste en el
  almacén de configuración bajo `persistKey` (y se restaura al montar). Sin
  `persistKey`, el estado contraído solo se mantiene en memoria.
- **Accesibilidad** — renderiza un `SkipLink` hacia `#main-content`, una región
  `role="main"` y etiquetas ARIA para el encabezado y la navegación.

### `DashboardContent` {#dashboardcontent}

Envoltorio con relleno opcional para el contenido renderizado dentro del `<main>`
del panel (útil cuando no se pasa `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densidad del diseño {#layout-density}

La densidad es un ajuste del almacén de configuración de Prism, no una propiedad del
diseño; léala o escríbala con `useSettingsStore`:

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` es `'compact' | 'standard' | 'comfortable'`. Las tablas,
listas y formularios responden a ella mediante tokens de espaciado del tema.

## Diseños de autenticación {#auth-layouts}

Existen tres contenedores de autenticación. `AuthSplitLayout` y `AuthSimpleLayout` comparten un
encabezado con enlace de ayuda (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), mientras que
`AuthCenteredLayout` solo renderiza un logotipo opcional en una esquina y una tarjeta centrada.
Ninguno de ellos requiere un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulario centrado en una tarjeta sobre un degradado sutil; es el predeterminado para iniciar sesión,
registrarse, restablecer contraseña o verificar cuenta.

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Complemento: `AuthCenteredContent`, un envoltorio de tarjeta independiente
(`children`, `maxWidth = 420`, `sx`) para componer su propio contenedor centrado.

### `<AuthSplitLayout>` {#authsplitlayout}

Pantalla dividida: panel de ilustración de marca a la izquierda (oculto por debajo de `md`) y
formulario a la derecha. Incluye un enlace de ayuda integrado en el encabezado.

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

El panel de ilustración se oculta por debajo del punto de corte `md`; entonces el formulario
ocupa todo el ancho. Los complementos `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) y `AuthSplitContent`
(`children` / `maxWidth` / `sx`) permiten ensamblar una vista dividida personalizada.

### `<AuthSimpleLayout>` {#authsimplelayout}

Contenedor mínimo con solo un encabezado de enlace de ayuda: ideal para páginas de error (404 /
500), páginas de mantenimiento o formularios de autenticación compactos.

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Con `compact`, el contenido se centra en una columna de `448px`; de lo contrario,
llena un `<Container maxWidth={maxWidth}>`. Complemento:
`SimpleCompactContent` (`children` / `sx`) para usar únicamente el envoltorio compacto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta un `LayoutProvider` automáticamente. Úselo directamente
solo cuando construya un contenedor personalizado de estilo panel a partir de los
componentes primitivos y necesite acceder a la configuración del diseño y al estado de navegación.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` contiene: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` y `compactLayout`.

### Hooks {#hooks}

| Hook | Devuelve |
| ---- | ------- |
| `useLayoutContext()` | Contexto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Lanza una excepción fuera de un `LayoutProvider`. |
| `useLayoutConfig()` | Únicamente el `LayoutConfig` actual. |
| `useSidenavVisible()` | `true` para `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` para `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` para una ruta dada (pase `useLocation().pathname` de su enrutador). |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## Primitivas principales (estructuras personalizadas) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

Cuando ninguna de las estructuras predefinidas se adapta a lo que necesitas, puedes componer la tuya propia a partir de las primitivas principales. No existe un componente `<CoreLayout>`: `LayoutSection` actúa como el contenedor raíz, `HeaderSection` es el encabezado basado en ranuras y `MainSection` es un elemento `<main>` con relleno interno.

```tsx
import {
  LayoutSection,
  MainSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Se renderiza en la parte superior |
| `sidebarSection` | `ReactNode` | Renderiza una fila flex con barra lateral y contenido principal cuando está presente |
| `footerSection` | `ReactNode` | Se renderiza en la parte inferior de la columna principal |
| `children` | `ReactNode` | Contenido principal |
| `cssVars` | `Record<string, string \| number>` | Sobrescribe las variables CSS del diseño |
| `sx` | `SxProps<Theme>` | — |

`MainSection` solo recibe `children` y `sx` (una columna flex `<main>` con relleno interno).

### `HeaderSection` {#headersection}

Un componente `AppBar` fijo basado en ranuras con efecto de desenfoque y elevación al desplazarse. Se utiliza internamente en el diseño de panel y en los diseños de autenticación en formato dividido o sencillo; además, funciona de manera independiente.

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` por ranura + `container` + `toolbar` | — | Da estilo a cada ranura, al contenedor o a la barra de herramientas |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Desactiva la capa de fondo con desenfoque al desplazarse |
| `disableElevation` | `boolean` | `false` | Desactiva la sombra al desplazarse |
| `containerized` | `boolean` | `false` | Envuelve la barra de herramientas en un `Container` con ancho máximo |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ancho del contenedor cuando `containerized` está activo |
| `sx` | `SxProps<Theme>` | — | — |

El componente complementario `HeaderToolbar` (`children` / `sx`) es la barra de herramientas básica sin el contenedor `AppBar`.

### `UserMenu` {#usermenu}

Menú desplegable de cuenta activado por un avatar, diseñado para la zona `rightArea` del encabezado.

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obligatorio) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Cada `UserMenuItem` tiene la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinación de diseños en una misma aplicación {#mixing-layouts-in-one-app}

Los diseños son simplemente envoltorios para elementos de ruta; react-router 7 se encarga del resto. Al usar `AuthGuard` y `GuestGuard` desde `@omnitron-dev/prism/auth` (o `@omnitron-dev/prism/blocks`), pasa tu hook `useAuth`; si en su lugar importas los guardias conectados al contexto desde `@omnitron-dev/netron-react/auth`, `useAuth` se lee automáticamente desde `<AuthProvider>`:

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` es el envoltorio de `DashboardLayout` mostrado al inicio de esta página; renderiza `<Outlet />` para las rutas hijas coincidentes.)

## Véase también {#see-also}

- [Bloques](./blocks.md) — componentes compuestos que suelen colocarse dentro de los diseños
- [Catálogo de componentes](./components.md) — componentes utilizados en diseños personalizados
- [Tema](./theme.md) — tokens de densidad y espaciado
