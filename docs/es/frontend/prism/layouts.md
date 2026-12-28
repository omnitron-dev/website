---
sidebar_position: 4
id: "es/frontend/prism/layouts"
slug: "/es/docs/frontend/prism/layouts"
title: "Diseños"
description: "DashboardLayout + los tres diseños de autenticación + las primitivas principales de diseño."
locale: "es"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Diseños {#layouts}

Los diseños son componentes de estructura de página: gestionan el marco de la interfaz (barra lateral, cabecera, pie de página) e insertan el contenido de tus rutas (normalmente un `<Outlet />` de react-router).

Todo reside bajo una **única** subruta, `@omnitron-dev/prism/layouts`. **No** existen importaciones profundas `/layouts/dashboard`, `/layouts/auth` ni `/layouts/core`: el mapa `exports` del paquete solo declara `./layouts`, por lo que las importaciones profundas no se resolverán.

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
| `DashboardLayout` | Estructura completa de aplicación: barra lateral / barra superior / combinación + cabecera + contenido |
| `DashboardContent` | Contenedor con relleno para usar dentro del `<main>` del panel |
| `PanelLayout` / `SidebarToggle` | Navegación anidada con estado de colapso independiente y un control de borde compartido |
| `Sidenav` / `MobileSidenav` | Barra lateral de escritorio / móvil (renderizada por `DashboardLayout`) |
| `AuthCenteredLayout` | Estructura de autenticación centrada en tarjeta (inicio de sesión / registro / restablecimiento) |
| `AuthSplitLayout` | Estructura de autenticación de pantalla dividida (ilustración + formulario) |
| `AuthSimpleLayout` | Estructura minimalista de autenticación / error / mantenimiento |
| `LayoutProvider` | Proveedor de contexto que mantiene la configuración del diseño + el estado de navegación |
| `LayoutSection` / `MainSection` | Primitivas estructurales para marcos personalizados |
| `HeaderSection` / `HeaderToolbar` | Cabecera fija basada en ranuras |
| `UserMenu` | Menú desplegable de cuenta activado por avatar para el área `rightArea` de la cabecera |

**No** existe un único componente `<AuthLayout>` (solo un _tipo_ `AuthLayoutProps` / `AuthLayoutVariant`), y tampoco existe `<CoreLayout>`: la estructura mínima se compone con `LayoutSection` + `HeaderSection`, o puedes optar por `AuthSimpleLayout`.

## Navegación secundaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un único `DashboardLayout` de aplicación y coloca `PanelLayout` en su interior para contenidos de corpus, navegación de documentos, índices de grafos o herramientas de administración. Cada panel puede colapsarse de forma independiente. El editor principal permanece montado cuando un panel se colapsa o se abre su cajón móvil. Renderiza el panel como una función para ofrecer navegación compacta conservando el mismo componente y su estado. Un nodo de React plano permanece montado pero oculto al colapsarse. Los cajones móviles conservan su cuerpo entre aperturas.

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

`PanelLayout` no requiere un enrutador. `navigationKey` cierra el cajón móvil después de que el anfitrión cambie la selección; las aplicaciones basadas en rutas pueden pasar `useLocation().key`. No restablece la preferencia de escritorio. Usa valores de `persistKey` distintos para la barra lateral de la aplicación y para cada tipo de panel anidado. El punto de interrupción de escritorio predeterminado es `md`, el ancho expandido es de 264 px y el desplazamiento fijo es de 88 px. El riel compacto tiene 64 px de ancho. Su altura es idéntica en ambos modos: de forma predeterminada `calc(100dvh - (offset + 24px))`. Sobrescribe `height` para superficies incrustadas como un grafo, y `collapsedWidth`, `layoutQuery`, `width`, `offset` y `sx` según sea necesario. `DocSidebar` admite `compact`, etiquetas completas de tooltip/accesibilidad, identidad de destino activo y valores opcionales `shortLabel` por elemento. Oculta los controles de búsqueda auxiliares en lugar de desmontarlos cuando importe conservar el estado de su entrada. El panel de control y los paneles anidados comparten `SidebarToggle` y el `Scrollbar` tematizado; el estilo de las barras de desplazamiento también se aplica a las regiones con desbordamiento anidadas mediante la línea base CSS de Prism. En un puntero fino, los controles deslizantes se revelan al pasar el cursor o al enfocar con el teclado dentro de la región sin alterar el diseño. La entrada táctil mantiene visibles los controles nativos; el modo de colores forzados conserva los colores y dimensiones nativos.

Utiliza controles nativos de MUI y el almacén de ajustes compartido de Prism, incluido su respaldo ante fallos de almacenamiento. El cuerpo del panel puede volver a montarse al cruzar el punto de interrupción móvil; eleva los borradores duraderos y el estado de búsqueda a la funcionalidad propietaria.

`DashboardLayout.labels` localiza abrir/cerrar la navegación, colapsar/expandir, el punto de referencia principal y el enlace para saltar al contenido. `slotProps.main.id` y `className` se integran con la navegación por foco y fragmentos de la aplicación. Su cajón móvil se cierra con una navegación real del enrutador; los destinos colapsados conservan sus nombres accesibles y los valores `aria-current`. Un sitio web público y un espacio de trabajo deben renderizar estructuras separadas, en lugar de colocar la aplicación completa dentro de un contenedor de marketing acotado.

## `<DashboardLayout>` {#dashboardlayout}

Estructura de consola de administración / operador. Envuelve a sus hijos en un [`LayoutProvider`](#layoutprovider) y renderiza una cabecera además de una barra lateral, una barra superior o ambas, según `initialConfig.navigationMenuType` (`'sidenav'` por defecto).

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

Para terminales, editores y consolas de infraestructura, establece `contentMode="workspace"`. La estructura usa `100dvh`, mantiene su cabecera y pie de página dentro de la altura disponible y asigna a la región principal `minHeight: 0` y desbordamiento oculto. Los hijos deben usar dimensionamiento flex con `minHeight: 0` y `minWidth: 0`; coloca el desplazamiento en el panel al que le corresponda. Para desplazar páginas ordinarias dentro de la misma estructura, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. El modo predeterminado `document` conserva el desplazamiento normal de página para otras aplicaciones.

### Props {#props}

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `children` | `ReactNode` | — | Contenido de la página (tu `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flujo de documento, o una estructura acotada al viewport cuyos paneles gestionan su propio desplazamiento |
| `navData` | `LayoutNavData` | — | Árbol de navegación — `LayoutNavSection[]` (ver más abajo) |
| `headerSlots` | `HeaderSlots` | — | Contenido de la cabecera por ranura (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logotipo mostrado en la barra lateral (y como ranura izquierda de la cabecera móvil) |
| `compactLogo` | `ReactNode` | — | Logotipo compacto mostrado en rieles de navegación colapsados / mini |
| `labels` | `Partial<DashboardLabels>` | — | Etiquetas accesibles localizadas para los controles de navegación de la estructura |
| `footer` | `ReactNode` | — | Renderizado en la parte inferior de la columna principal |
| `sidenavFooter` | `ReactNode` | — | Contenido de pie fijado dentro de la barra lateral |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punto de interrupción a partir del cual se muestra el `Sidenav` de escritorio y se oculta el cajón móvil/botón de menú |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuración inicial del diseño (tipo de navegación, variante de `sidenav`, color de navegación, …) |
| `persistKey` | `string` | — | Cuando se define, el estado colapsado de la barra lateral persiste en `localStorage` bajo esta clave. Usa una clave única por diseño (p. ej., `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` se reenvía a `HeaderSection`; `main` acepta `{ id, className, sx, disablePadding, maxWidth }` |

**No** existen props `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. La cabecera se compone mediante `headerSlots`; el logotipo se pasa a través de `logo`; la navegación usa `navData`; y la visibilidad de los elementos de navegación se expresa por elemento con `allowedRoles` / `allowedPermissions` (consulta [`LayoutNavItem`](#layoutnavitem)).

:::note{title="El botón de menú móvil es automático"}
Cuando una barra lateral está activa, `DashboardLayout` inyecta un `<IconButton>` de hamburguesa en `leftArea` de la cabecera por debajo de `layoutQuery` (alterna el cajón móvil). No necesitas añadirlo tú mismo: todo lo que pases en `headerSlots.leftArea` se renderiza **después** de él.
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

La barra lateral y la navegación superior resaltan la sección correspondiente a la ruta actual. Desde Prism 0.4.15, un enlace interno puede incluir un filtro o fragmento y seguir marcando su sección como activa. Por ejemplo, un enlace a `/projects/reports/apps?stack=dev` permanece resaltado en `/projects/reports/apps/dev/api`.

- **Coincidencia exacta** compara los segmentos de ruta después de eliminar la consulta, el fragmento y la barra inclinada final.
- **`deepMatch`** también coincide con rutas hijas de forma predeterminada. Usa `deepMatch: false` en una vista general de espacio de trabajo para que al abrir una sección hija el resaltado se traslade allí.
- **`selectionPrefix`** añade un prefijo literal para una URL alternativa. Una entrada en `/communities` puede usar `selectionPrefix: '/c/'` para permanecer activa en `/c/opensource`. La barra inclinada final distingue este prefijo de `/calendar`.

Los elementos con `children` se renderizan como grupos expandibles en línea; un elemento padre permanece resaltado cuando uno de sus descendientes está activo.

### Comportamiento {#behaviour}

- **Tipo de navegación** — `initialConfig.navigationMenuType` selecciona `'sidenav'` (por defecto), `'topnav'` o `'combo'` (ambos). Sidenav y combo renderizan `Sidenav` + `MobileSidenav`; topnav y combo renderizan la barra `Topnav`.
- **Variantes de `sidenav`** — `initialConfig.sidenavVariant` es `'default'`, `'mini'` o `'stacked'`; los anchos provienen de `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Adaptativo** — a partir de `layoutQuery` se muestra el `Sidenav` de escritorio y el contenido principal se desplaza según el ancho del cajón; por debajo de ese punto, la barra lateral se convierte en un cajón `MobileSidenav` alternado por el botón de menú inyectado en la cabecera. `MobileSidenav` resuelve los puntos de interrupción a través de `useTheme()` (funcionando tanto con un tema personalizado como con el tema predeterminado de MUI) y cierra inmediatamente cualquier cajón abierto (`transitionDuration: 0`, liberando su trampa de foco modal y el bloqueo de desplazamiento del `body`) cuando el viewport se ensancha hasta `layoutQuery` o cambia la ruta.
- **Persistencia del colapso** — al alternar el colapso, el estado se guarda en el almacén de ajustes bajo `persistKey` (y se restaura al montar). Sin `persistKey`, el colapso solo vive en memoria.
- **Accesibilidad** — renderiza un `SkipLink` hacia `#main-content`, un punto de referencia `role="main"` y etiquetas ARIA para la cabecera / navegación.

### `DashboardContent` {#dashboardcontent}

Contenedor opcional con relleno para el contenido renderizado dentro del `<main>` del panel (útil cuando no pasas `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densidad del diseño {#layout-density}

La densidad es un ajuste en el almacén de configuración de Prism, no una prop de diseño; léela y escríbela con `useSettingsStore`:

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

`ComponentDensity` es `'compact' | 'standard' | 'comfortable'`. Las tablas, listas y formularios responden a ella mediante tokens de espaciado del tema.

## Diseños de autenticación {#auth-layouts}

Existen tres estructuras de autenticación. Comparten un patrón de encabezado con enlace de ayuda, pero difieren en cómo se enmarca el formulario. Ninguna requiere un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulario centrado en una tarjeta sobre un degradado sutil; es el predeterminado para iniciar sesión, registrarse, restablecer contraseña o verificar cuenta.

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

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Complemento: `AuthCenteredContent` — un contenedor de tarjeta independiente (`children`, `maxWidth = 420`, `sx`) para componer tu propia estructura centrada.

### `<AuthSplitLayout>` {#authsplitlayout}

Pantalla dividida: panel de ilustración de marca a la izquierda (oculto por debajo de `md`) y formulario a la derecha. Incluye un enlace de ayuda integrado en el encabezado.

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

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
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

El panel de ilustración se oculta por debajo del punto de quiebre `md`; en ese caso, el formulario ocupa todo el ancho. Los complementos `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) y `AuthSplitContent` (`children` / `maxWidth` / `sx`) te permiten ensamblar una pantalla dividida personalizada.

### `<AuthSimpleLayout>` {#authsimplelayout}

Estructura mínima con solo un encabezado con enlace de ayuda; ideal para páginas de error (404 / 500), páginas de mantenimiento o formularios de autenticación compactos.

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

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Con `compact`, el contenido se centra en una columna de `448px`; de lo contrario, llena un `<Container maxWidth={maxWidth}>`. Complemento: `SimpleCompactContent` (`children` / `sx`) para usar únicamente el contenedor compacto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta un `LayoutProvider` automáticamente. Úsalo directamente solo cuando construyas una estructura de tipo panel personalizada a partir de las primitivas y necesites acceso a la configuración del diseño y al estado de navegación.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tipo | Valor predeterminado |
| ---- | ---- | -------------------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` contiene: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` y `compactLayout`.

### Hooks {#hooks}

| Hook | Valor devuelto |
| ---- | -------------- |
| `useLayoutContext()` | Contexto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Lanza un error fuera de un `LayoutProvider`. |
| `useLayoutConfig()` | Solo el `LayoutConfig` actual. |
| `useSidenavVisible()` | `true` para `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` para `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` para un `pathname` dado (pasa `useLocation().pathname` desde tu enrutador). |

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

Cuando ninguna de las estructuras preconstruidas se ajusta a tus necesidades, compón la tuya propia a partir de las primitivas principales. No existe `<CoreLayout>`: `LayoutSection` es el contenedor raíz, `HeaderSection` es el encabezado basado en slots y `MainSection` es un `<main>` con relleno interior.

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
| `sidebarSection` | `ReactNode` | Renderiza una fila flex con barra lateral + contenido principal cuando está presente |
| `footerSection` | `ReactNode` | Se renderiza en la parte inferior de la columna principal |
| `children` | `ReactNode` | Contenido principal |
| `cssVars` | `Record<string, string \| number>` | Sobrescribe las variables CSS del diseño |
| `sx` | `SxProps<Theme>` | — |

`MainSection` recibe únicamente `children` + `sx` (columna flex `<main>` con relleno interior).

### `HeaderSection` {#headersection}

Una `AppBar` fija (`sticky`) basada en slots con efecto de desenfoque y elevación al hacer scroll. Utilizada internamente por los diseños de panel y de autenticación dividido/simple; también puede usarse de forma independiente.

| Prop | Tipo | Valor predeterminado | Notas |
| ---- | ---- | -------------------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` por slot + `container` | — | Aplica estilos a cada slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Desactiva la capa de fondo con desenfoque al hacer scroll |
| `disableElevation` | `boolean` | `false` | Desactiva la sombra al hacer scroll |
| `containerized` | `boolean` | `false` | Envuelve la barra de herramientas en un `Container` con ancho máximo |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Ancho del contenedor cuando `containerized` está activo |
| `sx` | `SxProps<Theme>` | — | — |

El complemento `HeaderToolbar` (`children` / `sx`) es la barra de herramientas simple sin el contenedor `AppBar`.

### `UserMenu` {#usermenu}

Menú desplegable de cuenta activado por avatar, diseñado para `rightArea` del encabezado.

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
| ---- | ---- | -------------------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obligatorio) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Cada `UserMenuItem` tiene la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinar diseños en una aplicación {#mixing-layouts-in-one-app}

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

(`ConsoleShell` es el envoltorio de `DashboardLayout` mostrado al principio de esta página; renderiza `<Outlet />` para las rutas hijas coincidentes.)

## Véase también {#see-also}

- [Bloques](./blocks.md) — compuestos que suelen ubicarse dentro de los diseños
- [Catálogo de componentes](./components.md) — componentes utilizados en diseños personalizados
- [Tema](./theme.md) — tokens de densidad / espaciado
