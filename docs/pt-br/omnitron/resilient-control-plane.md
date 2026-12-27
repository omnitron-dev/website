---
id: "pt-br/omnitron/resilient-control-plane"
slug: "/pt-br/docs/omnitron/resilient-control-plane"
title: "Plano de controle resiliente"
description: "Arquitetura-alvo para ambientes, promoção verificada, alocação, recuperação, escalonamento e operações de infraestrutura delegadas."
locale: "pt-br"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Plano de controle resiliente {#resilient-control-plane}

O Omnitron deve transformar a intenção operacional em estado verificado de infraestrutura. Um
desenvolvedor, operador, engenheiro de segurança ou agente escolhe o resultado e suas
restrições permitidas. A plataforma é responsável pelo planejamento, admissão, execução, recuperação e evidências.
Adicionar um botão conveniente em torno de um comando shell não rastreado não satisfaz este contrato.

:::info{title="Status do design — 31 de outubro de 2026"}
Esta é a arquitetura-alvo e o contrato de aceitação da implementação. O
[workspace de topologia](./topology.md) implementa observação, rascunhos portáteis de destino,
validação e aceitação durável. A verificação de releases existente, a propriedade de processos residentes,
a execução via Xec e o monitoramento são bases reutilizáveis.

A alocação automática em toda a frota, as migrações de topologia admitidas, a execução delegada
a agentes e o failover com estado não são implementados por esse workspace. Os modelos e políticas
a seguir especificam o desenvolvimento desses recursos; eles não são novas opções de
configuração que já possam ser habilitadas em `omnitron.config.ts`.
:::

## Um ciclo de vida, responsabilidade explícita {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

O loop de reconciliação é orientado a eventos, com reparo periódico limitado de inventário.
Um evento perdido deve apenas atrasar a convergência, não ocultar desvios permanentemente. Eventos acordam o
controlador; o estado autoritativo e o diário de operações decidem o que ele pode fazer.

Toda mutação segue o mesmo ciclo de vida. Adaptadores de domínio determinam o que significam execução
e verificação. Uma reinicialização de processo, uma promoção do PostgreSQL e uma mudança de rota compartilham
autorização, registro em diário e observabilidade; eles não compartilham um rollback universal fictício.

| Camada | Responsável por | Não deve duplicar |
| --- | --- | --- |
| Kysera | Transações de banco de dados, recursos de consulta e maquinário de migração | Alocação de infraestrutura ou ciclo de vida de nós |
| Titan database | Integração com a aplicação, ciclo de vida do banco de dados, fachada de migração e capacidades do provedor | Um segundo motor de migração |
| Titan core / Netron | Contratos, propagação de principal, transporte, ciclo de vida, diagnósticos e planejamento reutilizável de dependências | Política de projeto/ambiente |
| Titan PM | Processos locais, pools, supervisão, prontidão e fluxos de trabalho no processo | Agendamento de frota ou failover de dados |
| Recurso opcional de fluxo durável | Transições de operação persistidas, reconciliação de efeitos, cancelamento e contratos de compensação | Gerenciamento específico de provedor para SSH, SQL ou contêineres |
| Xec | Execução local/remota, SSH, streaming, scripts e cancelamento | Admissão de implantação ou política de permissões |
| Omnitron | Intenção de ambiente, recursos, alocação, admissão de releases, política de reparo, adaptadores e modelos de leitura do operador | Outro supervisor de processos, pilha SSH ou motor genérico de papéis |
| Prism / Console / CLI | Interação acessível, revisão, progresso e evidências | Decisões independentes de agendamento ou autorização |
| Aplicação | Declarações de carga de trabalho/recursos, prontidão, recuperação de domínio e contratos de compatibilidade | Frameworks privados de implantação ou retentativa |

Mantenha capacidades opcionais importáveis de forma independente. O daemon local básico não deve
exigir um serviço de consenso, SDK de agente, conta na nuvem ou runtime de contêineres.
Capacidades sem suporte são detectáveis e causam uma recusa precisa do plano.

## Auditoria das bases existentes {#audit-of-the-existing-foundations}

Essas constatações determinam a sequência de implementação, em vez de uma plataforma substituta paralela.

| Implementação existente | Reuso | Fronteira a fechar antes da execução autônoma |
| --- | --- | --- |
| Manifestos de release, gates, `verifiedOn`, atestados e checksums de artefatos | Promover artefatos imutáveis verificados | Atestar a combinação completa de alocação/runtime; o atestado atual no nó recusa deliberadamente a cobertura multi-nó que não mediu |
| Proprietário residente e transferência de backend | Manter processos da aplicação ativos enquanto substitui o backend | O isolamento do proprietário local não é evidência de que um servidor remoto perdido parou de gravar |
| Implantação de stack e leases de execução em nó | Serializar efeitos existentes de implantação em host | A identidade legada `project/deployed/app` e a configuração de nó por projeto não conseguem isolar stacks/alocações arbitrárias em um único host |
| Pools do Titan PM | Concorrência local, backoff e saúde | Pools de host não decidem a capacidade da frota nem a alocação por domínio de falha |
| Fluxos de trabalho do Titan PM | Estágios, ordenação de dependências e compensação | O estado de execução fica em memória; não é um diário de recuperação durável |
| Execução de pipeline | Revisões analisadas, saída limitada, cancelamento e relato de execuções interrompidas | Efeitos externos interrompidos não são automaticamente reproduzíveis |
| Armazenamento de estado SQLite e outboxes de telemetria | Durabilidade local e entrega reconhecida de forma independente | Um recibo de telemetria não é um quórum do plano de controle nem prova de recuperação do banco de dados de uma carga de trabalho |
| Lease de cluster e sincronização de configuração | Épocas do PostgreSQL, transferência de liderança de administrador e paradas de stack gerenciada verificadas pelo destinatário, além da recuperação de aplicações retidas | Cada efeito adicional exige admissão pelo proprietário do recurso. A distribuição de configuração e histórico de comandos possui requisitos separados. |
| Papéis existentes e `@omnitron-dev/access` | Hierarquia compartilhada de papéis e correspondência de permissões | Delegação com escopo de recurso, orçamentos ativos e concessões por etapa exigem imposição; nomes de papéis por si só não fornecem isso |

As fronteiras de código-fonte relevantes são `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
e `packages/titan-pm/src/process-workflow.ts`.

O caminho atual de parada remota também precisa de um contrato de ciclo de vida confirmado pelo nó: desconectar
o par do mestre ou limpar seu status local não pode contar como parar processos remotos.
Nenhuma migração automática pode depender desse atalho. Todas as edições de destino aceitas ficam
isoladas da configuração executável até que um caminho de execução satisfaça essas fronteiras.

## Modelo de recursos {#resource-model}

Use um único modelo canônico de ambiente. As stacks existentes tornam-se sua superfície de compatibilidade;
não mantenha um agendador de ambiente desconexo ao lado do gerenciador de stacks.

| Recurso | Identidade estável e significado |
| --- | --- |
| Projeto | Fronteira de propriedade; nomes de exibição podem mudar sem alterar a identidade |
| Ambiente | `dev`, `test`, `stage`, `prod` ou outro nome; política de releases, cotas, vínculos e metas de disponibilidade |
| Carga de trabalho | Aplicação/serviço lógico, referência de artefato, adaptador de runtime, recursos, prontidão e contrato de estado |
| Réplica / alocação | Uma revisão específica de carga de trabalho alocada em uma encarnação de nó com reservas de recursos |
| Nó | Identidade de máquina registrada, encarnação atual, capacidades verificadas e capacidade medida; seu endereço é substituível |
| Pool de nós | Recursos elegíveis, domínios de falha, política de reserva, fronteiras de confiança e orçamento de aquisição |
| Vínculo de serviço | Relação lógica entre consumidor e provedor resolvida para endpoints reais e referências de segredos na execução |
| Recurso de dados | Identidade de armazenamento, propriedade de replicação/backup, evidência de recuperação, RPO e RTO |
| Rota | Relação de tráfego ou publicação, estratégia de atualização e condições de prontidão |
| Operação | Tentativa durável de concretizar um plano revisado, com etapas, recibos e estado de recuperação |

ID de nó, encarnação de nó, ID de carga de trabalho, slot de réplica e PID de processo são distintos.
Reutilizar um endereço IP não deve herdar a autoridade de execução nem a identidade de escritor de um servidor morto.
Um nó substituto registra-se como uma nova encarnação e é verificado antes da admissão.

Os estados desejado, admitido e observado são revisões separadas:

- **Desejado** descreve o alvo aceito por um ator autorizado.
- **Admitido** identifica o plano exato, o conjunto de artefatos, a revisão de política e as reservas
  de recursos autorizados a produzir efeitos.
- **Observado** contém evidências de um proprietário/runtime, seu horário de observação e
  atualidade. Evidência ausente é `unknown`, não zero, saudável ou parado.

Cada recurso tem propriedade explícita de campos. A intenção gerenciada pelo Git não pode ser
reescrita silenciosamente pelo Console ou por um agente. O Console pode propor uma mudança a ela ou operar
campos atribuídos à política de runtime. A admissão resolve conflitos em vez de depender
de qual controlador gravou por último.

## Do notebook à produção {#from-a-laptop-to-production}

O desenvolvimento usa código-fonte local e feedback rápido. Os ambientes de test/stage/prod consomem releases
imutáveis sob a política de ambiente. A promoção para produção referencia a mesma identidade de
artefato verificada, em vez de recompilar a partir da árvore de trabalho atual do desenvolvedor.
Reutilize os contratos existentes de [manifesto e verificação de release](./releases.md).

Um conjunto de artefatos deve identificar revisões de código-fonte, lock de dependências, plataforma/arquitetura,
compatibilidade de runtime, artefatos da aplicação, conjunto de migrações e esquema de configuração.
Segredos permanecem como referências versionadas. Uma rotação de segredo ou alteração de política pode invalidar
um plano pendente sem expor valores em seu resumo criptográfico ou na interface.

Frontends estáticos exigem uma escolha explícita: configuração em tempo de execução com um bundle imutável,
ou variantes compiladas e atestadas separadamente dentro de um único manifesto de release. Um bundle de teste
com endpoints embutidos não pode ser declarado idêntico byte a byte a um bundle de produção diferente.
Compilações multiarquitetura mantêm da mesma forma checksums distintos na mesma release.

A promoção avança por gates específicos de cada ambiente: verificação de artefatos, capacidade,
compatibilidade de dados, prontidão de candidatos, smoke tests e verificações de tráfego. Um resultado de
um único nó não pode atestar todas as réplicas. Persista as medições exatas e as condições de atualidade
usadas para admitir o próximo ambiente.

Execute migrações de esquema uma única vez sob o contrato existente de coordenação Titan database/Kysera,
e não uma vez por réplica. Prefira alterações do tipo expand/contract que permitam a sobreposição de revisões
antigas e novas da aplicação. Um rollback de release deve avaliar explicitamente a compatibilidade de esquema e
dados; alterar um symlink da aplicação não pode desfazer uma migração irreversível.

## Posicionamento e capacidade de reserva {#placement-and-reserve-capacity}

Separe viabilidade de classificação. Uma máquina com carga baixa, mas incompatível, não é candidata. Essa distinção também aparece no [modelo de agendamento do Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): trabalho lógico e alocações de nó são separados, restrições de candidatura precedem a pontuação e planos concorrentes exigem verificações de conflito na admissão.

As verificações de viabilidade incluem:

- Permissões de ambiente/pool, identidade e encarnação do nó, estado de manutenção/quarentena.
- SO, arquitetura, versão de runtime e recursos necessários de execução/armazenamento/rede.
- CPU, memória, disco, E/S e outros recursos declarados, incluindo reservas pendentes.
- Alcançabilidade dos serviços necessários, localidade de dados e restrições de anexação de armazenamento.
- Distribuição entre domínios de falha, antiafinidade, colocalização obrigatória, portas e orçamento de disponibilidade.
- Evidências suficientemente recentes de capacidade e integridade; medições ausentes não significam ociosidade.

Classifique apenas candidatos viáveis usando uma política versionada e determinística. Considere margem efetiva disponível, pressão de recursos, localidade, distribuição entre domínios de falha, custo esperado de inicialização e custo operacional. Exponha cada componente da pontuação e cada restrição rejeitada no plano. Um critério de desempate estável evita movimentação sem explicação entre nós equivalentes.

A contabilização de recursos deve distinguir reservas gerenciadas de carga não gerenciada. Não subtraia duas vezes a reserva e o uso da mesma carga de trabalho. Reserve margem para o sistema operacional e considere a sobreposição temporária durante uma implantação gradual. Atualize a carga não gerenciada medida e rejeite planos obsoletos antes de confirmar reservas no armazenamento autoritativo.

Uma porcentagem de CPU isolada é insuficiente: 90% em contagens de núcleos diferentes não representam a mesma capacidade, e um serviço limitado por memória não pode ser posicionado apenas porque a CPU está ociosa. Distinga imposição rígida de contabilização informativa. Um nó sem a capacidade necessária de isolamento ou imposição de recursos não pode hospedar uma carga de trabalho cuja política exija essa garantia.

Nós de reserva quente são registrados, autenticados, íntegros, compatíveis e incluídos no inventário antes de um incidente. Máquinas frias ou inalcançáveis não são capacidade utilizável de imediato. A política do pool distingue reserva de emergência da capacidade comum de escalonamento e registra quando a recuperação consome a reserva.

Se nenhum nó preferencial se qualificar, uma política de emergência delimitada pode permitir posicionamento temporário em outro nó elegível com expiração nomeada, teto de recursos e tarefa de remediação. Ela ainda deve satisfazer restrições de segurança, dados e disponibilidade mínima. Nunca remova silenciosamente outro serviço crítico nem ultrapasse sua cota para fazer o plano parecer bem-sucedido.

## Recuperação sem proprietários concorrentes {#recovery-without-competing-owners}

Perda de RPC significa perda de observação. Uma partição de rede pode deixar a aplicação original ainda atendendo usuários ou gravando no banco de dados. Iniciar um escritor único substituto apenas com base nessa evidência não é seguro. O Kubernetes documenta o mesmo risco de identidade ao [forçar a exclusão de uma instância com estado inalcançável](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

A sequência de recuperação é explícita:

1. Detecte uma violação de SLO ou observação obsoleta; classifique como falha de processo, falha de host, falha de dependência, falha do plano de controle ou conectividade desconhecida.
2. Aplique debounce, backoff e um orçamento de falhas compartilhado. Coloque em quarentena uma revisão em falha contínua ou uma dependência com defeito em vez de mover repetidamente cada aplicação dependente.
3. Obtenha a autoridade exigida pelo contrato de estado da carga de trabalho. Isole o escritor anterior (fencing) quando necessário; uma concessão de controlador expirada por si só não prova que o processo ou sua gravação externa foi interrompida.
4. Selecione e reserve atomicamente uma alocação substituta viável.
5. Materialize artefatos e configurações verificados. Recupere ou anexe dados apenas por meio do adaptador proprietário e de sua evidência de recuperação declarada.
6. Inicie e verifique prontidão, identidade, dependências e consistência dos dados.
7. Publique rotas/endpoints, drene o tráfego antigo onde estiver alcançável e confirme a mudança.
8. Registre o resultado observado, libere reservas obsoletas e relate quaisquer recursos retidos ou efeitos não resolvidos. A limpeza é uma ação admitida própria.

Um nó antigo que retorna de uma partição fica em quarentena para reconciliação. Ele não pode reivindicar sua alocação anterior nem sua autoridade de gravação apenas por ter o mesmo endereço. Evite oscilação de retorno automático (failback); mover de um posicionamento de emergência para seu destino final exige outro plano e uma verificação do orçamento de disponibilidade.

### Contratos de estado {#state-contracts}

| Classe de carga de trabalho | Evidência de recuperação exigida |
| --- | --- |
| Manipulador de requisições sem estado | Artefato verificado, réplica pronta, participação no roteamento e comportamento de requisição seguro contra duplicação |
| Worker de fila ou periódico | Titularidade de concessão/reivindicação, semântica de confirmação (acknowledgment) e idempotência ou desduplicação de efeitos |
| Escritor único | Prova de isolamento (fencing) aceita pela autoridade de dados/recurso antes que outro escritor inicie |
| Banco de dados replicado | Mandato/líder confirmado pelo adaptador, posição de replicação, política de quórum e isolamento do primário antigo |
| Serviço restaurado por backup | Backup/checksum verificado, conclusão da restauração, posição de replay e limite explícito de perda de dados aceito |
| Estado local do nó sem fonte de recuperação | Posicionamento bloqueado com motivo preciso de dados ausentes |

RPO e RTO são objetivos declarados, não promessas inferidas a partir da integridade de um contêiner. Meça a recuperação alcançável em relação a eles. PostgreSQL, Redis, armazenamento de objetos e outros serviços com estado mantêm seus próprios protocolos de recuperação. Não substitua esses protocolos por uma cópia genérica de volume nem confunda replicação de monitoramento com replicação de dados da aplicação.

## Escalonamento no nível correto {#scaling-at-the-correct-level}

O Titan PM controla a concorrência local do pool. O Omnitron controla as alocações da frota e a capacidade agregada da carga de trabalho. Cada variável de decisão tem um único proprietário. A política da frota define um orçamento de workers por alocação para que controladores locais e globais independentes não multipliquem as decisões de escala uns dos outros.

Use sinais da carga de trabalho além da pressão de recursos: percentis de latência, idade/profundidade da fila, vazão, saturação do event loop, custo de inicialização e orçamento de erros. As políticas limitam o mínimo e o máximo de réplicas, a taxa de variação, janelas de estabilização, tempo de espera (cooldown) e o custo total de recursos. Uma fila crescente causada por um banco de dados indisponível não deve disparar workers ilimitados.

Métricas desconhecidas ou obsoletas bloqueiam a redução de escala. Aquecimento e prontidão determinam se uma nova réplica está elegível para medição. Múltiplos sinais exigem regras explícitas de combinação. O HPA do Kubernetes fornece uma [referência útil para conservadorismo com métricas ausentes e estabilização](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); o Omnitron deve expor suas próprias entradas e limites de decisão em vez de copiar cegamente uma fórmula percentual.

Separe a escala da carga de trabalho da aquisição de nós. Primeiro use a capacidade registrada adequada; depois consuma as reservas aprovadas. O provisionamento de máquinas específico de provedor é opcional e exige sua própria política de custo, credenciais e domínios de falha. Cargas de trabalho bare-metal, virtuais e baseadas em contêineres continuam expressáveis sem integração obrigatória com nuvem.

## Operações duráveis e disponibilidade do plano de controle {#durable-operations-and-control-plane-availability}

Um diário de operações registra a intenção imutável e cada transição de estado. O registro mínimo inclui IDs de operação/etapa, ator/delegação, IDs de destino e encarnações, geração desejada, digests de artefato e argumentos, revisão de política, reservas de recursos, época de autoridade, prazo, tentativa, efeitos esperados e contrato de recuperação.

Persista admissão, reservas, estado da operação e entrada na caixa de saída de despacho atomicamente. Uma resposta perdida é reconciliada pelo ID da operação. Tentar novamente a entrega de transporte pode repetir uma requisição; o recibo durável do nó torna isso distinguível de um novo efeito. Não prometa execução externa exatamente uma vez: adaptadores devem desduplicar um ID de efeito estável ou determinar seu resultado existente antes de outra tentativa.

Estados úteis de operação são `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` e `needs-intervention`. Um prazo expirado pode produzir `unknown`. O cancelamento é uma solicitação até que o executor confirme o que parou. A compensação é uma operação separada, com seus próprios recibos e falhas; ela não deve ser executada simultaneamente a um efeito não resolvido.

Reutilize e extraia os mecanismos de fluxo de trabalho existentes do Titan para uma facilidade opcional de execução durável à medida que seus contratos de armazenamento e reconciliação forem implementados. Mantenha compatível a fachada atual de PM em processo. Não introduza outro executor de DAG no Omnitron, outro agendador no Console ou uma alegação de fluxo persistente sustentada por um mapa em memória.

O armazenamento de autoridade suporta dois modos explícitos:

| Modo | Garantia e limitação |
| --- | --- |
| Controlador local / único | Transações SQLite e recibos duráveis em uma única autoridade; cargas de trabalho existentes sobrevivem à reinicialização do controlador, mas a perda da máquina de autoridade exige restauração |
| Controlador HA | Um histórico transacional autoritativo, admissão compare-and-swap, épocas monotônicas de isolamento (fencing) e semântica certificada de failover; nenhuma mutação sem autoridade |

O provedor HA pode usar uma implantação PostgreSQL operada de forma independente por meio do banco de dados Titan/Kysera quando sua configuração de replicação e failover atender a esse contrato. Um provedor opcional baseado em consenso consolidado é outra implementação, não uma nova dependência obrigatória. Não construa um segundo algoritmo de consenso simplificado em torno da classe de eleição atual. As capacidades do armazenamento devem ser verificadas, e não inferidas pelo nome do produto. As [garantias documentadas do etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) ilustram por que leituras autoritativas, gravações confirmadas e observações assíncronas são garantias diferentes.

As épocas de execução são verificadas e persistidas pelo proprietário do efeito. Um JWT válido ou a convicção de um controlador de que ele é o líder não é suficiente. Reversão de estado em um nó, restauração do armazenamento de autoridade e novo registro de nó exigem reconciliação explícita de encarnação e época. O armazenamento de controle e seu caminho de bootstrap não podem depender exclusivamente de uma aplicação que o controlador indisponível precise iniciar primeiro.

## Segurança e paridade de agentes {#security-and-agent-parity}

Amplie a estrutura atual de papéis e permissões; não adicione uma lista de permissões exclusiva para agentes. O escopo de recursos abrange organização/projeto, ambiente, carga de trabalho, pool de nós, recurso de dados e operação. As capacidades distinguem leitura, elaboração, admissão, execução, cancelamento, promoção, drenagem, alteração de política e destruição de recursos retidos.

A autoridade efetiva de um agente é a interseção dos direitos atuais de seu proprietário, da delegação, do escopo específico da execução, da expiração, dos orçamentos e da política. A aprovação satisfaz uma condição de aprovação obrigatória; ela não concede uma permissão ausente. Verifique novamente a autoridade na admissão e em cada efeito privilegiado. A revogação impede efeitos futuros e aciona a política de contenção declarada para trabalhos já em execução. Veja [operações delegadas](./agents.md).

O nó se registra com uma identidade de máquina e uma relação de confiança verificada. Vincule a identidade de transporte ao ID do nó remetente; autentique mensagens de eleição e controle; restrinja credenciais de execução de curta duração a público-alvo (audience), recursos, operação e época. Substitua a dependência de declarações anônimas de associação e de segredos de assinatura de nó amplamente reutilizáveis antes da automação de HA.

Planos expõem efeitos e identidades de recursos sem valores secretos. Segredos são resolvidos pelo broker privilegiado na execução e ocultados de logs, recibos e exportações. Uma operação arbitrária de SSH/script carrega a autoridade de SO de sua conta de destino; ela não pode herdar uma permissão restrita de “reparar um serviço” apenas por estar encapsulada em uma chamada de API.

O registro de intenção na auditoria precede os efeitos, e o resultado segue a verificação. Uma cópia pesquisável de auditoria pode ficar temporariamente indisponível se o diário durável de autoridade registrar a operação; a falha do diário autoritativo bloqueia novos efeitos. Exporte a auditoria de segurança para um destino independente sob política de retenção. Uma tabela local apenas de acréscimo (append-only) não é à prova de adulteração contra um administrador do host.

## Interação com o produto {#product-interaction}

A área de trabalho de ambiente do Console deve manter visíveis o escopo, a geração desejada e a integridade atual sem duplicar títulos grandes. Ofereça visualizações de carga de trabalho lógica, posicionamento físico, dependência de dados e rotas sobre o mesmo modelo de recursos. Estilos de linha e evidências do inspetor distinguem relacionamentos declarados, observados e desconhecidos.

Ao selecionar um ambiente, são exibidos seu release verificado, disponibilidade, pressão de capacidade/reserva e operações ativas. Editar uma carga de trabalho abre um inspetor compacto para réplicas, requisitos de recursos, runtime, vínculos e política. Arrastar um posicionamento cria uma proposta em rascunho; apenas um plano revisado e admitido pode executá-lo.

A revisão apresenta os nós escolhidos e rejeitados, deltas de recursos, tráfego afetado, impacto na disponibilidade, requisitos de recuperação de dados e limites de compensação. A execução mostra o progresso real das etapas, carimbos de data/hora e recibos. Trabalhos desconhecidos permanecem visíveis com a próxima ação de diagnóstico segura. Não há porcentagem fictícia para uma operação cuja duração não pode ser estimada.

Use o gerenciamento de foco do Prism/MUI, inspetores responsivos e comandos de teclado. Os mesmos IDs semânticos de operação e erros estruturados orientam o JSON da CLI e as ferramentas de agentes. Visualizações salvas, atalhos de teclado e layout de topologia são preferências do usuário; eles não alteram a infraestrutura. Prefira atualizações incrementais de eventos e leituras de inventário coalescidas em vez de consultar toda a frota separadamente a partir de cada painel.

## Ingresso distribuído e publicação de serviços {#distributed-ingress-and-service-publication}

O modelo oferece suporte a gateways, serviços de origem, workers de proteção e controladores de publicação como cargas de trabalho tipadas comuns e relacionamentos. Separe uma borda de tráfego de uma borda de controle/publicação: um publicador Onionbalance não é um proxy HTTP no caminho da requisição. Seu [design](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) orienta esse limite do adaptador. Defesas de ponto de introdução do Tor e um desafio HTTP de prova de trabalho são mecanismos diferentes, com métricas e políticas diferentes.

Adaptadores de rota declaram verificações seguras de atualização/reversão, propagação e prontidão. Capacidade de reserva e domínios de falha independentes também se aplicam aos workers de proteção. A carga de proteção não deve consumir os últimos recursos do plano de controle nem contornar silenciosamente o isolamento de origem. Cada adaptador opcional informa as capacidades que realmente implementa.

## Portões de entrega {#delivery-gates}

| Estágio | Resultado obrigatório antes da ativação |
| --- | --- |
| Observação e área de trabalho de destino | Evidência qualificada por nó; estados desconhecidos; esquemas fechados; proteção contra edição concorrente; nenhuma mutação implícita de runtime |
| Execução durável | Núcleo de fluxo de trabalho compartilhado, etapas/outbox/recibos persistidos, incerteza explícita, propriedade de efeitos autenticada pelo nó, nomes seguros para alocação e ciclo de vida remoto com escopo definido |
| Posicionamento e reparo sem estado | Reservas, capacidade atualizada, domínios de falha, prontidão/roteamento, execução isolada por cerca, uso limitado de reserva e recuperação após reinicialização |
| Recuperação com estado | Adaptadores por serviço; backups/replicação testados; evidência de RPO/RTO; bloqueio de escritor antigo; recusa quando a evidência é insuficiente |
| Autoridade de HA | Semântica de armazenamento certificada, testes de contenção com múltiplos controladores, épocas duráveis, tratamento de partições e bootstrap/restauração independentes |
| Escalonamento adaptativo e aquisição | Política multissinal estabilizada, coordenação de orçamento local/global, limites de custo, segurança na redução de escala e decisões explicáveis |

Use observação e planos revisados como padrão. Habilite ações automáticas limitadas por ambiente somente depois que o adaptador e a política correspondentes passarem pelo respectivo portão. Uma operação sem suporte permanece como uma recusa explícita de capacidade, não como uma implantação incompleta considerada “bem-sucedida”.

A matriz de verificação deve incluir requisições/respostas perdidas, entrega duplicada, falha antes/depois do commit, substituição de nó no mesmo endereço, partições e líderes obsoletos, dessincronização de relógio, discos cheios, concessões expiradas/revogadas, métricas obsoletas, conflitos de porta, reservas concorrentes, artefatos corrompidos, migrações com falha, manipuladores atrasados, compensação com falha e retorno de um escritor antigo. Exercite os mesmos cenários pela CLI e pelo Console e comprove que aplicações não relacionadas permanecem em execução durante atualizações do plano de controle.

Uma implementação inicial pode ser lançada quando o conjunto de capacidades anunciado é verificado, seus casos sem suporte são explícitos e os procedimentos de recuperação reproduzem a evidência armazenada. Qualidade industrial é a força e a clareza dessas garantias, não a quantidade de controles ou adaptadores expostos de uma só vez.

## Auditoria e design de implantação multiprojetos {#multi-project-deployment-audit-and-design}

O plano de controle usa um registro de projeto para propriedade, uma stack para o ambiente pretendido, um digest de manifesto para o artefato e uma identidade de nó e época de proprietário para execução. Operadores humanos e agentes usam os mesmos métodos autenticados do Netron. Um destino pode hospedar vários projetos. A infraestrutura compartilhada precisa de um proprietário e de consumidores explícitos.

| Limite | Comportamento implementado | Implicação operacional |
| --- | --- | --- |
| Código-fonte e build | Um build enviado fixa as revisões do projeto e do SDK. O controlador agenda projetos distintos em slots limitados. Cada trabalho é dono de seus logs, cancelamento e diretório de build. | Outra equipe pode enviar um build enquanto outro está em execução. Um envio duplicado para o mesmo projeto identifica o trabalho existente. |
| Capacidade do builder | Os trabalhos aguardam em ordem FIFO em um controlador com slots lotados. O registro do trabalho sobrevive à substituição do controlador. | A CLI e o Console expõem resultados em fila, em execução, parado, com falha, interrompido e concluído. Um recibo de conclusão ausente requer inspeção. |
| Transporte de artefatos | Um build no controlador pode publicar seus artefatos verificados em um armazenamento compatível com S3 configurado e registrar o digest do índice. Um pull verifica os arquivos em relação ao índice e admite o manifesto antes de expor o release no catálogo receptor. | Um builder e um controlador de implantação devem ter acesso ao mesmo armazenamento. Um endpoint MinIO de loopback em cada host pode se referir a buckets diferentes. |
| Admissão no destino | A verificação de release e a inicialização da stack compartilham verificações de origem, portão, runtime e posicionamento. Uma aplicação congelada fornece seu próprio SDK. | Teste e produção podem ter posicionamentos diferentes. Diagnostique bytes de release ausentes, entradas de origem divergentes e um runtime incompatível antes de alterar processos. |
| Propriedade de mutação | O controlador obtém concessões de implantação renováveis para os nós afetados. Um comando remoto ambíguo mantém sua cerca de execução mesmo após perda de conexão. | Nós distintos admitem escritores independentes. Mutações nativas em um host compartilhado são atualmente serializadas. Uma implantação imutável pode aguardar um detentor identificado enquanto libera todas as outras concessões de destino. Um tempo limite esgotado requer a observação da operação anterior. |
| Dados e reversão | Somas de verificação de migração, histórico de implantação, evidências de inicialização do runtime e prontidão da aplicação são observações separadas. | Reaplique um artefato verificado anterior somente após conferir sua compatibilidade de dados. Uma migração aditiva pode sobreviver à reversão. Um processo legado sem atestado é exibido como não reportado. |
| Supervisão | Um proprietário residente mantém os processos da aplicação ativos durante uma transferência de backend compatível. A substituição do proprietário tem seu próprio ciclo de vida e verificações de capacidade. | Uma equipe de aplicação pode implantar em um nó compatível enquanto outra equipe qualifica uma atualização de plataforma. A substituição de um proprietário compartilhado exige sua própria janela de manutenção revisada. |

### Isolamento em um host compartilhado {#isolation-on-a-shared-host}

O nó receptor mantém a declaração de infraestrutura, o estado observado e as credenciais de serviço para cada projeto e stack. Os controladores atuais solicitam apenas as credenciais de banco de dados, cache e armazenamento declaradas para a implantação. Uma solicitação de credencial sem escopo é recusada em um nó que hospeda várias alocações. Nomes de contêiner, portas publicadas sobrepostas e uma origem de montagem compartilhada com um usuário com permissão de escrita entram em conflito com outra alocação registrada. Montagens compartilhadas somente leitura continuam utilizáveis. Uma instância de infraestrutura verificada de escopo único herdada na transferência pode continuar atendendo sua stack original.

Um slot de build isola o agendamento, o cancelamento e o diretório de build. O código de projeto registrado ainda é executado com a conta de sistema operacional do builder. Use builders e recursos de teste separados para projetos que não confiam mutuamente entre si. As funções de operador do controlador atualmente abrangem todos os projetos registrados. O provisionamento de nós e a infraestrutura gravável ainda usam uma concessão em nível de host. A recuperação de aplicações retidas em um cluster registrado tem operações assinadas separadas. Seu adaptador de implantação requer isolamento de cerca do destinatário antes que possa admitir um novo release remoto.

### Requisitos para operações independentes em um host compartilhado {#requirements-for-independent-operations-on-a-shared-host}

A concessão exclusiva atual de escrita nativa também protege operações globais do host, como provisionar um serviço de execução ou alterar o ingresso. Reduzi-la com segurança exige que o receptor comprove o conjunto de escrita de cada mutação. Slots de aplicação e credenciais pertencem a um projeto e a uma stack. Uma porta publicada pertence a um endereço e protocolo vinculados. Uma migração de banco de dados pertence a um banco de dados físico e a um namespace de migração. Um serviço de sistema compartilhado ou volume tem um único proprietário declarado. Múltiplos controladores devem adquirir esses recursos em uma ordem determinística e revalidar a propriedade no receptor antes de aplicar uma mutação.

Uma operação de implantação deve reter seu principal iniciador autenticado, projeto e stack, manifesto imutável e seleção anterior, época observada do proprietário, conjunto de recursos e recibos por fase. A recuperação observa primeiro cada efeito concluído. Um worker pode tentar novamente uma leitura ou um upload endereçado por conteúdo. Repetir uma migração incerta, parada de processo ou troca de tráfego requer reconciliação com o serviço proprietário. Os clientes podem se reconectar com segurança ao mesmo ID de operação.

O build atual é executado no controlador ou em um builder de CI nativo explicitamente configurado. Rotear um build automaticamente para um worker Linux registrado requer um ambiente de build declarado, política de confiança, limites de recursos e uma revisão de código-fonte portável. Máquinas de desenvolvimento podem ser a única fonte de um commit privado. Um worker deve verificar a revisão Git fornecida e o lock do registro antes de executar o código do projeto em seu ambiente de build. Credenciais de aplicação em uso devem permanecer fora desse ambiente.

### Cenários de aceitação {#acceptance-scenarios}

* Envie dois projetos, cancele um terceiro trabalho na fila e observe o progresso independente e os estados de saída na CLI e no Console.
* Substitua o controlador depois que um manifesto final tiver sido gravado e antes que o resultado de um trabalho seja entregue. Recupere o resultado a partir do manifesto. Se o manifesto estiver ausente, exponha a interrupção.
* Tente uma segunda escrita em um destino ocupado. Informe o detentor e o escopo sem emitir outra mutação. Uma implantação em um destino disjunto pode prosseguir.
* Derrube o link RPC após uma requisição que altera estado e antes de sua resposta. Mantenha a cerca, reconecte e inspecione o efeito registrado antes de continuar.
* Exercite transições de avanço e retorno no executável Node e ABI reais. Verifique o artefato admitido, a prontidão da aplicação, o registro de migrações do banco de dados e o tráfego restaurado de forma independente.
