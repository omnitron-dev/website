---
id: "pt-br/lumen/overview"
slug: "/pt-br/docs/lumen/overview"
title: "Visão geral do Lumen"
description: "Crie um site de documentação estática com o Lumen e escolha os pacotes de que a sua publicação precisa."
locale: "pt-br"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

O Lumen é o sistema de publicação e compilação de documentos da Omnitron. Ele transforma um corpus de documentos Markdown e PDX em HTML estático, um índice de busca local, espelhos em Markdown e exportações legíveis por agentes. Uma árvore de documentos tipada e um grafo do corpus conectam essas saídas a rotas, títulos, referências e metadados de acesso.

Use-o para um site de documentação de produto, uma base de conhecimento de engenharia ou uma publicação técnica que precise tanto de páginas legíveis quanto de reutilização estruturada. Ilhas React adicionam exemplos interativos onde são úteis. Este site segue esse caminho com componentes do Prism; um documento comum permanece legível antes de seus controles interativos carregarem.

## Comece pela pergunta que você precisa responder {#start-with-the-question-you-need-to-answer}

| Pergunta | Leia a seguir |
| --- | --- |
| O que acontece entre um arquivo-fonte e o navegador? | [Arquitetura](./architecture.md) acompanha análise sintática, verificações, projeção, renderização e ativação |
| Quais partes estão prontas e quais exigem trabalho na aplicação? | [Casos de uso](./use-cases.md) separa a publicação estática dos serviços autenticados |
| Como ele se compara a outras ferramentas de documentação? | [Comparação de engenharia](./comparison.md) examina renderização, autoria, busca e custos operacionais |
| Com o que posso interagir de fato? | [Vitrine](./showcase.md) contém exemplos funcionais e explica seus limites de execução |
| Como escrevo uma página? | [Autoria](./authoring.md) aborda diretivas, exemplos tipados, matemática e playgrounds |

## Escolha a fronteira {#choose-the-boundary}

| Pacote | Responsabilidade |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análise sintática de Markdown/PDX, nós tipados, transformações para HTML/Markdown/Typst, destaque de sintaxe, suporte a matemática e diagramas |
| `@omnitron-dev/lumen` | Grafo do corpus, portões de verificação, geração estática e CLI |
| `@omnitron-dev/lumen-ui` | Layouts de documentação, interface de busca local e um contexto React compartilhado para ilhas ativadas seletivamente |
| `@omnitron-dev/titan-lumen` | Serviços de documentos expostos via Netron em uma aplicação Titan, projeção de acesso, edição com reconhecimento de revisão e um adaptador HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversão de conteúdo do Docusaurus e comparação de rotas/âncoras |

O Prism fornece o sistema de componentes React, tokens de design e controles de pesquisa/documento; o Lumen fornece o ciclo de vida do documento e da publicação. Seus papéis são complementares.

Um build estático não precisa de um servidor Titan. Adicione o Titan-Lumen apenas quando a aplicação precisar de serviços de documentos autenticados. Um artefato estático público pode ser lido por qualquer pessoa que receba seus arquivos; builds privilegiados exigem uma fronteira de hospedagem correspondente.

## Crie um site de documentação {#build-a-document-site}

Comece com um documento e um arquivo de configuração. O diretório de origem determina as rotas dos documentos. Com as regras de rota padrão, `docs/intro.md` torna-se `/docs/intro`.

:::filetree{title="Manual de engenharia"}
- `docs/` — fontes públicas de documentos
  - `intro.md` — primeira página
- `lumen.config.ts` — configuração de build
:::

Defina os diretórios de entrada e saída explicitamente:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` rejeita rotas inválidas e links internos quebrados antes de publicar sua saída. `serve` pré-visualiza o build existente; ele não inicia um backend nem implanta o site. `dev` recompila o conteúdo monitorado e recarrega a pré-visualização local. Reinicie-o após alterar a configuração de build.

## Leia e reutilize o corpus {#read-and-reuse-the-corpus}

Todo documento público tem um espelho em Markdown. [Esta página em Markdown](/pt-br/docs/lumen/overview.md), o [índice para agentes](https://omnitron.dev/llms.txt) e o [corpus público completo](https://omnitron.dev/llms-full.txt) são produzidos a partir da mesma projeção pública que o site.

Abra o espelho em Markdown ao lado da página HTML e compare os títulos. O índice para agentes aponta para documentos individuais. O corpus completo os combina para clientes que precisam de um único download.

O público estático padrão é anônimo. Documentos e seções restritas são removidos na projeção antes da geração de HTML, busca ou exportações para agentes. Não coloque segredos em conteúdo público ou em props de cliente.

## Acesso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

O SDK oficial do MCP serve `search_corpus`, `get_document` e `lumen_inspect_ast`. Os caminhos dos recursos são relativos ao corpus, por exemplo `lumen://corpus/docs/intro.md`. O endpoint local expõe apenas a projeção anônima: documentos e seções restritas ficam ausentes da busca, dos recursos e da saída de AST. Ele rejeita corpora ausentes ou inválidos na inicialização.

O processo que inicia a execução detém essa fronteira de confiança local. Papéis fornecidos pelo chamador não concedem acesso. Use o adaptador do Titan-Lumen para chamadas autenticadas em tempo real via Netron. Ambos os adaptadores compartilham o contrato isolado exclusivo para Node `lumen-ast/mcp`; a raiz da AST e o ponto de entrada do navegador não importam o SDK do servidor. Os diagnósticos vão para stderr, e o transporte fecha uma entrada que exceda seu limite de buffer de 1 MiB mesmo antes da chegada de uma quebra de linha.

## Limites atuais {#current-boundaries}

A CLI conta com geração estática funcional, verificações de corpus, exportações públicas, MCP local, exportação para PDF e tipos de identificadores gerados. Serviços mais completos são integrações separadas: o Titan-Lumen precisa ser configurado dentro de uma aplicação, e um componente de editor não cria um serviço de persistência por conta própria.

Existem metadados de localidade e verificações de desatualização de tradução, mas o Lumen não fornece um fluxo de trabalho completo de roteamento por localidade, gerenciamento de traduções ou versionamento de documentação. O construtor atual do Pagefind rotula sua entrada de indexação com a localidade padrão configurada. Valide a recuperação multilíngue explicitamente. Da mesma forma, um bloco de código não é um programa testado: `codeExamplesGate` verifica exemplos vazios de nível superior, enquanto o Twoslash analisa apenas blocos marcados explicitamente. Veja os [limites de verificação](./architecture.md#what-checks-prove).

## Veja também {#continue}

- [Arquitetura e verificação](./architecture.md)
- [Escolhas de implantação e casos de uso](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Referência de autoria](./authoring.md)
- [Build deste site](./this-site.md)
- [Exportações públicas exatas dos pacotes](../reference/api-index.mdx)
