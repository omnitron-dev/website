---
sidebar_position: 7
id: "pt-br/frontend/prism/theme"
slug: "/pt-br/docs/frontend/prism/theme"
title: "Tema"
description: "Paleta, tipografia, sombras, modo escuro e predefinições."
locale: "pt-br"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Tema {#theme}

O tema do Prism é o tema do MUI v9 com extensões (sombras personalizadas, tokens de densidade, predefinições de marca e substituição da cor primária em tempo de execução). A função fábrica é `createPrismTheme` — ela constrói um tema completo do MUI a partir de um pequeno conjunto de opções de alto nível.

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

> A maioria das aplicações nunca chama `createPrismTheme` diretamente — o `<PrismProvider>` constrói o tema para você a partir da store de configurações. Recorra à função fábrica quando precisar de um tema fora do React (SSR, Storybook, testes).

## Paleta {#palette}

`createPrismTheme` não recebe um objeto `palette` bruto do MUI. Em vez disso, você escolhe um `preset` e (opcionalmente) uma `primaryColor`, e o Prism constrói toda a paleta — incluindo os esquemas de cores claro/escuro e as variantes de canal — para você. O `theme.palette` resultante é uma paleta padrão do MUI:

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

Para definir a cor da marca, passe `primaryColor: '#7c4dff'` — o Prism deriva os tons claro/escuro e o texto de contraste. Para uma personalização mais profunda, passe opções brutas do MUI por meio da opção `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Tokens semânticos de cor {#semantic-colour-tokens}

Evite códigos hexadecimais no código da aplicação — use tokens do tema:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Isso mantém o modo escuro funcionando automaticamente e permite alterar o visual sem tocar no código dos componentes.

### Superfícies de status legíveis {#readable-status-surfaces}

Alertas padrão e suaves, chips suaves e rótulos suaves compartilham uma única política de contraste. O Prism compara os tons semânticos de cor com seu preenchimento translúcido composto sobre `background.paper`, selecionando um tom com contraste mínimo de 4.5:1 quando disponível. Ele preserva o token de cor e emite ambas as regras de esquema, para que prefixos personalizados de variáveis CSS e a alternância dinâmica entre claro/escuro continuem funcionando. Isso também abrange `Alert` e `Chip` do MUI usados diretamente sob `PrismProvider` ou `createPrismTheme`.

Paletas personalizadas podem usar tanto papéis tonais comuns do MUI quanto a escala escura invertida do Prism. Quando nenhum dos tons fornecidos é legível, ou quando uma cor só pode ser resolvida pelo navegador, o Prism usa `text.primary`. Rótulos invertidos usam a superfície branca do tema e o fallback de texto cinza. Cores resolvidas pelo navegador, fundos personalizados de elementos pais e substituições via `sx` na aplicação ainda precisam de verificação de contraste na interface final; o cálculo assume um `background.paper` opaco sob o preenchimento translúcido.

A propriedade `color` de um alerta substitui sua aparência; `severity` continua definindo seu significado e ícone. Por exemplo, `<Alert severity="warning" color="error">` usa a paleta de erro com o ícone de aviso. Use texto além de cor para explicar o estado.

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

`spacing: 8` significa `theme.spacing(N) === 8 × N` pixels. A abreviação em `sx` interpreta números em unidades de espaçamento:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convenção: use a unidade de espaçamento (`p: 2`), e não valores em pixels (`p: '16px'`) — isso mantém o ritmo consistente e ajustável.

## Forma e sombras {#shape--shadows}

Defina o raio base por meio da opção `borderRadius` (um número em px) — `createPrismTheme({ borderRadius: 8 })`. Ele fica disponível como `theme.shape.borderRadius` no tema MUI resultante. As sombras são geradas para você:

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

Use `<Paper elevation={N}>` para `shadows`; `boxShadow: 'customShadows.z4'` via `sx` para as variantes personalizadas.

## Modo escuro {#dark-mode}

O Prism compila ambos os esquemas de cores do MUI. Um componente usa variáveis CSS para cores e `theme.applyStyles('dark', styles)` para regras específicas de cada esquema; ele não deve escolher seus estilos renderizados com `theme.palette.mode`.

O `PrismProvider` oferece suporte a três modelos explícitos de controle:

| Responsável | Configuração do provider | Atualização da preferência |
| --- | --- | --- |
| Configurações da aplicação | Nenhuma prop de modo | `usePrismContext().setMode()` ou a store de configurações |
| Componente pai | `mode` e `onModeChange` | O componente pai atualiza a prop controlada |
| Preferência do site | `modeStorageKey` e `defaultMode` opcional | `usePrismContext().setMode()`; o MUI nativo persiste e sincroniza |

Não combine `mode` com `modeStorageKey`. A seleção controlada nunca grava na store global de configurações do Prism. A preferência é `light`, `dark` ou `system`; `theme.palette.mode` é a paleta resolvida. `toggleMode()` escolhe a paleta resolvida oposta, enquanto `setMode('system')` restaura o acompanhamento do sistema operacional.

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

### Pré-visualizar uma alteração antes de salvar {#preview-before-saving}

O Prism 0.4.13 adiciona uma prop `appearance` ao `PrismProvider`. Use-a em um formulário para visualizar ajustes de cor, contraste, predefinição ou tamanho de fonte antes de escolher **Salvar**. Mantenha o rascunho no formulário. Passe apenas os campos em pré-visualização e passe `mode` separadamente ao pré-visualizar o modo claro ou escuro. **Cancelar** limpa o rascunho e restaura a aparência salva. Recarregar a página também descarta o rascunho.

Para salvar uma preferência remota, aguarde o servidor aceitar o rascunho e, em seguida, aplique os valores confirmados com `useSettingsStore.getState().updateSettings(values)`. Se o salvamento falhar, mantenha o rascunho disponível para tentar novamente. Tanto `mode` quanto `appearance` controlados estão disponíveis no pacote publicado Prism 0.4.13. [Implementação do provider](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Prevenção de flash do tema incorreto (SSR) {#flash-of-wrong-theme-prevention-ssr}

O pacote publicado Prism 0.4.12 inclui tanto `PrismThemeScript` quanto `modeStorageKey`.

Use a mesma configuração de provider no layout do servidor e na árvore do cliente. Renderize `PrismThemeScript` antes do conteúdo visível. Ele usa o `InitColorSchemeScript` do MUI e o seletor real do provider; não adicione um bootstrap separado no site, um listener de armazenamento ou uma paleta CSS adicional.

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

Ambas as paletas estão presentes no HTML estático. O pequeno script inicial seleciona a preferência salva antes do carregamento do React. Um padrão explícito `system` também emite um fallback via media query CSS para leitores sem JavaScript ou sem acesso ao armazenamento. Preferências explícitas de claro/escuro e modos forçados têm precedência. O script aceita um `nonce` de CSP; quando renderizado fora de um provider, passe o `attribute` correspondente.

Em um renderizador coletor como o Lumen, o Prism também fornece uma regra de tela de baixa prioridade para o seletor padrão de classe ou atributo de dados. Com um fundo de paleta literal, o navegador consegue pintar o modo salvo antes que o CSS externo chegue. Um fundo expresso como variável CSS ainda precisa de sua definição. Permita o mesmo nonce tanto na política de scripts quanto na de estilos. Os estilos próprios do site têm precedência.

Para verificar a primeira pintura, escolha Escuro em um sistema configurado para Claro, atrase o CSS externo e recarregue. Inspecione o fundo do documento antes que o primeiro módulo do cliente seja executado. Repita com as preferências invertidas e com Sistema selecionado.

Para uma paleta da aplicação, passe `themeOverrides={({ mode }) => ({ palette: ... })}`. A função fábrica avalia esse callback para **ambos** os modos concretos, nunca `system`. Mantenha a tipografia comum e as definições de componentes independentes do modo desse callback. Os estilos de componentes usam `theme.vars` e `theme.applyStyles()` para que a marcação inicial no servidor e no cliente permaneça estável.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Predefinições {#presets}

Paletas pré-ajustadas para estéticas comuns. Selecione uma pelo nome por meio da opção `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Predefinições disponíveis (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Cada predefinição fornece paletas claro e escuro emparelhadas. Sua identidade visual não substitui o modo selecionado. Escolha uma predefinição e aplique `primaryColor`, `borderRadius` e `density` por cima.

## Densidade {#density}

Três densidades ajustam espaçamento + tipografia + tamanhos de controle:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabelas, listas, formulários e diálogos respondem automaticamente. Útil para interfaces administrativas com alta densidade de informação.

## Mixins {#mixins}

Utilitários de estilo reutilizáveis (a maioria são funções que retornam um `CSSObject` para aplicar com spread em `sx`):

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
| `bgGradient({ direction, colors, ... })` | Fundo com gradiente linear |
| `bgBlur({ blur, color })` | Desfoque de fundo (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Borda em gradiente |
| `maxLine({ lines, lineHeight })` | Truncamento de múltiplas linhas com reticências |
| `scrollbarStyles(theme, { autoHide: true })` | Barra de rolagem nativa tematizada; exibida ao passar o cursor ou focar em ponteiros de precisão |
| `hideScrollX` / `hideScrollY` | Contêineres com barra de rolagem oculta (objetos) |

(Utilitários avulsos de barra de rolagem/reticências também são exportados pelo nome: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Substituições de tema em componentes {#components-theme-overrides}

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

Útil para aplicar convenções em todo o projeto (por exemplo, "todos os botões são `contained`, sem letras maiúsculas").

## Exportação de variáveis CSS {#css-variables-export}

Para componentes e CSS ao redor de um provider do Prism, use as variáveis emitidas pelo MUI, como `var(--prism-palette-primary-main)`. Elas seguem o esquema de cores ativo e o prefixo configurado sem precisar de outro gerador de temas.

`generateCssVariables(theme, config)` projeta uma única paleta resolvida em um dicionário separado de variáveis para consumidores que não usam MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

O resultado é um objeto, não uma string de folha de estilos. No navegador, essa API também instala a projeção no documento. Ela não fornece esquemas emparelhados para SSR nem substitui `PrismThemeScript`; não a execute como um segundo controlador de modo ao lado do provider.

## Antipadrões {#anti-patterns}

- **Códigos hexadecimais fixos nos componentes.** Use `theme.palette.X` / `sx={{ color: 'primary.main' }}` para que o modo escuro + as trocas de tema funcionem.
- **`px` em toda parte.** Use unidades de espaçamento; `rem` relativo para tipografia.
- **Múltiplos `<ThemeProvider>` na árvore.** Herança confusa e hosts de snackbar duplicados.
- **`styled()` por componente para cores pontuais.** Prefira `sx` para casos pontuais; `styled()` para padrões recorrentes.
- **Controladores de modo concorrentes.** Escolha a store de configurações, um componente pai controlado ou a persistência nativa do site; não adicione listeners de armazenamento/media por site.
- **Seletores de irmãos `:not(:first-of-type)` / `:nth-of-type` em `styleOverrides`.** O MUI v9 abandonou o padrão legado `of-type` em favor de classes explícitas de posição (`firstButton` / `middleButton` / `lastButton` em `ToggleButtonGroup`, e marcadores semelhantes em outros componentes agrupados). A forma `of-type` falha silenciosamente quando os consumidores adicionam elementos encapsuladores ou fragmentos; a posição entre filhos (`:first-child` / `:last-child` / `:nth-child`) é a substituição de uso geral quando não existe uma classe de posição.
- **Wrappers `forwardRef` no código de componentes.** O React 19 propaga `ref` automaticamente pelas props — declare `ref?: Ref<HTMLElement>` na interface de props e use-a diretamente. Sem `forwardRef` e sem necessidade de definir `displayName` em seguida.

## Famílias de ícones da aplicação {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` fornece um conjunto semântico de ícones para layouts, editores, gráficos e slots do MUI, incluindo portais. Sua prop `icons` aceita um `PrismIconSet` parcial; os slots ausentes mantêm o ícone do provider pai ou o ícone padrão empacotado. Use `Record<PrismIconName, PrismIconComponent>` para cobertura em tempo de compilação de todos os slots e `prismIconNames` para enumerá-los. Os componentes fornecidos aceitam `SvgIconProps`, repassam a ref do SVG e preservam a semântica de acessibilidade do MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

A aplicação fornece e licencia sua própria arte. O provider não busca ícones nem substitui o DOM renderizado. Os slots do MUI em nível de componente e as props explícitas de ícone têm precedência; providers aninhados herdam o conjunto externo.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — componentes estilizados com esses tokens
- [Layouts](./layouts.md) — `<DashboardLayout>` lê a densidade
- [Catálogo de hooks](./hooks-catalog.md) — `useSettingsStore`, hooks sensíveis ao tema
- [Documentação de temas do MUI v9](https://mui.com/material-ui/customization/theming/) — base subjacente
