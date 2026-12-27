---
sidebar_position: 12
id: "pt-br/frontend/prism/research"
slug: "/pt-br/docs/frontend/prism/research"
title: "Espaços de trabalho de pesquisa"
description: "Documentos científicos, edição em blocos e grafos de conhecimento tipados com um tema MUI compartilhado."
locale: "pt-br"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Espaços de trabalho de pesquisa {#research-workspaces}

O Prism fornece componentes independentes e combináveis para aplicações de pesquisa:

| Componente | Importação | Responsabilidade |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderiza Markdown, equações, diagramas, artigos indexados multipágina, comparações paginadas e citações com mapeamento exato de origem (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edita blocos científicos, tabelas e equações LaTeX visuais com colaboração em tempo real via Netron (`ResearchCollaboration`, `createNetronResearchTransport`), rascunhos offline duráveis (`openResearchDraft`, `listResearchDrafts`), histórico de revisões, discussões ancoradas e sugestões |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projeta rotas de revisão condicionais em múltiplos estágios (`createResearchRoute`, `researchRouteError`), inspeciona métricas e tendências de revisão (`exportReviewOverview`, `researchReviewMetrics`) e gerencia notificações pessoais da caixa de entrada |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspeciona entidades, relações tipadas e vizinhanças aninhadas com navegação que preserva o foco e portas limitadas |

Importe o subcaminho `styles.css` correspondente de cada componente. Renderize-os
sob o tema do Prism da aplicação. Botões, campos de busca, diálogos de inserção
e menus de bloco usam MUI, portanto as substituições de componentes e configurações
de localidade da aplicação também se aplicam dentro do espaço de trabalho.

`parseResearchMarkdown` reconhece equações em linha e em bloco sem carregar um
renderizador de equações. Passe `sourceProfile="docusaurus"` para `ResearchDocument` ou
`parseResearchMarkdown` ao renderizar documentos que declaram âncoras de título
`{#id}` explícitas e links `#fragment` com namespace (o perfil padrão `'research'`
trata títulos literalmente). O leitor e o editor renderizam por meio da dependência KaTeX
declarada pelo Prism; o tokenizador Markdown acompanha o Prism. Os consumidores não
precisam fornecer outra versão do renderizador. Os diagramas são centralizados até
a largura natural e reduzem para 75% em telas estreitas antes de rolar horizontalmente;
renderizadores personalizados podem compartilhar o mesmo dimensionamento via `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`.

## Um único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

As cores vêm de `theme.palette`; os raios de borda do editor e do grafo vêm de
`theme.shape.borderRadius`. Sobrescreva esses valores pelo
[tema do Prism](./theme.md), em vez de adicionar CSS global para `button` ou `input`.
Os componentes científicos também expõem duas variáveis CSS herdadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

A primeira controla limites estruturais. A segunda controla o foco do teclado
e o indicador de inserção do editor. A seleção muda de cor sem deslocar
o layout. Nós, controles, arestas e o índice pesquisável do React Flow herdam a
mesma paleta. Os controles nativos do canvas permanecem isolados ao grafo.

`className` e `sx` permitem composição por instância. Os rótulos do grafo e do editor são
configuráveis; passe um objeto `labels` para localizar seus controles. O slot
`renderDetails` de um grafo pode conter informações de revisão e verificação específicas
da aplicação sem acoplar o Prism ao backend dessa aplicação.

## Mantenha a semântica de documento e de conhecimento separada {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

`ResearchEditor` aceita `initialSource`. Seu callback `onChange` entrega um
`ResearchSnapshot`; chame `getSource()` para obter a origem exata atual.
O método imperativo `ResearchEditorHandle.getSnapshot()` lê o mesmo estado,
incluindo a última transação entregue. Substitua a chave React ao carregar
uma edição diferente, ou reconcilie explicitamente um rascunho existente antes de
substituí-lo. `readOnly` desativa a edição na própria superfície contenteditable.

Widgets científicos registrados usam entradas explícitas de tipo/versão. Um documento
não pode autorizar novos widgets executáveis. Blocos de origem sem suporte permanecem
preservados, e alterar o registro de widgets do host não descarta o rascunho.

`KnowledgeGraph` recebe `KnowledgeGraphData` com identidades estáveis de entidade e relação.
As relações têm portas de entrada/saída ordenadas: elas não são achatadas
em arestas arbitrárias entre pares. O componente valida referências antes da
projeção e limita a vizinhança exibida com `visibleBudget`.
Relações omitidas são contadas explicitamente. Arrastar altera coordenadas visuais
por meio de `onLayoutChange`; isso não altera a relação de conhecimento.

Os papéis das arestas são medidos e posicionados em conjunto, com caixas de rótulo sem sobreposição
que também evitam os limites dos nós. Linhas guia pontilhadas mantêm a associação com rótulos
deslocados; papéis repetidos nunca são mesclados. `edgeLabelGap` e `edgeLabelMaxWidth`
configuram o espaçamento e a quebra de linha. O ajuste à visualização (fit-to-view) inclui a extensão dos rótulos. Clicar
em uma linha seleciona a relação; arrastar continua alterando apenas coordenadas.
Expandir o grafo abre um diálogo em tela cheia cujo nome acessível vem do
título visível do grafo (`labels.title`), e pressionar Escape ou Recolher
restaura o foco do teclado para o botão Expandir em linha (`labels.expand` /
`labels.collapse`).

O host detém a persistência, as permissões, a seleção de revisões e a verificação de provas.
Uma seleção visual ou equação renderizada não é um certificado de prova. Forneça
status verificado e diagnósticos a partir do host por meio de `renderDetails` e
componentes comuns do Prism.

## Equações no próprio texto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

Equações em linha e em bloco abrem dentro do documento. Clique em uma equação ou
entre em uma equação em linha adjacente com uma tecla de seta. `Ctrl/Command + Shift + M`
insere uma equação em linha. `Escape` ou `Enter` retorna ao documento;
`Shift + Enter` permanece disponível para o MathLive. Setas nos limites navegam para fora da
fórmula. Uma equação em bloco sem vizinho de texto alcançável cria um
parágrafo editável ao sair. Edições de fórmula participam do histórico de
desfazer/refazer do documento, incluindo edições feitas no campo de origem LaTeX.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` localiza os controles do host; `math.locale` seleciona a localidade do
MathLive. O MathLive usa uma localidade e um teclado virtual globais ao documento. Editores em
uma mesma página devem compartilhar a localidade da aplicação. O host pode configurar macros,
atalhos em linha e combinações de teclas por meio de `math.options`. Essas são configurações
iniciais confiáveis: remonte o campo de entrada para substituí-las. Texto de documento importado
nunca fornece configuração executável.

`MathInput` também pode ser usado de forma independente. Forneça `value` e
`onChange` controlados; retornar `false` rejeita a edição de forma síncrona. `onExit` devolve
o foco ao host, e `onHistory` delega desfazer/refazer ao seu histórico de
transações. `readOnly`, rótulos e valor permanecem reativos. O host é responsável pelo
armazenamento de rascunhos e pela resolução de conflitos.

O motor visual é o [MathLive](https://mathlive.io/mathfield/guides/integration/),
carregado na primeira edição. As fontes são empacotadas localmente; o componente não carrega
recursos de CDN, arquivos de som nem um motor de cálculo. Os controles MUI e as cores do teclado
herdam o tema do Prism. Um sanitizador preserva o layout matemático, o receptor de entrada
editável e os ícones SVG locais enquanto remove marcação ativa e referências a recursos
externos. Se o carregamento visual falhar, o campo de origem LaTeX permanece utilizável.

Um bloco não alterado mantém sua origem exata, incluindo quebras de linha. Um bloco
editado é serializado como Markdown/LaTeX; blocos vizinhos não alterados permanecem
idênticos byte a byte. Metadados matemáticos sem suporte permanecem no editor de blocos com
preservação de origem. Um slot visual vazio é armazenado explicitamente como `\placeholder{}`. Erros de
sintaxe permanecem visíveis com sua origem. Limites de entrada e de documento rejeitam uma
alteração atomicamente em vez de salvar uma expressão truncada.

Isso é edição de notação. Não estabelece equivalência matemática, não
valida uma prova nem concede um certificado; essas operações pertencem ao serviço de
verificação do host. Limites de comprimento não estabelecem um limite de tempo para
LaTeX arbitrário ou macros confiáveis definidas pelo usuário.

### Selos de observação em grafos de conhecimento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` aceitam `badges: readonly KnowledgeBadge[]` opcional.
Cada selo tem um `label` e um `tone` MUI opcional (`default`, `info`, `success`, `warning`, `error`).
O canvas e o índice renderizam os mesmos chips MUI com quebra automática; o texto dos selos participa da busca no índice.
Atualizar observações preserva a identidade do objeto, a seleção e a estrutura de incidência.

Os selos são observações fornecidas pelo host. O Prism não infere validade de prova nem atualidade de dependências
a partir de uma cor, uma relação ou um layout bem-sucedido. Mantenha dimensões independentes separadas, por exemplo
`Judgment verified` e `Review dependencies`, e preserve a identidade exata da observação no inspetor.

Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
ao navegar por vizinhanças aninhadas (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que o foco e os limites de portas
repetidas permaneçam previsíveis entre transições de grafo.

## Edição colaborativa, rascunhos e fluxos de revisão {#collaborative-editing-and-reviews}

Quando combinado com [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` oferece primitivas completas de
edição colaborativa e revisão de publicação:

- **Colaboração em tempo real e rascunhos offline:** `CollaborativeResearchEditor` envolve
  `ResearchEditor` com `ResearchCollaboration` e
  `createNetronResearchTransport`, transmitindo edições de intervalo, seleções de pares
  (`ResearchPeerSelection`), histórico de revisões (`ResearchHistoryTransport`) e
  resolução de conflitos em nível de região (`ResearchMergePlan`), enquanto persiste
  rascunhos offline duráveis via `openResearchDraft` e `listResearchDrafts`
  (lançando `ResearchDraftConflictError` ou `ResearchDraftRevokedError` em
  sessões concorrentes ou revogadas).
- **Artigos extensos, tabelas e matemática visual:** `createResearchArticle` /
  `createResearchArticleAsync` indexam manuscritos científicos extensos em
  páginas posicionadas na origem (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), enquanto `ResearchEditor` oferece suporte à edição entre
  páginas de artigos, reestruturação de tabelas no TipTap e preservação de rascunhos de equações
  entre reindexações.
- **Discussões, sugestões e fluxos de trabalho:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` e `ResearchNotifications` conectam
  threads de trechos ancorados, menções `@`, alterações propostas e estados de
  aprovação em múltiplos estágios a transportes RPC do Titan-Lumen.
- **Rotas de revisão, análises e caixa de entrada:** `ResearchRouteBuilder` edita
  rotas de aprovação aninhadas condicionais e estágios de revisores; `ResearchReviewDashboard` e
  `ResearchReviewInsights` filtram janelas de revisão ativas, navegam das barras de tendência
  para documentos correspondentes e exportam relatórios CSV/JSON autorizados
  (`exportReviewOverview`); `ResearchNotificationCenter` e `ResearchInbox`
  exibem itens pessoais da caixa de entrada e sincronizam recibos de leitura via Netron.
