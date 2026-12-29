---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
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
Use-o em uma superfície de desenvolvimento ou visualização com um controle de redefinição visível.

| Opção do provider | Significado |
| --- | --- |
| `defaultMode` | Modo inicial quando nenhuma preferência persistida tem precedência |
| `storageKey` | Chave de persistência; o padrão é `prism-vision-mode` |
| `disablePersistence` | Inicia sem ler nem gravar a preferência armazenada |
| `attributeName` | Atributo usado para o filtro; o padrão é `data-vision` |

A simulação ajuda a identificar distinções dependentes de cor. Ela não mede
contraste, não estabelece conformidade nem substitui testes com teclado e
tecnologias assistivas.

## Componha telas acessíveis {#compose-accessible-screens}

| Superfície | Responsabilidade da aplicação |
| --- | --- |
| Ações apenas com ícone | Forneça um nome acessível claro, como `aria-label`; use [`iconFocusRingProps`](./theme.md#mixins) para anéis de foco circulares compactos em ícones |
| Campos de entrada | Associe rótulos e descrições; conecte os erros de validação ao campo |
| Diálogos e gavetas | Verifique o foco inicial, o comportamento da tecla Escape e a restauração de foco |
| Tabelas e comparações | Preserve os cabeçalhos; exponha o estado de ordenação, localize as caixas de seleção de `AdminDataTable` com `selectionLabels` e use [`ComparisonScale`](./components.md#table) para comparações numéricas em faixa compartilhada |
| Alvos interativos e controles desabilitados | Os links de breadcrumb garantem alvos de `24 × 24` px; ações indisponíveis da barra de ferramentas de `Editor` são realmente desabilitadas e ignoradas na ordem de Tab; defina `interactive={false}` em rótulos decorativos de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados assíncronos | Forneça estados de carregamento, vazio e falha; anuncie mudanças relevantes |
| Cores de status | Inclua texto ou o formato de um ícone além da cor |
| Movimento | Respeite as preferências de movimento reduzido |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica que um componente padrão fornece, portanto teste a composição final.

## Menus e popovers {#menus-and-popovers}

Sob `createPrismTheme` ou `PrismProvider`, menus, menus suspensos Select e
popovers liberam a entrada de ponteiro quando `open` se torna `false`. Sua animação
de saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de clique fora (click-away),
a navegação por teclado e a restauração de foco do MUI. Fechar um menu dentro de um diálogo
mantém o diálogo pai modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento
nativo de Escape e restauração de foco; desabilitá-lo para compensar uma
animação pode deixar usuários de teclado sem saída. Quando uma interação precisar de remoção
visual imediata, o `Menu` do MUI exportado de `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que tenta novamente um clique bloqueado até
o fim de uma animação pode ocultar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Espaço
e Escape. Verifique o foco visível em ambos os temas e, em seguida, teste o zoom e uma
janela de visualização estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y` do repositório
para sua aplicação de teste e adicione verificações para suas próprias telas.
Leia [Testes em React](../../testing/react.md) para exemplos em nível de componente.
