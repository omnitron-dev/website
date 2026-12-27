---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura na CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Console web {#web-console}

O Console ajuda você a responder duas perguntas diferentes. **O processo está
online?** Verifique a instância e a geração dele. **Ele consegue atender
tráfego?** Inspecione as verificações de prontidão da aplicação e a observação
mais recente delas.

Em uma instalação que você opera, execute primeiro `omnitron webapp status`.
Quando o Console estiver em execução, abra a URL exibida nesse relatório e faça
login. O atalho `omnitron webapp open` também pode iniciar um Console temporário
caso ele esteja parado. Use o comando de status para uma verificação somente
leitura.

Este guia acompanha o [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado e
suas permissões definem quais dados e ações ficam disponíveis.

## Ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma versão preliminar do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em
tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   de `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Visão geral**. Quatro de cinco verificações passam. A fila de
   índice relata 42 documentos aguardando, sendo que o mais antigo entrou na
   fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde o início do
   processo. O cartão de latência cobre 60 segundos e os gráficos exibem cinco
   minutos. Não é possível saber quando os erros ocorreram apenas por esse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo ao
   redor do aviso. Confira se a fila está esvaziando antes de considerar um
   reinício. A contagem sozinha não indica se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o
projeto `sample` e a stack `staging`. Se qualquer um desses nomes for diferente
do seu destino atual, troque de workspace primeiro.

### Qual inicialização estou lendo? {#which-launch}

No cartão da aplicação local, leia **Runtime → Geração** junto com o
identificador do controlador e o ID do processo. Uma aplicação pode manter o
mesmo nome após um reinício. Confira estes três painéis antes de tirar uma
conclusão.

| Painel | O que a leitura cobre | O que fazer a seguir |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de outra geração não pode comprovar esta inicialização. | Leia primeiro avisos e falhas. Se o relatório expirou ou a atualização falhou, confira o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O tail acompanha o identificador da aplicação local e pode abranger mais de uma inicialização. | Compare os horários com a inicialização. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma única vez. |
| **Métricas** | O agregado corresponde ao identificador local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e depois **Dados** para obter os valores mais recente, médio e de pico. Um traço indica ausência de amostra atual. Um zero indica um zero medido. |

**Ver logs** transfere o foco para a aba Logs. Salve nos favoritos a URL da
aplicação com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Ao trocar de painel, as leituras em segundo plano do painel anterior são
interrompidas.

## Escopo de workspace e de stack {#workspace-and-stack-scope}

**Omnitron** exibe o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis em ambos os workspaces e mostram o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. Na **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativa na barra lateral. Com acesso ao inventário, o item pai da trilha de navegação abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **Todas as stacks** para obter o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao projeto de build correspondente e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho exibe apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartões e linhas posicionam a exclusão na borda
inicial, com espaçamento extra antes dos comandos comuns. Os rodapés dos cartões
mantêm esses comandos comuns agrupados na borda final, e os grupos quebram de
linha em telas estreitas. Controles que exibem apenas ícone identificam sua ação
e seu recurso para tecnologias assistivas.

Os menus de opções extras usam o componente compartilhado `RowActions`:
comandos comuns primeiro e comandos destrutivos por último, separados por uma
divisória. A navegação por teclado segue essa ordem e Escape retorna ao
acionador correspondente. Os diálogos de confirmação mantêm Cancelar antes da
confirmação destrutiva explícita. Reordenar controles nunca elimina verificações
de função, restrições de propriedade, estados desabilitados ou etapas de
confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos independe
do cursor. A paleta de comandos usa a mesma navegação autorizada da barra
lateral. Os comandos de teclado invocam as ações existentes e preservam
verificações de permissão, diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / voltar entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Alternar entre controles; as setas operam abas e menus |
| Tabelas | Cima/Baixo, Home/End, Page Up/Down | Percorrer linhas; Enter abre, Espaço seleciona, Escape retorna à área de visualização |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela lista de arquivos; alternar entre A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e os controles dela |
| Lista de arquivos | Shift+Cima/Baixo, Espaço, Ctrl/Cmd+A | Estender a seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Esquerda/Direita, Alt+Esquerda/Direita | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, enviar para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topologia | 0, 1 | Ajustar o grafo, restaurar escala legível |

Entrar em um painel de arquivos com Tab a partir da barra lateral, com F6 ou por
foco programático posiciona o foco na lista de arquivos, exatamente como
selecionar uma linha com o ponteiro. Em seguida, Tab alterna entre A/B. Escape
entra nas ferramentas do painel, onde a navegação normal por Tab fica
disponível; Escape retorna à lista. Clicar em um campo de texto ou seletor
preserva intencionalmente seu comportamento nativo. F6 percorre as regiões do
workspace, excluindo trilhas de navegação aninhadas. Essa tecla também sai da
entrada SSH; em um diálogo de editor, ela alterna entre as abas, ferramentas e
documento desse diálogo, nunca entre controles em segundo plano. Os demais
atalhos e a entrada de texto permanecem com essa superfície; o Console não
intercepta comandos digitados, texto em composição ou eventos de tecla já
tratados. Diálogos suspendem comandos em segundo plano. Um workspace de Arquivos
ou SSH mantido em segundo plano e oculto não pode executar atalhos de outra
página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento
compartilhado de tabela e busca vem de `TableViewport` e `SearchInput` do Prism.
Novas seções do Console devem usar esses primitivos e `data-keyboard-region`
para regiões relevantes. Botões existentes de busca e atualização podem expor
`data-console-command`; workspaces especializados registram ações de contexto
com `useConsoleActions`, habilitadas somente enquanto estiverem visíveis. Evite
instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões
na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A Topologia combina o status medido de processos/contêineres com os
relacionamentos configurados. `OmnitronProject.getTopology` usa as mesmas
definições de aplicação, o mesmo resolvedor de infraestrutura, a mesma
precedência de ambiente e as mesmas referências de cofre da stack que o
construtor de inicialização usa. Os diagnósticos somente leitura usam metadados de
bootstrap capturados e arquivos de configuração; eles nunca importam bootstraps
de aplicações nem compilam o código-fonte delas. Os metadados são preservados
entre transferências de backend. Quando nenhuma declaração capturada está
disponível, as dependências de arquivo/ambiente continuam visíveis e a cobertura
é marcada como incompleta. A análise extrai endpoints de banco de dados, Redis,
S3 e serviços declarados, além de `dependsOn`. Nenhuma configuração separada
de grafo é necessária. Serviços compartilhados recebem vínculos de cada
consumidor; endpoints externos aparecem como nós separados com status
**configurado / desconhecido** até haver evidência independente em tempo de
execução. Um endpoint de loopback local pode corresponder a um contêiner
compartilhado em outro projeto no mesmo daemon quando o serviço e a porta
publicada identificarem exatamente um provedor. Endereços de loopback remotos
permanecem no nó físico deles; correspondências ambíguas continuam como
endpoints configurados. A visualização do sistema restringe os avisos de
cobertura específicos de aplicação às aplicações exibidas, enquanto as
visualizações de projeto mantêm a cobertura da própria stack.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e
as chaves de configuração que estabelecem cada relacionamento. As setas apontam
do consumidor para o provedor; vínculos de propriedade exibem **Provisionado
para**. Vínculos tracejados de dependência descrevem configuração, não tráfego
medido. Informações de usuário, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível geram uma mensagem de dados incompletos em vez
de um grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e os contêineres deste daemon com
observações de stacks remotas entre projetos; um workspace de projeto restringe
esse inventário. Isto não é um rastreamento de pacotes: conexões arbitrárias
criadas apenas dentro do código da aplicação não são inferidas, e a configuração
atual pode divergir de um processo que ainda não foi reiniciado. Um contêiner
verde confirma a saúde relatada por ele, não a conexão de todos os consumidores
com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidor/provedor deixam espaço para os vínculos e se reorganizam
em uma única coluna em telas estreitas. Selecionar um nó destaca suas conexões;
o inspetor também oferece uma representação textual. O plano de controle aparece
uma única vez como o workspace do sistema, não como um projeto de aplicação
vazio. A identidade do pacote o diferencia de uma aplicação de usuário que por
acaso se chame `omnitron`.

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

## Estrutura do sistema de arquivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — ativos estáticos distribuídos como estão
- `src/`
  - `main.tsx` — ponto de entrada
  - `app.tsx` — raiz <App/>
  - `routes/` — definição do roteador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console carregadas sob demanda
  - `components/` — blocos compartilhados de construção de UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e vinculações tipadas dos serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos integrados do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco
grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**, **Infraestrutura**
e **Administração**). O cabeçalho oferece um acionador rotulado **Comandos**
(`Ctrl/Cmd+K`) e um menu **Conta** mostrando seu nome de usuário e papel, opções
explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado**
e **Sair**. O daemon verifica cada leitura ou ação quando o Console realiza a chamada.
Após o login, abra um recurso pelo espaço de trabalho e pelo nome público. Endereços inválidos ou
não autorizados exibem um aviso de indisponibilidade com um link direto para a primeira
página inicial acessível, sem repetir consultas negadas; favoritos salvos verificam
permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema e Configurações | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Estúdio de Agentes, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de Painéis | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação local de projeto é aberta na seção **Aplicações** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e a permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para consultar suas aplicações, incluindo aquelas observadas em um
nó remoto. No espaço de trabalho do sistema, o inventário abrange os processos deste daemon.
O resumo contabiliza as aplicações online e as stacks em execução e soma a CPU e a
memória residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto sua
sonda de saúde falha. **Saúde desconhecida** significa que o controlador não tem observações.
Falhas confirmadas e aplicações degradadas aparecem primeiro. Use o campo de busca de
aplicações (**Filtrar aplicações**, Escape limpa o texto mantendo o foco)
junto com **Precisa de atenção** para restringir a tabela. Aplicações paradas não exibem
valores provisórios zerados de CPU, memória, tempo de atividade e reinicializações; **Distribuição de recursos**
abrange somente aplicações online. Se a URL selecionar uma stack que não existe mais
no projeto, a Visão geral exibe um aviso com **Exibir todas as stacks**. **Métricas**
também possui um link direto no espaço de trabalho do sistema. Com o acesso apropriado, um
nome local abre essa aplicação e um nome remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória
na seleção. A partir do Console 0.4.13, o título e a seta compartilham um único controle de alternância. Quem usa o teclado pode focá-lo com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando
vários núcleos estão em uso. Uma falha na atualização identifica a origem e preserva as
últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe
o erro e oferece **Tentar novamente**. A sondagem periódica é pausada em uma aba oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome da aplicação ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** exibe as medições do processo e as verificações de saúde. **Logs** exibe suas entradas de log e filtros de nível. A aba **Métricas** carrega seu histórico ao ser aberta. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma em execução, ou atualizar as observações. Cada linha verifica seu identificador qualificado de aplicação e mantém um bloqueio síncrono em andamento por identificador para que cliques simultâneos em um processo não dupliquem comandos enquanto as outras linhas continuam responsivas; erros permanecem restritos àquele projeto, stack e identificador. Se um comando expirar ou perder a confirmação RPC, o Console recomenda checar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo o status em tempo de execução, as aplicações online
e configuradas e a contagem de nós.

Abra uma stack para inspecionar sua execução. O resumo apresenta prontidão, cobertura
(incluindo `X/Y nodes observed` quando o inventário de aplicações é parcial),
saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó
reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer problemas observados
de falha ou preservação (`Not ready`). **Tempo de execução** lista aplicações e
infraestrutura junto com o controle **Detalhes do processo**, que mantém PID, tempo de atividade
e colunas de instância única recolhidos até serem solicitados. **Releases e histórico**
carrega evidências de inicialização e resultados registrados sob demanda ao ser aberta e consulta periodicamente o estado da release
somente enquanto estiver ativa. **Configuração** exibe a declaração e a política de
infraestrutura. Para um operador com uma alteração permitida, essa aba se chama **Configuração e ações**.
Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada disponibiliza **Retomar aplicações instaladas** aos operadores. A página de detalhes exibe o comprovante de cada destino, as aplicações confirmadas e o motivo de falha. Após uma recuperação parcial ou um comprovante legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, em um cartão de stack ou na página de detalhes, abre um relatório de
prontidão sob demanda. Esse recurso é separado de Iniciar: ele nunca provisiona serviços, inicia aplicações,
executa comandos de saúde em contêineres nem aplica migrações. O indicador de progresso
aparece imediatamente; os resultados trazem o horário de observação, motivos individuais e
próximas ações. **Precisa de atenção** oculta verificações confirmadas. Uma falha na atualização preserva
o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueador. Imagens ausentes
exigem um pull; volumes nomeados ausentes iniciarão vazios. Bind mounts ausentes bloqueiam
a inicialização em vez de serem tratados como um diretório de configuração vazio e utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração estática
atual das aplicações. Declarações ausentes ou alteradas permanecem não verificadas. Administradores
podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto
em processos isolados, e em seguida repetir o diagnóstico. Essa é uma permissão
independente da visualização do relatório.

A primeira implementação verifica pré-requisitos locais do Docker. Para stacks remotas,
ela checa a configuração e o posicionamento, mas deixa explicitamente os pré-requisitos
do host de destino não verificados; ela nunca usa o Docker desta estação de trabalho como evidência para
um nó remoto. Use os diagnósticos de Nós e `omnitron infra inspect project/stack`
para obter as evidências complementares de RPC e de serviços do host. Credenciais de banco de dados,
esquema, migrações e inicialização bem-sucedida das aplicações ficam fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e **online /
implantações configuradas**, respectivamente. Um projeto com uma stack remota em execução
e uma stack local parada exibe `1/2 stacks`, e seis aplicações declaradas em ambas as
stacks exibem `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`.
O rodapé e o painel leem stacks e aplicações a partir da mesma resposta de inventário;
respostas atrasadas não podem substituir os contadores de outro espaço de trabalho. Observações com falha
preservam suas contagens com um marcador de desatualização. O menu de espaço de trabalho exibe os totais
de stacks configuradas para projetos inativos em vez de apresentar um status não observado como ativo.

O cartão de release de uma stack local rotula sua escolha durável como **Release para a próxima inicialização**. Abra **Implantar
release…** para conferir uma release. **Preparar release** verifica seus arquivos antes de uma
janela de manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um
administrador pode escolher **Atualizar declarações…** para aquela release e stack.
A caixa de diálogo checa a admissão novamente após a captura. **Inspecionar stack** abre o
destino quando seus processos atuais precisam parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado. **Usar árvore de trabalho…**
aparece em stacks locais paradas que permitem inicializações a partir do código-fonte. Essa opção inicia a stack
a partir do diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar somente as
aplicações. A confirmação passa a ser **Parar aplicações**, e o inventário
rotula os recursos retidos como **Contêineres mantidos**. Com a opção desativada,
**Parar stack** exclui os **Contêineres a excluir** listados após o encerramento das aplicações.
Alternar entre modos descarta a revisão anterior e obtém um novo digest; a confirmação
permanece desativada enquanto a revisão substituta carrega, está incompleta ou não é suportada
pelo controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma das duas
paradas. Contêineres retidos continuam visíveis nos diagnósticos de execução mesmo quando o
status das aplicações é **Parado**. Nenhum dos modos limpa a release selecionada, e ambos desativam
a retomada automática das aplicações até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual das aplicações e quaisquer evidências
de release do proprietário descrevem a execução real. Um registro de transferência ou um
ID selecionado, por si só, não comprova que todo processo em execução carregou aquela release.
Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para os limites da CLI e de
recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs de aplicações locais e replicados. Selecione um identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão continua sendo o log do daemon; escolher **Todas as aplicações** retira esse filtro de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto de produção não está registrado na máquina local. Os mesmos diagnósticos exibem o veredicto de integridade e as verificações individuais de cada aplicação, separadamente do status do processo: um processo online ainda pode ter uma fila de e-mails não saudável.

Os diagnósticos informam transporte RPC, autenticação, atualidade do heartbeat e temporização de novas tentativas separadamente do backlog de replicação e das confirmações. Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de verificados/restaurados; um diário de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay opcional de telemetria. Todo nó atualizado expõe sua observação de relay: um controlador pode informar um agregador de banco de dados local; um worker informa explicitamente **não aplicável** e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo permanece **indisponível**, assim como erros de autenticação e conectividade. A CLI e o Console interpretam o mesmo contrato; a ausência nunca se converte em uma leitura fictícia de saúde ou perda zero.

O modo ao vivo consulta `OmnitronLogs.streamLogs` periodicamente; intervalos de tempo e páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação, nível e rótulo. A paginação do histórico congela tanto o limite `from` quanto o `to` e relê a linha de fronteira em cada página; se o histórico mudar sob o cursor, o Console solicita que você atualize em vez de pular ou duplicar entradas. Limpar os filtros preserva os parâmetros de projeto e stack selecionados na URL. A busca por aplicação, nó e mensagem permanece visível. **Filtros** expande rótulos, níveis, intervalos de tempo e o comando copiável da CLI; sua contagem exibe os grupos de filtros avançados ativos mesmo quando recolhido. Recolher esse painel não redefine a consulta. As mensagens ocupam uma linha separada em telas estreitas e se expandem com Enter, Espaço ou ponteiro, incluindo entradas sem metadados estruturados. As cores de texto e severidade seguem o tema claro ou escuro ativo.

A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu nenhuma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI como `--level warn` também inclui severidades mais altas. Expanda uma linha para inspecionar o nó de origem e os metadados estruturados.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para o escopo de aplicação/nó selecionado. Filtros de busca, nível e tempo não são incluídos nesse comando base; o `--grep` da CLI é uma expressão regular.

### Métricas {#metrics}

**Métricas** usa gráficos Prism para CPU e memória residente, com janelas de 5 minutos, 15 minutos e 1 hora. Os buckets correspondem a médias de 10 segundos, 30 segundos e 1 minuto, respectivamente. Os rótulos de horário usam o fuso horário local do navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é limitada a 100%.

No espaço de trabalho do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações das stacks selecionadas, usando o mesmo inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da aplicação e do nó informante. Os aliases de stacks remotas são resolvidos a partir das implantações de stack e do registro de nós; um nome de aplicação coincidente em outra máquina não é incluído. Os totais da aplicação são o padrão; linhas de processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou teclado para ocultá-la ou exibi-la.
- **Dados** abre uma tabela rolável por teclado com o valor mais recente, média, pico, contagem de amostras e horário da última amostra. A média e o pico descrevem os buckets retornados, não extremos brutos no nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha têm estados diferentes; atualizações com falha mantêm o gráfico anterior com um aviso visível.
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual permanece disponível. Alterar o escopo ou a janela carrega essa seleção uma vez mesmo quando **Ao vivo** está pausado.
- A ingestão de logs é explicitamente global para o daemon. O painel opcional **Armazenamento de logs** exibe contagens acumuladas de todos os projetos, independentemente da janela de tempo selecionada. A varredura do armazenamento só é executada enquanto o painel está expandido, no máximo uma vez por minuto automaticamente.

Use o [Construtor de painéis](#dashboard-builder) em qualquer um dos espaços de trabalho para compor painéis. Seus gráficos de CPU e memória usam as mesmas observações retidas que a página **Métricas** do projeto.

### Topologia {#topology}

A ação **Espaço de trabalho** abre o [editor de destinos](./topology.md): rascunhos versionados, verificação de posicionamento, evidências de conexão e aceitação revisada. Destinos aceitos ficam separados da configuração de implantação e reinicialização; o editor não executa migrações em tempo de execução.

`/topology` é um diagrama de implantação construído a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Ele exibe as máquinas, aplicações, serviços provisionados e o gateway da stack selecionada. As arestas representam propriedade/dependências declaradas dos serviços, não tráfego de rede observado. Uma leitura incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe na área), em vez de reduzir toda a implantação para caber na janela. Cartões Prism compactos exibem nome, estado e leituras principais; listas de processos, identificadores de imagem e a configuração completa permanecem no inspetor. Grafos de dependência usam raias consumidor/provedor com um canal livre para roteamento; em telas estreitas, viram uma única coluna. Grafos sem evidência de dependência usam uma grade compacta. O inspetor Conexões explica a evidência de cada vínculo.

A barra de ferramentas oferece busca de nós, visualizações de grafo e lista, zoom, bloqueio de posicionamento, tela cheia e atualização. **Ajustar grafo** exibe todos os nós. Clique no percentual para retornar a uma escala legível. Arraste o canvas para deslocar a visão, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command enquanto rola para aplicar zoom. Quando o canvas estiver em foco, as teclas de seta deslocam a visão, `+` e `-` aplicam zoom, `0` ajusta o grafo e `1` restaura uma visualização legível. O minimapa tem uma margem interna ao redor da área visível e aparece quando o canvas tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se desloca com as teclas de seta. Segure Shift para deslocá-lo mais longe. **Bloquear posições dos nós** evita deslocamentos acidentais. As posições persistem entre atualizações periódicas e recarregamentos neste navegador para o projeto e a stack selecionados. **Organizar nós** limpa essas posições e restaura o layout responsivo. Buscar ou selecionar um nó o traz para a área visível em uma escala legível. Deslocar um cartão altera apenas sua posição no mapa.

Os vínculos declarados usam portas distintas e contornam cartões intermediários. Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma coluna usam o espaço livre ao lado deles. Canvas largos posicionam grupos de implantação lado a lado. Telas estreitas apresentam uma única coluna. Selecione um nó para destacar seus vínculos imediatos ou escolha **Focar vínculos** para isolá-los. Abra **Conexões** para consultar as evidências registradas. Se um cartão bloquear uma rota, seu relacionamento permanece disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha modal em janelas estreitas. As abas Prism oferecem a visão geral, conexões, configuração, métricas e logs disponíveis. O histórico de CPU/memória para aplicações locais vem do serviço de métricas, não de amostras inventadas quando a gaveta é aberta. As leituras são atualizadas com a consulta periódica; alterar o escopo limpa a seleção anterior. A capacidade desconhecida do host não é renderizada como um medidor. Os controles de ciclo de vida locais seguem as permissões do Console; aplicações remotas continuam gerenciadas por meio de sua stack proprietária.

### Contêineres {#containers}

`/containers` no espaço de trabalho do Omnitron exibe o inventário Docker deste controlador, incluindo contêineres do plano de controle e não atribuídos. Em um projeto, **Todas as stacks** exibe os contêineres locais pertencentes a esse projeto e links para suas stacks remotas. Selecionar uma stack local restringe a tabela aos rótulos de propriedade registrados para ela. **Total local** contabiliza as linhas nesse escopo.

Selecionar uma stack remota ou de cluster exibe a infraestrutura somente leitura agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada linha disponível exibe o serviço e o contêiner, com suas portas, ciclo de vida, integridade e configuração informados. Um nó pode informar um inventário vazio. Um inventário indisponível exibe sua cobertura e qualquer motivo informado. Expanda **Serviços configurados** para inspecionar declarações cujo estado em tempo de execução ainda não foi observado.

O acesso direto carrega locais de stack ausentes por meio do armazenamento compartilhado do projeto. Locais desconhecidos exibem um estado de carregamento; leituras com falha explicam o erro e oferecem a ação Tentar novamente. A página nunca trata metadados de stack indisponíveis como prova de que não existem stacks remotas. A barra de status controla a atualização contínua, e leitores simultâneos compartilham uma única solicitação.

O inventário exibe status observado, imagem, integridade, portas publicadas e escopo. **Não informado** não comprova integridade. Inspecione os logs a partir de uma linha. As ações de iniciar, parar, excluir e carregar logs exibem progresso no contêiner afetado e impedem ações duplicadas simultâneas. O Console atualiza o inventário observado após uma solicitação de ciclo de vida antes de habilitar outra ação. Um tempo limite esgotado ou RPC desconectado significa que a confirmação está indisponível: a operação talvez já tenha sido finalizada; essa incerteza fica visível no Console, que nunca reexecuta a mutação automaticamente. Se a atualização também falhar, a tabela mantém o último inventário com um erro de leitura separado; inspecione o estado atual antes de tentar novamente. Outras falhas preservam o motivo informado. As ações de ciclo de vida continuam obedecendo a funções e propriedade. Um indicador **Somente leitura** explica restrições de cluster ou plataforma; coloque-o em foco para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no espaço de trabalho do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou uma stack para restringir a tabela. Uma stack registrada com proprietário conhecido leva à stack desse projeto. Abra **Stacks** para inspecionar o estado atual, **Releases** para selecionar um build ou **Auditoria** para consultar o histórico completo de eventos.

A tabela padrão exibe a inicialização registrada mais recente por stack, incluindo origem, autor e release quando registrados. Ela não comprova o que está em execução agora. A tabela legada separada de aplicações preserva registros mais antigos, cujos rótulos de versão solicitados e status de sucesso não comprovavam a implantação de um artefato. O antigo caminho de mutação dela está desativado tanto em RPC quanto no Console; use o fluxo de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência acompanham o projeto e a stack selecionados, incluindo configurações importadas. Cada linha exibe o nó, a aplicação, a última fase e a mensagem de diagnóstico. **Detalhes da transferência** expõe o ID de operação, o horário de observação e qualquer ID de release. Uma observação obsoleta ou interrompida indica que a conclusão é desconhecida. Controladores anteriores podem retornar observações sem atribuição, que ficam em uma lista expansível separada. A página solicita apenas as visualizações permitidas ao usuário atual. A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar os alertas em todos os
espaços de trabalho. Quando a barra de status exibir uma contagem de disparos,
selecione-a para ir diretamente a **Alertas Ativos** em `/alerts#firing`. Isso
também funciona a partir do espaço de trabalho de um projeto. O link da barra
de status exige permissão para ler o resumo de alertas, os alertas ativos e as
regras.

As notificações da área de trabalho e sonoras usam a permissão de leitura de
alertas ativos. A primeira leitura bem-sucedida registra o que já está em
disparo. Alertas subsequentes na severidade selecionada em **Configurações** ou
acima dela podem notificar você em qualquer página, inclusive em uma aba em
segundo plano. Revogar o acesso ou encerrar a sessão descarta as leituras
pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas
ativos.

A lista de alertas ativos exibe até os 100 disparos mais recentes, com
severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na
lista até ser resolvido. Se os alertas se resolverem antes de você abrir o link,
a seção informa que não há alertas ativos. Cada uma das ações — reconhecer um
alerta e editar sua regra — exige a permissão correspondente.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. Desde a versão 0.4.13, o espaço de trabalho selecionado filtra as definições pelos seus destinos atuais e as execuções pelos destinos salvos na admissão. Uma definição com destinos em várias stacks aparece em cada espaço de trabalho correspondente. Um recibo legado apenas com um projeto aparece em **Todas as stacks** para esse projeto. Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o destino ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Rastreamentos {#traces}

`/traces` é o visualizador de rastreamentos distribuídos de escopo de sistema,
sustentado por `OmnitronTraces.queryTraces` e `OmnitronTraces.getServiceMap`.
Ambas as RPCs são executadas em paralelo via `Promise.allSettled` em uma
consulta periódica de 15 segundos (com atualização manual pelo botão da barra de
ferramentas ou pela tecla `R`), de modo que uma falha em um endpoint exibe um
aviso sem limpar a outra visualização.

Filtre a lista de rastreamentos recentes (até 50 rastreamentos correspondentes,
paginados via `AdminDataTable`) por **Serviço**, **Operação** e **Duração mínima
(ms)**, ou redefina todos os filtros com um clique. Expandir a linha de um
rastreamento abre sua hierarquia **SpanWaterfall**, exibindo o serviço, a
operação, a barra de linha do tempo relativa, a duração e o indicador de status
`ok` / `error` de cada span. Ao lado da lista, o **Mapa de Serviços** tabula as
contagens de chamadas de origem para destino, a latência média e o percentual de
erros (destacado quando a taxa de erros ultrapassa 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, hostname e registro de data e hora da última visualização.
- Barra de disponibilidade (90 dias de segmentos verdes, amarelos e vermelhos —
  sustentada por `getUptimeBar`).
- O horário mais recente de verificação de integridade registrado é atualizado
  junto com o status do nó, independentemente da agregação histórica mais lenta.
  Se a leitura do histórico estiver indisponível, a última evidência é mantida e
  um aviso é exibido.
- Teste de conectividade SSH.
- Ações por nó: drenar, excluir, editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó
  limpa qualquer rascunho de credencial SSH inserido e bloqueia o botão
  **Salvar** até que uma chave ou senha listada seja selecionada explicitamente
  para o novo destino; chaves descobertas nunca são selecionadas
  automaticamente. Renomear um nó preserva suas credenciais armazenadas.
  Substituir uma chave criptografada exige uma nova frase secreta ou marcar
  explicitamente a opção para excluir a frase secreta armazenada. A perda de
  acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster e as operações de
  destinatário anunciadas por esse backend. A ausência de evidência de
  participação em um daemon mais antigo aparece como desconhecida.

Em **Nós → Atualizações de backends gerenciados**, o administrador escolhe o
build e a ordem dos servidores. **Preparar a partir do catálogo do controlador**
distribui um runtime selado correspondente para cada servidor. A preparação
retorna um link imediatamente e exibe o progresso da qualificação. Revise o
candidato, o responsável e o alvo de reversão de cada servidor antes de
selecionar **Aplicar plano revisado**. Visualizadores podem reabrir o recibo
para conferir o que foi concluído e onde a execução parou. Consulte
[transferência de frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para detalhes sobre preparação de artefatos, comandos da CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo de sistema) para
inspecionar a cobertura de backups, os registros de arquivo e os recibos de
operação sem executar alterações. A página exige ao menos uma das permissões
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou
`OmnitronBackups.listOperations`. Cada aba carrega de forma independente ao
ser aberta, conta com um botão manual **Atualizar** e oculta as linhas
anteriores se alguma leitura falhar:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operação
  não confirmada, agendamentos configurados (próxima execução, resultado da
  última passagem, falhas, contagens ignoradas e excluídas), exclusões
  agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados,
  bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente
  origens legadas não registradas e o escopo de corpo do objeto.
- **Operações** (`listOperations`): recibos pendentes e revisados de backup e
  restauração, incluindo IDs de operação e estados
  `Reviewed · outcome still unknown`.

Os registros de arquivo e os nomes de agendamento exibidos vêm do índice do
controlador; eles não verificam a acessibilidade do destino nem comprovam a
prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para
alterações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos de escopo de sistema, atualizado a cada 15
segundos enquanto a aba está visível e espelhado pelo seletor de espaço de
trabalho no cabeçalho. Cada cartão exibe o nome de exibição e o identificador de
registro do projeto, as contagens de stacks ativas em relação ao total de stacks
registradas (separando fontes de configuração primárias e importadas), o caminho
absoluto do diretório, as stacks habilitadas e o tempo desde o registro;
selecionar o cartão abre o espaço de trabalho desse projeto.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a
  estrutura inicial de um projeto revisado.
- **Adicionar projeto existente** (`addProject`) — registra o diretório de um
  repositório existente que contenha uma configuração do Omnitron (após
  pré-visualização com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de
  subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho de
  repositório registrado e lista as configurações de stack anexadas.
- **Remover projeto** (`removeProject`) — cancela o registro do projeto sem
  excluir nenhum arquivo em disco. A remoção permanece desabilitada sempre que
  `runningStacks > 0`, até que todas as stacks em execução nesse projeto sejam
  interrompidas.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó da malha registrado quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** realiza consultas a cada cinco segundos enquanto a aba está visível. Pause a atualização para comparar os números ou use **Atualizar instantâneo do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem amplo espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o próprio instantâneo pela malha autenticada. Ambas as extremidades devem oferecer suporte a essa leitura. Se um nó mais antigo recusar a credencial da malha, a página indica o nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo próprio host.

Carga de CPU, memória reservada, ponto de montagem mais cheio e taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, o build reportado e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do enlace. Em pares atualizados, a taxa agrega as interfaces externas ativas assim que houver amostras disponíveis. Pares mais antigos reportam seu escopo original de amostragem de rede.

Um instantâneo parcial nomeia cada coletor ausente e o motivo. Um par indisponível mantém sua própria última observação acompanhada de um aviso. Trocar de host limpa a leitura anterior. Um instantâneo com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo instantâneo com `omnitron --json system --node <id>`.

### Construtor de Dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e depois escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, tempo de execução do controlador ou alertas em disparo. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação segue o projeto e a stack selecionados. Os painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, deslocá-lo para antes ou depois, ou excluí-lo. Essas ações funcionam pelo teclado. Os cartões se reorganizam em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas que o sustentam. Os gráficos históricos usam amostras retidas com seus registros de data e hora originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma solicitação de alerta que falhou não pode se transformar em uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações verificam o layout e criam um dashboard separado. As edições de layout ficam salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém as definições e os filtros dos painéis. As medições e as permissões vêm do Console de destino.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e as preferências de
alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição,
  função, ID de usuário) ao lado do cartão **Runtime do backend**
  (`BackendRuntimeCard`).
- **Segurança** — alteração de senha em autoatendimento, verificada no lado do
  cliente com `consolePasswordError` antes de chamar
  `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`,
  marca a sessão `current`, revoga sessões individuais não atuais via
  `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando houver
  mais de uma outra sessão ativa.
- **Notificações** — opções locais do navegador (`localStorage`) para
  notificações da área de trabalho (solicitando a permissão `Notification` do
  navegador ao ativar), alertas sonoros e o limite mínimo de severidade
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no
menu **Conta** do cabeçalho, e não em uma aba separada de Configurações.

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

O token de acesso é mantido em `sessionStorage` sob a chave `omnitron_token`
(via `SessionTokenStorage` do Prism). O logout limpa essa chave e chama
`OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`,
`validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de
transporte. Os IDs de sessão permanecem credenciais ao portador; o encerramento
autenticado de sessão também verifica a propriedade.

## RBAC na interface {#rbac-in-the-ui}

O webapp usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decorators RPC ativos e das regras de autorização. Não existe nenhuma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura correspondente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` do projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer concessão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultos quando a capacidade RPC correspondente está ausente |
| Access | Exibe as concessões de métodos da conta atual; controles de conta de administrador exigem suas próprias concessões |
| Workspace SSH | Somente administrador, com verificações ativas de sessão e propriedade em todas as operações |
| Settings | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades `service.method` tipadas; `AccessBoundary` usa a entrada de autenticação somente de proteção do Prism. Uma verificação ausente ou com falha não concede nenhuma permissão. O daemon impõe cada requisição de forma independente. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

O webapp usa `OmnitronEvents` para atualizações ao vivo:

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

O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/`. Eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e assina os eventos por meio de `OmnitronEvents`.

O webapp realiza a assinatura por meio de um único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta a store compartilhada de tempo real.
A barra de status mantém uma assinatura durante toda a sessão autenticada do Console,
incluindo o acesso direto a Access, Files ou Terminal. As assinaturas de página compartilham
a mesma conexão; sair de uma página não desconecta a barra de status.

**Live** significa que tanto a autenticação quanto a assinatura de eventos foram bem-sucedidas.
**Polling** significa que push está indisponível e consultas periódicas limitadas fornecem as atualizações.
Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada
anteriormente não pode deixar um indicador Live desatualizado para trás. O logout e as sessões
revogadas encerram suas assinaturas. Essas regras se aplicam a todas as funções autorizadas.

## Modos de build / execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento Vite
faz o proxy para o daemon (consulte `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket Netron
do daemon em `:9802`. O daemon já deve estar em execução (`omnitron up`).

O servidor de desenvolvimento fica propositalmente na porta `9810`, fora de `9800`–`9803`.
Antes ele solicitava `9802` — a porta WebSocket do daemon —, então não conseguia iniciar
enquanto o daemon com o qual deve se comunicar estava em execução, e seu próprio proxy
`/ws` apontava de volta para si mesmo. Faça login com a mesma conta usada no build de
produção — a migration `001_initial_schema` cria um único usuário `admin` com senha
`admin` na primeira inicialização do daemon, e a senha deve ser alterada em
Settings → Security antes de qualquer exposição externa. A inicialização do Console
recua para loopback enquanto essa credencial inicial continuar em uso. Um master recusa
o registro público TCP/HTTP/WebSocket até que a verificação de credenciais confirme que
a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado vai para `webapp/dist/`. Ele **não** é servido diretamente
pelo daemon — `omnitron webapp start` inicia um contêiner `omnitron-nginx` que
monta `dist/`, serve o conteúdo em `:9800` e faz proxy reverso de `/netron/*`
para o listener HTTP do daemon (`:9801`) e de `/ws` para seu transporte
WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação
enquanto o Console atende tráfego, use o [build isolado](#publishing-console-updates)
a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative backend e frontend juntos quando uma alteração adicionar serviços RPC.
`OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master;
copiar os ativos do navegador não os ativa. Planeje a reinicialização do daemon em torno
das cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e, então,
troque os ativos servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status de cada aplicação e o estado dos processos
filhos, não apenas a contagem agregada de processos online. Verifique se os executáveis nativos ainda
existem, se o grafo de dependências instalado resolve a instância correta do Titan e se
as verificações de runtime imutável passam. Processos de longa duração podem permanecer
saudáveis depois que suas dependências em disco se tornam incompatíveis com uma nova
inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do
banco de dados, os lockfiles e os artefatos reais de dependência. Uma revisão de
código-fonte ou um manifesto de hashes por si só não consegue reconstruir um runtime
vinculado em desenvolvimento que não foi arquivado. Não substitua o hash de integridade
antigo de um experimento para admitir novas dependências; registre uma continuação
distinta e retenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`, compare
cada processo que estava em execução anteriormente com a linha de base e cheque a saúde
das aplicações além do status do processo. Teste as visões de admin, operator e viewer,
a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se
as alterações de confiança e os eventos de ciclo de vida do terminal aparecem em Audit.
Exclua contas de teste temporárias e feche os shells de teste após a verificação.

### Abrir o webapp {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` recria o contêiner) |
| `omnitron webapp stop` | Para e exclui o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre o webapp em execução no navegador do sistema (inicia primeiro se estiver parado) |

Todos os comandos de ciclo de vida do Console aceitam `--json` com um único resultado
estruturado e sem texto de progresso. Uma etapa posterior que falha após uma
inicialização bem-sucedida é reportada como `outcome: "applied"`, em vez de sugerir
que o Console foi parado novamente. Use `omnitron --json webapp status` para
inspecionar o estado observado do contêiner; consulte
[Saída da CLI e resultados de ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projeto {#project-switcher}

O cabeçalho exibe o workspace nomeado pela URL atual. Use o menu de workspaces para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na
leitura inicial exibe seu erro e uma ação para tentar novamente. Quando uma
atualização falha após um sucesso anterior, as páginas que retêm a última
observação a identificam como desatualizada. A negação de acesso limpa as
leituras protegidas na visão afetada. Uma resposta atrasada da visão anterior
não pode repovoá-la. Verifique o workspace atual e a permissão antes de tentar
novamente.

## Características de desempenho {#performance-characteristics}

- **Code-splitting** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em intervalos e
  a store compartilhada de tempo real do `zustand` aplica os eventos push;
  sem camada de cache TanStack/React Query.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Como adicionar uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC exigidas e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guard de rota leem a mesma definição. Use o construtor compartilhado de URLs de workspace para links de recursos.
3. Faça a leitura por meio do serviço Netron tipado em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e a função com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o local adequado é `OmnitronSecrets` do daemon.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents`
  já emite a alteração, use-o — isso economiza muitas viagens de ida e
  volta RPC no daemon.
- **Ignorar o `AuthGuard`.** Toda rota protegida deve ficar dentro do
  wrapper `<AuthGuard>`; verificações de autenticação avulsas por página
  geram divergências.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço
  tipados de `src/netron/client.ts` — eles carregam o token bearer e
  fornecem tipos ponta a ponta a partir dos DTOs do daemon.

## SSH e administração de funções {#ssh-and-role-administration}

O [workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda (lazy) e permanece montado durante a navegação após o primeiro uso.

A seção [Access](./access.md) exibe a política do daemon em execução para todas as funções humanas. Administradores podem criar contas, alterar funções e revogar sessões. Alterações de conta e suas linhas de auditoria são confirmadas juntas; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e deslocamento. Um título oculto de nível um e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pai da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo na barra lateral identifica a seção proprietária do recurso aberto. Os breadcrumbs pai levam aos inventários que o operador pode ler. O botão Voltar do navegador restaura a página de referência com o workspace e o filtro originais.

O shell da aplicação ocupa o viewport disponível. Seu cabeçalho, navegação e barra de status ficam dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia têm rolagem interna própria. A barra de status oculta progressivamente os detalhes secundários em telas estreitas, preservando a conexão e a integridade da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

O trabalho acionado pelo usuário responde imediatamente no ponto de ação. O
componente compartilhado `OperationStatus` do Console exibe o nome dessa
operação, o contexto relevante e o tempo de espera decorrido; os botões de
carregamento do MUI evitam envios repetidos. Após dez segundos, o status informa
explicitamente que ainda aguarda confirmação. Esses são indicadores de espera,
não estimativas de progresso. Leitores de tela recebem o status sem anúncios
falados a cada segundo; as preferências de movimento reduzido são respeitadas.

A conexão e o encerramento de SSH, a abertura e o salvamento de arquivos, os
controles de transferência, as alterações de conta e função, as importações de
stacks, as leituras, planos e alterações de topologia, os salvamentos de
definições de automação, a limpeza de releases e a atualização manual de nós
usam esse feedback. Os erros permanecem na caixa de diálogo ou no workspace em
que a operação foi solicitada. Mutações não são repetidas automaticamente. Um
tempo limite de requisição não deve ser descrito como prova de que a operação
remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode
manter a última leitura bem-sucedida. Uma atualização explícita exibe seu
próprio estado de espera. As transferências mantêm o progresso de bytes e
arquivos vindo do daemon; um upload aguardando publicação não indica conclusão
apenas porque todos os bytes foram transmitidos.

O contrato de design para cada nova ação é o mesmo: reconhecimento imediato,
um estado de espera fidedigno, um resultado confirmado ou uma falha acionável e
detalhes sob demanda. Mantenha o feedback principal ao lado do controle que
iniciou a ação; evite banners e diálogos duplicados. A conclusão desconhecida é
um estado distinto, nunca sucesso nem um percentual inventado. O foco de
teclado e os anúncios acessíveis de status fazem parte da ação, não de um modo
de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de
diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem
acesso negado (403), identidade perdida (401), conflitos (409) e autoridade
indisponível (503). Nem um spinner nem uma mensagem de erro em inglês constituem
um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido continua a linha selecionada em uma única superfície, com um
destaque estreito para o nível e contexto alinhado separado por divisores finos.
Mensagens de várias linhas preservam quebras de linha e tokens longos quebram
dentro do viewport. Em janelas estreitas, a mensagem passa para baixo do
horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

Pressionar **Enter** ou **Espaço** na linha expande o evento. **Escape** recolhe
o evento e devolve o foco ao botão de expansão. Campos da aplicação, horários de
evento e de captura, stream de origem, trace e rótulos permanecem legíveis sem
abrir um cartão JSON. **Evento bruto** expõe o registro original completo,
incluindo a sequência de captura e os metadados de recebimento. **Copiar JSON**
copia esse registro e informa falhas da área de transferência com uma
alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a
rolagem horizontal dentro de `TableViewport`. Foque uma região de tabela nomeada
para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço
sem interceptar links ou botões aninhados. A paginação fica fora das linhas com
rolagem e se reorganiza quando o contêiner é estreito. `maxHeight` limita as
linhas, não a paginação. O Console define uma largura mínima legível para
tabelas operacionais largas em vez de comprimir suas colunas na janela.

Auditoria é um histórico exclusivo para administradores das ações do plano de
controle entre projetos; o seletor de workspace não restringe essa visão. Os
filtros de recurso, ação e ator são explícitos. Cada linha exibe data/hora
compacta, ação, resultado e ator. Expanda a linha com um clique, Enter ou Espaço
para consultar o horário exato, recurso, origem e detalhes estruturados por meio
do mesmo renderizador de campos dos logs da aplicação. Escape recolhe os
detalhes. Identificadores longos quebram dentro da linha.

Os selos de ator mantêm a distinção entre **Cliente local** (`omnitron-local`,
CLI ou MCP admitido pelo socket Unix privado), **Sistema** (a própria ação do
daemon), **Serviço** (outra entidade principal do plano de controle) e
**Usuário** (uma conta do Console). A identidade armazenada completa permanece
disponível nos detalhes; um selo não inventa um nome de usuário nem mescla
entidades principais distintas.

**Carregar mais antigos** congela a página visível e segue o ID da entrada
final. O servidor ordena empates de carimbo de data/hora por ID e compara os
carimbos dentro do PostgreSQL, para que a menor precisão de data/hora do
JavaScript não pule registros. **Retomar** ou **Atualizar** volta à página mais
recente. Um cursor excluído exige atualização; um histórico indisponível não é
representado como uma trilha vazia e saudável. Os detalhes estruturados têm
limite de tamanho e as credenciais são ocultadas tanto na gravação quanto na
leitura, incluindo arrays aninhados de registros mais antigos. Marcadores
históricos `[object]` não conseguem recuperar informações que nunca foram
armazenadas.

A seção de Acesso usa um menu compacto de ações de conta, uma referência de
funções recolhível e uma busca de permissões com opção de limpeza e estado
explícito quando não há correspondências. As permissões continuam vindo do
daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. As caixas de
diálogo preenchem viewports pequenos usando `100dvh`; o conteúdo rola enquanto os
botões de ação permanecem acessíveis. Rótulos longos de menu quebram de linha,
pares de campos de formulário são empilhados em janelas pequenas e ações
secundárias de conta devolvem o foco de teclado ao gatilho quando fechadas. Abra
uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um
menu ou formulário não a executa.

A seleção de workspace usa o mesmo menu MUI e o mesmo espaçamento do Prism que
as ações de linha, os controles Select e os menus de contexto. Grupos de menu
têm espaçamento simétrico nos divisores, e o menu rola dentro do viewport como
uma única região de teclado. As teclas de seta alternam entre os itens; Home/End
chegam às extremidades. **Adicionar projeto** abre o formulário de registro
existente e aparece apenas com `OmnitronProject.addProject`; abrir o formulário
não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando
inclui tanto `test/webapp` quanto os testes colocalizados em `webapp/src`, usando os mesmos aliases
da suíte do pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Os administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar a definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

**Agent Studio** conecta o operador a uma equipe por meio de conectores locais baseados em assinatura. No workspace do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a uma única stack. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimentar o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o modo watch usa a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada a partir de um projeto registrado. Isso não redescobre uma configuração não relacionada no diretório de trabalho de quem chamou o comando. Os watchers de build para aplicações registradas aparecem no mesmo status de watch que os watchers clássicos de arquivos.

Leituras de definição, builds iniciais e recompilações de watch resolvem os
rótulos de origem e diagnósticos do compilador em relação à entrada de origem.
Eles não dependem do diretório de trabalho do processo controlador. O código-fonte
de pacotes do workspace é compilado sob a mesma política de resolução; pacotes
instalados mantêm sua identidade de dependência em tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes com abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e os viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um seletor A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desativar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos verificados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`. A cobertura de backup, as consultas de auditoria, a integridade dos nós, o progresso de rollout e o progresso de build de releases são declarados na camada comum de DTO; as implementações do daemon consomem as mesmas definições. As exportações de tipos de serviço existentes permanecem disponíveis para compatibilidade. A verificação de tipos do Console não carrega implementações do daemon, de banco de dados ou de serviços, e um teste de regressão do grafo do compilador garante esse limite.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build` executa a verificação de tipos e compila para um diretório temporário antes de publicar. `omnitron webapp build` segue o mesmo caminho. Ele nunca permite que o Vite esvazie o diretório servido pelo nginx.

Os ativos com hash são incorporados antes que o novo HTML seja substituído de forma atômica, enquanto o diretório montado permanece no mesmo lugar. As URLs existentes não podem ter seus bytes alterados. O publicador mantém pelo menos três gerações e um período de carência de sete dias; a limpeza apaga apenas arquivos registrados no seu livro de publicação cujos bytes não mudaram. Ele nunca descarta arquivos não relacionados. O livro de publicação e uma trava exclusiva de escrita ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado à força deixa uma trava com o seu PID para inspeção; confirme se o processo foi interrompido antes de removê-la.

O congelador de runtime recusa pacotes que contenham um diretório `webapp` sem `webapp/dist/index.html`. Inclua o Console completo pré-compilado antes do congelamento; um pacote intencionalmente headless omite `webapp` por completo. Nunca altere um runtime selado para adicionar ativos ausentes: prepare um artefato completo, confira-o, ative-o por meio do fluxo de [handoff de backend](./backend-handoff.md) e reconcilie o contêiner do Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de ativos entram em cache: URLs com hash de conteúdo são imutáveis; ativos sem hash exigem revalidação após uma hora. Respostas com falha, incluindo chunks ausentes (404), usam `Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente mantenha o navegador preso em uma rota com falha após a recuperação. Navegadores que armazenaram essas falhas em cache em versões anteriores podem exigir uma recarga forçada.

Uma aba aberta preserva sua build em execução. O Console compara o ID dessa build com a versão em `/console-version.json` usando o [monitor de atualizações do Prism](../frontend/prism/components.md#update-notices). Dois avisos exibem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build diferente.
- **Não foi possível carregar esta página.** Um recurso falhou ao carregar. Confira a conexão antes de supor que há uma nova build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu rascunho e confira qualquer operação pendente antes de escolher **Recarregar**. A proteção contra alterações não salvas do editor de arquivos também se aplica a uma recarga explícita. O Console não atualiza a página nem repete comandos automaticamente.

Na raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir` com um novo destino para checar, empacotar e carimbar uma versão candidata. Para publicar a partir de um checkout revisado, execute o comando a seguir. Ele compila novamente e atualiza o diretório `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, a trava e os ativos para recuperação. Uma atualização apenas do Console não reinicia o daemon, as aplicações nem os workers de experimento. Atualizar o código do backend continua sendo uma [operação de manutenção do daemon](./daemon.md#updating-a-source-runtime) separada.

O Console configura o motor de gráficos usado pelo Prism com os renderizadores de linha/área e de barras, legendas, interação por teclado, barra de ferramentas, exportações e anotações. Outros consumidores do Prism mantêm o motor padrão. Adicione novas importações de gráficos em `src/charts.ts` do Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam a ordem de inicialização do código-fonte; teste a aplicação compilada em um navegador após alterar as regras de divisão em chunks, em vez de confiar apenas no código de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição interrompida de HTML, ativos de abas já abertas, conflitos de URL imutável e retenção limitada. Execute-a com `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos do nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à existência de recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas** para consultar cada intervalo de origem auditado, as linhas conferidas/esperadas, os registros existentes e restaurados, o horário da verificação, a precisão retida e o histórico anterior indisponível. Isso usa as mesmas evidências de `omnitron node check`; consulte o [procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível exibe a explicação, o horário da verificação e a fonte de prova separada. A auditoria original continua disponível; nenhum aviso pendente é limpo por uma leitura bem-sucedida da fila atual.

### Acompanhamento de logs em tempo real e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o acompanhamento em tempo real consulta em intervalos de dois segundos, usando uma janela limitada de até 50 eventos correspondentes por consulta, e retém até 2.000 linhas no navegador. Uma janela cheia é marcada de forma explícita: um pico pode exceder o que o acompanhamento exibe. Use um intervalo de tempo histórico e paginação para obter o registro completo retido no banco de dados, incluindo eventos atrasados com timestamps de origem anteriores. Os indicadores de captura/journal e de confirmação do banco de dados descrevem o armazenamento durável de forma independente dessa exibição limitada. Um indicador de ingestão saudável não garante que todas as linhas armazenadas estejam visíveis na tela no momento.

### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e nos detalhes da stack combina o inventário existente do projeto com o histórico de implantações. Ela mostra a contagem real de aplicações em execução/configuradas de cada stack e a acessibilidade dos nós. A última implantação registrada aparece datada e com link separado. A contagem de artefatos armazenados no controlador usa o filtro de projeto selecionado. Compilar um artefato não inicia uma stack.

**Histórico: test** é um rótulo histórico neutro. **Git: sem branch remota** descreve uma observação de controle de versão feita na compilação, não uma implantação local. Processos que não atestam sua release atual exibem **Release atual não informada**. Leituras com falha e nós inacessíveis permanecem como desconhecidos. As atualizações de inventário reutilizam o armazenamento compartilhado do workspace; trocar de projeto descarta respostas atrasadas do workspace antigo.

Recibos de inicialização confirmados aparecem separadamente do histórico de implantações, com cobertura por nó e motivos concretos para evidências ausentes ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação explícita somente leitura com os pacotes arquivados retidos. Essa ação exibe o progresso e mantém o resultado com timestamp separado da identidade de inicialização: arquivos instalados modificados, releases base ambíguas e backends de nó sem suporte não se tornam uma release confirmada em execução. Pontos de entrada correspondentes são rotulados como verificações parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione `--inspect-installed` para realizar a mesma comparação sob demanda em disco. Consulte [Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running) para conhecer os limites de evidência, o JSON e os códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma interface de operação pelo terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs consumidas pela aplicação web
- [Arquitetura](./architecture.md) — onde a aplicação web se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC `@omnitron-dev/prism/netron` usado pela aplicação web, além de componentes de UI selecionados (a maior parte da interface usa MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC subjacente para navegador sobre o qual o cliente netron do Prism é construído
