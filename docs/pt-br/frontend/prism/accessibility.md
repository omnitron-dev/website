---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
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

## Simular a percepção de cores {#simulate-colour-perception}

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
O provedor instala filtros SVG e aplica o modo selecionado globalmente.
Use-o em uma superfície de desenvolvimento ou visualização prévia com um controle visível de redefinição.

| Opção do provedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial quando nenhuma preferência persistida tem precedência |
| `storageKey` | Chave de persistência; o padrão é `prism-vision-mode` |
| `disablePersistence` | Inicia sem ler nem gravar a preferência armazenada |
| `attributeName` | Atributo usado para o filtro; o padrão é `data-vision` |

A simulação ajuda a identificar distinções dependentes de cor. Ela não mede
contraste, não estabelece conformidade nem substitui testes com teclado e
tecnologias assistivas.

## Compor telas acessíveis {#compose-accessible-screens}

| Superfície | Responsabilidade da aplicação |
| --- | --- |
| Ações apenas com ícone | Forneça um nome acessível claro, como `aria-label`; use [`iconFocusRingProps`](./theme.md#mixins) para anéis de foco circulares e compactos em ícones |
| Campos de entrada | Associe rótulos e descrições; conecte os erros de validação ao campo |
| Diálogos e drawers | Verifique o foco inicial, o comportamento de Escape e a restauração de foco; `Drawer`s temporários conectam automaticamente `aria-labelledby` a partir do `title` visível, oferecem suporte a `closeLabel` localizado, garantem um botão de fechar de `44 × 44` px e aceitam um array ordenado `fallbackFocusRef` via `useOverlayFocusReturn` (verificando `visualViewport`, contêineres de rolagem com recorte e sobreposições sticky) |
| Tabelas e comparações | Preserve os cabeçalhos; exponha o estado de ordenação, localize as caixas de seleção de `AdminDataTable` com `selectionLabels`, passe `viewportRef` quando um drawer de detalhes de linha precisar de um fallback de foco persistente entre atualizações e estados vazios, forneça chaves de linha estáveis (`rowKey` ou `row.id`) para que `AdminDataTable` preserve o foco de teclado durante atualizações de `refreshing` em segundo plano (inclusive dentro de linhas de detalhe expandidas com chave) e transições de paginação (inclusive páginas que ficam vazias), conte com a revelação horizontal automática de controles `:focus-visible` recortados e com a quebra de linha de ações em lote com tamanho de texto em 200%, e use [`ComparisonScale`](./components.md#table) para comparações numéricas de intervalo compartilhado |
| Alvos interativos e controles desabilitados | Links de breadcrumb garantem alvos de `24 × 24` px; `Tabs` roláveis usam contornos de foco internos (`outlineOffset: -4`) e cancelam a restauração de foco diferida ao fechar caso o foco se mova para outro lugar; `ConfirmDialog` move o foco para `[role="dialog"]` quando `busy` ou `disabled` desabilita o botão de ação focado para que `Escape` permaneça dentro do diálogo; `FilterToolbar` expõe `aria-pressed` em chips booleanos e limites `<fieldset>`/`<legend>` em intervalos numéricos; `DurationPicker` relata rascunhos inválidos via `onValidityChange` e `role="alert"`; ações indisponíveis da barra de ferramentas do `Editor` são verdadeiramente desabilitadas e ignoradas na ordem de Tab; defina `interactive={false}` em rótulos decorativos de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados assíncronos | Forneça estados de carregamento, vazio e falha; anuncie mudanças significativas |
| Cores de status | Inclua texto ou uma forma de ícone além da cor |
| Movimento | Respeite as preferências de movimento reduzido (`autoScroll` de `FormAlert` muda para `'instant'` e `Drawer` temporário usa `transitionDuration={0}` sob `prefers-reduced-motion: reduce`) |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica fornecida por um componente padrão, portanto teste a composição final.

## Menus e popovers {#menus-and-popovers}

Sob `createPrismTheme` ou `PrismProvider`, menus, dropdowns de Select e
popovers liberam a entrada do ponteiro quando `open` se torna `false`. Sua animação de
saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de clique fora do MUI,
a navegação por teclado e a restauração de foco. Fechar um menu dentro de um diálogo mantém
o diálogo pai modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento nativo
de Escape e restauração de foco; desabilitá-lo para compensar
uma animação pode deixar usuários de teclado presos. `Select`, `TextField` (com
`select`), `Field.Select`, o seletor de unidade de `DurationPicker` e os menus de paginação
de tabela do Prism também redefinem o foco móvel do menu para a opção selecionada ao pressionar Escape +
reabrir rapidamente sem remontar o campo. No `AdminDataTable`, qualquer menu de
linhas por página em portal aberto é dispensado
imediatamente se uma leitura o interromper. Quando uma interação precisar de remoção visual
imediata, o `Menu` do MUI exportado de `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que tenta novamente um clique bloqueado até
uma animação terminar pode ocultar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Space
e Escape. Verifique o foco visível em ambos os temas e depois teste o zoom e uma
viewport estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y` do repositório
para sua aplicação de teste e adicione verificações para suas próprias telas.
Leia [Testes em React](../../testing/react.md) para ver exemplos no nível de componente.
