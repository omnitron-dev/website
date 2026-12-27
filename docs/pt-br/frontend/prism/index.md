---
sidebar_position: 1
id: "pt-br/frontend/prism/index"
slug: "/pt-br/docs/frontend/prism"
title: "Visão geral"
description: "Sistema de design para frontends React em produção — MUI v9 + Prism."
locale: "pt-br"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> é o sistema de design. Componentes pré-compostos e
cientes do tema, além de blocos completos de interface para construir frontends
React em produção — desenvolvido sobre **MUI v9** + **React 19**, integrado com
**react-hook-form + zod**, pronto para **Vite / Next / Remix** desde o início.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloque os provedores e os componentes interativos do
Prism na fronteira do cliente. Os pontos de entrada de UI publicados declaram
`"use client"`. Importe `@omnitron-dev/prism/http` diretamente para chamadas HTTP
no lado do servidor.

:::tip{title="Padrões idiomáticos do React 19 + MUI v9"}
O Prism utiliza os padrões mais recentes de ambos os projetos upstream:

- **Sem `forwardRef`** — o React 19 encaminha `ref` diretamente via props,
  portanto todo componente aceita `ref` como uma prop normal.
- **API `slotProps`** — a substituta da v9 para as famílias legadas
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado com `size={{ xs, sm, md }}`** — o atalho
  `<Grid item xs={...}>` da v1 foi removido.
- **Classes de posição para controles agrupados** —
  `ToggleButtonGroup` e `ButtonGroup` marcam os filhos com
  `firstButton` / `middleButton` / `lastButton`; as sobrescritas de tema
  visam essas classes em vez do seletor de irmão depreciado
  `:not(:first-of-type)`.

