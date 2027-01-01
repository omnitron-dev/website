---
sidebar_position: 1
id: "pt-br/frontend/prism/index"
slug: "/pt-br/docs/frontend/prism"
title: "Visão geral"
description: "Design system para frontends React em produção — MUI v9 + Prism."
locale: "pt-br"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> é o design system. Componentes pré-compostos e
sensíveis ao tema, além de blocos completos de interface para construir
frontends React em produção — baseado em **MUI v9** + **React 19**,
integrado com **react-hook-form + zod**, pronto para **Vite /
Next / Remix** desde o primeiro momento.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloque os provedores e os componentes interativos do Prism na
fronteira do cliente (*client boundary*). Os pontos de entrada de UI publicados declaram `"use client"`.
Pontos de entrada neutros ao servidor sem `"use client"` (e sem dependência em tempo de execução de React ou MUI)
incluem `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` e
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Padrões do React 19 + MUI v9"}
O Prism utiliza os padrões mais recentes de ambos os projetos base:

- **Sem `forwardRef`** — o React 19 encaminha `ref` diretamente por meio das props,
  portanto cada componente recebe `ref` como uma prop normal.
- **API `slotProps`** — a substituta na v9 para as famílias legadas
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado com `size={{ xs, sm, md }}`** — a forma abreviada da v1
  `<Grid item xs={...}>` foi removida.
- **Classes de posição para controles agrupados** —
  `ToggleButtonGroup` e `ButtonGroup` marcam os elementos filhos com
  `firstButton` / `middleButton` / `lastButton`; as sobrescritas de tema
  visam essas classes em vez do seletor de irmãos obsoleto
  `:not(:first-of-type)`.

