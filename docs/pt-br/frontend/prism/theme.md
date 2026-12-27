---
sidebar_position: 7
id: "pt-br/frontend/prism/theme"
slug: "/pt-br/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografia, sombras, modo escuro e predefinições."
locale: "pt-br"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Tema {#theme}

O tema do Prism é o tema do MUI v9 acrescido de extensões (sombras personalizadas,
tokens de densidade, predefinições de marca e substituição da cor primária em tempo de execução). A
função fábrica é `createPrismTheme` — ela constrói um tema completo do MUI a partir de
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

> A maioria das aplicações nunca chama `createPrismTheme` diretamente — `<PrismProvider>`
> constrói o tema a partir do store de configurações para você. Recorra à fábrica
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
os tons claro/escuro e o texto de contraste. Para uma personalização mais profunda, passe
opções brutas do MUI por meio da opção `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens semânticos de cor {#semantic-colour-tokens}

Evite códigos hexadecimais no código da aplicação — use tokens do tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Isso mantém o modo escuro funcionando automaticamente e permite reestilizar a interface
sem tocar no código dos componentes.

### Superfícies de status legíveis {#readable-status-surfaces}

Alertas padrão e suaves, chips suaves e rótulos suaves compartilham uma única política
de contraste. O Prism compara os tons semânticos de cor com seu preenchimento translúcido
composto sobre `background.paper`, selecionando um tom com pelo menos
4,5:1 de contraste quando disponível. Ele preserva o token de cor e emite ambas as
regras de esquema, para que prefixos personalizados de variáveis CSS e a alternância ao vivo entre claro/escuro
continuem funcionando. Isso também cobre `Alert` e `Chip` do MUI usados diretamente sob
`PrismProvider` ou `createPrismTheme`.

Paletas personalizadas podem usar funções tonais comuns do MUI ou a escala escura invertida
do Prism. Quando nenhum dos tons fornecidos for legível, ou quando uma cor puder
ser resolvida apenas pelo navegador, o Prism usa `text.primary`. Rótulos invertidos
usam a superfície branca do tema e texto cinza como fallback. Cores resolvidas pelo navegador,
planos de fundo de elementos pais personalizados e sobrescritas de `sx` da aplicação ainda
precisam de verificação de contraste na UI final; o cálculo pressupõe um
`background.paper` opaco abaixo do preenchimento translúcido.

A prop `color` de um alerta sobrescreve sua aparência; `severity` continua selecionando seu
significado e ícone. Por exemplo, `<Alert severity="warning" color="error">`
usa a paleta de erro com o ícone de aviso. Use texto além da cor
para explicar o estado.

## Tipografia {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Aplique via `<Typography>` ou `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espaçamento {#spacing}

`spacing: 8` significa que `theme.spacing(N) === 8 × N` pixels. A abreviação de
`sx` interpreta números em unidades de espaçamento:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenção: use a unidade de espaçamento (`p: 2`), não valores em pixels
(`p: '16px'`) — isso mantém o ritmo consistente e ajustável.

## Forma e sombras {#shape--shadows}

Defina o raio base por meio da opção `borderRadius` (um número em px) —
`createPrismTheme({ borderRadius: 8 })`. Ele aparece como `theme.shape.borderRadius`
no tema MUI resultante. As sombras são geradas automaticamente para você:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Use `<Paper elevation={N}>` para `shadows`; `boxShadow:
'customShadows.z4'` via `sx` para as variantes personalizadas.

## Modo escuro {#dark-mode}

O Prism compila ambos os esquemas de cores do MUI. Um componente usa variáveis CSS para
cores e `theme.applyStyles('dark', styles)` para regras específicas do esquema;
ele não deve escolher seus estilos renderizados usando `theme.palette.mode`.

`PrismProvider` oferece suporte a três modelos explícitos de controle:

| Responsável | Configuração do provedor | Atualizando a preferência |
| --- | --- | --- |
| Configurações da aplicação | Nenhuma prop de modo | `usePrismContext().setMode()` ou o store de configurações |
| Componente pai | `mode` e `onModeChange` | O componente pai atualiza a prop controlada |
| Preferência do site | `modeStorageKey` e opcionalmente `defaultMode` | `usePrismContext().setMode()`; o MUI nativo persiste e sincroniza o valor |

Não combine `mode` com `modeStorageKey`. A seleção controlada nunca grava
no store global de configurações do Prism. A preferência é `light`, `dark` ou `system`;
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

### Pré-visualizar alterações antes de salvar {#preview-before-saving}

`PrismProvider` aceita uma prop `appearance` para formulários em que alguém deseja
visualizar mudanças de cor, contraste, predefinição ou tamanho de fonte antes de escolher **Salvar**. Mantenha
o rascunho no formulário. Passe apenas os campos que estão sendo pré-visualizados e passe `mode`
separadamente ao pré-visualizar claro ou escuro. **Cancelar** limpa o rascunho e
restaura a aparência salva. Recarregar a página também descarta o rascunho.

Para salvar uma preferência remota, aguarde o servidor aceitar o rascunho e então
aplique os valores confirmados com `useSettingsStore.getState().updateSettings(values)`.
Se o salvamento falhar, mantenha o rascunho disponível para tentar novamente. [Implementação do provedor](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Prevenção de flash de tema incorreto (SSR) {#flash-of-wrong-theme-prevention-ssr}

Use a mesma configuração do `PrismProvider` (`modeStorageKey` e `defaultMode`)
no layout do servidor e na árvore do cliente, e renderize `PrismThemeScript` antes
do conteúdo visível. Ele usa `InitColorSchemeScript` do MUI e o seletor real do
provedor; não adicione uma inicialização separada de site, listener de armazenamento nem paleta CSS.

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
a preferência salva antes do carregamento do React. Um padrão explícito `system` também emite
um fallback de media query CSS para leitores sem JavaScript ou acesso ao armazenamento. Preferências
explícitas claro/escuro e modos forçados têm precedência. O script aceita um
`nonce` de CSP; quando renderizado fora de um provedor, passe o `attribute` correspondente.

Em um renderizador coletor como o Lumen, o Prism também fornece uma regra de canvas
de baixa prioridade para o seletor padrão de classe ou atributo de dados. Com um plano de fundo literal
de paleta, o navegador pode pintar o modo salvo antes que o CSS externo
chegue. Um plano de fundo expresso como variável CSS ainda precisa de sua definição.
Permita o mesmo nonce tanto na política de script quanto na de estilo. Os próprios estilos do site
têm precedência.

Para verificar a primeira pintura, escolha Escuro em um sistema usando Claro, atrase o CSS externo
e recarregue. Inspecione o plano de fundo do documento antes que o primeiro módulo do cliente
seja executado. Repita com as preferências invertidas e com Sistema selecionado.

Para uma paleta de aplicação, passe `themeOverrides={({ mode }) => ({ palette: ... })}`.
A fábrica avalia esse callback para **ambos** os modos concretos, nunca `system`.
Mantenha a tipografia comum e as definições de componentes independentes do modo desse callback.
Os estilos dos componentes usam `theme.vars` e `theme.applyStyles()` para que sua marcação
inicial no servidor e no cliente permaneça estável.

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
`minimal`. Cada predefinição fornece paletas clara e escura em pares. Sua identidade
visual não substitui o modo selecionado. Escolha uma predefinição e aplique por cima
`primaryColor`, `borderRadius` e `density`.

## Densidade {#density}

Três densidades ajustam espaçamento + tipografia + tamanhos de controles:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelas, listas, formulários e diálogos respondem automaticamente. Útil para
superfícies administrativas com alta densidade de informação.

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
| `textGradient(direction, ...colors)` | Preenchimento de texto com gradiente |
| `bgGradient({ direction, colors, ... })` | Plano de fundo com gradiente linear |
| `bgBlur({ blur, color })` | Desfoque de plano de fundo |
| `borderGradient({ color, borderWidth, borderRadius })` | Borda com gradiente |
| `maxLine({ lines, lineHeight })` | Truncamento em múltiplas linhas com reticências |
| `scrollbarStyles(theme, { autoHide: true })` | Barra de rolagem nativa estilizada pelo tema; revelação ao passar o mouse/focar em ponteiros precisos |
| `hideScrollX` / `hideScrollY` | Contêineres com barra de rolagem oculta (objetos) |

(Auxiliares autônomos de barra de rolagem/reticências também são exportados pelo nome:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Sobrescritas de tema dos componentes {#components-theme-overrides}

Passe sobrescritas brutas de componentes do MUI por meio da opção `overrides`:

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
botões são `contained`, sem letras maiúsculas").

## Exportação de variáveis CSS {#css-variables-export}

Para componentes e CSS em torno de um provedor Prism, use as variáveis emitidas pelo
MUI, como `var(--prism-palette-primary-main)`. Elas seguem o esquema de cores
ativo e o prefixo configurado sem outro gerador de tema.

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

O resultado é um objeto, não uma string de folha de estilos. Em um navegador, esta API também
instala a projeção no documento. Ela não fornece esquemas em pares para SSR nem
substitui `PrismThemeScript`; não a execute como um segundo controlador de modo ao lado do
provedor.

## Antipadrões {#anti-patterns}

- **Cores hexadecimais fixas nos componentes.** Use
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que o modo escuro
  + alternâncias de tema funcionem.
- **`px` por toda parte.** Use unidades de espaçamento; `rem` relativo para
  tipografia.
- **Múltiplos `<ThemeProvider>`s na árvore.** Herança confusa,
  hosts de snackbar duplicados.
- **`styled()` por componente para cores pontuais.** Prefira `sx`
  para casos pontuais; `styled()` para padrões recorrentes.
- **Controladores de modo concorrentes.** Escolha o store de configurações, um componente pai controlado
  ou persistência nativa do site; não adicione listeners de armazenamento/mídia por site.
- **Seletores de irmãos `:not(:first-of-type)` / `:nth-of-type`
  em `styleOverrides`.** O MUI v9 abandonou o padrão legado of-type
  em favor de classes de posição explícitas
  (`firstButton` / `middleButton` / `lastButton` em
  `ToggleButtonGroup`, tags semelhantes em outros componentes
  agrupados). A forma of-type falha silenciosamente assim que
  consumidores adicionam elementos wrapper ou fragments; a posição de filho
  (`:first-child` / `:last-child` / `:nth-child`) é a
  substituição de propósito geral quando não existe classe de posição.
- **Wrappers `forwardRef` no código de componentes.** O React 19
  passa `ref` por meio de props automaticamente — declare
  `ref?: Ref<HTMLElement>` na interface de props e use-a
  diretamente. Sem `forwardRef`, sem necessidade de definir `displayName` depois.

## Identidade compartilhada do Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Tanto o Omnitron Console quanto este site de documentação compartilham seus tokens de paleta,
sobrescritas de tema do MUI e marca vetorial por meio de `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Callback de `PrismProvider.themeOverrides` retornando sobrescritas do MUI claro/escuro em pares e variáveis CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Tokens brutos de cor, fonte e raio e mapa de variáveis CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Marca SVG acessível com suporte a `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausando animações fora da tela ou sob `prefers-reduced-motion`) e composição de marca em pares |
| `OmnitronSplash` | Tela de carregamento em superfície completa construída em torno de `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Geometria bruta de caminhos SVG e marcação SVG estática para favicons ou shells SSR |

## Famílias de ícones da aplicação {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` fornece um conjunto semântico de ícones
para layouts, editores, gráficos e slots do MUI, incluindo portais. Sua prop `icons`
aceita um `PrismIconSet` parcial; slots ausentes mantêm o ícone pai ou o incluído no pacote.
Use `Record<PrismIconName, PrismIconComponent>` para cobertura em tempo de compilação de cada
slot e `prismIconNames` para enumerá-los. Os componentes fornecidos aceitam
`SvgIconProps`, encaminham a ref do SVG e preservam a semântica de acessibilidade do MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

A aplicação fornece e licencia sua arte. O provedor não busca
ícones nem substitui o DOM renderizado. Slots do MUI no nível do componente e props de ícone explícitas
têm precedência; provedores aninhados herdam o conjunto externo.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — componentes estilizados por meio desses tokens
- [Layouts](./layouts.md) — `<DashboardLayout>` lê a densidade
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks sensíveis ao tema
- [Documentação de temas do MUI v9](https://mui.com/material-ui/customization/theming/) — base subjacente
