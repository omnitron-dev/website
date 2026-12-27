---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, leia prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura da CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique a instância e a geração dele. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando o
Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário se ele estiver parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações ficam disponíveis.

## Leia um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma compilação de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Overview**, compare **Process** e **Health**
   para `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Overview**. Quatro de cinco verificações passam. A fila de índice
   relata 42 documentos aguardando, sendo o mais antigo enfileirado há 35 segundos.
3. Abra **Metrics**. Três requisições retornaram 5xx desde que o processo
   foi iniciado. O bloco de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível determinar a data dos erros apenas a partir desse total.
4. Use **View logs** na visão geral da aplicação para inspecionar o intervalo
   ao redor do aviso. Verifique se a fila está
   sendo drenada antes de considerar uma reinicialização. A contagem sozinha não diz
   se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um dos nomes diferir do seu destino
atual, troque de workspace primeiro.

### Qual inicialização estou lendo? {#which-launch}

No cartão local da aplicação, leia **Runtime → Generation** junto com o
handle do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após uma
reinicialização. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura cobre | O que fazer em seguida |
| --- | --- | --- |
| **Overview** | Estado do processo e prontidão são separados. Um relatório de outra geração não pode verificar esta inicialização. | Leia avisos e falhas primeiro. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar nos resultados anteriores. |
| **Logs** | O acompanhamento segue o handle local da aplicação. Ele pode abranger várias inicializações. | Compare os horários com a inicialização. Use **Pause** para ler uma janela estável e **Refresh logs** para buscar uma vez. |
| **Metrics** | O agregado vale para o handle local. O histórico de CPU e memória exige uma permissão separada. | Escolha **History** e depois **Data** para ver os valores mais recente, médio e de pico. Um traço significa ausência de amostra atual. Um zero significa um zero medido. |

**View logs** move o foco para a aba Logs. Adicione aos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projects** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topology** ficam disponíveis nos dois workspaces e mostram o inventário correspondente.

Por exemplo, suponha que tanto o projeto `reports` quanto o `billing` executem uma aplicação chamada `api` em uma stack `dev`. A partir do **Overview** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Applications** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento todos identificam a mesma aplicação. O botão Voltar do navegador retorna ao workspace de onde você veio.

Escolha **All stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao projeto de build dela e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho mostra apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartão e linha colocam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés de cartão mantêm esses comandos comuns
juntos na extremidade final, e os grupos quebram linha em telas estreitas. Controles somente com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de overflow usam o componente compartilhado `RowActions`: comandos comuns primeiro,
comandos destrutivos por último atrás de um separador. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de papel, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos independe do
cursor. A paleta de comandos usa a mesma navegação autorizada da barra lateral.
Os comandos de teclado invocam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / retroceder entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Up/Down, Home/End, Page Up/Down | Navegar pelas linhas; Enter abre, Space seleciona, Escape retorna à janela de visualização |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel na lista de arquivos dele; alternar A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Left/Right, Alt+Left/Right | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topologia | 0, 1 | Ajustar o grafo, restaurar escala legível |

Entrar em um painel de arquivos via Tab a partir da barra lateral, F6 ou foco programático posiciona o foco na
lista de arquivos dele, assim como selecionar uma linha com o ponteiro. Tab então alterna A/B.
Escape entra nas ferramentas do painel, onde a navegação normal por Tab fica disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre abas, ferramentas
e documento desse diálogo, nunca controles em segundo plano. Os demais atalhos e a entrada de texto ficam nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de tecla já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace de Files ou SSH retido e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões significativas. Botões existentes
de busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro ouvinte global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processo/contêiner com relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de
infraestrutura, precedência de ambiente e referências de cofre de stack que o construtor de inicialização.
Diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando nenhuma declaração capturada está disponível,
dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
Ele extrai banco de dados, Redis, S3 e endpoints de serviço declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem links de
cada consumidor; endpoints externos são nós separados com status **configured / unknown**
até haver evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas continuam como
endpoints configurados. A visão do sistema limita avisos de cobertura específicos de aplicação às
aplicações que exibe, enquanto visualizações de projeto mantêm a cobertura da stack.

Selecione um nó e abra **Connections** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; links de propriedade dizem **Provisioned for**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Userinfo, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e contêineres deste daemon com observações
de stacks remotas entre projetos; um workspace de projeto restringe esse inventário. Isso não é uma captura de pacotes: conexões
arbitrárias criadas apenas dentro do código da aplicação não são inferidas, e a configuração
atual pode diferir de um processo que ainda não foi reiniciado. Um contêiner verde
confirma a saúde relatada dele, não a conexão de cada consumidor com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As faixas de consumidor/provedor deixam espaço para links e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também fornece
uma representação textual. O plano de controle aparece uma vez como o workspace do sistema,
não como um projeto de aplicação vazio. A identidade do pacote o distingue de uma aplicação
de usuário que por acaso se chame `omnitron`.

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
| Estado | Stores `zustand` em `src/stores/` |
| Divisão de código | `React.lazy()` por página; xterm carrega com SSH; componentes do Prism usam subcaminhos explícitos |

## Layout do sistema de arquivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — arquivos estáticos entregues sem alteração
- `src/`
  - `main.tsx` — ponto de entrada
  - `app.tsx` — raiz <App/>
  - `routes/` — definição do roteador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console carregadas sob demanda
  - `components/` — blocos de construção compartilhados da UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para builtins do Node trazidos pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**, **Infraestrutura** e **Administração**). O cabeçalho oferece um botão rotulado **Comandos** (`Ctrl/Cmd+K`) e um menu **Conta** que exibe seu nome de usuário e função, opções explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado** e **Sair**. O daemon verifica cada leitura ou ação quando o Console a chama. Após o login, abra um recurso pelo espaço de trabalho e pelo nome público dele. Endereços inválidos ou não autorizados exibem um aviso de indisponibilidade com um link direto para a primeira página inicial acessível, sem repetir consultas negadas; favoritos salvos validam permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema e Configurações | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação local de projeto abre na seção **Aplicações** do respectivo projeto. Uma implantação remota abre a stack que a reporta. Um processo independente pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e a permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver as aplicações, incluindo aquelas observadas em um nó remoto. No espaço de trabalho do sistema, o inventário abrange os processos deste daemon. O resumo contabiliza as aplicações online e as stacks em execução, além de somar a CPU e a memória residente reportadas para a seleção.

Analise **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto sua verificação de integridade está falhando. **Saúde desconhecida** significa que o controlador não possui observação. Falhas confirmadas e aplicações degradadas aparecem primeiro. Use o campo de busca de aplicações (**Filtrar aplicações**; Escape limpa mantendo o foco) junto com **Precisa de atenção** para refinar a tabela. Aplicações paradas ocultam valores zerados provisórios para CPU, memória, tempo de atividade e reinicializações; **Distribuição de recursos** abrange apenas aplicações online. Se a URL selecionar uma stack que não existe mais no projeto, a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas** também tem link direto a partir do espaço de trabalho do sistema. Com o acesso apropriado, um nome local abre aquela aplicação e um nome remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória na seleção. A partir do Console 0.4.13, o título e a seta (chevron) compartilham o mesmo controle de alternância. Quem usa o teclado pode focá-lo com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém as últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe o erro e oferece **Tentar novamente**. A consulta periódica (polling) é pausada quando a aba está oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, o estado do processo, a saúde observada, as instâncias, o PID, o tempo de atividade, a CPU e a memória. Busque pelo nome da aplicação ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** exibe as medições do processo, os pools de processos declarados e as verificações de saúde. **Logs** exibe as entradas de log e os filtros por nível, abrindo diretamente para o runtime selecionado e preservando seus filtros anteriores da lista ao retornar. **Métricas** carrega o histórico ao ser aberta. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma aplicação em execução, ou atualizar as observações. Cada linha valida seu identificador (handle) qualificado de aplicação e mantém um bloqueio síncrono por identificador para requisições em andamento, de modo que cliques simultâneos em um mesmo processo não dupliquem comandos enquanto outras linhas permanecem responsivas; os erros ficam restritos àquele projeto, stack e identificador. Se um comando atingir o tempo limite ou perder a confirmação RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações de ciclo de vida remotas pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo o status do runtime, as aplicações online e configuradas e a contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra a prontidão, a cobertura (incluindo `X/Y nodes observed` quando o inventário de aplicações é parcial), a saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer falhas observadas ou problemas de preservação (`Not ready`). **Runtime** lista aplicações e infraestrutura juntas com um alternador **Detalhes do processo** que mantém as colunas de PID, tempo de atividade e instância única recolhidas até serem solicitadas. **Releases e histórico** carrega as evidências de inicialização e os resultados registrados sob demanda ao ser aberta e consulta o estado da release apenas enquanto estiver ativa. **Configuração** exibe a declaração e a política de infraestrutura. Para um operador com permissão de alteração, essa aba se chama **Configuração e ações**. As operações de iniciar, implantar e parar usam os caminhos normais de revisão e autorização.

Uma stack com uma parada assinada e confirmada oferece **Retomar aplicações instaladas** aos operadores. A página de detalhes mostra o recibo de cada destino, as aplicações confirmadas e o motivo da falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova verificação. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, no cartão de uma stack ou na página de detalhes dela, abre um relatório de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços, inicia aplicações, executa comandos de verificação de integridade em contêineres nem aplica migrações. O indicador de progresso aparece imediatamente; os resultados trazem o horário da observação, motivos individuais e próximas ações. **Precisa de atenção** oculta verificações confirmadas. Uma atualização com falha mantém o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e **Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada; um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes exigem um pull; volumes nomeados ausentes serão iniciados vazios. Bind mounts ausentes bloqueiam a inicialização em vez de serem tratados como um diretório de configuração vazio e utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração estática atual da aplicação. Declarações ausentes ou alteradas permanecem não verificadas. Administradores podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto em processos isolados, e em seguida repetir o diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks remotas, ela valida a configuração e o posicionamento, mas deixa explicitamente sem verificação os pré-requisitos do host de destino; ela nunca usa o Docker desta estação de trabalho como evidência para um nó remoto. Use o diagnóstico de Nós e `omnitron infra inspect project/stack` para obter as evidências complementares de RPC e de serviços do host. Credenciais de banco de dados, esquema, migrações e inicialização bem-sucedida da aplicação permanecem fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e **implantações online / configuradas**, respectivamente. Um projeto com uma stack remota em execução e uma stack local parada exibe `1/2 stacks`, e seis aplicações declaradas em ambas as stacks exibem `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicações da mesma resposta de inventário; respostas atrasadas não podem substituir os contadores de outro espaço de trabalho. Observações com falha mantêm suas contagens com um marcador de desatualizado. O menu de espaços de trabalho exibe os totais de stacks configuradas para projetos inativos em vez de apresentar um status não observado como ativo em tempo real.

