---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Acessibilidade {#accessibility}

O subcaminho de acessibilidade do Prism exporta ferramentas de **simulação de visão**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Auxiliares gerais de ARIA, skip-link, foco e teclado
estão disponíveis em `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` e
`useOverlayFocusReturn`). A acessibilidade dos componentes também depende dos rótulos,
da semântica e do comportamento de foco fornecidos pela aplicação.

## Simular percepção de cores {#simulate-colour-perception}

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
Use-o em uma superfície de desenvolvimento ou pré-visualização com um controle visível de redefinição.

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
| Ações apenas com ícone | Fornecer um nome acessível claro, como `aria-label`; usar [`iconFocusRingProps`](./theme.md#mixins) para anéis de foco circulares e compactos em ícones |
| Campos de entrada | Associar rótulos e descrições; conectar erros de validação ao campo |
| Diálogos e gavetas | Verificar o foco inicial, o comportamento da tecla Escape e a restauração do foco |
| Tabelas e comparações | Preservar cabeçalhos; expor o estado de ordenação, localizar as caixas de seleção de `AdminDataTable` com `selectionLabels`, fornecer chaves de linha estáveis (`rowKey` ou `row.id`) para que `AdminDataTable` possa estacionar e restaurar o foco do teclado entre atualizações em segundo plano de `refreshing` (inclusive dentro de linhas de detalhes expandidas com chave) e entre transições de paginação por teclado (incluindo páginas que ficam vazias), e usar [`ComparisonScale`](./components.md#table) para comparações numéricas em intervalo compartilhado |
| Alvos interativos e controles desabilitados | Links de breadcrumb aplicam alvos de `24 × 24` px; `Tabs` roláveis usam contornos de foco internos (`outlineOffset: -4`) para que os anéis de foco não sejam cortados em nenhuma das extremidades do scroller; `ConfirmDialog` move o foco para `[role="dialog"]` quando o estado ocupado desabilita um botão de ação, mantendo `Escape` dentro do diálogo; ações indisponíveis da barra de ferramentas de `Editor` ficam realmente desabilitadas e são ignoradas na ordem de Tab; defina `interactive={false}` em rótulos decorativos de [`MapMarker`](./maps.md#mapmarker) para aplicar `inert` |
| Resultados assíncronos | Fornecer estados de carregamento, vazio e falha; anunciar mudanças significativas |
| Cores de status | Incluir texto ou o formato de um ícone além da cor |
| Movimento | Respeitar preferências de movimento reduzido |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica fornecida por um componente padrão; portanto, teste a composição final.

## Menus e popovers {#menus-and-popovers}

Sob `createPrismTheme` ou `PrismProvider`, menus, listas suspensas de Select e
popovers liberam a entrada de ponteiro quando `open` se torna `false`. A animação
de saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de clique fora (click-away),
a navegação por teclado e a restauração de foco do MUI. Fechar um menu dentro de um diálogo mantém
o diálogo pai modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento
nativo de Escape e de restauração de foco; desabilitá-lo para compensar
uma animação pode deixar usuários de teclado presos. Os componentes `Select`, `TextField` (com
`select`), `Field.Select` e os menus de paginação de tabela do Prism também redefinem o foco
itinerante do menu para a opção selecionada ao pressionar Escape e reabrir rapidamente, sem remontar o
campo. Em `AdminDataTable`, qualquer menu aberto de linhas por página renderizado em portal é fechado
imediatamente se uma leitura o interromper. Quando uma interação exigir remoção
visual imediata, o `Menu` do MUI exportado por `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que repete um clique bloqueado até
o término de uma animação pode mascarar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Espaço
e Escape. Verifique o foco visível em ambos os temas e, em seguida, teste o zoom e uma janela de visualização
estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y`
do repositório para sua aplicação de teste e adicione verificações para as suas próprias telas.
Leia [Testes em React](../../testing/react.md) para ver exemplos em nível de componente.
