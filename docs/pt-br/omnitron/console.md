---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura da CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique sua instância e geração. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e sua observação mais recente.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário se ele estiver parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações ficam disponíveis.

## Ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma versão prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   para `search`. Todas as sete aplicações estão online. Uma delas exibe um aviso.
2. Abra **search → Visão geral**. Quatro das cinco verificações passam. A fila de indexação
   indica 42 documentos aguardando, com o mais antigo na fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde que o processo
   foi iniciado. O bloco de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível determinar a data dos erros apenas por esse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo
   próximo ao aviso. Verifique se a fila está
   sendo drenada antes de considerar um reinício. A contagem isolada não diz
   se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um desses nomes for diferente do seu alvo atual,
troque de workspace primeiro.

### Qual inicialização estou lendo? {#which-launch}

No card da aplicação local, leia **Runtime → Geração** junto com o
handle do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após um
reinício. Confira estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura abrange | O que fazer em seguida |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de outra geração não pode confirmar esta inicialização. | Leia primeiro os avisos e falhas. Se o relatório expirou ou a atualização falhou, confira o horário antes de confiar nos resultados anteriores. |
| **Logs** | A leitura contínua acompanha o handle local da aplicação. Ela pode abranger várias inicializações. | Compare os horários com o da inicialização. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma vez. |
| **Métricas** | O agregado refere-se ao handle local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e depois **Dados** para ver os valores mais recentes, médios e de pico. Um traço indica ausência de amostra atual. Um zero indica um zero medido. |

**Ver logs** move o foco para a aba Logs. Salve nos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca não entra na URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis nos dois workspaces e mostram o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem uma aplicação chamada `api` em uma stack `dev`. Na **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **Todas as stacks** para ver o inventário completo de um projeto. Escolha uma stack para filtrar as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace exibe a contagem de stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho mostra apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais em cards e linhas posicionam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés de cards agrupam esses comandos comuns
na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de ações extras usam o componente compartilhado `RowActions`: comandos comuns primeiro e
comandos destrutivos por último, após um separador. A navegação por teclado segue essa
ordem e Escape retorna ao elemento acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de papel, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um modelo único de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O indicador visual de foco destaca o controle ativo; a seleção de arquivos é independente do
cursor. A paleta de comandos usa a mesma navegação autorizada da barra lateral.
Os comandos de teclado invocam as ações existentes e preservam as verificações de permissão,
os diálogos de confirmação e os estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / retroceder entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Cima/Baixo, Home/End, Page Up/Down | Percorrer linhas; Enter abre, Espaço seleciona, Escape retorna à viewport |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela lista de arquivos; alternar A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Cima/Baixo, Espaço, Ctrl/Cmd+A | Estender a seleção, alternar um arquivo, selecionar os itens carregados |
| Arquivos | Enter, Esquerda/Direita, Alt+Esquerda/Direita | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs exibidos mais recentes |
| Topologia | 0, 1 | Ajustar o grafo à tela, restaurar escala legível |

