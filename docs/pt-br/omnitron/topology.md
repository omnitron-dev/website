---
id: "pt-br/omnitron/topology"
slug: "/pt-br/docs/omnitron/topology"
title: "Workspace de topologia"
description: "Inspecione posicionamentos físicos e conexões configuradas, revise alterações de alvo e mantenha a intenção de alvo separada da execução em runtime."
locale: "pt-br"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Workspace de topologia {#topology-workspace}

Use **Topologia** para responder a três perguntas: o que está declarado, onde está
em execução e quais evidências sustentam cada conexão. Use **Workspace** para projetar
e revisar um posicionamento alvo para um projeto e uma stack.

:::note{title="Limite de execução"}
O workspace salva a intenção de alvo. **Aceitar alvo** e `omnitron topology apply`
não alteram a configuração executável do projeto, não iniciam nem param aplicações,
não migram dados e não afetam a retomada automática. A implantação normal de stacks
continua usando as stacks configuradas do projeto. Um alvo não é uma migração de
runtime admitida.

A substituição automática de nós, o agendamento de frota com reconhecimento de
recursos e o failover de banco de dados são especificados no [design de control-plane resiliente](./resilient-control-plane.md).
Eles não são habilitados ao salvar um alvo.
:::

## Ler o mapa de infraestrutura {#read-the-infrastructure-map}

O mapa global combina o inventário real de processos/contêineres deste daemon com
observações remotas de stacks entre os projetos registrados. A seleção de um projeto
ou stack restringe essa visualização. Os cartões de réplica têm uma identidade física
de nó: dois nós executando a mesma aplicação permanecem como posicionamentos separados.

| Evidência | Significado |
| --- | --- |
| Observação de processo | O daemon proprietário respondeu com este processo e seu estado |
| Observação de contêiner | O runtime proprietário retornou o estado e a integridade deste contêiner |
| Endpoint configurado | A configuração de inicialização da aplicação nomeia este destino |
| Dependência declarada | A aplicação declara uma dependência de inicialização |
| Observação desconhecida | Esta fonte não pôde ser lida; ausência ou falha não foram comprovadas |

Conexões derivadas da configuração não afirmam haver tráfego ativo. Um endpoint de
loopback conecta-se apenas a um serviço no mesmo nó físico. Um endpoint ambíguo não
é anexado arbitrariamente ao primeiro banco de dados correspondente. Um contêiner que
parou não está saudável apenas porque sua última verificação de integridade foi bem-sucedida.

Observações remotas mantêm erros por nó e horários de observação. Uma réplica
inacessível não apaga uma réplica saudável, não se torna um inventário vazio nem
conta como uma aplicação confirmadamente parada. Resumos lógicos de aplicações podem
ficar degradados enquanto o inspetor de nós explica qual posicionamento não pôde ser lido.

Arrastar o grafo altera apenas o layout da visualização. A pesquisa, a visualização
em grafo/lista, o inspetor de conexões e a [navegação por teclado](./console.md#topology)
permanecem disponíveis sem editar a intenção de implantação.

## Isolamento de serviços de aplicação {#application-service-isolation}

A topologia de processo é o grafo RPC local dentro de uma inicialização de aplicação.
Cada aplicação que declara `topology.expose` ou `topology.access` recebe seu próprio
contexto Netron nativo e listener Unix privado, pertencente ao owner do processo
residente. O namespace de gerenciamento do backend é separado.

Dois projetos, stacks ou instâncias podem expor o mesmo nome e versão de serviço
sem compartilhar um provedor. Por exemplo, `sample/dev/quotes` e
`sample/test/quotes` podem ambos expor `CollectorWorker`; cada consumidor resolve
o worker de sua própria aplicação por meio de `createToken('topology:CollectorWorker')`.
Não é necessária nenhuma renomeação de serviço nem configuração extra de namespace.

Dentro de uma aplicação, cada nome/versão de serviço possui um provedor declarado.
Um segundo provedor é um erro de inicialização; o Omnitron nunca substitui outro
provedor silenciosamente. Proxies de pool mantêm o balanceamento de carga do PM, e
proxies singleton resolvem o processo filho atual após uma reinicialização sem
substituir as definições de serviço dos consumidores.

As mesmas verificações limitadas de descoberta se aplicam a pools e processos únicos.
Uma aplicação permanece em `starting` até que seus processos filhos declarados tenham
iniciado e a publicação do provedor tenha sido concluída; um processo filho pronto
sozinho não pode anunciar uma aplicação inacabada como online. Serviços invocáveis
ausentes, metadados inválidos e falhas de RPC mantêm os nomes da aplicação e do
provedor no erro de inicialização. A inspeção via CLI e os detalhes da aplicação no
Console leem a mesma falha registrada. Uma falha de inicialização libera os recursos
daquela execução; limpezas incompletas permanecem com propriedade atribuída e
passíveis de nova tentativa, em vez de serem relatadas como uma parada bem-sucedida.

Parar ou recompilar uma aplicação fecha apenas seu listener e seus provedores.
O handoff do backend preserva esses contextos mantidos pelo owner. SDKs de aplicações
seladas existentes continuam usando seu contrato de bootstrap e a API `topology.access`.
Um owner mais antigo deve ser atualizado para obter esse isolamento; a capacidade é
reportada como `applicationTopology@1`, e uma atualização de owner exige uma
reinicialização planejada da aplicação.

Conexões intencionais para os serviços públicos de outra aplicação usam um endpoint
Netron explícito. Uma consulta simples a um irmão nunca recorre a outra aplicação
nem ao socket de gerenciamento. Diretórios Unix usam `0700` e sockets usam `0600`;
isso separa os namespaces de roteamento, enquanto contas do sistema operacional e
contêineres fornecem isolamento entre cargas de trabalho mutuamente não confiáveis.

## Cobertura de declarações {#declaration-coverage}

Abra **Declarações** para o projeto selecionado para atualizar os metadados de
bootstrap usados pelo mapa. Essa ação administrativa lê cada bootstrap exclusivo em
um processo separado e confirma suas declarações `requires` e `omnitronConfig` no
armazenamento SQLite do daemon. Ela não chama hooks de ciclo de vida da aplicação nem
inicia uma stack. Importações podem executar código confiável do projeto: a atualização
é uma operação explícita de administrador, enquanto leituras comuns de visualizador
nunca importam código de bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

A janela de leitura é limitada a 30 segundos por bootstrap e 90 segundos em todo o
projeto. Uma declaração com falha ou não lida mantém seu snapshot anterior e um
aviso visível de cobertura; a CLI sai com código diferente de zero para resultados
parciais. Atualize após recompilar aplicações ou alterar suas dependências. Um timeout
HTTP não é um cancelamento: recarregue o mapa para inspecionar a cobertura confirmada
antes de tentar novamente.

Expanda **declarações disponíveis** abaixo da barra de ferramentas para inspecionar
a origem e o horário de captura de cada aplicação. O grafo JSON e `topology show`
expõem a mesma cobertura:

| Origem | Significado |
| --- | --- |
| `entry` | Sem bootstrap; as dependências vêm da entrada configurada da aplicação |
| `launch` | Declaração capturada pelo owner de execução ao carregar esta aplicação |
| `snapshot` | Declaração persistida a partir de uma atualização explícita ou preparação de stack |
| `memory` | Metadados de compatibilidade disponíveis apenas em um cache/checkpoint de processo anterior |
| `missing` | Declarações de bootstrap indisponíveis; apenas a configuração explícita é insuficiente para cobertura total |

Um novo owner transporta declarações de inicialização através de handoffs do backend.
Snapshots persistidos também sobrevivem a uma reinicialização a frio do backend. O grafo
relata um arquivo de bootstrap capturado que foi alterado ou está ausente sem executá-lo.
Seu hash cobre o arquivo de bootstrap fonte/compilado selecionado, **não toda a árvore de dependências importada**.
Um snapshot não é um observador contínuo de código nem prova de conexões ativas.
Falha, origem e horário de captura permanecem visíveis em vez de transformar uma
dependência desconhecida em ausente. Registros privados de declarações permanecem no
armazenamento do daemon; as respostas para visualizadores contêm identidades de endpoints
sanitizadas, evidências de dependência e cobertura, nunca valores de ambiente ou credenciais.

## Projetar um alvo {#design-a-target}

1. Selecione um projeto e uma stack e, em seguida, abra **Workspace**.
2. Em **Posicionamento**, escolha as aplicações habilitadas do projeto e atribua-as
   a nós registrados da frota. Um alvo local não tem nós remotos; um alvo remoto tem
   um; um alvo em cluster tem um ou mais.
3. Inspecione **Conexões**. Os runtimes de serviço vêm das mesmas regras de normalização
   de infraestrutura e vinculação que o provisionamento. A persistência de estado
   desconhecida permanece não verificada; o diagrama não concede permissão para realocar
   um banco de dados.
4. Clique em **Salvar rascunho** ou pressione Ctrl/Command+S. O salvamento é protegido
   contra edições simultâneas de outra sessão do Console ou da CLI.
5. Clique em **Revisar plano** para inspecionar adições, remoções, metadados de nós
   antes/depois e problemas bloqueadores. Um plano fica vinculado à configuração atual
   e à revisão do rascunho e expira após dez minutos.
6. **Aceitar alvo** armazena exatamente esse ID de plano. Isso deixa a configuração de
   implantação e reinicialização inalterada. Exporte o alvo portátil com **Exportar JSON**.

Visualizadores e operadores podem inspecionar o workspace. Suas mutações atualmente
exigem o papel de administrador. O servidor impõe a mesma restrição para o Console e
a CLI. Definições de aplicações, valores de ambiente e credenciais SSH não trafegam
no documento portátil nem na configuração de stack do visualizador.

Em caso de edição simultânea ou configuração de projeto alterada, recarregue o alvo
salvo ou escolha **Rebasear edições**. O rebase carrega a base mais recente preservando
suas edições localmente; salve e revise novamente. Ele não mescla nem aplica
silenciosamente um plano conflitante. Fechar um editor com alterações não salvas
pergunta antes de descartar as edições locais. Janelas estreitas usam uma caixa de
diálogo de altura total com o conteúdo contido dentro de sua região de rolagem.

## Paridade com a CLI {#cli-parity}

| Comando | Resultado |
| --- | --- |
| `omnitron topology refresh` | Captura administrativa explícita de declarações sem reiniciar a carga de trabalho (passe `--release <id>` com uma stack exata para inspecionar um release local preparado) |
| `omnitron topology show` | Alvo configurado, alvo aceito e lacunas de observação |
| `omnitron topology export` | Documento JSON portátil |
| `omnitron topology draft` | Salvamento de rascunho protegido por revisão |
| `omnitron topology plan` | Validação e plano de revisão com expiração |
| `omnitron topology apply` | Aceitar um ID explícito de plano de alvo; sem execução em runtime |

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

O comando normal `topology export` grava um documento portátil diretamente. Com `--json`,
o envelope padrão da CLI contém esse documento em `data`; extraia-o antes de importar.

O workspace JSON contém `configured`, `desired`, `draft`, `plans`, `observed`,
evidências de serviço/dependência e opções de nós registrados. `configured` é a
configuração executável atual do projeto. `desired` é o alvo aceito, ou o
posicionamento configurado quando nenhum foi aceito. Use essa distinção na automação.

O documento v1 portátil é deliberadamente pequeno:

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

Os nomes devem identificar aplicações habilitadas. Campos desconhecidos, credenciais
incorporadas ao documento, nós/aplicações duplicados, aplicações não atribuídas e
dependências inválidas são rejeitados. Um `dependsOn` de inicialização permanece local:
ele não pode se tornar prontidão entre hosts apenas posicionando seu alvo em outro
lugar. O `port` do nó é a porta RPC do daemon, não uma porta de banco de dados, Redis
ou gateway.

## Durabilidade e limites {#durability-and-limits}

Rascunhos, alvos aceitos e o registro de aceitação correspondente usam o armazenamento
SQLite local do daemon. A comparação de revisão e a aceitação compartilham uma transação
imediata com durabilidade FULL WAL. Trata-se de durabilidade local, não de consenso
multi-controlador nem garantia contra perda da máquina e de seu disco. Faça backup do
estado do daemon como parte da recuperação do control-plane.

A janela de planos recentes contém vinte planos. Repetir um plano aceito retido
retorna seu resultado anterior; um ID de plano removido da janela é recusado, nunca
reexecutado. Um plano obsoleto, expirado ou inválido não aceito não pode alterar o
alvo. A auditoria no PostgreSQL é um registro pesquisável adicional; ela não é a
autoridade sobre se a aceitação local foi confirmada.

O executor atual oferece suporte a subconjuntos de aplicações por nó por meio da
configuração de stack existente. Uma lista explícita `nodes[].apps` tem precedência
sobre rótulos de papel; uma lista vazia não atribui processos de aplicação. Quando
omitida, nós de cluster com papel `database` ou `cache` mantêm o padrão exclusivo de
infraestrutura; outros posicionamentos mantêm o padrão de todas as aplicações. O
planejador, o observador e o executor compartilham essas regras. Declarações de
infraestrutura ainda são provisionadas por nó declarado. Isso **não** é posicionamento
seletivo de serviços, replicação de bancos de dados existentes nem movimentação
automática de seus volumes.

Alterar o rótulo de papel de um nó não cria um cluster de banco de dados. Substituir
um host em um alvo não autoriza assumir uma identidade de escritor. Essas operações
exigem os contratos de recursos, execução, fencing e recuperação de dados descritos no
design do control-plane.
