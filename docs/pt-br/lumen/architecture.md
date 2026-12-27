---
id: "pt-br/lumen/architecture"
slug: "/pt-br/docs/lumen/architecture"
title: "Arquitetura do Lumen"
description: "Acompanhe um documento por análise sintática, projeção de acesso, renderização estática, busca local e ativação no navegador."
locale: "pt-br"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Arquitetura do Lumen {#lumen-architecture}

O Lumen separa o significado do documento, a publicação e o comportamento no navegador. O compilador produz uma árvore tipada; o corpus atribui a identidade do documento e resolve referências; o publicador emite os artefatos para um público selecionado. Componentes React confiáveis então tornam interativas as regiões selecionadas. Essa separação permite que o mesmo documento alimente uma página web, um cliente Markdown, um índice de busca ou um PDF sem tratar a fonte como um módulo de aplicação.

## Explore o pipeline {#explore-the-pipeline}

Escolha um estágio neste exemplo funcional do Prism. Os painéis de análise sintática, resolução de links, verificação, projeção e publicação mostram resultados capturados das APIs instaladas do Lumen para um pequeno corpus fictício. O estágio **Activate** contém uma atualização real de estado do React. A seleção do estágio em si não reconstrói um site nem inicia um serviço.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pt-br" />

O estágio **Verify** compara um link aceito com um destino ausente; **Project** mostra por que remover conteúdo restrito antes da publicação difere de ocultá-lo no navegador. **Render** permite que você inspecione HTML, Markdown, registros de busca e o índice de agente. O painel de código-fonte expõe o componente de exemplo usado aqui.

## Acompanhe um documento {#follow-a-document}

| Estágio | Entrada | Saída | Onde executa |
| --- | --- | --- | --- |
| Análise | Markdown/PDX e frontmatter | `LumenDocumentAst`, posições e diagnósticos | Processo de build; as APIs de análise sintática também podem ser usadas de forma independente |
| Montagem | Documentos analisados e configuração de rotas | `CorpusGraph` com IDs, rotas, âncoras e relacionamentos declarados | Processo de build |
| Verificação | Grafo, árvores de documentos e gates selecionados | Resultados nomeados com erros ou avisos | CLI ou sua própria integração |
| Projeção | Corpus mais papéis de público | Documentos e seções permitidos, com metadados derivados | Antes da renderização pública, indexação e exportações |
| Publicação | Documentos projetados, layout confiável e registro de ilhas | HTML, assets empacotados, arquivos Pagefind, espelhos Markdown e exportações para agentes | Processo de build |
| Ativação | HTML publicado, descritores de ilhas e registro de cliente | Componentes interativos sob `LumenShell` | Navegador do leitor |

Os estágios descrevem responsabilidades, e não uma promessa de que cada comando execute todos os gates. A [tabela de verificação](#what-checks-prove) explica essa distinção. A ativação no navegador não reanalisa todo o corpus de origem nem inicia um serviço Titan.

## Um documento é dado; um componente é código confiável {#a-document-is-data-a-component-is-trusted-code}

O ponto de entrada público `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nós tipados e transformações. O analisador aceita Markdown, diretivas suportadas e widgets PDX literais. Ele não executa importações MDX, expressões JavaScript arbitrárias ou expressões de manipuladores de eventos a partir do texto do documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Um widget nomeia um componente no registro confiável do site e passa dados serializáveis. O build precisa desse componente para produzir uma prévia inicial útil; o navegador precisa do registro correspondente para anexar comportamento. Um registro ausente é um erro de integração, não um novo componente inferido a partir de seu nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` é o wrapper deste site em torno de `ComponentExample` do Prism; não é uma tag integrada do Lumen disponível em todo projeto. Seu código-fonte e sua prévia vêm do mesmo módulo de exemplo. Consulte [autoria](./authoring.md) para detalhes de registro e exibição de código-fonte.

## O grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` armazena IDs de documentos, caminhos de origem, rotas de saída, âncoras de títulos, objetos matemáticos e relacionamentos. Os links podem ser resolvidos por meio do grafo em vez de depender apenas de nomes de arquivos. Arestas de dependência explícitas participam da ordenação de dependências; links comuns de navegação podem formar ciclos.

`lumen types --outDir generated` publica uniões de IDs públicos de documentos, rotas e IDs de objetos matemáticos. As aplicações podem consumir essas declarações onde precisarem de verificação de identificadores em tempo de compilação. Isso não tipa automaticamente todo link Markdown ou toda string arbitrária no código da aplicação.

## O que as verificações comprovam {#what-checks-prove}

| Verificação | Evidência implementada | Limite |
| --- | --- | --- |
| Análise sintática e montagem de rotas | Diagnósticos de sintaxe; IDs/rotas duplicados e rotas inválidas são rejeitados | Um documento válido ainda pode conter uma afirmação incorreta |
| `linksGate` e `anchorsGate` | Destinos internos e fragmentos são resolvidos no corpus | URLs externas e comportamento HTTP implantado exigem verificações separadas |
| `codeDefaultsGate` | Padrões documentados selecionados são comparados com declarações TypeScript suportadas, incluindo arquivos-fonte referenciados explicitamente | Não consegue inferir todo padrão em tempo de execução ou ramificação de configuração |
| `undocumentedExportsGate` | Símbolos declarados e exportações de código-fonte selecionadas são confrontados com evidências na documentação | A menção a um símbolo não estabelece cobertura comportamental |
| `codeExamplesGate` | Blocos de código de nível superior vazios são rejeitados | Não compila nem executa exemplos |
| `mathKernelGate` | Integridade de dependências/referências matemáticas, verificações de ciclos e diagnósticos de tradução desatualizada | Não é um assistente de provas nem um verificador de teoremas |
| Um bloco `typescript twoslash` | Análise pelo serviço de linguagem TypeScript desse bloco com as bibliotecas padrão empacotadas | Não executa o exemplo nem resolve as dependências do workspace deste site |

`lumen check` executa o conjunto de gates integrado e os gates personalizados configurados; `--gates` seleciona um subconjunto. `lumen build` realiza verificações de análise/rotas, verificações configuradas de links/âncoras e gates personalizados. Ele não executa implicitamente toda a suíte de `check`. Configure links e âncoras quebrados como `throw` quando a publicação precisar ser interrompida nesses erros.

Este repositório adiciona verificações de código-fonte, importação, rota e navegador para cobrir suas próprias promessas. Esses scripts são integração do site, não capacidades herdadas automaticamente por um novo projeto Lumen. Uma falha deve nomear sua evidência: erro de análise sintática, âncora não resolvida, importação inválida, controle inacessível ou texto impreciso.

## Uma projeção pública, várias saídas {#one-public-projection-several-outputs}

O público padrão é anônimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` aplicam regras de acesso antes de derivar saídas públicas. A árvore projetada fornece conteúdo para HTML, texto de busca, espelhos Markdown e exportações para agentes. Os dados públicos de navegação e layout devem usar o mesmo corpus projetado.

Um artefato estático não possui verificação de identidade em tempo de requisição. Qualquer pessoa que receba um build privilegiado pode ler seus arquivos, incluindo shards de busca e exportações Markdown. Mantenha artefatos públicos e privilegiados em limites de publicação separados e inspecione todos os formatos de saída. Ocultar um item de navegação não é uma política de acesso.

O Pagefind cria um índice local durante o build. O navegador recupera seus módulos e shards publicados a partir do host do site; consultas comuns não exigem um SaaS de busca nem um endpoint Titan. Seus logs de hospedagem, ilhas personalizadas, análises e provedores de busca adicionais permanecem decisões de privacidade separadas. A partir do Lumen 0.4.13, o Pagefind indexa cada documento sob seu locale canônico, usando o padrão configurado apenas para documentos sem um. Valide os índices de idioma emitidos ao publicar um site multilíngue.

Para um manual hospedado em `/manual/`, aponte um `LumenSearchDialog` personalizado para `/manual/pagefind/pagefind.js`. O Lumen 0.4.13 armazena rotas relativas ao índice e deixa que o Pagefind resolva o prefixo de implantação. Suas entradas públicas de `buildSearchIndex` incluem o caminho completo do site e respeitam `trailingSlash`.

## HTML estático e ativação seletiva do React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas de tempo de execução de ilhas, navegação e componentes de busca. As ilhas compartilham o contexto de provedor React do shell. Seu gatilho `load`, `idle`, `visible` ou `interaction` controla o momento da ativação. O runtime preserva a prévia do servidor até que sua substituição seja confirmada; o HTML de origem permanece disponível enquanto o código adiado é carregado.

Este manual fornece um cliente para todo o site para seu cabeçalho, busca e exemplos. Para projetos que usam o layout e o cliente padrão, o Lumen 0.4.13 carrega o cliente em páginas que contêm abas de documento, diagramas ou widgets. Um manual cujo único controle é um grupo `:::tabs` recebe navegação por teclado, e páginas Markdown simples no mesmo build não precisam de script no cliente. Todos os painéis permanecem legíveis antes da ativação.

Uma ilha não é uma sandbox de segurança. Seu código de componente confiável tem as capacidades comuns da sua aplicação cliente. O playground isolado do QuickJS é um mecanismo de execução separado com um limite diferente. Não use o carregamento atrasado de uma ilha como restrição de acesso.

O Mermaid também é uma carga de trabalho distinta no navegador: seu motor real converte o código-fonte do diagrama em SVG após a ativação. Sem JavaScript, os leitores mantêm o fallback do código-fonte. O realce de sintaxe, a análise Twoslash explicitamente solicitada e a tipografia HTML do KaTeX podem acontecer durante o build. Essas operações têm custos diferentes e não devem ser agrupadas na afirmação de que todo recurso é estático.

### Renderizando um corpus grande {#rendering-a-large-corpus}

A partir do Lumen 0.4.13, o renderizador processa quatro documentos por vez por padrão. Defina
`renderConcurrency` em `lumen.config.ts` para escolher um número inteiro positivo
diferente. O prazo de 30 segundos de uma página começa quando sua renderização inicia. Se uma página
falhar, o Lumen cancela as renderizações ativas e mantém a geração publicada
anterior. As rotas e as entradas de manifesto seguem a ordem do corpus mesmo quando uma
página posterior termina primeiro. Na versão 0.4.15, o renderizador cede controle entre páginas para que prévias React suspensas possam concluir o carregamento durante um build paralelo.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos e pontos de entrada em tempo de execução {#formats-and-runtime-entry-points}

| Necessidade | Ponto de entrada público ou comando | Limite de integração |
| --- | --- | --- |
| Analisar ou transformar um documento | `@omnitron-dev/lumen-ast` | Árvore tipada e transformações de saída |
| Realce ou diagramas no navegador | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carregue o recurso específico do navegador; evite uma importação ampla voltada ao servidor |
| Projeto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuração de build, corpus, layout e implantação |
| UI compartilhada e ilhas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registre componentes e comportamento de cliente explicitamente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline exclusivo para Node; seções de papel e fontes selecionadas |
| Acesso local por agentes | `lumen mcp --stdio` | Projeção local anônima do corpus; contrato MCP exclusivo para Node |
| Documentos ao vivo autenticados | `@omnitron-dev/titan-lumen` | Aplicação hospedeira, identidade Netron admitida, persistência e políticas |

A exportação para PDF usa um compilador Typst real com fontes empacotadas e uma fonte em memória. Ela não faz busca em registro de pacotes nem em fontes do host. Matemática não suportada ou glifos ausentes falham; diagramas mantêm o código-fonte nessa saída. É uma exportação de documento, não uma captura de tela do layout React do site.

O Titan-Lumen expõe `LumenService`, sua fábrica de módulos, filtragem de acesso, edição ao vivo com reconhecimento de revisão e `LumenMcpAdapter`. Os papéis vêm da invocação Netron admitida. O adaptador MCP HTTP delega por meio do manipulador Netron existente do host; ele não estabelece outra pilha de autenticação nem outro listener. A busca local de arquivos é distinta da busca estática do Pagefind. Uma base de conhecimento opcional configurada adiciona uma dependência adicional de recuperação. A busca atual do servidor aceita uma opção `locale`, mas não a aplica a nenhuma das fontes; não use essa opção como um filtro de idioma obrigatório. Corrigir isso exige um contrato de filtragem compartilhado que seja aplicado antes dos limites de resultado, incluindo a recuperação da base de conhecimento.

## Reproduza o passo a passo {#reproduce-the-walkthrough}

Neste repositório do site, a tarefa Xec em `.xec/tasks/lumen-example.js` constrói um corpus temporário de dois documentos usando as exportações públicas dos pacotes. Ela executa o parser real, o grafo, os gates de links/âncoras, a projeção de público, os serializadores e o construtor do Pagefind e, em seguida, captura seus resultados em `src/data/lumen-pipeline.json`.

A partir da raiz do repositório do site, após a instalação congelada de suas dependências:

```bash
pnpm exec xec run check-lumen-example
```

A verificação compara o resultado capturado com o SDK instalado, incluindo um link intencionalmente quebrado e a omissão da nota da equipe do exemplo nas saídas públicas. O `pnpm build` normal inclui essa verificação. Use `pnpm exec xec run update-lumen-example` para regenerar a fixture para revisão. Essa é uma verificação de demonstração do site, não um comando integrado adicional do Lumen. O site estático completo ainda precisa de seu próprio build e verificação no navegador.

## Revise a implementação {#review-the-implementation}

Os principais limites do código-fonte são `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. Os manifestos dos pacotes definem quais pontos de entrada são públicos. Leia a implementação e os testes do comportamento do qual você depende; nomes de tipos exportados e relatórios históricos de auditoria não estabelecem esse comportamento por si sós.

## Veja também {#see-also}

- [Casos de uso e responsabilidades de implantação](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Demonstração funcional](./showcase.md)
- [Comandos de autoria e exportação](./authoring.md)
- [Implementação deste site](./this-site.md)
