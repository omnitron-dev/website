---
id: "pt-br/lumen/overview"
slug: "/pt-br/docs/lumen/overview"
title: "Visão geral do Lumen"
description: "Crie um site de documentação estático com o Lumen e escolha os pacotes de que sua publicação precisa."
locale: "pt-br"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

O Lumen é o compilador de documentos e sistema de publicação do Omnitron. Ele transforma um corpus de documentos Markdown e PDX em HTML estático, um índice de busca local, espelhos em Markdown e exportações legíveis por agentes. Uma árvore de documentos tipada e um grafo do corpus conectam essas saídas a rotas, títulos, referências e metadados de acesso.

Use-o para um site de documentação de produto, uma base de conhecimento de engenharia ou uma publicação técnica que precise tanto de páginas legíveis quanto de reutilização estruturada. Ilhas React adicionam exemplos interativos onde forem úteis. Este site segue esse caminho com componentes Prism; um documento comum permanece legível antes de seus controles interativos carregarem.

## Comece pela pergunta que você precisa responder {#start-with-the-question-you-need-to-answer}

| Pergunta | Leia a seguir |
| --- | --- |
| O que acontece entre um arquivo-fonte e o navegador? | [Arquitetura](./architecture.md) acompanha análise sintática, verificações, projeção, renderização e ativação |
| Quais partes já estão prontas e quais exigem trabalho na aplicação? | [Casos de uso](./use-cases.md) separa a publicação estática dos serviços autenticados |
| Como ele se compara a outras ferramentas de documentação? | [Comparação de engenharia](./comparison.md) examina renderização, autoria, busca e custos operacionais |
| Com o que posso realmente interagir? | [Vitrine](./showcase.md) contém exemplos funcionais e explica seus limites de execução |
| Como escrevo uma página? | [Autoria](./authoring.md) aborda diretivas, exemplos tipados, matemática e playgrounds |

## Escolha o limite {#choose-the-boundary}

| Pacote | Responsabilidade |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Análise sintática de Markdown/PDX, nós tipados, transformações para HTML/Markdown/Typst, destaque de sintaxe, matemática e suporte a diagramas |
| `@omnitron-dev/lumen` | Grafo do corpus, portões de verificação, geração estática e CLI |
| `@omnitron-dev/lumen-ui` | Layouts de documentação, interface de busca local e um contexto React compartilhado para ilhas ativadas seletivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Serviços de documentos expostos via Netron em uma aplicação Titan, projeção de acesso, edição com reconhecimento de revisões e um adaptador MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversão de conteúdo do Docusaurus e comparação de rotas/âncoras |

O Prism fornece o sistema de componentes React, tokens de design e controles de pesquisa/documento; o Lumen fornece o ciclo de vida do documento e da publicação. Seus papéis são complementares.

Uma compilação estática não precisa de servidor Titan. Adicione o Titan-Lumen apenas quando a aplicação precisar de serviços de documentos autenticados. Um artefato estático público pode ser lido por qualquer pessoa que receba seus arquivos; compilações privilegiadas exigem um limite de hospedagem correspondente.

## Crie um site de documentação {#build-a-document-site}

Comece com um documento e um arquivo de configuração. O diretório de origem determina as rotas dos documentos. Com as regras de rota padrão, `docs/intro.md` se torna `/docs/intro`.

:::filetree{title="Manual de engenharia"}
- `docs/` — fontes de documentos públicos
  - `intro.md` — primeira página
- `lumen.config.ts` — configuração de build
:::

Defina explicitamente os diretórios de entrada e saída:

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

`build` rejeita rotas inválidas e links internos quebrados antes de publicar sua saída. `serve` visualiza o build existente; ele não inicia um backend nem faz deploy do site. `dev` recompila o conteúdo monitorado e recarrega a visualização local. Reinicie-o após alterar a configuração de build.

## Leia e reutilize o corpus {#read-and-reuse-the-corpus}

Todo documento público tem um espelho em Markdown. [Esta página em Markdown](/pt-br/docs/lumen/overview.md), o [índice para agentes](https://omnitron.dev/llms.txt) e o [corpus público completo](https://omnitron.dev/llms-full.txt) são produzidos a partir da mesma projeção pública que o site.

Abra o espelho em Markdown ao lado da página HTML e compare os títulos. O índice para agentes aponta para documentos individuais. O corpus completo os combina para clientes que precisam de um único download.

O público estático padrão é anônimo. Documentos e seções restritas são removidos na projeção antes que HTML, busca ou exportações para agentes sejam produzidos. Não coloque segredos em conteúdo público nem em props de cliente.

## Acesso MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

O SDK oficial do MCP serve `search_corpus`, `get_document` e `lumen_inspect_ast`. Os caminhos de recurso são relativos ao corpus, por exemplo `lumen://corpus/docs/intro.md`. O endpoint local expõe apenas a projeção anônima: documentos e seções restritas ficam ausentes da busca, dos recursos e da saída de AST. Ele rejeita corpora ausentes ou inválidos na inicialização.

O processo que inicia a execução detém esse limite de confiança local. Papéis fornecidos pelo chamador não concedem acesso. Use o adaptador do Titan-Lumen para chamadas autenticadas em tempo real via Netron. Ambos os adaptadores compartilham o contrato isolado exclusivo para Node `lumen-ast/mcp`; a raiz da AST e o ponto de entrada do navegador não importam o SDK do servidor. Os diagnósticos vão para stderr, e o transporte fecha uma entrada que exceda seu limite de buffer de 1 MiB mesmo antes da chegada de uma quebra de linha.

## Limites atuais {#current-boundaries}

A CLI conta com geração estática funcional, verificações do corpus, exportações públicas, MCP local, exportação em PDF e tipos de identificadores gerados. Serviços mais ricos são integrações separadas: o Titan-Lumen precisa ser configurado dentro de uma aplicação, e um componente de editor não cria um serviço de persistência por si só.

Metadados de localidade, verificações de desatualização de traduções e indexação Pagefind por localidade são integrados (incluindo índices de títulos por localidade e uma tabela verificada de segmentação em japonês quando a segmentação japonesa da ICU está presente), enquanto fluxos de autoria de traduções, elementos de interface para troca de idioma e versionamento de documentação permanecem como integrações no nível do site. Valide a recuperação multilíngue explicitamente. Da mesma forma, um bloco de código não é um programa testado: `codeExamplesGate` verifica exemplos vazios de nível superior, enquanto o Twoslash analisa apenas blocos marcados explicitamente. Veja os [limites de verificação](./architecture.md#what-checks-prove).

## Veja também {#continue}

- [Arquitetura e verificação](./architecture.md)
- [Escolhas de implantação e casos de uso](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Referência de autoria](./authoring.md)
- [O build deste site](./this-site.md)
- [Exportações públicas exatas dos pacotes](../reference/api-index.mdx)