Entrar em um painel de arquivos via Tab a partir da barra lateral, por F6 ou por foco programático posiciona o foco na
lista de arquivos, assim como selecionar uma linha com o ponteiro. Em seguida, Tab alterna entre A/B.
Escape entra nas ferramentas do painel, onde a navegação comum por Tab está disponível; Escape
retorna à lista. Clicar em um campo ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre as regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e o documento desse diálogo, nunca entre controles em segundo plano. Os demais atalhos e a entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição nem eventos de tecla já tratados.
Diálogos suspendem os comandos em segundo plano. Um workspace de Arquivos ou SSH mantido em memória e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa o `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
esses primitivos e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto estiverem visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidência de dependências na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processos/contêineres com os relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, o mesmo resolvedor de infraestrutura,
a mesma precedência de ambiente e as mesmas referências de cofre da stack que o construtor de inicialização.
Os diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps da aplicação nem compilam o código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando não há declaração capturada disponível,
as dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
A topologia extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem ligações de
cada consumidor; endpoints externos aparecem como nós separados com status **configurado / desconhecido**
até haver evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e a porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem no seu nó físico; correspondências ambíguas permanecem como
endpoints configurados. A visão do sistema limita os avisos de cobertura específicos de cada aplicação
às aplicações exibidas, enquanto as visões de projeto preservam a cobertura da stack.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; ligações de propriedade exibem **Provisionado para**. Ligações tracejadas de dependência descrevem
configuração, não tráfego medido. Userinfo, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível geram uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e os contêineres deste daemon com observações de stacks remotas
entre projetos; um workspace de projeto restringe esse inventário. Isto não é um rastreamento de pacotes: conexões arbitrárias
criadas apenas no código da aplicação não são inferidas, e a
configuração atual pode diferir de um processo que ainda não foi reiniciado. Um contêiner
verde confirma apenas a saúde reportada, não a conexão de cada consumidor a ele.

A CLI retorna a mesma evidência:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidores e provedores reservam espaço para as ligações e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também oferece
uma representação textual. O plano de controle aparece uma única vez como workspace do sistema,
e não como um projeto de aplicação vazio. A identidade do pacote o distingue de uma
aplicação de usuário que por acaso se chame `omnitron`.

## Stack tecnológica {#tech-stack}

| Camada | Escolha |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 com `@vitejs/plugin-react-swc` |
| Roteamento | `react-router-dom` 7 |
| Componentes de UI | `@mui/material` (Emotion), com componentes selecionados de `@omnitron-dev/prism` |
| Cliente RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sobre HTTP + WebSocket |
| Gráficos | `Chart` / `useChart` do Prism (ApexCharts carregado sob demanda) |
| Grafos | `@xyflow/react` (topologia, grafos de dependência) |
| Estado | stores `zustand` em `src/stores/` |
| Code splitting | `React.lazy()` por página; xterm carrega com SSH; componentes do Prism usam subcaminhos explícitos |

## Estrutura de arquivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — ativos estáticos entregues sem modificação
- `src/`
  - `main.tsx` — ponto de entrada
  - `app.tsx` — raiz <App/>
  - `routes/` — definição do roteador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console com carregamento sob demanda
  - `components/` — blocos de construção de UI compartilhados
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso às páginas
  - `stores/` — stores de estado do zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos nativos do Node trazidos pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos e permissões. O daemon verifica cada leitura ou ação quando o Console a chama. Após entrar, abra um recurso pelo seu workspace e nome público.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Workspace SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema e Configurações | `/projects`, `/nodes`, `/audit` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de dashboards | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação de projeto local abre na seção **Aplicações** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver suas aplicações, inclusive aquelas observadas
em um nó remoto. No workspace do sistema, o inventário abrange os processos deste daemon.
O resumo contabiliza as aplicações online e as stacks em execução, além de somar a CPU
e a memória residente reportadas para a seleção.

Analise **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto
sua sonda de saúde está falhando. **Saúde desconhecida** significa que o controlador não
tem observação. Falhas confirmadas e aplicações degradadas aparecem primeiro. **Requer
atenção** filtra essas linhas. A tabela completa também traz tempo de atividade e
reinicializações. Com o acesso adequado, um nome local abre aquela aplicação e um nome
remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou
memória na seleção. A partir do Console 0.4.13, o título e a seta compartilham um único
controle de alternância. Usuários de teclado podem focá-lo com Tab e alterná-lo com
Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando
vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém as
últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o
Console exibe o erro e oferece **Tentar novamente**. A consulta periódica pausa quando
a aba está oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome da aplicação ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** mostra as medições do processo e as verificações de saúde. **Logs** mostra as entradas de log e os filtros de nível. Ao abrir **Métricas**, o histórico é carregado. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma aplicação em execução ou atualizar as observações. As ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, com status de runtime, aplicações online
e configuradas e contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra a prontidão, a cobertura e
quaisquer motivos de falha observados. **Runtime** lista aplicações e infraestrutura
juntas. **Releases e histórico** carrega, ao abrir, as evidências de inicialização e os
resultados registrados. **Configuração** mostra a declaração e a política de infraestrutura.
Para um operador com permissão de alteração, essa aba é **Configuração e ações**.
Iniciar, implantar e parar usam os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicações instaladas** aos operadores. A página de detalhes mostra o recibo de cada destino, as aplicações confirmadas e o motivo de falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, no cartão de uma stack ou na página de detalhes, abre um relatório de
prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços, inicia
aplicações, executa comandos de saúde de contêineres nem aplica migrações. O indicador
de progresso aparece imediatamente; os resultados trazem o horário da observação,
motivos individuais e próximas ações. **Requer atenção** oculta as checagens verificadas.
Uma atualização com falha mantém o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes
exigem pull; volumes nomeados ausentes serão iniciados vazios. Bind mounts ausentes
bloqueiam a inicialização em vez de serem tratados como um diretório de configuração
vazio utilizável.

O diagnóstico somente leitura usa as declarações de bootstrap salvas e a configuração
estática atual da aplicação. Declarações ausentes ou alteradas permanecem não
verificadas. Administradores podem usar **Atualizar declarações…**, que importa
explicitamente código confiável do projeto em processos isolados, e então repetir o
diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks
remotas, valida a configuração e o posicionamento, mas deixa explicitamente os
pré-requisitos do host de destino como não verificados; nunca usa o Docker desta
estação de trabalho como evidência para um nó remoto. Use os diagnósticos de Nós e
`omnitron infra inspect project/stack` para obter as evidências complementares de RPC e
dos serviços do host. Credenciais de banco de dados, esquema, migrações e inicialização
bem-sucedida da aplicação permanecem fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e
**implantações online / configuradas**, respectivamente. Um projeto com uma stack
remota em execução e uma stack local parada mostra `1/2 stacks`, e seis aplicações
declaradas em ambas as stacks mostram `6/12 apps`. Selecionar apenas a stack local
resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicações da mesma resposta
de inventário; respostas atrasadas não podem substituir os contadores de outro workspace.
Observações com falha mantêm suas contagens com um marcador de desatualizado. O menu do
workspace mostra a quantidade configurada de stacks para projetos inativos em vez de
apresentar um status não observado como ao vivo.

O cartão de release de uma stack local rotula sua escolha durável como **Selecionada**.
Abra **Implantar release…** para verificar uma release. **Preparar release** verifica
seus arquivos antes de uma janela de manutenção. Se as declarações da candidata
estiverem ausentes ou desatualizadas, um administrador pode escolher **Atualizar
declarações…** para aquela release e stack. A caixa de diálogo verifica a admissão
novamente após a captura. **Inspecionar stack** abre o destino quando os processos
atuais precisam parar. Após uma parada confirmada, **Implantar** inicia o código
selecionado. **Usar árvore de trabalho…** aparece em stacks locais paradas que permitem
inicialização a partir do código-fonte. Essa opção inicia a stack a partir do diretório
registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas as aplicações.
A confirmação passa a ser **Parar aplicações**, e o inventário rotula os recursos
preservados como **Contêineres mantidos**. Com a opção desativada, **Parar stack** remove
os **Contêineres a remover** listados após o encerramento das aplicações. Alternar entre
modos descarta a revisão anterior e obtém um novo digest; a confirmação permanece
desabilitada enquanto a revisão substituta estiver carregando, incompleta ou não tiver
suporte do controlador. Um visualizador pode inspecionar o mesmo inventário, mas não
pode executar nenhum dos dois tipos de parada. Contêineres mantidos permanecem visíveis
nos diagnósticos de runtime mesmo quando o status da aplicação é **Parada**. Nenhum dos
modos limpa a release selecionada, e ambos desativam a retomada automática de aplicações
até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual da aplicação e
qualquer evidência de release fornecida pelo proprietário descrevem a execução real. Um
registro de transferência ou um ID selecionado, isoladamente, não comprovam que todo
processo em execução carregou aquela release. Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para ver os limites da CLI e de recuperação de dados.

### Logs {#logs}

O visualizador global abrange logs de aplicações locais e replicadas. Selecione exatamente
um identificador de aplicação e, opcionalmente, um nó remoto registrado. O padrão continua
sendo o log do daemon; escolher **Todas as aplicações** remove esse filtro de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto o nó
do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto de
produção não está registrado na máquina local. Os mesmos diagnósticos mostram o veredito
de saúde e as verificações individuais de cada aplicação, separadamente do status do
processo: um processo online ainda pode ter uma fila de e-mail não saudável.

Os diagnósticos reportam transporte RPC, autenticação, atualidade do heartbeat e temporização de novas tentativas separadamente do backlog de replicação e das confirmações. Falhas de leitura mantêm sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos mostram contagens separadas de verificados/restaurados; um diário de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay opcional de telemetria. Todo nó
atualizado expõe sua observação de relay: um controlador pode reportar um agregador local
de banco de dados; um worker reporta explicitamente **não aplicável** e aponta para a
replicação durável. Um endpoint ausente em um backend mais antigo permanece
**indisponível**, assim como erros de autenticação e conectividade. CLI e Console
interpretam o mesmo contrato; a ausência nunca vira uma leitura fictícia de saúde ou
perda zero.

O modo ao vivo consulta `OmnitronLogs.streamLogs`; intervalos de tempo e páginas mais
antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação, nível e
rótulo. A pesquisa de aplicação, nó e mensagem permanece visível. **Filtros** expande
rótulos, níveis, intervalos de tempo e o comando CLI copiável; sua contagem mostra os
grupos ativos de filtros avançados mesmo quando recolhido. Recolher esse painel não
redefine a consulta. As mensagens ocupam uma linha separada em telas estreitas e
expandem com Enter, Espaço ou ponteiro, inclusive entradas sem metadados estruturados.
As cores de texto e severidade seguem o tema claro ou escuro ativo. A pesquisa
corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível
corresponde exatamente a cada nível selecionado nas visualizações ao vivo e históricas.
Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade
reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro ranqueado da CLI como `--level warn` também abrange
severidades mais altas. Expanda uma linha para inspecionar seu nó de origem e os
metadados estruturados.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo selecionado de aplicação/nó. Filtros de pesquisa, nível e tempo não fazem
parte desse comando base; a opção `--grep` da CLI é uma expressão regular.

### Métricas {#metrics}

**Métricas** usa gráficos do Prism para CPU e memória residente, com janelas de
5 minutos, 15 minutos e 1 hora. Os intervalos agrupados (buckets) são médias de
10 segundos, 30 segundos e 1 minuto, respectivamente. Os rótulos de horário usam
o fuso horário local do navegador; os valores em bytes usam unidades binárias
(KiB, MiB, GiB). A CPU não é limitada a 100%.

No espaço de trabalho do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações nas stacks selecionadas, usando o mesmo inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da aplicação e do nó de origem. Os aliases de stacks remotas são resolvidos a partir das implantações de stack e do registro de nós; um nome de aplicação igual em outra máquina fica fora da contagem. O modo padrão exibe o valor consolidado de cada aplicação; as linhas de processos-filhos são opcionais e não devem ser somadas ao consolidado da aplicação-pai.

- Selecione o chip de uma série com o ponteiro ou pelo teclado para ocultá-la ou exibi-la.
- **Dados** abre uma tabela rolável pelo teclado com o valor mais recente, média,
  pico, contagem de amostras e horário da última amostra. A média e o pico
  descrevem os buckets retornados, não extremos brutos em nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha
  têm estados diferentes; atualizações com falha mantêm o gráfico anterior com um
  aviso visível.
- **Ao vivo** controla a consulta periódica (polling) de 10 segundos. A atualização
  manual continua disponível. Alterar o escopo ou a janela carrega essa seleção uma
  vez, mesmo quando o modo Ao vivo estiver pausado.
- A ingestão de logs é explicitamente global ao daemon. O painel opcional
  **Armazenamento de logs** mostra contagens cumulativas de todos os projetos,
  independentemente da janela de tempo selecionada. A varredura desse armazenamento
  só é executada enquanto o painel está expandido, no máximo uma vez por minuto
  automaticamente.

Use o [Construtor de Painéis](#dashboard-builder) em qualquer um dos espaços de trabalho para compor painéis.
Seus gráficos de CPU e memória usam as mesmas observações retidas que a página **Métricas** do projeto.

### Topologia {#topology}

A ação **Espaço de trabalho** abre o [editor de alvos](./topology.md): rascunhos
versionados, validação de posicionamento, evidências de conexão e aceitação
revisada; os alvos aceitos são separados da configuração de implantação e
reinicialização; o editor não executa migrações em tempo de execução.

`/topology` é um diagrama de implantação construído a partir de `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Ele mostra as
máquinas, aplicações, serviços provisionados e o gateway da stack selecionada.
As arestas representam posse/dependências declaradas de serviço, não tráfego de
rede observado. Uma leitura incompleta é rotulada explicitamente.

