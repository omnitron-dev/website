---
sidebar_position: 1
id: "pt-br/intro"
slug: "/pt-br/docs/intro"
title: "Introdução"
description: "Escolha um tutorial, inspecione um nó em execução, acompanhe uma implantação ou encontre uma API pública."
locale: "pt-br"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Comece com o Omnitron {#get-started-with-omnitron}

Crie um serviço em TypeScript, conecte um cliente ou execute serviços em suas próprias máquinas.
Comece pelo [guia de início rápido](./getting-started/quickstart.md) e acompanhe um cliente executando
`signals.read()` via HTTP. Rode o exemplo na sua própria máquina com Node.js
e npm. Não é necessário ter conta, banco de dados, Docker ou daemon.

## Escolha um ponto de partida {#choose-a-starting-point}

| Eu quero… | Comece por aqui | Verifique o resultado |
| --- | --- | --- |
| Instalar um pacote | [Registro de pacotes](./getting-started/package-registry.md) | Leia uma versão específica do Titan sem fazer login |
| Aprender construindo | [Tutorial da aplicação](./tutorial/index.md) | Chame um serviço a partir de um cliente React |
| Verificar um nó em execução | [Status pela CLI](./omnitron/cli.md#check-a-running-node) | Confira o owner, o build e os processos filhos |
| Investigar uma única stack | [Crie um comando somente leitura](./omnitron/cli.md#inspect-one-stack) | Compare a integridade da aplicação com a prontidão da infraestrutura |
| Acompanhar uma release | [Verificações de implantação](./omnitron/cli.md#trace-a-deployment) | Verifique a release selecionada e cada geração em execução |
| Encontrar um pacote ou símbolo | [Índice de APIs](./reference/api-index.mdx) | Compare o caminho de importação e o código-fonte com o seu build |
| Decidir onde executar o sistema | [Privacidade e propriedade](./foundations/privacy.md) | Identifique cada armazenamento de dados e conexão externa |

## A stack {#the-stack}

O [Titan](./titan/overview.md) executa o seu serviço. O [Netron](./titan/netron.md) conecta-o a um
cliente no navegador via HTTP ou WebSocket.
O [Prism](./frontend/prism/index.md) fornece componentes React.
O [Lumen](./lumen/overview.md) publica a documentação.

O [supervisor do Omnitron](./omnitron/overview.md) é opcional. Ele gerencia
processos e infraestrutura por meio da CLI e do Console.
[Explore um nó](./omnitron/architecture.md) para rastrear um comando pelo backend,
pelo owner e pelo guardian.

## Contratos pela rede {#contracts-across-the-wire}

Compartilhar um tipo TypeScript detecta erros quando ambos os lados compilam contra o mesmo
contrato. Em tempo de execução, [valide as entradas](./titan/validation/overview.md),
[autentique os chamadores](./titan/netron/authentication.md) e
[versione os serviços](./titan/netron/services.md) implantados de forma independente.

## Adicione recursos de forma intencional {#add-capabilities-deliberately}

Escolha a próxima tarefa no [mapa do desenvolvedor](./getting-started/developer-map.md).
Ele combina cada guia com uma verificação prática. Para requisitos de ciclo de vida e configuração
de pacotes individuais, use o [mapa de módulos do Titan](./titan/modules/module-map.mdx).

## Leia o status da implementação antes de adotar um design {#read-implementation-status-before-adopting-a-design}

Uma **RFC de design** descreve uma proposta. Por exemplo, o
[design de autorização](./auth/index.md) abrange mais do que os
[papéis de operador](./omnitron/auth-rbac.md) do supervisor. Consulte a [compatibilidade](./reference/compatibility.md)
e as [notas de lançamento](./community/changelog.md) referentes à versão que você executa.

## Trabalhe a partir do código-fonte {#work-from-source}

A [plataforma](https://github.com/omnitron-dev/omni) e a
[documentação](https://github.com/omnitron-dev/website) ficam em repositórios separados.
O [guia de contribuição](./community/contributing.md) explica como verificar ambos.
