---
sidebar_position: 3
id: "pt-br/community/changelog"
slug: "/pt-br/docs/community/changelog"
title: "Notas de lançamento"
description: "O que foi lançado no Omnitron, onde encontrar o código-fonte correspondente e como planejar uma atualização."
locale: "pt-br"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Notas de lançamento {#release-notes}

O [índice de API](../reference/api-index.mdx) cobre os 35 pacotes do
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Esta página destaca as mudanças que afetam a configuração, o código da aplicação e as operações.
Para ver todas as versões, consulte o [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## O que foi lançado na versão 0.4.39 {#where-to-find-release-notes}

| Tarefa | O que verificar |
| --- | --- |
| Fazer commit de um [lote de eventos do Titan](../titan/modules/events.mdx#transactions) | O commit agora aguarda cada confirmação e para em caso de falha. Use cada lote uma única vez e reconcilie os efeitos anteriores. |
| Manter trabalho não salvo aberto | Os [avisos de atualização do Prism](../frontend/prism/components.md#update-notices) diferenciam um novo build de uma falha ao carregar um recurso. O [Console](../omnitron/console.md#publishing-console-updates) oferece o recarregamento mantendo os editores abertos. |
| Diagnosticar uma reinicialização | Use a [geração de inicialização](../omnitron/console.md#which-launch) ao verificar a prontidão. O histórico de logs pode abranger reinicializações. A negação de acesso limpa os snapshots afetados. |
| Melhorar o first paint | Os [layouts do Lumen](../lumen/this-site.md#client-asset-url) podem pré-carregar uma fonte com hash de versão e compartilhar URLs de CSS idênticas. O Prism posiciona a página ativa na barra lateral antes da ativação. |
| Revisar um branch mais recente | [Fixe ambas as revisões de código-fonte](../omnitron/releases.md#published-source) para uma única atualização. O checkout registrado permanece intacto. |
| Verificar evidências de infraestrutura anteriores | As [verificações de montagem](../omnitron/backend-handoff.md#historical-mounts) podem validar um comprovante histórico completo usando a mesma observação do Docker. A entrega nativa contabiliza tanto a validação quanto a extração do arquivo. |

## O que foi lançado na versão 0.4.38 {#release-0-4-38}

| Tarefa | Mudança |
| --- | --- |
| Instalar pacotes | Estações de trabalho e ambientes de CI podem [baixar pacotes sem login](../getting-started/package-registry.md). A publicação ainda exige o publicador gerenciado. |
| Confirmar a entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que o produtor aguarde os listeners imediatos antes de marcar um item da outbox como entregue. Os consumidores ainda precisam tratar duplicatas. |
| Atualizar um gateway | Uma [alteração de gateway](../omnitron/releases.md#prepare-gateway) revisada pode preparar em stage um módulo Lua do OpenResty existente em hosts compatíveis. A revisão abrange os workers em execução, ambas as árvores e a versão de retorno. |
| Avaliar uma inicialização com falha | O caminho de implantação retido verifica resultados recentes de sondas HTTP. Ver a mesma falha em cache várias vezes não autoriza um rollback. |
| Recuperar publicação | Se apenas a release do GitHub estiver ausente, [verifique o workspace original da release](./contributing.md#browser-approval-for-a-package-batch) antes de repará-la. |

## Mudanças recentes por tarefa {#recent-changes}

- **0.4.37** tornou a preservação de infraestrutura o padrão para atualizações
  de stack do Xec. Gateways diretos existentes podem preparar novos ativos
  estáticos em stage antes da troca. Verifique primeiro a
  [admissão de releases](../omnitron/releases.md).
- **0.4.35–0.4.36** adicionaram uma transição revisada de SDK de registro e
  a preparação de um snapshot de rollback enquanto as aplicações continuam
  em execução.
- **0.4.32** adicionou a cópia de código-fonte acessível por teclado no Lumen.
  O Netron React adicionou remoção de consultas e limpeza de cache para
  visualizações montadas.

## O que foi lançado na versão 0.4.17 {#release-0-4-17}

| Área | O que muda para você |
| --- | --- |
| Recuperação de acesso | Um proprietário da instalação pode cadastrar uma passkey e manter códigos de uso único offline. Uma aplicação pareada pode então substituir a senha do proprietário e revogar sessões anteriores. [Recuperação do proprietário](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK do projeto | Uma release pode exigir arquivos de SDK comitados com a aplicação. Após o desenvolvimento local, restaure essa distribuição com `omnitron sdk vendored` e verifique os arquivos instalados com `omnitron sdk status`. [Seleção de SDK](../omnitron/releases.md) |
| Armazenamento de objetos | Cópias S3 preservam chaves contendo Unicode, espaços e sequências literais de escape com porcentagem. [Operações de armazenamento](../titan/modules/storage.md#operations) |

## O que foi lançado na versão 0.4.16 {#release-0-4-16}

| Área | O que muda para você |
| --- | --- |
| Implantações remotas | Quando uma conexão cai, o controlador pode usar o resultado de inicialização do nó receptor e os arquivos verificados para tentar novamente. Uma inicialização parcial informa as aplicações que já estão online. [Recuperação de implantação](../omnitron/releases.md) |
| Documentação | O Lumen preserva cabeçalhos de tabelas e alinhamento de colunas entre HTML, Markdown e PDF. Comentários de código permanecem legíveis em ambos os temas. Breadcrumbs seguem o tema ativo desde a primeira página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicações React | O Prism mantém o estado dos filhos quando uma lista de provedores é reconstruída. O Netron isola sessões de memória padrão por cliente e respeita o armazenamento explícito do navegador em seu cliente React e provedor de autenticação. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificações | Fechar o Rotif durante a inicialização libera os publicadores em espera. Assinaturas multiprocesso preservam padrões de canal completos. [Notificações do Titan](../titan/modules/notifications.mdx) |

## O que foi lançado na versão 0.4.15 {#release-0-4-15}

| Se você quiser… | Comece aqui |
| --- | --- |
| Trabalhar com vários agentes em um projeto | Crie uma sala, escolha um líder e conecte adaptadores locais. Os membros podem compartilhar notas e assumir tarefas. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar uma operação | Desenhe um fluxo, visualize um evento de exemplo e revise sua próxima revisão antes da ativação. Outro controlador cadastrado pode receber um rascunho inativo para sua própria revisão. [Fluxos de eventos](../omnitron/flows.md) |
| Descobrir por que um nó gerou um alerta de armazenamento | Inspecione as observações de RAID e NVMe do nó Linux que reportou o alerta no Console. [Saúde de armazenamento do host](../omnitron/diagnostics.md#host-storage-health) |
| Criar um site de documentação | O Lumen cede controle entre páginas durante a renderização paralela e pode servir uma geração publicada sem carregar seu renderizador. [Renderizando um grande corpus](../lumen/architecture.md#rendering-a-large-corpus) |

A versão também abrange atualizações do controlador, retenção de releases, Netron React e Prism. Para a lista completa e versões anteriores, leia o [changelog do repositório](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Relacionar uma instalação ao seu código-fonte {#versioning-policy}

1. Verifique o pacote instalado com `npm ls @omnitron-dev/titan`, ou substitua pelo pacote que sua aplicação utiliza.
2. Abra a tag Git correspondente. Seus manifestos declaram os runtimes suportados e as faixas de peer dependencies.
3. Para mudanças descritas como **main**, verifique o commit indicado antes de depender delas. **Proposta de design** identifica uma especificação com trabalho ainda a ser implementado.

### Como as versões dos pacotes se alinham {#per-package-versioning}

O fluxo de lançamento do Xec promove as notas redigidas em **Unreleased** para a seção versionada quando prepara uma release. O repositório usa uma única versão de lançamento para o conjunto publicado. Projetos independentes, como Xec e Kysera, têm seus próprios históricos de lançamento. [Processo de lançamento](./contributing.md#release-process)

### Compatibilidade pré-1.0 {#pre-10-exception}

Uma versão minor pré-1.0 pode alterar contratos públicos. Verifique seu cliente e servidor em conjunto ao atualizar serviços implantados de forma independente.

## Planejar uma atualização {#upgrade-guides}

Leia as entradas intermediárias do changelog, fixe seu grafo de dependências e exercite os fluxos que seu projeto utiliza. Uma atualização de runtime também requer um build de aplicação compatível e um caminho de recuperação testado. [Compatibilidade](../reference/compatibility.md) · [Atualizações de runtime](../omnitron/cli.md#local-runtime-updates)

### Identificar mudanças incompatíveis {#breaking-change-communication}

Compare os dois changelogs das tags, as declarações públicas e as notas de migração para os fluxos que sua aplicação utiliza. Os [guias de migração](../titan/migrations/index.md) descrevem transições específicas e identificam designs propostos.

### Verificar o suporte {#support-windows}

Para requisitos de runtime, consulte [Compatibilidade](../reference/compatibility.md). A [política de segurança](./security.md#supported-versions) identifica as linhas de lançamento com suporte para relatos de vulnerabilidades.

## Acompanhar lançamentos {#subscribe-to-releases}

### Datas de publicação {#release-cadence}

Use a tag Git para datar uma release. O [registro de pacotes](../getting-started/package-registry.md) registra o horário de importação para arquivos migrados. Verifique a versão exata e a integridade do pacote ao comparar releases.

O GitHub fornece o [arquivo de releases](https://github.com/omnitron-dev/omni/releases) e o [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Para verificar um pacote de forma independente, execute `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referências relacionadas {#see-also}

Encontre um pacote por sua função no [índice de pacotes](../reference/packages.md) ou inspecione um símbolo público no [índice de API](../reference/api-index.mdx).