O cartão de release de uma stack local rotula sua escolha persistente como **Release para a próxima inicialização**. Abra **Implantar release…** para verificar uma release. **Preparar release** verifica os arquivos dela antes de uma janela de manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um administrador pode escolher **Atualizar declarações…** para aquela release e stack. A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack** abre a stack de destino quando seus processos atuais precisarem parar. Após uma parada confirmada, **Implantar** inicia o código selecionado. **Usar árvore de trabalho…** aparece em stacks locais paradas que permitem inicialização a partir do código-fonte. Essa opção inicia a stack a partir do diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas as aplicações. A confirmação passa a ser **Parar aplicações**, e o inventário rotula os recursos preservados como **Contêineres mantidos**. Com a opção desativada, **Parar stack** remove os **Contêineres a remover** listados após o encerramento das aplicações. Alternar entre os modos descarta a revisão anterior e obtém um novo digest; a confirmação permanece desabilitada enquanto a revisão substituta estiver carregando, incompleta ou não suportada pelo controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma das duas paradas. Os contêineres mantidos permanecem visíveis no diagnóstico de runtime mesmo quando o status da aplicação é **Parado**. Nenhum dos dois modos limpa a release selecionada, e ambos desativam a retomada automática das aplicações até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual da aplicação e qualquer evidência de release fornecida pelo proprietário descrevem a execução real. Um registro de transferência ou um ID selecionado por si só não comprova que todos os processos em execução carregaram essa release. Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para ver os limites da CLI e de recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs locais e replicados das aplicações. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; escolher **Todas as aplicações** remove esse filtro
de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto o
nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto
de produção não está registrado na máquina local. Os mesmos diagnósticos mostram o
veredito de saúde e as verificações individuais de cada aplicação, separadamente do
status do processo: um processo online ainda pode ter uma fila de e-mails não saudável.

