---
id: "pt-br/lumen/architecture"
slug: "/pt-br/docs/lumen/architecture"
title: "Arquitetura do Lumen"
description: "Acompanhe um documento desde a análise sintática até a projeção de acesso, renderização estática, busca local e ativação no navegador."
locale: "pt-br"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Arquitetura do Lumen {#lumen-architecture}

O Lumen separa o significado do documento, a publicação e o comportamento no navegador. O compilador produz uma árvore tipada; o corpus atribui a identidade dos documentos e resolve referências; o publicador emite os artefatos para uma audiência selecionada. Em seguida, componentes React confiáveis tornam regiões selecionadas interativas. Essa separação permite que o mesmo documento alimente uma página web, um cliente Markdown, um índice de busca ou um PDF sem tratar o código-fonte como um módulo de aplicação.

## Explore o pipeline {#explore-the-pipeline}

Escolha um estágio neste exemplo funcional do Prism. Os painéis de análise sintática, resolução de links, verificação, projeção e publicação mostram resultados capturados das APIs do Lumen instaladas para um pequeno corpus fictício. O estágio **Activate** contém uma atualização real de estado do React. A seleção de estágios em si não recompila um site nem inicia um serviço.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="pt-br" />

O estágio **Verify** compara um link aceito com um destino ausente; **Project** mostra por que remover conteúdo restrito antes de publicar difere de ocultá-lo no navegador. **Render** permite que você inspecione HTML, Markdown, registros de busca e o índice de agentes. O painel de código-fonte expõe o componente de exemplo usado aqui.

## Acompanhe um documento {#follow-a-document}

| Estágio | Entrada | Saída | Onde executa |
| --- | --- | --- | --- |
| Parse (análise) | Markdown/PDX e frontmatter | `LumenDocumentAst`, posições e diagnósticos | Processo de build; as APIs de parsing também podem ser usadas de forma independente |
| Assemble (montagem) | Documentos analisados e configuração de rotas | `CorpusGraph` com IDs, rotas, âncoras e relacionamentos declarados | Processo de build |
| Verify (verificação) | Grafo, árvores de documentos e gates selecionados | Resultados nomeados com erros ou avisos | CLI ou sua própria integração |
| Project (projeção) | Corpus mais papéis de audiência | Documentos e seções permitidos, com metadados derivados | Antes da renderização pública, indexação e exportações |
| Publish (publicação) | Documentos projetados, layout confiável e registro de ilhas | HTML, assets empacotados, arquivos do Pagefind, espelhos Markdown e exportações para agentes | Processo de build |
| Activate (ativação) | HTML publicado, descritores de ilhas e registro de cliente | Componentes interativos sob `LumenShell` | Navegador do leitor |

Os estágios descrevem responsabilidades, não uma promessa de que todo comando executa todos os gates. A [tabela de verificação](#what-checks-prove) explica essa distinção. A ativação no navegador não reanalisa todo o corpus de origem nem inicia um serviço do Titan.

## Um documento é dado; um componente é código confiável {#a-document-is-data-a-component-is-trusted-code}

O ponto de entrada público `@omnitron-dev/lumen-ast` exporta `parseDocument`, `parseDocumentSync`, nós tipados e transformações. O parser aceita Markdown, diretivas suportadas e widgets PDX literais. Ele não executa imports MDX, expressões JavaScript arbitrárias nem expressões de manipuladores de eventos a partir do texto do documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Um widget nomeia um componente no registro confiável do site e passa dados serializáveis. O build precisa desse componente para produzir uma pré-visualização inicial útil; o navegador precisa do registro correspondente para anexar comportamento. Um registro ausente é um erro de integração, não um novo componente inferido a partir do nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` é o wrapper deste site em torno de `ComponentExample` do Prism; não é uma tag nativa do Lumen disponível em qualquer projeto. Seu código-fonte e sua pré-visualização vêm do mesmo módulo de exemplo. Veja [autoria](./authoring.md) para detalhes sobre registro e exibição de código-fonte.

## O grafo conecta documentos {#the-graph-connects-documents}

`CorpusGraph` armazena IDs de documentos, caminhos de origem, rotas de saída, âncoras de títulos, objetos matemáticos e relacionamentos. Os links podem ser resolvidos por meio do grafo em vez de depender apenas de nomes de arquivos. Arestas explícitas de dependência participam da ordenação de dependências; links comuns de navegação podem formar ciclos.

`lumen types --outDir generated` publica uniões de IDs públicos de documentos, rotas e IDs de objetos matemáticos. As aplicações podem consumir essas declarações onde precisarem de verificação de identificadores em tempo de compilação. Isso não tipa automaticamente todo link Markdown nem toda string arbitrária no código da aplicação.

## O que as verificações comprovam {#what-checks-prove}

| Verificação | Evidência implementada | Limite |
| --- | --- | --- |
| Análise sintática e montagem de rotas | Diagnósticos de sintaxe; IDs/rotas duplicados e rotas inválidas são rejeitados | Um documento válido ainda pode conter uma afirmação incorreta |
| `linksGate` e `anchorsGate` | Destinos internos e fragmentos são resolvidos no corpus | URLs externas e o comportamento HTTP em produção precisam de verificações separadas |
| `codeDefaultsGate` | Valores padrão documentados selecionados são comparados com declarações TypeScript suportadas, incluindo arquivos-fonte referenciados explicitamente | Não consegue inferir todos os valores padrão em tempo de execução nem todas as ramificações de configuração |
| `undocumentedExportsGate` | Símbolos declarados e exportações de código-fonte selecionadas são confrontados com evidências na documentação | A menção a um símbolo não comprova cobertura comportamental |
| `codeExamplesGate` | Blocos de código vazios no nível superior são rejeitados | Não compila nem executa os exemplos |
| `mathKernelGate` | Integridade de dependências/referências matemáticas, verificações de ciclos e diagnósticos de traduções desatualizadas | Não é um assistente de provas nem um verificador de teoremas |
| Um bloco cercado `typescript twoslash` | Análise do serviço de linguagem TypeScript sobre esse bloco com as bibliotecas padrão empacotadas | Não executa o exemplo nem resolve as dependências do workspace deste site |

`lumen check` executa o conjunto de gates integrados e os gates personalizados configurados; `--gates` seleciona um subconjunto. `lumen build` realiza verificações de análise sintática/rotas, verificações configuradas de links/âncoras e gates personalizados. Ele não executa implicitamente toda a suíte do `check`. Configure links e âncoras quebrados como `throw` quando a publicação precisar ser interrompida diante desses erros.

Este repositório adiciona verificações de código-fonte, imports, rotas e navegador para cobrir suas próprias promessas. Esses scripts fazem parte da integração do site, não são capacidades herdadas automaticamente por um novo projeto Lumen. Uma falha deve indicar sua evidência: erro de análise sintática, âncora não resolvida, import inválido, controle inacessível ou texto impreciso.

## Uma projeção pública, várias saídas {#one-public-projection-several-outputs}

A audiência padrão é anônima. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` aplicam regras de acesso antes de derivar saídas públicas. A árvore projetada fornece conteúdo para HTML, texto de busca, espelhos Markdown e exportações para agentes. Os dados públicos de navegação e layout devem usar o mesmo corpus projetado.

Um artefato estático não tem verificação de identidade no momento da requisição. Qualquer pessoa que receba um build privilegiado pode ler seus arquivos, incluindo shards de busca e exportações Markdown. Mantenha artefatos públicos e privilegiados em limites de publicação separados e inspecione todos os formatos de saída. Ocultar um item de navegação não é uma política de acesso.

O Pagefind cria um índice local durante o build. O navegador obtém seus módulos publicados e shards diretamente do host do site; consultas comuns não exigem um SaaS de busca nem um endpoint do Titan. Os logs da sua hospedagem, ilhas personalizadas, analytics e provedores de busca adicionais continuam sendo decisões de privacidade separadas. O Pagefind indexa cada documento sob seu locale canônico (recorrendo ao padrão configurado apenas quando omitido), emite índices de títulos por locale (`lumen-titles.<tag>.<hash>.json`) e — quando o suporte ICU para japonês detecta limites inequívocos — emite uma tabela verificada de segmentação em japonês (`lumen-segments.ja.<hash>.json`) carregada sob demanda com verificação de digest. Tanto o cliente de busca em Worker quanto o cliente inline usam o SHA-256 de `pagefind-entry.json` como tag de cache de metadados, permitem 15 segundos de inatividade / 90 segundos no total por transferência de arquivo e realizam uma nova tentativa ignorando o cache em erros transitórios de rede ou 408/429/5xx; implante todo o diretório `pagefind/` em conjunto e valide explicitamente os índices de idioma emitidos.

Para um manual hospedado em `/manual/`, aponte um `LumenSearchDialog` personalizado para `/manual/pagefind/pagefind.js`. O Lumen 0.4.13 armazena rotas relativas ao índice e deixa que o Pagefind resolva o prefixo de implantação. Suas entradas públicas de `buildSearchIndex` incluem o caminho completo do site e respeitam `trailingSlash`. `LumenSearchDialog` também aceita `describeResult` (em conjunto com `resolveSearchSelection`) para validar âncoras de capítulos publicados contra um manifesto e identificar o `contentLocale` do capítulo disponível quando uma tradução estiver ausente, sem requisições extras de rede.

## HTML estático e ativação seletiva do React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` exporta `LumenShell`, primitivas de runtime para ilhas, componentes de navegação e de busca. As ilhas compartilham o contexto de provedores React do shell. Seus gatilhos `load`, `idle`, `visible`, `interaction` ou `on<event>` personalizado controlam o momento da ativação (as props cruzam uma fronteira JSON estrita limitada a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` níveis de aninhamento). O runtime preserva a pré-visualização do servidor até que sua substituição faça commit; o HTML de origem permanece disponível enquanto o código adiado é carregado. Durante a transição da pré-visualização, `replacePreview` verifica se o destino de foco da substituição ou algum de seus ancestrais está desabilitado, oculto, inerte ou com `aria-hidden="true"`, mantendo o foco no controle de pré-visualização quando uma substituição estiver oculta para tecnologias assistivas.

Este manual fornece um cliente global para o site destinado ao cabeçalho, busca e exemplos. Para projetos que usam o layout e o cliente padrão, o Lumen carrega o cliente em páginas que contêm abas de documentos, diagramas ou widgets. Um manual cujo único controle seja um grupo `:::tabs` recebe navegação por teclado, e páginas Markdown simples no mesmo build não precisam de nenhum script no cliente. Todos os painéis permanecem legíveis antes da ativação. Durante a hidratação das abas, um painel que já contenha foco de teclado tem prioridade sobre o fragmento de URL e propaga seu valor para grupos `syncKey` correspondentes, enquanto `LumenShell` adia o recolhimento de painéis de abas estáticos até que qualquer pressionamento ativo de ponteiro em qualquer lugar do documento termine, para que links abaixo de um grupo de abas não se desloquem sob um clique.

Uma ilha não é uma sandbox de segurança. Seu código de componente confiável possui as capacidades comuns da sua aplicação cliente. O playground isolado do QuickJS é um mecanismo de execução separado com outra fronteira. Não use o carregamento atrasado de uma ilha como uma restrição de acesso.

O Mermaid também é uma carga de trabalho distinta no navegador: seu motor real converte a fonte do diagrama em SVG após a ativação. Sem JavaScript, os leitores mantêm o fallback com o código-fonte. Realce de sintaxe, análise Twoslash solicitada explicitamente e composição tipográfica em HTML com KaTeX podem acontecer durante o build. Essas operações têm custos diferentes e não devem ser agrupadas em uma afirmação de que todo recurso é estático.

### Renderização de um corpus grande {#rendering-a-large-corpus}

A partir do Lumen 0.4.13, o renderizador processa quatro documentos por vez por padrão. Defina
`renderConcurrency` em `lumen.config.ts` para escolher outro número inteiro
positivo. O prazo de 30 segundos de uma página começa quando sua renderização é iniciada. Se uma página
falhar, o Lumen cancela as renderizações ativas e mantém a geração publicada
anterior. As rotas e entradas do manifesto seguem a ordem do corpus mesmo quando uma página
posterior termina antes. O renderizador cede o controle entre páginas para que pré-visualizações React
suspensas possam terminar de carregar durante um build paralelo. Para builds estáticos que usam uma única
identidade imutável do Prism, `externalSsrStyles: true`, `cacheSsrThemes: true`
(apoiado por `createPrismSsrThemeScope()` de `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` e `compactCodeLines: true` desduplicam CSS
comum e wrappers de linha entre páginas. Quando `externalSsrStyles: true` está ativo,
o build do cliente mantém o bootstrap de transferência de estilos SSR e seus imports estáticos
juntos no chunk inicial (`$initial`), para que estilos renderizados no servidor sejam
adotados antes da inicialização dos caches compartilhados no cliente, enquanto exemplos interativos
preguiçosos continuam sendo divididos sob demanda. Consumidores programáticos envolvem o carregamento do corpus,
verificações e renderização em `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderizador estático](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts)

## Formatos e pontos de entrada de execução {#formats-and-runtime-entry-points}

| Necessidade | Ponto de entrada público ou comando | Limite de integração |
| --- | --- | --- |
| Analisar ou transformar um documento | `@omnitron-dev/lumen-ast` | Árvore tipada e transformações de saída |
| Realce ou diagramas no navegador | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carregue o recurso específico para navegador; evite uma importação ampla voltada para o servidor |
| Projeto estático | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configuração de build, corpus, layout e implantação |
| UI compartilhada e ilhas | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registre componentes e comportamento no cliente explicitamente |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline exclusivo para Node; seções de papel e fontes selecionadas |
| Acesso local por agentes | `lumen mcp --stdio` | Projeção anônima do corpus local; contrato MCP exclusivo para Node |
| Documentos ao vivo autenticados | `@omnitron-dev/titan-lumen` | Aplicação hospedeira, identidade Netron admitida, persistência e políticas |

A exportação para PDF usa um compilador Typst real com fontes empacotadas e um código-fonte em memória. Ela não consulta registros de pacotes nem fontes do sistema hospedeiro. Expressões matemáticas não suportadas ou glifos ausentes falham; os diagramas mantêm o código-fonte nessa saída. Trata-se de uma exportação de documento, e não de uma captura de tela do layout React do site.

O Titan-Lumen expõe `LumenService`, sua fábrica de módulos, filtragem de acesso, edição ao vivo com reconhecimento de revisão e `LumenMcpAdapter` (consulte o [guia do módulo Titan-Lumen](../titan/modules/lumen.mdx)). Os papéis vêm da invocação Netron admitida. O adaptador MCP HTTP delega por meio do manipulador Netron existente do host; ele não cria outra pilha de autenticação nem outro listener. A busca em arquivos locais é distinta da busca estática do Pagefind. Uma base de conhecimento opcional configurada adiciona uma dependência extra de recuperação. A busca atual no servidor aceita uma opção `locale`, mas não a aplica a nenhuma das fontes; não use essa opção como um filtro de idioma obrigatório. Corrigir isso requer um contrato compartilhado de filtragem que seja aplicado antes dos limites de resultado, incluindo a recuperação na base de conhecimento.

## Reproduza o passo a passo {#reproduce-the-walkthrough}

Neste repositório do site, a tarefa Xec em `.xec/tasks/lumen-example.js` constrói um corpus temporário de dois documentos usando as exportações públicas dos pacotes. Ela executa o parser real, o grafo, os gates de links/âncoras, a projeção de audiência, os serializadores e o construtor do Pagefind e, em seguida, captura seus resultados em `src/data/lumen-pipeline.json`.

A partir da raiz do repositório do site após a instalação congelada de dependências:

```bash
pnpm exec xec run check-lumen-example
```

A verificação compara o resultado capturado com o SDK instalado, incluindo um link intencionalmente quebrado e a omissão da nota da equipe do exemplo nas saídas públicas. O `pnpm build` normal inclui essa verificação. Use `pnpm exec xec run update-lumen-example` para gerar novamente a fixture para revisão. Essa é uma verificação de demonstração do site, não um comando integrado adicional do Lumen. O site estático completo ainda precisa de seu próprio build e de verificação no navegador.

## Revise a implementação {#review-the-implementation}

Os principais limites do código-fonte são `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. Os manifestos dos pacotes definem quais pontos de entrada são públicos. Leia a implementação e os testes referentes ao comportamento em que você confia; nomes de tipos exportados e relatórios históricos de auditoria não comprovam esse comportamento por si só.

## Veja também {#see-also}

- [Casos de uso e responsabilidades de implantação](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Demonstração funcional](./showcase.md)
- [Comandos de autoria e exportação](./authoring.md)
- [Implementação deste site](./this-site.md)
