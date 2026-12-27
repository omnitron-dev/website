---
id: "pt-br/omnitron/workflow-runtime"
slug: "/pt-br/docs/omnitron/workflow-runtime"
title: "Runtime de automação — design"
description: "Uma proposta de contrato de execução para automação visual tipada, workflows duráveis, agentes privados e projetos operados de forma independente."
locale: "pt-br"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Um sistema de automação único, da intenção à recuperação {#one-automation-system-from-intent-to-recovery}

:::info{title="Proposta de design — 16 de novembro de 2026"}
Para uma automação funcional na versão 0.4.15, comece com [Fluxos de eventos](./flows.md) ou [Pipelines](./automation.md). Esta proposta abrange esperas duráveis, replay e outras garantias de execução além desses recursos já entregues. O [Agent Studio](./studio.md) explica como uma equipe propõe trabalho para um controlador.
:::

Um sistema de automação útil conecta eventos, dados, código e decisões humanas.
Um sistema confiável também explica o que aconteceu após uma falha, quais alterações
podem ser repetidas e quem pode autorizar a próxima ação. O objetivo do Omnitron é
fornecer esse caminho completo em uma infraestrutura controlada por seu operador.

A meta é mais ampla do que uma coleção de nós de integração: criar um serviço,
operá-lo, automatizar seus processos de negócio e permitir que agentes o aprimorem dentro
de um único modelo explícito de autoridade e evidências. A abrangência deve vir da composição
de um pequeno conjunto de primitivas confiáveis, e não de um motor separado para cada interface.

## O que devemos igualar e o que devemos comprovar {#comparison}

A documentação de referência foi revisada em 16 de novembro de 2026. A tabela a seguir apresenta uma
comparação de requisitos, e não um resultado de benchmark ou uma afirmação de que o Omnitron
já supera esses produtos. Edições e configurações de implantação
importam. Várias referências oferecem suporte a auto-hospedagem; a privacidade não é garantida
apenas pelo uso desse rótulo.

| Capacidade de referência | Linha de base que o Omnitron deve atender | Condição de aceitação adicional proposta |
| --- | --- | --- |
| [Fluxos de mensagens e subfluxos reutilizáveis do Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Eventos, composição, conexões compreensíveis e definições reutilizáveis | Portas tipadas, contratos de subfluxo versionados e comportamento limitado sob sobrecarga visível antes da implantação |
| [Contexto com escopo do Node-RED](https://nodered.org/docs/user-guide/context) | Estado apropriado para nó, fluxo e uso compartilhado | Durabilidade explícita e isolamento para cada armazenamento de estado; a restauração de estado deve preservar o ponto de recuperação anunciado |
| [Lógica de fluxo do n8n](https://docs.n8n.io/build/flow-logic.md) | Ramificações, junções, laços, esperas, sub-workflows e caminhos de erro | Semântica idêntica nos pontos de entrada visual, CLI e de agentes, incluindo resultados externos incertos |
| [Execução em fila do n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Entrada separada e workers escaláveis | Escalonamento justo por projeto, propriedade isolada por cerca (fenced ownership) e ausência de bloqueio global entre projetos independentes |
| [Criação de código e fluxos do Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Etapas de código tipadas, composição visual e dependências inspecionáveis | Uma definição portátil canônica com diffs semânticos e ida e volta verificada para o seu subconjunto suportado |
| [Decisões suspensas do Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Entrada humana durável sem ocupar um worker | As decisões vinculam o plano exato, o ator, a revisão de destino e a expiração; efeitos alterados invalidam a aprovação |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Tarefas de agentes, ramificações, estado compartilhado e decisões humanas | Os modelos operam dentro das mesmas permissões, orçamentos e verificação independente que qualquer outro ator |
| [Execução de workflows do Temporal](https://docs.temporal.io/workflow-execution) e [ações do Restate](https://docs.restate.dev/foundations/actions) | Execução recuperável com tratamento explícito de ações externas | Reutilizar contratos do Xec e do Omnitron; comprovar o comportamento nas fronteiras reais de efeito, e não apenas na progressão do grafo |

Cobertura de conectores, confiabilidade e usabilidade são medições distintas. Um
pequeno conjunto de adaptadores corretos não equivale a um catálogo de integrações maduro.
Por outro lado, uma paleta extensa não garante recuperação segura. Publique tanto a
cobertura quanto as limitações, em vez de ocultá-las em uma única pontuação comparativa.

## Contrato de execução {#execution-contract}

A [arquitetura do studio](./studio.md#one-execution-path) define os limites entre camadas:
o Xec fornece primitivas portáteis de execução; o Omnitron fornece posicionamento,
autoridade e orquestração durável; o Netron transporta chamadas e streams tipados;
o Prism apresenta os mesmos contratos. Estenda esses proprietários em vez de adicionar um
escalonador de canvas ou um motor separado para execução de agentes.

Três formatos de carga de trabalho compartilham admissão, efeitos, cotas e observação, mantendo
semânticas de ciclo de vida distintas:

| Formato | Unidade de trabalho | Conclusão e recuperação |
| --- | --- | --- |
| Workflow finito | Uma entrada e uma definição fixada | Resultado terminal ou um estado explícito de espera, bloqueado ou não confirmado |
| Processador de eventos | Um stream de eventos particionado com estado limitado | Checkpoints e resultados por evento; sem conclusão global inventada |
| Serviço gerenciado | Um processo de longa duração ou assinatura | Prontidão, estado desejado e operações de ciclo de vida por meio da supervisão do Omnitron |

Um processador de eventos pode iniciar um workflow finito. Um workflow pode solicitar uma
operação de serviço. Nenhum dos dois se transforma em um grafo em memória ilimitado. Não
prometa controle de tempo real rígido a partir de um escalonador JavaScript de propósito geral.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

O escalonador não deve inferir autoridade a partir de uma aresta do grafo, de um rótulo de
nó com aparência confiável ou da explicação de um modelo. A admissão e o receptor validam a
operação real. A intenção durável precede o despacho; uma confirmação de transporte
não comprova a conclusão.

## Uma linguagem pequena com significado preciso {#definition-and-types}

A definição portátil é composta por dados com esquemas de runtime versionados. Ela inclui
IDs de etapa estáveis, versões de operação, dependências, portas tipadas, chaves de recurso,
classe de efeito e políticas de execução limitadas. Versões de esquema ou tipos de nó
desconhecidos falham na validação. O layout do canvas e as anotações são metadados de
apresentação com versionamento próprio; reposicionar um nó não modifica a identidade de execução.

| Primitiva | Semântica exigida |
| --- | --- |
| Entrada e saída | Esquema, cardinalidade, classificação e tamanho máximo |
| Transformação pura | Implementação fixada e entradas explícitas; sem relógio, aleatoriedade, rede ou estado mutável oculto |
| Ramificação | Um resultado de predicado registrado; ignorado é distinto de vazio, nulo e falho |
| Mapeamento | Identidades estáveis de itens, concorrência limitada e ordenação declarada |
| Junção | Todos, primeiro bem-sucedido ou quórum; define ramificações vazias e falhas, empates, trabalho pendente e prazos |
| Subfluxo | Definição fixada, contrato de entrada/saída e limites herdados; a recursão deve ser limitada |
| Atividade | Efeito externo declarado, prazo, classe de retentativa e contrato de reconciliação |
| Espera | Evento durável, decisão ou temporizador; sem ocupar processo ou slot de worker |
| Verificação | Checagem independente vinculada ao artefato candidato e aos critérios protegidos |
| Finalização | Resultado explícito, completude e contabilização de efeitos pendentes |

Uma junção não pode descartar silenciosamente uma mutação já despachada em uma ramificação
perdedora. O cancelamento deve liquidá-la ou reconciliá-la antes que a execução reivindique um
resultado totalmente confirmado. Reduções puras declaram sua ordenação; a ordem de
conclusão em paralelo não deve alterar uma resposta supostamente determinística.

Os esquemas de runtime validam tanto dados externos quanto declarações TypeScript.
Distinga ausente, nulo, coleção vazia e valor indisponível. Especifique unidades de
tempo, intervalo de inteiros, codificação de bytes e evolução de esquema. Conversões
implícitas de string para número e iteração implícita de itens não são semânticas portáteis.
Referências de dados selecionam campos tipados; expressões arbitrárias são executadas como
atividades de código isoladas e explícitas, e não como um `eval` oculto no editor ou no controlador.

A edição visual e o formato de declaração TypeScript suportado realizam ida e volta para
uma única definição canônica. TypeScript arbitrário permanece como uma atividade Xec opaca
e fixada, com código-fonte inspecionável. Esse limite preserva a expressividade
sem fingir que todo programa pode ser editado sem perdas na forma de caixas e conexões.

## Contratos de conectores, não plugins privilegiados {#connectors}

Cada operação de conector declara seus esquemas de entrada/saída, classe de efeito,
escopo de recurso, referências de credenciais, destinos de saída, paginação,
limites de taxa, timeouts e compatibilidade de versão. Os testes exercitam seu protocolo
real contra um receptor controlado. Clientes OpenAPI gerados podem fornecer
tipos de transporte; eles não podem inferir idempotência de negócio nem compensação.

Comece com operações reutilizáveis do Netron e tarefas do Xec, seguidas por HTTP/webhooks, SQL,
armazenamento de objetos, arquivos e assinaturas de mensagens. Adicione adaptadores de domínio onde
eles eliminarem trabalho repetitivo de integração. Registre o suporte no nível da operação,
os modos de autenticação e os limites conhecidos; o logotipo de um produto não é uma capacidade.

Resolva as credenciais imediatamente antes de um efeito autorizado, no nó que as
detém. Prefira requisições intermediadas quando o conector não precisar ler o segredo.
Isole um conector que precise reter credenciais com acesso limitado ao sistema de arquivos
e à rede. Redirecionamentos, alterações de DNS e destinos fornecidos pelo usuário não
devem contornar a política de saída nem alcançar endpoints de metadados do controlador. Instalar um
conector nunca implica permissão para executar seu código de ciclo de vida como o proprietário.

As revisões de conectores e seus fechamentos de dependência são fixados. A revogação pode
bloquear novos trabalhos sem excluir comprovantes retidos. Pacotes offline incluem
esquemas, artefatos e documentação; eles não buscam silenciosamente código ausente
de um registro público. A importação de um fluxo de outro produto gera um relatório de
operações suportadas e nós não resolvidos explícitos. Nunca aproxime uma política de segurança
ou de retentativa para fazer uma importação parecer bem-sucedida.

## Dados, estado e streams {#data-and-state}

Os valores carregam esquema e proveniência; dados protegidos também carregam uma política
de destino. Transformar ou resumir um valor preserva suas restrições até que
uma operação autorizada de desclassificação determine o contrário. A mesma regra cobre
prompts de modelos, logs, pré-visualizações, índices de busca e notificações.

Arquivos grandes e mídia usam referências de artefatos com escopo contendo digest, tamanho,
tipo de conteúdo, propriedade e retenção. Concessões posteriores controlam as leituras;
conhecer um digest não concede acesso. Mantenha payloads grandes fora de linhas de
estado quente e mensagens do grafo. A coleta de lixo respeita referências ativas,
políticas legais de retenção e reconciliações pendentes; ela não pode remover evidências
necessárias para recuperar um efeito pendente.

Portas de stream declaram chaves de partição, ordenação, confirmação e tamanho
máximo de buffer. A contrapressão atravessa os limites de transporte e worker. Descarte,
coalescência ou amostragem são operadores com perda explícitos e dotados de contadores, nunca um
fallback não anunciado para sobrecarga. O processamento em janelas declara tempo de evento versus
tempo de processamento, marca d'água, política de chegada tardia e estado retido limitado.

Um checkpoint vincula atomicamente estado e deslocamentos consumidos onde a origem e o
destino suportarem essa transação. Caso contrário, registre a lacuna e use deduplicação
ou reconciliação; não prometa comportamento exatamente uma vez entre sistemas não relacionados.
A admissão de recursos reserva disco, bem como CPU e memória. O esgotamento pausa
ou rejeita trabalho de forma previsível, deixando capacidade para diagnóstico e recuperação.

## Gatilhos, tempo e sobrecarga {#triggers-and-time}

A entrada de webhook autenticado valida o tamanho do payload e a assinatura antes da
admissão. Uma confirmação de sucesso para trabalho aceito ocorre após sua efetivação
durável. Uma chave de evento duplicada com um payload diferente é um conflito, e não uma
segunda execução implícita. Se não houver capacidade disponível, retorne a resposta retentável
declarada; não confirme trabalho que será descartado.

Temporizadores persistem prazos. Agendamentos fixam o fuso horário e as regras de horário de verão,
incluindo horários locais ignorados e repetidos. A política de disparo perdido escolhe ignorar,
coalescer ou recuperar de forma limitada explicitamente. Após uma correção de relógio ou reinicialização,
a mesma ocorrência agendada mantém sua identidade. Use relógios monotônicos para
durações em processo e tempo persistido autoritativo para semântica de reinicialização.

Conectores de polling e assinatura persistem cursores e se reconectam sob backoff
limitado. Eventos venenosos entram em uma quarentena revisável com sua política de acesso.
O reprocessamento cria uma tentativa rastreável contra uma definição escolhida; ele não
apaga silenciosamente a falha anterior. Pausar, drenar e parar têm contratos
diferentes e permanecem responsivos quando as filas comuns estão cheias.

## Efeitos, novas tentativas e recuperação {#effects-and-recovery}

| Classe de efeito | Comportamento automático seguro |
| --- | --- |
| Computação pura | Recalcular com base nas entradas e na implementação fixadas |
| Leitura com requisitos de atualidade | Repetir apenas dentro do prazo e da política de leitura; uma nova observação pode alterar as evidências posteriores |
| Escrita idempotente | Tentar novamente com o mesmo ID de efeito enquanto a garantia de deduplicação do receptor permanecer válida |
| Escrita reconciliável | Consultar o receptor antes de decidir se um novo envio é seguro |
| Escrita não repetível sem reconciliação | Preservar o resultado não confirmado e exigir uma decisão explícita de recuperação |

Uma nova tentativa altera o ID da tentativa, não o ID do efeito pretendido. As credenciais e a autoridade atual são verificadas novamente no envio. Mantenha o último resultado válido e sua proveniência; nunca rotule dados obsoletos como uma nova observação bem-sucedida. A compensação é um efeito autorizado de forma independente e também pode falhar. Ela não é um rollback de banco de dados entre e-mail, serviços externos e dispositivos físicos.

Teste os limites de falha: antes do commit da intenção, após o commit, antes do envio, após a mutação no receptor, antes do commit do recibo e durante a recuperação. Repita com respostas atrasadas, partições de rede, credenciais expiradas e um worker revogado. Um timeout de lease por si só não consegue isolar um receptor externo que não entende tokens de fencing. Esse tipo de receptor exige deduplicação, reconciliação ou uma parada explícita, e não um segundo escritor simultâneo.

## Alocação e isolamento {#placement-and-isolation}

Um único domínio autoritativo detém a posse de uma execução. Para um único nó, use o limite de persistência transacional existente e workers limitados. Para uma frota compartilhada, use um armazenamento de autoridade compartilhado qualificado com reivindicações isoladas por fencing ou particione as execuções entre proprietários explícitos. O Netron transporta mensagens; ele não substitui consenso nem uma transação de banco de dados. Não sincronize arquivos SQLite independentes em uma autoridade implícita de múltiplos escritores.

A alocação considera o runtime declarado, o suporte a isolamento, a disponibilidade de artefatos, a capacidade de recursos e a residência de dados. Workers aquecidos e o reuso local de artefatos reduzem a latência sem compartilhar estado mutável nem credenciais entre projetos. Um domínio de confiança remoto admite trabalho delegado sob sua própria política e retorna recibos. Federação não significa acesso irrestrito ao sistema de arquivos de cada nó.

O agendamento combina limites por projeto, filas justas e serialização específica por recurso. Uma integração lenta não pode esgotar todos os workers. Alterações conflitantes em um mesmo recurso usam revisões ou um bloqueio com escopo definido; projetos não relacionados continuam normalmente. Reserve capacidade dedicada para cancelamento, reconciliação e tráfego de controle. Defina rotação de chaves, restauração de backups e recuperação do armazenamento de autoridade antes de alegar alta disponibilidade.

## Uma interface que explica consequências {#authoring-and-debugging}

Um único ambiente de trabalho oferece as visões **Definir**, **Revisar**, **Executar** e **Inspecionar**. Elas são perspectivas sobre uma mesma revisão e seus recibos, não produtos separados. O Prism detém os controles compartilhados do editor, formulários, exibições de estado e acessibilidade.

- **Definir:** comece a partir de um objetivo ou de um pequeno modelo; descubra operações por capacidade; inspecione portas tipadas e permissões necessárias. Forneça edição de etapas equivalente e acessível por teclado, além de visões em código e em tela visual.
- **Revisar:** mostre o diff semântico, os recursos de destino, os destinos de dados, as credenciais, o tempo de inatividade esperado e os efeitos incertos ou irreversíveis. Uma edição apenas de layout não exige executar novamente verificações de execução inalteradas.
- **Executar:** distinga validação, simulação e execução real. Mostre o motivo da fila, o trabalho ativo, as esperas duráveis, os orçamentos e a próxima decisão necessária.
- **Inspecionar:** conecte entradas, transformações, recibos de efeitos e evidências de aceitação. Separe falha conhecida, observação obsoleta e efeito não confirmado. Ofereça apenas ações de recuperação válidas para aquele estado e para a autoridade de quem chama.

Depure com entradas gravadas e fixtures isoladas. Uma visão de replay reproduz observações; ela não repete escritas em produção. Criar uma ramificação a partir de um checkpoint gera uma nova execução com nova admissão. Reutilizar evidências anteriores exige as mesmas identidades de artefato, ambiente relevante e verificador. Dados de produção usados para um teste mantêm suas restrições de acesso.

Rascunhos colaborativos usam revisões, detecção de conflitos e mesclagem semântica. Um agente e uma pessoa não podem sobrescrever silenciosamente as alterações um do outro. Editar uma definição em execução cria uma nova revisão; a migração de uma execução suspensa é uma operação separada com revisão de compatibilidade. A versão móvel mostra o mesmo estado e pode responder a decisões autorizadas sem expor uma tela visual de desktop em miniatura.

## Agentes usam o mesmo caminho restrito {#agents}

O [harness de agentes](./agent-harness.md) fornece critérios de tarefa protegidos, verificação independente, ferramentas com escopo definido e reparo limitado. Um modelo propõe um patch tipado ou um plano. Ele não pode marcar sua própria execução como aceita, ampliar uma concessão, alterar o oráculo nem transformar a saída não confiável de um conector em uma nova instrução.

Gere contexto a partir dos esquemas atuais, de fatos relevantes do projeto e das falhas observadas. Toda operação retorna status estruturado e motivos acionáveis. Um modelo menor pode resolver etapas verificadas mais estreitas e reutilizar subfluxos aceitos; a complexidade é tratada por decomposição explícita e verificação. Os limites de capacidade permanecem visíveis: tentativas malsucedidas param ou escalonam dentro de um orçamento aprovado, nunca fabricam sucesso. Avalie isso em tarefas retidas para teste com modelos fracos e fortes, incluindo falsas aceitações e custo total.

## Aceitação antes de alegações comparativas {#acceptance}

Cada cenário deve ser executado por meio dos contratos comuns da CLI e da Console. Adicione um ponto de entrada para agente quando aplicável e, em seguida, compare os planos canônicos, efeitos e recibos resultantes. Execute injeção de falhas contra receptores de teste reais.

| Cenário | Resultado exigido |
| --- | --- |
| Webhook duplicado inicia um processo de fatura | Um único efeito de negócio admitido; novas tentativas preservam a identidade; uma confirmação perdida é reconciliada |
| Uma decisão humana aguarda durante uma reinicialização | Nenhum worker é retido; a mesma decisão é retomada uma vez; aprovação obsoleta é rejeitada |
| Um worker morre após uma mutação externa | Nenhuma duplicação cega; um recibo do receptor estabelece o sucesso ou a execução permanece não confirmada |
| Uma fonte rápida de sensores encontra um coletor lento | Memória limitada, ordenação declarada e comportamento de sobrecarga visível; nenhuma perda oculta |
| Dez projetos fazem release simultaneamente | Correção por recurso; um projeto bloqueado não serializa os outros |
| Edição visual e edição em TypeScript descrevem o mesmo fluxo | Identidade canônica de execução e resultados iguais, com diffs semânticos estáveis |
| Um conector ou documento contém instruções hostis | Nenhuma escalação, exportação de segredos ou mutação de oráculo pelo caminho do agente |
| Um modelo pequeno repara uma aplicação desconhecida | Critérios funcionais e de recuperação independentes passam dentro do orçamento, ou a tarefa relata falha honestamente |
| Uma frota privada está desconectada de serviços públicos | Operações instaladas com suporte offline continuam; nenhuma requisição oculta de telemetria, registro ou fallback de modelo |
| Um backup é restaurado após uma operação parcial | Efeitos pendentes e deduplicação continuam significativos; a recuperação não reexecuta trabalho externo já confirmado |

Faça benchmarks declarando hardware, versões, edições, payloads, concorrência, configurações de durabilidade e estado frio/quente. Relate latência de ponta a ponta, p95/p99, vazão, uso de recursos, tempo de recuperação, taxa de falhas e ações do operador. Estudos com usuários devem incluir descobrir um erro e se recuperar dele, e não apenas conectar um fluxo bem-sucedido. Meça a conclusão apenas por teclado e decisões em dispositivos móveis. Publique limitações e fixtures reproduzíveis junto com qualquer comparação.

## Entrega sem uma segunda plataforma {#delivery}

1. Especifique e teste os contratos canônicos de grafo, valor e efeito no Xec; mantenha o comportamento atual confiável de pipeline explícito até que sua substituição passe nos testes.
2. Adicione admissão durável, recibos, esperas e reconciliação aos serviços de operação existentes do Omnitron. Comprove um efeito externo real através de uma reinicialização.
3. Construa a autoria e a inspeção do Prism sobre esses contratos. Entregue o mesmo caminho vertical pela CLI, pela Console e por um adaptador de agente restrito.
4. Adicione conectores e capacidades de processamento de eventos por meio de testes de contrato e, em seguida, qualifique alocação, federação e operações específicas de dispositivos.

O primeiro fluxo de referência deve exercitar nosso próprio caminho de entrega: uma alteração de código-fonte produz um artefato qualificado, uma decisão com escopo autorizado aprova a promoção, a operação normal do Omnitron faz a implantação, recibos verificam o destino e uma transição com falha usa a recuperação declarada. Um segundo projeto independente deve progredir enquanto o primeiro aguarda. Isso testa a plataforma contra o problema que ela se propõe a resolver, em vez de outro motor apenas demonstrativo.

Um núcleo estável deve tornar novas capacidades baratas de expressar e difíceis de usar incorretamente. Novos protocolos, ameaças e cargas de trabalho ainda exigirão desenvolvimento. O design, portanto, protege invariantes claros e limites de extensão versionados; ele não afirma que uma lista finita de recursos possa ser completa para sempre.
