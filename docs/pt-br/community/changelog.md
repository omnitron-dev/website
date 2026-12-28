---
sidebar_position: 3
id: "pt-br/community/changelog"
slug: "/pt-br/docs/community/changelog"
title: "Notas de lançamento"
description: "O que foi entregue no Omnitron, onde encontrar o código-fonte correspondente e como planejar uma atualização."
locale: "pt-br"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Notas de lançamento {#release-notes}

O [índice da API](../reference/api-index.mdx) abrange os 35 pacotes do
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Esta página destaca as alterações que afetam a configuração, o código de aplicação e as operações.
Para conferir todas as versões, consulte o [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## O que foi entregue na 0.4.42 {#where-to-find-release-notes}

- O Lumen aplica os estilos do servidor antes que os componentes compartilhados inicializem seus caches. Os exemplos interativos continuam sendo carregados sob demanda.
- O Netron React e o Prism podem agrupar leituras simultâneas em um escopo de acesso explícito. O Titan expõe contadores de admissão e respeita os intervalos entre tentativas.
- Administradores podem limpar métricas e logs operacionais separadamente pela CLI ou pelo Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Revise as alterações no gateway local após uma inicialização a frio sem iniciar as aplicações. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## O que foi entregue na 0.4.41 {#release-0-4-41}

| Tarefa | O que verificar |
| --- | --- |
| Ensaiar uma migração aditiva de PostgreSQL com um proprietário de dados independente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificam as versões atual, candidata e de retorno compatível em relação a um proprietário de dados PostgreSQL dedicado (`OmnitronPreservedDataOwner`) com isolamento de escrita, verificações de partições mensais e recibos duráveis de recuperação. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara um retorno de handler do mesmo SDK e `reviewRegistryCliRelease` verifica programas históricos de migração de registro. |
| Executar tarefas online no PostgreSQL entre migrações confirmadas | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) adiciona os callbacks `afterMigration` e `afterMigrationPrefix` compartilhando um único bloqueio consultivo de sessão, `MigrationSqlClient` emprestado, `db` Kysely emprestado e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplica um prefixo inclusivo. |
| Colaborar em documentos ao vivo e fluxos estruturados de revisão | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) expande `LumenService` para 38 métodos RPC em 14 migrações (`lumen_001`–`lumen_014`): edições por intervalo com cursores retomáveis, histórico de revisões e restauração, discussões ancoradas e menções, sugestões, rotas/etapas/quóruns/lembretes/escalonamentos/rebalanceamento condicionais de revisão, fluxos de visão geral/análise de revisões, confirmações de leitura na caixa de entrada pessoal e sincronização de seleção em múltiplas instâncias via Redis (`createRedisLiveEditBus`). Os [espaços de trabalho de pesquisa do Prism](../frontend/prism/research.md) adicionam `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equações/tabelas visuais do TipTap e `useKnowledgeNavigation`. |
| Mapear seleções do DOM para o código-fonte Markdown e acompanhar alternativas de provas matemáticas | `@omnitron-dev/lumen-ast` adiciona `projectTextRange` para projeção exata de código-fonte para texto em UTF-16 ([Autoria](../lumen/authoring.md#programmatic-ast-and-ui)), e `@omnitron-dev/lumen` adiciona publicações matemáticas de `CorpusGraph` e recomputação de suporte a múltiplas provas ([Visão geral do Lumen](../lumen/overview.md#mathematical-publications)). |
| Limpar cache obsoleto na revogação de acesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) limpa entradas de consultas regulares e infinitas e `keepPreviousData` em respostas finais 401/403 e cancela leituras pendentes em `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) exportam `errorStatus` junto com `isAuthError`. |
| Triar alertas, fluxos, contêineres, rastreamentos e painéis no [Console](../omnitron/console.md) | Caixa de entrada unificada de notificações de alertas e fluxos (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` do Prism), proteções otimistas de revisão em regras de alerta (`expectedRevision`), vínculo `expectedContainerId` para ações de contêiner, navegação de Logs para Rastreamentos, pesquisa de projetos e pipelines, expiração de prontidão obsoleta e edição de painéis por teclado. |

## O que foi entregue na 0.4.40 {#release-0-4-40}

| Tarefa | O que verificar |
| --- | --- |
| Revisar backups e o escopo do espaço de trabalho no [Console](../omnitron/console.md#backups) | A barra lateral e a paleta de comandos agrupam tarefas de controlador e de projeto em cinco seções. A nova página **Backups** (`/backups`) exibe cobertura, registros de arquivos pesquisáveis e recibos de operação. Editar o destino SSH de um nó limpa as credenciais anteriores e exige seleção explícita. |
| Recarregar um módulo Lua de gateway local | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa uma alteração de `lua/*.lua` entre dois commits Git em comparação com os arquivos montados em execução e verifica os workers substitutos do OpenResty preservando o contêiner. |
| Recuperar um envio direto de gateway recusado | O destinatário grava os arquivos recebidos como a conta de serviço registrada (`0600`) e valida a identidade do arquivo antes da publicação. A [preparação de gateway](../omnitron/releases.md#prepare-gateway) oferece suporte a uma única nova tentativa revisada apenas para arquivos estáticos após recusa. |
| Retomar uma transferência de backend interrompida | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspeciona uma ativação interrompida em modo somente leitura. Instalações gerenciadas de usuário no macOS verificam a supervisão descarregada e oferecem suporte a [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) após o encerramento de uma origem restaurada. |
| Limitar o desligamento gracioso no [Titan](../titan/application/shutdown.md#appstop-options) | O `app.stop({ timeout })` direto compartilha um único prazo monotônico entre drenagem, hooks, tarefas de desligamento, descarte, parada do Netron e handlers de limpeza. |
| Manter foco e rolagem previsíveis na interface | [O `MobileSidenav` do Prism](../frontend/prism/layouts.md#behaviour) fecha sua gaveta e libera a captura de foco e o bloqueio de rolagem quando o layout de desktop assume. [O grafo de conhecimento](../frontend/prism/components.md#knowledgegraph) rotula sua caixa de diálogo expandida a partir do seu título e devolve o foco para Expandir. [As abas do Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantêm os painéis focados ativos durante a hidratação e adiam o recolhimento de painéis durante o pressionamento do ponteiro. |

## O que foi entregue na 0.4.39 {#release-0-4-39}

| Tarefa | O que verificar |
| --- | --- |
| Confirmar um [lote de eventos do Titan](../titan/modules/events.mdx#transactions) | A confirmação agora aguarda cada reconhecimento e interrompe em caso de falha. Use cada lote uma única vez e reconcilie efeitos anteriores. |
| Manter trabalho não salvo aberto | Os [avisos de atualização do Prism](../frontend/prism/components.md#update-notices) separam um novo build de uma falha no carregamento de recursos. O [Console](../omnitron/console.md#publishing-console-updates) oferece um recarregamento preservando os editores. |
| Diagnosticar uma reinicialização | Use a [geração de inicialização](../omnitron/console.md#which-launch) ao ler a prontidão. O histórico de logs pode abranger reinicializações. A negação de acesso limpa os snapshots afetados. |
| Melhorar a primeira renderização | Os [layouts do Lumen](../lumen/this-site.md#client-asset-url) podem pré-carregar uma fonte com impressão digital e compartilhar URLs de CSS idênticas. O Prism posiciona a página ativa na barra lateral antes da ativação. |
| Revisar um branch mais recente | [Fixe ambas as revisões de origem](../omnitron/releases.md#published-source) para uma única atualização. O checkout registrado permanece no lugar. |
| Verificar evidências anteriores de infraestrutura | As [verificações de montagem](../omnitron/backend-handoff.md#historical-mounts) podem validar um recibo histórico completo usando a mesma observação do Docker. A entrega nativa contabiliza tanto a validação quanto a extração do arquivo. |

## O que foi entregue na 0.4.38 {#release-0-4-38}

| Tarefa | Alteração |
| --- | --- |
| Instalar pacotes | Estações de trabalho e CI podem [baixar pacotes sem login](../getting-started/package-registry.md). A publicação ainda exige o publicador gerenciado. |
| Confirmar entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que o produtor aguarde ouvintes imediatos antes de marcar um item de outbox como entregue. Os consumidores ainda precisam lidar com duplicatas. |
| Atualizar um gateway | Uma [alteração de gateway](../omnitron/releases.md#prepare-gateway) revisada pode preparar um módulo Lua existente do OpenResty em hosts compatíveis. A revisão abrange os workers em execução, ambas as árvores e a versão de retorno. |
| Avaliar uma inicialização com falha | O caminho de implantação retido verifica resultados recentes de sondagem HTTP. Ver a mesma falha em cache várias vezes não autoriza um rollback. |
| Recuperar uma publicação | Se apenas a release do GitHub estiver ausente, [verifique o espaço de trabalho original da versão](./contributing.md#browser-approval-for-a-package-batch) antes de repará-la. |

## Alterações recentes por tarefa {#recent-changes}

- **0.4.37** tornou a preservação de infraestrutura o padrão para atualizações
  de stack do Xec. Gateways diretos existentes podem preparar novos ativos
  estáticos antes de alternar. Verifique a [admissão de versão](../omnitron/releases.md) primeiro.
- **0.4.35–0.4.36** adicionou uma transição revisada de SDK de registro e
  a preparação de um snapshot de rollback enquanto as aplicações continuam em execução.
- **0.4.32** adicionou cópia de código-fonte acessível por teclado no Lumen.
  O Netron React adicionou remoção de consultas e limpeza de cache para visualizações montadas.

## O que foi entregue na 0.4.17 {#release-0-4-17}

| Área | O que muda para você |
| --- | --- |
| Recuperação de acesso | Um proprietário da instalação pode registrar uma passkey e manter códigos de uso único offline. Uma aplicação pareada pode então substituir a senha do proprietário e revogar sessões anteriores. [Recuperação do proprietário](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK do projeto | Uma versão pode exigir arquivos do SDK comitados junto com a aplicação. Após o desenvolvimento local, restaure essa distribuição com `omnitron sdk vendored` e verifique os arquivos instalados com `omnitron sdk status`. [Seleção de SDK](../omnitron/releases.md) |
| Armazenamento de objetos | Cópias no S3 preservam chaves contendo Unicode, espaços e escapes literais de porcentagem. [Operações de armazenamento](../titan/modules/storage.md#operations) |

## O que foi entregue na 0.4.16 {#release-0-4-16}

| Área | O que muda para você |
| --- | --- |
| Implantações remotas | Quando uma conexão cai, o controlador pode usar o resultado de inicialização do nó receptor e os arquivos verificados para tentar novamente. Uma inicialização parcial informa as aplicações que já estão online. [Recuperação de implantação](../omnitron/releases.md) |
| Documentação | O Lumen preserva cabeçalhos de tabela e alinhamento de colunas entre HTML, Markdown e PDF. Comentários de código permanecem legíveis em ambos os temas. Os breadcrumbs seguem o tema ativo desde a primeira página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicações React | O Prism mantém o estado dos filhos quando uma lista de provedores é reconstruída. O Netron isola sessões de memória padrão por cliente e respeita o armazenamento explícito do navegador em seu cliente React e provedor de autenticação. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificações | Fechar o Rotif durante a inicialização libera publicadores em espera. Assinaturas multiprocesso preservam padrões completos de canal. [Notificações do Titan](../titan/modules/notifications.mdx) |

## O que foi entregue na 0.4.15 {#release-0-4-15}

| Se você quiser… | Comece aqui |
| --- | --- |
| Trabalhar com vários agentes em um projeto | Crie uma sala, escolha um líder e conecte adaptadores locais. Os membros podem compartilhar notas e assumir tarefas. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar uma operação | Desenhe um fluxo, visualize um evento de exemplo e revise sua próxima revisão antes da ativação. Outro controlador registrado pode receber um rascunho inativo para sua própria revisão. [Fluxos de eventos](../omnitron/flows.md) |
| Descobrir por que um nó gerou um alerta de armazenamento | Inspecione as observações de RAID e NVMe do nó Linux que reportou o alerta no Console. [Saúde de armazenamento do host](../omnitron/diagnostics.md#host-storage-health) |
| Construir um site de documentação | O Lumen cede execução entre páginas durante a renderização paralela e pode servir uma geração publicada sem carregar seu renderizador. [Renderizando um corpus grande](../lumen/architecture.md#rendering-a-large-corpus) |

A versão também abrange atualizações de controlador, retenção de versões, Netron React e Prism. Para ver a lista completa e versões anteriores, leia o [changelog do repositório](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Associe uma instalação ao seu código-fonte {#versioning-policy}

1. Verifique o pacote instalado com `npm ls @omnitron-dev/titan` ou substitua pelo pacote que sua aplicação utiliza.
2. Abra a tag Git correspondente. Seus manifestos declaram os runtimes suportados e os intervalos de dependências peer.
3. Para alterações descritas como **main**, verifique o commit indicado antes de depender delas. **Proposta de design** identifica uma especificação com trabalho ainda a ser implementado.

### Como as versões dos pacotes se alinham {#per-package-versioning}

O fluxo de release do Xec promove as notas redigidas na seção **Unreleased** para a seção versionada ao preparar uma release. O repositório utiliza uma única versão de release para o conjunto publicado. Projetos independentes, como Xec e Kysera, possuem seus próprios históricos de release. [Processo de release](./contributing.md#release-process)

### Compatibilidade pré-1.0 {#pre-10-exception}

Uma release minor pré-1.0 pode alterar contratos públicos. Verifique o cliente e o servidor em conjunto ao atualizar serviços implantados de forma independente.

## Planeje uma atualização {#upgrade-guides}

Leia as entradas intermediárias do changelog, fixe seu grafo de dependências e exercite os caminhos utilizados pelo seu projeto. Uma atualização de runtime também requer um build compatível da aplicação e um caminho de recuperação testado. [Compatibilidade](../reference/compatibility.md) · [Atualizações de runtime](../omnitron/cli.md#local-runtime-updates)

### Identifique alterações incompatíveis {#breaking-change-communication}

Compare os dois changelogs com tag, as declarações públicas e as notas de migração para os caminhos que sua aplicação utiliza. Os [guias de migração](../titan/migrations/index.md) descrevem transições específicas e identificam designs propostos.

### Verifique o suporte {#support-windows}

Para consultar os requisitos de runtime, veja [Compatibilidade](../reference/compatibility.md). A [política de segurança](./security.md#supported-versions) identifica as linhas de release suportadas para relatos de vulnerabilidades.

## Acompanhe as releases {#subscribe-to-releases}

### Datas de publicação {#release-cadence}

Use a tag Git para datar uma release. O [registro de pacotes](../getting-started/package-registry.md) registra o momento de importação dos arquivos migrados. Verifique a versão exata e a integridade do pacote ao comparar releases.

O GitHub disponibiliza o [arquivo de releases](https://github.com/omnitron-dev/omni/releases) e o [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Para verificar um pacote de forma independente, execute `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referências relacionadas {#see-also}

Encontre um pacote pela sua função no [índice de pacotes](../reference/packages.md) ou inspecione um símbolo público no [índice da API](../reference/api-index.mdx).
