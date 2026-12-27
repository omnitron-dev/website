---
id: "pt-br/foundations/composition"
slug: "/pt-br/docs/foundations/composition"
title: "Composição e fronteiras de build"
description: "Selecione primitivas pequenas primeiro e, em seguida, adicione transportes, interfaces de usuário e infraestrutura de forma deliberada."
locale: "pt-br"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Composição e fronteiras de build {#composition-and-build-boundaries}

Escolha os pacotes por responsabilidade. Uma política de domínio compartilhada
deve rodar sem um contêiner de servidor; um componente de navegador não deve
importar código de banco de dados ou JWT. Mantenha catálogos da aplicação,
invariantes de negócio e propriedade dos dados na aplicação. Adicione
adaptadores de framework na fronteira que precisar deles.

| Necessidade | Menor superfície relevante | Adicione quando necessário |
| --- | --- | --- |
| Papéis e decisões de permissão | `@omnitron-dev/access` | Preset da plataforma, verificador de sessão, adaptadores de recursos |
| RPC no navegador | `@omnitron-dev/netron-browser/client` | Bindings do React e devtools |
| Primitivas de interface React | `@omnitron-dev/prism/ui` | Mapas, editores, grafos de conhecimento e seus pontos de entrada CSS |
| Processo de serviço e DI | `@omnitron-dev/titan/application` | Autenticação, banco de dados, cache e outros módulos |
| Bytes de objetos | `@omnitron-dev/titan-storage` | Metadados da aplicação, cotas, propriedade e compartilhamento |
| Supervisão de processos | `@omnitron-dev/omnitron` | Implantação, telemetria e fluxos operacionais |

## Mantenha a política portável {#keep-policy-portable}

Coloque a definição de papéis e o catálogo de permissões em um pacote
compartilhado da aplicação. O servidor os utiliza para imposição das regras; a
UI os utiliza para adaptar a interface. O emissor e o verificador de tokens
utilizam a mesma expansão. Separe hierarquia de posição (rank) de herança para
que capacidades independentes não se transformem em uma única escada linear. O
[guia de política de acesso](../auth/access-policy.md) contém as primitivas
executáveis.

Os adaptadores traduzem o contexto autenticado e o estado de domínio para essa
política. Eles são responsáveis pelo isolamento de tenants, limites de
transação, invalidação de cache e comportamento em caso de falha. Uma consulta
malsucedida nunca deve produzir acidentalmente um conjunto irrestrito de
permissões. Não torne nomes de serviços ou esquemas da aplicação padrões do
framework.

## Mantenha recursos pesados atrás de uma fronteira de importação {#keep-expensive-features-behind-an-import-boundary}

Importe as primitivas de UI do Prism a partir de `/ui`. Carregue um mapa, editor
de pesquisa ou grafo de conhecimento pelo seu próprio ponto de entrada público
onde o recurso for usado. Importe sua folha de estilos explicitamente. O
[guia do Prism](../frontend/prism/index.md) e o
[índice de API](../reference/api-index.mdx) listam os caminhos suportados.

Use `import type` para contratos compartilhados. Evite um barrel compartilhado
que reexporte tanto políticas do navegador quanto adaptadores Node: avaliar esse
barrel pode acabar puxando código de servidor para um build de navegador. O campo
`exports` do manifesto do pacote é a fronteira suportada; um diretório-fonte não
é automaticamente um caminho público de importação.

## Verifique o artefato {#verify-the-artifact}

Uma verificação de tipos comprova a compatibilidade de tipos. Também faça o
build dos pontos de entrada reais de navegador e servidor, inspecione os módulos
que os compõem e teste o pacote empacotado nos consumidores. Meça fixtures
isoladas e chunks da aplicação inteira separadamente. Mantenha um orçamento de
regressão para primitivas pequenas e confirme o tree shaking em vez de presumir
que `sideEffects: false` garante o bundle de todos os consumidores.

Use dependências de workspace durante o desenvolvimento do framework. Para um
consumidor antes da publicação no registry, um arquivo de pacote versionado com
resumo de conteúdo e lockfile é portável entre máquinas. Um link simbólico
absoluto local é uma conveniência de desenvolvimento, não uma dependência de
release reproduzível.
