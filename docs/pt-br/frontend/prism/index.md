---
sidebar_position: 1
id: "pt-br/frontend/prism/index"
slug: "/pt-br/docs/frontend/prism"
title: "Visão geral"
description: "Design system para frontends React em produção — MUI v9 + Prism."
locale: "pt-br"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> é o design system. Componentes pré-compostos
com suporte a temas e blocos completos de UI para construir
frontends React em produção — construído sobre **MUI v9** + **React 19**,
integrado com **react-hook-form + zod** e pronto para **Vite /
Next / Remix** desde o início.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloque os provedores e componentes interativos do Prism
na fronteira do cliente. Os pontos de entrada de UI publicados declaram `"use client"`.
Pontos de entrada neutros para servidor sem `"use client"` (e sem dependência de
runtime do React ou MUI) incluem `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` e
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Padrões idiomáticos do React 19 + MUI v9"}
O Prism usa os padrões mais recentes de ambos os upstreams:

- **Sem `forwardRef`** — o React 19 encaminha `ref` diretamente
  pelas props, então todo componente aceita `ref` como uma prop normal.
- **API `slotProps`** — a substituta da v9 para as famílias legadas
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado com `size={{ xs, sm, md }}`** — a abreviação
  `<Grid item xs={...}>` da v1 foi removida.
- **Classes de posição para controles agrupados** —
  `ToggleButtonGroup` e `ButtonGroup` marcam os filhos com
  `firstButton` / `middleButton` / `lastButton`; as sobrescritas de tema
  miram essas classes em vez do seletor de irmãos obsoleto
  `:not(:first-of-type)`.