O gráfico abre em uma escala legível (100% quando um cartão cabe na tela), em vez
de encolher todas as implantações para caber na janela. Cartões compactos do Prism
mostram nome, estado e leituras principais; listas de processos, identificadores de
imagem e configuração completa permanecem no inspetor. Gráficos de dependência usam
faixas de consumidor/provedor com um corredor livre para roteamento; em telas
estreitas, elas se tornam uma única coluna. Gráficos sem evidências de dependência
usam uma grade compacta. O inspetor Conexões explica as evidências de cada ligação.

A barra de ferramentas oferece busca de nós, visualizações em gráfico e em lista,
zoom, bloqueio de posicionamento, tela cheia e atualização. **Ajustar gráfico**
mostra todos os nós. Clique na porcentagem para voltar a uma escala legível.
Arraste o canvas para deslocar a visualização, faça o gesto de pinça para aplicar
zoom ou segure Ctrl/Command enquanto rola para aplicar zoom. Quando o canvas está
em foco, as teclas de seta deslocam a visualização, `+` e `-` aplicam zoom, `0`
ajusta o gráfico e `1` restaura uma visualização legível. O minimapa tem uma margem
interna ao redor de sua área visível e aparece quando o canvas tem espaço
suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de
seta. Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** evita
movimentos acidentais. Os posicionamentos persistem entre atualizações periódicas
e recarregamentos neste navegador para o projeto e a stack selecionados. **Organizar nós**
limpa esses posicionamentos e restaura o layout responsivo. Buscar ou selecionar um
nó o traz para a visualização em uma escala legível. Arrastar um cartão altera apenas
sua posição no mapa.

