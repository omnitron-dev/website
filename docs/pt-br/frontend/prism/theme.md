---
sidebar_position: 7
id: "pt-br/frontend/prism/theme"
slug: "/pt-br/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografia, sombras, modo escuro, predefinições."
locale: "pt-br"
canonicalId: "frontend/prism/theme"
canonicalSha256: "f22ea63bcdecddf8"
---

# Tema {#theme}

O tema do Prism é o tema do MUI v9 + extensões (sombras personalizadas,
tokens de densidade, predefinições de marca, substituição da cor primária em tempo de execução).
A fábrica é `createPrismTheme` — ela constrói um tema completo do MUI a partir de
um pequeno conjunto de opções de alto nível.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> A maioria dos aplicativos nunca chama `createPrismTheme` diretamente — `<PrismProvider>`
> constrói o tema a partir da store de configurações para você. Recorra à fábrica
> quando precisar de um tema fora do React (SSR, Storybook, testes).

## Paleta {#palette}

`createPrismTheme` não recebe um objeto `palette` bruto do MUI. Em vez disso, você
escolhe um `preset` e (opcionalmente) uma `primaryColor`, e o Prism constrói a
paleta completa — incluindo esquemas de cores claro/escuro e variantes de canal —
para você. O `theme.palette` resultante é uma paleta padrão do MUI:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Para definir a cor da marca, passe `primaryColor: '#7c4dff'` — o Prism deriva
os tons claro/escuro e o texto de contraste. Para uma personalização mais profunda,
repasse opções brutas do MUI por meio da opção `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens semânticos de cor {#semantic-colour-tokens}

Evite códigos hexadecimais no código do aplicativo — use tokens do tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Isso mantém o modo escuro funcionando automaticamente e permite alterar o visual
sem mexer no código dos componentes.

### Superfícies de status legíveis {#readable-status-surfaces}

Alertas padrão e suaves, chips suaves e rótulos suaves compartilham uma única política
de contraste. O Prism compara os tons semânticos de cor com seu preenchimento
translúcido composto sobre `background.paper`, selecionando um tom com contraste mínimo
de 4.5:1 quando disponível. Ele preserva o token de cor e emite as regras para ambos
os esquemas, de modo que prefixos personalizados de variáveis CSS e a alternância dinâmica entre claro/escuro
continuem funcionando. Isso também cobre `Alert` e `Chip` do MUI usados diretamente sob
`PrismProvider` ou `createPrismTheme`.

Paletas personalizadas podem usar papéis tonais comuns do MUI ou a escala escura
invertida do Prism. Quando nenhum dos tons fornecidos é legível, ou quando uma cor
só pode ser resolvida pelo navegador, o Prism usa `text.primary`. Rótulos invertidos
usam a superfície branca e o fallback de texto cinza do tema. Cores resolvidas pelo navegador,
fundos de elementos pais personalizados e substituições via `sx` na aplicação ainda
exigem verificação de contraste na interface final; o cálculo assume um
`background.paper` opaco sob o preenchimento translúcido.

A prop `color` de um alerta substitui sua aparência; `severity` continua selecionando seu
significado e ícone. Por exemplo, `<Alert severity="warning" color="error">`
usa a paleta de erro com o ícone de aviso. Use texto além da cor
para explicar o estado.

## Tipografia {#typography}

O Prism define três famílias de fontes (`typography.fontFamily` em
`@omnitron-dev/prism/theme`) e define `CreatePrismThemeOptions.fontSize`
por padrão como **`16`** px (limitado a `12–20`):

- **`primary`** (corpo e interface): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (títulos `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (código e dados tabulares): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

