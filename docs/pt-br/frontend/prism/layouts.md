---
sidebar_position: 4
id: "pt-br/frontend/prism/layouts"
slug: "/pt-br/docs/frontend/prism/layouts"
title: "Layouts de página"
description: "DashboardLayout + os três layouts de autenticação + as primitivas principais de layout."
locale: "pt-br"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Layouts de página {#layouts}

Layouts são componentes de estrutura de página — eles controlam a moldura (barra lateral, cabeçalho, rodapé) e encaixam o conteúdo da sua rota (normalmente um `<Outlet />` do react-router).

Tudo fica em um **único** subcaminho, `@omnitron-dev/prism/layouts`.
**Não** há importações profundas `/layouts/dashboard`, `/layouts/auth` ou `/layouts/core` — o mapa `exports` do pacote declara apenas `./layouts`, portanto importações profundas não serão resolvidas.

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
| `DashboardLayout` | Shell completo da aplicação — sidenav / topnav / combo + cabeçalho + conteúdo |
| `DashboardContent` | Wrapper de conteúdo com espaçamento interno para uso dentro do `<main>` do dashboard |
| `PanelLayout` / `SidebarToggle` | Navegação aninhada com estado de recolhimento independente e um controle de borda compartilhado |
| `Sidenav` / `MobileSidenav` | A barra lateral desktop / mobile (renderizada pelo `DashboardLayout`) |
| `AuthCenteredLayout` | Shell de autenticação com cartão centralizado (login / cadastro / redefinição) |
| `AuthSplitLayout` | Shell de autenticação em tela dividida (ilustração + formulário) |
| `AuthSimpleLayout` | Shell mínimo de autenticação/erro/manutenção |
| `LayoutProvider` | Provedor de contexto que mantém a configuração de layout + o estado de navegação |
| `LayoutSection` / `MainSection` | Primitivas estruturais para shells personalizados |
| `HeaderSection` / `HeaderToolbar` | Cabeçalho fixo baseado em slots |
| `UserMenu` | Menu suspenso de conta acionado por avatar para o `rightArea` do cabeçalho |
| `LayoutGlobalStyles` | Auxiliar global de variáveis CSS de layout (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` é um componente interno renderizado pelo `DashboardLayout` para os modos `'topnav'` e `'combo'` e não é exportado por `@omnitron-dev/prism/layouts`.)

**Não** existe um único componente `<AuthLayout>` (apenas o _tipo_ `AuthLayoutProps` / `AuthLayoutVariant`), e **não** existe `<CoreLayout>` — o shell mínimo é composto por `LayoutSection` + `HeaderSection`, ou você pode recorrer ao `AuthSimpleLayout`.

## Navegação secundária com `<PanelLayout>` {#secondary-navigation-with-panellayout}

Use um `DashboardLayout` da aplicação e posicione o `PanelLayout` dentro dele para conteúdos de corpus, navegação de documentos, índices de grafos ou ferramentas de administração. Cada painel pode ser recolhido de forma independente. O editor principal permanece montado quando um painel é recolhido ou sua gaveta mobile é aberta. Renderize o painel como uma função para fornecer navegação compacta mantendo o mesmo componente e seu estado. Um nó React comum permanece montado, porém oculto quando recolhido. Gavetas mobile mantêm seu corpo entre aberturas.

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

`PanelLayout` não requer um roteador. `navigationKey` fecha a gaveta mobile após o host alterar a seleção; aplicações baseadas em rotas podem passar `useLocation().key`. Ele não redefine a preferência no desktop. Use valores distintos de `persistKey` para a barra lateral da aplicação e para cada tipo de painel aninhado.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (obrigatório) | Conteúdo da navegação secundária |
| `title` | `string` | — (obrigatório) | Título do cabeçalho do painel e da gaveta mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (obrigatório) | Rótulos acessíveis de controle |
| `children` | `ReactNode` | — (obrigatório) | Conteúdo principal da área de trabalho |
| `defaultCollapsed` | `boolean` | `false` | Estado inicial recolhido no desktop |
| `persistKey` | `string` | — | Chave opcional de persistência na store de configurações |
| `navigationKey` | `string \| number` | — | Fecha a gaveta mobile quando alterado |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Larguras do trilho expandido e compacto (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Sobrescrita para superfícies incorporadas, como um grafo |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint de desktop para trilho persistente vs gaveta mobile |
| `offset` | `number` | `88` | Deslocamento superior fixo (px) |
| `sx` | `SxProps<Theme>` | — | Estilos para o contêiner externo |

`DocSidebar` oferece suporte a `compact`, rótulos completos de tooltip/acessibilidade, identidade do destino ativo e valores opcionais de `shortLabel` nos itens. Oculte controles auxiliares de busca em vez de desmontá-los quando for importante preservar o estado de entrada. O dashboard e os painéis aninhados compartilham `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) e o `Scrollbar` tematizado; a estilização da barra de rolagem também se aplica a regiões com overflow aninhadas por meio da linha de base de CSS do Prism. Em dispositivos com ponteiro fino, os indicadores da barra de rolagem aparecem ao passar o cursor ou ao focar via teclado dentro da região, sem alterar o layout. Entradas por toque mantêm os controles nativos visíveis; o modo de cores forçadas mantém as cores e dimensões nativas.

Ele usa controles nativos do MUI e a store compartilhada de configurações do Prism, incluindo seu fallback para falha de armazenamento. O corpo do painel pode ser remontado ao cruzar o breakpoint mobile; eleve rascunhos duráveis e o estado de busca para o recurso proprietário.

`DashboardLayout.labels` localiza abertura/fechamento da navegação, recolhimento/expansão, marco principal e link de salto. `slotProps.main.id` e `className` integram-se com a navegação por foco e por fragmento da aplicação. Sua gaveta mobile fecha na navegação real do roteador; destinos recolhidos mantêm nomes acessíveis e valores de `aria-current`. Um site público e uma área de trabalho devem renderizar shells separados, em vez de colocar a aplicação inteira dentro de um contêiner de marketing delimitado.

## `<DashboardLayout>` {#dashboardlayout}

Shell de console administrativo / de operador. Ele envolve seus filhos em um
[`LayoutProvider`](#layoutprovider) e renderiza um cabeçalho junto com uma
barra lateral (`sidenav`), uma barra superior (`topnav`) ou ambas — controlado por `initialConfig.navigationMenuType`
(`'sidenav'` por padrão).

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

### Workspaces delimitados {#bounded-workspaces}

Para terminais, editores e consoles de infraestrutura, defina `contentMode="workspace"`. O shell usa `100dvh`, mantém seu cabeçalho e rodapé dentro da altura disponível e atribui à região principal `minHeight: 0` e overflow oculto. Os elementos filhos devem usar dimensionamento flexível com `minHeight: 0` e `minWidth: 0`; aplique a rolagem no painel responsável por ela. Para rolar páginas comuns dentro do mesmo shell, use `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. O modo padrão `document` mantém a rolagem normal da página para outras aplicações.

### Props {#props}

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `children` | `ReactNode` | — | Conteúdo da página (seu `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Fluxo de documento ou um shell limitado à viewport cujos painéis controlam a própria rolagem |
| `navData` | `LayoutNavData` | — | Árvore de navegação — `LayoutNavSection[]` (veja abaixo) |
| `headerSlots` | `HeaderSlots` | — | Conteúdo do cabeçalho por slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo exibido na sidenav para desktop e dentro do cabeçalho da gaveta móvel (passe `headerSlots.leftArea` para exibir um logo na barra superior do cabeçalho) |
| `compactLogo` | `ReactNode` | — | Logo compacto exibido em trilhos de navegação recolhidos / mini |
| `labels` | `Partial<DashboardLabels>` | — | Rótulos acessíveis localizados para os controles de navegação do shell |
| `footer` | `ReactNode` | — | Renderizado na parte inferior da coluna principal |
| `sidenavFooter` | `ReactNode` | — | Conteúdo de rodapé fixado dentro da sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partir do qual a sidenav de desktop é exibida e a gaveta/botão de menu móvel é ocultado |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuração inicial do layout (tipo de navegação, variante da sidenav, cor da navegação, …) |
| `persistKey` | `string` | — | Quando definido, o estado recolhido da sidenav é persistido no `localStorage` sob esta chave. Use uma chave única por layout (ex.: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` é encaminhado para `HeaderSection`; `main` aceita `{ id, className, sx, disablePadding, maxWidth }` |

Não há **nenhuma** prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. O cabeçalho é composto via
`headerSlots`, o logo é passado por `logo` e a navegação usa `navData`.
Pré-filtre `navData` para visibilidade por função/permissão antes de passá-lo para
`DashboardLayout` (os itens padrão de `Sidenav` / `Topnav` não avaliam
`allowedRoles` ou `allowedPermissions` automaticamente; veja
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="O botão de menu móvel é automático"}
Quando uma sidenav está ativa, `DashboardLayout` injeta um `<IconButton>`
de menu hambúrguer em `leftArea` do cabeçalho abaixo de `layoutQuery` (ele
alterna a gaveta móvel). Você não precisa adicionar um manualmente —
tudo o que você passar em `headerSlots.leftArea` será renderizado **depois** dele.
:::

### `LayoutNavData` {#layoutnavdata}

A navegação é uma lista de **seções**, cada uma com um subcabeçalho opcional
e uma lista de itens:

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

A barra lateral e a navegação superior destacam a seção correspondente ao pathname atual. A partir do Prism 0.4.15, um link interno pode conter um filtro ou fragmento e ainda assim marcar sua seção como ativa. Por exemplo, um link para `/projects/reports/apps?stack=dev` permanece destacado em `/projects/reports/apps/dev/api`.

- **Correspondência exata** compara os segmentos do caminho após remover a query, o fragmento e a barra final.
- **`deepMatch`** também corresponde a caminhos filhos por padrão. Use `deepMatch: false` em uma visão geral de workspace para que abrir uma seção filha mova o destaque para lá.
- **`selectionPrefix`** adiciona um prefixo literal para uma URL alternativa. Uma entrada em `/communities` pode usar `selectionPrefix: '/c/'` para permanecer ativa em `/c/opensource`. A barra final distingue esse prefixo de `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` e `external` são
campos de metadados em nível de tipo em `LayoutNavItem` na `v0.4.43`: os renderizadores
integrados de itens `Sidenav`, `MobileSidenav` e `Topnav` renderizam itens planos e
**não** expandem `children`, não avaliam `allowedRoles`/`allowedPermissions` nem
renderizam atributos `badge`/`external` automaticamente. Pré-filtre `navData` pelas
funções/permissões do usuário antes de passá-lo para `DashboardLayout`, ou crie uma
`Sidenav` personalizada com `renderNavItem` e `useNavActive(pathname).isNestedActive`
quando precisar de grupos aninhados expansíveis.

### Comportamento {#behaviour}

- **Tipo de navegação** — `initialConfig.navigationMenuType` seleciona
  `'sidenav'` (padrão), `'topnav'` ou `'combo'` (ambos). Sidenav e
  combo renderizam `Sidenav` + `MobileSidenav`; topnav e combo renderizam a
  barra `Topnav`.
- **Variantes de sidenav** — `initialConfig.sidenavVariant` é `'default'`,
  `'mini'` ou `'stacked'`; as larguras vêm de `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Na `v0.4.43`, `'stacked'` ajusta apenas a largura da gaveta
  (ele não renderiza um trilho secundário de duas colunas).
- **Responsividade** — em/acima de `layoutQuery`, a `Sidenav` de desktop é exibida
  e o conteúdo principal é deslocado pela largura da gaveta; abaixo dele, a
  barra lateral se torna uma gaveta `MobileSidenav` alternada pelo botão de menu
  injetado no cabeçalho. `MobileSidenav` resolve os breakpoints por meio de
  `useTheme()` (funcionando tanto com um tema personalizado quanto com o tema padrão
  do MUI), fecha com `transitionDuration: 0` (liberando imediatamente sua trava de
  foco modal e o bloqueio de rolagem do body) quando a viewport se expande até
  `layoutQuery` ou quando `prefers-reduced-motion` está ativo, e fecha normalmente
  em mudanças de rota no mobile.
- **Persistência do recolhimento** — alternar o recolhimento persiste no armazenamento
  de configurações sob `persistKey` (e é restaurado na montagem). Sem
  `persistKey`, o estado de recolhimento fica apenas em memória.
- **Acessibilidade** — renderiza um `SkipLink` para `#main-content`, um marco
  `role="main"` e rótulos ARIA para o cabeçalho / navegação.

### `DashboardContent` {#dashboardcontent}

Wrapper opcional com preenchimento para o conteúdo renderizado dentro do `<main>` do
painel (útil quando você não passa `slotProps.main`):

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

A densidade é uma configuração no armazenamento de configurações do Prism, não uma prop de layout —
leia/escreva com `useSettingsStore`:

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

`ComponentDensity` é `'compact' | 'standard' | 'comfortable'`. Tabelas,
listas e formulários respondem a ela por meio dos tokens de espaçamento do tema.

## Layouts de autenticação {#auth-layouts}

Existem três shells de autenticação. `AuthSplitLayout` e `AuthSimpleLayout` compartilham um
cabeçalho com link de ajuda (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), enquanto
`AuthCenteredLayout` renderiza apenas um logo opcional no canto e um cartão centralizado.
Nenhum deles requer um `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulário centralizado em cartão sobre um gradiente sutil — o padrão para login /
cadastro / redefinição / verificação.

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

Complemento: `AuthCenteredContent` — um wrapper de cartão independente
(`children`, `maxWidth = 420`, `sx`) para compor seu próprio shell centralizado.

### `<AuthSplitLayout>` {#authsplitlayout}

Tela dividida: painel de ilustração da marca à esquerda (oculto abaixo de `md`),
formulário à direita. Inclui um link de ajuda integrado no cabeçalho.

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

O painel de ilustração é ocultado abaixo do breakpoint `md`; o formulário
então ocupa a largura total. Os complementos `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent`
(`children` / `maxWidth` / `sx`) permitem montar uma divisão personalizada.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimalista apenas com um cabeçalho de link de ajuda — para páginas de erro (404 /
500), páginas de manutenção ou formulários de autenticação compactos.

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

Com `compact`, o conteúdo é centralizado em uma coluna de `448px`; caso contrário, ele
preenche um `<Container maxWidth={maxWidth}>`. Complemento:
`SimpleCompactContent` (`children` / `sx`) apenas para o wrapper compacto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta um `LayoutProvider` para você. Use-o diretamente
apenas quando construir um shell personalizado no estilo de painel a partir das primitivas
e precisar de acesso à configuração do layout + estado de navegação.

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

`LayoutConfig` armazena: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` e `compactLayout`.

### Hooks {#hooks}

| Hook | Retorno |
| ---- | ------- |
| `useLayoutContext()` | Contexto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Lança um erro fora de um `LayoutProvider`. |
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

Quando nenhum dos shells pré-construídos atender às suas necessidades, crie o seu próprio a partir das primitivas principais. Não existe um `<CoreLayout>` — `LayoutSection` é o contêiner raiz, `HeaderSection` é o cabeçalho baseado em slots e `MainSection` é um `<main>` com espaçamento interno.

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
| `sidebarSection` | `ReactNode` | Renderiza uma linha flex com barra lateral e conteúdo principal quando presente |
| `footerSection` | `ReactNode` | Renderizado na parte inferior da coluna principal |
| `children` | `ReactNode` | Conteúdo principal |
| `cssVars` | `Record<string, string \| number>` | Sobrescreve as variáveis CSS do layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` aceita apenas `children` + `sx` (uma coluna flex `<main>` com espaçamento interno).

### `HeaderSection` {#headersection}

Uma `AppBar` fixa (sticky) baseada em slots com efeito de desfoque e elevação ao rolar a página. Usada internamente pelos layouts de dashboard e de autenticação dividido/simples; também pode ser usada de forma independente.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` por slot + `container` + `toolbar` | — | Estiliza cada slot, o contêiner ou a barra de ferramentas |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Desativa a camada de fundo com desfoque ao rolar |
| `disableElevation` | `boolean` | `false` | Desativa a sombra ao rolar |
| `containerized` | `boolean` | `false` | Envolve a barra de ferramentas em um `Container` com largura máxima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Largura do contêiner quando `containerized` estiver ativo |
| `sx` | `SxProps<Theme>` | — | — |

O componente complementar `HeaderToolbar` (`children` / `sx`) é a barra de ferramentas básica sem o wrapper `AppBar`.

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
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obrigatório) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Cada `UserMenuItem` tem o formato `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinando layouts em uma mesma aplicação {#mixing-layouts-in-one-app}

Layouts são apenas wrappers de elementos de rota — o react-router 7 cuida do resto. Ao usar `AuthGuard` e `GuestGuard` de `@omnitron-dev/prism/auth` (ou `@omnitron-dev/prism/blocks`), passe o seu hook `useAuth`; se, em vez disso, você importar os guards conectados ao contexto de `@omnitron-dev/netron-react/auth`, `useAuth` é lido automaticamente de `<AuthProvider>`:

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

(`ConsoleShell` é o wrapper de `DashboardLayout` mostrado no topo desta página; ele renderiza `<Outlet />` para as rotas filhas correspondentes.)

## Veja também {#see-also}

- [Blocos](./blocks.md) — componentes compostos que frequentemente ficam dentro dos layouts
- [Catálogo de componentes](./components.md) — componentes usados em layouts personalizados
- [Tema](./theme.md) — tokens de densidade e espaçamento