As ligações declaradas usam portas distintas e contornam cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma
coluna usam o espaço livre ao lado deles. Canvas amplos posicionam grupos de
implantação lado a lado. Telas estreitas apresentam uma coluna. Selecione um nó
para destacar suas ligações imediatas ou escolha **Focar ligações** para isolá-las.
Abra **Conexões** para ver as evidências registradas. Se um cartão bloquear uma
rota, seu relacionamento continua disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do gráfico em janelas largas e uma folha
modal em janelas estreitas. As abas do Prism oferecem as seções disponíveis: visão
geral, conexões, configuração, métricas e logs. O histórico de CPU/memória de apps
locais vem do serviço de métricas, não de amostras inventadas quando a gaveta é
aberta. As leituras são atualizadas com o polling; alterar o escopo limpa a
seleção anterior. A capacidade desconhecida do host não é renderizada como um
medidor. Os controles de ciclo de vida locais seguem as permissões do Console;
aplicações remotas continuam sendo gerenciadas por meio de sua stack proprietária.

### Contêineres {#containers}

`/containers` no espaço de trabalho do Omnitron mostra o inventário Docker deste
controlador, incluindo contêineres do plano de controle e não atribuídos. Em um
projeto, **Todas as stacks** mostra os contêineres locais pertencentes a esse
projeto e links para suas stacks remotas. A seleção de uma stack local restringe
a tabela aos seus rótulos de propriedade registrados. **Total local** conta as
linhas nesse escopo.

Selecionar uma stack remota ou de cluster mostra a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada
linha disponível mostra o serviço e o contêiner, com suas portas informadas, ciclo
de vida, integridade (health) e configuração inicial. Um nó pode informar um
inventário vazio. Um inventário indisponível mostra sua cobertura e qualquer motivo
informado. Expanda **Serviços configurados** para inspecionar declarações cujo
estado em tempo de execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do store
compartilhado do projeto. Localizações desconhecidas mostram um estado de
carregamento; leituras com falha explicam o erro e oferecem Tentar novamente. A
página nunca trata metadados de stack indisponíveis como prova de que não existem
stacks remotas. A barra de status controla a atualização contínua, e leitores
concorrentes compartilham uma única requisição.

O inventário mostra o status observado, a imagem, a integridade, as portas
publicadas e o escopo. **Não informado** não comprova integridade. Inspecione os
logs a partir de uma linha. Iniciar, parar, remover e carregar logs exibem
progresso no contêiner afetado e impedem ações duplicadas simultâneas. Após uma
solicitação de ciclo de vida, o Console atualiza o inventário observado antes de
habilitar outra ação. Um timeout ou uma desconexão de RPC significa que a
confirmação não está disponível: a operação pode já ter sido concluída. O Console
mostra essa incerteza e nunca reexecuta a mutação automaticamente. Se a atualização
também falhar, a tabela mantém o último inventário com um erro de leitura separado;
inspecione o estado atual antes de tentar novamente. Outras falhas mantêm o motivo
informado. As ações de ciclo de vida continuam obedecendo a papéis (roles) e
propriedade. Um indicador **Somente leitura** explica restrições de cluster ou
plataforma; coloque-o em foco para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no espaço de trabalho do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou uma stack para filtrar a tabela. Uma stack registrada com um proprietário conhecido traz um link para a stack desse projeto. Abra **Stacks** para inspecionar seu estado atual, **Releases** para selecionar um build ou **Auditoria** para o histórico completo de eventos.

A tabela padrão mostra a última inicialização registrada por stack, incluindo
origem, ator e release quando registrados. Ela não comprova o que está em execução
agora. A tabela separada de apps legados preserva registros mais antigos, cujos
rótulos de versão solicitados e status de sucesso não comprovavam a implantação de
um artefato. Seu antigo caminho de mutação está desabilitado tanto na RPC quanto
no Console; use o fluxo de release/stack para implantar ou retornar a uma release
anterior.

