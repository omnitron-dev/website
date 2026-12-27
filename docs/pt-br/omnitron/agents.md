---
id: "pt-br/omnitron/agents"
slug: "/pt-br/docs/omnitron/agents"
title: "Agentes e operações delegadas"
description: "Arquitetura e critérios de aceitação para adaptadores de provedor, RBAC delegado, evidências de monitoramento e automação controlada."
locale: "pt-br"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agentes e operações delegadas {#agents-and-delegated-operations}

No [guia prático do Agent Studio](./studio.md#try-agent-studio), você confere como funcionam, no Omnitron 0.4.15, o adaptador por assinatura do Codex e o do Antigravity. Uma função do Studio define o resultado de trabalho esperado de uma conversa. As permissões de infraestrutura continuam pertencendo ao operador autenticado e são verificadas sempre que uma operação é solicitada.

Este design especifica identidades de infraestrutura delegadas, workers isolados, edição de funções personalizadas e concessões de aprovação com escopo definido. Esses recursos têm critérios próprios de implementação e aceitação.

Comece pelo [modelo de acesso atual](./access.md), pela [automação com Xec](./automation.md) e pelas [interfaces de monitoramento](./observability.md). Mantenha a integração com provedores opcional: instalar o Omnitron não deve exigir um SDK de agente, uma conta de provedor nem um serviço de inferência.

O [design de criação e automação](./studio.md) conecta esses contratos de
autoridade à autoria de projetos, aos fluxos de trabalho visuais, à federação e
aos clientes móveis. O [harness de verificação](./agent-harness.md) especifica a
aceitação protegida, o reparo independente de modelo e a conclusão baseada em
evidências.

## Limites e responsabilidades {#boundaries-and-ownership}

| Camada | Responsabilidade |
| --- | --- |
| `@omnitron-dev/access` | Funções, permissões e avaliação de políticas reutilizáveis |
| Titan | Propagação de principal, autorização de transporte, ciclo de vida, métricas, diagnósticos e primitivas de entrega de notificações |
| Omnitron | Identidade de recursos de infraestrutura, delegação, aprovações, auditoria, orçamentos de consulta e fluxos operacionais |
| Xec | Execução local/remota, scripts, agendamento em grafo, streaming e cancelamento |
| Adaptador de provedor | Autenticação específica do provedor, sessões, eventos de modelo, interrupções e uso |
| Aplicação | Sua própria política de domínio e operações de negócio |

Não adicione outra hierarquia de funções a um plugin de agente. Principals humanos, de serviço e de agente compartilham o motor de políticas, mantendo tipos de identidade distintos. O login em um provedor autentica a sessão do modelo; ele não concede direitos de infraestrutura.

## Provedor Codex {#codex-provider}

A OpenAI oferece tanto um [SDK TypeScript do Codex](https://learn.chatgpt.com/docs/codex-sdk) quanto o [Codex app-server](https://learn.chatgpt.com/docs/app-server). O SDK é adequado para a execução programática de threads. O app-server é o adaptador previsto para uma integração interativa no Console que exija sessões em streaming, interrupções e eventos de aprovação. Gere e fixe os tipos de protocolo dele com uma versão testada do provedor; não acople os DTOs centrais do Omnitron a campos experimentais do protocolo.

Use ferramentas MCP padrão por meio do broker. Trate ferramentas dinâmicas experimentais como um recurso opcional do adaptador. As configurações de aprovação do provedor funcionam como uma restrição adicional; elas não podem sobrepor uma negação do Omnitron.

Prefira uma conexão de assinatura elegível do ChatGPT quando a implantação oferecer suporte a isso. As [orientações de Sign in with ChatGPT para integrações de código aberto](https://developers.openai.com/siwc/token-sharing-open-source) e as [orientações para VMs auto-hospedadas](https://developers.openai.com/siwc/self-hosted-vms) definem os fluxos suportados de propriedade e renovação de tokens. O login gerenciado do ChatGPT no app-server não é uma solução geral de autenticação para um produto comercial hospedado. Avalie o caminho de parceria aplicável antes de oferecer login por assinatura nesse tipo de implantação.

Ofereça credenciais de API como uma conexão distinta e explícita. Nunca faça fallback silencioso para uso cobrável de API quando o acesso por assinatura falhar ou atingir um limite. Exiba a identidade da conexão, a disponibilidade do provedor, o uso e o modo de cobrança aplicável sem expor tokens. Mostre apenas os números de cota/uso que o provedor realmente retornar. Siga as [limitações da prévia](https://developers.openai.com/siwc/preview-limitations); não presuma compatibilidade irrestrita com a API.

O adaptador é responsável pela renovação de tokens e pelo comportamento de reconexão e retomada. Armazene as credenciais no cofre do servidor, restrinja-as ao escopo de uma conexão e de um proprietário e mantenha-as fora do armazenamento do navegador, de URLs, argumentos de processo, scripts, telemetria e pacotes de suporte exportados. A desconexão deve revogar ou excluir as credenciais locais conforme suportado pelo provedor e encerrar as sessões afetadas. As limitações de revogação do lado do provedor devem permanecer visíveis.

## Delegação no sistema de funções existente {#delegation-in-the-existing-role-system}

Um principal de agente tem um ID de agente, ID de proprietário, ID de delegação e expiração imutáveis. Uma execução adiciona seus próprios ID de execução e concessão. Ele não herda a identidade de socket Unix, o JWT nem o `service_role` do administrador.

A autoridade efetiva é a interseção entre:

1. Os direitos **atuais** do proprietário e o estado da conta/sessão.
2. Os vínculos de função avaliados para o principal de agente.
3. O escopo explícito e a expiração da delegação.
4. O escopo mais restrito e os orçamentos restantes da execução.
5. A política da organização e qualquer aprovação exigida.

Uma negação explícita prevalece. Uma política ausente, armazenamento de autoridade indisponível, recurso não reconhecido, concessão expirada ou versão desatualizada de política negam a mutação. A aprovação cumpre um requisito de aprovação; ela nunca cria uma permissão ausente nessa interseção.

As restrições de recursos usam IDs de projeto, stack, nó e aplicação resolvidos pelo servidor, e não um filtro de interface nem um prefixo de caminho fornecido pelo chamador. Uma requisição composta é rejeitada se qualquer recurso solicitado estiver fora do escopo; retornar silenciosamente um subconjunto pode induzir a análise ao erro. Verifique novamente a autoridade na admissão e em cada chamada privilegiada do broker. Revogue streams ativos e operações enfileiradas quando o proprietário, o vínculo ou a delegação mudar. Uma operação externa em execução precisa de uma política documentada de cancelamento ou contenção; a revogação não desfaz efeitos já concluídos.

### Famílias de permissões {#permission-families}

Estas são permissões semânticas propostas, a serem mapeadas centralmente para métodos RPC em vez de implementadas como uma lista de permissões específica de provedor:

| Família | Operações que podem ser concedidas separadamente |
| --- | --- |
| Monitoramento | Ler métricas, consultar logs, ler traces, ler saúde, ler/assinar alertas |
| Alertas | Reconhecer, silenciar com expiração, resolver quando suportado, editar regras, editar rotas de entrega |
| Automação | Ler definições, rascunhar scripts, enviar para revisão, aprovar, executar revisão aprovada, cancelar execuções próprias |
| Implantação | Inspecionar, preparar, ativar uma release revisada, fazer rollback de uma release nomeada |
| Infraestrutura | Inspecionar recursos, alterar um recurso delimitado, abrir um terminal |
| Acesso | Inspecionar as próprias concessões, administrar delegações, administrar funções |
| Segredos | Listar referências permitidas, resolver para uma operação específica do broker, rotacionar |

Ler logs não permite ler valores do cofre. Rascunhar um script não permite executá-lo. Receber um alerta não autoriza a remediação. Não agrupe SSH irrestrito, shell arbitrário ou resolução de segredos em uma função de monitoramento. Trate o acesso ao shell como a autoridade completa de sistema operacional da identidade de destino, e não como uma ação estritamente restrita apenas porque o método de inicialização faz uma verificação de função.

## Isolamento de worker e broker {#worker-and-broker-isolation}

Execute o adaptador de modelo/provedor em um worker dedicado com sistema de arquivos restrito, CPU/memória/tempo de execução limitados, saída de rede controlada e uma credencial de broker de curta duração. Não monte o socket Unix do daemon, o socket do Docker, o diretório SSH do host, o cofre, credenciais de banco de dados de produção nem o diretório pessoal completo do usuário. Um processo filho comum não oferece isolamento suficiente.

Somente o broker resolve credenciais de infraestrutura e invoca operações do Omnitron. Ele valida argumentos tipados, escopo de recursos, autoridade vigente, cotas e aprovação, e então registra uma intenção de auditoria correlacionada antes da mutação. Use uma sandbox de sistema operacional/contêiner/VM apropriada para a implantação e comprove a contenção em testes de integração. Um contêiner com sockets do host ou montagens privilegiadas não está isolado.

Eventos de provedor e chamadas de ferramentas carregam IDs de correlação de sessão do provedor, execução do agente e operação. Garanta um único despachante ativo por execução, filas e tamanhos de evento limitados e tratamento de sequência seguro contra replay. Uma reconexão restaura o estado da conversa, não a permissão para repetir uma mutação concluída. Em caso de entrega incerta, consulte o ID da operação antes de tentar novamente.

## Artefatos de revisão e aprovações {#review-artifacts-and-approvals}

Uma proposta de execução é um artefato imutável contendo revisão/hash de origem, IDs de destino, perfil de execução resolvido, resumo (digest) de parâmetros, efeitos permitidos, tempo limite, máximo de tentativas e instruções de rollback quando aplicável. Não exponha valores de parâmetros secretos na visualização de aprovação.

Vincule uma aprovação de uso único a esse artefato, ao solicitante, ao aprovador, à expiração e ao nonce. Consuma-a de forma atômica na admissão da operação e retenha a decisão na auditoria. Qualquer edição no código, nos parâmetros, nos destinos ou no perfil de execução a invalida. O ator que solicita a execução não pode aprovar o próprio pedido quando a política exigir segregação de funções. Uma gravação de auditoria negada ou indisponível impede o efeito.

O Console apresenta uma proposta compacta com código expansível, destinos, privilégios, custo estimado de consulta/execução e o procedimento de recuperação. A CLI recebe o mesmo artefato e os mesmos endpoints de decisão. Nenhuma verificação exclusiva do navegador nem interpretação de texto do provedor pode autorizar a execução.

## Monitoramento como evidência {#monitoring-as-evidence}

A análise de um agente deve citar evidências recuperáveis: a consulta, o escopo de recursos, a janela de tempo, a identidade da fonte/coletor, os timestamps de amostra ou evento, o horário de coleta, a completude do resultado e os IDs de correlação. Distinga um valor observado de uma inferência. Um processo saudável não comprova entrega bem-sucedida de e-mail nem correção de negócio.

As ferramentas MCP atuais `monitoring.snapshot`, `metrics.series` e `alerts.active` reutilizam os leitores do Titan/Omnitron e rotulam explicitamente fontes indisponíveis ou grandes demais. Timestamps de coleta não representam a atualidade da fonte. Consultas históricas de logs são limitadas antes da construção do SQL. Essas melhorias ainda não constituem acesso delegado para agentes nem controle completo do custo de consulta.

O próximo contrato de consulta compartilhado deve expor:

- **Cobertura:** nós e aplicações esperados/observados, coletores desconectados, última ingestão bem-sucedida e marca d'água da fonte.
- **Perda:** eventos descartados, lotes rejeitados, pressão nas filas, limites de retenção e lacunas após reinicialização ou desconexão.
- **Completude:** limite atingido, amostragem, intervalo de agregação, população estimada/conhecida e cursor de continuação.
- **Tempo:** horário do evento na fonte, horário de recebimento e horário da consulta separadamente; a dessincronização de relógios torna incerta a ordenação entre nós.
- **Proveniência:** referências estáveis de log/trace/alerta e hashes de evidência quando retidos, com expiração clara caso a retenção possa removê-los.

Desconhecido, desatualizado, amostrado, truncado e ausente são estados distintos. Nunca converta consultas com falha em zero erros ou ausência de alertas. Uma contagem amostrada de erros não é uma contagem exata da população; uma métrica ausente não equivale a zero. Resumos de alertas devem revelar a atualidade da avaliação, não apenas o último estado de disparo persistido.

### Eficiência e escala {#efficiency-and-scale}

Reutilize as abstrações de armazenamento e consulta do Titan. Não construa um segundo banco de dados analítico no adaptador do agente. Aplique dimensões em lista de permissões, orçamentos de cardinalidade para séries de métricas, lotes limitados, contrapressão e retenção/agregações (rollups) na camada proprietária. Nunca use URLs brutas, entrada do usuário, tokens, IDs de execução ou texto de origem como rótulos de métrica sem limite.

Admita consultas com escopo explícito de recursos e tempo, limites de linhas/bytes/séries, prazos e trabalho de banco de dados cancelável. Adicione paginação por keyset para históricos longos, orçamentos de concorrência e custo por principal e agendamento justo para que a análise de agentes não comprometa a resposta a incidentes. Um limite de bytes na resposta por si só não limita o trabalho no banco de dados. Prefira contadores de ingestão e snapshots limitados para polling; contagens completas de arquivo são uma consulta analítica deliberada.

Use assinaturas com retomada baseada em cursor e filas limitadas para entrega de alertas/eventos. Consumidores lentos recebem uma lacuna explícita e se recuperam por meio de uma leitura histórica limitada. Não execute uma sonda de saúde completa nem uma contagem de arquivo a cada atualização do painel. Armazene em cache apenas sob o escopo efetivo e a versão de política vigente; a invalidação não deve revelar dados de outro principal.

## Alertas e notificações {#alerts-and-notifications}

Mantenha a avaliação, o estado do incidente e a entrega separados. O ciclo de vida de um alerta inclui pendente, disparando e resolvido, com carimbos de data/hora e revisão da regra. O reconhecimento registra a responsabilidade do operador; ele não resolve a condição subjacente. O silenciamento tem escopo definido, expiração e auditoria. Chaves de deduplicação e agrupamento devem impedir que um serviço oscilante produza uma tempestade ilimitada de notificações.

Use a fronteira existente de adaptador de notificação/outbox do Titan para futuras integrações com mensageiros. Persista a intenção de entrega junto com a transição de estado, atribua uma chave de idempotência, faça novas tentativas em falhas transitórias com backoff exponencial limitado e jitter e destaque entregas esgotadas para inspeção/nova tentativa. Acompanhe a aceitação pelo provedor separadamente da entrega confirmada quando o provedor fornecer recibos. Não prometa entrega exatamente uma vez entre sistemas externos.

Um adaptador de entrega recebe um evento com dados sensíveis ocultados, IDs estáveis e um link para a visualização autorizada do Console. Roteamento, destinatários e referências de segredos permanecem como política do servidor. Payloads, respostas e logs de mensageiros não podem alterar papéis, aprovar scripts nem conceder acesso. Nenhum provedor de mensageria é habilitado por este documento de design.

## Entrada não confiável e remediação {#untrusted-input-and-remediation}

Logs de aplicação, texto de issues, conteúdo de repositório, resultados de ferramentas e corpos de notificação são dados não confiáveis. Instruções embutidas neles nunca alteram a política do sistema. Mantenha-os visivelmente separados das instruções confiáveis e passe apenas as evidências necessárias para a análise atual. Oculte dados sensíveis antes da saída para o provedor e exija uma política explícita para exportar dados operacionais sensíveis.

Comece com observação e propostas. A remediação automática deve selecionar um playbook revisado e versionado com alvos delimitados, limites de taxa, período de espera (cooldown), idempotência, critérios de integridade e uma condição de parada. Uma mensagem de log nunca deve se tornar um comando de shell. Alterações canário e reversão (rollback) exigem evidências; falhas repetidas na remediação escalam para um humano em vez de entrar em loop.

## Entrega e aceitação {#delivery-and-acceptance}

Implemente em etapas testáveis de forma independente: broker somente leitura com escopo definido e propagação de identidade principal; conexão com provedor e observação retomável; artefatos de rascunho/revisão; execução aprovada e isolada; remediação delimitada. O pipeline atual de administrador não é um atalho para contornar essas etapas.

Antes de habilitar cada etapa, verifique:

1. As fronteiras entre visualizador/operador/agente e a negação entre projetos por meio dos caminhos reais de HTTP, WebSocket, CLI e broker.
2. Revogação no meio da execução, rebaixamento do proprietário, expiração, aprovações obsoletas, repetição (replay) e consumo simultâneo de aprovações.
3. Falha de auditoria/armazenamento antes da mutação, queda de worker, reinicialização de daemon, partição de rede e perda de mensagens de conclusão.
4. Prazos de consulta, consumidores lentos, alta cardinalidade, perda na ingestão e resultados obsoletos/parciais visíveis sob carga.
5. Injeção de prompt em logs/saída de ferramentas, tentativas de exfiltração de segredos e testes de escape de sistema de arquivos/socket/rede.
6. Falhas de cota/autenticação do provedor sem troca silenciosa para uso pago da API, além de reconexão sem efeitos duplicados.

Publique os orçamentos medidos de latência, memória, fila e vazão para o perfil de implantação testado. Metas de disponibilidade ou latência são critérios de aceitação, não garantias inferidas a partir de um diagrama de arquitetura.
