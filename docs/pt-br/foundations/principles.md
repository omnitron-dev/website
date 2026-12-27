---
sidebar_position: 1
id: "pt-br/foundations/principles"
slug: "/pt-br/docs/foundations/principles"
title: "Princípios"
description: "Privacidade, propriedade, contratos compartilhados e operação responsável em toda a stack."
locale: "pt-br"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Princípios {#principles}

O Omnitron reúne código de aplicação e operações em um único sistema que você
pode hospedar e inspecionar. Privacidade, segurança e operação confiável moldam
suas fronteiras.

## Mantenha a propriedade explícita {#keep-ownership-explicit}

O operador escolhe onde o sistema roda, onde seus dados são armazenados e quem
pode controlá-lo. Não há nenhum plano de controle obrigatório de fornecedor. A
telemetria operacional atende ao operador por meio do armazenamento configurado
e das conexões da frota.

Documente conexões externas, distinga a autoridade da aplicação da autoridade do
operador e mantenha os resultados de release e recuperação visíveis. Esses são
contratos de engenharia, não uma promessa de que a auto-hospedagem por si só
protege um sistema. O [guia de privacidade e propriedade](./privacy.md) descreve
as fronteiras em detalhes.

## Compartilhe contratos {#share-contracts}

Clientes Netron podem ser compilados contra interfaces de serviço sem gerar um
SDK de cliente. Mantenha esses tipos em um pacote compartilhado ou use
importações somente de tipos. Versione o contrato quando chamadores implantados
de forma independente precisarem de comportamento diferente.

Uma assinatura TypeScript é uma restrição em tempo de compilação. Em tempo de
execução, valide entradas, autentique chamadores e autorize cada operação
protegida. A serialização não substitui essas verificações.

## Componha explicitamente {#compose-explicitly}

Declare providers, imports e exports em módulos. Use tokens de injeção onde as
implementações variarem. Configuração e logging são registrados como módulos
principais por padrão; capacidades adicionais são opt-in.

As dependências entre módulos ainda importam. Um bloqueio distribuído precisa do
Redis; um módulo de banco de dados precisa de um driver e de uma conexão ativa.
Leia o [mapa de módulos](../titan/modules/module-map.mdx) antes de compor um
sistema.

O Titan oferece suporte opcional à descoberta pelo sistema de arquivos, mas o
registro explícito de módulos torna as dependências de inicialização mais fáceis
de revisar.

## Torne o ciclo de vida observável {#make-lifecycle-observable}

Os serviços adquirem recursos durante a inicialização e o startup e, depois, os
liberam durante o encerramento. Defina timeouts e torne o encerramento seguro
para trabalhos em andamento. Teste falhas na inicialização e encerramentos
interrompidos, assim como o caminho feliz.

A [referência de ciclo de vida](../titan/application/lifecycle.md) descreve a
ordenação. Evite depender da intercalação exata de providers não relacionados.

## Separe o runtime da supervisão {#separate-runtime-from-supervision}

Uma aplicação Titan é um processo normal. Use um supervisor de processos adequado
à sua implantação. Adicione o Omnitron quando precisar do seu modelo de projeto,
gerenciamento de infraestrutura, fluxo de release ou operações remotas.

A CLI e o console web usam os serviços RPC do daemon. O acesso operacional tem
sua própria identidade e permissões; compartilhar um transporte não concede a
mesma autoridade a todos os chamadores.

## Relate o que aconteceu {#report-what-happened}

Retorne erros tipados, registre contexto suficiente para diagnosticar falhas e
mantenha detalhes sensíveis fora das respostas públicas. Prontidão,
inicialização bem-sucedida do processo e uma implantação bem-sucedida são
afirmações diferentes. Verifique cada uma na camada que é responsável por ela.

Para práticas de implantação, continue com
[Prontidão para produção](../deployment/production-readiness.md).
