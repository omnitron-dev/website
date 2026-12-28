---
sidebar_position: 1
id: "pt-br/frontend/prism/index"
slug: "/pt-br/docs/frontend/prism"
title: "Visão geral"
description: "Design system para frontends React em produção — MUI v9 + Prism."
locale: "pt-br"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> é o design system. Componentes pré-compostos
e sensíveis ao tema e blocos de UI completos para construir frontends
React em produção — construídos sobre **MUI v9** + **React 19**,
integrados com **react-hook-form + zod** e prontos para **Vite /
Next / Remix** desde o início.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloque os provedores e componentes interativos
do Prism na fronteira do cliente. Os pontos de entrada de UI publicados declaram
`"use client"`. Importe `@omnitron-dev/prism/http` diretamente para chamadas
HTTP no servidor.

:::tip{title="Convenções do React 19 + MUI v9"}
O Prism usa os padrões mais recentes de ambos os projetos upstream:

- **Sem `forwardRef`** — o React 19 encaminha `ref` diretamente
  via props, portanto todo componente aceita `ref` como uma prop normal.
- **API `slotProps`** — a substituta na v9 para as famílias legadas
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado com `size={{ xs, sm, md }}`** — a forma
  abreviada `<Grid item xs={...}>` da v1 foi removida.
- **Classes de posição para controles agrupados** —
  `ToggleButtonGroup` e `ButtonGroup` marcam os filhos com
  `firstButton` / `middleButton` / `lastButton`; as sobrescritas de
  tema visam essas classes em vez do seletor de irmão depreciado
  `:not(:first-of-type)`.