As observações de transferência seguem o projeto e a stack selecionados, incluindo
configurações importadas. Cada linha mostra o nó, o app, a última fase e a mensagem
de diagnóstico. **Detalhes da transferência** expõe o ID da operação, o horário da
observação e qualquer ID de release. Uma observação desatualizada ou interrompida
mostra que a conclusão é desconhecida. Controladores anteriores podem retornar
observações sem atribuição, que ficam em uma lista expansível separada. A página
solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe as
mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas de todos os espaços
de trabalho. Quando a barra de status mostrar uma contagem em disparo, selecione-a
para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também
funciona a partir de um espaço de trabalho de projeto. O link da barra de status
exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações de área de trabalho e sonoras usam a permissão de leitura de
alertas ativos. A primeira leitura bem-sucedida registra o que já está em disparo.
Alertas subsequentes com severidade igual ou superior à selecionada em
**Configurações** podem notificar você em qualquer página, inclusive em uma aba em
segundo plano. Revogar o acesso ou sair da conta descarta as leituras pendentes.
Uma sessão recém-autorizada começa com sua própria lista de alertas ativos.

A lista ativa mostra até os 100 alertas em disparo mais recentes, com severidade,
mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser
resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção
mostra que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem,
cada um, a permissão correspondente.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. Desde a versão 0.4.13, o espaço de trabalho selecionado filtra as definições pelos seus alvos atuais e as execuções pelos alvos salvos na admissão. Uma definição com alvos em várias stacks aparece em cada espaço de trabalho correspondente. Um recibo legado que contenha apenas um projeto aparece em **Todas as stacks** desse projeto. Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Rastreamentos {#traces}

`/traces` — visualizador de rastreamentos distribuídos. Lista de rastreamentos com
filtros, visualização em cascata (waterfall) de rastreamento único e visualização
de mapa de serviços. Baseado em `OmnitronTraces`.

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, hostname e registro de data e hora (timestamp) da última vez em que foi visto.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos — baseada
  em `getUptimeBar`).
- O horário da última verificação de integridade (health check) registrada é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Uma leitura de histórico indisponível mantém a última evidência e mostra um aviso.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- **Diagnosticar** informa a participação no cluster e as operações de destinatário anunciadas por esse backend. A ausência de evidência de participação de um daemon mais antigo é mostrada como desconhecida.