Veja [Componentes → Refs (React 19)](./components.md#refs-react-19)
e [Componentes → Slot props do MUI v9](./components.md#mui-v9-slot-props)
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
  slots e entregue uma tela.
- [**Layouts**](./layouts.md) — controle o roteamento; use
  `<DashboardLayout>` como estrutura base.
- [**Componentes**](./components.md) — monte a interface a partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografia, sombras,
  densidade, modo escuro.
- [**Formulários**](./forms.md) — formulários baseados em schema com `<Field>` +
  `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — todos os 48 hooks React.
- [**Mapas**](./maps.md) — mapa MapLibre auto-hospedado, marcadores,
  seletor de pontos e camada de cobertura.

## Exportações de subpath {#subpath-exports}

Subpaths públicos são exportações explícitas de pacote com declarações
JavaScript e TypeScript correspondentes. Por exemplo, `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` e
`./components/map` estão disponíveis. Um diretório de código-fonte por si só
não cria um caminho de importação público; não há exportações curinga de
componentes.

Importações nomeadas a partir da raiz ou de `./components` descartam módulos de
componentes não utilizados. Importar `Card` não retém o editor, os mapas nem os
motores de gráficos. Escolha um subpath público quando isso tornar mais clara a
fronteira de carregamento tardio (lazy loading) de uma rota. Editores, mapas,
documentos de pesquisa e seletores de emoji devem ser carregados junto com as
rotas que os utilizam.

Importe explicitamente as entradas `styles.css` documentadas para componentes
que precisam de CSS; esses estilos mantêm efeitos colaterais e sobrevivem à
otimização de produção. O registro de localidade do calendário permanece junto
ao seu componente. O CI compila consumidores a partir do pacote real arquivado e
verifica tanto a remoção de dependências não utilizadas quanto a preservação das
dependências de calendário, mapa e folhas de estilo. Execute
`pnpm check:packages` após o build do workspace para repetir essa verificação.
Meça os chunks finais da aplicação separadamente: o tamanho depende dos
componentes selecionados, das dependências peer e das fronteiras de rota.


| Subpath | O que exporta |
| ------- | ------------- |
| `@omnitron-dev/prism` | Importações nomeadas em toda a API pública; módulos não utilizados são descartados |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, tipografia, sombras, predefinições |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, primitivas de contexto |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Importações nomeadas do catálogo de componentes |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, marcadores, camadas e busca de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` isolado, como seu próprio chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` isolado — o conjunto de dados tem ~80 kB gz |
| `@omnitron-dev/prism/forms` | Helpers de formulário baseados em schema |
| `@omnitron-dev/prism/hooks` | 48 hooks React |
| `@omnitron-dev/prism/state` | Fábrica de stores baseada em Zustand |
| `@omnitron-dev/prism/accessibility` | Provedor e controles de simulação de visão |
| `@omnitron-dev/prism/netron` | Bindings de autenticação/UI do Netron pré-configurados |
| `@omnitron-dev/prism/http` | Helpers de requisição HTTP |
| `@omnitron-dev/prism/cli` | Helpers de CLI (usados pelo binário `prism`) |

O tree-shaking funciona em cada subpath — importe o menor escopo que o seu
bundler precisar.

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
`createPrismTheme()` para passá-lo manualmente, e não há uma prop `theme` para
recebê-lo. Ele lê a store de configurações (persistida, de modo que as
escolhas do próprio usuário sobrevivem a um recarregamento), recorre a
`defaultSettings` para qualquer item não definido, resolve `mode: 'system'` com
base na preferência do sistema operacional e chama `createPrismTheme()` com o
resultado. O console do Omnitron fornece `mode`, `preset` e `direction` por
meio dessa interface de configurações.

`defaultSettings` aceita `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` e `navLayout`. Para ajustes no nível do MUI,
use `themeOverrides`, que é mesclado ao tema gerado; `config` transporta
configurações que não pertencem ao tema. `createPrismTheme()` é exportado para
construir um tema fora do provedor (uma árvore MUI isolada, um teste de
snapshot), e não para alimentá-lo de volta.

Além do tema, o provedor configura o `ThemeProvider` do MUI, o `CssBaseline`, o
host de snackbar, o registro de ícones e o contexto de localização
(`dateAdapterLocale`, `dateLocaleText`).

Para aplicações mais sofisticadas, use `<ProviderStack>` para empilhar
múltiplos provedores de forma limpa:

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

O Prism inclui fábricas de stores baseadas em Zustand (com Immer + DevTools +
persistência opcional em localStorage integrados). Use `createPrismStore` para
estado geral e `createPersistedStore` para estado persistido com migração
ciente de versão:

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

Para preferências persistidas com migrações, passe uma `version` junto com um
callback `migrate` por meio das opções de persistência:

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
passa por `migrate` antes de ser adotado. (Veja também os helpers de
configurações versionadas em `@omnitron-dev/prism/state`.)

## Acessibilidade {#accessibility}

`@omnitron-dev/prism/accessibility` exporta simulação de visão por meio de
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Veja [Acessibilidade](./accessibility.md) para conhecer
a superfície real e um fluxo de verificação em nível de aplicação.

## Integração com Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Bindings de autenticação + UI pré-configurados para aplicações que se comunicam
com um backend Titan via Netron:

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

Os bindings reexportam os hooks de `@omnitron-dev/netron-react` — veja
[netron/react](../netron/react.md) para a referência completa de hooks.

## CLI — binário `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

A CLI usa templates de `templates/` (distribuídos com o pacote) além do schema
em `registry.json` para os metadados de componentes disponíveis.

## Boas práticas {#best-practices}

- **Escolha a menor camada.** Um [`<DashboardBlock>`](./blocks.md) é mais
  rápido do que compô-lo a partir de 12 componentes, mas restringe você à sua
  API de props. Desça para [`<DashboardLayout>`](./layouts.md) + componentes
  quando precisar de flexibilidade.
- **Um `<PrismProvider>` por aplicação.** Múltiplos provedores criam hosts de
  snackbar duplicados e contextos de tema confusos.
- **Use pontos de entrada declarados.** Consulte o [índice da API](../../reference/api-index.mdx);
  caminhos arbitrários por componente não são publicados.
- **Use formulários orientados por schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produz uma UX consistente com zero código
  repetitivo por campo.
- **Exiba erros de formulário inline com `<FormAlert>`**; reserve toasts
  (`<Snackbar>`) para eventos transitórios em segundo plano.
- **`createPrismStore` / `createPersistedStore` em vez de Zustand puro** para
  qualquer estado que persista — os helpers de configurações versionadas
  cuidam das migrações.

### Guias adicionais {#further-guides}

- [Estado e persistência](./state.md) — stores, hidratação e migrações.
- [Cliente HTTP](./http.md) — requisições REST, cancelamento e interceptadores.
- [CLI de componentes](./cli.md) — copie e mantenha o código-fonte local de componentes.
- [Índice da API](../../reference/api-index.mdx) — todas as exportações públicas declaradas.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — mais de 50 widgets com props + exemplos
- [Blocos](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) — três estruturas base de aplicação
- [Tema](./theme.md) — paleta, tipografia, modo escuro
- [Formulários](./forms.md) — padrões de formulário baseados em schema
- [Catálogo de hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — o cliente RPC
- [netron-react](../netron/react.md) — hooks React para RPC
- [Visão geral do frontend](../overview.md) — o panorama dos três pacotes