Os diagnósticos informam transporte RPC, autenticação, atualidade do heartbeat e tempo de nova tentativa separadamente do backlog e das confirmações de replicação. Falhas de leitura mantêm sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de verificados/restaurados; um diário de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay opcional de telemetria. Todo
nó atualizado expõe sua observação de relay: um controlador pode informar um agregador
de banco de dados local; um worker informa explicitamente **não aplicável** e aponta
para a replicação durável. Um endpoint ausente em um backend mais antigo permanece
**indisponível**, assim como erros de autenticação e conectividade. A CLI e o Console
interpretam o mesmo contrato; a ausência nunca se transforma em uma leitura inventada
de saúde ou perda zero.

O modo ao vivo consulta periodicamente `OmnitronLogs.streamLogs`; intervalos de tempo e
páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação,
nível e rótulo. A paginação do histórico congela os limites `from` e `to` e relê a
linha de fronteira em cada página; se o histórico mudar sob o cursor, o Console
solicita que você atualize a visualização em vez de pular ou duplicar entradas. Limpar
os filtros preserva os parâmetros de URL do projeto e da stack selecionados. A pesquisa
por aplicação, nó e mensagem permanece visível. **Filtros** expande rótulos, níveis,
intervalos de tempo e o comando CLI copiável; sua contagem mostra os grupos ativos de
filtros avançados mesmo quando recolhido. Recolher esse painel não redefine a
consulta. As mensagens ocupam uma linha separada em telas estreitas e se expandem com
Enter, Espaço ou um ponteiro, incluindo entradas sem metadados estruturados. As cores
de texto e severidade seguem o tema claro ou escuro ativo.
A pesquisa corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI como `--level warn` também inclui severidades mais altas. Expanda uma linha para inspecionar seu nó de origem, os metadados estruturados e — quando um `traceId` estiver presente — ir diretamente para esse rastreamento distribuído em **Traces** sem perder seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Filtros de pesquisa, nível e tempo não são
incluídos nesse comando base; a opção `--grep` da CLI é uma expressão regular.

### Métricas {#metrics}

**Métricas** usa gráficos Prism para CPU e memória residente, com janelas de 5 minutos,
15 minutos e 1 hora. Os intervalos agregados são médias de 10 segundos, 30 segundos e
1 minuto, respectivamente. Os rótulos de horário usam o fuso horário local do navegador;
os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é limitada a 100%.

Na área de trabalho do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações nas stacks selecionadas, usando o mesmo inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da
aplicação e do nó relator. Aliases de stacks remotas são resolvidos a partir das
implantações de stack e do registro de nós; um nome de aplicação correspondente em
outra máquina não é incluído. Os totais por aplicação são o padrão; linhas de
processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou o teclado para ocultá-lo ou exibi-lo e compare diretamente fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em viewports móveis).
- **Dados** abre uma tabela rolável por teclado com valor mais recente, média, pico,
  contagem de amostras e horário da última amostra. Média e pico descrevem os
  intervalos agregados retornados, não extremos brutos em nível de evento.
- Intervalos ausentes interrompem a linha. Uma janela vazia e uma consulta com falha
  têm estados diferentes; atualizações com falha mantêm o gráfico anterior com um aviso
  visível.
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual
  permanece disponível. Alterar o escopo ou a janela carrega essa seleção uma vez,
  mesmo quando o modo Ao vivo está pausado.
- A ingestão de logs abrange explicitamente todo o daemon. O painel opcional
  **Armazenamento de logs** exibe contagens acumuladas de todos os projetos,
  independentemente da janela de tempo selecionada. Sua varredura de armazenamento é
  executada apenas enquanto estiver expandido, no máximo uma vez por minuto
  automaticamente.

Use o [Construtor de Painéis](#dashboard-builder) em qualquer uma das áreas de
trabalho para compor painéis. Seus gráficos de CPU e memória usam as mesmas observações
retidas que a página **Métricas** do projeto.

### Topologia {#topology}

A ação **Área de trabalho** abre o [editor de alvos](./topology.md): rascunhos
versionados, validação de posicionamento, evidências de conexão e aprovação após
revisão. Alvos aprovados ficam separados da configuração de implantação e
reinicialização; migrações em tempo de execução não são executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e
`OmnitronInfra.listContainers`. Ele mostra as máquinas, aplicações, serviços
provisionados e gateway da stack selecionada. As arestas representam a propriedade ou
as dependências declaradas dos serviços, não o tráfego de rede observado. Uma leitura
incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe), em vez de reduzir
todas as implantações para caber na janela. Cartões Prism compactos exibem um nome,
estado e leituras principais; listas de processos, identificadores de imagem e a
configuração completa permanecem no inspetor. Grafos de dependência usam raias de
consumidor/provedor com um canal de roteamento livre; em telas estreitas, eles se
tornam uma única coluna. Grafos sem evidência de dependência usam uma grade compacta.
O inspetor Conexões explica a evidência de cada ligação.