Em **Nós → Atualizações gerenciadas de backend**, um administrador escolhe o build
e a ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui
um runtime selado correspondente para cada servidor. A preparação retorna um link
imediatamente e mostra o progresso da qualificação. Revise o candidato, o
proprietário e o alvo de rollback de cada servidor antes de escolher **Aplicar
plano revisado**. Os visualizadores podem reabrir o recibo para ver o que foi
concluído e onde a execução parou. Consulte [transferência de controle da frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para preparação de artefatos, comandos da CLI e recuperação.

### Projetos {#projects}

`/projects` — lista de projetos registrados. Adicione, escaneie ou remova projetos. O seletor do cabeçalho lista esses projetos.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado da malha quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** consulta os dados a cada cinco segundos enquanto a aba estiver visível. Pause para comparar números ou use **Atualizar instantâneo do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o próprio instantâneo pela malha autenticada. Ambas as pontas devem dar suporte a essa leitura. Se um nó mais antigo recusar a credencial da malha, a página indica o nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo próprio host.

Carga de CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** apresenta o tempo de atividade do host e do daemon, a memória do processo, o build reportado e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em peers atualizados, a taxa agrega as interfaces externas ativas assim que houver amostras disponíveis. Peers mais antigos reportam seu escopo original de amostragem de rede.

Um instantâneo parcial identifica cada coletor ausente e o respectivo motivo. Um peer indisponível mantém sua própria última observação com um aviso. Trocar de host limpa a leitura anterior. Um instantâneo com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo instantâneo com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, tempo de execução do controlador ou alertas ativos. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Os painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para uma posição anterior ou posterior, ou removê-lo. Essas ações funcionam pelo teclado. Os cards são reorganizados em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Os gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma falha na solicitação de alertas não pode virar uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz a leitura uma vez. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console que recebe a importação.

### Configurações {#settings}

`/settings` — conta atual, alteração de senha e preferências do sistema.

## Fluxo de autenticação {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

O token de acesso é mantido em `sessionStorage` sob a chave `omnitron_token` (por meio do `SessionTokenStorage` do Prism). O logout limpa esse token e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de transporte. Os IDs de sessão continuam sendo credenciais ao portador; o encerramento de sessão autenticado verifica adicionalmente a propriedade.

## RBAC na interface {#rbac-in-the-ui}

A webapp usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decorators RPC ativos e das regras de autorização. Não existe uma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas somente quando o método de leitura subjacente é concedido |
| Controles e diálogos de mutação | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de método da conta atual; os controles de contas de administrador exigem suas próprias concessões |
| Workspace SSH | Apenas administrador, com verificações ao vivo de sessão e propriedade em cada operação |
| Configurações | Preferências da conta/sessão atual e alteração de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação somente de guarda do Prism. Uma verificação ausente ou com falha não concede nada. O daemon aplica a autorização de forma independente em cada solicitação. Consulte [Acesso ao Console](./access.md) para ver limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

A webapp usa `OmnitronEvents` para atualizações em tempo real:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

O Console usa dois transportes para uma única API do Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/`. Os eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer do Netron e realiza a inscrição por meio de `OmnitronEvents`.

A webapp se inscreve por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta a store compartilhada de tempo real. A barra de status mantém uma inscrição durante toda a sessão autenticada no Console, incluindo o acesso direto a Acesso, Arquivos ou Terminal. As inscrições de página compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que a autenticação e a inscrição de eventos foram bem-sucedidas. **Polling** significa que o push está indisponível e consultas periódicas limitadas fornecem as atualizações. Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada anteriormente não pode deixar um indicador Ao vivo desatualizado para trás. O encerramento de sessão e as sessões revogadas fecham suas inscrições. Essas regras se aplicam a todas as funções autorizadas.

## Modos de build e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, de modo que o servidor de desenvolvimento Vite faz proxy para o daemon (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket do Netron no daemon (`:9802`). O daemon já deve estar em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente na porta `9810`, fora do intervalo `9800`–`9803`. Ele costumava solicitar a `9802` — a porta WebSocket do daemon —, portanto não conseguia iniciar enquanto o daemon com o qual precisa conversar estava em execução, e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta usada no build de produção — a migração `001_initial_schema` cria inicialmente um único usuário `admin` com senha `admin` na primeira inicialização do daemon, e a senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre ao loopback enquanto essa credencial inicial permanecer em uso. Um master recusa o registro público TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado vai para `webapp/dist/`. Ele **não** é servido diretamente pelo daemon — `omnitron webapp start` inicia um contêiner `omnitron-nginx` que monta `dist/`, serve o conteúdo na porta `:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon (`:9801`) e de `/ws` para o transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação enquanto o Console estiver atendendo tráfego, use o [build isolado](#publishing-console-updates) a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC. `OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master; copiar os assets do navegador não os ativa. Planeje a reinicialização do daemon em torno das cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e, em seguida, troque os assets servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status e o estado dos processos filhos de cada aplicação, não apenas a contagem agregada de aplicações online. Verifique se os executáveis nativos ainda existem, se o grafo de dependências instalado resolve a instância pretendida do Titan e se as verificações de runtime imutável passam. Processos de longa duração podem permanecer saudáveis depois que suas dependências em disco se tornam incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um instantâneo consistente do banco de dados, os lockfiles e os artefatos reais de dependência. Uma revisão de código-fonte ou um manifesto de hashes sozinho não consegue reconstruir um runtime vinculado ao desenvolvimento que não foi arquivado. Não substitua o hash de integridade antigo de um experimento para admitir novas dependências; registre uma continuação distinta e retenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`, compare cada processo anteriormente em execução com a linha de base e verifique a saúde da aplicação além do status do processo. Exercite as visualizações de administrador, operador e visualizador, a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se as alterações de confiança e os eventos de ciclo de vida do terminal aparecem em Auditoria. Remova contas de teste temporárias e feche shells de teste após a verificação.

### Abrir a webapp {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` que serve os arquivos estáticos e o gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre a webapp em execução no navegador do sistema (inicia primeiro se estiver parada) |

Todos os comandos de ciclo de vida do Console oferecem suporte a `--json`, retornando um único resultado estruturado sem texto de progresso. Uma etapa posterior que falhe após uma inicialização bem-sucedida é reportada como `outcome: "applied"`, em vez de dar a entender que o Console foi interrompido novamente. Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner; consulte [Saída da CLI e resultados de ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projeto {#project-switcher}

O cabeçalho exibe o workspace indicado pela URL atual. Use o menu de workspaces para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na leitura inicial exibe o erro e uma ação para tentar novamente. Quando uma atualização falha após um sucesso anterior, as páginas que retêm a última observação a marcam como desatualizada. A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta tardia da visualização anterior não pode preenchê-la novamente. Verifique o workspace atual e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Code-splitting** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em um intervalo e a store compartilhada de tempo real com `zustand` aplica os eventos recebidos por push; não há camada de cache TanStack/React Query.
- **WebSocket** para assinantes de `OmnitronEvents` — um socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota carregada sob demanda em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou projeto da página, as permissões de RPC exigidas e o suporte ao filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rota leem a mesma definição. Use o construtor compartilhado de URL de workspace para links direcionados a recursos.
3. Leia os dados por meio do serviço Netron tipado em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e a função com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação; para segredos reais, `OmnitronSecrets` no daemon é o lugar certo.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents` já emite a mudança, use-o — isso evita muitas idas e voltas de RPC ao daemon.
- **Contornar o `AuthGuard`.** Toda rota protegida deve ficar sob o wrapper `<AuthGuard>`; verificações de autenticação avulsas por página acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço tipados de `src/netron/client.ts` — eles enviam o token bearer e fornecem tipagem de ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e funções {#ssh-and-role-administration}

O [Workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão antes de colar e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para toda função humana. Administradores podem criar contas, alterar funções e revogar sessões. Alterações de conta e seus respectivos registros de auditoria são confirmados juntos; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha (breadcrumb) para localização e navegação. Um título de nível um oculto e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pais da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo na barra lateral identifica a seção responsável pelo recurso aberto. Os breadcrumbs pais levam a inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com seu workspace e filtro originais.

O shell da aplicação ocupa a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia gerenciam a própria rolagem interna. A barra de status oculta progressivamente os detalhes secundários em telas estreitas, mantendo a saúde da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Ações disparadas pelo usuário respondem imediatamente no ponto em que foram acionadas. O componente compartilhado `OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo de espera decorrido; os botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o status informa explicitamente que ainda está aguardando confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem uma atualização falada a cada segundo; as preferências de movimento reduzido são respeitadas.

Conexão e encerramento de SSH, abertura e salvamento de arquivos, controles de transferência, alterações de conta e função, importações de stacks, leituras, planos e alterações de topologia, salvamento de definições de automação, limpeza de releases e atualização manual de nós usam esse feedback. Os erros permanecem na caixa de diálogo ou no workspace onde a operação foi solicitada. Mutações não são repetidas automaticamente. Um tempo limite de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode reter a última leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. As transferências mantêm o progresso de bytes e arquivos vindo do daemon; um upload aguardando publicação não indica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: confirmação imediata, estado de espera fiel à realidade, resultado confirmado ou falha acionável e detalhes sob demanda. Mantenha o feedback principal ao lado do controle iniciador; evite banners e caixas de diálogo duplicados. Conclusão desconhecida é um estado distinto, nunca sucesso ou uma porcentagem inventada. Foco de teclado e anúncios acessíveis de status fazem parte da ação, não de um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e os mesmos IDs de diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner nem uma mensagem de erro em inglês constituem um contrato de automação.

### Lendo um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido continua a linha selecionada em uma única superfície, com um destaque fino para o nível e o contexto alinhado e separado por divisórias sutis. Mensagens de várias linhas preservam as quebras de linha e tokens longos quebram dentro da viewport. Em janelas estreitas, a mensagem passa para baixo do horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

**Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Os campos da aplicação, os horários do evento e de captura, o stream de origem, o trace e os rótulos permanecem legíveis sem abrir um cartão JSON. **Evento bruto** expõe o registro original completo, incluindo a sequência de captura e os metadados de recebimento. **Copiar JSON** copia esse registro e informa falhas na área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro de `TableViewport`. Foque uma região nomeada da tabela para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação fica fora das linhas roláveis e se reorganiza quando o contêiner está estreito. `maxHeight` limita as linhas, não a paginação. O Console atribui uma largura mínima legível às tabelas operacionais largas em vez de espremer suas colunas na janela.

Auditoria é um histórico exclusivo para administradores com ações do plano de controle entre projetos; o seletor de workspace não a restringe. Os filtros de recurso, ação e ator são explícitos. Cada linha exibe timestamp compacto, ação, resultado e ator. Expanda-a com um clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e os detalhes estruturados por meio do mesmo renderizador de campos usado nos logs da aplicação. Escape recolhe os detalhes. Identificadores longos quebram dentro da linha.

Os selos de ator mantêm a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP admitidos pelo socket Unix privado), **Sistema** (ação do próprio daemon), **Serviço** (outra entidade do plano de controle) e **Usuário** (uma conta do Console). A identidade completa armazenada permanece disponível nos detalhes; um selo não inventa um nome de usuário nem mescla entidades distintas.

**Carregar mais antigos** congela a página visível e continua a partir do ID do último registro. O servidor ordena empates de timestamp por ID e compara timestamps dentro do PostgreSQL, de modo que a menor precisão de timestamp do JavaScript não possa pular registros. **Retomar** ou **Atualizar** retorna à página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e saudável. Os detalhes estruturados têm tamanho limitado e as credenciais são ocultadas tanto na gravação quanto na leitura, incluindo arrays aninhados de registros antigos. Marcadores históricos `[object]` não conseguem recuperar informações que nunca foram armazenadas.

Acesso usa um menu compacto de ações de conta, uma referência recolhível de funções e uma busca de permissões com opção de limpar e um estado explícito para ausência de resultados. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. Caixas de diálogo preenchem viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram linha, pares de formulário ficam empilhados em janelas pequenas e ações secundárias de conta devolvem o foco do teclado ao seu gatilho quando dispensadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; simplesmente abrir um menu ou formulário não a executa.

A seleção de workspace usa o mesmo menu do MUI e o mesmo espaçamento do Prism que as ações de linha, controles Select e menus de contexto. Os grupos de menu têm espaçamento simétrico nos divisores, e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta movem entre os itens; Home/End alcançam as extremidades. **Adicionar projeto** abre o formulário de registro existente e só é exibido com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto `test/webapp` quanto os testes junto ao código em `webapp/src` usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão de nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar uma definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

O **Agent Studio** conecta um operador a uma equipe por meio de conectores locais de assinatura. No workspace de sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a uma stack. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o modo watch usa a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada de um projeto registrado. Isso não redescobre uma configuração não relacionada a partir do diretório de trabalho de quem fez a chamada. Observadores de build para aplicações registradas aparecem no mesmo status de watch que os observadores de arquivos clássicos.

Leituras de definição, builds iniciais e recompilações em modo watch resolvem rótulos de origem do compilador e diagnósticos em relação à entrada de origem. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte de pacotes do workspace é compilado sob a mesma política de resolução; pacotes instalados mantêm sua identidade de dependência em tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) fornece dois locais de nó independentes com abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e as viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado somente quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de uma chave A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desativar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos detectados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada para tentar novamente.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de transmissão exportados por `@omnitron-dev/omnitron/dto/services`. A cobertura de backup, as consultas de auditoria, a saúde dos nós, o progresso de rollout e o progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações existentes de tipos de serviço permanecem disponíveis para compatibilidade. A verificação de tipos do Console não carrega implementações do daemon, do banco de dados ou de serviços, e um teste de regressão do grafo do compilador impõe esse limite.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build`
faz a verificação de tipos e o build em um diretório temporário antes de
publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca deixa o Vite
esvaziar o diretório servido pelo nginx.

Os assets com hash são admitidos antes que o novo HTML seja substituído de forma
atômica, enquanto o diretório montado permanece no lugar. As URLs existentes não
podem ter seus bytes alterados. O publicador mantém pelo menos três gerações e
um período de carência de sete dias; a limpeza remove apenas arquivos registrados
em seu registro de publicação cujos bytes permaneçam inalterados. Ela nunca
remove arquivos não relacionados. Esse registro e um bloqueio exclusivo de
escrita ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado à
força deixa um bloqueio com seu PID para inspeção; verifique se o processo parou
antes de removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console pré-compilado completo antes de
congelar; um pacote intencionalmente headless omite `webapp` por completo. Nunca
altere um runtime selado para adicionar assets ausentes: prepare um artefato
completo, verifique-o, ative-o em seguida por meio do fluxo de trabalho de
[handoff do backend](./backend-handoff.md) e reconcilie o contêiner do Console
com `omnitron webapp start`.

Apenas respostas bem-sucedidas de assets são armazenadas em cache: URLs com hash
de conteúdo são imutáveis; assets sem hash exigem revalidação após uma hora.
Respostas com falha, incluindo chunks ausentes (404), usam
`Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente
mantenha o navegador em uma rota com falha após a recuperação. Navegadores que
armazenaram essas falhas em cache de versões anteriores podem precisar de um
recarregamento forçado.

Uma aba aberta mantém o build carregado. O Console compara seu ID de build com a
versão em `/console-version.json` usando o
[monitor de atualizações do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build
  diferente.
- **Não foi possível carregar esta página.** Falha ao carregar um recurso.
  Verifique a conexão antes de presumir que há um novo build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu
rascunho e verifique qualquer operação pendente antes de escolher
**Recarregar**. A proteção contra alterações não salvas do editor de arquivos
também se aplica a um recarregamento explícito. O Console não atualiza a página
nem repete um comando automaticamente.

A partir da raiz do código-fonte do Omni, use
`pnpm exec xec build-console --out-dir` com um novo destino para verificar,
empacotar e carimbar um candidato. Para publicar a partir de um checkout
revisado, execute o comando a seguir. Ele executa o build novamente e atualiza o
`webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, o bloqueio e os assets para recuperação.
Uma atualização apenas do Console não reinicia o daemon, as aplicações nem os
workers de experimento. A atualização do código de backend continua sendo uma
[operação de manutenção do daemon](./daemon.md#updating-a-source-runtime)
separada.

O Console configura o motor de gráficos usado pelo Prism com os renderizadores
de linha/área e barras, legendas, interação por teclado, barra de ferramentas,
exportações e anotações. Outros consumidores do Prism mantêm seu motor padrão.
Adicione novas importações de gráficos em `src/charts.ts` do Console ao
introduzir outro tipo de gráfico. Os chunks do MUI/Emotion preservam a ordem de
inicialização do código-fonte; teste o aplicativo compilado em um navegador após
alterar regras de chunking, e não apenas com um código de saída bem-sucedido do
empacotador.

A suíte de regressão do publicador inclui substituição interrompida de HTML,
assets de abas abertas existentes, conflitos de URL imutável e retenção
limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos do nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda
**Histórico antes dos recibos · cobertura e lacunas** para ver cada intervalo
de origem auditado, linhas verificadas/esperadas, registros existentes e
restaurados, horário da verificação, precisão retida e histórico anterior
indisponível. Isso usa as mesmas evidências que `omnitron node check`; consulte o
[procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível
mostra sua explicação, o horário da verificação e uma fonte de comprovação
separada. A auditoria original permanece disponível; nenhum aviso não resolvido
é limpo por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo consulta em intervalos de dois segundos com uma janela
limitada de até 50 eventos correspondentes por consulta e mantém até 2.000
linhas no navegador. Uma janela preenchida é marcada explicitamente: um pico
pode exceder o que o acompanhamento exibe. Use um intervalo de tempo histórico e
paginação para acessar o registro completo retido no banco de dados, incluindo
eventos que chegam atrasados com timestamps de origem anteriores. Os indicadores
de captura/journal e de confirmação do banco de dados descrevem o armazenamento
durável independentemente dessa exibição limitada. Um indicador de ingestão
saudável não afirma que todas as linhas armazenadas estejam na tela no momento.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e nos detalhes da stack
combina o inventário existente do projeto com o histórico de implantações. Ela
mostra, para cada stack, a contagem real de aplicações em execução/configuradas
e se os nós estão acessíveis. A última implantação registrada aparece datada e
com link separado. A contagem de artefatos armazenados no controlador usa o
filtro de projeto selecionado. Gerar um artefato não inicia uma stack.

**Histórico: teste** é um rótulo histórico neutro.
**Git: nenhum branch remoto** descreve uma observação do controle de versão no
momento do build, não uma implantação local. Processos que não atestam sua
release atual mostram **Release atual não reportada**. Leituras com falha e nós
inacessíveis permanecem como desconhecidos. As atualizações de inventário
reutilizam o store compartilhado do workspace; trocar de projeto descarta
respostas atrasadas do workspace anterior.

Os recibos de inicialização verificados aparecem separados do histórico de
implantações, com cobertura por nó e motivos concretos para evidências ausentes
ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação
explícita somente leitura com os pacotes arquivados retidos. A ação mostra o
progresso e mantém seu resultado com timestamp separado da identidade de
inicialização: arquivos instalados modificados, releases base ambíguas e backends
de nó sem suporte não se tornam uma release verificada em execução. Pontos de
entrada correspondentes são rotulados como verificações parciais, não como
integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para a mesma comparação sob demanda em disco. Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para os limites das evidências, o JSON e os códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície do operador no terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs que o
  webapp consome
- [Arquitetura](./architecture.md) — onde o webapp se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` usado pelo webapp, além de alguns componentes de
  UI selecionados (a maior parte da UI é feita em MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC
  subjacente para navegador sobre o qual o cliente netron do Prism é construído
