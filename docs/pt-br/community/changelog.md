---
sidebar_position: 3
id: "pt-br/community/changelog"
slug: "/pt-br/docs/community/changelog"
title: "Notas de lançamento"
description: "O que foi entregue no Omnitron, onde encontrar o código-fonte correspondente e como planejar uma atualização."
locale: "pt-br"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# Notas de lançamento {#release-notes}

O [índice de API](../reference/api-index.mdx) abrange os 35 pacotes do
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Esta página destaca mudanças que afetam a configuração, o código de aplicação e as operações.
Para todas as versões, consulte o [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## O que foi entregue na 0.4.40 {#where-to-find-release-notes}

| Tarefa | O que verificar |
| --- | --- |
| Revisar backups e o escopo do workspace no [Console](../omnitron/console.md#backups) | A barra lateral e a paleta de comandos agrupam as tarefas do controlador e do projeto em cinco seções. A nova página **Backups** (`/backups`) mostra a cobertura, registros de arquivo pesquisáveis e recibos de operação. Editar o destino SSH de um nó limpa as credenciais anteriores e exige seleção explícita. |
| Recarregar um módulo Lua de gateway local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa uma alteração em `lua/*.lua` entre dois commits Git em relação aos arquivos montados em execução e verifica os workers substitutos do OpenResty preservando o contêiner. |
| Recuperar um upload direto de gateway recusado | O destinatário grava os arquivos recebidos como a conta de serviço registrada (`0600`) e valida a identidade do arquivo antes da publicação. O [staging de gateway](../omnitron/releases.md#prepare-gateway) oferece suporte a uma única nova tentativa revisada apenas para arquivos estáticos após uma recusa. |
| Retomar uma transição de backend interrompida | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspeciona uma ativação interrompida em modo somente leitura. Instalações de usuário gerenciadas no macOS verificam a supervisão descarregada e oferecem suporte a [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) após a saída de uma origem restaurada. |
| Limitar o encerramento gracioso no [Titan](../titan/application/shutdown.md#appstop-options) | A chamada direta `app.stop({ timeout })` compartilha um único prazo monotônico entre drenagem, hooks, tarefas de encerramento, descarte, parada do Netron e manipuladores de limpeza. |
| Manter foco e rolagem previsíveis na UI | O [`MobileSidenav` do Prism](../frontend/prism/layouts.md#behaviour) fecha sua gaveta e libera a armadilha de foco e o bloqueio de rolagem quando a visualização desktop assume. O [grafo de conhecimento](../frontend/prism/components.md#knowledgegraph) rotula seu diálogo expandido a partir do título e retorna o foco para Expandir. As [abas do Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantêm painéis em foco ativos durante a hidratação e adiam o recolhimento do painel enquanto o ponteiro estiver pressionado. |

## O que foi entregue na 0.4.39 {#release-0-4-39}

| Tarefa | O que verificar |
| --- | --- |
| Confirmar um [lote de eventos do Titan](../titan/modules/events.mdx#transactions) | O commit agora aguarda cada confirmação e interrompe em caso de falha. Use cada lote uma única vez e reconcilie os efeitos anteriores. |
| Manter trabalho não salvo aberto | Os [avisos de atualização do Prism](../frontend/prism/components.md#update-notices) separam um novo build de uma falha no carregamento de recursos. O [Console](../omnitron/console.md#publishing-console-updates) oferece um recarregamento preservando os editores. |
| Diagnosticar uma reinicialização | Use a [geração de inicialização](../omnitron/console.md#which-launch) ao ler a prontidão. O histórico de logs pode abranger reinicializações. A negação de acesso limpa os snapshots afetados. |
| Melhorar a primeira pintura | Os [layouts do Lumen](../lumen/this-site.md#client-asset-url) podem pré-carregar uma fonte com hash e compartilhar URLs de CSS idênticas. O Prism posiciona a página ativa na barra lateral antes da ativação. |
| Revisar uma branch mais recente | [Fixe ambas as revisões de origem](../omnitron/releases.md#published-source) para uma única atualização. O checkout registrado permanece no lugar. |
| Verificar evidências de infraestrutura anteriores | As [verificações de montagem](../omnitron/backend-handoff.md#historical-mounts) podem validar um recibo histórico completo usando a mesma observação do Docker. A entrega nativa contabiliza tanto a validação quanto a extração do arquivo. |

## O que foi entregue na 0.4.38 {#release-0-4-38}

| Tarefa | Alteração |
| --- | --- |
| Instalar pacotes | Estações de trabalho e ambientes de CI podem [baixar pacotes sem login](../getting-started/package-registry.md). A publicação ainda exige o publicador gerenciado. |
| Confirmar entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que o produtor aguarde os listeners imediatos antes de marcar um item da caixa de saída como entregue. Os consumidores ainda precisam lidar com duplicatas. |
| Atualizar um gateway | Uma [alteração de gateway](../omnitron/releases.md#prepare-gateway) revisada pode preparar em staging um módulo Lua do OpenResty existente em hosts compatíveis. A revisão abrange os workers em execução, ambas as árvores e o release de retorno. |
| Avaliar uma inicialização com falha | O caminho de implantação retido verifica resultados recentes de sondagens HTTP. Ver a mesma falha em cache várias vezes não pode autorizar um rollback. |
| Recuperar publicação | Se apenas o release do GitHub estiver ausente, [verifique o workspace original do release](./contributing.md#browser-approval-for-a-package-batch) antes de repará-lo. |

## Alterações recentes por tarefa {#recent-changes}

- A **0.4.37** tornou a preservação de infraestrutura o padrão para atualizações
  de stack do Xec. Gateways diretos existentes podem preparar novos ativos
  estáticos em staging antes da troca. Verifique a [admissão de releases](../omnitron/releases.md) primeiro.
- As **0.4.35–0.4.36** adicionaram uma transição revisada do SDK de registro
  e a preparação de um snapshot de rollback enquanto as aplicações continuam em execução.
- A **0.4.32** adicionou cópia de código-fonte acessível por teclado no Lumen. O
  Netron React adicionou remoção de consultas e limpeza de cache para visualizações montadas.

## O que foi entregue na 0.4.17 {#release-0-4-17}

| Área | O que muda para você |
| --- | --- |
| Recuperação de acesso | Um proprietário da instalação pode registrar uma passkey e manter códigos de uso único offline. Uma aplicação pareada pode então substituir a senha do proprietário e revogar sessões anteriores. [Recuperação do proprietário](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK do projeto | Um release pode exigir arquivos do SDK versionados com a aplicação. Após o desenvolvimento local, restaure essa distribuição com `omnitron sdk vendored` e verifique os arquivos instalados com `omnitron sdk status`. [Seleção de SDK](../omnitron/releases.md) |
| Armazenamento de objetos | Cópias no S3 preservam chaves contendo Unicode, espaços e sequências de escape literais com porcentagem. [Operações de armazenamento](../titan/modules/storage.md#operations) |

## O que foi entregue na 0.4.16 {#release-0-4-16}

| Área | O que muda para você |
| --- | --- |
| Implantações remotas | Quando uma conexão cai, o controlador pode usar o resultado de inicialização do nó receptor e os arquivos verificados para tentar novamente. Uma inicialização parcial informa as aplicações já online. [Recuperação de implantação](../omnitron/releases.md) |
| Documentação | O Lumen preserva cabeçalhos de tabela e alinhamento de colunas entre HTML, Markdown e PDF. Comentários de código permanecem legíveis em ambos os temas. Os breadcrumbs seguem o tema ativo desde a primeira página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicações React | O Prism mantém o estado dos filhos quando uma lista de provedores é reconstruída. O Netron isola sessões de memória padrão por cliente e respeita o armazenamento explícito do navegador em seu cliente React e provedor de autenticação. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificações | Fechar o Rotif durante a inicialização libera os publicadores em espera. Assinaturas multiprocesso preservam padrões completos de canal. [Notificações do Titan](../titan/modules/notifications.mdx) |

## O que foi entregue na 0.4.15 {#release-0-4-15}

| Se você deseja… | Comece aqui |
| --- | --- |
| Trabalhar com vários agentes em um projeto | Crie uma sala, escolha um líder e conecte adaptadores locais. Os membros podem compartilhar notas e assumir tarefas. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar uma operação | Desenhe um fluxo, visualize um evento de exemplo e revise sua próxima revisão antes da ativação. Outro controlador registrado pode receber um rascunho inativo para sua própria revisão. [Fluxos de eventos](../omnitron/flows.md) |
| Descobrir por que um nó emitiu um alerta de armazenamento | Inspecione as observações de RAID e NVMe do nó Linux relator no Console. [Saúde do armazenamento do host](../omnitron/diagnostics.md#host-storage-health) |
| Construir um site de documentação | O Lumen cede execução entre páginas durante a renderização paralela e pode servir uma geração publicada sem carregar seu renderizador. [Renderizando um corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

O lançamento também abrange atualizações do controlador, retenção de releases, Netron React e Prism. Para a lista completa e lançamentos anteriores, leia o [changelog do repositório](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Corresponder uma instalação ao seu código-fonte {#versioning-policy}

1. Verifique o pacote instalado com `npm ls @omnitron-dev/titan`, ou substitua pelo pacote que a sua aplicação utiliza.
2. Abra a tag Git correspondente. Seus manifestos declaram os runtimes suportados e os intervalos de dependências pares (peer dependencies).
3. Para alterações descritas como **main**, verifique o commit nomeado antes de depender delas. **Design proposal** identifica uma especificação com trabalho ainda a ser implementado.

### Como as versões dos pacotes se alinham {#per-package-versioning}

O fluxo de trabalho de lançamento do Xec promove as notas redigidas em **Unreleased** para a seção versionada ao preparar um lançamento. O repositório utiliza uma única versão de lançamento para o conjunto publicado. Projetos independentes, como Xec e Kysera, possuem seus próprios históricos de lançamento. [Processo de lançamento](./contributing.md#release-process)

### Compatibilidade pré-1.0 {#pre-10-exception}

Uma versão secundária (minor) pré-1.0 pode alterar contratos públicos. Verifique seu cliente e servidor em conjunto ao atualizar serviços implantados de forma independente.

## Planejar uma atualização {#upgrade-guides}

Leia as entradas intermediárias do changelog, fixe seu grafo de dependências e exercite os caminhos que o seu projeto utiliza. Uma atualização de runtime também exige um build de aplicação compatível e um caminho de recuperação testado. [Compatibilidade](../reference/compatibility.md) · [Atualizações de runtime](../omnitron/cli.md#local-runtime-updates)

### Identificar alterações incompatíveis {#breaking-change-communication}

Compare os dois changelogs marcados por tag, as declarações públicas e as notas de migração para os caminhos que a sua aplicação utiliza. Os [guias de migração](../titan/migrations/index.md) descrevem transições específicas e identificam designs propostos.

### Verificar o suporte {#support-windows}

Para requisitos de runtime, consulte [Compatibilidade](../reference/compatibility.md). A [política de segurança](./security.md#supported-versions) identifica as linhas de lançamento suportadas para relatos de vulnerabilidades.

## Acompanhar lançamentos {#subscribe-to-releases}

### Datas de publicação {#release-cadence}

Use a tag Git para datar um lançamento. O [registro de pacotes](../getting-started/package-registry.md) registra o horário de importação para arquivos migrados. Verifique a versão exata e a integridade do pacote ao comparar lançamentos.

O GitHub fornece o [arquivo de lançamentos](https://github.com/omnitron-dev/omni/releases) e o [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Para verificar um pacote de forma independente, execute `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referências relacionadas {#see-also}

Encontre um pacote por sua função no [índice de pacotes](../reference/packages.md), ou inspecione um símbolo público no [índice de API](../reference/api-index.mdx).