A barra de ferramentas oferece pesquisa de nós, visualizações em grafo e em lista,
zoom, bloqueio de posicionamento, tela cheia e atualização. **Ajustar grafo** exibe
todos os nós. Clique no percentual para retornar a uma escala legível. Arraste a tela
para mover, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command ao rolar
para aplicar zoom. Quando a tela está em foco, as teclas de seta movem a visualização,
`+` e `-` aplicam zoom, `0` ajusta o grafo e `1` restaura uma visualização legível.
O minimapa possui uma margem interna ao redor de sua área visível e aparece quando a
tela tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de seta.
Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** evita movimentação
acidental. Os posicionamentos persistem entre atualizações periódicas e
recarregamentos neste navegador para o projeto e a stack selecionados. **Organizar nós**
limpa esses posicionamentos e restaura o layout responsivo. Pesquisar ou selecionar um
nó o traz para a visualização em uma escala legível. Deslocar um cartão altera apenas sua
posição no mapa.

As ligações declaradas usam portas distintas e contornam cartões intermediários.
Dependências compartilhadas usam trilhos separados. Conexões entre cartões na mesma
coluna usam o espaço livre ao lado deles. Telas largas posicionam grupos de implantação
lado a lado. Telas estreitas apresentam uma única coluna. Selecione um nó para
destacar suas ligações imediatas ou escolha **Focar ligações** para isolá-las. Abra
**Conexões** para ver as evidências registradas. Se um cartão bloquear uma rota, seu
relacionamento permanece disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha modal
em janelas estreitas. Abas Prism oferecem visão geral, conexões, configuração, métricas
e logs disponíveis. O histórico de CPU/memória para aplicações locais vem do serviço de
métricas, não de amostras inventadas quando a gaveta é aberta. As leituras são
atualizadas com a consulta periódica; alterar o escopo limpa a seleção anterior. A
capacidade desconhecida do host não é renderizada como um medidor. Os controles locais
de ciclo de vida seguem as permissões do Console; aplicações remotas permanecem
gerenciadas por meio de sua stack proprietária.

### Contêineres {#containers}

`/containers` na área de trabalho do Omnitron mostra o inventário Docker deste
controlador, incluindo contêineres do plano de controle e não atribuídos. Em um projeto,
**Todas as stacks** exibe os contêineres locais pertencentes a esse projeto e links
para suas stacks remotas. A seleção de uma stack local restringe a tabela aos seus
rótulos de propriedade registrados. **Total local** conta as linhas nesse escopo.

Selecionar uma stack remota ou de cluster exibe a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada linha
disponível exibe o serviço e o contêiner, com suas portas, ciclo de vida, saúde e
configuração informados. Um nó pode informar um inventário vazio. Um inventário
indisponível exibe sua cobertura e qualquer motivo informado. Expanda **Serviços
configurados** para inspecionar declarações cujo estado em tempo de execução ainda não
foi observado.

O acesso direto carrega localizações de stack ausentes por meio do repositório
compartilhado do projeto. Localizações desconhecidas mostram um estado de
carregamento; leituras com falha explicam a falha e oferecem Tentar novamente. A página
nunca trata metadados de stack indisponíveis como prova de que não existem stacks
remotas. A barra de status gerencia a atualização contínua, e leitores concorrentes
compartilham uma única requisição.

O inventário mostra status observado, imagem, saúde, portas publicadas e escopo.
**Não informado** não comprova saúde. Inspecione os logs a partir de uma linha. As
ações de iniciar, parar, remover e carregar logs vinculam cada mutação ao ID Docker
exato do contêiner analisado (`expectedContainerId`), mostram o progresso no contêiner
afetado e impedem ações duplicadas concorrentes para que um clique desatualizado não
atue sobre um contêiner recriado. Após uma requisição de ciclo de vida, o Console
atualiza o inventário observado antes de habilitar outra ação. Um timeout ou RPC
desconectado significa que a confirmação está indisponível: a operação pode já ter sido
concluída. O Console exibe essa incerteza e nunca reexecuta a mutação automaticamente.
Se a atualização também falhar, a tabela mantém o último inventário com um erro de
leitura separado; inspecione o estado atual antes de tentar novamente. Outras falhas
mantêm o motivo informado. As ações de ciclo de vida ainda obedecem a papéis e
propriedade. Um indicador **Somente leitura** explica restrições de cluster ou
plataforma; coloque o foco nele para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** na área de trabalho do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou stack para restringir a tabela. Uma stack registrada com proprietário conhecido possui link para a stack desse projeto. Abra **Stacks** para inspecionar seu estado atual, **Releases** para selecionar uma build ou **Auditoria** para o histórico completo de eventos.

A tabela padrão mostra a inicialização registrada mais recente por stack, incluindo
sua origem, ator e release quando registrados. Ela não comprova o que está em execução
agora. A tabela legada separada de aplicações preserva registros mais antigos, cujos
rótulos de versão solicitados e status de sucesso não comprovavam uma implantação de
artefato. Seu antigo caminho de mutação está desabilitado tanto no RPC quanto no
Console; use o fluxo de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e a stack selecionados, incluindo
configurações importadas. Cada linha exibe o nó, a aplicação, a última fase e a
mensagem de diagnóstico. **Detalhes da transferência** expõe o ID da operação, o
horário da observação e qualquer ID de release. Uma observação desatualizada ou
interrompida indica que a conclusão é desconhecida. Controladores anteriores podem
retornar observações não atribuídas, que possuem uma lista expansível separada. A
página solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe
as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os espaços de trabalho.
Quando a barra de status exibir uma contagem de disparos, selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também funciona a partir de um espaço de trabalho de projeto. O link na barra de status exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações na área de trabalho e sonoras usam a permissão de leitura de alertas ativos. A primeira leitura bem-sucedida registra o que já está disparando. Alertas subsequentes com severidade igual ou superior à selecionada em **Configurações** podem notificar você a partir de qualquer página, inclusive em uma aba em segundo plano. Revogar o acesso ou sair da conta descarta as leituras pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas ativos.

A lista de alertas ativos exibe até os 100 alertas disparados mais recentes, com sua severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção informa que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem, cada um, a permissão correspondente; atualizações e exclusões de regras passam um `expectedRevision` otimista para que edições concorrentes falhem de forma limpa em vez de sobrescreverem umas às outras silenciosamente.

