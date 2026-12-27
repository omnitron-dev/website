---
id: "pt-br/frontend/prism/accessibility"
slug: "/pt-br/docs/frontend/prism/accessibility"
title: "Acessibilidade"
description: "Simulação de visão, interação por teclado e composição acessível com o Prism."
locale: "pt-br"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Acessibilidade {#accessibility}

O subcaminho de acessibilidade do Prism exporta ferramentas de **simulação de visão**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Ele não exporta uma biblioteca genérica de utilitários ARIA.
A acessibilidade dos componentes também depende dos rótulos, da semântica e do
comportamento de foco fornecidos pela aplicação.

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
Use-o em uma superfície de desenvolvimento ou pré-visualização com um controle visível de redefinição.

| Opção do provedor | Significado |
| --- | --- |
| `defaultMode` | Modo inicial quando nenhuma preferência persistida tem precedência |
| `storageKey` | Chave de persistência; o padrão é `prism-vision-mode` |
| `disablePersistence` | Inicia sem ler nem gravar a preferência armazenada |
| `attributeName` | Atributo usado para o filtro; o padrão é `data-vision` |

A simulação ajuda a identificar distinções dependentes de cor. Ela não mede
contraste, não estabelece conformidade nem substitui testes de teclado e de
tecnologias assistivas.

## Compor telas acessíveis {#compose-accessible-screens}

| Superfície | Responsabilidade da aplicação |
| --- | --- |
| Ações apenas com ícone | Forneça um nome acessível claro, como `aria-label` |
| Campos de entrada | Associe rótulos e descrições; conecte erros de validação ao campo |
| Diálogos e drawers | Verifique o foco inicial, o comportamento de Escape e a restauração do foco |
| Tabelas | Preserve cabeçalhos; exponha o estado de ordenação e rotule as ações das linhas |
| Resultados assíncronos | Forneça estados de carregamento, vazio e falha; anuncie mudanças significativas |
| Cores de status | Inclua texto ou o formato de um ícone além da cor |
| Movimento | Respeite as preferências de movimento reduzido |

Comece pela semântica do controle subjacente. Evite substituir um
botão por uma `div` clicável. Renderizadores personalizados e slots podem remover
a semântica que um componente padrão fornece, portanto teste a composição final.

## Menus e popovers {#menus-and-popovers}

Com `createPrismTheme` ou `PrismProvider`, menus, listas suspensas de Select e
popovers liberam a entrada de ponteiro quando `open` se torna `false`. Sua animação
de saída pode terminar no DOM, mas o próximo clique em um controle vizinho
funciona imediatamente. Sobreposições abertas mantêm o comportamento de clique fora do MUI,
a navegação por teclado e a restauração do foco. Fechar um menu dentro de um diálogo mantém
o diálogo pai modal.

Mantenha o acionador montado e dê a ele um nome acessível. Use o comportamento
nativo de Escape e de restauração do foco; desativá-lo para compensar uma
animação pode deixar usuários de teclado presos. Quando uma interação exigir remoção
visual imediata, o `Menu` do MUI exportado de `@omnitron-dev/prism/ui` aceita
`transitionDuration={{ exit: 0 }}` por meio de sua API pública comum.

Teste o primeiro clique após a seleção, a reabertura imediata, Escape seguido
de Tab e menus dentro de diálogos. Um teste que tenta repetir um clique bloqueado até
uma animação terminar pode ocultar um primeiro clique perdido.

## Ciclo de verificação {#verification-loop}

Navegue por uma tela representativa usando apenas Tab, Shift+Tab, Enter, Espaço
e Escape. Verifique o foco visível em ambos os temas e, em seguida, teste o zoom e uma
viewport estreita. Execute a suíte `pnpm -F @omnitron-dev/prism test:a11y` do repositório
para sua aplicação de teste e adicione verificações para suas próprias telas.
Leia [Testes de React](../../testing/react.md) para ver exemplos no nível de componente.
