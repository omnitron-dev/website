---
sidebar_position: 12
id: "pt-br/frontend/prism/research"
slug: "/pt-br/docs/frontend/prism/research"
title: "Espaços de trabalho de pesquisa"
description: "Documentos científicos, edição em blocos e grafos de conhecimento tipados com um tema MUI compartilhado."
locale: "pt-br"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Espaços de trabalho de pesquisa {#research-workspaces}

O Prism fornece componentes componíveis de forma independente para aplicações de pesquisa:

| Componente | Importação | Responsabilidade |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Renderizar Markdown, equações, diagramas, metadados de origem e blocos interativos registrados |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Editar blocos científicos e entregar um snapshot exato do código-fonte |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Editar LaTeX visualmente no próprio local ou por meio do seu campo de código-fonte |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Inspecionar entidades e relações tipadas por meio de um grafo ou índice pesquisável |

Importe o subcaminho `styles.css` correspondente para cada componente. Renderize-os
sob o tema do Prism da aplicação. Botões, campos de pesquisa, caixas de diálogo de inserção
e menus de bloco usam MUI, portanto, as substituições de componentes e as configurações de localidade
da aplicação também se aplicam dentro do espaço de trabalho.

`parseResearchMarkdown` reconhece equações em linha e em bloco sem carregar um
renderizador de equações. O leitor e o editor renderizam por meio da dependência declarada do KaTeX
no Prism; o tokenizador de Markdown acompanha o Prism. Os consumidores não precisam
substituir uma segunda versão do renderizador.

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
e o indicador de inserção do editor. A seleção altera a cor sem deslocar
o layout. Nós, controles, arestas do React Flow e o índice pesquisável herdam
a mesma paleta. Controles nativos de canvas permanecem com escopo restrito ao grafo.

`className` e `sx` permitem a composição por instância. Os rótulos do grafo e do editor são
configuráveis; passe um objeto `labels` para localizar seus controles. O slot
`renderDetails` de um grafo pode conter informações de revisão e verificação específicas da aplicação
sem acoplar o Prism ao backend dessa aplicação.

## Mantenha a semântica do documento e do conhecimento separada {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

`ResearchEditor` aceita `initialSource`. Seu callback `onChange` entrega um
`ResearchSnapshot`; chame `getSource()` para obter o código-fonte atual exato.
O método imperativo `ResearchEditorHandle.getSnapshot()` lê o mesmo estado,
incluindo a última transação entregue. Substitua a chave React ao carregar
uma edição diferente ou reconcilie explicitamente um rascunho existente antes de
substituí-lo. `readOnly` desabilita a edição na própria superfície contenteditable.

Widgets científicos registrados usam entradas explícitas de tipo/versão. Um documento
não pode autorizar novos widgets executáveis. Blocos de código-fonte sem suporte permanecem
preservados, e alterar o registro de widgets do host não descarta o rascunho.

`KnowledgeGraph` recebe `KnowledgeGraphData` com identidades estáveis de entidades e
relações. As relações possuem portas de entrada/saída ordenadas: elas não são achatadas
em arestas arbitrárias entre pares. O componente valida as referências antes da
projeção e limita a vizinhança exibida com `visibleBudget`.
Relações omitidas são contabilizadas explicitamente. Arrastar altera as coordenadas visuais
por meio de `onLayoutChange`; isso não altera a relação de conhecimento.

Os papéis das arestas são medidos e posicionados em conjunto, com caixas de rótulo sem sobreposição
que também evitam os limites dos nós. Linhas-guia pontilhadas mantêm a associação com rótulos
deslocados; papéis repetidos nunca são mesclados. `edgeLabelGap` e `edgeLabelMaxWidth`
configuram o espaçamento e a quebra de linha. O ajuste à visualização inclui a extensão dos rótulos. Clicar
em uma linha seleciona a relação; arrastar continua alterando apenas as coordenadas.

O host é responsável pela persistência, permissões, seleção de revisões e verificação de provas.
Uma seleção visual ou equação renderizada não é um certificado de prova. Forneça
status verificado e diagnósticos a partir do host por meio de `renderDetails` e dos
componentes comuns do Prism.

## Equações no próprio local {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

Equações em linha e em bloco de exibição abrem dentro do documento. Clique em uma equação ou
entre em uma equação em linha adjacente com uma tecla de seta. `Ctrl/Command + Shift + M`
insere uma equação em linha. `Escape` ou `Enter` retorna ao documento;
`Shift + Enter` permanece disponível para o MathLive. Setas nos limites saem da
fórmula. Uma equação em bloco de exibição sem vizinho de texto alcançável cria um
parágrafo editável ao sair. Edições de fórmula participam do histórico de
desfazer/refazer do documento, incluindo edições feitas no campo de código-fonte LaTeX.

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
MathLive. O MathLive usa uma localidade e um teclado virtual em nível de documento. Editores em
uma mesma página devem compartilhar a localidade da aplicação. O host pode configurar macros,
atalhos em linha e atalhos de teclado por meio de `math.options`. Essas são configurações iniciais
e confiáveis: remonte o campo de entrada para substituí-las. Texto importado de documentos
nunca fornece configuração executável.

`MathInput` também pode ser usado de forma independente. Forneça `value` controlado e
`onChange`; retornar `false` rejeita a edição de forma síncrona. `onExit` devolve o
foco ao host, e `onHistory` delega desfazer/refazer ao seu histórico de transações.
`readOnly`, rótulos e valor permanecem reativos. O host é responsável pelo armazenamento
de rascunhos e pela resolução de conflitos.

O mecanismo visual é o [MathLive](https://mathlive.io/mathfield/guides/integration/),
carregado na primeira edição. As fontes são empacotadas localmente; o componente não carrega
recursos de CDN, arquivos de som nem um mecanismo de cálculo. Os controles MUI e as cores do teclado
herdam o tema do Prism. Um sanitizador preserva o layout matemático, o coletor de entrada
editável e os ícones SVG locais enquanto remove marcações ativas e referências a recursos
externos. Se o carregamento visual falhar, o campo de código-fonte LaTeX permanece utilizável.

Um bloco não tocado mantém seu código-fonte exato, incluindo quebras de linha. Um bloco
editado é serializado como Markdown/LaTeX; blocos vizinhos não tocados permanecem
idênticos byte a byte. Metadados matemáticos sem suporte permanecem no editor de blocos com preservação
de código-fonte. Um espaço visual vazio é armazenado explicitamente como `\placeholder{}`. Erros de
sintaxe permanecem visíveis com seu código-fonte. Limites de entrada e de documento rejeitam uma
alteração atomicamente em vez de salvar uma expressão truncada.

Isto é edição de notação. Ela não estabelece equivalência matemática,
não valida uma prova nem concede um certificado; essas operações pertencem ao serviço de
verificação do host. Limites de comprimento não estabelecem um limite de tempo para LaTeX
arbitrário ou macros confiáveis definidas pelo usuário.

### Selos de observação em grafos de conhecimento {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` aceitam `badges: readonly KnowledgeBadge[]` opcional.
Cada selo possui um `label` e um `tone` MUI opcional (`default`, `info`, `success`, `warning`, `error`).
O canvas e o índice renderizam os mesmos chips MUI com quebra de linha; o texto do selo participa da pesquisa do índice.
Atualizar observações preserva a identidade do objeto, a seleção e a estrutura de incidência.

Os selos são observações fornecidas pelo host. O Prism não infere validade de prova nem atualidade de dependências
a partir de uma cor, uma relação ou um layout bem-sucedido. Mantenha dimensões independentes separadas, por exemplo
`Judgment verified` e `Review dependencies`, e mantenha a identidade exata da observação no inspetor.
