---
id: "pt-br/lumen/showcase"
slug: "/pt-br/docs/lumen/showcase"
title: "Vitrine do Lumen"
description: "Experimente exemplos funcionais do Lumen e veja quais partes são renderizadas durante o build ou executadas no navegador."
locale: "pt-br"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Vitrine do Lumen {#lumen-showcase}

Estes exemplos são executados dentro desta publicação do Lumen. Cada um tem um limite específico: navegação de documentos, estado do navegador ou um worker isolado. Eles demonstram componentes e integração em vez de controlar uma instância implantada do Omnitron.

## Acompanhe o pipeline de publicação {#follow-the-publishing-pipeline}

Abra o [passo a passo interativo da arquitetura](./architecture.md#explore-the-pipeline). Seus seis estágios expõem resultados reais capturados da API para dois documentos: nós analisados, âncoras resolvidas, execuções de gate bem-sucedidas e com falha, projeção anônima e artefatos de publicação. O estágio final adiciona um controle React ativo com uma alternância explícita entre estático e interativo.

Este é um modelo explicativo com fixtures reproduzíveis. Ele não pretende compilar um site no navegador. Use **Destino ausente** para inspecionar o diagnóstico real e compare **HTML**, **Markdown**, **Busca** e **Índice de agentes** para ver os limites de saída.

## Navegue por um documento pequeno {#navigate-a-small-document}

Escolha **Preparar** ou **Verificar**, ou use o botão para alternar entre eles. A seção selecionada é um estado React dentro de `DocLayout` e `DocSidebar` do Prism. Esta é uma pré-visualização funcional de componente; ela não altera a rota do site. A barra lateral ao redor e os links da página fazem parte da navegação real do site.

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

O painel de código-fonte do exemplo mostra o mesmo módulo TSX que renderiza a pré-visualização. Redefinir remonta o componente. Essa conexão entre a implementação e o código exibido faz parte do wrapper de exemplo do site, usando `ComponentExample` da Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Edite um documento local {#edit-a-local-document}

Altere o texto no editor e escolha **Salvar snapshot**. Expanda **Markdown salvo** para inspecionar o código-fonte capturado. Isso atualiza apenas a memória do navegador: recarregar a página descarta a edição, e nenhum serviço de documentos é chamado.

<PrismExample example="research-editor" hydrate="visible" locale="pt-br" />

O `ResearchEditor` do Prism emite um snapshot do código-fonte. Uma aplicação de autoria em produção pode conectar esse valor ao serviço com suporte a revisões do Titan-Lumen, mas deve fornecer autenticação, armazenamento e tratamento de conflitos. A frase sobre tempo na pré-visualização é um texto de exemplo, não uma medição de desempenho.

## Execute uma computação limitada {#execute-a-bounded-computation}

Altere o multiplicador ou o array e execute a expressão. O resultado é produzido por uma nova execução do QuickJS em um worker do navegador. Não é uma saída pré-gravada. O exemplo não recebe acesso ao DOM, rede, sistema de arquivos ou credenciais do host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Um erro de sintaxe aparece na área de resultados. Uma rodada subsequente inicia uma nova execução. Este playground demonstra computação em JavaScript; ele não importa o SDK do Omnitron nem invoca um serviço remoto.

## Leia um documento em vários formatos {#read-one-document-in-several-formats}

As abas a seguir são diretivas de documento do Lumen. Seu conteúdo está presente no HTML estático; o comportamento no navegador adiciona seleção e navegação por teclado. Use as setas do teclado para alternar entre as abas, ou Home e End para ir para uma das extremidades.

:::tabs{label="Inspecionar um documento do Lumen"}
:::tab{label="HTML" value="html"}
Leia a [arquitetura](./architecture.md) com seus títulos, tabelas e navegação.
:::
:::tab{label="Markdown" value="markdown"}
Abra o [espelho Markdown da arquitetura](/pt-br/docs/lumen/architecture.md) e inspecione o mesmo texto público.
:::
:::tab{label="Índice de agentes" value="agents"}
Use o [índice de agentes](https://omnitron.dev/llms.txt) para descobrir documentos sem fazer scraping da navegação.
:::
:::

## Pesquise nesta publicação {#search-this-publication}

Abra o controle de pesquisa do cabeçalho e pesquise por **Arquitetura do Lumen**. Acesse um resultado para abrir o documento real. O cliente carrega os recursos do Pagefind a partir da saída publicada deste site; nenhum serviço de busca do Titan é utilizado. O [índice da API](../reference/api-index.mdx) é uma visualização interativa separada sobre um inventário de símbolos gerado, com filtros por pacote e caminho de importação.

Pesquisar e filtrar respondem a perguntas diferentes. A busca em texto completo encontra uma explicação; o índice da API identifica uma exportação pública. Nenhum dos dois garante que o comportamento de runtime descrito tenha sido testado.

## Inspecione os limites de renderização {#inspect-rendering-boundaries}

O [guia de autoria](./authoring.md) inclui um diagrama Mermaid real renderizado no navegador, saída KaTeX gerada em tempo de build e uma consulta de tipo Twoslash. Compare o HTML inicial e o estado ativado de cada um. O fallback de código-fonte de um diagrama, o HTML tipografado de uma equação e uma anotação gerada pelo compilador refletem, cada um, um estágio diferente do pipeline.

Para detalhes de implementação, acesse [o build deste site](./this-site.md). Para consultar a sintaxe compatível e o registro, use [autoria](./authoring.md). Essas demonstrações utilizam o tema Prism existente do site e o runtime de ilhas do Lumen; elas não adicionam um framework de aplicação separado.

## Veja também {#see-also}

- [Arquitetura](./architecture.md)
- [Exemplos de autoria](./authoring.md)
- [Casos de uso](./use-cases.md)
- [Comparação de engenharia](./comparison.md)
- [Implementação deste site](./this-site.md)