Veja [Componentes → Refs (React 19)](./components.md#refs-react-19)
e [Componentes → Slot props da MUI v9](./components.md#mui-v9-slot-props)
para o guia rápido de migração do lado do consumidor.
:::

## Três camadas de API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Escolha o nível que atende à sua necessidade:

- [**Blocos**](./blocks.md) — copie um `<DashboardBlock>`, preencha os
  slots e publique uma tela.
- [**Layouts**](./layouts.md) — assuma o controle do roteamento; use
  `<DashboardLayout>` como estrutura.
- [**Componentes**](./components.md) — monte a partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografia, sombras,
  densidade, modo escuro.
- [**Formulários**](./forms.md) — formulários orientados a esquema com
  `<Field>` + `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — todos os 55 hooks React.
- [**Mapas**](./maps.md) — mapa MapLibre auto-hospedado, marcadores,
  seletor de pontos e camada de cobertura.

## Exportações por subpath {#subpath-exports}

Subpaths públicos são exportações explícitas de pacote com declarações
JavaScript e TypeScript correspondentes. Por exemplo, `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` e
`./components/map` estão disponíveis. Um diretório de código-fonte por si só
não cria um caminho de importação público; não há exportações curinga de
componentes.

Importações nomeadas a partir da raiz ou de `./components` descartam módulos
de componentes não utilizados. Importar `Card` não retém o editor, mapas nem
motores de gráficos. Escolha um subpath público quando isso tornar mais clara
a fronteira de lazy-loading de uma rota. Editores, mapas, documentos de
pesquisa e seletores de emoji devem ser carregados junto com as rotas que os
utilizam.

Importe explicitamente as entradas `styles.css` documentadas para componentes
que precisam de CSS; esses estilos mantêm efeitos colaterais e sobrevivem à
otimização de produção. O registro de locale do calendário permanece junto ao
seu componente. O CI compila consumidores a partir do arquivo real do pacote e
verifica tanto a remoção de dependências não utilizadas quanto a preservação
das dependências de calendário, mapa e folhas de estilo. Execute
`pnpm check:packages` após a compilação do workspace para repetir essa
verificação. Meça os chunks finais da aplicação separadamente: o tamanho
depende dos componentes selecionados, das dependências peer e das fronteiras
de rota.


| Subpath | O que exporta |
| ------- | ------------- |
| `@omnitron-dev/prism` | Importações nomeadas em toda a API pública; módulos não utilizados são descartados |
| `@omnitron-dev/prism/ui` | Primitivas selecionadas da MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, tipografia, sombras, predefinições e utilitários de cor |
| `@omnitron-dev/prism/identity` | Sobrescritas compartilhadas de tema da marca Omnitron (`omnitronTheme`), tokens e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` e mais de 45 ícones semânticos |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinadores de provedores (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), auxiliares de ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Importações nomeadas do catálogo de componentes (além de 30 subpaths por componente em `/components/*` — veja o [Catálogo de componentes](./components.md#opt-in-component-imports) — e subpaths `styles.css` com efeitos colaterais para `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, marcadores, camadas (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e busca de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` isolado, como seu próprio chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` isolado — o conjunto de dados tem ~80 kB gz |
| `@omnitron-dev/prism/forms` | Auxiliares de formulário orientados a esquema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Todos os 55 hooks React |
| `@omnitron-dev/prism/state` | Fábrica de stores baseada em Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provedor e controles de simulação de visão |
| `@omnitron-dev/prism/netron` | RPC Netron unificado, guards de autenticação, UI de conexão (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transportes de token e hooks |
| `@omnitron-dev/prism/http` | Auxiliares de fetcher HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Auxiliares de CLI (usados pelo binário `prism`) |

O tree-shaking funciona em todos os subpaths — importe o menor escopo
de que o seu bundler precisa.

## Configuração mínima {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="pt-br" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

O `<PrismProvider>` constrói o tema por conta própria — você não chama
`createPrismTheme()` para passá-lo adiante, e não existe uma prop `theme`
para recebê-lo. Ele lê a store de configurações (persistida, de modo que as
escolhas do próprio usuário sobrevivem a um recarregamento), recorre a
`defaultSettings` para qualquer item não definido, resolve `mode: 'system'`
com base na preferência do sistema operacional e chama `createPrismTheme()`
com o resultado. O console do Omnitron fornece `mode`, `preset` e
`direction` por meio dessa interface de configurações.

`defaultSettings` aceita `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` e
`navLayout`. Para escapes no nível da MUI, use `themeOverrides`, que é
mesclado ao tema gerado; `config` transporta configurações que não pertencem
ao tema. `createPrismTheme()` é exportada para construir um tema fora do
provedor (uma árvore MUI autônoma, um teste de snapshot), não para injetar
um de volta nele.

Além do tema, o provedor configura o `CacheProvider` do Emotion, o
`ThemeProvider` da MUI, o `PrismContext`, o `LocalizationProvider` do dayjs
(`dateAdapterLocale`, `dateLocaleText`), os estilos globais de filtro de
visão e o `CssBaseline`. Ele **não** monta `<SnackbarProvider>` nem
`<PrismIconProvider>` — monte `<SnackbarProvider>` explicitamente ao chamar
`useSnackbar()`, e `<PrismIconProvider>` ao sobrescrever a família semântica
de ícones.

Para aplicações mais sofisticadas, use `<ProviderStack>` (ou `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` de `@omnitron-dev/prism/core`) para empilhar múltiplos
provedores de forma limpa:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Gerenciamento de estado — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

O Prism fornece fábricas de store baseadas em Zustand (com Immer + DevTools
+ persistência opcional em localStorage integrados). Use `createPrismStore`
para estado geral e `createPersistedStore` para estado persistido com
migração ciente de versão:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Para preferências persistidas com migrações, passe uma `version`
junto com um callback `migrate` nas opções de persistência:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Quando você incrementa `version`, o estado persistido de versões anteriores
passa por `migrate` antes de ser adotado. (Veja também os auxiliares de
configurações versionadas em `@omnitron-dev/prism/state`.)

## Acessibilidade {#accessibility}

`@omnitron-dev/prism/accessibility` exporta simulação de visão por meio de
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Veja [Acessibilidade](./accessibility.md) para a
superfície real e um fluxo de verificação em nível de aplicação.

## Integração com Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vínculos pré-configurados de autenticação e UI para aplicações que se
comunicam com um backend Titan via Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Para configurações com múltiplos backends:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

O ponto de entrada `@omnitron-dev/prism/netron` também reexporta componentes
de UI de estado de conexão e autorização (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transportes de token no cliente
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware de erro de autenticação (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) e todos os hooks de `@omnitron-dev/netron-react` —
veja [netron/react](../netron/react.md) para a referência completa de hooks.

## CLI — binário `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

A CLI usa templates de `templates/` (distribuídos com o pacote) além do
esquema em `registry.json` para os metadados dos componentes disponíveis.

## Boas práticas {#best-practices}

- **Escolha a menor camada.** Um [`<DashboardBlock>`](./blocks.md)
  é mais rápido do que compô-lo a partir de 12 componentes, mas restringe
  você à API de props dele. Desça para [`<DashboardLayout>`](./layouts.md)
  + componentes quando precisar de flexibilidade.
- **Um `<PrismProvider>` por aplicação.** Múltiplos provedores criam
  contextos de tema conflitantes e regras `CssBaseline` duplicadas.
- **Use pontos de entrada declarados.** Consulte o [índice da API](../../reference/api-index.mdx);
  caminhos arbitrários por componente não são publicados.
- **Use formulários orientados a esquema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produz uma UX consistente sem boilerplate
  por campo.
- **Exiba erros de formulário inline com `<FormAlert>`**; reserve
  toasts (`<Snackbar>`) para eventos transitórios em segundo plano.
- **`createPrismStore` / `createPersistedStore` em vez de Zustand puro**
  para qualquer estado que persista — os auxiliares de configurações
  versionadas lidam com as migrações.

### Outros guias {#further-guides}

- [Estado e persistência](./state.md) — stores, hidratação e migrações.
- [Cliente HTTP](./http.md) — requisições REST, cancelamento e interceptadores.
- [CLI de componentes](./cli.md) — copie e mantenha o código-fonte local dos componentes.
- [Índice da API](../../reference/api-index.mdx) — todas as exportações públicas declaradas.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — mais de 50 widgets com
  props e exemplos
- [Blocos](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — três estruturas de aplicação
- [Tema](./theme.md) — paleta, tipografia, modo escuro
- [Formulários](./forms.md) — padrões de formulário orientados a esquema
- [Catálogo de hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — o cliente RPC
- [netron-react](../netron/react.md) — hooks React para RPC
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
