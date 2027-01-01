---
id: "pt-br/omnitron/topology"
slug: "/pt-br/docs/omnitron/topology"
title: "Área de trabalho de topologia"
description: "Inspecione posicionamentos físicos e conexões configuradas, revise alterações de destino e mantenha a intenção de destino separada da execução em runtime."
locale: "pt-br"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Área de trabalho de topologia {#topology-workspace}

Use **Topologia** para responder a três perguntas: o que está declarado, onde está sendo executado e quais evidências sustentam cada conexão. Use **Área de trabalho** para projetar e revisar um posicionamento de destino para um projeto e uma stack.

:::note{title="Limite de execução"}
A área de trabalho salva a intenção de destino. **Aceitar destino** e `omnitron topology apply` não alteram a configuração executável do projeto, não iniciam nem interrompem aplicações, não migram dados e não afetam o auto-resume. A implantação comum de stack continua usando as stacks configuradas do projeto. Um destino não é uma migração de runtime admitida.

A substituição automática de nós, o agendamento de frota com reconhecimento de recursos e o failover de banco de dados estão especificados no [design de plano de controle resiliente](./resilient-control-plane.md). Eles não são habilitados ao salvar um destino.
:::

## Leia o mapa de infraestrutura {#read-the-infrastructure-map}

O mapa global combina o inventário real de processos/contêineres deste daemon com observações remotas de stacks entre os projetos registrados. A seleção de um projeto ou de uma stack restringe essa visualização. Os cartões de réplica têm uma identidade de nó físico: dois nós executando a mesma aplicação permanecem como posicionamentos separados.

| Evidência | Significado |
| --- | --- |
| Observação de processo | O daemon proprietário respondeu com este processo e seu estado |
| Observação de contêiner | O runtime proprietário retornou o estado e a integridade deste contêiner |
| Endpoint configurado | A configuração de inicialização da aplicação nomeia este destino |
| Dependência declarada | A aplicação declara uma dependência de inicialização |
| Observação desconhecida | Não foi possível ler esta fonte; ausência ou falha não foram comprovadas |

Conexões derivadas da configuração não afirmam tráfego ao vivo. Um endpoint de loopback conecta-se apenas a um serviço no mesmo nó físico. Um endpoint ambíguo não é anexado arbitrariamente ao primeiro banco de dados correspondente. Um contêiner que parou não está íntegro apenas porque sua última verificação de integridade foi bem-sucedida.

Observações remotas retêm erros por nó e horários de observação. Uma réplica inacessível não apaga uma réplica íntegra, não se torna um inventário vazio nem conta como uma aplicação com parada confirmada. Resumos lógicos da aplicação podem aparecer degradados enquanto o inspetor de nó explica qual posicionamento não pôde ser lido.

Arrastar o grafo altera apenas o layout da visualização. A busca, a visualização em grafo/lista, o inspetor de conexões e a [navegação por teclado](./console.md#topology) permanecem disponíveis sem editar a intenção de implantação.

## Isolamento de serviços da aplicação {#application-service-isolation}

A topologia de processo é o grafo RPC local dentro de uma inicialização de aplicação. Cada aplicação que declara `topology.expose` ou `topology.access` recebe seu próprio contexto Netron nativo e listener Unix privado, pertencente ao proprietário residente do processo. O namespace de gerenciamento do backend é separado.

Dois projetos, stacks ou instâncias podem expor o mesmo nome e versão de serviço sem compartilhar um provedor. Por exemplo, `sample/dev/quotes` e `sample/test/quotes` podem ambos expor `CollectorWorker`; cada consumidor resolve o worker de sua própria aplicação por meio de `createToken('topology:CollectorWorker')`. Nenhuma renomeação de serviço ou configuração adicional de namespace é necessária.

Dentro de uma aplicação, cada nome/versão de serviço tem um único provedor declarado. Um segundo provedor é um erro de inicialização; o Omnitron nunca substitui outro provedor silenciosamente. Proxies de pool mantêm o balanceamento de carga de PM, e proxies singleton resolvem o processo filho atual após uma reinicialização sem substituir as definições de serviço dos consumidores.

As mesmas verificações limitadas de descoberta se aplicam a pools e processos únicos. Uma aplicação permanece em `starting` até que seus processos filhos declarados tenham iniciado e a publicação do provedor tenha sido concluída; um processo filho pronto por si só não pode anunciar uma aplicação inacabada como online. Serviços chamáveis ausentes, metadados inválidos e falhas de RPC retêm os nomes da aplicação e do provedor no erro de inicialização. A inspeção via CLI e os detalhes da aplicação no Console leem a mesma falha registrada. A inicialização com falha libera os recursos daquela execução; a limpeza incompleta permanece sob propriedade e passível de nova tentativa, em vez de ser relatada como uma parada bem-sucedida.

Parar ou reconstruir uma aplicação fecha apenas seu listener e seus provedores. O handoff de backend preserva esses contextos mantidos pelo proprietário. SDKs de aplicações seladas existentes continuam usando seu contrato de bootstrap e a API `topology.access`. Um proprietário mais antigo precisa ser atualizado para obter esse isolamento; a capacidade é relatada como `applicationTopology@1`, e uma atualização de proprietário requer uma reinicialização planejada da aplicação.

Conexões intencionais com serviços públicos de outra aplicação usam um endpoint Netron explícito. Uma consulta simples a irmãos nunca faz fallback para outra aplicação nem para o socket de gerenciamento. Diretórios Unix usam `0700` e sockets usam `0600`; isso separa namespaces de roteamento, enquanto contas do sistema operacional e contêineres fornecem isolamento entre cargas de trabalho mutuamente não confiáveis.

## Cobertura de declarações {#declaration-coverage}

Abra **Declarações** para o projeto selecionado para atualizar os metadados de bootstrap usados pelo mapa. Essa ação administrativa lê cada bootstrap exclusivo em um processo separado e confirma suas declarações `requires` e `omnitronConfig` no armazenamento SQLite do daemon. Ela não chama hooks do ciclo de vida da aplicação nem inicia uma stack. Importações podem executar código confiável do projeto: a atualização é uma operação administrativa explícita, enquanto leituras comuns de visualizadores nunca importam código de bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

A janela de leitura é limitada a 30 segundos por bootstrap e 90 segundos em todo o projeto. Uma declaração com falha ou não lida mantém seu snapshot anterior e um aviso de cobertura visível; a CLI encerra com código diferente de zero para resultados parciais. Atualize após reconstruir aplicações ou alterar suas dependências. Um timeout HTTP não é um cancelamento: recarregue o mapa para inspecionar a cobertura confirmada antes de tentar novamente.

Expanda **declarações disponíveis** abaixo da barra de ferramentas para inspecionar a origem e o horário de captura de cada aplicação. O grafo JSON e `topology show` expõem a mesma cobertura:

| Origem | Significado |
| --- | --- |
| `entry` | Sem bootstrap; as dependências vêm da entrada de aplicação configurada |
| `launch` | Declaração capturada pelo proprietário da execução ao carregar esta aplicação |
| `snapshot` | Declaração persistida de uma atualização explícita ou preparação de stack |
| `memory` | Metadados de compatibilidade disponíveis apenas em um cache/checkpoint de processo anterior |
| `missing` | Declarações de bootstrap indisponíveis; a configuração explícita por si só é insuficiente para cobertura total |

Um novo proprietário carrega declarações de inicialização através de handoffs de backend. Snapshots persistidos também sobrevivem a uma reinicialização a frio do backend. O grafo relata um arquivo de bootstrap capturado alterado ou ausente sem executá-lo. Seu hash cobre o arquivo de bootstrap de origem/compilado selecionado, **não toda a árvore de dependências importada**. Um snapshot não é um observador contínuo de código nem prova de conexões ao vivo. Falha, origem e horário de captura permanecem visíveis em vez de transformar uma dependência desconhecida em uma dependência ausente. Registros privados de declaração ficam no armazenamento do daemon; respostas para visualizadores contêm identidades de endpoint sanitizadas, evidências de dependência e cobertura, nunca valores de ambiente ou credenciais.

## Projetar um destino {#design-a-target}

1. Selecione um projeto e uma stack e, em seguida, abra **Área de trabalho**.
2. Em **Posicionamento**, escolha as aplicações habilitadas do projeto e atribua-as aos nós de frota registrados (`availableNodes[].draining` marca nós sob retenção de posicionamento do Fleet). Quando a stack declara `capacity`, o painel **Capacidade de réplicas** compara réplicas configuradas, prontas e planejadas com o orçamento de tráfego e oferece **Adicionar réplicas ao rascunho** para nós elegíveis. Um destino local não possui nós remotos; um destino remoto possui um; um destino em cluster possui um ou mais.
3. Inspecione **Conexões**. Os runtimes de serviço vêm das mesmas regras de normalização e vinculação de infraestrutura que o provisionamento. A condição stateful desconhecida permanece não verificada; o diagrama não concede permissão para realocar um banco de dados.
4. **Salvar rascunho** ou pressione Ctrl/Command+S. O salvamento é protegido contra edições concorrentes de outra sessão do Console ou da CLI.
5. **Revisar plano** para inspecionar adições, remoções, metadados de nó antes/depois e problemas bloqueantes. Um plano é vinculado à configuração atual e à revisão do rascunho e expira após dez minutos.
6. **Aceitar destino** armazena exatamente esse ID de plano. Isso mantém a configuração de implantação e reinicialização inalterada. Exporte o destino portátil com **Exportar JSON**.

Visualizadores e operadores podem inspecionar a área de trabalho. Suas mutações exigem atualmente a função de administrador. O servidor aplica a mesma restrição para o Console e a CLI. Definições de aplicação, valores de ambiente e credenciais SSH não trafegam no documento portátil nem na configuração de stack do visualizador.

Em caso de edição concorrente ou alteração na configuração do projeto, recarregue o destino salvo ou escolha **Rebasear edições**. O rebase carrega a base mais recente preservando suas edições localmente; salve e revise novamente. Ele não mescla nem aplica silenciosamente um plano conflitante. Fechar um editor com alterações não salvas pergunta antes de descartar as edições locais. Janelas estreitas usam uma caixa de diálogo de altura total com o conteúdo contido dentro de sua região de rolagem.

## Paridade com a CLI {#cli-parity}

| Comando | Resultado |
| --- | --- |
| `omnitron topology refresh` | Captura administrativa explícita de declarações sem reiniciar a carga de trabalho (passe `--release <id>` com uma stack exata para inspecionar uma release local preparada) |
| `omnitron topology capacity` | Compara a política `capacity` declarada na stack com as réplicas configuradas/prontas/planejadas (passe `--draft` para preparar adições elegíveis) |
| `omnitron topology show` | Destino configurado, destino aceito e lacunas de observação |
| `omnitron topology export` | Documento JSON portátil |
| `omnitron topology draft` | Salvamento de rascunho protegido por revisão |
| `omnitron topology plan` | Validação e plano de revisão com expiração |
| `omnitron topology apply` | Aceita um ID de plano de destino explícito; sem execução em runtime |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

O comando normal `topology export` grava um documento portátil diretamente. Com `--json`, o envelope padrão da CLI contém esse documento em `data`; extraia-o antes de importar.

A área de trabalho JSON contém `configured`, `desired`, `draft`, `plans`, `observed`, `capacity` opcional (`CapacityReport`), evidências de serviço/dependência e opções de nós registrados (`availableNodes[]`, incluindo `draining`). `configured` é a configuração executável atual do projeto. `desired` é o destino aceito, ou o posicionamento configurado quando nenhum foi aceito. Use essa distinção na automação.

O documento portátil v1 é deliberadamente pequeno:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Os nomes devem identificar aplicações habilitadas. Campos desconhecidos, credenciais incorporadas no documento, nós/aplicações duplicados, aplicações não atribuídas e dependências inválidas são rejeitados. Um `dependsOn` de inicialização permanece local: ele não pode se tornar prontidão entre hosts apenas posicionando seu destino em outro lugar. O `port` do nó é a porta RPC do daemon, não uma porta de banco de dados, Redis ou gateway.

## Durabilidade e limites {#durability-and-limits}

Rascunhos, alvos aceitos e o registro de aceitação correspondente usam o armazenamento SQLite local do daemon. A comparação de revisões e a aceitação compartilham uma transação imediata com durabilidade FULL WAL. Trata-se de durabilidade local, não de consenso entre múltiplos controladores nem de uma garantia contra a perda da máquina e de seu disco. Faça backup do estado do daemon como parte da recuperação do plano de controle.

A janela de planos recentes contém vinte planos. Repetir um plano aceito retido retorna seu resultado anterior; um ID de plano removido da janela é recusado e nunca reexecutado. Um plano não aceito desatualizado, expirado ou inválido não pode alterar o alvo. A auditoria no PostgreSQL é um registro pesquisável adicional; ela não é a autoridade para determinar se a aceitação local foi confirmada.

O executor atual oferece suporte a subconjuntos de aplicações por nó por meio da configuração de stack existente. Uma lista `nodes[].apps` explícita tem precedência sobre os rótulos de função; uma lista vazia não atribui nenhum processo de aplicação. Quando omitida, os nós do cluster com função `database` ou `cache` mantêm o padrão exclusivo de infraestrutura; os demais posicionamentos mantêm o padrão de todas as aplicações. O planejador, o observador e o executor compartilham essas regras. As declarações de infraestrutura ainda são provisionadas por nó declarado. Isso **não** é posicionamento seletivo de serviços, replicação de bancos de dados existentes nem movimentação automática de seus volumes.

Alterar o rótulo de função de um nó não cria um cluster de banco de dados. Substituir um host em um alvo não autoriza assumir uma identidade de escrita. Essas operações exigem os contratos de recurso, execução, fencing e recuperação de dados previstos no design do plano de controle.
