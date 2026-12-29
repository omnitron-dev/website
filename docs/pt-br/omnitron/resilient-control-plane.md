---
id: "pt-br/omnitron/resilient-control-plane"
slug: "/pt-br/docs/omnitron/resilient-control-plane"
title: "Plano de controle resiliente"
description: "Arquitetura-alvo para ambientes, promoção verificada, posicionamento, recuperação, escalabilidade e operações delegadas de infraestrutura."
locale: "pt-br"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Plano de controle resiliente {#resilient-control-plane}

O Omnitron deve transformar intenção operacional em estado de infraestrutura verificado.
Um desenvolvedor, operador, engenheiro de segurança ou agente escolhe o resultado e
suas restrições permitidas. A plataforma assume planejamento, admissão, execução,
recuperação e evidências. Adicionar um botão conveniente em torno de um comando de
shell não rastreado não atende a este contrato.

:::info{title="Status do design — 31 de outubro de 2026"}
Esta é a arquitetura-alvo e o contrato de aceitação da implementação. O
[workspace de topologia](./topology.md) implementa observação, rascunhos portáteis
de alvo, validação e aceitação durável. A verificação de releases existente, a
propriedade de processos residentes, a execução com Xec e o monitoramento são bases
reutilizáveis.

O posicionamento automático em toda a frota, as migrações de topologia admitidas, a
execução delegada por agentes e o failover com estado não são implementados por esse
workspace. Os modelos e políticas a seguir especificam o desenvolvimento desses
recursos; eles não são novas opções de configuração que já possam ser habilitadas em
`omnitron.config.ts`.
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

O loop de reconciliação é orientado a eventos, com reparo periódico limitado de
inventário. Um evento perdido deve atrasar a convergência, não ocultar desvios
permanentemente. Os eventos despertam o controlador; o estado autoritativo e o diário
de operações decidem o que ele pode fazer.

Toda mutação percorre um único ciclo de vida, no qual cada adaptador de domínio define
o que execução e verificação significam. Um reinício de processo, uma promoção de
PostgreSQL e uma mudança de rota compartilham autorização, registro em diário e
observabilidade; essas operações não compartilham uma reversão universal fictícia.

| Camada | Responsabilidades | Não deve duplicar |
| --- | --- | --- |
| Kysera | Transações de banco de dados, recursos de consulta e mecanismo de migrações | Posicionamento de infraestrutura ou ciclo de vida de nós |
| Titan database | Integração com a aplicação, ciclo de vida de banco de dados, fachada de migrações e capacidades de provedores | Um segundo motor de migrações |
| Titan core / Netron | Contratos, propagação de principal, transporte, ciclo de vida, diagnósticos e planejamento reutilizável de dependências | Política de projeto/ambiente |
| Titan PM | Processos locais, pools, supervisão, prontidão e workflows em processo | Agendamento de frota ou failover de dados |
| Recurso opcional de workflows duráveis | Transições persistidas de operação, reconciliação de efeitos, contratos de cancelamento e compensação | Gerenciamento específico de provedor para SSH, SQL ou contêineres |
| Xec | Execução local/remota, SSH, streaming, scripts e cancelamento | Admissão de implantação ou política de permissões |
| Omnitron | Intenção de ambiente, recursos, posicionamento, admissão de releases, política de reparo, adaptadores e modelos de leitura para operadores | Outro supervisor de processos, pilha SSH ou motor genérico de papéis |
| Prism / Console / CLI | Interação acessível, revisão, progresso e evidências | Decisões independentes de agendamento ou autorização |
| Aplicação | Declarações de workload/recurso, prontidão, recuperação de domínio e contratos de compatibilidade | Frameworks privados de implantação ou nova tentativa |

Mantenha as capacidades opcionais importáveis de forma independente. O daemon local
básico não deve exigir um serviço de consenso, SDK de agentes, conta em nuvem ou
runtime de contêineres. Capacidades sem suporte são descobríveis e causam uma recusa
precisa do plano.

## Auditoria das bases existentes {#audit-of-the-existing-foundations}

Essas constatações determinam a sequência de implementação, em vez de criar uma
plataforma substituta em paralelo.

| Implementação existente | Reutilização | Limite a fechar antes da execução autônoma |
| --- | --- | --- |
| Manifestos de release, portões, `verifiedOn`, atestações e somas de verificação de artefatos | Promover artefatos imutáveis verificados | Atestar a combinação completa de posicionamento/runtime; a atestação atual no nó recusa deliberadamente cobertura multinó que não mediu |
| Proprietário residente e transferência do backend | Manter processos da aplicação ativos ao substituir o backend | O isolamento (fencing) do proprietário local não comprova que um servidor remoto perdido parou de gravar |
| Implantação de stacks e concessões (leases) de execução em nó | Serializar os efeitos existentes de implantação no host | A identidade legada `project/deployed/app` e a configuração de nó por projeto não conseguem isolar stacks/alocações arbitrárias em um único host |
| Pools do Titan PM | Concorrência local, backoff e integridade | Os pools do host não decidem a capacidade da frota nem o posicionamento por domínio de falha |
| Workflows do Titan PM | Estágios, ordenação de dependências e compensação | O estado de execução fica em memória; não é um diário durável de recuperação |
| Execução de pipelines | Revisões avaliadas, saída limitada, cancelamento e relato de execuções interrompidas | Efeitos externos interrompidos não são automaticamente reproduzíveis |
| Armazenamento de estado SQLite e outboxes de telemetria | Durabilidade local e entrega confirmada de forma independente | Um recibo de telemetria não é um quórum do plano de controle nem prova de recuperação do banco de dados de um workload |
| Concessão (lease) de cluster e sincronização de configuração | Épocas do PostgreSQL, transferência de liderança administrativa e paradas gerenciadas de stacks verificadas pelo destinatário, além da recuperação de aplicações mantidas | Cada efeito adicional exige admissão pelo proprietário do recurso. A distribuição de configuração e o histórico de comandos têm requisitos separados. |
| Papéis existentes e `@omnitron-dev/access` | Hierarquia compartilhada de papéis e correspondência de permissões | Delegação com escopo de recurso, orçamentos ativos e permissões por etapa precisam de aplicação efetiva; nomes de papéis, por si só, não os garantem |

Os limites de código-fonte relevantes são `project/topology-control.ts`,
`project/topology-state.ts`, `project/stack-placement.ts`, `release/manifest.ts`,
`services/node-deploy-lease.ts`, `project/node-app-config.ts`,
`cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts` e
`packages/titan-pm/src/process-workflow.ts`.

Contratos assinados, isolados por concessão (lease) e confirmados pelo nó para
`stack.stop` e `stack.resume-installed` já estão implementados para nós cadastrados
(desconectar um par ou limpar o status local nunca equivale a interromper processos
remotos). Alocações legadas sem vínculo e mutações adicionais do plano de controle
(novas implantações, provisionamento e failover com estado) ainda exigem seus
próprios portões de admissão. Todas as edições aceitas de alvo permanecem isoladas
da configuração executável até que um caminho de execução atenda a esses limites.

## Modelo de recursos {#resource-model}

Use um único modelo canônico de ambiente. As stacks existentes tornam-se sua
superfície de compatibilidade; não mantenha um agendador de ambientes não
relacionado ao lado do gerenciador de stacks.

| Recurso | Identidade estável e significado |
| --- | --- |
| Projeto | Limite de propriedade; nomes de exibição podem mudar sem alterar a identidade |
| Ambiente | `dev`, `test`, `stage`, `prod` ou outro nome; política de release, cotas, vínculos e metas de disponibilidade |
| Workload | Aplicação/serviço lógico, referência de artefato, adaptador de runtime, recursos, prontidão e contrato de estado |
| Réplica / alocação | Uma revisão específica de workload posicionada em uma encarnação de nó com reservas de recursos |
| Nó | Identidade registrada da máquina, encarnação atual, capacidades verificadas e capacidade medida; seu endereço é substituível |
| Pool de nós | Recursos elegíveis, domínios de falha, política de reserva, limites de confiança e orçamento de aquisição |
| Vínculo de serviço | Uma relação lógica consumidor/provedor resolvida em endpoints reais e referências de segredos na execução |
| Recurso de dados | Identidade de armazenamento, propriedade de replicação/backup, evidências de recuperação, RPO e RTO |
| Rota | Relação de tráfego ou publicação, estratégia de atualização e condições de prontidão |
| Operação | Tentativa durável de concretizar um plano revisado, com etapas, recibos e estado de recuperação |

ID do nó, encarnação do nó, ID do workload, slot de réplica e PID do processo são
distintos. A reutilização de um endereço IP não deve herdar a autoridade de execução
nem a identidade de gravação de um servidor inativo. Um nó substituto se cadastra
como uma nova encarnação e é verificado antes da admissão.

Os estados desejado, admitido e observado são revisões separadas:

- **Desejado** descreve o alvo aceito por um ator autorizado.
- **Admitido** identifica o plano exato, o conjunto de artefatos, a revisão de
  política e as reservas de recursos autorizados a produzir efeitos.
- **Observado** contém evidências de um proprietário/runtime, seu horário de
  observação e sua atualidade. Evidência ausente é `unknown`, não zero, saudável ou
  parado.

Cada recurso tem propriedade explícita sobre seus campos. A intenção gerenciada no
Git não pode ser reescrita silenciosamente pelo Console nem por um agente. O Console
pode propor uma mudança nessa intenção ou operar campos atribuídos à política de
runtime. A admissão resolve conflitos em vez de depender de qual controlador gravou
por último.

## Do notebook à produção {#from-a-laptop-to-production}

O desenvolvimento usa código-fonte local e feedback rápido. Ambientes de
test/stage/prod consomem releases imutáveis sob a política do ambiente. A promoção
para produção referencia a mesma identidade verificada de artefato, em vez de
recompilar a partir da árvore de trabalho atual do desenvolvedor. Reutilize os
contratos existentes de [manifesto e verificação de release](./releases.md).

Um conjunto de artefatos deve identificar revisões de código-fonte, lock de
dependências, plataforma/arquitetura, compatibilidade de runtime, artefatos da
aplicação, conjunto de migrações e esquema de configuração. Segredos permanecem como
referências versionadas. Uma rotação de segredo ou alteração de política pode
invalidar um plano pendente sem expor valores no resumo criptográfico (digest) ou na
interface (UI).

Frontends estáticos exigem uma escolha explícita: configuração em tempo de execução
com um único pacote (bundle) imutável ou variantes compiladas e atestadas
separadamente dentro de um mesmo manifesto de release. Não se pode alegar que um
pacote de teste com endpoints embutidos seja idêntico byte a byte a um pacote
diferente de produção. Compilações multiarquitetura mantêm, de forma semelhante,
somas de verificação distintas na mesma release.

A promoção avança por portões específicos de cada ambiente: verificação de artefatos,
capacidade, compatibilidade de dados, prontidão da versão candidata, testes de fumaça
(smoke tests) e verificações de tráfego. Um resultado de um único nó não pode
atestar todas as réplicas. Persista as medições exatas e as condições de atualidade
usadas para admitir o próximo ambiente.

Execute migrações de esquema uma única vez sob o contrato existente de coordenação
do Titan database/Kysera, e não uma vez por réplica. Prefira alterações no padrão
expand/contract que permitam a sobreposição entre revisões antigas e novas da
aplicação. Uma reversão (rollback) de release deve avaliar explicitamente a
compatibilidade de esquema e dados; alterar um link simbólico da aplicação não
desfaz uma migração irreversível.

## Posicionamento e capacidade de reserva {#placement-and-reserve-capacity}

Separe a viabilidade do ranqueamento. Uma máquina com pouca carga, mas incompatível, não é candidata. Essa distinção também aparece no [modelo de agendamento do Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): o trabalho lógico e as alocações de nós são separados, as restrições dos candidatos precedem a pontuação e planos concorrentes exigem verificações de conflito na admissão.

As verificações de viabilidade incluem:

- Permissões de ambiente/pool, identidade e encarnação do nó, estado de manutenção/quarentena.
- Sistema operacional, arquitetura, versão de runtime e capacidades obrigatórias de execução/armazenamento/rede.
- CPU, memória, disco, E/S e outros recursos declarados, incluindo reservas pendentes.
- Acessibilidade dos serviços necessários, localidade de dados e restrições de conexão de armazenamento.
- Distribuição entre domínios de falha, antiafinidade, colocalização obrigatória, portas e orçamento de disponibilidade.
- Evidências suficientemente recentes de capacidade e integridade; medições ausentes não significam ociosidade.

Ranqueie apenas candidatos viáveis usando uma política versionada e determinística. Considere a margem efetiva, a pressão, a localidade, a distribuição entre domínios de falha, o custo esperado de inicialização e o custo operacional. Exponha cada componente de pontuação e cada restrição rejeitada no plano. O desempate estável evita movimentações inexplicáveis entre nós equivalentes.

A contabilização de recursos deve distinguir reservas gerenciadas de carga não gerenciada. Não subtraia a reserva e o uso da mesma carga de trabalho duas vezes. Reserve margem para o sistema operacional e considere a sobreposição temporária durante o rollout. Atualize a carga não gerenciada medida e rejeite planos desatualizados antes de confirmar as reservas no armazenamento autoritativo.

Uma porcentagem de CPU isolada é insuficiente: 90% em contagens de núcleos diferentes não representam a mesma capacidade, e um serviço limitado por memória não pode ser posicionado só porque a CPU está ociosa. Distinga a imposição rígida da contabilização consultiva. Um nó sem a capacidade necessária de isolamento ou imposição de recursos não pode hospedar uma carga de trabalho cuja política exija essa garantia.

Nós de reserva quente são cadastrados, autenticados, saudáveis, compatíveis e incluídos no inventário antes de um incidente. Máquinas desligadas ou inacessíveis não representam capacidade utilizável imediatamente. A política do pool distingue reserva de emergência de capacidade comum de escalonamento e registra quando a recuperação consome a reserva.

Se nenhum nó preferencial se qualificar, uma política de emergência limitada pode permitir posicionamento temporário em outro nó elegível com expiração nomeada, teto de recursos e tarefa de remediação. Ela ainda deve satisfazer as restrições de segurança, dados e disponibilidade mínima. Nunca desaloque silenciosamente outro serviço crítico nem exceda sua cota para fazer o plano parecer bem-sucedido.

## Recuperação sem proprietários concorrentes {#recovery-without-competing-owners}

A perda de RPC significa perda de observação. Uma partição de rede pode deixar a aplicação original atendendo usuários ou gravando no banco de dados. Iniciar um gravador único substituto apenas com base nessa evidência não é seguro. O Kubernetes documenta o mesmo risco de identidade ao [excluir à força uma instância com estado inacessível](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

A sequência de recuperação é explícita:

1. Detecte um SLO violado ou uma observação desatualizada; classifique falha de processo, falha de host, falha de dependência, falha do plano de controle ou conectividade desconhecida.
2. Aplique debounce, backoff e um orçamento de falhas compartilhado. Coloque em quarentena uma revisão em falha contínua ou uma dependência com falha, em vez de mover repetidamente todas as aplicações dependentes.
3. Obtenha a autoridade exigida pelo contrato de estado da carga de trabalho. Isole (fencing) o gravador anterior quando necessário; apenas a expiração de um lease do controlador não prova que seu processo ou gravação externa parou.
4. Selecione e reserve atomicamente uma alocação substituta viável.
5. Materialize artefatos e configurações verificados. Recupere/conecte dados somente por meio do adaptador responsável e das evidências de recuperação declaradas por ele.
6. Inicie e verifique prontidão, identidade, dependências e consistência dos dados.
7. Publique rotas/endpoints, drene o tráfego antigo onde estiver acessível e confirme a alteração.
8. Registre o resultado observado, libere reservas obsoletas e informe quaisquer recursos retidos ou efeitos não resolvidos. A limpeza é uma ação admitida por si só.

Um nó antigo que retorna de uma partição é colocado em quarentena para reconciliação. Ele não pode retomar sua antiga alocação nem a autoridade de gravação apenas por ter o mesmo endereço. Evite oscilação de failback automático; mover de um posicionamento de emergência para seu destino final exige outro plano e uma verificação do orçamento de disponibilidade.

### Contratos de estado {#state-contracts}

| Classe da carga de trabalho | Evidência de recuperação necessária |
| --- | --- |
| Manipulador de requisições sem estado | Artefato verificado, réplica pronta, participação no roteamento e comportamento de requisição seguro contra duplicatas |
| Worker de fila/periódico | Propriedade de lease/claim, semântica de confirmação e idempotência ou deduplicação de efeitos |
| Gravador único | Prova de fencing aceita pela autoridade de dados/recursos antes que outro gravador inicie |
| Banco de dados replicado | Termo/líder confirmado pelo adaptador, posição de replicação, política de quórum e fencing do primário antigo |
| Serviço restaurado por backup | Backup/checksum verificado, conclusão da restauração, posição de replay e limite explícito de perda de dados aceito |
| Estado local ao nó sem fonte de recuperação | Posicionamento bloqueado com um motivo preciso de dados ausentes |

RPO e RTO são objetivos declarados, não promessas inferidas a partir da integridade de um contêiner. Meça a recuperação alcançável em relação a eles. PostgreSQL, Redis, armazenamento de objetos e outros serviços com estado mantêm seus próprios protocolos de recuperação. Não substitua esses protocolos por uma cópia genérica de volume nem confunda replicação de monitoramento com replicação de dados da aplicação.

## Escalonamento no nível correto {#scaling-at-the-correct-level}

O Titan PM controla a concorrência local do pool. O Omnitron controla as alocações da frota e a capacidade agregada da carga de trabalho. Cada variável de decisão tem um único responsável. A política da frota define um orçamento de workers por alocação para que controladores locais e globais independentes não multipliquem as decisões de escalonamento uns dos outros.

Use sinais da carga de trabalho além da pressão de recursos: percentis de latência, idade/profundidade da fila, taxa de transferência, saturação do event loop, custo de inicialização e orçamento de erros. As políticas limitam o mínimo e o máximo de réplicas, a taxa de variação, as janelas de estabilização, o cooldown e o custo total de recursos. Uma fila crescente causada por um banco de dados indisponível não deve disparar workers ilimitados.

Métricas desconhecidas ou desatualizadas bloqueiam a redução de escala. O aquecimento e a prontidão determinam se uma nova réplica está elegível para medição. Múltiplos sinais exigem regras explícitas de combinação. O Kubernetes HPA oferece uma [referência útil para conservadorismo com métricas ausentes e estabilização](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); o Omnitron deve expor suas próprias entradas de decisão e limites em vez de copiar cegamente uma fórmula percentual.

Separe o escalonamento da carga de trabalho da aquisição de nós. Primeiro use a capacidade registrada adequada; depois consuma as reservas aprovadas. O provisionamento de máquinas específico de provedor é opcional e exige sua própria política de custo, credenciais e domínios de falha. Cargas de trabalho bare-metal, virtuais e baseadas em contêineres continuam expressáveis sem integração obrigatória com a nuvem.

## Operações duráveis e disponibilidade do plano de controle {#durable-operations-and-control-plane-availability}

Um diário de operações registra a intenção imutável e cada transição de estado. O registro mínimo inclui IDs de operação/etapa, ator/delegação, IDs e encarnações dos alvos, geração desejada, digests de artefato e argumentos, revisão da política, reservas de recursos, época de autoridade, prazo, tentativa, efeitos esperados e contrato de recuperação.

Persista atomicamente a admissão, as reservas, o estado da operação e a entrada da outbox de despacho. Uma resposta perdida é reconciliada pelo ID da operação. Tentar novamente a entrega de transporte pode repetir uma requisição; o recibo durável do nó torna isso distinguível de um novo efeito. Não prometa execução externa exatamente uma vez: os adaptadores devem deduplicar um ID de efeito estável ou determinar seu resultado existente antes de outra tentativa.

Estados de operação úteis são `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` e `needs-intervention`. Um prazo expirado pode produzir `unknown`. O cancelamento é uma solicitação até que o executor confirme o que foi interrompido. A compensação é uma operação separada com seus próprios recibos e falhas; ela não deve ser executada simultaneamente a um efeito não resolvido.

Reutilize e extraia os mecanismos existentes de workflow do Titan para uma camada opcional de execução durável à medida que seus contratos de armazenamento/reconciliação forem implementados. Mantenha compatível a fachada PM em processo existente. Não introduza outro executor de DAG no Omnitron, outro agendador no Console nem uma alegação de workflow persistente respaldada por um mapa em memória.

O armazenamento de autoridade oferece suporte a dois modos explícitos:

| Modo | Garantia e limitação |
| --- | --- |
| Controlador local / único | Transações SQLite e recibos duráveis em uma única autoridade; cargas de trabalho existentes sobrevivem à reinicialização do controlador, mas a perda da máquina de autoridade exige restauração |
| Controlador HA | Um histórico transacional autoritativo, admissão compare-and-swap, épocas monotônicas de fencing e semântica certificada de failover; nenhuma mutação sem autoridade |

O provedor HA pode usar uma implantação PostgreSQL operada de forma independente por meio do banco de dados do Titan/Kysera quando sua configuração de replicação/failover atender a esse contrato. Um provedor opcional baseado em consenso consolidado é outra implementação, não uma nova dependência obrigatória. Não crie um segundo algoritmo de consenso simplificado em torno da classe de eleição atual. As capacidades do armazenamento devem ser verificadas, não inferidas a partir do nome do produto. As [garantias documentadas do etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) ilustram por que leituras autoritativas, gravações confirmadas e watches assíncronos são garantias diferentes.

As épocas de execução são verificadas e persistidas pelo responsável pelo efeito. Um JWT válido ou a crença de um controlador de que ele é o líder não bastam. O rollback de estado em um nó, a restauração do armazenamento de autoridade e o recadastro de um nó exigem reconciliação explícita de encarnação/época. O armazenamento de controle e seu caminho de bootstrap não podem depender exclusivamente de uma aplicação que o controlador indisponível precisaria iniciar primeiro.

## Segurança e paridade de agentes {#security-and-agent-parity}

Amplie o modelo existente de papéis/permissões; não adicione uma lista de permissões exclusiva para agentes. O escopo de recursos abrange organização/projeto, ambiente, carga de trabalho, pool de nós, recurso de dados e operação. As capacidades distinguem ler, projetar, admitir, executar, cancelar, promover, drenar, alterar políticas e destruir recursos retidos.

A autoridade efetiva de um agente é a interseção entre os direitos atuais do seu proprietário, a delegação, o escopo específico da execução, a expiração, os orçamentos e a política. A aprovação satisfaz uma condição de aprovação obrigatória; ela não concede uma permissão ausente. Reverifique a autoridade na admissão e em cada efeito privilegiado. A revogação impede efeitos futuros e invoca a política de contenção declarada para o trabalho já em execução. Consulte [operações delegadas](./agents.md).

O nó se cadastra com uma identidade de máquina e uma relação de confiança verificada. Vincule a identidade de transporte ao ID do nó remetente; autentique mensagens de eleição/controle; restrinja credenciais de execução de curta duração ao público-alvo, aos recursos, à operação e à época. Substitua a dependência de declarações anônimas de participação e segredos de assinatura de nó amplamente reutilizáveis antes da automação HA.

Os planos expõem efeitos e identidades de recursos sem valores secretos. Os segredos são resolvidos pelo broker privilegiado no momento da execução e ocultados de logs, recibos e exportações. Uma operação arbitrária de SSH/script carrega a autoridade de sistema operacional de sua conta de destino; ela não pode herdar uma permissão restrita de “reparar um serviço” apenas por estar encapsulada em uma chamada de API.

A auditoria de intenção precede os efeitos e a de resultado segue a verificação. Uma cópia pesquisável de auditoria pode ficar temporariamente indisponível se o diário durável de autoridade registrar a operação; a falha do diário autoritativo bloqueia novos efeitos. Exporte a auditoria de segurança para um destino independente sob política de retenção. Uma tabela local append-only não é à prova de adulteração contra um administrador do host.

## Interação com o produto {#product-interaction}

O espaço de trabalho de ambientes do Console deve manter o escopo, a geração desejada e a
saúde atual visíveis sem duplicar títulos grandes. Ofereça visualizações de carga de trabalho
lógica, posicionamento físico, dependências de dados e rotas sobre o mesmo modelo de recursos.
Estilos de linha e evidências do inspetor distinguem relacionamentos declarados, observados e
desconhecidos.

Selecionar um ambiente exibe sua release verificada, disponibilidade, pressão de
capacidade/reserva e operações ativas. Editar uma carga de trabalho abre um inspetor compacto para
réplicas, requisitos de recursos, runtime, vínculos (bindings) e política. Arrastar um posicionamento
cria uma proposta de rascunho; somente um plano revisado e admitido pode executá-la.

A revisão apresenta nós escolhidos e rejeitados, deltas de recursos, tráfego afetado,
impacto na disponibilidade, requisitos de recuperação de dados e limites de compensação. A execução
mostra o progresso real das etapas, registros de data e hora e recibos. O trabalho desconhecido permanece visível com
a próxima ação segura de diagnóstico. Não há porcentagem fictícia para uma operação cuja
duração não pode ser estimada.

Use o gerenciamento de foco do Prism/MUI, inspetores responsivos e comandos de teclado. Os mesmos
IDs de operação semânticos e erros estruturados conduzem o JSON da CLI e as ferramentas de agente. Visualizações
salvas, atalhos de teclado e layout de topologia são preferências do usuário; eles não alteram a
infraestrutura. Prefira atualizações incrementais por eventos e leituras agrupadas de inventário em vez de
consultar repetidamente toda a frota separadamente a partir de cada painel.

## Ingress distribuído e publicação de serviços {#distributed-ingress-and-service-publication}

O modelo oferece suporte a gateways, serviços de origem, workers de proteção e controladores
de publicação como cargas de trabalho e relacionamentos tipados comuns. Separe uma borda de tráfego
de uma borda de controle/publicação: um publicador Onionbalance não é um proxy HTTP no
caminho da requisição. Seu [design](https://tpo.pages.torproject.net/onion-services/onionbalance/design/)
orienta essa fronteira do adaptador. As defesas de pontos de introdução do Tor e um desafio HTTP de prova de trabalho
(proof-of-work) são mecanismos distintos, com métricas e políticas diferentes.

Adaptadores de rota declaram verificações seguras de atualização/reversão, propagação e prontidão. Capacidade
de reserva e domínios de falha independentes também se aplicam aos workers de proteção. A carga de proteção
não deve consumir os últimos recursos do plano de controle nem contornar silenciosamente o isolamento da
origem. Cada adaptador opcional informa as capacidades que de fato implementa.

## Gates de entrega {#delivery-gates}

| Etapa | Resultado exigido antes da habilitação |
| --- | --- |
| Observação e espaço de trabalho de destino | Evidência qualificada por nó; estados desconhecidos; esquemas fechados; proteção contra edição concorrente; nenhuma alteração implícita de runtime |
| Execução durável | Kernel de fluxo de trabalho compartilhado, etapas/outbox/recibos persistidos, incerteza explícita, propriedade de efeito autenticada pelo nó, nomes seguros para alocação e ciclo de vida remoto com escopo |
| Posicionamento sem estado e reparo | Reservas, capacidade atualizada, domínios de falha, prontidão/roteamento, execução protegida por fencing, uso limitado de reserva e recuperação após reinicialização |
| Recuperação com estado | Adaptadores por serviço; backups/replicação testados; evidência de RPO/RTO; fencing contra escritor antigo; recusa quando a evidência for insuficiente |
| Autoridade de HA | Semântica de armazenamento certificada, testes de contenção entre múltiplos controladores, épocas duráveis, tratamento de partição e bootstrap/restauração independentes |
| Escalonamento e aquisição adaptativos | Política estabilizada de múltiplos sinais, coordenação de orçamento local/global, limites de custo, segurança na redução de escala e decisões explicáveis |

Mantenha por padrão o modo de observação e planos revisados. Habilite ações automáticas limitadas por
ambiente somente depois que o adaptador e a política correspondentes passarem pelo respectivo gate. Uma
operação sem suporte permanece uma recusa explícita de capacidade, não uma implantação
“bem-sucedida” incompleta.

A matriz de verificação deve incluir requisições/respostas perdidas, entrega duplicada,
falha abrupta antes/depois do commit, substituição de nó no mesmo endereço, partições e líderes
obsoletos, dessincronização de relógio (clock skew), discos cheios, concessões expiradas/revogadas, métricas desatualizadas, conflitos de porta,
reservas concorrentes, artefatos inválidos, migrações com falha, handlers tardios, compensação
com falha e retorno de um escritor antigo. Exercite os mesmos cenários pela CLI e pelo
Console e comprove que aplicações não relacionadas permanecem em execução durante atualizações do plano de controle.

Uma implementação inicial está pronta para lançamento quando o conjunto de capacidades anunciado estiver verificado,
os casos sem suporte forem explícitos e os procedimentos de recuperação reproduzirem as evidências
armazenadas. A qualidade industrial está na solidez e na clareza dessas garantias, não na
quantidade de controles ou adaptadores expostos de uma só vez.

## Auditoria e design de implantação multiprojeto {#multi-project-deployment-audit-and-design}

O plano de controle usa um registro de projeto para propriedade, uma stack para o ambiente pretendido, um digest de manifesto para o artefato e uma identidade de nó e época de proprietário para execução. Operadores humanos e agentes usam os mesmos métodos autenticados do Netron. Um destino pode hospedar vários projetos. A infraestrutura compartilhada precisa de um proprietário e de consumidores explícitos.

| Fronteira | Comportamento implementado | Implicação operacional |
| --- | --- | --- |
| Origem e build | Um build enviado fixa as revisões do projeto e do SDK. O controlador agenda projetos distintos em slots limitados. Cada job possui seus próprios logs, cancelamento e diretório de build. | Outra equipe pode enviar um build enquanto um já está em execução. Um envio duplicado para o mesmo projeto identifica o job existente. |
| Capacidade do builder | Jobs aguardam em ordem FIFO em um controlador com todos os slots ocupados. O registro do job sobrevive à substituição do controlador. | A CLI e o Console expõem os resultados em fila, em execução, parado, com falha, interrompido e concluído. A ausência de um recibo de conclusão exige inspeção. |
| Transporte de artefatos | Um build do controlador pode publicar seus artefatos verificados em um armazenamento compatível com S3 configurado e registrar o digest do índice. Um pull verifica os arquivos em relação ao índice e admite o manifesto antes de expor a release no catálogo receptor. | Um builder e um controlador de implantação devem ter acesso ao mesmo armazenamento. Um endpoint MinIO em loopback em cada host pode se referir a buckets diferentes. |
| Admissão no destino | A verificação de release e a inicialização de stack compartilham verificações de origem, gate, runtime e posicionamento. Uma aplicação congelada fornece seu próprio SDK. | Teste e produção podem ter posicionamentos diferentes. Diagnostique bytes de release ausentes, entradas de origem divergentes e um runtime incompatível antes de alterar processos. |
| Propriedade de mutação | O controlador obtém leases renováveis de implantação para os nós afetados. Um comando remoto ambíguo mantém sua cerca de execução (fence) mesmo após perda de conexão. | Nós distintos admitem escritores independentes. Mutações nativas em um host compartilhado são serializadas atualmente. Uma implantação imutável pode aguardar um detentor identificado enquanto libera todos os demais leases de destino. Um timeout exige a observação da operação anterior. |
| Dados e reversão | Checksums de migração, histórico de implantação, evidência de inicialização do runtime e prontidão da aplicação são observações separadas. | Reaplique um artefato verificado anterior somente depois de verificar sua compatibilidade de dados. Uma migração aditiva pode sobreviver à reversão. Um processo legado sem atestado é exibido como não informado. |
| Supervisão | Um proprietário residente mantém os processos da aplicação ativos durante uma transição (handoff) compatível do backend. A substituição do proprietário tem seu próprio ciclo de vida e verificações de capacidade. | Uma equipe de aplicação pode implantar em um nó compatível enquanto outra equipe qualifica uma atualização da plataforma. A substituição de um proprietário compartilhado exige sua própria janela de manutenção revisada. |

### Isolamento em um host compartilhado {#isolation-on-a-shared-host}

O nó receptor mantém a declaração de infraestrutura, o estado observado e as credenciais de serviço de cada projeto e stack. Os controladores atuais solicitam apenas as credenciais de banco de dados, cache e armazenamento declaradas para a implantação. Uma solicitação de credencial sem escopo é recusada em um nó que hospeda várias alocações. Nomes de contêineres, portas publicadas sobrepostas e uma origem de montagem compartilhada com um usuário com permissão de escrita entram em conflito com outra alocação registrada. Montagens compartilhadas somente leitura continuam utilizáveis. Uma instância de infraestrutura verificada de escopo único herdada durante o handoff pode continuar atendendo sua stack original.

Um slot de build isola o agendamento, o cancelamento e o diretório de build. O código registrado do projeto ainda é executado com a conta de sistema operacional do builder. Use builders e recursos de teste separados para projetos mutuamente não confiáveis. Os papéis de operador do controlador atualmente abrangem os projetos registrados. O provisionamento de nós e a infraestrutura gravável ainda usam um lease no nível do host. A recuperação de aplicações retidas em um cluster vinculado tem operações assinadas separadas. Seu adaptador de implantação exige fencing no destinatário antes de poder admitir uma nova release remota.

### Requisitos para operações independentes em um host compartilhado {#requirements-for-independent-operations-on-a-shared-host}

O lease exclusivo de escrita nativa atual também protege operações globais do host, como provisionar um serviço de execução ou alterar o ingress. Reduzi-lo com segurança exige que o receptor comprove o conjunto de escrita de cada mutação. Slots e credenciais de aplicação pertencem a um projeto e a uma stack. Uma porta publicada pertence a um endereço associado e a um protocolo. Uma migração de banco de dados pertence a um banco de dados físico e a um namespace de migração. Um serviço ou volume compartilhado do sistema tem um único proprietário declarado. Múltiplos controladores devem adquirir esses recursos em uma ordem determinística e revalidar a propriedade no receptor antes de aplicar uma mutação.

Uma operação de implantação deve reter seu principal iniciador autenticado, projeto e stack, manifesto imutável e seleção anterior, época do proprietário observada, conjunto de recursos e recibos por fase. A recuperação primeiro observa cada efeito concluído. Um worker pode tentar novamente uma leitura ou um upload endereçado por conteúdo. Repetir uma migração incerta, uma parada de processo ou uma troca de tráfego exige reconciliação com o serviço proprietário. Os clientes podem se reconectar com segurança ao mesmo ID de operação.

O build atual é executado no controlador ou em um builder nativo de CI configurado explicitamente. Encaminhar um build automaticamente para um worker Linux vinculado exige um ambiente de build declarado, política de confiança, limites de recursos e uma revisão de código-fonte portável. As máquinas de desenvolvimento podem ser a única origem de um commit privado. Um worker deve verificar a revisão Git fornecida e o lock do registro antes de executar código do projeto em seu ambiente de build. Credenciais ativas da aplicação devem permanecer fora desse ambiente.

### Cenários de aceitação {#acceptance-scenarios}

* Envie dois projetos, cancele um terceiro job na fila e observe progresso e estados de saída independentes na CLI e no Console.
* Substitua o controlador depois que um manifesto final for gravado e antes que o resultado do job seja entregue. Recupere o resultado a partir do manifesto. Se o manifesto estiver ausente, sinalize a interrupção.
* Tente uma segunda escrita em um destino ocupado. Informe o detentor e o escopo sem emitir outra mutação. Uma implantação em um destino disjunto pode prosseguir.
* Interrompa o link RPC após uma requisição que altera estado e antes de sua resposta. Mantenha a cerca (fence), reconecte e inspecione o efeito registrado antes de continuar.
* Exercite transições diretas e reversas no executável e na ABI reais do Node. Verifique de forma independente o artefato admitido, a prontidão da aplicação, o registro de migrações do banco de dados e o tráfego restaurado.
