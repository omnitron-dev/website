---
sidebar_position: 4
id: "pt-br/frontend/prism/layouts"
slug: "/pt-br/docs/frontend/prism/layouts"
title: "Layouts de página"
description: "DashboardLayout + os três layouts de autenticação + as primitivas principais de layout."
locale: "pt-br"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Layouts de página {#layouts}

Layouts são componentes de estrutura base da página (*page-shell*) — eles controlam a moldura da interface (barra lateral, cabeçalho, rodapé) e encaixam o conteúdo da sua rota (normalmente um `<Outlet />` do react-router).

Tudo reside em um **único** subcaminho, `@omnitron-dev/prism/layouts`. **Não** há importações profundas `/layouts/dashboard`, `/layouts/auth` ou `/layouts/core` — o mapa `exports` do pacote declara apenas `./layouts`, portanto importações profundas não serão resolvidas.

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

| Exportação | O que é |
| ---------- | ------- |
| `DashboardLayout` | Estrutura completa da aplicação — barra lateral / barra superior / combinação + cabeçalho + conteúdo |
| `DashboardContent` | Wrapper de conteúdo com preenchimento (*padding*) para uso dentro do `<main>` do painel |
| `PanelLayout` / `SidebarToggle` | Navegação aninhada com estado de recolhimento independente e um controle de borda compartilhado |
| `Sidenav` / `MobileSidenav` | A barra lateral para desktop / dispositivos móveis (renderizada por `DashboardLayout`) |
| `AuthCenteredLayout` | Estrutura de autenticação com cartão centralizado (login / cadastro / redefinição) |
| `AuthSplitLayout` | Estrutura de autenticação em tela dividida (ilustração + formulário) |
| `AuthSimpleLayout` | Estrutura minimalista de autenticação/erro/manutenção |
| `LayoutProvider` | Provedor de contexto que mantém a configuração de layout + estado de navegação |
| `LayoutSection` / `MainSection` | Primitivas estruturais para estruturas personalizadas |
| `HeaderSection` / `HeaderToolbar` | Cabeçalho fixo baseado em slots |
| `UserMenu` | Menu suspenso da conta acionado por avatar para a `rightArea` do cabeçalho |

Não há **nenhum** componente único `<AuthLayout>` (apenas um _tipo_ `AuthLayoutProps` / `AuthLayoutVariant`), e não há **nenhum** `<CoreLayout>` — a estrutura minimalista é composta por `LayoutSection` + `HeaderSection`, ou você pode recorrer a `AuthSimpleLayout`.

## Navegação secundária com `<PanelLayout>` {#secondary-navigation-with-panellayout}

Use um `DashboardLayout` da aplicação e posicione `PanelLayout` dentro dele para conteúdos de corpus, navegação de documentos, índices de grafos ou ferramentas de administração. Cada painel pode ser recolhido de forma independente. O editor principal permanece montado quando um painel é recolhido ou sua gaveta móvel é aberta. Renderize o painel como uma função para fornecer navegação compacta mantendo o mesmo componente e seu estado. Um nó React comum permanece montado, porém oculto quando recolhido. As gavetas móveis mantêm seu corpo entre aberturas.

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

`PanelLayout` não requer um roteador. `navigationKey` fecha a gaveta móvel após o host alterar a seleção; aplicações baseadas em rotas podem passar `useLocation().key`. Ele não redefine a preferência de desktop. Use valores distintos de `persistKey` para a barra lateral da aplicação e para cada tipo de painel aninhado. O breakpoint padrão de desktop é `md`, a largura expandida é 264 px e o deslocamento fixo (*sticky offset*) é 88 px. O trilho compacto tem 64 px de largura. Sua altura é idêntica em ambos os modos: por padrão `calc(100dvh - (offset + 24px))`. Sobrescreva `height` para superfícies incorporadas, como um grafo, e `collapsedWidth`, `layoutQuery`, `width`, `offset` e `sx` conforme necessário. `DocSidebar` oferece suporte a `compact`, rótulos completos de dica de ferramenta/acessibilidade, identidade do destino ativo e valores opcionais de `shortLabel` nos itens. Oculte controles auxiliares de busca em vez de desmontá-los quando for importante manter o estado de entrada. O painel e os painéis aninhados compartilham `SidebarToggle` e o `Scrollbar` tematizado; a estilização da barra de rolagem também se aplica a regiões com overflow aninhadas por meio da linha de base CSS do Prism. Em dispositivos com ponteiro preciso (*fine pointer*), os controles de rolagem aparecem ao passar o mouse ou ao receber foco de teclado dentro da região sem alterar o layout. A entrada por toque mantém os controles nativos visíveis; o modo de cores forçadas mantém as cores e dimensões nativas.

Ele usa controles nativos do MUI e o armazenamento de configurações compartilhado do Prism, incluindo seu fallback para falhas de armazenamento. O corpo do painel pode ser remontado ao cruzar o breakpoint móvel; eleve rascunhos duráveis e o estado de busca para o recurso proprietário.

`DashboardLayout.labels` localiza a abertura/fechamento da navegação, recolhimento/expansão, marco principal (*main landmark*) e link para pular para o conteúdo. `slotProps.main.id` e `className` integram-se com o foco e a navegação por fragmentos da aplicação. Sua gaveta móvel fecha na navegação real do roteador; destinos recolhidos mantêm nomes acessíveis e valores `aria-current`. Um site público e um espaço de trabalho devem renderizar estruturas separadas, em vez de colocar toda a aplicação dentro de um contêiner delimitado de marketing.

## `<DashboardLayout>` {#dashboardlayout}

Estrutura de console administrativo / de operador. Ele envolve seus filhos em um [`LayoutProvider`](#layoutprovider) e renderiza um cabeçalho mais uma barra lateral, uma barra superior ou ambas — controladas por `initialConfig.navigationMenuType` (`'sidenav'` por padrão).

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

### Espaços de trabalho delimitados {#bounded-workspaces}

Para terminais, editores e consoles de infraestrutura, defina `contentMode="workspace"`. A estrutura usa `100dvh`, mantém seu cabeçalho e rodapé dentro da altura disponível e atribui à região principal `minHeight: 0` e overflow oculto. Os filhos devem usar dimensionamento flex com `minHeight: 0` e `minWidth: 0`; coloque a rolagem no painel que a detém. Para rolar páginas comuns dentro da mesma estrutura, use `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. O modo padrão `document` mantém a rolagem normal da página para outras aplicações.

### Propriedades {#props}

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `children` | `ReactNode` | — | Conteúdo da página (seu `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Fluxo de documento ou uma estrutura delimitada pela viewport cujos painéis gerenciam a própria rolagem |
| `navData` | `LayoutNavData` | — | Árvore de navegação — `LayoutNavSection[]` (veja abaixo) |
| `headerSlots` | `HeaderSlots` | — | Conteúdo do cabeçalho por slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logotipo exibido na barra lateral (e como o slot esquerdo do cabeçalho móvel) |
| `compactLogo` | `ReactNode` | — | Logotipo compacto exibido em trilhos de navegação recolhidos / mini |
| `labels` | `Partial<DashboardLabels>` | — | Rótulos acessíveis localizados para os controles de navegação da estrutura |
| `footer` | `ReactNode` | — | Renderizado na parte inferior da coluna principal |
| `sidenavFooter` | `ReactNode` | — | Conteúdo de rodapé fixado dentro da barra lateral |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint no qual/acima do qual a barra lateral de desktop é exibida e a gaveta móvel/botão de menu ficam ocultos |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuração inicial de layout (tipo de navegação, variante da barra lateral, cor da navegação, …) |
| `persistKey` | `string` | — | Quando definido, o estado recolhido da barra lateral é persistido no `localStorage` sob esta chave. Use uma chave exclusiva por layout (ex.: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` repassa para `HeaderSection`; `main` aceita `{ id, className, sx, disablePadding, maxWidth }` |

Não há **nenhuma** prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. O cabeçalho é composto via `headerSlots`; o logotipo vai por `logo`; a navegação usa `navData`; e a visibilidade de itens de navegação é expressa por item com `allowedRoles` / `allowedPermissions` (veja [`LayoutNavItem`](#layoutnavitem)).

:::note{title="O botão de menu móvel é automático"}
Quando uma barra lateral está ativa, `DashboardLayout` injeta um `<IconButton>` hambúrguer na `leftArea` do cabeçalho abaixo de `layoutQuery` (ele alterna a gaveta móvel). Você não precisa adicionar um por conta própria — qualquer coisa que você passar em `headerSlots.leftArea` é renderizada **depois** dele.
:::

### `LayoutNavData` {#layoutnavdata}

A navegação é uma lista de **seções**, cada uma com um subcabeçalho opcional e uma lista de itens:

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

A barra lateral e a navegação superior destacam a seção para o pathname atual. A partir do Prism 0.4.15, um link interno pode carregar um filtro ou fragmento e ainda marcar sua seção como ativa. Por exemplo, um link para `/projects/reports/apps?stack=dev` permanece destacado em `/projects/reports/apps/dev/api`.

- **Correspondência exata** compara os segmentos de caminho após remover a query, o fragmento e a barra final.
- **`deepMatch`** também corresponde a caminhos filhos por padrão. Use `deepMatch: false` em uma visão geral de espaço de trabalho para que a abertura de uma seção filha mova o destaque para lá.
- **`selectionPrefix`** adiciona um prefixo literal para uma URL alternativa. Uma entrada em `/communities` pode usar `selectionPrefix: '/c/'` para permanecer ativa em `/c/opensource`. A barra final distingue esse prefixo de `/calendar`.

Itens com `children` são renderizados como grupos expansíveis em linha; um item pai permanece destacado quando um de seus descendentes está ativo.

### Comportamento {#behaviour}

- **Tipo de navegação** — `initialConfig.navigationMenuType` seleciona `'sidenav'` (padrão), `'topnav'` ou `'combo'` (ambos). Sidenav e combo renderizam `Sidenav` + `MobileSidenav`; topnav e combo renderizam a barra `Topnav`.
- **Variantes da barra lateral** — `initialConfig.sidenavVariant` é `'default'`, `'mini'` ou `'stacked'`; as larguras vêm de `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsivo** — em/acima de `layoutQuery`, o `Sidenav` de desktop é exibido e o conteúdo principal é deslocado pela largura da gaveta; abaixo dele, a barra lateral se torna uma gaveta `MobileSidenav` alternada pelo botão de menu injetado no cabeçalho. `MobileSidenav` resolve breakpoints via `useTheme()` (funcionando tanto com um tema personalizado quanto com o tema padrão do MUI) e fecha imediatamente qualquer gaveta aberta (`transitionDuration: 0`, liberando seu focus trap modal e o bloqueio de rolagem do body) quando a viewport se amplia para `layoutQuery` ou a rota muda.
- **Persistência do recolhimento** — alternar o recolhimento persiste no armazenamento de configurações sob `persistKey` (e é restaurado na montagem). Sem `persistKey`, o recolhimento fica apenas em memória.
- **Acessibilidade** — renderiza um `SkipLink` para `#main-content`, um marco `role="main"` e rótulos ARIA para o cabeçalho / navegação.

### `DashboardContent` {#dashboardcontent}

Wrapper opcional com preenchimento para conteúdo renderizado dentro do `<main>` do painel (útil quando você não passa `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densidade do layout {#layout-density}

A densidade é uma configuração no armazenamento de configurações do Prism, não uma prop de layout — leia/escreva com `useSettingsStore`:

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

`ComponentDensity` é `'compact' | 'standard' | 'comfortable'`. Tabelas, listas e formulários respondem a ela por meio dos tokens de espaçamento do tema.

## Layouts de autenticação {#auth-layouts}

Existem três shells de autenticação. Eles compartilham um padrão de cabeçalho com link de ajuda, mas diferem na forma como o formulário é enquadrado. Nenhum deles exige um `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulário centralizado em card sobre um gradiente sutil — o padrão para login, cadastro, redefinição de senha e verificação.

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Acompanha: `AuthCenteredContent` — um wrapper de card independente (`children`, `maxWidth = 420`, `sx`) para compor seu próprio shell centralizado.

### `<AuthSplitLayout>` {#authsplitlayout}

Tela dividida: painel com ilustração da marca à esquerda (oculto abaixo de `md`) e formulário à direita. Inclui um link de ajuda integrado no cabeçalho.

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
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

O painel de ilustração fica oculto abaixo do breakpoint `md`; nesse caso, o formulário ocupa toda a largura. Os componentes auxiliares `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent` (`children` / `maxWidth` / `sx`) permitem montar um layout dividido personalizado.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimalista apenas com um cabeçalho com link de ajuda — ideal para páginas de erro (404 / 500), páginas de manutenção ou formulários de autenticação compactos.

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Com `compact`, o conteúdo é centralizado em uma coluna de `448px`; caso contrário, preenche um `<Container maxWidth={maxWidth}>`. Acompanha: `SimpleCompactContent` (`children` / `sx`) para usar apenas o wrapper compacto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta um `LayoutProvider` automaticamente para você. Use-o diretamente apenas quando construir um shell personalizado no estilo de dashboard a partir das primitivas e precisar acessar a configuração de layout e o estado da navegação.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` armazena: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` e `compactLayout`.

### Hooks {#hooks}

| Hook | Retorno |
| ---- | ------- |
| `useLayoutContext()` | Contexto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Lança um erro fora de um `LayoutProvider`. |
| `useLayoutConfig()` | Apenas o `LayoutConfig` atual. |
| `useSidenavVisible()` | `true` para `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` para `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` para um determinado pathname (passe `useLocation().pathname` do seu roteador). |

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

## Primitivas principais (shells personalizados) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

Quando nenhum dos shells prontos atender ao caso de uso, componha o seu próprio a partir das primitivas principais. Não existe um `<CoreLayout>` — `LayoutSection` é o contêiner raiz, `HeaderSection` é o cabeçalho baseado em slots e `MainSection` é um `<main>` com espaçamento interno.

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

| Prop | Tipo | Observações |
| ---- | ---- | ----------- |
| `headerSection` | `ReactNode` | Renderizado no topo |
| `sidebarSection` | `ReactNode` | Renderiza uma linha flex com barra lateral + conteúdo principal quando presente |
| `footerSection` | `ReactNode` | Renderizado na parte inferior da coluna principal |
| `children` | `ReactNode` | Conteúdo principal |
| `cssVars` | `Record<string, string \| number>` | Sobrescreve variáveis CSS do layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` aceita apenas `children` + `sx` (coluna flex `<main>` com preenchimento).

### `HeaderSection` {#headersection}

Um `AppBar` fixo (sticky) baseado em slots com efeito de desfoque/elevação ao rolar. Usado internamente pelos layouts de dashboard e de autenticação dividido/simples; também pode ser usado de forma independente.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` por slot + `container` | — | Estiliza cada slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Desativa a camada de fundo com desfoque ao rolar |
| `disableElevation` | `boolean` | `false` | Desativa a sombra ao rolar |
| `containerized` | `boolean` | `false` | Envolve a barra de ferramentas em um `Container` com largura máxima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Largura do contêiner quando `containerized` estiver ativo |
| `sx` | `SxProps<Theme>` | — | — |

O componente auxiliar `HeaderToolbar` (`children` / `sx`) é a barra de ferramentas pura, sem o wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu suspenso de conta acionado por avatar, projetado para a `rightArea` do cabeçalho.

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obrigatória) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Cada `UserMenuItem` tem o formato `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinando layouts em uma mesma aplicação {#mixing-layouts-in-one-app}

Os layouts são apenas wrappers de elemento de rota — o react-router 7 cuida do resto:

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

(`ConsoleShell` é o wrapper de `DashboardLayout` mostrado no topo desta página; ele renderiza `<Outlet />` para as rotas filhas correspondentes.)

## Veja também {#see-also}

- [Blocos](./blocks.md) — compostos que frequentemente ficam dentro de layouts
- [Catálogo de componentes](./components.md) — componentes usados em layouts personalizados
- [Tema](./theme.md) — tokens de densidade e espaçamento