Uma gaveta unificada de **Notificações** (construída com o `NotificationCenter` do Prism) combina notificações de alertas e de fluxos em um único feed e sincroniza recibos de leitura privados por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`. Os diálogos de revisão usam o `ReviewDialog` do Prism para que os títulos e as ações de confirmação permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O espaço de trabalho selecionado filtra as definições pelos seus alvos atuais e as execuções pelos alvos salvos na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução junto ao seu escopo de alvos. Uma definição com alvos em várias stacks aparece em cada espaço de trabalho correspondente. Um recibo legado que contenha apenas um projeto aparece em **Todas as stacks** para esse projeto. A partir de uma execução interrompida, use **Inspecionar recibos remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos com escopo de sistema, apoiado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de log abre e carrega diretamente os traces correspondentes em uma única consulta, preservando o contexto de navegação. Tanto as RPCs de lista quanto as do mapa de serviços são executadas em paralelo via `Promise.allSettled` em uma consulta periódica de 15 segundos (com atualização manual pelo botão da barra de ferramentas ou pela tecla `R`), de modo que uma falha em um endpoint exibe um aviso sem limpar a outra visualização.

Filtre a lista recente de traces (até 50 traces correspondentes, paginados com `AdminDataTable`) por **Serviço**, **Operação** e **Duração mín. (ms)**, ou redefina todos os filtros com um clique. Expandir uma linha de trace abre sua hierarquia no **SpanWaterfall**, exibindo o serviço, a operação, a barra relativa na linha do tempo, a duração e o indicador de status `ok` / `error` de cada span. Ao lado da lista, **Mapa de Serviços** tabula a contagem de chamadas de origem para destino, a latência média e o percentual de erros (destacado quando a taxa de erros excede 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, hostname e data/hora do último contato.
- Barra de tempo de atividade (90 dias de segmentos verdes/amarelos/vermelhos — fornecida por `getUptimeBar`).
- O horário da verificação de integridade mais recente é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Quando a leitura do histórico está indisponível, o sistema mantém a última evidência registrada e exibe um aviso.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH inserido e bloqueia **Salvar** até que uma chave ou senha listada seja explicitamente selecionada para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó preserva suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase-senha ou marcar explicitamente a opção para remover a frase-senha armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase-senha.
- **Diagnosticar** relata a participação no cluster, as aplicações não saudáveis do nó (expirando verificações de prontidão obsoletas em vez de apresentar aprovações antigas como atuais) e as operações de destinatário anunciadas por esse backend; os filtros de nós não saudáveis mantêm o foco durante a investigação de diagnósticos com escopo. Evidências de participação ausentes em um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações gerenciadas do backend**, um administrador escolhe a compilação e a ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado correspondente para cada servidor. A preparação retorna um link imediatamente e exibe o progresso da qualificação. Revise a versão candidata, o proprietário e o alvo de reversão de cada servidor antes de escolher **Aplicar plano revisado**. Visualizadores podem reabrir o recibo para verificar o que foi concluído e onde a execução parou. Consulte [transição de frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para detalhes sobre preparação de artefatos, comandos de CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo de sistema) para inspecionar a cobertura de backups, os registros de arquivos e os recibos de operações sem executar mutações. A página exige pelo menos uma das permissões `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Cada aba é carregada de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operações não confirmadas, agendamentos configurados (próxima execução, resultado do último ciclo, falhas, contagens de itens ignorados e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e o escopo do corpo de objetos.
- **Operações** (`listOperations`): recibos pendentes e revisados de backup/restauração, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivos e os nomes de agendamento exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos com escopo de sistema, atualizado a cada 15 segundos enquanto a aba estiver visível e espelhado pelo seletor de espaço de trabalho no cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total registrado (separando fontes de configuração primárias e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o espaço de trabalho desse projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados do projeto mudam de forma concorrente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura de um projeto inicial revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente que contém uma configuração do Omnitron (após pré-visualizar com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho registrado do repositório e lista as configurações de stack anexadas.
- **Remover projeto** (`removeProject`) — remove o registro do projeto sem excluir nenhum arquivo no disco. A remoção permanece desabilitada sempre que `runningStacks > 0`, até que todas as stacks em execução nesse projeto sejam interrompidas.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na malha quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que a reportou, o horário da coleta e a duração. **Ao vivo** faz consultas periódicas a cada cinco segundos enquanto a aba estiver visível. Pause-o para comparar os números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado relata uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelhamento estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Consulte [Diagnosticar um espelhamento degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado seu próprio snapshot pela malha autenticada. Ambas as extremidades devem oferecer suporte a essa leitura. Se um nó mais antigo recusar a credencial da malha, a página informa o nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo seu próprio host.

Carga de CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, a compilação relatada e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem relatados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas relatadas com ambas as famílias de IP e a velocidade do link. Em pares atualizados, a taxa agrega as interfaces externas ativas assim que houver amostras disponíveis. Pares mais antigos relatam seu escopo original de amostragem de rede.

Um snapshot parcial informa cada coletor ausente e seu motivo. Um par indisponível mantém sua própria última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é relatado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas ativos. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Painéis de controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou depois (incluindo
movimentações diretas por teclado com proteção contra conflitos em edições simultâneas de layout) ou
removê-lo. Essas ações funcionam pelo teclado. Os cartões se reorganizam em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma requisição de alerta que falha não pode se transformar em uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma leitura única. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. Medições e permissões vêm do Console receptor.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta autenticada e as preferências
de alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição,
  papel, ID de usuário) ao lado do cartão **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha por autoatendimento validada no lado do cliente com
  `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas retornadas por `OmnitronAuth.getActiveSessions`,
  marca a sessão `current`, revoga sessões individuais que não sejam a atual via
  `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando mais de uma
  outra sessão está ativa.
- **Notificações** — alternadores locais do navegador (`localStorage`) para notificações
  na área de trabalho (solicitando permissão `Notification` do navegador ao ativar), alertas
  sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu
**Conta** do cabeçalho, e não em uma aba separada de Configurações.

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

O token de acesso é mantido em `sessionStorage` sob a chave
`omnitron_token` (via `SessionTokenStorage` do Prism). O logout
limpa essa chave e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo ao transporte. Os IDs de sessão continuam sendo credenciais portadoras (bearer); o sign-out autenticado verifica adicionalmente a titularidade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa os três papéis humanos do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC e das regras de autorização ativos. Não há nenhuma matriz de papéis mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas somente quando o método de leitura correspondente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` de projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer concessão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de método da conta atual; os controles de conta de administrador exigem suas próprias concessões |
| Espaço de trabalho SSH | Somente administrador, com verificações ao vivo de sessão e titularidade em cada operação |
| Configurações | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação somente de guarda do Prism. Verificação ausente ou com falha não concede nada. O daemon aplica as regras de forma independente em cada requisição. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

A aplicação web usa `OmnitronEvents` para atualizações em tempo real:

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

O Console usa dois transportes para uma única API do Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/`. Eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer do Netron e realiza a inscrição via `OmnitronEvents`.

A aplicação web se inscreve por meio de um único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta o store compartilhado de tempo real.
A barra de status mantém uma inscrição durante todo o uso autenticado do Console,
incluindo a entrada direta em Acesso, Arquivos ou Terminal. As inscrições de página compartilham
a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a inscrição em eventos foram bem-sucedidas.
**Polling** significa que o push está indisponível e o polling limitado fornece as atualizações.
Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada
anteriormente não pode deixar um indicador Ao vivo desatualizado. O sign-out e as sessões
revogadas fecham suas inscrições. Essas regras se aplicam a todos os papéis autorizados.

## Modos de build e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento Vite
atua como proxy para o daemon (veja `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → transporte
WebSocket do Netron no daemon em `:9802`. O daemon já deve estar
em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente em `9810`, fora do intervalo `9800`–`9803`.
Antes ele solicitava a porta `9802` — a porta WebSocket do daemon —, então não
conseguia iniciar enquanto o daemon com o qual existe para conversar estava em execução,
e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta usada no
build de produção — a migração `001_initial_schema` cria um único
usuário `admin` com senha `admin` na primeira inicialização do daemon, e a
senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial permanecer em uso. Um master recusa o registro público TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado vai para `webapp/dist/`. Ele **não** é servido
diretamente pelo daemon — `omnitron webapp start` inicia um
contêiner `omnitron-nginx` que monta `dist/`, o serve em
`:9800` e faz proxy reverso de `/netron/*` para o listener HTTP
do daemon (`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação
enquanto o Console está atendendo tráfego, use o [build isolado](#publishing-console-updates)
a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC.
`OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master;
copiar os ativos do navegador não os ativa. Planeje a reinicialização do daemon considerando
as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e só então troque os
ativos servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status de cada aplicação e o estado dos processos filhos,
e não apenas a contagem agregada de aplicações online. Verifique se os executáveis nativos ainda existem,
se o grafo de dependências instalado resolve a instância esperada do Titan e
se as verificações imutáveis de runtime passam. Processos de longa duração podem permanecer saudáveis
mesmo depois que suas dependências em disco se tornam incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do banco de dados,
os lockfiles e os artefatos reais de dependência. Uma revisão de código-fonte ou um
manifesto de hashes sozinho não consegue reconstruir um runtime vinculado ao desenvolvimento que não foi arquivado.
Não substitua o hash de integridade antigo de um experimento para admitir novas dependências;
registre uma continuação distinta e retenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`,
compare cada processo que estava em execução anteriormente com a linha de base e verifique a saúde
das aplicações além do status dos processos. Teste as visualizações de admin, operator e viewer,
a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se as
alterações de confiança e os eventos do ciclo de vida do terminal aparecem em Auditoria. Remova contas
de teste temporárias e feche shells de teste após a verificação.

### Abrir a aplicação web {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre a aplicação web em execução no navegador do sistema (inicia primeiro se estiver parada) |

Todos os comandos de ciclo de vida do Console suportam `--json` com um único resultado estruturado e
sem texto de progresso. Uma etapa subsequente que falha após uma inicialização bem-sucedida é relatada como
`outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente.
Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner;
consulte [Saída da CLI e resultados de ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projetos {#project-switcher}

O cabeçalho mostra o espaço de trabalho indicado pela URL atual. Use o menu de espaços de trabalho para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao seu filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha de leitura
inicial exibe seu erro e uma ação para tentar novamente. Quando uma atualização falha após um
sucesso anterior, as páginas que retêm a última observação a rotulam como desatualizada.
A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta tardia
da visualização anterior não pode preenchê-la novamente. Verifique o espaço de trabalho atual
e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Divisão de código (code-splitting)** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em intervalos regulares e
  o store compartilhado de tempo real em `zustand` aplica os eventos push; sem
  camada de cache TanStack/React Query.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC necessárias e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e a guarda de rota leem a mesma definição. Use o construtor compartilhado de URL de espaço de trabalho para links de recursos.
3. Faça leituras por meio do serviço tipado do Netron em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste a entrada direta, as trocas de espaço de trabalho e o papel menos privilegiado que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o `OmnitronSecrets` do daemon é o lugar
  correto.
- **Fazer polling em vez de se inscrever.** Quando `OmnitronEvents`
  já emite a alteração, use-o — isso economiza muitas requisições de ida e volta
  RPC ao daemon.
- **Ignorar `AuthGuard`.** Toda rota protegida deve ficar
  sob o wrapper `<AuthGuard>`; verificações de autenticação ad-hoc por página
  divergem com o tempo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço
  tipados de `src/netron/client.ts` — eles carregam o
  token bearer e oferecem tipagem ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e funções {#ssh-and-role-administration}

O [espaço de trabalho SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para cada função humana. Administradores podem criar contas, alterar funções e revogar sessões. Alterações de conta e seus respectivos registros de auditoria são confirmados em conjunto; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de breadcrumb para localização e navegação. Um título oculto de nível um e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pai da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os espaços de trabalho montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo da barra lateral identifica a seção proprietária do recurso aberto. Os itens pai da trilha vinculam a inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com seu espaço de trabalho e filtro originais.

O shell da aplicação ocupa a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam sua própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a integridade da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.

### Feedback das operações {#feedback-for-operations}

As ações acionadas pelo usuário respondem imediatamente no ponto em que ocorrem. O componente compartilhado `OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo de espera decorrido; os botões de carregamento do MUI impedem envios repetidos. Após dez segundos, o status informa explicitamente que ainda aguarda confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem uma atualização falada a cada segundo; as preferências de movimento reduzido são respeitadas.

A conexão/encerramento de SSH, a abertura e o salvamento de arquivos, os controles de transferência, as alterações de conta e função, as importações de stacks, as leituras/planos/alterações de topologia, o salvamento de definições de automação, a limpeza de releases e a atualização manual de nós utilizam esse feedback. Os erros permanecem na caixa de diálogo ou no espaço de trabalho onde a operação foi solicitada. Mutações não são repetidas automaticamente. Um tempo limite de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. As transferências mantêm o progresso de bytes/arquivos informado pelo daemon; um envio aguardando publicação não indica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: reconhecimento imediato, um estado de espera fidedigno, um resultado confirmado ou uma falha acionável e detalhes sob demanda. Mantenha o feedback principal ao lado do controle iniciador; evite banners e caixas de diálogo duplicados. A conclusão desconhecida é um estado distinto, nunca sucesso nem uma porcentagem inventada. O foco do teclado e os anúncios acessíveis de status fazem parte da ação, não sendo um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um indicador de carregamento (spinner) nem uma string de erro em inglês constituem um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido continua a linha selecionada em uma única superfície, com um destaque estreito para o nível e contexto alinhado, separado por divisórias finas. Mensagens multilinhas preservam quebras de linha e tokens longos quebram dentro da viewport. Em janelas estreitas, a mensagem passa para baixo do horário, da aplicação e do nível, e os campos de metadados se empilham.

**Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Campos da aplicação, horários de evento e de captura, fluxo de origem, trace e rótulos permanecem legíveis sem abrir um cartão JSON. **Evento bruto** expõe o registro original completo, incluindo sequência de captura e metadados de recebimento. **Copiar JSON** copia esse registro e relata falhas da área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro de `TableViewport`. Coloque o foco em uma região de tabela nomeada para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação permanece fora das linhas roláveis e se reorganiza quando o contêiner é estreito. `maxHeight` restringe as linhas, não a paginação. O Console define uma largura mínima legível para tabelas operacionais largas, em vez de espremer suas colunas na janela.

Auditoria é um histórico exclusivo para administradores das ações do plano de controle entre projetos; o seletor de espaço de trabalho não restringe esse histórico. Os filtros de recurso, ação e ator são explícitos. Cada linha exibe carimbo de data/hora compacto, ação, resultado e ator. Expanda-a com clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e os detalhes estruturados por meio do mesmo renderizador de campos usado nos logs da aplicação. Escape recolhe os detalhes. Identificadores longos quebram dentro da linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP admitidos pelo socket Unix privado), **Sistema** (a própria ação do daemon), **Serviço** (outra entidade principal do plano de controle) e **Usuário** (uma conta do Console). A identidade completa armazenada permanece disponível nos detalhes; um selo não inventa um nome de usuário nem mescla entidades principais distintas.

**Carregar mais antigos** congela a página visível e segue o ID da último registro. O servidor ordena empates de timestamp por ID e compara timestamps dentro do PostgreSQL, de modo que a menor precisão de timestamp do JavaScript não possa ignorar registros. **Retomar** ou **Atualizar** retorna à página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e saudável. Os detalhes estruturados têm tamanho limitado e as credenciais são omitidas tanto na gravação quanto na leitura, incluindo arrays aninhados de registros mais antigos. Marcadores históricos `[object]` não podem recuperar informações que nunca foram armazenadas.

Acesso utiliza um menu compacto de ações de conta, uma referência de funções recolhível e uma busca de permissões limpável com um estado explícito de nenhum resultado correspondente. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. As caixas de diálogo preenchem viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram de linha, pares de formulário se empilham em janelas pequenas e ações secundárias de conta devolvem o foco do teclado ao seu gatilho quando fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu ou formulário não a executa.

A seleção de espaço de trabalho usa o mesmo menu MUI e o mesmo espaçamento do Prism que as ações de linha, controles Select e menus de contexto. Grupos de menu têm espaçamento simétrico nos divisores, e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta movem entre os itens; Home/End alcançam as extremidades. **Adicionar projeto** abre o formulário de registro existente e é exibido somente com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto os testes em `test/webapp` quanto os testes colocalizados em `webapp/src`, usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para o `PrismProvider`. O tema fornece as superfícies clara e escura, a geometria dos componentes e os estados de interação.

## Espaço de trabalho de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar os alvos de execução e revisar uma definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de amostra e inspecionar um efeito proposto antes de ativar o grafo no espaço de trabalho selecionado. [Construa um fluxo de eventos](./flows.md)

**Agent Studio** conecta um operador a uma equipe por meio de conectores de assinatura locais. No espaço de trabalho do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um espaço de trabalho de projeto, a conversa pertence a esse projeto e pode ser limitada a uma única stack. O operador analisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de observação (watch) {#watch-configuration}

Reativar a observação (watch) utiliza a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada de um projeto registrado. Ela não redescobre uma configuração não relacionada a partir do diretório de trabalho do chamador. Os observadores de build de aplicações registradas aparecem no mesmo status de observação que os observadores de arquivo clássicos.

Leituras de definição, builds iniciais e recompilações em modo watch resolvem os rótulos de origem do compilador e os diagnósticos em relação ao ponto de entrada do código-fonte. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte dos pacotes do espaço de trabalho é compilado sob a mesma política de resolução; pacotes instalados mantêm sua identidade de dependência em tempo de execução.

## Espaço de trabalho de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes com abas, edição de texto com verificação de versão e cópias duráveis entre nós. Abas e viewports de tabela do Prism compartilham o shell do Console; o CodeMirror carrega somente quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um alternador A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta de sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desativar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos sondados nos nós escolhidos. O progresso de transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.

## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação (wire contracts) exportados por `@omnitron-dev/omnitron/dto/services`. Cobertura de backup, consultas de auditoria, integridade dos nós, progresso de rollout e progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações existentes de tipos de serviço permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações de daemon, banco de dados ou serviços, e um teste de regressão do grafo do compilador impõe esse limite.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build`
faz a verificação de tipos e compila em um diretório temporário antes de
publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca deixa o Vite
esvaziar o diretório que o nginx está servindo.

Os recursos com hash são admitidos antes que o novo HTML seja substituído
atomicamente, enquanto o diretório montado permanece no lugar. URLs existentes
não podem alterar seus bytes. O publicador retém pelo menos três gerações e um
período de carência de sete dias; a limpeza remove apenas arquivos registrados em
seu registro de publicação cujos bytes não foram alterados. Ela nunca remove
arquivos não relacionados. O registro e um bloqueio exclusivo de gravação ficam ao
lado de `dist`, fora da raiz web. Um publicador encerrado à força deixa um
bloqueio com seu PID para inspeção; verifique se o processo parou antes de
removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console completo pré-compilado antes de
congelar; um pacote intencionalmente headless omite `webapp` por completo. Nunca
altere um runtime selado para adicionar recursos ausentes: prepare um artefato
completo, verifique-o e, em seguida, ative-o por meio do fluxo de trabalho de
[transferência do backend](./backend-handoff.md) e reconcilie o contêiner do
Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de recursos são armazenadas em cache: URLs com
hash de conteúdo são imutáveis; recursos sem hash exigem revalidação após uma
hora. Respostas com falha, incluindo chunks ausentes (404), usam
`Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente
mantenha o navegador em uma rota com falha após a recuperação. Navegadores que
armazenaram essas falhas em cache de versões anteriores podem precisar de um
recarregamento forçado.

Uma guia aberta mantém a compilação carregada. O Console compara seu ID de
compilação com a versão em `/console-version.json` usando o
[monitor de atualizações do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de compilação
  diferente.
- **Não foi possível carregar esta página.** Um recurso falhou ao carregar.
  Verifique a conexão antes de presumir que há uma nova compilação disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu
rascunho e verifique qualquer operação pendente antes de escolher **Recarregar**.
A proteção contra alterações não salvas do editor de arquivos também se aplica a
um recarregamento explícito. O Console não atualiza a página automaticamente nem
repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir`
com um novo destino para verificar, empacotar e carimbar um candidato. Para
publicar a partir de um checkout revisado, execute o comando a seguir. Ele
compila novamente e atualiza o diretório `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, o bloqueio e os recursos para
recuperação. Uma atualização apenas do Console não reinicia o daemon, as
aplicações nem os workers de experimento. Atualizar o código do backend continua
sendo uma [operação de manutenção do daemon](./daemon.md#updating-a-source-runtime)
separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os
renderizadores de linha/área e de barras, legendas, interação por teclado, barra
de ferramentas, exportações e anotações. Outros consumidores do Prism mantêm o
mecanismo padrão. Adicione outras importações de gráficos em `src/charts.ts` do
Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam
a ordem de inicialização do código-fonte; teste o aplicativo compilado em um
navegador após alterar as regras de divisão de chunks, não apenas verificando um
código de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição interrompida de HTML,
recursos existentes de guias abertas, conflitos de URL imutável e retenção
limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos do nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas**
para ver cada intervalo de origem auditado, linhas verificadas/esperadas,
registros existentes e restaurados, horário da verificação, precisão retida e
histórico anterior indisponível. Isso usa as mesmas evidências de
`omnitron node check`; consulte o
[procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível
mostra sua explicação, o horário da verificação e a fonte de comprovação
separada. A auditoria original permanece disponível; nenhum aviso não resolvido é
limpo por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo consulta em intervalos de dois segundos com uma janela
limitada de até 50 eventos correspondentes por consulta e retém até 2.000 linhas
no navegador. Uma janela preenchida é marcada explicitamente: uma rajada pode
exceder o que o acompanhamento exibe. Use um intervalo de tempo histórico e
paginação para obter o registro completo retido no banco de dados, incluindo
eventos atrasados com carimbos de data/hora de origem anteriores. Os indicadores
de captura/journal e de confirmação do banco de dados descrevem o armazenamento
durável independentemente dessa exibição limitada. Um indicador de ingestão
saudável não afirma que todas as linhas armazenadas estão atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e detalhes da stack combina
o inventário existente do projeto com o histórico de implantações. Ela mostra a
contagem real de aplicações em execução/configuradas de cada stack e a
acessibilidade dos nós. A última implantação registrada é datada e vinculada
separadamente. A contagem de artefatos armazenados do controlador usa o filtro
de projeto selecionado. Compilar um artefato não inicia uma stack.

**Histórico: teste** é um rótulo histórico neutro. **Git: sem branch remoto**
descreve uma observação do controle de versão no momento da compilação, não uma
implantação local. Processos que não atestam sua release atual exibem
**Release atual não informada**. Leituras com falha e nós inacessíveis
permanecem desconhecidos. Atualizações do inventário reutilizam o store
compartilhado do workspace; mudar de projeto descarta respostas atrasadas do
workspace anterior.

Recibos de inicialização verificados aparecem separadamente do histórico de
implantações, com cobertura por nó e motivos concretos para evidências ausentes
ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação
explícita somente leitura com os arquivos compactados retidos. A ação mostra o
progresso e mantém seu resultado com carimbo de data/hora separado da
identidade de inicialização: arquivos instalados modificados, releases base
ambíguas e backends de nó sem suporte não se tornam uma release em execução
verificada. Pontos de entrada correspondentes são rotulados como verificações
parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para a mesma comparação sob demanda em disco. Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para conhecer os limites das evidências, o JSON e os códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície do operador a partir do terminal
- [Referência de serviços](./services-reference.md) — cada RPC que o
  webapp consome
- [Arquitetura](./architecture.md) — onde o webapp se posiciona
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` que o webapp usa, além de componentes de UI
  selecionados (a maior parte da UI é MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC subjacente
  para navegador sobre o qual o cliente netron do Prism é construído
