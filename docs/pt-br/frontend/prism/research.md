---
sidebar_position: 12
id: "pt-br/frontend/prism/research"
slug: "/pt-br/docs/frontend/prism/research"
title: "Espaços de trabalho de pesquisa"
description: "Documentos científicos, edição em blocos e grafos de conhecimento tipados com um tema MUI compartilhado."
locale: "pt-br"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Espaços de trabalho de pesquisa {#research-workspaces}

O Prism fornece componentes combináveis de forma independente para aplicações de pesquisa:

| Componente | Importação | Responsabilidade |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, equações, diagramas Mermaid isolados (`embeddedMedia="text"` com lista de permissões estrita de fluxogramas de texto), artigos multipágina indexados, comparações paginadas (com navegação de alterações controlada/não controlada e `renderChangeActions`) e citações com mapeamento exato de origem (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar blocos científicos, tabelas e equações LaTeX visuais com colaboração em tempo real via Netron (`ResearchCollaboration`, `createNetronResearchTransport`), rascunhos offline duráveis (`openResearchDraft`, `listResearchDrafts`), histórico de revisões, discussões ancoradas e sugestões |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Projetar rotas de revisão condicionais em múltiplos estágios (`createResearchRoute`, `researchRouteError`), inspecionar análises e tendências de revisão (`exportReviewOverview`, `researchReviewMetrics`) e gerenciar notificações da caixa de entrada pessoal |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecionar entidades, relações tipadas e vizinhanças aninhadas com navegação que preserva o foco e portas delimitadas |

Importe o subcaminho `styles.css` correspondente para cada componente. Renderize-os
sob o tema do Prism da aplicação. Botões, campos de pesquisa, diálogos de inserção
e menus de bloco usam MUI, portanto as substituições de componentes e configurações
de localidade da aplicação também se aplicam dentro do espaço de trabalho.

`parseResearchMarkdown` reconhece equações em linha e em bloco sem carregar um
renderizador de equações. Passe `sourceProfile="docusaurus"` para `ResearchDocument` ou
`parseResearchMarkdown` ao renderizar documentos que declaram âncoras de título
explícitas `{#id}`, links com namespace `#fragment` e callouts no estilo Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callouts aninhados por
meio de dois-pontos extras no par externo, aberturas sem correspondência literais com
limites de profundidade aplicados antes do achatamento, cercas intactas dentro de
código/matemática/HTML bruto e callouts imediatamente após um comentário HTML completo
ou um `<div>` pareado simples; blocos HTML complexos exigem uma linha em branco; o
perfil padrão `'research'` trata títulos literalmente). O leitor e o editor renderizam
por meio da dependência declarada do KaTeX no Prism; o tokenizador Markdown é empacotado
com o Prism. Os consumidores não precisam substituir uma segunda versão do renderizador.
Os diagramas são centralizados até a sua largura natural e encolhem até 75% em telas
estreitas antes de rolar horizontalmente; renderizadores personalizados podem compartilhar
o mesmo dimensionamento via `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`.

## Um único sistema visual {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

As cores vêm de `theme.palette`; os raios de borda do editor e do grafo vêm de
`theme.shape.borderRadius`. Substitua-os por meio do
[tema do Prism](./theme.md), em vez de adicionar CSS global para `button` ou `input`.
Os componentes científicos também expõem duas variáveis CSS herdadas:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

A primeira controla os limites estruturais. A segunda controla o foco do teclado
e o indicador de inserção do editor. A seleção altera a cor sem mover o layout.
Nós, controles, arestas e o índice pesquisável do React Flow herdam a mesma
paleta. Controles nativos do canvas permanecem no escopo do grafo.

`className` e `sx` permitem composição por instância. Os rótulos do grafo e do
editor são configuráveis; passe um objeto `labels` para localizar seus controles.
O slot `renderDetails` de um grafo pode conter informações de revisão e verificação
específicas da aplicação sem acoplar o Prism ao backend dessa aplicação.

## Mantenha a semântica do documento e do conhecimento separadas {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

`ResearchEditor` aceita `initialSource`. Seu callback `onChange` entrega um
`ResearchSnapshot`; chame `getSource()` para obter a origem atual exata.
O `ResearchEditorHandle.getSnapshot()` imperativo lê o mesmo estado,
incluindo a última transação entregue. Se um filtro ProseMirror rejeitar uma
transação de edição de documento, de origem do bloco ou de link, o editor dispara
`source_rejected` e mantém o diálogo de edição aberto com a entrada do usuário
intacta. Substitua a chave React ao carregar uma edição diferente ou reconcilie
explicitamente um rascunho existente antes de substituí-lo. `readOnly` desabilita
a edição na própria superfície contenteditable.

Widgets científicos registrados usam entradas explícitas de tipo/versão. Um documento
não pode autorizar novos widgets executáveis. Blocos de origem sem suporte permanecem
preservados, e alterar o registro de widgets do host não descarta o rascunho.

`KnowledgeGraph` recebe `KnowledgeGraphData` com identidades estáveis de entidades e
relações. As relações possuem portas de entrada/saída ordenadas: elas não são achatadas
em arestas arbitrárias entre pares. O componente valida as referências antes da projeção
e limita a vizinhança exibida com `visibleBudget`. Relações omitidas são contabilizadas
explicitamente. Arrastar altera as coordenadas visuais por meio de `onLayoutChange`; isso
não altera a relação de conhecimento.

Os papéis das arestas são medidos e posicionados em conjunto, com caixas de rótulo que
não se sobrepõem e que também evitam os limites dos nós. Linhas guia pontilhadas mantêm
a associação com rótulos deslocados; papéis repetidos nunca são mesclados. `edgeLabelGap`
e `edgeLabelMaxWidth` configuram o espaçamento e a quebra de linha. O ajuste à visualização
inclui a extensão dos rótulos. Clicar em uma linha seleciona a relação; arrastar continua
alterando apenas as coordenadas. Expandir o grafo abre um diálogo em tela cheia cujo nome
acessível vem do título visível do grafo (`labels.title`), e pressionar Escape ou Recolher
restaura o foco do teclado para o botão Expandir em linha (`labels.expand` /
`labels.collapse`).

O host é responsável pela persistência, permissões, seleção de revisão e verificação de
provas. Uma seleção visual ou equação renderizada não é um certificado de prova. Forneça
o status verificado e os diagnósticos a partir do host por meio de `renderDetails` e
componentes comuns do Prism.

## Equações no local {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

Equações em linha e em bloco abrem dentro do documento. Clique em uma equação ou
entre em uma equação em linha adjacente com uma tecla de seta. `Ctrl/Command + Shift + M`
insere uma equação em linha. `Escape` ou `Enter` retorna ao documento;
`Shift + Enter` permanece disponível para o MathLive. Setas nos limites navegam para fora
da fórmula. Uma equação em bloco sem nenhum vizinho de texto alcançável cria um parágrafo
editável ao sair. Edições de fórmula participam do histórico de desfazer/refazer do
documento, incluindo edições feitas no campo de origem LaTeX.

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
MathLive. O MathLive usa uma localidade e um teclado virtual em nível de documento.
Editores em uma mesma página devem compartilhar a localidade da aplicação. O host pode
configurar macros, atalhos em linha e combinações de teclas por meio de `math.options`.
Essas são configurações iniciais e confiáveis: remonte o campo de entrada para substituí-las.
Texto de documento importado nunca fornece configuração executável.

`MathInput` também pode ser usado de forma independente. Forneça `value` e
`onChange` controlados; retornar `false` rejeita a edição de forma síncrona. `onExit`
devolve o foco ao host, e `onHistory` delega desfazer/refazer para seu histórico de
transações. `readOnly`, rótulos e valor permanecem reativos. O host é responsável pelo
armazenamento de rascunhos e pela resolução de conflitos.

O motor visual é o [MathLive](https://mathlive.io/mathfield/guides/integration/),
carregado na primeira edição. As fontes são empacotadas localmente; o componente não
carrega recursos de CDN, arquivos de som ou um mecanismo de computação. Os controles MUI
e as cores do teclado herdam o tema do Prism. Um sanitizador preserva o layout matemático,
o coletor de entrada editável e os ícones SVG locais enquanto remove marcação ativa e
referências a recursos externos. Se o carregamento visual falhar, o campo de origem LaTeX
permanece utilizável.

Um bloco intacto retém sua origem exata, incluindo quebras de linha. Um bloco editado é
serializado como Markdown/LaTeX; blocos vizinhos intactos permanecem idênticos byte a byte.
Metadados matemáticos sem suporte permanecem no editor de blocos que preserva a origem.
Um slot visual vazio é armazenado explicitamente como `\placeholder{}`. Erros de sintaxe
permanecem visíveis com sua origem. Limites de entrada e de documento rejeitam uma
alteração atomicamente em vez de salvar uma expressão truncada.

Isso é edição de notação. Ela não estabelece equivalência matemática, valida uma prova
ou concede um certificado; essas operações pertencem ao serviço de verificação do host.
Limites de comprimento não estabelecem um limite de tempo para LaTeX arbitrário ou macros
confiáveis definidas pelo usuário.

### Selos de observação em grafos de conhecimento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` aceitam `badges: readonly KnowledgeBadge[]` opcional.
Cada selo tem um `label` e um `tone` opcional do MUI (`default`, `info`, `success`, `warning`, `error`).
O canvas e o índice renderizam os mesmos chips MUI com quebra de linha; o texto do selo participa da pesquisa no índice.
Atualizar observações preserva a identidade do objeto, a seleção e a estrutura de incidência.

Os selos são observações fornecidas pelo host. O Prism não infere validade de prova nem
atualidade de dependências a partir de uma cor, de uma relação ou de um layout bem-sucedido.
Mantenha dimensões independentes separadas, por exemplo `Judgment verified` e
`Review dependencies`, e retenha a identidade exata da observação no inspetor.

Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
ao navegar por vizinhanças aninhadas (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) para que o foco e os limites de
portas repetidas permaneçam previsíveis entre transições do grafo. O mesmo subcaminho
exporta os utilitários de modelo de grafo `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` e `defaultKnowledgeGraphLabels` para validar e
projetar visualizações delimitadas fora do React.

## Edição colaborativa, rascunhos e fluxos de revisão {#collaborative-editing-and-reviews}

Quando combinado com [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fornece primitivas completas de
edição colaborativa e revisão de publicação:

- **Colaboração ao vivo e rascunhos offline:** `CollaborativeResearchEditor` envolve
  `ResearchEditor` com `ResearchCollaboration` e
  `createNetronResearchTransport`, transmitindo edições de intervalo, seleções de pares
  (`ResearchPeerSelection`), histórico de revisões (`ResearchHistoryTransport`) e
  resolução de conflitos no nível de região (`ResearchMergePlan`), enquanto persiste
  rascunhos offline duráveis via `openResearchDraft` e `listResearchDrafts`
  (lançando `ResearchDraftConflictError` ou `ResearchDraftRevokedError` em
  sessões concorrentes ou revogadas).
- **Artigos extensos, diagramas, comparações e matemática visual:** `createResearchArticle` /
  `createResearchArticleAsync` indexam manuscritos científicos extensos em
  páginas posicionadas pela origem (`ResearchArticle`, `ResearchComparison` — com suporte a
  `initialChangeIndex`, `changeIndex` controlado / `onChangeIndexChange(index, change)`
  e `renderChangeActions(change, index)` — `ResearchDiagram` autônomo com
  `embeddedMedia?: 'inline' | 'text'` permitindo fluxogramas estritamente apenas em texto antes
  de carregar o Mermaid enquanto mantém motores que não sejam Mermaid como blocos de código-fonte,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; quando um
  `signal` é fornecido a `createResearchArticleAsync`, ele cede uma microtask
  antes da primeira análise síncrona para que edições substituídas no mesmo turno evitem trabalho desnecessário e
  limpa seu temporizador imediatamente ao abortar), enquanto `ResearchEditor` oferece suporte à edição
  entre páginas de artigos, reestruturação de tabelas no TipTap e retenção de rascunhos de
  equações entre reindexações.
- **Discussões, sugestões e fluxos de trabalho (tipos de configuração/transporte):** as
  interfaces TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` e `ResearchNotifications` (exportações somente de tipo passadas como
  props para `CollaborativeResearchEditor`) conectam tópicos ancorados a trechos,
  menções com `@`, alterações propostas e estados de aprovação em múltiplas etapas a transportes
  RPC do Titan-Lumen.
- **Rotas de revisão, análises e caixa de entrada:** `ResearchRouteBuilder` edita rotas
  condicionais aninhadas de aprovação e etapas de revisor (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` e `ResearchReviewInsights`
  filtram janelas de revisão ao vivo (limitando carregamentos concorrentes de página a no máximo 2 por
  visita e coalescendo atualizações finais), navegam das barras de tendência para os documentos
  correspondentes e exportam relatórios CSV/JSON autorizados (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` e `ResearchInbox`
  exibem itens pessoais da caixa de entrada e sincronizam confirmações de leitura pelo Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