Veja [Componentes → Refs (React 19)](./components.md#refs-react-19)
e [Componentes → Props de slot do MUI v9](./components.md#mui-v9-slot-props)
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

- [**Blocos**](./blocks.md) — copie um `<DashboardBlock>`, preencha
  os slots e publique uma tela.
- [**Layouts**](./layouts.md) — controle o roteamento; use
  `<DashboardLayout>` como estrutura base.
- [**Componentes**](./components.md) — monte a interface com `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografia, sombras,
  densidade, modo escuro.
- [**Formulários**](./forms.md) — formulários orientados a esquema com `<Field>` +
  `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — todos os 55 hooks React.
- [**Mapas**](./maps.md) — mapa MapLibre auto-hospedado, marcadores,
  seletor de pontos e camada de cobertura.

## Exportações de subcaminhos {#subpath-exports}

Subcaminhos públicos são exportações explícitas do pacote com declarações
JavaScript e TypeScript correspondentes. Por exemplo, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` e `./components/map` estão disponíveis.
Um diretório-fonte por si só não cria um caminho de importação público; não há
exportações curinga de componentes.

Importações nomeadas a partir da raiz ou de `./components` descartam módulos de componentes não utilizados.
Importar `Card` não retém os motores de editor, mapas ou gráficos. Escolha um
subcaminho público quando isso tornar mais clara a fronteira de lazy-loading de uma rota. Editores,
mapas, documentos de pesquisa e seletores de emoji devem carregar junto com as rotas que os
utilizam.

Importe explicitamente as entradas documentadas de `styles.css` para componentes que precisam de CSS;
esses estilos mantêm seus efeitos colaterais e sobrevivem à otimização de produção, enquanto
as declarações `.d.ts` publicadas removem importações CSS internas com efeito colateral e
preservam a extensão de tipos da store Immer do Zustand. O registro de localidade do calendário permanece junto ao seu componente. O CI compila consumidores a partir do
arquivo real do pacote e verifica tanto a remoção de dependências não utilizadas quanto a
preservação das dependências de calendário, mapa e folhas de estilo. Execute
`pnpm check:packages` após o build do workspace (ou `pnpm -F @omnitron-dev/prism run test:dist`
para inspecionar diretamente os pontos de entrada compilados, importações estáticas e orçamentos de bytes).
Meça os chunks finais da aplicação separadamente: o tamanho depende dos componentes
selecionados, das dependências peer e das fronteiras de rota.


| Subcaminho | O que exporta |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Importações nomeadas de toda a API pública; módulos não utilizados são descartados |
| `@omnitron-dev/prism/ui` | Primitivos selecionados do MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, tipografia, sombras, predefinições, utilitários de cor, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Sobrescritas de tema compartilhadas da marca Omnitron (`omnitronTheme`), tokens e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` e mais de 45 ícones semânticos |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinadores de provedores (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), auxiliares ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` fixo em LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` sem incluir `stylis-plugin-rtl` no bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Importações nomeadas do catálogo de componentes (além de 37 subcaminhos por componente em `/components/*` — veja [Catálogo de componentes](./components.md#opt-in-component-imports) — e 5 subcaminhos `styles.css` com efeito colateral para `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (carregado sob demanda com PMTiles na montagem), marcadores, camadas (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e busca de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` com blocos de código com destaque de sintaxe, em seu próprio chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` com blocos de código editáveis simples — omite gramáticas do lowlight e seletor de linguagem |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` somente leitura e `registerTipTapNode` sem dependências do editor |
| `@omnitron-dev/prism/components/markdown-view` | Renderizador `<MarkdownView>` sanitizado de Markdown + HTML sem gramáticas de destaque de sintaxe |
| `@omnitron-dev/prism/components/emoji` | Renderizador de glifos `<Emoji>` sem o catálogo de busca do seletor de emojis |
| `@omnitron-dev/prism/components/emoji-picker` | Apenas `<EmojiPicker>` — o conjunto de dados tem ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` sem a barra de ferramentas de filtros completa nem o barrel de ícones |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Pílula de status independente `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutro para servidor (sem `"use client"`, sem React nem MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitários neutros para servidor de formatação de decimais e valores de criptomoedas (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Auxiliares de formulário orientados a esquema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Todos os 55 hooks React |
| `@omnitron-dev/prism/state` | Fábrica de stores baseada em Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provedor e controles de simulação de visão |
| `@omnitron-dev/prism/netron` | RPC Netron unificado, tipos de leitura limitada (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guardas de autenticação, UI de conexão (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transportes de token e hooks |
| `@omnitron-dev/prism/http` | Auxiliares de fetcher HTTP neutros para servidor (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Auxiliares de CLI (usados pelo binário `prism`) |

O tree-shaking funciona em todos os subcaminhos — importe o menor escopo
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
`createPrismTheme()` para passá-lo adiante, e não existe nenhuma prop `theme`
para recebê-lo. Ele lê a store de configurações (persistida, para que as
escolhas do usuário sobrevivam a um recarregamento), recorre a
`defaultSettings` para qualquer valor não definido, resolve `mode: 'system'`
com base na preferência do sistema operacional e chama `createPrismTheme()` com
o resultado. O console do Omnitron fornece `mode`, `preset` e
`direction` por meio dessa interface de configurações.

`defaultSettings` aceita `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` e
`navLayout`. Para ajustes no nível do MUI, use `themeOverrides`, que é
mesclado ao tema gerado; `config` carrega configurações não relacionadas ao
tema. `createPrismTheme()` é exportado para construir um
tema fora do provedor (uma árvore MUI independente, um teste de
snapshot), não para injetar um tema de volta nele.

Além do tema, o provedor configura o `CacheProvider` do Emotion, o
`ThemeProvider` do MUI, o `PrismContext`, o `LocalizationProvider` do dayjs
(`dateAdapterLocale`, `dateLocaleText`), os estilos globais de filtro de visão e
o `CssBaseline`. Ele **não** monta `<SnackbarProvider>` nem
`<PrismIconProvider>` — monte `<SnackbarProvider>` explicitamente ao chamar
`useSnackbar()` e `<PrismIconProvider>` ao sobrescrever a família de ícones
semânticos.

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

O Prism oferece fábricas de stores baseadas em Zustand (com Immer + DevTools +
persistência opcional em localStorage integrados). Use
`createPrismStore` para estado geral e `createPersistedStore`
para estado persistido com migração orientada por versão:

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

Para preferências persistidas com migrações, passe uma propriedade `version`
e um callback `migrate` por meio das opções de persistência:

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
`getVisionModeStyles`. Veja [Acessibilidade](./accessibility.md) para
conhecer a superfície real da API e um fluxo de verificação em nível de aplicação.

## Integração com Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vínculos pré-configurados de autenticação + UI para aplicações que se comunicam com um
backend Titan via Netron:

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

O ponto de entrada `@omnitron-dev/prism/netron` também reexporta componentes de UI de
estado de conexão e autorização (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transportes de token no cliente (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middlewares de erro de autenticação (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (com `SensitiveQueryOptions`)
e todos os hooks de `@omnitron-dev/netron-react` — veja
[netron/react](../netron/react.md) para a referência completa de hooks.

## CLI — binário `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

A CLI usa modelos de `templates/` (distribuídos com o
pacote) junto com o esquema em `registry.json` para os metadados dos
componentes disponíveis.

## Boas práticas {#best-practices}

- **Escolha a menor camada.** Um [`<DashboardBlock>`](./blocks.md)
  é mais rápido do que compô-lo a partir de 12 componentes, mas restringe
  você à API de props dele. Recorra ao [`<DashboardLayout>`](./layouts.md)
  + componentes quando precisar de flexibilidade.
- **Um `<PrismProvider>` por aplicação.** Múltiplos provedores criam
  contextos de tema conflitantes e duplicam regras de `CssBaseline`.
- **Use os pontos de entrada declarados.** Consulte o [índice da API](../../reference/api-index.mdx);
  caminhos arbitrários por componente não são publicados.
- **Use formulários orientados a esquema.** [`<Field>` +
  `SchemaProvider`](./forms.md) gera uma UX consistente sem nenhum
  boilerplate por campo.
- **Exiba erros de formulário inline com `<FormAlert>`**; reserve
  toasts (`<Snackbar>`) para eventos transitórios em segundo plano.
- **Prefira `createPrismStore` / `createPersistedStore` ao Zustand
  puro** para qualquer estado persistido — os auxiliares de configurações
  versionadas cuidam das migrações.

### Guias adicionais {#further-guides}

- [Estado e persistência](./state.md) — stores, hidratação e migrações.
- [Cliente HTTP](./http.md) — requisições REST, cancelamento e interceptadores.
- [CLI de componentes](./cli.md) — copie e mantenha o código-fonte local dos componentes.
- [Índice da API](../../reference/api-index.mdx) — todas as exportações públicas declaradas.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — mais de 50 widgets com
  props + exemplos
- [Blocos](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — três shells de aplicação
- [Tema](./theme.md) — paleta, tipografia, modo escuro
- [Formulários](./forms.md) — padrões de formulário com suporte a esquemas
- [Catálogo de hooks](./hooks-catalog.md) — hooks do React
- [netron-browser](../netron/browser.md) — o cliente RPC
- [netron-react](../netron/react.md) — hooks do React para RPC
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
