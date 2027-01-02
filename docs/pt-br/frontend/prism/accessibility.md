---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Acessibilidade {#accessibility}

O subcaminho de acessibilidade do Prism exporta ferramentas de **simulação de visão**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Os auxiliares gerais de ARIA, skip-link, foco e teclado
ficam em `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` e
`useOverlayFocusReturn`). A acessibilidade dos componentes também depende dos rótulos,
da semântica e do comportamento de foco fornecidos pela aplicação.

## Simule a percepção de cores {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Os modos são `normal`, `protanopia`, `deuteranopia`, `tritanopia` e
`achromatopsia`. O hook também expõe `toggle`, `reset` e `isFiltered`.
O provider instala filtros SVG e aplica o modo selecionado globalmente.
Use-o em uma superfície de desenvolvimento ou pré-visualização com um controle visível de redefinição.

| Opção do provider | Significado |
| --- | --- |
| `defaultMode` | Modo inicial quando nenhuma preferência persistida tem precedência |
| `storageKey` | Chave de persistência; o padrão é `prism-vision-mode` |
| `disablePersistence` | Inicia sem ler nem gravar a preferência armazenada |
| `attributeName` | Atributo usado para o filtro; o padrão é `data-vision` |

A simulação ajuda a encontrar distinções dependentes de cor. Ela não mede
contraste, não estabelece conformidade nem substitui testes com teclado e
tecnologias assistivas.

## Componha telas acessíveis {#compose-accessible-screens}

| Superfície | Responsabilidade da aplicação |
| --- | --- |
| Ações somente com ícone | Forneça um nome acessível claro, como `aria-label`; use [`iconFocusRingProps`](./theme.md#mixins) para anéis de foco circulares e compactos em ícones |
| Campos de entrada | Associe rótulos e descrições; conecte os erros de validação ao campo |
| Diálogos e drawers | Verifique o foco inicial, o comportamento de Escape e a restauração do foco; `Drawer`s temporários conectam automaticamente `aria-labelledby` a partir do `title` visível, oferecem suporte a `closeLabel` localizado, aplicam um botão de fechar de `44 × 44` px e aceitam um array ordenado `fallbackFocusRef` via `useOverlayFocusReturn` (verificando `visualViewport`, contêineres de rolagem com recorte e sobreposições sticky) |
| Tabelas e comparações | Preserve os cabeçalhos; exponha o estado de ordenação, localize as caixas de seleção do `AdminDataTable` com `selectionLabels`, passe `viewportRef` quando um drawer de detalhes da linha precisar de um fallback de foco persistente entre atualizações/estados vazios, forneça chaves de linha estáveis (`rowKey` ou `row.id`) para que o `AdminDataTable` preserve o foco do teclado e edições de células não salvas durante atualizações `refreshing` em segundo plano, expansão/ordenação de linhas (linhas irmãs planas `detail:`), controles de cabeçalho desabilitados, ações em massa que desaparecem e transições de paginação (incluindo páginas que ficam vazias), conte com a revelação horizontal automática de controles `:focus-visible` recortados e `scrollMarginBlock` para ações em massa com quebra de linha em tamanho de texto de 200%, e use [`ComparisonScale`](./components.md#table) para comparações numéricas com intervalo compartilhado |
| Alvos interativos e controles desabilitados | Links de breadcrumb aplicam alvos de `24 × 24` px; `Tabs` roláveis usam contornos de foco internos (`outlineOffset: -4`) e cancelam a restauração adiada do foco ao fechar caso o foco se mova para outro lugar; `ConfirmDialog` move o foco para `[role="dialog"]` quando `busy` ou `disabled` desabilita o botão de ação focado para que `Escape` permaneça dentro do diálogo; `FilterToolbar` expõe `aria-pressed` em chips booleanos e limites `<fieldset>`/`<legend>` em intervalos numéricos; `DurationPicker` quebra rótulos de unidade traduzidos longos em zoom elevado e relata rascunhos inválidos via `onValidityChange` e `role="alert"`; `CountrySelect` anuncia cada país uma vez mantendo bandeiras decorativas fora da árvore de acessibilidade e `FlagIcon` independente mantém `role="img"` + `aria-label` em fallbacks de erro de imagem; ações indisponíveis da barra de ferramentas de `Editor` ficam realmente desabilitadas e são ignoradas na ordem de Tab; defina `interactive={false}` em rótulos decorativos de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados assíncronos | Forneça estados de carregamento, vazio e falha; anuncie mudanças significativas |
| Cores de status | Inclua texto ou um formato de ícone além da cor |
| Movimento | Respeite as preferências de movimento reduzido (`autoScroll` de `FormAlert` muda para `'instant'` e `Drawer` temporário usa `transitionDuration={0}` sob `prefers-reduced-motion: reduce`) |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica que um componente padrão fornece, portanto teste a composição final.

## Menus e popovers {#menus-and-popovers}

Sob `createPrismTheme` ou `PrismProvider`, menus, dropdowns de Select e
popovers liberam a entrada de ponteiro quando `open` se torna `false`. Sua animação
de saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de click-away, a navegação
por teclado e a restauração de foco do MUI. Fechar um menu dentro de um diálogo mantém
o diálogo pai modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento nativo
de Escape e restauração de foco; desabilitá-lo para compensar
uma animação pode deixar usuários de teclado sem saída. O `Select`, `TextField` (com
`select`), `Field.Select`, o seletor de unidade do `DurationPicker` e os menus de paginação
de tabela do Prism também redefinem o foco rotativo do menu para a opção selecionada ao pressionar Escape +
reabrir rapidamente sem remontar o campo. No `AdminDataTable`, qualquer menu de
linhas por página aberto via portal é dispensado
imediatamente se uma leitura o interromper. Onde uma interação precisar de remoção visual
imediata, o `Menu` do MUI exportado de `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que tenta novamente um clique bloqueado até
o término de uma animação pode ocultar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Space
e Escape. Verifique o foco visível em ambos os temas e, em seguida, teste o zoom e uma viewport
estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y` do repositório
para sua aplicação de teste e adicione verificações para as suas próprias telas.
Leia [Testes em React](../../testing/react.md) para exemplos em nível de componente.