Aplique via `<Typography>` ou `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espaçamento {#spacing}

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixels. A
abreviação `sx` interpreta números em unidades de espaçamento:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenção: use a unidade de espaçamento (`p: 2`) em vez de valores em pixels
(`p: '16px'`) — isso mantém o ritmo consistente e ajustável.

## Forma e sombras {#shape--shadows}

Defina o raio base por meio da opção `borderRadius` (um número em px) —
`createPrismTheme({ borderRadius: 8 })`. Ele aparece como `theme.shape.borderRadius`
no tema do MUI resultante. As sombras usam a tupla padrão de 25 níveis `shadows` do MUI
gerada por `createShadows(primaryColor?, opacityMultiplier?)` (mais
`darkShadow` para superfícies escuras; `PrismTheme` **não** anexa um
objeto `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Use `<Paper elevation={N}>` ou `sx={{ boxShadow: 2 }}` para escolher um nível de
`theme.shadows`. `@omnitron-dev/prism/theme` também exporta auxiliares de cor e mixin,
incluindo `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` e keyframes de animação (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Modo escuro {#dark-mode}

O Prism compila ambos os esquemas de cores do MUI. Um componente usa variáveis CSS para
cores e `theme.applyStyles('dark', styles)` para regras específicas de cada esquema;
ele não deve escolher seus estilos renderizados usando `theme.palette.mode`.

`PrismProvider` oferece suporte a três modelos explícitos de propriedade:

| Responsável | Configuração do provider | Atualização da preferência |
| --- | --- | --- |
| Configurações da aplicação | Sem props de modo | `usePrismContext().setMode()` ou a store de configurações |
| Componente pai | `mode` e `onModeChange` | O pai atualiza a prop controlada |
| Preferência do site | `modeStorageKey` e `defaultMode` opcional | `usePrismContext().setMode()`; o MUI nativo persiste e sincroniza |

Não combine `mode` com `modeStorageKey`. A seleção controlada nunca grava na
store global de configurações do Prism. A preferência é `light`, `dark` ou `system`;
`theme.palette.mode` é a paleta resolvida. `toggleMode()` escolhe a paleta
resolvida oposta, enquanto `setMode('system')` restaura o acompanhamento do sistema operacional.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Pré-visualizar uma mudança antes de salvar {#preview-before-saving}

`PrismProvider` aceita uma prop `appearance` para formulários em que a pessoa deseja
pré-visualizar mudanças de cor, contraste, predefinição ou tamanho de fonte antes de escolher **Salvar**. Mantenha
o rascunho no formulário. Passe apenas os campos em pré-visualização e passe `mode`
separadamente ao pré-visualizar o modo claro ou escuro. **Cancelar** limpa o rascunho e
restaura a aparência salva. Recarregar a página também descarta o rascunho.

Para salvar uma preferência remota, aguarde o servidor aceitar o rascunho e, em seguida,
aplique os valores confirmados com `useSettingsStore.getState().updateSettings(values)`.
Se o salvamento falhar, mantenha o rascunho disponível para tentar novamente. [Implementação do provider](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Prevenção de flash do tema errado (SSR) {#flash-of-wrong-theme-prevention-ssr}

Use a mesma configuração de `PrismProvider` (`modeStorageKey` e `defaultMode`)
no layout do servidor e na árvore do cliente, e renderize `PrismThemeScript` antes do
conteúdo visível. Ele usa o `InitColorSchemeScript` do MUI e o seletor real do
provider; não adicione um bootstrap separado para o site, listener de storage ou paleta CSS.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Ambas as paletas estão presentes no HTML estático. O pequeno script inicial seleciona
a preferência salva antes que o React carregue. Um padrão explícito `system` também emite
um fallback de mídia CSS para leitores sem JavaScript ou sem acesso ao storage. Preferências
explícitas de claro/escuro e modos forçados têm precedência. O script aceita um
`nonce` de CSP; quando renderizado fora de um provider, passe o `attribute` correspondente.

Em um renderizador coletor como o Lumen, o Prism também fornece uma regra de
canvas de baixa prioridade para o seletor padrão de classe ou atributo de dados. Com um fundo
de paleta literal, o navegador consegue pintar o modo salvo antes da chegada do CSS externo.
Um fundo expresso como variável CSS ainda precisa de sua definição.
Permita o mesmo nonce tanto nas políticas de script quanto nas de estilo. Os estilos próprios
do site têm precedência.

Para verificar a primeira pintura, escolha Dark em um sistema usando Light, atrase o CSS externo
e recarregue. Inspecione o fundo do documento antes que o primeiro módulo do cliente
seja executado. Repita com as preferências invertidas e com System selecionado.

Para uma paleta da aplicação, passe `themeOverrides={({ mode }) => ({ palette: ... })}`.
A fábrica avalia esse callback para **ambos** os modos concretos, nunca `system`.
Mantenha a tipografia comum e as definições de componentes independentes do modo desse
callback. Os estilos de componentes usam `theme.vars` e `theme.applyStyles()` para que sua
marcação inicial no servidor e no cliente permaneça estável.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Predefinições {#presets}

Paletas pré-ajustadas para estéticas comuns. Selecione uma pelo nome por meio da
opção `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Predefinições disponíveis (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Cada predefinição fornece paletas claro e escuro pareadas. Sua identidade
visual não substitui o modo selecionado. Escolha uma predefinição e, em seguida, aplique
`primaryColor`, `borderRadius` e `density` por cima.

## Densidade {#density}

Três densidades ajustam espaçamento + tipografia + tamanhos dos controles:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelas, listas, formulários e diálogos respondem automaticamente. Útil para
interfaces administrativas densas em informação.

## Mixins {#mixins}

Auxiliares de estilo reutilizáveis (a maioria são funções que retornam um `CSSObject` que você
espalha em `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixins integrados (chaves no objeto `mixins`):

| Mixin | Efeito |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Preenchimento de texto em gradiente |
| `bgGradient({ direction, colors, ... })` | Fundo em gradiente linear |
| `bgBlur({ blur, color })` | Desfoque de fundo |
| `borderGradient({ color, borderWidth, borderRadius })` | Borda em gradiente |
| `maxLine({ lines, lineHeight })` | Truncamento em múltiplas linhas com reticências |
| `scrollbarStyles(theme, { autoHide: true })` | Barra de rolagem nativa tematizada; revelação ao passar o mouse/focar em ponteiros precisos |
| `hideScrollX` / `hideScrollY` | Contêineres com barra de rolagem oculta (objetos) |

(Auxiliares independentes de barra de rolagem/reticências também são exportados nominalmente:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Substituições de tema de componentes {#components-theme-overrides}

Passe substituições brutas de componentes do MUI por meio da opção `overrides`:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Útil para impor convenções em todo o projeto (por exemplo, "todos os
botões são contained, sem letras maiúsculas").

## Exportação de variáveis CSS {#css-variables-export}

Para componentes e CSS ao redor de um provider do Prism, use as variáveis emitidas pelo
MUI, como `var(--prism-palette-primary-main)`. Elas seguem o esquema de cores ativo
e o prefixo configurado sem outro gerador de temas.

`generateCssVariables(theme, config)` projeta uma única paleta resolvida em um
dicionário de variáveis separado para consumidores que não usam MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

O resultado é um objeto, não uma string de folha de estilos. No navegador, esta API também
instala a projeção no documento. Ela não fornece esquemas SSR pareados
nem substitui `PrismThemeScript`; não a execute como um segundo responsável pelo modo ao lado do
provider.

## Antipadrões {#anti-patterns}

- **Cores hexadecimais fixas nos componentes.** Use
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que o modo
  escuro e as trocas de tema funcionem.
- **`px` em todo lugar.** Use unidades de espaçamento; `rem` relativo para
  tipografia.
- **Múltiplos `<ThemeProvider>` na árvore.** Herança confusa
  e regras `CssBaseline` duplicadas.
- **`styled()` por componente para cores pontuais.** Prefira `sx`
  para casos pontuais; `styled()` para padrões recorrentes.
- **Responsáveis concorrentes pelo modo.** Escolha a store de configurações, um pai
  controlado ou a persistência nativa do site; não adicione listeners de storage/mídia por site.
- **Seletores de irmãos `:not(:first-of-type)` / `:nth-of-type`
  em `styleOverrides`.** O MUI v9 abandonou o padrão legado of-type
  em favor de classes explícitas de posição
  (`firstButton` / `middleButton` / `lastButton` em
  `ToggleButtonGroup`, marcações semelhantes em outros componentes
  agrupados). A forma of-type falha silenciosamente quando os
  consumidores adicionam elementos wrapper ou fragments; a posição de filho
  (`:first-child` / `:last-child` / `:nth-child`) é a
  substituição de uso geral quando não existe uma classe de posição.
- **Wrappers `forwardRef` no código de componentes.** O React 19
  passa `ref` pelas props automaticamente — declare
  `ref?: Ref<HTMLElement>` na interface de props e use-a
  diretamente. Sem `forwardRef`, sem `displayName` adicional.

## Identidade compartilhada do Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Tanto o Omnitron Console quanto este site de documentação compartilham seus tokens
de paleta, sobrescritas de tema do MUI e marca vetorial por meio de
`@omnitron-dev/prism/identity`:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Exportação | Finalidade |
| --- | --- |
| `omnitronTheme({ mode })` | Callback de `PrismProvider.themeOverrides` que retorna sobrescritas do MUI pareadas para os modos claro/escuro e variáveis CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Tokens brutos de cor, fonte e raio e mapa de variáveis CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marca SVG acessível com suporte a `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausando animações fora da tela ou sob `prefers-reduced-motion`) e composição de marca pareada |
| `OmnitronSplash` | Tela de carregamento em superfície completa construída em torno de `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometria bruta de caminhos SVG e marcação SVG estática para favicons ou shells SSR |

## Primitivas de UI selecionadas — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` é o ponto de entrada leve do Prism para o MUI v9 (116
exportações) destinado a consumidores que desejam primitivas tematizadas sem
incluir pacotes pesados de componentes: ele exporta `PrismThemeProvider`,
`useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, superfícies e
entradas principais do MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`,
`Typography`, `Dialog`, `Menu`, `Tooltip`, …), além de entradas localizadas de
data/hora (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`,
`datePickerEnUS`, `datePickerRuRU`).

## Famílias de ícones da aplicação {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` fornece um conjunto semântico
de ícones para layouts, editores, gráficos e slots do MUI, incluindo portals
(`@omnitron-dev/prism/icons` também exporta `createPrismIcon`, `DuotoneIcon` e
mais de 45 ícones semânticos nomeados, como `AddIcon`, `SearchIcon` e
`PanelCollapseIcon`). Sua prop `icons` aceita um `PrismIconSet` parcial; os
slots ausentes mantêm o ícone do provedor pai ou o ícone padrão integrado. Use
`Record<PrismIconName, PrismIconComponent>` para garantir a cobertura em tempo
de compilação de cada slot e `prismIconNames` para enumerá-los. Os componentes
fornecidos aceitam `SvgIconProps`, encaminham a ref do SVG e preservam a
semântica de acessibilidade do MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

A aplicação fornece e licencia sua arte gráfica. O provedor não busca ícones nem
substitui o DOM renderizado. Os slots do MUI em nível de componente e as props
explícitas de ícone têm precedência; provedores aninhados herdam o conjunto
externo.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — componentes tematizados por meio desses tokens
- [Layouts](./layouts.md) — `<DashboardLayout>` lê a densidade
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks sensíveis ao tema
- [Documentação de tematização do MUI v9](https://mui.com/material-ui/customization/theming/) — base subjacente
