---
id: "pt-br/lumen/authoring"
slug: "/pt-br/docs/lumen/authoring"
title: "Escrevendo com o Lumen"
description: "Escreva uma página do Lumen com links, abas, exemplos executáveis, matemática e diagramas."
locale: "pt-br"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Escrevendo com o Lumen {#authoring-with-lumen}

Mantenha o documento útil como HTML estático. Adicione uma ilha onde a interação ajude o leitor a inspecionar um resultado.

## Rotas e cabeçalhos estáveis {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Uma barra inicial torna `slug` uma rota absoluta do site. Um slug relativo é resolvido a partir do diretório do documento. Um `index.md` usa sua rota pai. `id` nomeia o documento no corpus e na barra lateral; ele é separado da rota pública.

Use IDs de cabeçalho explícitos quando outras páginas ou leitores externos dependerem de um link. Cabeçalhos automáticos repetidos recebem sufixos numéricos exclusivos. IDs explícitos duplicados são erros.

## Uma fonte, múltiplos leitores {#one-source-multiple-readers}

:::note{title="Mantenha o contrato visível"}
Declare a propriedade, os pré-requisitos, o comportamento em falhas e a limpeza ao lado do exemplo. A busca e as exportações para agentes veem a mesma árvore pública de documentos.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Abra **Diagram source** abaixo do desenho para ver sua entrada Mermaid. É a mesma entrada que o navegador renderiza.

Os diagramas Mermaid usam o mecanismo real do navegador, incluindo seus layouts ELK. O HTML estático preserva o código-fonte legível do diagrama. O cliente registra `MermaidDiagram` e carrega o mecanismo quando a ilha se torna visível; diagramas inválidos exibem um erro e mantêm seu código-fonte. O auxiliar compartilhado está disponível em `@omnitron-dev/lumen-ast/diagrams`. Ele requer um DOM de navegador para renderização SVG; atualmente, as exportações para PDF e Markdown mantêm o código-fonte do diagrama. Coloque rótulos com pontuação entre aspas, por exemplo `A["Infrastructure (Docker / bare-metal)"]`. Códigos de escape do Mermaid usam `#quot;` ou `#40;`, sem o prefixo HTML `&`. Em telas estreitas, role o diagrama horizontalmente ou expanda seu código-fonte.

## Árvores de arquivos {#file-trees}

Use o bloco integrado de árvore de arquivos para layouts de diretórios. Mantenha os nomes de arquivos em código em linha e as descrições em Markdown comum. A partir do Lumen 0.4.8, pastas com filhos usam controles nativos de expansão acessíveis por teclado e iniciam expandidas.

:::filetree{title="my-service/"}
- `src/` — código-fonte da aplicação
  - `main.ts` — ponto de entrada
  - `modules/`
    - `users.module.ts` — módulo de funcionalidade
- `package.json` — dependências e comandos
:::

Copie este Markdown para reproduzir a árvore:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

O bloco é renderizado como HTML estático. Listas aninhadas, nomes de arquivos e anotações permanecem legíveis na busca e nas exportações para Markdown e PDF; arquivos não são links falsos. Esta é uma diretiva de build do Lumen. O Prism ResearchEditor a preserva como código-fonte opaco; o leitor autônomo ResearchDocument relata uma diretiva desconhecida em vez de renderizar uma árvore de arquivos.

## Ilhas React seletivas {#selective-react-islands}

Um widget PDX declara props literais. O ponto de entrada do cliente do site registra seu componente React com `LumenShell`; o runtime compartilhado do portal o ativa no gatilho declarado.

```jsx
<ApiExplorer hydrate="load" />
```

O [explorador de API](../reference/api-index.mdx) deste site é uma ilha funcional apoiada por um inventário gerado de exportações públicas. O restante do documento permanece renderizado no servidor e legível sem JavaScript.

Os gatilhos de ativação suportados são `load`, `idle`, `visible` e `interaction`.
As props atravessam uma fronteira JSON estrita compartilhada entre o SSR e o navegador por meio de `@omnitron-dev/lumen-ast/islands`. Valores não suportados, ciclos e props muito grandes falham explicitamente; eles não são convertidos silenciosamente em valores diferentes. Expressões arbitrárias em documentos não são código de aplicação. Importe e registre os componentes da aplicação no ponto de entrada confiável do cliente.

## Código-fonte de componente {#component-source}

Use `ComponentExample` de `@omnitron-dev/lumen-ui/blocks` para manter uma pré-visualização React confiável ao lado do módulo exato que a implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisitos de versão"}
`ComponentExample`, sua seção expansível nativa Source e o controle Reset estão disponíveis a partir do Lumen 0.4.8. O isolamento de erros da pré-visualização, o destaque de sintaxe progressivo e o ponto de entrada `@omnitron-dev/lumen-ast/highlight` exigem o Lumen 0.4.9 ou posterior.
:::

Source usa um elemento nativo de expansão e permanece legível antes da hidratação. Reset remonta a pré-visualização mantendo o código-fonte aberto; um erro de renderização no cliente fica contido na pré-visualização para que Source e Reset continuem disponíveis. O controle de cópia preserva o texto original, os comentários e as quebras de linha. O [catálogo do Prism](../frontend/prism/components.md) usa essa mesma estrutura.

`CodeBlock` adiciona cores de sintaxe claras e escuras quando seu código-fonte se torna visível. Ele usa o ponto de entrada seguro para navegador `@omnitron-dev/lumen-ast/highlight`, que exporta `highlightCode` e tipos de tokens literais e carrega a gramática da linguagem solicitada sob demanda. O compilador TypeScript e o Twoslash ficam fora do pacote do cliente. Linguagens desconhecidas permanecem como texto simples; uma falha no download da gramática exibe um status ao lado do código-fonte completo.

A partir da versão 0.4.12, as cores de sintaxe são independentes da carga da máquina. A tokenização usa um orçamento determinístico de entrada: até 2.500 linhas (as primeiras 400 para blocos maiores), 2.048 caracteres por linha e 131.072 caracteres no total. Ela para antes da primeira linha que excede o orçamento e mantém essa linha e todo o código-fonte seguinte como texto simples. A cópia sempre preserva o código-fonte original completo e as quebras de linha.

## Inspecionar tipos inferidos {#inspect-inferred-types}

Um bloco `typescript twoslash` solicita análise do serviço de linguagem real do TypeScript. O circunflexo aponta para o símbolo na linha anterior:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

A anotação acima é gerada durante o build deste site. Não é um rótulo de tipo escrito manualmente. A análise usa as bibliotecas padrão empacotadas do compilador em um arquivo virtual autônomo; ela não executa o código nem importa as dependências do workspace deste site.

## Documentos matemáticos {#mathematical-documents}

Matemática em linha como $E = mc^2$ e equações em bloco usam KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

O ponto de entrada do cliente deste site importa `@omnitron-dev/prism/components/research/styles.css`, portanto o Vite publica a folha de estilos matemática compartilhada e suas fontes junto com os outros ativos locais. Nenhuma CDN de fontes é necessária.

Para um artigo, defina `pdf.paperSections` com os IDs de documento ou caminhos de origem desejados e execute:

```bash
lumen pdf --outDir papers
```

O comando grava um PDF por documento público selecionado usando o compilador Typst offline. O diretório de saída é obrigatório; uma seleção pública vazia ou uma entrada `pdf.paperSections` desconhecida falha antes da compilação. Os IDs dos documentos determinam os nomes dos arquivos PDF dentro desse diretório; caminhos absolutos e travessia de diretórios são rejeitados. Comandos matemáticos não suportados falham explicitamente. `katexMacros` em HTML não definem macros de PDF; blocos de diagrama mantêm seu código-fonte na saída em PDF.

Use `lumen types --outDir generated` para exportar uniões TypeScript de IDs de documentos públicos, rotas e IDs de objetos matemáticos. Um corpus intencionalmente vazio produz uniões `never`. Ambos os comandos de exportação rejeitam erros de análise e substituem completamente sua geração anterior por meio do publicador verificado do Lumen. Uma compilação com falha preserva a saída anterior. Use um diretório dedicado para cada exportação, separado da saída do site estático e de seus ancestrais ou descendentes.

O diretório de origem configurado (`docs` por padrão) deve existir. Ele pode estar vazio, incluindo um site que tenha conteúdo apenas em `pagesDir`; um diretório de páginas explicitamente configurado também deve existir. Um diretório ausente é um erro, não um corpus vazio.

## Executar um exemplo isolado {#run-an-isolated-example}

Este trecho JavaScript é executado dentro de um worker dedicado do navegador com um runtime QuickJS sem capacidades privilegiadas. Ele não tem rede, DOM, sistema de arquivos nem credenciais do host. Editar o trecho altera apenas este exemplo local; ele não chama nenhum serviço do Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

O editor acima inicia com o valor literal de `code` deste widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Execute a expressão inicial para produzir `[2, 4, 6]`. Altere o multiplicador e execute novamente. Redefina a expressão recarregando a página. Um tempo limite excedido ou uma expressão inválida aparece na área de resultado; uma execução subsequente inicia uma nova execução limpa.

## Lendo conteúdo largo {#reading-wide-content}

Código, tabelas, diagramas e a lista de símbolos da API mantêm sua própria rolagem nativa. As barras de rolagem internas permanecem finas e aparecem ao passar o mouse ou ao receber foco do teclado, sem alterar o layout. Os modos de toque e alto contraste mantêm a visibilidade nativa. Use Tab para alcançar um bloco de código, tabela ou diagrama e, em seguida, as teclas de seta para rolar; árvores de arquivos usam seus controles de expansão existentes. O HTML estático continua utilizável sem JavaScript no cliente.

Em uma tabela Markdown, a linha de hífens marca os cabeçalhos das colunas. Adicione dois-pontos ao final para alinhar à direita uma coluna numérica, ou dois-pontos em ambas as extremidades para centralizá-la. Este manual inclui a correção do renderizador do Lumen que preserva essas escolhas em HTML e PDF. Seu espelho em Markdown mantém o alinhamento original. Você pode inspecionar a tabela na [lista de pacotes](../reference/packages.md).

## Verificar o resultado {#verify-the-result}

Execute `lumen check` enquanto escreve e, em seguida, faça o build e inspecione a saída real. O fato de um analisador aceitar um widget não garante que seu componente registrado foi carregado; teste-o na pré-visualização de produção. Verifique o foco do teclado, viewports estreitos e ambos os temas de cores.


## Veja também {#see-also}

- [Arquitetura e limites de verificação](./architecture.md)
- [Vitrine funcional](./showcase.md)
- [Casos de uso](./use-cases.md)
- [O build deste site](./this-site.md)
