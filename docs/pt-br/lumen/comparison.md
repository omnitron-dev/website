---
id: "pt-br/lumen/comparison"
slug: "/pt-br/docs/lumen/comparison"
title: "Comparação de engenharia do Lumen"
description: "Compare o Lumen com outros sistemas de documentação por modelo de autoria, renderização, busca e necessidades de publicação."
locale: "pt-br"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Comparação de engenharia do Lumen {#lumen-engineering-comparison}

O Lumen é um compilador de documentos, publicador estático e integração opcional de serviços no Omnitron. Uma comparação útil com outras ferramentas trata do que é executado, do que os autores podem expressar, para onde vão os dados e do que uma equipe precisa manter. Recursos semelhantes não estabelecem uma origem compartilhada nem uma dependência arquitetural.

Esta comparação usa os limites implementados dos pacotes do Lumen e a documentação oficial vinculada para outros sistemas. Ela não classifica velocidade, tamanho de pacote ou segurança não medidos. Docusaurus refere-se à sua família 3.x documentada; outros nomes identificam projetos, e não uma afirmação sobre sua versão mais recente.

## Como ler a comparação {#how-to-read-the-comparison}

**Implementado** significa que um mecanismo existente pode ser identificado nos pontos de entrada públicos e na implementação do Lumen. **Integração** significa que a aplicação hospedeira precisa montá-lo, configurá-lo ou verificá-lo. **Fluxo ausente** significa que a configuração atual e a CLI do Lumen não fornecem o recurso de ponta a ponta. Um nome de tipo ou campo de configuração familiar não transforma uma tarefa de integração em um fluxo pronto.

| Critério | Limite atual do Lumen |
| --- | --- |
| Renderização e ilhas | **Implementado:** HTML estático mais ilhas React registradas sob um contexto compartilhado, com gatilhos de carregamento/ociosidade/visibilidade/interação |
| Autoria e validação de conteúdo | **Implementado:** AST de Markdown/PDX, props literais de widgets, verificações de rotas/links/âncoras e gates configuráveis. **Integração:** revisão comportamental e compilação de exemplos com importação |
| Tipagem | **Implementado:** AST/configuração tipadas, uniões de identificadores públicos e Twoslash opcional. **Limite:** blocos de código não têm verificação de tipos automática contra os SDKs instalados |
| Busca e privacidade | **Implementado:** saída local do Pagefind a partir da projeção pública. **Integração:** regras de acesso do host, política de cache e quaisquer provedores adicionais |
| Localização e versões | **Implementado:** metadados de localidade e verificações de desatualização de traduções. **Fluxo ausente:** roteamento automático de localidade/versão, snapshots de lançamento e seletores. **A partir da 0.4.13:** o Pagefind indexa cada documento sob sua localidade canônica. A busca no servidor ainda não aplica sua opção de localidade |
| Demonstrações interativas | **Implementado:** componentes registrados e execução isolada com QuickJS. **Integração:** acoplamento entre código-fonte/pré-visualização, compatibilidade com SSR e testes no navegador do site |
| Controle de extensões | **Implementado:** gates personalizados, layout confiável, registro de ilhas e APIs separadas de parser/renderizador. **Integração:** manter e qualificar essas extensões |
| Implantação e evidências | **Implementado:** publicação estática e exportações separadas de PDF/tipos. **Integração:** hospedagem, serviços Titan autenticados, instalação reproduzível de dependências e verificação de artefatos |

O [guia de arquitetura](./architecture.md) nomeia os limites no código-fonte por trás dessas afirmações. A [vitrine](./showcase.md) expõe interações reais em vez de selos de capacidade.

## Modelos de renderização e componentes {#rendering-and-component-models}

| Sistema | Modelo de documento e renderização | Consequência para uma referência interativa |
| --- | --- | --- |
| Lumen | Árvore Markdown/PDX tipada, publicação estática, registro explícito de ilhas React | Autores passam dados para componentes aprovados; o site detém o código dos componentes e a ativação |
| Docusaurus 3 | MDX compila para componentes React; plugins Node e o tema React se comunicam pelo pipeline de build | Uma aplicação de documentação em React com escopo de componentes MDX e personalização de tema. [MDX](https://docusaurus.io/docs/markdown-features/react), [arquitetura](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | O Astro renderiza componentes para HTML por padrão; diretivas `client:*` habilitam comportamento no navegador para componentes específicos | Uma escolha direta para um documento majoritariamente estático com regiões interativas selecionadas, incluindo React por meio de sua integração. [Ilhas do Astro](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Fontes de conteúdo alimentam Core e UI; o Fumadocs MDX transforma documentos em componentes React e dados estruturados | Componha a documentação dentro de um framework React escolhido. A documentação atual oferece mais do que uma integração exclusiva para Next.js. [Introdução](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown é processado como um componente single-file Vue; regiões estáticas são removidas do JavaScript inicial da página e ignoradas na hidratação | Use componentes Vue e lógica na página, respeitando a compatibilidade com SSR. Ilhas React não são seu modelo de componentes documentado. [Vue em Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Documentação estática baseada em Rspack com React e MDX | Use componentes React nos documentos e o modelo de extensão de tema/build fornecido. [Introdução](https://rspress.rs/guide/start/introduction) |
| Mintlify | Páginas MDX podem conter componentes JSX/TSX personalizados e estado no cliente | Seu ambiente de componentes documentado tem restrições: hooks injetados, pacotes de terceiros configurados, sem exportações padrão, sem importações dinâmicas ou `React.lazy`. [Componentes React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown e células de código executáveis produzem documentos e sites | Seu fluxo central de autoria conecta narrativa a computações; use seus mecanismos de saída interativa para a linguagem/runtime escolhida. [Opções de execução](https://quarto.org/docs/computations/execution-options.html), [sites](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown e notebooks formam um modelo de documento estruturado; temas web oferecem experiências de leitura de livros/artigos | Avalie a composição de documentos científicos e a reutilização de notebooks junto com a personalização de temas. Isso se refere à CLI do MyST, não apenas ao parser separado do Sphinx. [Visão geral](https://mystmd.org/guide), [temas](https://mystmd.org/guide/website-templates) |

Tanto o Lumen quanto o Astro expõem limites explícitos de ativação, mas são implementações distintas com APIs diferentes de configuração e extensão. O contexto React compartilhado do Lumen importa quando vários controles do Prism precisam do mesmo tema ou provedor. O modelo documentado do Astro também oferece suporte a componentes independentes e múltiplos frameworks de UI. Nenhuma das duas observações estabelece um resultado universal de desempenho.

## Autoria, validação e tipagem {#authoring-validation-and-typing}

O código-fonte dos documentos do Lumen são dados estruturados. O PDX permite props literais para widgets registrados, enquanto um módulo TypeScript normal contém sua implementação confiável. Isso restringe o que um documento pode executar e também significa que importações MDX arbitrárias e expressões JavaScript não são um recurso de autoria pronto para uso imediato. Os gates da CLI cobrem relacionamentos definidos e contratos de origem selecionados; `codeExamplesGate` não compila trechos de código. Veja [o que as verificações provam](./architecture.md#what-checks-prove).

O Docusaurus e o Rspress tornam a autoria em React/MDX central. O Docusaurus oferece suporte a importações e a um escopo global de componentes; o Rspress documenta Markdown, MDX e componentes React como parte de seu modelo de autoria. Isso é útil quando os autores mantêm código de UI junto ao texto. A integração ainda precisa decidir como o código importado passa por verificação de tipos e testes. [MDX do Docusaurus](https://docusaurus.io/docs/markdown-features/react), [guia do Rspress](https://rspress.rs/guide/start/introduction).

O Starlight aceita Markdown com metadados de página obrigatórios e oferece MDX ou Markdoc com suas respectivas sintaxes. Seu catálogo de plugins identifica separadamente um validador de links da comunidade e uma integração com o TypeDoc. Não equipare metadados válidos segundo um esquema à correção do código-fonte ou da API. [Autoria](https://starlight.astro.build/guides/authoring-content/), [plugins](https://starlight.astro.build/resources/plugins/).

O Fumadocs MDX fornece coleções de conteúdo tipadas. Os esquemas de coleção validam o frontmatter ou metadados, incluindo validadores compatíveis com Standard Schema. Essa é uma distinção útil em relação a apenas tipar a configuração do site. Isso ainda não estabelece que um exemplo de código se comporta conforme descrito. [MDX](https://www.fumadocs.dev/docs/mdx), [esquemas de coleção](https://www.fumadocs.dev/docs/mdx/collections).

A compilação Vue do VitePress permite expressões de template, diretivas e lógica de componentes em Markdown. O Mintlify oferece suporte a componentes React reutilizáveis dentro de suas restrições documentadas de MDX. Em ambos, teste os recursos exatos de autoria e as dependências que seus exemplos exigem, em vez de presumir suporte irrestrito a JavaScript. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

As células executáveis do Quarto expõem controles de avaliação e saída. A autoria científica do MyST inclui metadados estruturados, citações e referências cruzadas. Esses recursos são valiosos quando uma publicação precisa de um registro computacional ou acadêmico. O Lumen possui objetos matemáticos, KaTeX e exportação para Typst, mas nenhum pipeline integrado de Jupyter/Knitr nem assistente de provas. [Execução do Quarto](https://quarto.org/docs/computations/execution-options.html), [documentos científicos no MyST](https://mystmd.org/guide/quickstart-myst-documents).

Para todo sistema, separe quatro verificações: sintaxe do documento, esquema de metadados, compilação dos exemplos e comportamento dos exemplos. Declarações TypeScript de uma biblioteca não garantem automaticamente todas as quatro. Um bom teste de adoção inclui um link quebrado propositalmente, um campo inválido, uma importação errada e uma asserção incorreta, e então registra qual camada captura cada falha.

## Busca e privacidade {#search-and-privacy}

| Sistema | Caminho de busca documentado | Decisão a validar |
| --- | --- | --- |
| Lumen | Índice e ativos do Pagefind gerados a partir da projeção anônima | Teste a relevância, o download de fragmentos e cada exportação publicada; a busca autenticada no servidor é um caminho distinto |
| Docusaurus 3 | Algolia DocSearch, Typesense, plugins comunitários de busca local ou um componente de busca personalizado | Escolha o provedor deliberadamente; ele não é intrinsecamente restrito a SaaS. [Busca](https://docusaurus.io/docs/search) |
| Starlight | Pagefind por padrão; plugin opcional do Algolia DocSearch | A indexação local já é uma opção padrão aqui. [Busca no site](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Busca integrada no servidor ou um índice exportado estaticamente consumido pelo cliente estático; outros provedores estão disponíveis | O modo estático baixa o índice exportado, portanto o tamanho do corpus afeta o custo no cliente. [Busca integrada](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch no navegador com o provedor local; Algolia e outras integrações são alternativas | Avalie tokenização, relevância e tamanho do índice baixado. [Busca](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Busca de texto completo integrada usando FlexSearch | Inspecione o índice emitido e qualquer extensão de busca personalizada. [Introdução](https://rspress.rs/guide/start/introduction) |
| Mintlify | Busca gerenciada de documentação com classificação, exclusão e apresentação de resultados configuráveis | Inspecione a configuração do serviço e as regras de acesso. Excluir uma página da busca não a torna inacessível. [Busca](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Índice de texto completo gerado localmente por padrão; Algolia hospedado opcional | Avalie a entrega do índice local ou o serviço externo selecionado. [Busca em sites](https://quarto.org/docs/websites/website-search.html) |
| MyST | O comportamento de busca pertence ao site/tema selecionado e à implantação | Inspecione o comportamento de rede nessa implantação concreta; esta comparação não faz afirmações sem respaldo de que todo tema MyST use um mecanismo local específico. [Temas](https://mystmd.org/guide/website-templates), [implantação](https://mystmd.org/guide/deployment) |

Um índice local pode manter o processamento das consultas no navegador, mas o host ainda entrega páginas e ativos. Analytics, componentes personalizados e provedores externos podem adicionar tráfego de rede. Por outro lado, um serviço de busca pode ser auto-hospedado. Revise as requisições reais e os limites de implantação; nem “estático” nem “busca local” comprovam confidencialidade para todo o conteúdo.

## Locales e versões {#locales-and-versions}

| Sistema | Fluxo de trabalho estabelecido ou limite de integração |
| --- | --- |
| Lumen | Existem campos de locale e diagnósticos de tradução desatualizada. Rotas de locale, UI traduzida, snapshots de versão e seletores exigem trabalho na aplicação. Valide o tratamento de idiomas do Pagefind instalado; a opção de locale na busca do servidor ainda não é aplicada |
| Docusaurus 3 | Convenções integradas para arquivos de tradução e snapshots versionados de documentos/barras laterais. [i18n](https://docusaurus.io/docs/i18n/introduction), [versionamento](https://docusaurus.io/docs/versioning) |
| Starlight | Roteamento multilíngue integrado, conteúdo de fallback e suporte a RTL. Seu catálogo oficial lista o versionamento de documentação como um plugin da comunidade. [i18n](https://starlight.astro.build/guides/i18n/), [plugins](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | A i18n da documentação coordena-se com o framework hospedeiro; pastas raiz versionadas podem compartilhar um site, ou as versões podem usar implantações separadas. [Integração de i18n](https://www.fumadocs.dev/docs/next/internationalization), [navegação por versão](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Diretórios de locale e configurações específicas de locale são documentados. Selecione e verifique separadamente uma estratégia de implantação/navegação para versões de lançamento. [Internacionalização](https://vitepress.dev/guide/i18n) |
| Rspress | Configuração de idiomas e documentos/navegação por idioma; configuração multiversão no tema padrão e diretórios de versão. [i18n](https://rspress.rs/guide/basic/i18n), [multiversão](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Grupos de navegação oferecem suporte a seletores de versão e organização por idioma. O ciclo de vida do conteúdo e o processo de tradução ainda precisam de uma política editorial. [Navegação](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Parta da estrutura de publicação e hospedagem e, em seguida, qualifique as URLs, os seletores e as exportações de locale/versão necessários. As fontes de site/tema citadas aqui não estabelecem um fluxo de trabalho pronto equivalente para versionamento de SDK. [Sites Quarto](https://quarto.org/docs/websites/), [implantação no MyST](https://mystmd.org/guide/deployment) |

Metadados de tradução, rótulos de interface traduzidos, roteamento por locale e tratamento de idioma na busca são recursos distintos. Da mesma forma, um menu suspenso ligando dois builds é diferente de criar e manter snapshots de lançamento. Inclua links profundos antigos, traduções ausentes e navegação entre versões em uma avaliação prática.

## Controle de extensões, implantação e custo de evidências {#extension-control-deployment-and-evidence-cost}

| Escolha | O que a equipe controla | Trabalho a considerar |
| --- | --- | --- |
| Lumen | APIs de parser/transformação, gates de corpus, layout React confiável e ilhas; saída estática ou serviços Titan opcionais | Manter extensões; testar cada exportação e interação; configurar explicitamente a hospedagem autenticada e os serviços ao vivo |
| Docusaurus 3 | Ciclo de vida de plugins Node, tema e componentes React/MDX | Qualificar alterações de plugins/temas e conteúdo entre as versões suportadas. [Arquitetura](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Integração com Astro, sobrescritas de UI e plugins oficiais/da comunidade | Verificar os plugins selecionados e as integrações de ilhas/frameworks. [Modelo de plugins](https://starlight.astro.build/resources/plugins/), [ilhas](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Utilitários principais, UI e fontes de conteúdo dentro de um framework selecionado | Assumir o roteamento/renderização do framework, os esquemas de origem e a implantação da busca. [Introdução](https://www.fumadocs.dev/docs), [busca](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Código de documentação em Vue ou React, configuração de tema e extensões de build | Manter o ecossistema de componentes escolhido e verificar SSR, busca e integrações personalizadas. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Conteúdo do repositório, extensões de componentes documentadas e configurações gerenciadas do projeto | Revisar restrições da plataforma e configuração do serviço; seu início rápido usa implantação gerenciada e Git ou um editor web. Isso não afirma que todas as outras opções de exportação/hospedagem estejam indisponíveis. [Início rápido](https://www.mintlify.com/docs/quickstart), [componentes](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Fontes dos documentos, opções de execução e saída de publicação | Reproduzir ambientes de linguagem e resultados gerados; hospedagem de site estático é suportada. [Execução](https://quarto.org/docs/computations/execution-options.html), [publicação de um site](https://quarto.org/docs/websites/) |
| MyST | Estrutura de documentos, temas e implantação estática ou como aplicação | Verificar o tema e o caminho de exportação escolhidos; os dois modos de implantação têm comportamentos e requisitos operacionais diferentes. [Implantação](https://mystmd.org/guide/deployment) |

Manter uma extensão própria oferece controle sobre seu comportamento, mas também traz responsabilidade por atualizações, acessibilidade e defeitos. Um serviço gerenciado transfere parte desse trabalho para um provedor, porém introduz um contrato de serviço. Um build estático elimina a necessidade de um servidor de aplicação para leitura, mas ainda deixa dependências de build e ativos de cliente para manter. Nenhuma opção elimina os riscos de dependência ou de cadeia de suprimentos.

## Escolha com um pequeno corpus funcional {#choose-with-a-small-working-corpus}

Para um portal de SDK em React com snapshots de lançamento e traduções estabelecidos, examine primeiro os fluxos documentados do Docusaurus e do Rspress. Para um site majoritariamente estático com ilhas de cliente explícitas e busca local integrada, o Starlight é uma comparação relevante. Para documentação incorporada em uma aplicação React, avalie a composição de fontes e UI do Fumadocs. O VitePress é uma escolha relevante quando a equipe e os exemplos usam Vue. Um fluxo de publicação gerenciado faz o Mintlify merecer avaliação frente aos limites necessários de componentes e dados. Quarto e MyST merecem testes diretos quando notebooks, citações e exportações científicas conduzem o trabalho.

Vale a pena testar o Lumen quando o mesmo corpus precisa de verificações de grafo, projeção de audiência, múltiplas exportações e demonstrações controladas em React dentro da stack do Omnitron. Seus custos atuais incluem montar fluxos de locale/versão e validar exemplos específicos do site, além do comportamento de implantação e acesso. Esses são julgamentos de engenharia baseados nos mecanismos acima, e não afirmações de que algum sistema seja o melhor em todos os cenários.

Use um guia representativo, uma referência quebrada, um exemplo com importação, uma seção restrita, uma página traduzida e um conjunto grande de resultados de busca. Faça o build e a implantação deles seguindo o caminho previsto por cada candidato. Registre os artefatos e o trabalho de integração pendente junto com as medições. Isso produz um registro de decisão muito mais útil do que uma contagem de recursos.

## Veja também {#see-also}

- [Arquitetura e verificação do Lumen](./architecture.md)
- [Casos de uso e limites de implantação](./use-cases.md)
- [Vitrine funcional](./showcase.md)
- [Autoria](./authoring.md)
- [Implementação deste site](./this-site.md)
