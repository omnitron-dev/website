---
id: "pt-br/lumen/use-cases"
slug: "/pt-br/docs/lumen/use-cases"
title: "Casos de uso do Lumen"
description: "Escolha um fluxo de publicação para um manual, uma referência interativa ou um serviço de documentos autenticado."
locale: "pt-br"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Casos de uso do Lumen {#lumen-use-cases}

Escolha o Lumen de acordo com o ciclo de vida de que seu conteúdo precisa. Um guia publicado, uma referência interativa de componentes e um serviço de edição autenticado compartilham estruturas de documentos, mas exigem trabalhos diferentes de implantação e verificação.

## Escolha o menor limite útil {#choose-the-smallest-useful-boundary}

| Situação | Base disponível | Trabalho sob responsabilidade da aplicação |
| --- | --- | --- |
| Documentação pública de produto ou SDK | Páginas estáticas, verificações de corpus, Pagefind, espelhos e exportações para agentes | Navegação, exemplos, verificação de fonte, publicação e redirecionamentos |
| Referência privada de engenharia | Projeção de público-alvo e artefatos estáticos independentes | Autenticação no limite de hospedagem, política de cache e separação de artefatos |
| Documentação interativa de componentes | Ilhas React registradas, `ComponentExample` do Lumen UI (`@omnitron-dev/lumen-ui/blocks`), exibição de código-fonte | Exemplos compatíveis com SSR, registro no cliente, verificações de teclado e navegador |
| Publicação matemática ou técnica | KaTeX, objetos matemáticos numerados, grafo de referências e PDF offline com Typst | Revisão editorial, notação suportada, cobertura de fontes e inspeção de exportação |
| Documentação ao vivo dentro de uma aplicação Titan | `LumenModule`, `LumenService`, política de acesso, serviço de edição ao vivo e adaptador MCP | Admissão de identidade, armazenamento, tratamento de conflitos de revisão e implantação de serviço |
| Portal de produto multilíngue e multiversão | Metadados de localidade, evidências de desatualização de tradução e layouts personalizados | Rotas de localidade, snapshots de versão, seletores, interface traduzida e validação de recuperação |

A última linha representa um projeto de integração. Se fluxos prontos de localidade e versão forem o requisito principal, compare esses recursos diretamente com [Docusaurus, Starlight, Rspress e outros sistemas](./comparison.md#locales-and-versions).

## Publique um guia com verificações repetíveis {#publish-a-guide-with-repeatable-checks}

Mantenha as fontes dos documentos e o código confiável do site sob controle de versão. Execute as verificações de corpus antes de gerar uma publicação completa. Uma configuração mínima é apresentada na [visão geral](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Inspecione o HTML emitido, o resultado de busca, o espelho em Markdown e a entrada de agente de uma página representativa. Para um guia de SDK, compile os exemplos que fazem importações com as versões dos pacotes que os leitores instalarão. `codeExamplesGate` não realiza essa compilação para você. Para uma migração, compare as rotas e os fragmentos emitidos com a publicação anterior, incluindo âncoras acessadas de fora do site.

O resultado pode ser servido como arquivos estáticos. O sistema de publicação ainda precisa de um host, certificados, regras de cache e um método de reversão. A substituição de saída local do Lumen não é um serviço de implantação.

## Explique uma API com um componente funcional {#explain-an-api-with-a-working-component}

Coloque o exemplo em um módulo React TypeScript normal. Use os controles e os tokens de tema do Prism, registre o componente no Lumen e exiba o código-fonte desse mesmo módulo. O leitor pode inspecionar a implementação exata em vez de uma aproximação mantida separadamente.

A renderização inicial precisa de uma pré-visualização estática útil. Os controles só devem ficar utilizáveis depois que seus manipuladores forem anexados. Dependências exclusivas de navegador precisam de um caminho de carregamento explícito. A [vitrine](./showcase.md) demonstra navegação, edição e execução isolada, e identifica quais ações afetam apenas a memória do navegador.

Para código que apenas ilustra um resultado, use um bloco de código. Use Twoslash quando uma anotação de tipo gerada pelo compilador ajudar na explicação. Use o playground isolado para um pequeno cálculo editável em JavaScript. Esses são tipos diferentes de evidência; uma captura de tela, uma anotação de tipo e uma execução bem-sucedida não são intercambiáveis.

## Publique um artigo de pesquisa ou engenharia {#publish-a-research-or-engineering-paper}

Mantenha a narrativa, as equações e as relações matemáticas declaradas na árvore do documento. Um grafo pode detectar uma referência não resolvida ou um ciclo de dependência; os revisores ainda precisam avaliar o argumento e suas evidências.

Escolha `pdf.paperSections` e execute `lumen pdf --outDir papers`. Inspecione as páginas resultantes, fontes, equações e fallbacks de código-fonte para diagramas. As transformações HTML e PDF atendem a contextos de leitura diferentes, portanto a paridade visual não é garantida. Consulte [autoria matemática](./authoring.md#mathematical-documents).

O Lumen não fornece um pipeline de execução Jupyter/Knitr. Para pesquisas construídas em torno de notebooks Python/R/Julia, compare o Quarto ou o MyST e seus fluxos de reprodutibilidade antes de decidir se uma integração personalizada se justifica.

## Adicione serviços autenticados quando necessário {#add-authenticated-services-when-needed}

Titan-Lumen é uma integração de servidor opcional. `LumenService` lê e pesquisa documentos permitidos, expõe documentos editáveis por meio de chamadas admitidas e oferece suporte a edições com reconhecimento de revisão e hash. `LumenMcpAdapter` roteia leituras MCP por meio do manipulador Netron do host existente. O servidor MCP local da CLI permanece como uma interface anônima de corpus de arquivos.

Um produto de edição utilizável precisa de um host autenticado, persistência configurada, permissões, um editor conectado ao serviço e uma experiência de conflito e nova tentativa. O `ResearchEditor` do Prism fornece uma interface de edição; ele não toma essas decisões de implantação. Uma base de conhecimento configurada é um caminho de busca adicional, não algo que um build estático inicia automaticamente.

Valide o caminho completo da requisição com os papéis reais do chamador, incluindo leituras negadas, uma revisão de edição obsoleta e um resultado de busca restrito. Não apresente um editor em memória no navegador como edição colaborativa durável.

## O que medir antes de adotar {#what-to-measure-before-adopting}

Use seu próprio corpus e leitores representativos. Registre o tempo de publicação, o tamanho dos artefatos, o código de cliente para cada rota importante, o tamanho de transferência e a relevância da busca, o tempo até controles utilizáveis, o comportamento de teclado e o esforço necessário para reproduzir o build. Teste o caminho de hospedagem e exportação escolhido com conteúdo de acesso restrito, quando aplicável.

Essas medições são evidências para tomada de decisão, não classificações universais. Um índice local troca uma dependência de serviço externo pela geração de artefatos e downloads no cliente. Uma ilha personalizada dá controle e também cria código para manter. Um compilador compartilhado reduz transformações duplicadas, mas cada formato exportado ainda precisa de validação.

## Veja também {#see-also}

- [Arquitetura e limites de verificação](./architecture.md)
- [Comparação de engenharia](./comparison.md)
- [Vitrine funcional](./showcase.md)
- [Autoria](./authoring.md)
- [Framework de aplicações Titan](../titan/overview.md)
