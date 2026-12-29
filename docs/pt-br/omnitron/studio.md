---
id: "pt-br/omnitron/studio"
slug: "/pt-br/docs/omnitron/studio"
title: "Agent Studio e automação"
description: "Crie uma equipe com um modelo líder, conecte adaptadores locais, compartilhe trabalho e revise propostas de automação em tempo real no editor de fluxos."
locale: "pt-br"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio e automação {#agent-studio-and-automation}

:::info{title="Disponibilidade"}
O Omnitron 0.4.15 inclui salas de equipe, conectores de assinatura locais, o editor visual de fluxos e modelos iniciais de projeto que você pode revisar antes da criação. A delegação de agentes entre controladores, clientes móveis nativos e operações de dispositivo são metas de design. [Notas de lançamento](../community/changelog.md)
:::

O ponto de entrada `@omnitron-dev/omnitron/studio/mcp` expõe `openStudioMcp` para um endpoint de ferramenta local com escopo de turno. O conector fornece a função de invocação e o sinal de cancelamento. A sala e seu turno delegado determinam quais requisições são autorizadas. [Índice da API](../reference/api-index.mdx)

## Trabalhe com uma equipe {#team-room}

Abra **Agent Studio → Nova equipe** no workspace do projeto. Dê um nome à sala. Selecione um líder com suporte a ferramentas de sala e escolha quais outros provedores podem participar. Defina a contagem máxima de membros, a contagem de delegações e o nível de custo. Você pode inspecionar a equipe vazia antes de enviar a primeira mensagem.

Conecte um adaptador instalado com `omnitron studio connect <project> --account <id> --provider <name>`. O Studio mostra o comando para a conta e o workspace selecionados. Execute `omnitron studio doctor` no controlador para inspecionar a disponibilidade deles. Instalações do Codex e instalações autenticadas e compatíveis do Claude Code podem liderar uma sala. O Antigravity pode concluir uma atribuição usando seu adaptador headless estrito. A verificação integrada do Kimi informa se há uma instalação disponível. Executar o Kimi em uma sala requer um conector qualificado para essa instalação.

Para conectar seu próprio serviço de inferência, execute um conector no controlador sob a autoridade do respectivo administrador. O conector chama `OmnitronStudio.connectAdapter` e anuncia seus modelos para uma conta e um projeto do Console sob um nome como `example.org/research`. Selecione-o como líder quando ele fornecer ferramentas de sala ou habilite-o em **Limites da equipe → Adaptadores permitidos** antes de atribuir trabalho a ele. As equipes existentes mantêm seus provedores aprovados à medida que novos conectores chegam.

| Você deseja | Onde fazer | O que você pode verificar |
| --- | --- | --- |
| Enviar uma pergunta a um membro | Selecione o destinatário em **Chat** | O diário registra o remetente, o destinatário e o resultado do provedor |
| Dividir trabalho entre dois modelos | **Membros → Adicionar membro** e depois **Tarefas**, ou peça ao líder para delegar | Atribuições independentes, status e resultados retornados |
| Reter uma restrição acordada | **Memória → Adicionar nota** | Autor e revisão, incluindo um conflito caso alguém tenha editado a nota antes |
| Transformar uma sugestão em automação | **Fluxos → Abrir no editor de fluxos** | Workspace original, grafo editável, evento de exemplo e entregas propostas |

Um líder pode inspecionar catálogos de modelos conectados e solicitar ao controlador que integre um especialista qualificado. A escolha do modelo respeita os limites de provedor e de preço da sala. O nome do modelo anunciado por um conector, por si só, não fornece informações sobre seu custo ou capacidade. Quando os workers designados concluem suas tarefas, seus resultados ficam disponíveis para o líder sintetizá-los em sua conversa original do provedor.

Os membros da equipe podem ler turnos e notas compartilhados explicitamente. Assinaturas locais, conversas de provedor e a sessão do operador permanecem privados. Para encaminhar uma proposta a outro administrador, escolha **Enviar para revisão do administrador** na sala e copie o link de revisão. Ele abre o grafo compartilhado no workspace do projeto. O administrador pode inspecionar seus parâmetros e efeitos de exemplo antes da ativação. [Crie um fluxo de espaço em disco](./flows.md)

### CLI do conector local, política de modelos e adaptadores personalizados {#studio-cli-and-model-policy}

Inspecione as CLIs de provedor instaladas e conecte um adaptador de assinatura local a partir do host do controlador:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Limites de concorrência e payload:** `--jobs` aceita de `1–8` turnos simultâneos
  (padrão de `1` ativo e `16` na fila). Mensagens individuais e trechos de texto
  anexados são limitados a `32 KiB`. Turnos interrompidos expõem controles explícitos:
  **Interromper turno**, **Tentar a mesma requisição novamente** e **Retirar requisição**.
- **Responsabilidades e política de seleção de modelos:** toda atribuição no Studio
  declara uma responsabilidade — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) ou `operator` (`general`/`reasoning`).
  Elas determinam a entrega esperada (`analysis`, `patch`, `review`,
  `runbook`) e nunca substituem o RBAC do Omnitron. Os helpers compartilhados seguros
  para navegador exportados de `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  exigem um teto explícito de `maxPrice` ou `maxCostTier` para seleção automática,
  desempatam por ID do modelo em ordem de code-point, preservam contadores ausentes
  de tokens ou cobrança como `null` (nunca `0`) e recusam fallback silencioso em
  novas tentativas.
- **Adaptadores de provedor personalizados:** um processo administrativo local se conecta
  via `UnixSocketTransport`, anuncia até `32` catálogos por conta sob um ID de
  provedor com namespace (como `example.org/research`) e executa o loop
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` em `OmnitronStudio`, servindo ferramentas com escopo de turno via
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Experimente o Agent Studio {#try-agent-studio}

1. Abra **Workspace → Agent Studio** como operador ou administrador. Selecione Codex ou Antigravity. Em **Detalhes da conexão**, copie o comando de conexão e execute-o no host do daemon como o usuário do sistema operacional proprietário da assinatura. Deixe esse processo em execução.
2. Escolha **Planejar um projeto** no workspace do sistema. Descreva o trabalho e um resultado que você possa observar. Por exemplo: “Registrar o resultado de uma verificação local para que eu possa inspecioná-lo amanhã.” O analista solicita os detalhes ausentes, como se a verificação é executada sob demanda ou se precisa de um serviço residente.
3. Abra **Revisar modelo inicial do projeto** quando a recomendação estiver pronta. O formulário mostra o destino do workspace, as dependências exatas, os comandos, os efeitos e os arquivos-fonte. Você pode alterar qualquer seleção. O servidor gera uma nova revisão quando o plano muda.
4. Um administrador pode selecionar **Criar projeto** para gravar e registrar os arquivos revisados. O README gerado fornece os comandos de instalação e primeira execução. O mesmo formulário está disponível diretamente em **Projetos**.

Para um projeto já registrado, selecione seu workspace e abra uma conversa nele. O conector descobre modelos a partir da CLI do provedor instalada. Escolha um modelo explicitamente ou forneça uma política qualificada para roteamento automático por tarefa e orçamento. Cada turno concluído registra as contagens de tokens informadas pelo provedor. Um diretório de trabalho temporário privado separa a conversa dos arquivos do projeto. **Anexar texto** adiciona o texto selecionado ao prompt editável. O provedor recebe o texto enviado por meio da conta do assinante.

[Como escolher entre Xec, Kysera e um serviço](./projects.md#choose-a-project) explica exatamente o que cada modelo inicial executa.

## Envie um fluxo para outro controlador para revisão {#peer-flow-review}

O Omnitron 0.4.15 inclui esse fluxo de trabalho. Ambos os controladores devem hospedar **Fluxos**, e o controlador remetente precisa ter registrado o destinatário e aprovado sua chave de host SSH.

A transferência aceita grafos salvos de até 64 KiB contendo nós de **Entrada manual** e **Notificação local**. Ela compartilha o nome do fluxo, os nós, o texto de notificação e as conexões. Mensagens do Studio, memória e credenciais do provedor permanecem no controlador de origem. Para uma proposta privada do Studio, use **Enviar para revisão do administrador** primeiro para que um administrador local possa abrir a revisão salva.

1. **Administrador remetente.** Abra o fluxo salvo em seu projeto e escolha **Compartilhar com um controlador**. Selecione o nó destinatário, revise o grafo e escolha **Preparar oferta pública**. Entregue a oferta pública ao administrador destinatário pelo seu canal estabelecido.
2. **Administrador destinatário.** Abra **Fluxos** no projeto com o mesmo nome e selecione a mesma stack, caso a origem utilize uma. Escolha **Receber um fluxo**, cole a oferta e verifique com o remetente o ID da transferência, o registro de origem e o digest do grafo. Escolha **Emitir convite** e devolva o convite público. Ele é válido por dez minutos e pode ser retirado com **Revogar convite** até que o rascunho chegue.
3. **Administrador remetente.** Cole o convite, verifique o registro destinatário e escolha **Enviar grafo revisado**. O remetente verifica a instalação emissora na conexão Netron autenticada antes de enviar o grafo criptografado. Cada lado verifica seu próprio registro de projeto.
4. **Administrador destinatário.** Use a oferta original com **Verificar transferência recebida** e, em seguida, **Abrir rascunho recebido**. O destino grava juntos um rascunho inativo e seu recibo. Pré-visualize o grafo e aprove separadamente a ativação em uma sessão local. Agora cada controlador pode editar e operar sua própria cópia de forma independente.

Se a resposta for perdida, reabra o fluxo salvo original, selecione o mesmo nó, cole o convite original e escolha **Verificar recibo**. Depois de aceita, uma transferência retorna o ID e a revisão iniciais do rascunho de destino mesmo após reinicializações, expiração do convite e edições posteriores. Se a entrega ainda não tiver sido confirmada, guarde o convite original para a próxima verificação. Um convite não utilizado que tenha sido revogado ou expirado exige uma nova oferta.

## Fluxos de trabalho e seus limites atuais {#the-everyday-experience}

| Fluxo de trabalho | Disponível na 0.4.15 | O que ainda precisa de implementação |
| --- | --- | --- |
| Iniciar um projeto | Discutir requisitos, inspecionar os arquivos e dependências do modelo inicial e aprovar a criação em Projetos | Edições de agente em um checkout isolado com aceitação independente |
| Alterar um projeto existente | Abrir sua sala no Studio, anexar texto selecionado, atribuir um revisor e registrar o resultado | Aplicar o patch proposto por um agente à árvore de trabalho |
| Automatizar uma operação | Desenhar um grafo, pré-visualizar um exemplo, revisar a revisão e acompanhar recibos de entrega | Editar e ativar o grafo de outro controlador a partir do mesmo editor |
| Observar uma malha | Selecionar um nó registrado e ponto de montagem, observar espaço livre e inspecionar lacunas após reconectar | Reproduzir amostras que nunca foram recebidas pelo controlador de monitoramento |
| Trabalhar pelo celular | Usar o Console responsivo para acompanhar tarefas e revisar propostas | Clientes móveis nativos e operações de dispositivo consentidas |

## Fundamentos e trabalho restante {#implementation-baseline}

Revisado em relação ao [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
e ao [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
em 16 de novembro de 2026. A tabela descreve essa implementação histórica. Os guias passo a passo acima descrevem as salas de equipe, o MCP com escopo de turno e a caixa de entrada persistente de fluxos lançados posteriormente.

| Implementação existente | Reutilização | Lacuna antes que este design possa ser entregue |
| --- | --- | --- |
| [PipelineService do Omnitron](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) e Xec Pipeline | Validação de grafo, execução, cancelamento, verificações de revisão e registros de execução | Apenas gatilhos manuais; reinicialização marca trabalho inacabado como interrompido; não é um motor durável de fluxos de trabalho arbitrários |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Passagem de dados, ordenação de dependências e escopos de comando próprios | O estado da tarefa é mantido em memória; callbacks JavaScript não são automaticamente reproduzíveis |
| Operações de release e backup do Omnitron | Planos com escopo, identidades de artefatos, diários de operações selecionados e reconciliação | Sem contrato universal exactly-once para efeitos externos arbitrários |
| Netron, Titan e Access | Primitivas de comunicação, ciclo de vida, principal e política | Delegação de agente com escopo de execução e aplicação em cada fronteira de ferramenta |
| [Ponte MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Ferramentas locais de operador existentes | Ciclo de vida do protocolo, validação, cancelamento e concorrência limitada precisam de qualificação antes do uso como broker restrito para agentes |
| Prism e Lumen | UI compartilhada, documentação interativa, busca local e publicação estática | Renderizadores móveis nativos e autoria visual para operações adicionais de fluxo de trabalho |

A ponte MCP nessa revisão anuncia um protocolo e versão antigos fixos, envia ela mesma a notificação de inicialização e ignora notificações de cancelamento. O acesso local de operador existente não deve ser representado como uma identidade de agente em sandbox. O [design de segurança de agentes](./agents.md) continua sendo a autoridade para delegação e isolamento; este documento adiciona semântica de criação, federação e fluxo de trabalho sem definir um segundo sistema de permissões.

## Referências de coordenação e automação {#reference-systems}

| Referência | Contribuição útil de design | Decisão do Omnitron |
| --- | --- | --- |
| [Arquitetura do T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspaces de propriedade do servidor, estado compartilhado do cliente, intenção transacional e tratamento de efeitos | Manter essas fronteiras; usar Netron/Titan e o modelo de operação existente |
| [Runtime de conexão do T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Um ciclo de vida de conexão por ambiente; separar saúde do transporte da atualidade dos dados | Colocar a sincronização compartilhada na camada de cliente do Netron, não em visualizações individuais |
| [Impeccable](https://impeccable.style/docs/) | Contexto de produto, contexto de design system, crítica focada e verificações determinísticas de design | Orientação de qualidade versionada integrada mais verificações independentes; crítica subjetiva permanece rotulada como julgamento |
| [Equipes do Claude Code](https://code.claude.com/docs/en/agent-teams) | Um líder, colegas nomeados, uma lista de tarefas e mensagens endereçadas | Cada membro da sala pode usar um adaptador local e uma conversa de provedor diferentes |
| [Orquestração de agentes da OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Um gerenciador pode reter a responsabilidade enquanto especialistas trabalham | Coletar os resultados de um grupo de atribuições em um único acompanhamento para o mesmo líder |
| [Equipes seletoras do AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) e [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Seleção de papéis e término explícito | Vincular a participação a catálogos verificados e limitar o trabalho filho por solicitação de operador |
| [Conceitos do Node-RED](https://nodered.org/docs/user-guide/concepts) | Fluxos orientados a mensagens, subfluxos reutilizáveis e composição compreensível | Portas tipadas e política explícita de persistência, contrapressão e efeitos |
| [Modo de fila do n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Separar entrada, trabalho em fila e workers | Filas de projeto limitadas e admissão explícita; a execução permanece no Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Etapas explícitas de agente, estado de fluxo e decisões humanas | Etapas de agente usam o mesmo contrato de tarefa e verificador que outros pontos de entrada |
| [Execução do Temporal](https://docs.temporal.io/workflow-execution) e [ações do Restate](https://docs.restate.dev/foundations/actions) | Transições de estado duráveis e resultados externos registrados | Adotar semântica explícita de durabilidade, sem adicionar silenciosamente outro serviço de execução |

O T3 Code possui [clientes móveis reais em Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
e um [shell de desktop em Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Sua [telemetria de produto](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
e sua [fronteira de sistema de arquivos da conta do servidor](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
não são os padrões propostos aqui. O workspace de agente do Omnitron deve ser isolado
da conta do controlador e de outros projetos. Nenhum serviço de análise de fornecedor é
exigido por este design.

Estes são estudos de referência, não dependências selecionadas para cópia. O T3 Code tem
[licença MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
A [licença Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
e os avisos do Impeccable se aplicam ao material reutilizado. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
e [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) possuem
limites de licenciamento que variam conforme o componente. Qualquer reutilização de código exige uma
revisão de licença específica por arquivo e a manutenção dos avisos.

## Um único caminho de execução {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Camada | Responsabilidade única |
| --- | --- |
| Netron | Transporte tipado, requisições autenticadas, assinaturas e contrapressão; protocolos externos se adaptam na borda |
| Titan e Access | Ciclo de vida de serviços, propagação de principal e avaliação compartilhada de políticas |
| Xec Core/Ops | Escopos de execução, cancelamento, alvos, validação de grafo e primitivas reutilizáveis de execução de fluxo de trabalho |
| Omnitron | Projetos, posicionamento, admissão de tarefas, orquestração durável, recibos de operação e reconciliação específica de domínio |
| Prism | Controles consistentes de bancada de trabalho, edição de grafo, superfícies de revisão, acessibilidade e tokens de design compartilhados |
| Lumen | Documentação versionada para humanos e agentes, exemplos e orientação de engenharia |
| Kysera/Titan Database | Repositórios transacionais e evolução de esquema; nenhuma segunda camada de persistência ad hoc |

Mantenha operações determinísticas de grafo e semântica portável de tarefas no Xec.
O Omnitron fornece adaptadores de persistência, principal e recursos para esse motor.
Não implemente um agendador de novas tentativas para o canvas, outro para agentes e um
terceiro para a CLI. Não interprete um script Xec arbitrário como um fluxo de trabalho reproduzível
com segurança: ele é uma atividade explícita com efeitos declarados.

## Tarefa, execução, tentativa e efeito {#task-run-attempt-and-effect}

Uma **tarefa** detém o resultado desejado e o contrato de aceitação. Uma **execução** (*run*) fixa um
plano, um snapshot de código-fonte, uma política e um orçamento. Uma **tentativa** é uma execução de uma
etapa. Um **efeito** identifica uma alteração externa pretendida entre novas tentativas.
Uma conversa de provedor é anexada a uma execução; ela não é o estado autoritativo da
execução.

Persista a deduplicação de comandos, as verificações de revisão esperada, a transição de estado e
a intenção de outbox em uma única transação. Um worker reivindica um item de outbox sob um lease
e uma geração de isolamento (*fencing generation*). Um comando duplicado com o mesmo escopo de ator e
digest de payload retorna seu recibo original; o mesmo ID com um payload diferente é
rejeitado. Nunca realize E/S externa dentro dessa transação.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Cancelamento solicitado não é cancelamento concluído. A compensação é uma nova operação
autorizada com seu próprio resultado; ela não apaga o histórico
original. Restaurar o código-fonte não desfaz um e-mail, um pagamento ou uma migração de banco
de dados. A recuperação deve inspecionar o recibo do destinatário antes de tentar novamente um
efeito não confirmado. Sem suporte a idempotência ou reconciliação, pare para aguardar uma
decisão em vez de prometer execução exactly-once.

## Registros duráveis e fronteiras de protocolo {#durable-records}

Os seguintes são registros semânticos propostos, ainda não são tipos exportados pelo SDK. Defina
esquemas de runtime uma única vez e derive DTOs TypeScript, formulários de CLI, formulários do Console e
adaptadores de protocolo externo a partir deles.

| Registro | Identidade e vínculos obrigatórios |
| --- | --- |
| Contrato de tarefa | ID da tarefa, principal responsável, revisão de requisito, revisão de aceitação, workspace e política de dados |
| Plano de execução | ID da execução, revisão da tarefa, digests de código-fonte/artefato, etapas tipadas, alvos, revisão de política e reserva de orçamento |
| Concessão (*grant*) | Emissor, sujeito, audiência, delegação pai, operações/recursos permitidos, expiração e geração de revogação |
| Decisão | Digest do plano, ator, decisão, expiração, nonce de uso único e segregação de funções obrigatória |
| Intenção de efeito | IDs de execução/etapa/tentativa, ID estável de efeito, destinatário, digest de entrada e classe de repetição |
| Recibo | ID do efeito, identidade do destinatário, geração de autoridade, desfecho observado e referências de evidência |
| Evento | ID do stream, sequência ordenada, versão do esquema, IDs de causalidade/correlação e referência limitada de payload |
| Evidência | ID do critério, identidade/versão do verificador, digests de artefato/ambiente, desfecho, completude e referências de artefatos retidos |

Um recibo não pode provar mais do que seu receptor observou. Use desfechos distintos
para aceito, iniciado, bem-sucedido, falhou, cancelado e não confirmado. Nunca
reduza um timeout ou uma resposta perdida a uma falha sem efeito. Inteiros serializados,
unidades de tempo e campos ausentes/desconhecidos têm esquemas explícitos. Preserve erros
estruturados e diagnósticos limitados sem enviar segredos ao cliente.

O protocolo inicial precisa das operações de inspeção (*inspect*), validação (*validate*), preparação (*prepare*), admissão (*admit*), observação (*observe*), cancelamento (*cancel*), reconciliação (*reconcile*) e compensação (*compensate*). Métodos somente leitura não iniciam trabalho. A preparação retorna os efeitos exatos e os requisitos não resolvidos. A admissão compara atomicamente o digest revisado com as revisões relevantes atuais. A reconciliação consulta a operação existente; ela não cria secretamente outra execução.

Persista o estado da tarefa/execução, decisões, recibos de comando e efeitos pendentes por meio
da abstração de banco de dados existente. Leases de recursos e restrições de unicidade
protegem a admissão concorrente. Mantenha logs grandes, mídias e artefatos fora das
linhas de estado quente; armazene referências controladas com metadados de retenção e acesso.
A reserva de orçamento é transacional em toda a árvore de tarefas e devolvida na
conclusão confirmada, não com base na estimativa de um agente. Reserve capacidade para recuperação
e diagnósticos para que workers sobrecarregados não possam bloquear o próprio cancelamento.

As assinaturas retomam a partir de uma sequência por stream e possuem buffers limitados.
Quando o histórico tiver sido compactado, retorne um limite explícito de snapshot; um cliente
não deve mesclar um replay incompleto em uma projeção mais recente. Backups de banco de dados,
restauração e compactação de histórico devem preservar concessões ativas, efeitos
pendentes e deduplicação de comandos pelo horizonte de retenção anunciado.

## Programas visuais e código-fonte são o mesmo artefato {#visual-programs-and-source}

Use uma única representação intermediária versionada e validada por esquema para o subconjunto portável de fluxos de trabalho. Ela contém IDs de nós estáveis, portas de entrada/saída tipadas, arestas de dependência, classe de efeito, referências de destino, tempos limite, política de novas tentativas e compensação, versões de artefatos e requisitos de recursos limitados. As coordenadas do canvas são metadados de apresentação, não significado executável.

Uma declaração TypeScript gerada desse subconjunto e o editor visual devem fazer ida e volta pela mesma representação sem perder semântica. Código TypeScript arbitrário permanece como uma atividade de código fixada com entradas e saídas explícitas; ele não é descompilado silenciosamente em um grafo editável. Construções não suportadas são exibidas como tais, nunca aproximadas.

Nós iniciais: entrada, transformação tipada, ramificação, mapa paralelo limitado, tarefa Xec, operação Netron, tarefa de agente, verificação, decisão humana, temporizador e saída. Laços exigem um orçamento de iterações ou de tempo. A semântica de junção distingue resultados de todos, do primeiro bem-sucedido e de quórum. Arestas de falha e cancelamento são explícitas. Segredos usam referências resolvidas pelo servidor, nunca campos de texto no canvas.

Uma revisão de fluxo é imutável após ser admitida. A edição cria uma nova revisão. Execuções ativas mantêm sua definição fixada. A atualização ou migração de uma execução em espera é uma operação revisada com verificações de compatibilidade do esquema de estado. Futuros gatilhos de cron, webhook e eventos exigem cursores duráveis, desduplicação, política de disparos perdidos, comportamento de fuso horário/horário de verão (DST) e tratamento de sobrecarga antes do lançamento.

O editor oferece uma lista de etapas acessível por teclado equivalente ao canvas, erros de conexão tipados, desfazer/refazer, diffs legíveis e evidências por etapa. Grafos grandes carregam detalhes sob demanda. Dispositivos móveis inicialmente inspecionam e controlam execuções; uma tela pequena não é forçada a reproduzir um canvas de desktop.

O [design do runtime de automação](./workflow-runtime.md) especifica a semântica de dados e controle, contratos de conectores, agendamento, depuração e cenários comparativos de aceitação para essa representação compartilhada.

## A federação de agentes segue a autoridade humana {#agent-federation}

Toda tarefa tem um humano responsável ou uma entidade de serviço explicitamente administrada. Um agente só pode criar uma tarefa filha dentro de uma concessão delegável. A tarefa filha recebe a interseção da autoridade atual do pai, política do projeto, destinos permitidos, escopo de execução, expiração e orçamento restante. A delegação não pode aumentar permissões, redefinir orçamentos nem ocultar a linhagem.

Cada domínio de confiança valida sua própria admissão. Mensagens assinadas vinculam remetente, destinatário, IDs de tarefa/execução, digest do payload, nonce e expiração. O anúncio de capacidades de um nó remoto descreve compatibilidade; não é uma concessão de acesso. Nós inscritos fixam identidade e mantêm proteção contra replay. O comportamento de revogação e partição de rede é explícito: novas mutações exigem autoridade atualmente aceitável; efeitos já admitidos exigem contenção limitada.

A concorrência ocorre por workspace, stack ou outro recurso afetado. Projetos independentes avançam de forma concorrente. Dois agentes não podem promover simultaneamente revisões conflitantes do mesmo projeto. Ordene bloqueios de forma consistente e use compare-and-set no commit; a contenção na fila deve ser visível. Um projeto travado não deve reter um bloqueio de lançamento em toda a frota.

O MCP expõe ferramentas, o [ACP](https://agentclientprotocol.com/get-started/introduction) adapta agentes de codificação e o [A2A](https://a2a-protocol.org/latest/specification/) pode fornecer interoperabilidade externa de tarefas. Eles terminam em um adaptador ciente de políticas. A comunicação interna permanece sendo Netron. Tokens de provedor, sessões de transporte e capacidades do Omnitron são credenciais distintas; nenhuma é repassada como substituta de outra.

## A privacidade pertence a cada aresta {#privacy-on-each-edge}

Código-fonte, logs, capturas de tela, contexto do modelo e artefatos gerados carregam um proprietário, classificação e destinos permitidos. A mesma política se aplica a chamadas de modelo, delegação de agentes, envio de artefatos, pré-visualizações e exportações de suporte. Resumos derivados mantêm as restrições da origem, a menos que uma operação autorizada de ocultação/desclassificação estabeleça uma nova forma permitida.

Modelos locais e inferência hospedada de forma privada são alvos de primeira classe. Um modelo em nuvem é uma escolha deliberada de saída (egress) que exibe provedor, endpoint e escopo de conteúdo. A falha de um modelo local nunca exporta silenciosamente sua tarefa para um provedor em nuvem. A saída do modelo não é confiável, mesmo quando a inferência é local.

Workers de agentes recebem um workspace com escopo restrito e ferramentas intermediadas, não o socket Unix do daemon, o socket do Docker, o diretório home do host ou o armazenamento de credenciais herdado. Acesso irrestrito ao shell com a conta do controlador anula as permissões lógicas do projeto. Negue montagens do host e saída não declarada no ambiente real do worker; teste caminhos de escape via links simbólicos, processos filhos e rede. O suporte a isolamento de sistema operacional e contêiner deve ser relatado por plataforma.

## Web, desktop e dispositivos móveis {#clients-and-devices}

Compartilhe esquemas de protocolo, sincronização, estado de domínio normalizado, IDs de comando e semântica de erros. Dê a cada ambiente um único proprietário de conexão com novas tentativas limitadas e recuperação por replay/snapshot. Os clientes exibem a integridade da conexão e o frescor dos dados separadamente. Trocar de ambiente nunca faz fallback silencioso para outro nó.

Web e desktop usam Prism/MUI. Um renderizador móvel nativo deve compartilhar os tokens e contratos de interação do Prism enquanto usa controles nativos da plataforma; os componentes DOM do MUI não são componentes do React Native. Extraia o comportamento compartilhado antes de criar um renderizador separado. Avalie o shell de desktop com requisitos medidos de inicialização, memória, atualização e sandbox, em vez de selecioná-lo por questões de marca.

Execuções no lado do servidor sobrevivem ao fechamento ou suspensão do cliente. Clientes offline podem ler o estado em cache rotulado e editar rascunhos. Comandos destrutivos não são enfileirados silenciosamente para execução posterior. A aprovação a partir de um telefone revalida no servidor o digest exato do plano, a revisão de destino, a autoridade do chamador e a expiração.

Notificações contêm uma referência opaca de evento, não código-fonte ou segredos. Push nativo via APNs/FCM introduz serviços de plataforma e exposição de metadados; torne-o opcional e descreva esse limite. Implantações privadas podem usar assinaturas em primeiro plano ou uma rota privada de notificação configurada explicitamente.

**Gerenciar um dispositivo móvel** é diferente de **usar um cliente móvel**. A inscrição e um manifesto de capacidades do dispositivo definem as operações permitidas. Respeite as permissões do sistema operacional e o consentimento; as APIs de iOS, Android, desktop e dispositivos gerenciados não oferecem controle idêntico. Operações de dispositivo não suportadas permanecem indisponíveis.

## Velocidade por meio do reuso de evidências {#speed-through-evidence-reuse}

Evidências de qualificação são reutilizáveis apenas para o artefato exato, o fechamento de dependências, a versão do verificador e o ambiente de execução relevante que testaram. Armazene essas identidades com o resultado e invalide apenas o subgrafo de dependências afetado. Uma árvore de trabalho mutável nunca é intercambiável com um artefato selado. Verificações de autoridade atual no destino, lançamento selecionado e efeitos irreversíveis permanecem atualizadas na admissão.

Compile uma vez; transfira artefatos endereçados por conteúdo; reutilize fechamentos instalados verificados; evite varreduras repetidas e cópias de dependências. Planeje o trabalho de backup pela mutação real de dados e pelo ponto de recuperação exigido. Mantenha sua política de atualização e consistência; não desative backups para atingir uma meta de latência. Prepare o candidato antes de qualquer interrupção de serviço.

Perfil de benchmark proposto: um controlador local, dez projetos independentes, 100 execuções em espera, dez workers ativos, 10.000 registros de operação retidos, SSD local e caminhos LAN/WAN medidos separadamente. Metas iniciais, não afirmações atuais:

| Medição | Meta de aceitação |
| --- | --- |
| `--help` / `--version` local em cache | p95 abaixo de 100 ms; sem varredura do controlador ou da árvore de pacotes |
| Admitir uma operação local preparada | p95 abaixo de 250 ms, excluindo entrada humana explicitamente exigida |
| Resposta da UI à entrada local | p95 abaixo de 100 ms; processamento de fluxo não deve bloquear a interação |
| Reconectar e estabelecer atualização na LAN | p95 abaixo de 2 s com tamanhos de snapshot limitados |
| Interferência entre projetos independentes | Uma execução bloqueada não adiciona serialização global a admissões não relacionadas |
| Pequeno lançamento qualificado, do candidato instalado à aceitação do nó | Meta de 1–5 minutos, com tempos separados de backup, transferência e reinicialização |

Relate medições a frio e a quente, tamanhos de payload, hardware, falhas e tempos limite. Não exclua execuções malsucedidas nem mova trabalho pré-requisito para fora do caminho cronometrado para fabricar uma melhoria.

## Regras de falha e compatibilidade {#failure-and-compatibility}

| Situação | Comportamento exigido |
| --- | --- |
| O worker desaparece antes da reivindicação | Outro worker elegível pode reivindicar a intenção inalterada |
| O worker desaparece após o despacho | Bloqueie (fence) sua concessão; reconcilie o ID de efeito estável antes de despachar novamente |
| O controlador não consegue confirmar a admissão | Nenhum efeito pode iniciar a partir dessa solicitação não confirmada |
| O banco de dados fica indisponível durante o trabalho | Não admita novas mutações; retenha os resultados observados para reconciliação sem fabricar sucesso |
| Um nó sofre partição | Limite o trabalho já admitido; não transfira o mesmo efeito não idempotente para outro nó sem isolar o destinatário original |
| O cliente ou modelo se desconecta | O trabalho pertencente ao servidor e seu orçamento continuam conforme a política; a reconexão de transporte não cria uma nova tarefa |
| Duas revisões competem por um workspace | Faça compare-and-set de uma revisão; a outra recebe um conflito com uma nova exigência de revisão |
| O runtime ou esquema muda | Verifique contratos suportados e migrações antes da ativação; retenha artefatos de recuperação compatíveis |
| O oráculo muda durante uma execução | Mantenha os critérios fixados da execução; uma nova política de aceitação exige uma nova avaliação explícita |
| Um callback não pode ser retomado com segurança | Marque seu efeito como não confirmado ou interrompido e use sua reconciliação declarada; não execute código arbitrário novamente |

Portões de injeção de falhas devem cobrir cada limite entre intenção durável, despacho, efeito externo e confirmação de recibo. Execute-os contra o receptor e o worker reais, incluindo respostas atrasadas/reordenadas e mensagens duplicadas. Testes de isolamento entre projetos, cancelamento, revogação e orçamento também devem ser executados sob concorrência. Uma aprovação baseada apenas em mocks não é suficiente.

## Ordem de implementação e portões de lançamento {#implementation-order}

1. **Base compartilhada de operações:** qualificar o ciclo de vida MCP e a identidade restrita, centralizar esquemas e recibos, adicionar reconciliação durável de efeitos e agendamento com escopo. Testes de injeção de falhas precedem o acesso de escrita dos agentes.
2. **Estúdio de projetos:** inspeção de projeto existente e um modelo de novo projeto; adaptador de modelo local/privado; edição isolada, pré-visualização e aceitação independente. Use o [harness de verificação](./agent-harness.md) como contrato de execução.
3. **Automação visual:** expor o mesmo grafo portável do Xec através do Prism; CLI e canvas produzem revisões canônicas e resultados idênticos.
4. **Federação:** adicionar testes de admissão de destinatário, reserva de orçamento, revogação e reconexão entre nós Omnitron independentes. Nenhum agente remoto irrestrito.
5. **Clientes:** estado compartilhado web/desktop primeiro, depois inspeção móvel nativa, decisões e notificações; o controle de dispositivos é entregue por capacidade validada.

Cada estágio entrega um caminho vertical completo com diagnósticos e recuperação. Não publique botões incompletos nem oculte um contrato de servidor ausente atrás de uma verificação apenas no cliente. As operações existentes da aplicação permanecem disponíveis enquanto essas capacidades são desenvolvidas.

## Ideias para provar, não slogans para entregar {#ideas-to-prove}

- **Revisão por consequência:** mostre os recursos afetados, os destinos de dados,
  o tempo de inatividade e os efeitos irreversíveis antes de uma alteração proposta. Compare esse
  modelo com o recibo real da operação após a execução.
- **Reverificação seletiva:** mantenha um grafo de dependências dos requisitos
  para os artefatos e as evidências, de modo que uma invariante alterada invalide precisamente as
  provas que dependiam dela. Teste o invalidador com arestas deliberadamente omitidas.
- **Evidência portável com conteúdo privado:** outro nó pode verificar a identidade
  do artefato e a proveniência da aceitação sem receber o código-fonte ou os logs brutos.
  O acesso ao corpo da evidência é uma concessão separada; assinaturas provam a proveniência,
  não a veracidade da afirmação de um verificador malicioso.
- **Autonomia conquistada dentro de um limite:** avaliações bem-sucedidas repetidas podem
  recomendar um playbook mais restrito e pré-aprovado. Isso nunca concede nova autoridade,
  altera o oráculo nem aumenta um orçamento por conta própria.

Essas são combinações propostas de técnicas estabelecidas. Seu valor deve ser
medido em comparação com uma implementação mais simples; novidade e superioridade universal
não são presumidas.
