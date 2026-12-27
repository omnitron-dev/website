---
sidebar_position: 4
id: "es/frontend/prism/layouts"
slug: "/es/docs/frontend/prism/layouts"
title: "Diseños"
description: "DashboardLayout + los tres diseños de autenticación + las primitivas de diseño principales."
locale: "es"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Diseños {#layouts}

Los diseños (layouts) son componentes de estructura de página: controlan el marco de la aplicación (barra lateral, encabezado, pie de página) e insertan el contenido de tu ruta (por lo general, un `<Outlet />` de react-router).

Todo se encuentra bajo una **única** subruta, `@omnitron-dev/prism/layouts`.
**No** existen importaciones profundas como `/layouts/dashboard`, `/layouts/auth` ni `/layouts/core`: el mapa `exports` del paquete solo declara `./layouts`, por lo que las importaciones profundas no se resolverán.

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
| `DashboardLayout` | Estructura completa de la aplicación: barra lateral / barra superior / combinación + encabezado + contenido |
| `DashboardContent` | Envoltorio de contenido con relleno para usar dentro del `<main>` del panel |
| `PanelLayout` / `SidebarToggle` | Navegación anidada con estado de contracción independiente y un control de borde compartido |
| `Sidenav` / `MobileSidenav` | Barra lateral de escritorio / móvil (renderizada por `DashboardLayout`) |
| `AuthCenteredLayout` | Estructura de autenticación centrada en tarjeta (inicio de sesión / registro / restablecimiento) |
| `AuthSplitLayout` | Estructura de autenticación en pantalla dividida (ilustración + formulario) |
| `AuthSimpleLayout` | Estructura mínima de autenticación / error / mantenimiento |
| `LayoutProvider` | Proveedor de contexto que almacena la configuración del diseño y el estado de navegación |
| `LayoutSection` / `MainSection` | Primitivas estructurales para marcos personalizados |
| `HeaderSection` / `HeaderToolbar` | Encabezado fijo basado en slots |
| `UserMenu` | Menú desplegable de cuenta activado por avatar para el `rightArea` del encabezado |

**No** existe un único componente `<AuthLayout>` (solo un _tipo_ `AuthLayoutProps` / `AuthLayoutVariant`), y **no** existe `<CoreLayout>`: la estructura mínima se compone a partir de `LayoutSection` + `HeaderSection`, o puedes recurrir a `AuthSimpleLayout`.

## Navegación secundaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un `DashboardLayout` de aplicación y coloca `PanelLayout` en su interior para contenidos de corpus, navegación de documentos, índices de grafos o herramientas de administración. Cada panel puede contraerse de forma independiente. El editor principal permanece montado cuando un panel se contrae o se abre su cajón móvil. Renderiza el panel como una función para proporcionar una navegación compacta manteniendo el mismo componente y su estado. Un nodo de React normal permanece montado pero oculto cuando está contraído. Los cajones móviles conservan su cuerpo entre aperturas.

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

`PanelLayout` no requiere un enrutador. `navigationKey` cierra el cajón móvil después de que el host cambie la selección; las aplicaciones basadas en rutas pueden pasar `useLocation().key`. No restablece la preferencia de escritorio. Usa valores distintos de `persistKey` para la barra lateral de la aplicación y para cada tipo de panel anidado. El punto de quiebre predeterminado de escritorio es `md`, el ancho expandido es de 264 px y el desplazamiento fijo (`offset`) es de 88 px. El riel compacto tiene un ancho de 64 px. Su altura es idéntica en ambos modos: de forma predeterminada, `calc(100dvh - (offset + 24px))`. Sobrescribe `height` para superficies incrustadas como un grafo, y `collapsedWidth`, `layoutQuery`, `width`, `offset` y `sx` según sea necesario. `DocSidebar` admite `compact`, etiquetas completas de información emergente/accesibilidad, identidad del destino activo y valores opcionales de `shortLabel` para los elementos. Oculta los controles de búsqueda auxiliares en lugar de desmontarlos cuando importe conservar el estado de su entrada. El panel de control y los paneles anidados comparten `SidebarToggle` y el `Scrollbar` con tema aplicado; el estilo de la barra de desplazamiento también se aplica a regiones con desbordamiento anidadas mediante la línea base CSS de Prism. En un puntero fino, los indicadores de desplazamiento aparecen al pasar el cursor o al recibir foco de teclado dentro de la región sin alterar el diseño. La entrada táctil mantiene visibles los controles nativos; el modo de colores forzados conserva los colores y dimensiones nativos.

Utiliza controles nativos de MUI y el almacén de configuración compartido de Prism, incluido su respaldo ante fallos de almacenamiento. El cuerpo del panel puede volver a montarse al cruzar el punto de quiebre móvil; eleva los borradores persistentes y el estado de búsqueda hacia la funcionalidad propietaria.

`DashboardLayout.labels` localiza la apertura y el cierre de la navegación, la contracción/expansión, la región principal (`landmark`) y el enlace de salto. `slotProps.main.id` y `className` se integran con el foco y la navegación por fragmentos de la aplicación. Su cajón móvil se cierra con la navegación real del enrutador; los destinos contraídos conservan sus nombres accesibles y valores `aria-current`. Un sitio web público y un espacio de trabajo deben renderizar estructuras separadas, en lugar de colocar toda la aplicación dentro de un contenedor de marketing acotado.

## `<DashboardLayout>` {#dashboardlayout}

Estructura de consola de administración / operador. Envuelve a sus hijos en un [`LayoutProvider`](#layoutprovider) y renderiza un encabezado junto con una barra lateral (`sidenav`), una barra superior (`topnav`) o ambas, controlado mediante `initialConfig.navigationMenuType` (`'sidenav'` de forma predeterminada).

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

Para terminales, editores y consolas de infraestructura, establece `contentMode="workspace"`. La estructura utiliza `100dvh`, mantiene su encabezado y pie de página dentro de la altura disponible y asigna a la región principal `minHeight: 0` y desbordamiento oculto. Los hijos deben usar dimensionamiento flex con `minHeight: 0` y `minWidth: 0`; coloca el desplazamiento en el panel al que le corresponda. Para desplazar páginas comunes dentro de la misma estructura, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. El modo predeterminado `document` conserva el desplazamiento normal de página para el resto de aplicaciones.

### Propiedades {#props}

| Propiedad | Tipo | Predeterminado | Notas |
| --------- | ---- | -------------- | ----- |
| `children` | `ReactNode` | — | Contenido de la página (tu `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flujo de documento o una estructura acotada al viewport cuyos paneles gestionan su propio desplazamiento |
| `navData` | `LayoutNavData` | — | Árbol de navegación — `LayoutNavSection[]` (ver más abajo) |
| `headerSlots` | `HeaderSlots` | — | Contenido del encabezado por slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logotipo mostrado en la barra lateral (y como slot izquierdo del encabezado móvil) |
| `footer` | `ReactNode` | — | Renderizado en la parte inferior de la columna principal |
| `sidenavFooter` | `ReactNode` | — | Contenido de pie de página fijado dentro de la barra lateral |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punto de quiebre a partir del cual se muestra la barra lateral de escritorio y se ocultan el cajón móvil y el botón de menú |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuración inicial del diseño (tipo de navegación, variante de barra lateral, color de navegación, …) |
| `persistKey` | `string` | — | Cuando se establece, el estado contraído de la barra lateral persiste en `localStorage` bajo esta clave. Usa una clave única por diseño (p. ej. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` se reenvía a `HeaderSection`; `main` acepta `{ sx, disablePadding, maxWidth }` |

**No** existen las propiedades `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. El encabezado se compone mediante `headerSlots`; el logotipo pasa por `logo`; la navegación usa `navData`; y la visibilidad de cada elemento de navegación se expresa por elemento con `allowedRoles` / `allowedPermissions` (consulta [`LayoutNavItem`](#layoutnavitem)).

:::note{title="El botón de menú móvil es automático"}
Cuando hay una barra lateral activa, `DashboardLayout` inyecta un `<IconButton>` tipo hamburguesa en el `leftArea` del encabezado por debajo de `layoutQuery` (alterna el cajón móvil). No necesitas añadir uno manualmente: todo lo que pases en `headerSlots.leftArea` se renderiza **después** de él.
:::

### `LayoutNavData` {#layoutnavdata}

La navegación es una lista de **secciones**, cada una con un subencabezado opcional y una lista de elementos:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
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
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

La barra lateral y la navegación superior resaltan la sección correspondiente a la ruta actual (`pathname`). Desde Prism 0.4.15, un enlace interno puede incluir un filtro o fragmento y aun así marcar su sección como activa. Por ejemplo, un enlace a `/projects/reports/apps?stack=dev` permanece resaltado en `/projects/reports/apps/dev/api`.

- **Coincidencia exacta** compara los segmentos de ruta después de eliminar la consulta (`query`), el fragmento y la barra diagonal final.
- **`deepMatch`** también coincide con rutas hijas de forma predeterminada. Usa `deepMatch: false` en la vista general de un espacio de trabajo para que al abrir una sección hija el resaltado se mueva hacia ella.
- **`selectionPrefix`** añade un prefijo literal para una URL alternativa. Una entrada en `/communities` puede usar `selectionPrefix: '/c/'` para mantenerse activa en `/c/opensource`. La barra diagonal final distingue este prefijo de `/calendar`.

Los elementos con `children` se renderizan como grupos expandibles en línea; un elemento padre permanece resaltado cuando uno de sus descendientes está activo.

### Comportamiento {#behaviour}

- **Tipo de navegación** — `initialConfig.navigationMenuType` selecciona `'sidenav'` (predeterminado), `'topnav'` o `'combo'` (ambos). `sidenav` y `combo` renderizan `Sidenav` + `MobileSidenav`; `topnav` y `combo` renderizan la barra `Topnav`.
- **Variantes de barra lateral** — `initialConfig.sidenavVariant` es `'default'`, `'mini'` o `'stacked'`; los anchos provienen de `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsivo** — a partir de `layoutQuery` se muestra el `Sidenav` de escritorio y el contenido principal se desplaza según el ancho del cajón; por debajo, la barra lateral se convierte en un cajón `MobileSidenav` alternado por el botón de menú inyectado en el encabezado.
- **Persistencia de contracción** — alternar la contracción persiste en el almacén de configuración bajo `persistKey` (y se restaura al montar). Sin `persistKey`, la contracción solo vive en memoria.
- **Accesibilidad** — renderiza un `SkipLink` hacia `#main-content`, una región `role="main"` y etiquetas ARIA para el encabezado y la navegación.

### `DashboardContent` {#dashboardcontent}

Envoltorio opcional con relleno para contenido renderizado dentro del `<main>` del panel (útil cuando no pasas `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Propiedad | Tipo | Predeterminado |
| --------- | ---- | -------------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densidad del diseño {#layout-density}

La densidad es un ajuste en el almacén de configuración de Prism, no una propiedad del diseño; léela o escríbela con `useSettingsStore`:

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

`ComponentDensity` es `'compact' | 'standard' | 'comfortable'`. Las tablas, listas y formularios responden a este valor mediante los tokens de espaciado del tema.

## Diseños de autenticación {#auth-layouts}

Existen tres estructuras de autenticación. Comparten un patrón de encabezado con enlace de ayuda, pero difieren en cómo se enmarca el formulario. Ninguna requiere un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulario centrado en tarjeta sobre un degradado sutil: la opción predeterminada para inicio de sesión / registro / restablecimiento / verificación.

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

| Propiedad | Tipo | Predeterminado |
| --------- | ---- | -------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Complemento: `AuthCenteredContent` — un envoltorio de tarjeta independiente (`children`, `maxWidth = 420`, `sx`) para componer tu propia estructura centrada.

### `<AuthSplitLayout>` {#authsplitlayout}

Pantalla dividida: panel de ilustración con marca a la izquierda (oculto por debajo de `md`) y formulario a la derecha. Incluye un enlace de ayuda integrado en el encabezado.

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

| Propiedad | Tipo | Predeterminado |
| --------- | ---- | -------------- |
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

El panel de ilustración se oculta por debajo del punto de quiebre `md`; entonces el formulario ocupa todo el ancho. Los complementos `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) y `AuthSplitContent` (`children` / `maxWidth` / `sx`) te permiten ensamblar una pantalla dividida personalizada.

### `<AuthSimpleLayout>` {#authsimplelayout}

Estructura mínima con solo un encabezado con enlace de ayuda: ideal para páginas de error (404 / 500), páginas de mantenimiento o formularios de autenticación compactos.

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

| Propiedad | Tipo | Predeterminado |
| --------- | ---- | -------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Con `compact`, el contenido se centra en una columna de `448px`; de lo contrario, ocupa un `<Container maxWidth={maxWidth}>`. Complemento: `SimpleCompactContent` (`children` / `sx`) únicamente para el envoltorio compacto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta un `LayoutProvider` automáticamente. Úselo directamente
solo cuando construya una estructura personalizada de estilo panel de control a partir de las primitivas
y necesite acceso a la configuración de diseño y al estado de navegación.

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

| Hook | Valor devuelto |
| ---- | ------- |
| `useLayoutContext()` | Contexto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Lanza un error fuera de un `LayoutProvider`. |
| `useLayoutConfig()` | Solo la configuración `LayoutConfig` actual. |
| `useSidenavVisible()` | `true` para `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` para `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` para una ruta determinada (pase `useLocation().pathname` desde su enrutador). |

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

## Primitivas básicas (estructuras personalizadas) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="es" />

Cuando ninguna de las estructuras preconstruidas se ajuste a sus necesidades, componga la suya propia a partir de las
primitivas básicas. No existe un `<CoreLayout>`: `LayoutSection` es el contenedor
raíz, `HeaderSection` es el encabezado basado en slots y `MainSection` es un elemento
`<main>` con espaciado interno.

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

| Propiedad | Tipo | Notas |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Se renderiza en la parte superior |
| `sidebarSection` | `ReactNode` | Renderiza una fila flex de barra lateral y contenido principal cuando está presente |
| `footerSection` | `ReactNode` | Se renderiza en la parte inferior de la columna principal |
| `children` | `ReactNode` | Contenido principal |
| `cssVars` | `Record<string, string \| number>` | Sobrescribe las variables CSS del diseño |
| `sx` | `SxProps<Theme>` | — |

`MainSection` solo recibe `children` y `sx` (una columna flex `<main>` con espaciado interno).

### `HeaderSection` {#headersection}

Un `AppBar` fijo (*sticky*) basado en slots con efecto de desenfoque y elevación al desplazarse. Se utiliza
internamente en los diseños de panel de control y de autenticación dividido/simple; también puede usarse
de forma independiente.

| Propiedad | Tipo | Valor predeterminado | Notas |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` por slot + `container` | — | Aplica estilos a cada slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Deshabilita la capa de fondo con desenfoque al desplazarse |
| `disableElevation` | `boolean` | `false` | Deshabilita la sombra al desplazarse |
| `containerized` | `boolean` | `false` | Envuelve la barra de herramientas en un `Container` de ancho máximo |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ancho del contenedor cuando `containerized` está habilitado |
| `sx` | `SxProps<Theme>` | — | — |

El componente complementario `HeaderToolbar` (`children` / `sx`) es la barra de herramientas base
sin el envoltorio `AppBar`.

### `UserMenu` {#usermenu}

Menú desplegable de cuenta activado mediante avatar, diseñado para el área `rightArea` del encabezado.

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

| Propiedad | Tipo | Valor predeterminado |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obligatorio) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Cada `UserMenuItem` tiene la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinación de diseños en una misma aplicación {#mixing-layouts-in-one-app}

Los diseños son simplemente envoltorios de elementos de ruta; react-router 7 se encarga del resto:

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` es el envoltorio de `DashboardLayout` que se muestra al principio de
esta página; renderiza `<Outlet />` para las rutas secundarias coincidentes.)

## Véase también {#see-also}

- [Bloques](./blocks.md) — componentes compuestos que suelen ubicarse dentro de los diseños
- [Catálogo de componentes](./components.md) — componentes utilizados en diseños personalizados
- [Tema](./theme.md) — tokens de densidad y espaciado
