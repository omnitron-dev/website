---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Acessibilidade {#accessibility}

O subcaminho de acessibilidade do Prism exporta ferramentas de **simulação de visão**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Os auxiliares gerais de ARIA, links de salto, foco e teclado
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

Os modos disponíveis são `normal`, `protanopia`, `deuteranopia`, `tritanopia` e
`achromatopsia`. O hook também expõe `toggle`, `reset` e `isFiltered`.
O provider instala filtros SVG e aplica o modo selecionado globalmente.
Use-o em um ambiente de desenvolvimento ou pré-visualização com um controle visível de redefinição.

| Opção do provider | Significado |
| --- | --- |
| `defaultMode` | Modo inicial quando nenhuma preferência persistida tem precedência |
| `storageKey` | Chave de persistência; o padrão é `prism-vision-mode` |
| `disablePersistence` | Inicia sem ler nem gravar a preferência armazenada |
| `attributeName` | Atributo usado para o filtro; o padrão é `data-vision` |

A simulação ajuda a identificar distinções que dependem de cor. Ela não mede
contraste, não atesta conformidade nem substitui testes com teclado e tecnologias
assistivas.

## Compor telas acessíveis {#compose-accessible-screens}

| Superfície | Responsabilidade da aplicação |
| --- | --- |
| Ações apenas com ícone | Fornecer um nome acessível claro, como `aria-label` |
| Campos de entrada | Associar rótulos e descrições; conectar erros de validação ao campo |
| Diálogos e drawers | Verificar o foco inicial, o comportamento de Escape e a restauração do foco |
| Tabelas | Preservar cabeçalhos; expor o estado de ordenação e rotular as ações das linhas |
| Resultados assíncronos | Fornecer estados de carregamento, vazio e falha; anunciar mudanças relevantes |
| Cores de status | Incluir texto ou o formato de um ícone além da cor |
| Movimento | Respeitar as preferências de movimento reduzido |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica que um componente padrão fornece, portanto teste a composição final.

## Menus e popovers {#menus-and-popovers}

Com `createPrismTheme` ou `PrismProvider`, menus, dropdowns de Select e
popovers liberam a entrada do ponteiro assim que `open` se torna `false`. A animação
de saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de click-away, a navegação por teclado
e a restauração de foco do MUI. Fechar um menu dentro de um diálogo mantém
o diálogo pai como modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento nativo
de Escape e restauração de foco; desativá-lo para compensar
uma animação pode deixar usuários de teclado presos. Quando uma interação precisar de remoção
visual imediata, o `Menu` do MUI exportado de `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que tenta repetir um clique bloqueado até
o fim de uma animação pode ocultar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Space
e Escape. Verifique o foco visível em ambos os temas e, em seguida, teste o zoom e uma
viewport estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y` do repositório
para a aplicação de teste e adicione verificações para as suas próprias telas.
Leia [Testes em React](../../testing/react.md) para ver exemplos em nível de componente.
