---
id: "pt-br/lumen/architecture"
slug: "/pt-br/docs/lumen/architecture"
title: "Arquitetura do Lumen"
description: "Acompanhe um documento pelo parsing, pela projeção de acesso, pela renderização estática, pela busca local e pela ativação no navegador."
locale: "pt-br"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Arquitetura do Lumen {#lumen-architecture}

O Lumen separa o significado do documento, a publicação e o comportamento no navegador. O compilador produz uma árvore tipada; o corpus atribui a identidade do documento e resolve referências; o publicador emite os artefatos de um público selecionado. Em seguida, componentes React confiáveis tornam interativas as regiões selecionadas. Essa separação permite que o mesmo documento alimente uma página web, um cliente Markdown, um índice de busca ou um PDF sem tratar a fonte como um módulo de aplicação.

## Explore o pipeline {#explore-the-pipeline}

Escolha um estágio neste exemplo funcional do Prism. Os painéis de parsing, resolução de links, verificação, projeção e publicação mostram resultados capturados das APIs instaladas do Lumen para um pequeno corpus fictício. O estágio **Ativar** contém uma atualização real de estado do React. A seleção de estágio em si não reconstrói um site nem inicia um serviço.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pt-br" />

O estágio **Verificar** compara um link aceito com um destino ausente; **Projetar** mostra por que remover conteúdo restrito antes da publicação difere de ocultá-lo no navegador. **Renderizar** permite inspecionar HTML, Markdown, registros de busca e o índice de agente. O painel de código-fonte expõe o componente de exemplo usado aqui.

## Acompanhe um documento {#follow-a-document}

| Estágio | Entrada | Saída | Executa em |
| --- | --- | --- | --- |
| Analisar | Markdown/PDX e frontmatter | `LumenDocumentAst`, posições e diagnósticos | Processo de build; as APIs de parsing também podem ser usadas de forma independente |
| Montar | Documentos analisados e configuração de rotas | `CorpusGraph` com IDs, rotas, âncoras e relacionamentos declarados | Processo de build |
| Verificar | Grafo, árvores de documentos e gates selecionados | Resultados nomeados com erros ou avisos | CLI ou sua própria integração |
| Projetar | Corpus mais papéis de público | Documentos e seções permitidos, com metadados derivados | Antes da renderização pública, indexação e exportações |
| Publicar | Documentos projetados, layout confiável e registro de islands | HTML, assets empacotados, arquivos do Pagefind, espelhos Markdown e exportações de agente | Processo de build |
| Ativar | HTML publicado, descritores de islands e registro do cliente | Componentes interativos sob `LumenShell` | Navegador do leitor |

Os estágios descrevem responsabilidades, não a promessa de que cada comando executa todos os gates. A [tabela de verificação](#what-checks-prove) explica essa distinção. A ativação no navegador não refaz o parsing de todo o corpus de origem nem inicia um serviço Titan.

## Um documento é dado; um componente é código confiável {#a-document-is-data-a-component-is-trusted-code}

O ponto de entrada público `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nós tipados e transformações. O parser aceita Markdown, diretivas suportadas e widgets PDX literais. Ele não executa imports MDX, expressões JavaScript arbitrárias ou expressões de manipuladores de eventos a partir do texto do documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Um widget nomeia um componente no registro confiável do site e passa dados serializáveis. O build precisa desse componente para produzir uma pré-visualização inicial útil; o navegador precisa do registro correspondente para anexar comportamento. Um registro ausente é um erro de integração, não um novo componente inferido a partir de seu nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` é o wrapper deste site em torno de `ComponentExample` do Prism; ele não é uma tag nativa do Lumen disponível em todo projeto. Seu código-fonte e sua pré-visualização vêm do mesmo módulo de exemplo. Consulte [autoria](./authoring.md) para detalhes de registro e exibição de código-fonte.

## O grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` armazena IDs de documentos, caminhos de origem, rotas de saída, âncoras de títulos, objetos matemáticos e relacionamentos. Os links podem ser resolvidos pelo grafo em vez de dependerem apenas dos nomes de arquivo. Arestas de dependência explícitas participam da ordenação de dependências; links comuns de navegação podem formar ciclos.

`lumen types --outDir generated` publica uniões de IDs públicos de documentos, rotas e IDs de objetos matemáticos. As aplicações podem consumir essas declarações onde precisarem de verificação de identificadores em tempo de compilação. Isso não tipa automaticamente todo link Markdown ou toda string arbitrária no código da aplicação.

## O que as verificações comprovam {#what-checks-prove}

| Verificação | Evidência implementada | Limite |
| --- | --- | --- |
| Parsing e montagem de rotas | Diagnósticos de sintaxe; IDs/rotas duplicados e rotas inválidas são rejeitados | Um documento válido ainda pode conter uma afirmação incorreta |
| `linksGate` e `anchorsGate` | Destinos internos e fragmentos são resolvidos no corpus | URLs externas e o comportamento HTTP implantado exigem verificações separadas |
| `codeDefaultsGate` | Padrões documentados selecionados são comparados com declarações TypeScript suportadas, incluindo arquivos-fonte referenciados explicitamente | Não consegue inferir todo padrão em tempo de execução ou ramo de configuração |
| `undocumentedExportsGate` | Símbolos declarados e exportações de origem selecionadas são correspondidos com evidências na documentação | A menção a um símbolo não estabelece cobertura comportamental |
| `codeExamplesGate` | Blocos de código vazios no nível superior são rejeitados | Não compila nem executa exemplos |
| `mathKernelGate` | Integridade de dependências/referências matemáticas, verificação de ciclos e diagnósticos de tradução desatualizada | Não é um assistente de provas nem um verificador de teoremas |
| Um bloco `typescript twoslash` | Análise pelo serviço de linguagem TypeScript desse bloco com bibliotecas padrão empacotadas | Não executa o exemplo nem resolve as dependências do workspace deste site |

`lumen check` executa o conjunto de gates nativos e os gates personalizados configurados; `--gates` seleciona um subconjunto. `lumen build` realiza verificações de parsing/rota, verificações configuradas de links/âncoras e gates personalizados. Ele não executa implicitamente toda a suíte `check`. Configure links e âncoras quebrados como `throw` quando a publicação precisar ser interrompida diante desses erros.

Este repositório adiciona verificações de origem, imports, rotas e navegador para cobrir suas próprias promessas. Esses scripts são uma integração do site, não capacidades herdadas automaticamente por um novo projeto Lumen. Uma falha deve nomear sua evidência: erro de parsing, âncora não resolvida, import inválido, controle inacessível ou texto impreciso.

## Uma projeção pública, várias saídas {#one-public-projection-several-outputs}

O público padrão é anônimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` aplicam regras de acesso antes de derivar saídas públicas. A árvore projetada fornece conteúdo para HTML, texto de busca, espelhos Markdown e exportações de agente. Os dados públicos de navegação e layout devem usar o mesmo corpus projetado.

Um artefato estático não possui verificação de identidade no momento da requisição. Qualquer pessoa que receba um build privilegiado pode ler seus arquivos, incluindo shards de busca e exportações Markdown. Mantenha artefatos públicos e privilegiados em fronteiras de publicação separadas e inspecione todos os formatos de saída. Ocultar um item de navegação não é uma política de acesso.

O Pagefind cria um índice local durante o build. O navegador obtém seus módulos e shards publicados a partir do host do site; consultas comuns não exigem um SaaS de busca nem um endpoint Titan. Seus logs de hospedagem, islands personalizadas, analytics e provedores de busca adicionais permanecem como decisões separadas de privacidade. O Pagefind indexa cada documento sob seu locale canônico (recorrendo ao padrão configurado apenas quando omitido), emite índices de título por locale (`lumen-titles.<tag>.<hash>.json`) e — quando o suporte ICU para japonês detecta limites inequívocos — emite uma tabela verificada de segmentação em japonês (`lumen-segments.ja.<hash>.json`) carregada sob demanda com verificação de digest. Tanto o Worker quanto os clientes de busca inline usam o SHA-256 de `pagefind-entry.json` como tag de cache de metadados, permitem 15 segundos de inatividade / 90 segundos no total por transferência de arquivo e realizam uma nova tentativa ignorando o cache em erros transitórios de rede/408/429/5xx; implante todo o diretório `pagefind/` em conjunto e valide explicitamente os índices de idioma emitidos.

Para um manual hospedado em `/manual/`, aponte um `LumenSearchDialog` personalizado para `/manual/pagefind/pagefind.js`. O Lumen 0.4.13 armazena rotas relativas ao índice e deixa o Pagefind resolver o prefixo de implantação. Suas entradas públicas de `buildSearchIndex` incluem o caminho completo do site e respeitam `trailingSlash`.

## HTML estático e ativação seletiva do React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas de runtime de islands, componentes de navegação e busca. As islands compartilham o contexto de provider React do shell. Seu gatilho `load`, `idle`, `visible`, `interaction` ou o personalizado `on<event>` controla o momento da ativação (as props atravessam uma fronteira JSON estrita limitada a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` níveis de aninhamento). O runtime preserva a pré-visualização do servidor até que sua substituição seja confirmada; o HTML de origem permanece disponível enquanto o código adiado carrega. Durante a transição da pré-visualização, `replacePreview` verifica se o alvo de foco substituto ou qualquer um de seus ancestrais está desabilitado, oculto, inerte ou com `aria-hidden="true"`, mantendo o foco no controle de pré-visualização quando uma substituição está oculta para tecnologias assistivas.

Este manual fornece um cliente global para seu cabeçalho, busca e exemplos. Para projetos que usam o layout e o cliente padrão, o Lumen carrega o cliente em páginas que contêm abas de documento, diagramas ou widgets. Um manual cujo único controle é um grupo `:::tabs` recebe navegação por teclado, e páginas Markdown simples no mesmo build não precisam de script de cliente. Todos os painéis permanecem legíveis antes da ativação. Durante a hidratação das abas, um painel que já contém foco de teclado tem prioridade sobre o fragmento da URL e propaga seu valor para grupos `syncKey` correspondentes, enquanto `LumenShell` adia o recolhimento de painéis de abas estáticos até que qualquer pressionamento de ponteiro ativo em qualquer lugar do documento termine, para que links abaixo de um grupo de abas não se desloquem sob um clique.

Uma island não é um sandbox de segurança. Seu código de componente confiável tem as capacidades comuns da sua aplicação cliente. O playground QuickJS isolado é um mecanismo de execução separado com uma fronteira diferente. Não use o carregamento atrasado de uma island como restrição de acesso.

O Mermaid também é uma carga de trabalho distinta no navegador: seu motor real converte o código-fonte do diagrama em SVG após a ativação. Sem JavaScript, os leitores mantêm o fallback do código-fonte. O destaque de sintaxe, a análise Twoslash explicitamente solicitada e a composição HTML do KaTeX podem acontecer durante o build. Essas operações têm custos diferentes e não devem ser agrupadas em uma afirmação de que todo recurso é estático.

### Renderizando um corpus grande {#rendering-a-large-corpus}

A partir do Lumen 0.4.13, o renderizador processa quatro documentos por vez por padrão. Defina
`renderConcurrency` em `lumen.config.ts` para escolher um número inteiro positivo
diferente. O prazo de 30 segundos de uma página começa quando sua renderização inicia. Se uma página
falhar, o Lumen cancela as renderizações ativas e mantém a geração publicada
anterior. As rotas e entradas do manifesto seguem a ordem do corpus mesmo quando uma página
posterior termina primeiro. O renderizador cede o controle entre páginas para que pré-visualizações React suspensas
possam terminar de carregar durante um build paralelo. Para builds estáticos que usam uma única
identidade Prism imutável, `externalSsrStyles: true`, `cacheSsrThemes: true`
(com suporte de `createPrismSsrThemeScope()` de `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` e `compactCodeLines: true` desduplicam CSS comum
e wrappers de linha entre páginas. Quando `externalSsrStyles: true` está ativo,
o build do cliente mantém o bootstrap de entrega de estilos SSR e seus imports estáticos
juntos no chunk inicial (`$initial`) para que os estilos renderizados no servidor sejam
adotados antes que os caches compartilhados do cliente sejam inicializados, enquanto exemplos interativos com carregamento adiado
continuam sendo divididos sob demanda. Consumidores programáticos envolvem o carregamento do corpus,
verificações e renderização em `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos e pontos de entrada em tempo de execução {#formats-and-runtime-entry-points}

| Necessidade | Ponto de entrada público ou comando | Limite de integração |
| --- | --- | --- |
| Analisar ou transformar um documento | `@omnitron-dev/lumen-ast` | Árvore tipada e transformações de saída |
| Realce no navegador ou diagramas | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carregue o recurso específico do navegador; evite uma importação ampla orientada a servidor |
| Projeto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuração de build, corpus, layout e implantação |
| UI compartilhada e ilhas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registre componentes e comportamento de cliente explicitamente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline exclusivo do Node; seções de papel e fontes selecionadas |
| Acesso local de agentes | `lumen mcp --stdio` | Projeção anônima do corpus local; contrato MCP exclusivo do Node |
| Documentos dinâmicos autenticados | `@omnitron-dev/titan-lumen` | Aplicação hospedeira, identidade Netron admitida, persistência e políticas |

A exportação para PDF usa um compilador Typst real com fontes empacotadas e uma fonte em memória. Ela não realiza consultas a registros de pacotes nem às fontes do host. Expressões matemáticas sem suporte ou glifos ausentes falham; os diagramas preservam o código-fonte nessa saída. Trata-se de uma exportação de documento, e não de uma captura de tela do layout React do site.

O Titan-Lumen expõe `LumenService`, sua fábrica de módulos, filtragem de acesso, edição ao vivo com reconhecimento de revisões e `LumenMcpAdapter` (consulte o [guia do módulo Titan-Lumen](../titan/modules/lumen.mdx)). Os papéis vêm da invocação Netron admitida. O adaptador MCP HTTP delega por meio do manipulador Netron existente do host; ele não cria outra pilha de autenticação nem outro listener. A busca em arquivos locais é distinta da busca estática do Pagefind. Uma base de conhecimento opcional configurada adiciona mais uma dependência de recuperação. A busca atual no servidor aceita uma opção `locale`, mas não a aplica a nenhuma das fontes; não utilize essa opção como um filtro de idioma obrigatório. Corrigir isso exige um contrato de filtragem compartilhado que seja aplicado antes dos limites de resultados, incluindo a recuperação na base de conhecimento.

## Reproduzir o passo a passo {#reproduce-the-walkthrough}

Neste repositório do site, a tarefa do Xec em `.xec/tasks/lumen-example.js` constrói um corpus temporário de dois documentos usando exportações públicas de pacotes. Ela executa o parser real, o grafo, os portões de links/âncoras, a projeção de público, os serializadores e o construtor do Pagefind e, em seguida, captura os resultados em `src/data/lumen-pipeline.json`.

A partir da raiz do repositório do site, após a instalação congelada das dependências:

```bash
pnpm exec xec run check-lumen-example
```

A verificação compara o resultado capturado com o SDK instalado, incluindo um link intencionalmente quebrado e a omissão da nota da equipe do exemplo nas saídas públicas. O comando normal `pnpm build` inclui essa verificação. Use `pnpm exec xec run update-lumen-example` para gerar novamente o fixture para revisão. Essa é uma verificação de demonstração do site, e não um comando integrado adicional do Lumen. O site estático completo ainda precisa de seu próprio build e verificação no navegador.

## Revisar a implementação {#review-the-implementation}

Os principais limites de código-fonte são `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. Os manifestos de pacote definem quais pontos de entrada são públicos. Leia a implementação e os testes para confirmar o comportamento do qual você depende; nomes de tipos exportados e relatórios históricos de auditoria não garantem esse comportamento por si sós.

## Veja também {#see-also}

- [Casos de uso e responsabilidades de implantação](./use-cases.md)
- [Comparação técnica](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Comandos de autoria e exportação](./authoring.md)
- [Implementação deste site](./this-site.md)