Consulte [Componentes → Refs (React 19)](./components.md#refs-react-19)
e [Componentes → Slot props do MUI v9](./components.md#mui-v9-slot-props)
para ver o guia rápido de migração do lado do consumidor.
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

Escolha o nível que corresponde à sua necessidade:

- [**Blocos**](./blocks.md) — copie um `<DashboardBlock>`, preencha os
  slots e entregue uma tela.
- [**Layouts**](./layouts.md) — controle o roteamento; use
  `<DashboardLayout>` como estrutura base.
- [**Componentes**](./components.md) — monte a partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografia, sombras,
  densidade e modo escuro.
- [**Formulários**](./forms.md) — formulários orientados a esquema com `<Field>` +
  `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — todos os 55 hooks React.
- [**Mapas**](./maps.md) — mapa MapLibre auto-hospedado, marcadores,
  seletor de ponto e camada de cobertura.

## Exportações de subcaminho {#subpath-exports}

Os subcaminhos públicos são exportações explícitas de pacote com declarações JavaScript e
TypeScript correspondentes. Por exemplo, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` e `./components/map` estão disponíveis.
Um diretório de código-fonte por si só não cria um caminho de importação público; não há
exportações de componentes com curinga (*wildcard*).

Importações nomeadas da raiz ou de `./components` descartam módulos de componentes não utilizados.
Importar `Card` não retém o editor, os mapas ou os motores de gráficos. Escolha um
subcaminho público quando isso tornar mais clara a fronteira de carregamento lento (*lazy-loading*) de uma rota. Editores,
mapas, documentos de pesquisa e seletores de emoji devem carregar com as rotas que os
utilizam.

Importe explicitamente as entradas documentadas de `styles.css` para componentes que precisam de CSS;
esses estilos permanecem com efeitos colaterais (*side-effectful*) e sobrevivem à otimização de produção, enquanto
as declarações `.d.ts` publicadas removem importações internas de CSS com efeito colateral e
mantêm a ampliação de tipos da store Immer do Zustand. O registro de localidade (*locale*) do calendário permanece com o seu componente. O CI compila consumidores a partir do
arquivo real do pacote e verifica tanto a remoção de dependências não utilizadas quanto a
preservação das dependências de calendário, mapa e folhas de estilo. Execute
`pnpm check:packages` após a compilação do workspace (ou `pnpm -F @omnitron-dev/prism run test:dist`
para inspecionar diretamente os pontos de entrada compilados, importações estáticas e orçamentos de bytes).
Meça os chunks finais da aplicação separadamente: o tamanho depende dos componentes
selecionados, das dependências pares (*peers*) e das fronteiras de rota.


| Subcaminho | O que exporta |
| ------- | --------------- |
| `@omnitron-dev/prism` | Importações nomeadas em toda a API pública; módulos não utilizados são descartados |
| `@omnitron-dev/prism/ui` | Primitivos curados do MUI v9 (118 exportações), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, paleta, tipografia, sombras, predefinições, utilitários de cor, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Sobrescritas de tema compartilhadas da marca Omnitron (`omnitronTheme`), tokens e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` e mais de 45 ícones semânticos |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (aceita `muiLocale`), `<ProviderStack>`, combinadores de provedores (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), auxiliares ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` com LTR fixo, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` sem incluir `stylis-plugin-rtl` no bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Visualizações de autenticação autônomas (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Importações nomeadas do catálogo de componentes (mais 38 subcaminhos por componente em `/components/*` — consulte [Catálogo de componentes](./components.md#opt-in-component-imports) — e 5 subcaminhos `styles.css` com efeito colateral para `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` sem seletores de data/hora ou bundles de editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (carregado sob demanda com PMTiles na montagem), marcadores, camadas (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e busca de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` com blocos de código com destaque de sintaxe, como seu próprio chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` com blocos de código editáveis simples — omite gramáticas do lowlight e seletor de linguagem |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` somente leitura e `registerTipTapNode` sem dependências do editor |
| `@omnitron-dev/prism/components/markdown-view` | Renderizador sanitizado de Markdown + HTML `<MarkdownView>` sem gramáticas de destaque de sintaxe |
| `@omnitron-dev/prism/components/emoji` | Renderizador de glifos `<Emoji>` sem o catálogo de busca do seletor de emoji |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` isolado — o conjunto de dados tem cerca de 80 kB gzipado |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` sem a barra completa de filtros ou o barrel de ícones |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pílula de status autônoma |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutro ao servidor (sem `"use client"`, sem React ou MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitários neutros ao servidor para formatação de decimais e valores de criptomoedas (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Auxiliares de formulário orientados a esquema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Todos os 55 hooks React |
| `@omnitron-dev/prism/state` | Fábrica de stores baseada em Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provedor e controles de simulação de visão |
| `@omnitron-dev/prism/netron` | Netron RPC unificado, tipos de leitura limitada (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guardas de autenticação, UI de conexão (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transportes de token e hooks |
| `@omnitron-dev/prism/http` | Auxiliares de requisição HTTP neutros ao servidor (`createHttpClient`, `http`; além do tipo `HttpClient`) |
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

`<PrismProvider>` constrói o tema por conta própria — você não chama
`createPrismTheme()` para passá-lo depois, e não há nenhuma prop `theme`
para recebê-lo. Ele lê a store de configurações (persistida, para que as
escolhas do próprio usuário sobrevivam a um recarregamento), recorre a
`defaultSettings` para qualquer item não definido, resolve `mode: 'system'`
de acordo com a preferência do sistema operacional e chama `createPrismTheme()` com
o resultado. O console da Omnitron fornece `mode`, `preset` e
`direction` por meio dessa interface de configurações.

`defaultSettings` aceita `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` e
`navLayout`. Para ajustes específicos no nível do MUI, use `themeOverrides`, que é
mesclado ao tema gerado; `config` transporta configurações que não são de
tema. `createPrismTheme()` é exportado para construir um
tema fora do provedor (uma árvore MUI isolada, um teste de snapshot),
e não para passá-lo de volta para dentro dele.

Além do tema, o provedor configura o `CacheProvider` do Emotion, o
`ThemeProvider` do MUI, o `PrismContext`, o `LocalizationProvider` do dayjs
(`dateAdapterLocale`, `dateLocaleText`), estilos globais de filtro de visão e o
`CssBaseline`. Ele **não** monta `<SnackbarProvider>` nem
`<PrismIconProvider>` — monte `<SnackbarProvider>` explicitamente ao chamar
`useSnackbar()`, e `<PrismIconProvider>` ao sobrescrever a família de ícones
semânticos.

Para aplicativos mais sofisticados, use `<ProviderStack>` (ou `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` de `@omnitron-dev/prism/core`) para compor vários
provedores em camadas de forma limpa:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Gerenciamento de estado — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

O Prism oferece fábricas de stores baseadas em Zustand (Immer + DevTools +
persistência opcional em localStorage integrados). Use
`createPrismStore` para estado geral e `createPersistedStore`
para estado persistido com migração consciente de versão:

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
mais um callback `migrate` nas opções de persistência:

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

Quando você incrementa `version`, o estado persistido de versões mais antigas
passa por `migrate` antes de ser adotado. (Veja também os
auxiliares de configurações versionadas em `@omnitron-dev/prism/state`.)

## Acessibilidade {#accessibility}

`@omnitron-dev/prism/accessibility` exporta simulação de visão por meio de
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulte [Acessibilidade](./accessibility.md) para ver
a superfície real e um fluxo de trabalho de verificação no nível da aplicação.

## Integração com Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Bindings pré-configurados de autenticação e UI para aplicações que se comunicam com um backend Titan via Netron:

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

Para configurações multi-backend:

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

O ponto de entrada `@omnitron-dev/prism/netron` também reexporta componentes de UI para estado de conexão e autorização (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transportes de token do cliente (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware de erros de autenticação (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) e os hooks React `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` com `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — importe `useQueries`, `LocalTokenStorage` e `MemoryTokenStorage` diretamente de `@omnitron-dev/netron-react` ou `@omnitron-dev/netron-browser`). Veja [netron/react](../netron/react.md) para a referência completa de hooks.

## CLI — binário `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

A CLI usa templates de `templates/` (incluídos no pacote) junto com o esquema em `registry.json` para os metadados dos componentes disponíveis.

## Boas práticas {#best-practices}

- **Escolha a menor camada.** Um [`<DashboardBlock>`](./blocks.md) é mais rápido do que compor a partir de 12 componentes, mas restringe você à sua API de props. Desça para [`<DashboardLayout>`](./layouts.md) + componentes quando precisar de flexibilidade.
- **Um `<PrismProvider>` por aplicação.** Múltiplos providers criam contextos de tema conflitantes e duplicam regras de `CssBaseline`.
- **Use os pontos de entrada declarados.** Consulte o [índice da API](../../reference/api-index.mdx); caminhos arbitrários por componente não são publicados.
- **Use formulários orientados a esquema.** [`<Field>` + `SchemaProvider`](./forms.md) gera uma UX consistente sem boilerplate por campo.
- **Exiba erros de formulário inline com `<FormAlert>`**; reserve toasts (`<Snackbar>`) para eventos transitórios em segundo plano.
- **Prefira `createPrismStore` / `createPersistedStore` em vez de Zustand puro** para qualquer estado que persiste — os helpers de configurações versionadas lidam com as migrações.

### Guias adicionais {#further-guides}

- [Estado e persistência](./state.md) — stores, hidratação e migrações.
- [Cliente HTTP](./http.md) — requisições REST, cancelamento e interceptadores.
- [CLI de componentes](./cli.md) — copie e mantenha o código-fonte local dos componentes.
- [Índice da API](../../reference/api-index.mdx) — todas as exportações públicas declaradas.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — mais de 50 widgets com props + exemplos
- [Blocos](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) — três shells de aplicação
- [Tema](./theme.md) — paleta, tipografia, modo escuro
- [Formulários](./forms.md) — padrões de formulário orientados a esquema
- [Catálogo de hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — o cliente RPC
- [netron-react](../netron/react.md) — hooks React para RPC
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
