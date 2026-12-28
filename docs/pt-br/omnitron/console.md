---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura pela CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "9387b667b80ddd36"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique sua instância e geração. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação operada por você, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário caso ele esteja parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O espaço de trabalho selecionado
e suas permissões determinam quais dados e ações estão disponíveis.

## Interpretar um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma compilação de prévia do Console.
Compare o stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   de `search`. Todas as sete aplicações estão online. Uma delas reporta um aviso.
2. Abra **search → Visão geral**. Quatro das cinco verificações passam. A fila de indexação
   informa 42 documentos aguardando, sendo que o mais antigo entrou na fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde que o processo
   foi iniciado. O cartão de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível determinar quando os erros ocorreram apenas com base nesse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo
   próximo ao aviso. Verifique se a fila está sendo
   esvaziada antes de considerar uma reinicialização. A contagem sozinha não indica
   se a indexação travou.

Para uma segunda visão do mesmo stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e o stack `staging`. Se algum desses nomes diferir do seu destino
atual, troque de espaço de trabalho primeiro.

### Qual inicialização estou analisando? {#which-launch}

No cartão da aplicação local, verifique **Runtime → Geração** junto com o
handle do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após uma
reinicialização. Confira estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura abrange | O que fazer a seguir |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de outra geração não pode verificar esta inicialização. | Leia primeiro os avisos e as falhas. Se o relatório expirou ou a atualização falhou, confira o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O acompanhamento (tail) segue o handle local da aplicação. Ele pode abranger várias inicializações. | Compare os horários com a inicialização. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma única vez. |
| **Métricas** | O agregado refere-se ao handle local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e depois **Dados** para ver os valores mais recente, médio e de pico. Um traço indica ausência de amostra atual. Um zero indica um zero medido. |

**Ver logs** move o foco para a aba Logs. Adicione aos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo do espaço de trabalho e do stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com seus stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis em ambos os espaços de trabalho e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em um stack `dev`. Na **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e uma recarga de página identificam a mesma aplicação. O botão Voltar do navegador retorna ao espaço de trabalho de onde você veio.

Escolha **Todos os stacks** para ver o inventário completo de um projeto. Escolha um stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes de um stack têm seu próprio endereço, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de vários stacks. Selecionar um stack restringe essas observações e define o destino inicial de implantação.

O selo do espaço de trabalho conta os stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho exibe apenas o nome do stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente das ações {#consistent-action-placement}

Controles horizontais de cartões e linhas colocam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés dos cartões mantêm esses comandos comuns
agrupados na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas
com ícone identificam sua ação e seu recurso para tecnologias assistivas.

Menus de mais opções usam o componente compartilhado `RowActions`: comandos comuns primeiro,
comandos destrutivos por último, separados por um divisor. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de função, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do espaço de trabalho → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos independe do
cursor. A paleta de comandos usa a mesma navegação autorizada da barra lateral.
Os comandos de teclado acionam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / retroceder entre navegação, ferramentas, tabelas e espaços de trabalho |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; as setas operam abas e menus |
| Tabelas | Cima/Baixo, Home/End, Page Up/Down | Navegar pelas linhas; Enter abre, Espaço seleciona, Escape retorna à viewport |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela sua lista de arquivos; alternar A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Cima/Baixo, Espaço, Ctrl/Cmd+A | Estender a seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Esquerda/Direita, Alt+Esquerda/Direita | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topologia | 0, 1 | Ajustar o grafo à tela, restaurar escala legível |

Entrar em um painel de arquivos com Tab a partir da barra lateral, com F6 ou por foco programático posiciona o foco
na lista de arquivos, assim como selecionar uma linha com o ponteiro. Em seguida, Tab alterna entre A e B.
Escape entra nas ferramentas do painel, onde a navegação normal por Tab está disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre as regiões do espaço de trabalho, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, percorre as abas, as ferramentas
e o documento desse diálogo, nunca os controles em segundo plano. Os demais atalhos e entradas de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição nem eventos de tecla já tratados.
Diálogos suspendem os comandos em segundo plano. Um espaço de trabalho de Arquivos ou SSH mantido e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa o `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; espaços de trabalho especializados
registram ações contextuais com `useConsoleActions`, habilitadas apenas enquanto estiverem visíveis.
Evite instalar outro ouvinte global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle acionado por ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processos/contêineres com os relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, o mesmo resolvedor de
infraestrutura, a mesma precedência de variáveis de ambiente e as mesmas referências de vault do stack que o construtor de inicialização.
Diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando não há declaração capturada disponível,
as dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
O recurso extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem links de
cada consumidor; endpoints externos aparecem como nós separados com status **configurado / desconhecido**
até haver evidência independente em tempo de execução.
Um endpoint local de loopback pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas permanecem
como endpoints configurados. A visualização do sistema limita avisos de cobertura específicos de aplicação
às aplicações exibidas, enquanto as visualizações de projeto mantêm a cobertura de seus stacks.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; os links de propriedade indicam **Provisionado para**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Informações de usuário (userinfo), caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte indisponível no backend produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O espaço de trabalho do sistema combina as aplicações e os contêineres deste daemon com observações
de stacks remotos entre projetos; o espaço de trabalho de projeto restringe esse inventário. Isso não é um rastreamento de pacotes: conexões arbitrárias
criadas apenas dentro do código da aplicação não são inferidas, e a configuração atual
pode diferir de um processo que ainda não foi reiniciado. Um contêiner verde
confirma a saúde reportada por ele, não a conexão de cada consumidor a ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidor/provedor deixam espaço para os links e se reorganizam em uma única coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também fornece
uma representação textual. O plano de controle aparece uma vez como espaço de trabalho do sistema,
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
| Grafos | `@xyflow/react` (topologia, grafos de dependências) |
| Estado | stores do `zustand` em `src/stores/` |
| Divisão de código | `React.lazy()` por página; xterm carrega com o SSH; componentes do Prism usam subcaminhos explícitos |

## Estrutura do sistema de arquivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — ativos estáticos enviados como estão
- `src/`
  - `main.tsx` — ponto de entrada
  - `app.tsx` — raiz <App/>
  - `routes/` — definição de rotas
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console com carregamento sob demanda (lazy)
  - `components/` — blocos de construção compartilhados da interface
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e vinculações tipadas de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado do zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos nativos do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam as mesmas rotas, permissões e cinco
grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**,
**Infraestrutura** e **Administração**). O cabeçalho oferece um botão rotulado como
**Comandos** (`Ctrl/Cmd+K`) e um menu **Conta** que exibe seu nome de usuário e
papel, opções explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**),
**Atalhos de teclado** e **Sair**. O daemon verifica cada leitura ou ação quando o
Console a solicita. Após entrar, abra um recurso pelo espaço de trabalho e pelo
nome público. Endereços inválidos ou não autorizados exibem um aviso de
indisponibilidade com um link direto para a primeira página inicial acessível, sem
reexecutar consultas negadas; favoritos salvos validam permissões e stacks
existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação de proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicativos e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Um aplicativo local de projeto abre na seção **Aplicativos** do respectivo projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e a permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver seus aplicativos, incluindo aqueles
observados em um nó remoto. No espaço de trabalho do sistema, o inventário abrange
os processos deste daemon. O resumo contabiliza aplicativos online e stacks em
execução e soma o uso de CPU e memória residente reportados para a seleção.

Analise **Processo** e **Saúde** em conjunto. Um aplicativo pode estar online
enquanto sua sonda de saúde está falhando. **Saúde desconhecida** indica que o
controlador não possui observações. Falhas confirmadas e aplicativos degradados
aparecem primeiro. Use o campo de busca de aplicativos (**Filtrar aplicativos**,
onde Escape limpa mantendo o foco) junto com **Requer atenção** para restringir a
tabela. Aplicativos parados ocultam valores zerados provisórios de CPU, memória,
tempo de atividade e reinicializações; **Distribuição de recursos** abrange apenas
aplicativos online. Se a URL selecionar uma stack que não existe mais no projeto,
a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas** também tem
um link direto no espaço de trabalho do sistema. Com o acesso adequado, um nome
local abre o respectivo aplicativo e um nome remoto abre a stack que o reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de
CPU ou memória da seleção. A partir do Console 0.4.13, o título e o ícone de seta
compartilham um único controle de alternância. Usuários que navegam pelo teclado podem focar o controle com Tab e alternar com Enter ou Espaço. A escala acompanha a maior
leitura. O uso de CPU pode ultrapassar 100% quando vários núcleos estão em uso.
Uma atualização com falha identifica a origem e mantém as últimas leituras
disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe
o erro e oferece **Tentar novamente**. A consulta periódica é pausada quando a aba
está oculta.

### Lista e detalhes de aplicativos {#apps-list--detail}

Abra **Aplicativos** em um projeto. Cada linha identifica uma implantação e sua stack, o estado do processo, a saúde observada, as instâncias, o PID, o tempo de atividade, o uso de CPU e a memória. Pesquise pelo nome do aplicativo ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para um aplicativo local, **Visão geral** exibe as medições do processo, os pools de processos declarados e as verificações de saúde. **Logs** exibe as entradas de log e os filtros de nível, abrindo diretamente para o runtime selecionado e preservando seus filtros anteriores da lista ao retornar. A aba **Métricas** carrega o histórico ao ser aberta. Operadores com as permissões correspondentes podem iniciar um aplicativo parado, reiniciar ou parar um aplicativo em execução ou atualizar as observações. Cada linha valida o identificador qualificado do aplicativo e mantém uma trava síncrona por identificador durante a operação para que cliques simultâneos em um mesmo processo não dupliquem comandos enquanto as outras linhas permanecem responsivas; erros ficam restritos ao respectivo projeto, stack e identificador. Se um comando expirar ou perder a confirmação RPC, o Console orienta a verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações remotas de ciclo de vida pertencem à stack alvo.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo o status do runtime,
aplicativos online e configurados e a contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo exibe prontidão, cobertura
(incluindo `X/Y nodes observed` quando o inventário de aplicativos está parcial),
saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó
reporta severidade ou um último erro mesmo com a fila atualizada) e quaisquer
falhas ou problemas de preservação observados (`Not ready`). **Runtime** lista
aplicativos e infraestrutura junto com um controle **Detalhes do processo** que
mantém recolhidas as colunas de PID, tempo de atividade e instância única até que
sejam solicitadas. **Releases e histórico** carrega sob demanda as evidências de
inicialização e os resultados registrados quando aberta e consulta o estado da
release apenas enquanto estiver ativa. **Configuração** exibe a declaração e a
política de infraestrutura. Para um operador com permissão de alteração, essa aba
aparece como **Configuração e ações**. Iniciar, implantar e parar seguem os fluxos
normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicativos instalados** aos operadores. A página de detalhes exibe o comprovante de cada alvo, os aplicativos confirmados e o motivo da falha. Após uma recuperação parcial ou um comprovante legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicativos instalados](./projects.md#resume-installed-applications).

**Diagnosticar**, no cartão da stack ou na página de detalhes, abre um relatório
de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços,
inicia aplicativos, executa comandos de saúde em contêineres nem aplica migrações.
O indicador de progresso aparece imediatamente; os resultados trazem o horário da
observação, os motivos individuais e as próximas ações. **Requer atenção** oculta
as verificações confirmadas. Uma atualização com falha mantém o relatório anterior
e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens
ausentes exigem um pull; volumes nomeados ausentes serão iniciados vazios.
Montagens bind ausentes bloqueiam a inicialização em vez de serem tratadas como um
diretório de configuração vazio utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração
estática atual dos aplicativos. Declarações ausentes ou alteradas permanecem não
verificadas. Administradores podem usar **Atualizar declarações…**, que importa
explicitamente código confiável do projeto em processos isolados, e em seguida
repetir o diagnóstico. Essa permissão é independente da permissão para visualizar
o relatório.

A primeira implementação verifica pré-requisitos locais do Docker. Para stacks
remotas, ela valida a configuração e o posicionamento, mas deixa explicitamente
não verificados os pré-requisitos do host alvo; nunca usa o Docker desta estação
de trabalho como evidência para um nó remoto. Use o diagnóstico de Nós e
`omnitron infra inspect project/stack` para obter as evidências complementares de
RPC e dos serviços do host. Credenciais de banco de dados, esquema, migrações e a
inicialização bem-sucedida do aplicativo ficam fora desta verificação.

As proporções de stacks e aplicativos significam **em execução / configuradas** e
**implantações online / configuradas**, respectivamente. Um projeto com uma stack
remota em execução e uma stack local parada exibe `1/2 stacks`, e seis aplicativos
declarados em ambas as stacks exibem `6/12 apps`. Selecionar apenas a stack local
resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicativos da mesma
resposta de inventário; respostas atrasadas não podem substituir os contadores de
outro espaço de trabalho. Observações com falha mantêm suas contagens com um
marcador de dado desatualizado. O menu de espaço de trabalho exibe o total de
stacks configuradas para projetos inativos em vez de apresentar status não
observados como ativos em tempo real.

O cartão de release de uma stack local rotula sua escolha persistente como
**Release para a próxima inicialização**. Abra **Implantar release…** para
verificar uma release. **Preparar release** verifica seus arquivos antes de uma
janela de manutenção. Se as declarações da release candidata estiverem ausentes
ou desatualizadas, um administrador pode escolher **Atualizar declarações…** para
essa release e stack. A caixa de diálogo verifica a admissão novamente após a
captura. **Inspecionar stack** abre a stack alvo quando seus processos atuais
precisarem ser parados.
Após uma parada confirmada, **Implantar** inicia o código selecionado. **Usar
árvore de trabalho…** aparece em stacks locais paradas que permitem inicialização
a partir do código-fonte. Essa opção inicia a stack a partir do diretório
registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas os
aplicativos. A confirmação passa a ser **Parar aplicativos**, e o inventário
rotula os recursos mantidos como **Contêineres mantidos**. Com a opção desativada,
**Parar stack** remove os itens listados em **Contêineres a remover** após o
encerramento dos aplicativos. Alternar entre os modos descarta a revisão anterior
e obtém um novo digest; a confirmação permanece desabilitada enquanto a nova
revisão estiver carregando, incompleta ou não for suportada pelo controlador. Um
visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma
das duas paradas. Contêineres mantidos permanecem visíveis no diagnóstico de
runtime mesmo quando o status do aplicativo for **Parado**. Nenhum dos modos
limpa a release selecionada, e ambos desativam a retomada automática dos
aplicativos até que haja uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual do
aplicativo e quaisquer evidências de release fornecidas pelo proprietário
descrevem a execução real. Um registro de transferência ou apenas um ID
selecionado não comprova que todo processo em execução carregou essa release.
Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para os limites
da CLI e de recuperação de dados.

### Logs {#logs}

O visualizador global reúne logs de aplicações locais e replicados. Selecione o identificador exato de uma aplicação e, opcionalmente, um nó remoto registrado. O padrão continua sendo o log do daemon; escolher **Todas as aplicações** remove esse filtro de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto de produção não está registrado na máquina local. Os mesmos diagnósticos exibem o veredicto de integridade de cada aplicação e as verificações individuais, separadamente do status do processo: um processo online ainda pode ter uma fila de e-mail em risco.

Os diagnósticos informam transporte RPC, autenticação, atualidade do heartbeat e temporização de novas tentativas separadamente da fila pendente de replicação e das confirmações. Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de itens verificados e restaurados; um diário de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do retransmissor opcional de telemetria. Todo nó atualizado expõe a observação do seu retransmissor: um controlador pode informar um agregador de banco de dados local; um worker informa explicitamente **não aplicável** e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo permanece como **indisponível**, assim como erros de autenticação e conectividade. A CLI e o Console interpretam o mesmo contrato; a ausência de dados nunca vira uma leitura fictícia de saúde normal ou perda zero.

O modo ao vivo consulta periodicamente `OmnitronLogs.streamLogs`; intervalos de tempo e páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação, nível e rótulo. A paginação do histórico congela os limites `from` e `to` e relê a linha de fronteira em cada página; se o histórico mudar sob o cursor, o Console solicita que você atualize a visualização em vez de pular ou duplicar entradas. Limpar os filtros preserva os parâmetros de URL do projeto e da stack selecionados. A busca por aplicação, nó e mensagem permanece visível. **Filtros** expande rótulos, níveis, intervalos de tempo e o comando CLI copiável; seu contador exibe os grupos de filtros avançados ativos mesmo enquanto estiver recolhido. Recolher esse painel não redefine a consulta. Em telas estreitas, as mensagens ocupam uma linha separada e são expandidas com Enter, Espaço ou clique/toque, incluindo entradas sem metadados estruturados. As cores de texto e severidade seguem o tema claro ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI, como `--level warn`, também inclui severidades mais altas. Expanda uma linha para inspecionar seu nó de origem, metadados estruturados e — quando um `traceId` estiver presente — ir diretamente para esse trace distribuído em **Traces** sem perder seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` para o escopo de aplicação/nó selecionado. Filtros de busca, nível e tempo não são incluídos nesse comando base; a opção `--grep` da CLI usa expressão regular.

### Métricas {#metrics}

**Métricas** usa gráficos Prism para CPU e memória residente, com janelas de 5 minutos, 15 minutos e 1 hora. Os buckets correspondem a médias de 10 segundos, 30 segundos e 1 minuto, respectivamente. Os rótulos de horário usam o fuso horário local do navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não tem limite de 100%.

No workspace do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações nas stacks selecionadas, usando o mesmo inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da aplicação e do nó que a reportou. Aliases de stacks remotas são resolvidos a partir das implantações da stack e do registro de nós; uma aplicação com o mesmo nome em outra máquina não entra no cálculo; os totais da aplicação são o padrão; as linhas de processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione o chip de uma série com o mouse/toque ou teclado para ocultá-la ou exibi-la e compare diretamente as fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em telas móveis).
- **Dados** abre uma tabela rolável por teclado com o valor mais recente, média, pico, contagem de amostras e horário da última amostra. Média e pico descrevem os buckets retornados, não os extremos brutos por evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha têm estados diferentes; atualizações que falham mantêm o gráfico anterior com um aviso visível.
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual permanece disponível. Alterar o escopo ou a janela carrega essa seleção uma vez mesmo quando o modo Ao vivo está pausado.
- A ingestão de logs é explicitamente global para todo o daemon. O painel opcional **Armazenamento de logs** exibe contagens acumuladas para todos os projetos, independentemente da janela de tempo selecionada. A varredura desse armazenamento é executada apenas enquanto o painel estiver expandido, automaticamente no máximo uma vez por minuto.

Use o [Construtor de Painéis](#dashboard-builder) em qualquer um dos workspaces para compor painéis. Seus gráficos de CPU e memória usam as mesmas observações retidas da página **Métricas** do projeto.

### Topologia {#topology}

A ação **Workspace** abre o [editor de alvos](./topology.md): rascunhos versionados, validação de posicionamento, evidências de conexão e aceite após análise. Alvos aceitos ficam separados da configuração de implantação e reinicialização; o editor não executa migrações em tempo de execução.

`/topology` é um diagrama de implantação construído a partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Ele exibe as máquinas, aplicações, serviços provisionados e gateway da stack selecionada. As arestas representam relações declaradas de propriedade ou dependência entre serviços, não tráfego de rede observado. Uma leitura incompleta é identificada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe na tela), em vez de encolher todas as implantações para caber na janela. Cartões Prism compactos exibem nome, estado e leituras principais; listas de processos, identificadores de imagem e a configuração completa permanecem no inspetor. Grafos de dependência usam raias de consumidor e provedor com uma canaleta de roteamento desimpedida; em telas estreitas, passam a ter uma única coluna. Grafos sem evidência de dependência usam uma grade compacta. O inspetor de Conexões explica a evidência de cada vínculo.

A barra de ferramentas oferece busca de nós, visualizações em grafo e lista, zoom, bloqueio de posição, tela cheia e atualização. **Ajustar grafo** exibe todos os nós. Clique no percentual para retornar a uma escala legível. Arraste a tela para deslocar a visão, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command ao rolar para dar zoom. Quando a área do grafo estiver em foco, as setas deslocam a visão, `+` e `-` ajustam o zoom, `0` ajusta o grafo inteiro à tela e `1` restaura uma visualização legível. O minimapa possui uma margem interna ao redor da área visível e aparece quando há espaço suficiente na tela, inclusive com um inspetor aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as setas do teclado. Segure Shift para movê-lo por uma distância maior. **Bloquear posições dos nós** evita movimentos acidentais. As posições persistem entre atualizações periódicas e recarregamentos neste navegador para o projeto e a stack selecionados. **Organizar nós** limpa essas posições e restaura o layout responsivo. Buscar ou selecionar um nó traz o elemento para a área visível em uma escala legível. Deslocar um cartão altera apenas sua posição no mapa.

Vínculos declarados usam portas distintas e contornam cartões intermediários. Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma coluna usam o espaço livre ao lado deles. Telas largas posicionam grupos de implantação lado a lado. Telas estreitas apresentam uma única coluna. Selecione um nó para destacar seus vínculos diretos ou escolha **Focar conexões** para isolá-los. Abra **Conexões** para consultar a evidência registrada. Se um cartão bloquear uma rota, seu relacionamento permanece disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e um painel modal em telas estreitas. As abas Prism oferecem visão geral, conexões, configuração, métricas e logs disponíveis. O histórico de CPU/memória de aplicações locais vem do serviço de métricas, não de amostras geradas quando o painel é aberto. As leituras são atualizadas com as consultas periódicas; alterar o escopo limpa a seleção anterior. A capacidade desconhecida do host não é exibida como um medidor. Controles locais de ciclo de vida seguem as permissões do Console; aplicações remotas continuam sendo gerenciadas por meio de sua stack proprietária.

### Contêineres {#containers}

`/containers` no workspace do Omnitron exibe o inventário Docker deste controlador, incluindo contêineres do plano de controle e não atribuídos. Em um projeto, **Todas as stacks** exibe os contêineres locais pertencentes a esse projeto e fornece links para suas stacks remotas. Selecionar uma stack local restringe a tabela aos rótulos de propriedade registrados dela. **Total local** conta as linhas dentro desse escopo.

Selecionar uma stack remota ou de cluster exibe a infraestrutura somente leitura agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada linha disponível mostra o serviço e o contêiner, com suas portas informadas, ciclo de vida, saúde e configuração inicial. Um nó pode informar um inventário vazio. Um inventário indisponível exibe sua cobertura e qualquer motivo informado. Expanda **Serviços configurados** para inspecionar declarações cujo estado em tempo de execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do armazenamento compartilhado do projeto. Localizações desconhecidas exibem um estado de carregamento; leituras com falha explicam o erro e oferecem Tentar novamente. A página nunca trata metadados de stack indisponíveis como prova de que não existem stacks remotas. A barra de status gerencia a atualização contínua, e leitores simultâneos compartilham uma única requisição.

O inventário exibe status observado, imagem, integridade, portas publicadas e escopo. **Não informado** não comprova integridade. Inspecione os logs a partir de uma linha. As ações de iniciar, parar, remover e carregar logs vinculam cada alteração ao ID Docker exato do contêiner conferido (`expectedContainerId`), exibem o progresso no contêiner afetado e impedem ações simultâneas duplicadas para que um clique desatualizado não atue sobre um contêiner recriado. Após uma requisição de ciclo de vida, o Console atualiza o inventário observado antes de habilitar outra ação. Um tempo limite esgotado ou RPC desconectada significa que a confirmação não está disponível: a operação pode já ter sido concluída. O Console exibe essa incerteza e nunca repete a alteração automaticamente. Se a atualização também falhar, a tabela mantém o último inventário com um erro de leitura separado; inspecione o estado atual antes de tentar novamente. Outras falhas preservam o motivo informado. As ações de ciclo de vida ainda respeitam funções e propriedade. Um indicador **Somente leitura** explica restrições de cluster ou plataforma; coloque-o em foco para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no workspace do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou stack para filtrar a tabela. Uma stack registrada com proprietário conhecido possui um link para a stack daquele projeto. Abra **Stacks** para inspecionar seu estado atual, **Releases** para selecionar um build ou **Auditoria** para o histórico completo de eventos.

A tabela padrão exibe a inicialização mais recente registrada por stack, incluindo sua origem, ator e release quando registrados. Ela não comprova o que está em execução agora. A tabela legada separada de aplicações preserva registros mais antigos, cujos rótulos de versão solicitados e status de sucesso não comprovavam a implantação de um artefato. Seu antigo caminho de alteração está desabilitado tanto na RPC quanto no Console; use o fluxo de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e a stack selecionados, incluindo configurações importadas. Cada linha exibe o nó, a aplicação, a última fase e a mensagem de diagnóstico. **Detalhes da transferência** expõe o ID da operação, o horário da observação e eventual ID da release. Uma observação desatualizada ou interrompida indica que a conclusão é desconhecida. Controladores anteriores podem retornar observações sem atribuição, que aparecem em uma lista expansível separada. A página solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os espaços de trabalho. Quando a barra de status exibir uma contagem de disparos, selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também funciona a partir do espaço de trabalho de um projeto. O link na barra de status exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações na área de trabalho e sonoras usam a permissão de leitura de alertas ativos. A primeira leitura bem-sucedida registra o que já está disparando. Alertas subsequentes com severidade igual ou superior à selecionada em **Configurações** podem notificar você a partir de qualquer página, incluindo uma aba em segundo plano. Revogar o acesso ou encerrar a sessão descarta leituras pendentes. Uma sessão recém-autorizada inicia com sua própria lista de alertas ativos.

A lista ativa exibe até os 100 alertas em disparo mais recentes, com severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser resolvido. Se os alertas deixarem de disparar antes de você abrir o link, a seção informa que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem cada qual a permissão correspondente; atualizações e exclusões de regras enviam um `expectedRevision` otimista para que edições simultâneas falhem de forma limpa, em vez de se sobrescreverem silenciosamente.

Uma gaveta unificada de **Notificações** (construída com o `NotificationCenter` do Prism) combina notificações de alertas e de fluxos em um único feed e sincroniza confirmações de leitura privadas por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`. Os diálogos de revisão usam o `ReviewDialog` do Prism para que os títulos e as ações de confirmação permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O espaço de trabalho selecionado filtra as definições pelos seus alvos atuais e as execuções pelos alvos salvos no momento da admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução ao lado do seu escopo de alvos. Uma definição com alvos em várias stacks aparece em cada espaço de trabalho correspondente. Um comprovante legado que contém apenas um projeto aparece em **Todas as stacks** para esse projeto. Em uma execução interrompida, use **Inspecionar comprovantes remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos no escopo do sistema, suportado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de log abre e carrega os traces correspondentes diretamente em uma única consulta, preservando o contexto de navegação. As RPCs da lista e do mapa de serviços são executadas em paralelo via `Promise.allSettled` com sondagem a cada 15 segundos (além de atualização manual pelo botão da barra de ferramentas ou pela tecla `R`), de modo que uma falha em um endpoint exibe um aviso sem deixar a outra visualização em branco.

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados por meio de `AdminDataTable`) por **Serviço**, **Operação** e **Duração mín. (ms)**, ou redefina todos os filtros com um clique. Expandir uma linha de trace abre sua hierarquia **SpanWaterfall**, exibindo o serviço, a operação, a barra relativa na linha do tempo, a duração e o indicador de status `ok` / `error` de cada span. Ao lado da lista, **Mapa de serviços** apresenta em tabela a contagem de chamadas da origem ao destino, a latência média e o percentual de erros (destacado quando a taxa de erro ultrapassa 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, nome do host e carimbo de data/hora da última visualização.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos — suportada por `getUptimeBar`).
- O horário da última verificação de integridade registrada é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Se a leitura do histórico estiver indisponível, a última evidência é mantida e um aviso é exibido.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH preenchido e bloqueia **Salvar** até que uma chave listada ou senha seja explicitamente selecionada para o novo endereço de destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase secreta ou a marcação explícita da opção para remover a frase secreta armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster, as aplicações não saudáveis do nó (expirando verificações de prontidão obsoletas em vez de apresentar resultados antigos bem-sucedidos como atuais) e as operações de destinatário anunciadas por esse backend; os filtros de nós não saudáveis mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações gerenciadas de backend**, um administrador escolhe o build e a ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado correspondente para cada servidor. A preparação retorna um link imediatamente e exibe o progresso da qualificação. Revise o candidato, o proprietário e o alvo de rollback de cada servidor antes de escolher **Aplicar plano revisado**. Visualizadores podem reabrir o comprovante para ver o que foi concluído e onde a execução parou. Consulte [handoff de frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para preparação de artefatos, comandos da CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo do sistema) para inspecionar a cobertura de backup, os registros de arquivo e os comprovantes de operação sem executar mutações. A página exige pelo menos uma das permissões `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Cada aba é carregada de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operações não confirmadas, agendamentos configurados (próxima execução, resultado da última execução, falhas, contagens de itens ignorados e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e o escopo do corpo do objeto.
- **Operações** (`listOperations`): comprovantes pendentes e revisados de backup/restauração, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivo e os nomes de agendamento exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos no escopo do sistema, atualizado a cada 15 segundos enquanto a aba estiver visível e espelhado no seletor de espaços de trabalho do cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total registrado (separando fontes de configuração primárias e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o espaço de trabalho desse projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados do projeto mudam simultaneamente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura de um projeto inicial revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente que contém uma configuração do Omnitron (após pré-visualização com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório registrado e lista as configurações de stack anexadas.
- **Remover projeto** (`removeProject`) — remove o registro do projeto sem excluir nenhum arquivo do disco. A remoção permanece desabilitada sempre que `runningStacks > 0`, até que todas as stacks em execução nesse projeto sejam interrompidas.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na malha quando a sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** faz sondagens a cada cinco segundos enquanto a aba estiver visível. Pause o modo ao vivo para comparar os números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem amplo espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o seu próprio snapshot pela malha autenticada. Ambas as extremidades precisam oferecer suporte a essa leitura. Se um nó mais antigo recusar a credencial da malha, a página indica o nó e a permissão a ser verificada. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo próprio host.

Carga de CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, o build reportado e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em pares atualizados, a taxa agrega as interfaces externas ativas assim que houver amostras disponíveis. Pares mais antigos reportam seu escopo original de amostragem de rede.

Um snapshot parcial indica cada coletor ausente e o motivo. Um par indisponível mantém sua própria última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas disparados. Defina o título, a largura e, opcionalmente, o nome exato da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou depois (incluindo movimentações diretas pelo teclado com proteção contra conflitos em edições concorrentes de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cards são reorganizados em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas que o originam. Gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma falha na requisição de alertas não pode virar uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painel e filtros. Medições e permissões vêm do Console de destino.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e preferências de alerta locais ao navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição, papel, ID do usuário) ao lado do card **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha de autoatendimento validada no lado do cliente com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`, marca a sessão `current`, revoga sessões individuais que não sejam a atual via `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando houver mais de uma outra sessão ativa.
- **Notificações** — opções locais ao navegador (`localStorage`) para notificações na área de trabalho (solicitando permissão `Notification` do navegador ao ativar), alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu **Conta** no cabeçalho, em vez de em uma aba separada em Configurações.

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

O token de acesso é mantido em `sessionStorage` sob a chave `omnitron_token` (via `SessionTokenStorage` do Prism). O logout limpa esse valor e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de transporte. Os IDs de sessão continuam sendo credenciais ao portador; o logout autenticado também verifica a titularidade.

## RBAC na interface {#rbac-in-the-ui}

O webapp usa os três papéis humanos do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há uma matriz de papéis mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura correspondente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` de projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer concessão de leitura de `OmnitronBackups`) |
| Controles de mutação e diálogos | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de método da conta atual; os controles de conta de administrador exigem suas próprias concessões |
| Workspace SSH | Apenas para administradores, com verificações de sessão ativa e titularidade em cada operação |
| Configurações | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades tipadas no formato `service.method`; `AccessBoundary` usa a entrada de autenticação somente de guarda do Prism. Uma verificação ausente ou com falha não concede nada. O daemon impõe todas as requisições de forma independente. Consulte [Acesso ao Console](./access.md) para ver limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

O webapp usa `OmnitronEvents` para atualizações em tempo real:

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

O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/`. Eventos por push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e se inscreve por meio de `OmnitronEvents`.

O webapp se inscreve por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta a store compartilhada de tempo real. A barra de status mantém uma inscrição durante todo o uso autenticado do Console, incluindo o acesso direto a Acesso, Arquivos ou Terminal. As inscrições de página compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a inscrição de eventos tiveram sucesso. **Polling** significa que o push está indisponível e o polling limitado fornece as atualizações. Liberar o último consumidor redefine imediatamente o estado da conexão; uma página anteriormente conectada não pode deixar um indicador Ao vivo desatualizado para trás. O logout e as sessões revogadas encerram suas inscrições. Essas regras se aplicam a todos os papéis autorizados.

## Modos de build / execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento do Vite faz proxy para o daemon (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP do daemon) e `/ws` → transporte WebSocket do daemon na `:9802`. O daemon já precisa estar em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente na `9810`, fora de `9800`–`9803`. Ele costumava solicitar a `9802` — a porta WebSocket do daemon —, de modo que não conseguia iniciar enquanto o daemon com o qual deve se comunicar estava em execução, e seu próprio proxy `/ws` apontava de volta para si mesmo. Faça login com a mesma conta que você usa no build de produção — a migração `001_initial_schema` semeia um único usuário `admin` com senha `admin` na primeira inicialização do daemon, e a senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console faz fallback para loopback enquanto essa semente continuar em uso. Um master recusa o registro público TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a semente não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado vai para `webapp/dist/`. Ele **não** é servido diretamente pelo daemon — `omnitron webapp start` inicia um contêiner `omnitron-nginx` que monta `dist/`, serve o conteúdo em `:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon (`:9801`) e de `/ws` para o transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação enquanto o Console estiver atendendo tráfego, use o [build isolado](#publishing-console-updates) a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative backend e frontend juntos quando uma alteração adicionar serviços RPC. `OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master; copiar os assets do navegador não pode ativá-los. Planeje a reinicialização do daemon em torno das cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e, em seguida, troque os assets servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status de cada aplicação e o estado de seus processos filhos, não apenas a contagem agregada online. Verifique se os executáveis nativos ainda existem, se o grafo de dependências instalado resolve a instância pretendida do Titan e se as verificações imutáveis de runtime passam. Processos de longa duração podem continuar saudáveis depois que suas dependências em disco se tornam incompatíveis com uma nova inicialização.

Preserve o backend, o frontend, a configuração, um snapshot consistente do banco de dados, os lockfiles e os artefatos reais de dependência anteriores. Uma revisão de código-fonte ou um manifesto de hash por si só não consegue reconstruir um runtime vinculado em desenvolvimento e não arquivado. Não substitua o hash de integridade antigo de um experimento para admitir novas dependências; registre uma continuação distinta e retenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`, compare cada processo anteriormente em execução com a linha de base e verifique a saúde das aplicações além do status dos processos. Exercite as visualizações de admin, operator e viewer, a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se as alterações de confiança e os eventos de ciclo de vida do terminal aparecem em Auditoria. Remova as contas de teste temporárias e feche os shells de teste após a verificação.

### Abrir o webapp {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` recria o contêiner) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre o webapp em execução no navegador do sistema (inicia-o antes se estiver parado) |

Todos os comandos de ciclo de vida do Console suportam `--json` com um único resultado estruturado e sem texto de progresso. Uma etapa de acompanhamento que falha após uma inicialização bem-sucedida é reportada como `outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente. Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner; consulte [Saída da CLI e resultados de ciclo de vida](./cli.md#webapp-console-ui).

## Seletor de projeto {#project-switcher}

O cabeçalho mostra o workspace indicado pela URL atual. Use o menu de workspace para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao seu filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha inicial de leitura exibe o erro e uma ação para tentar novamente. Quando uma atualização falha após um sucesso anterior, as páginas que retêm a última observação a rotulam como desatualizada. A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta tardia da visualização anterior não pode repovoá-la. Verifique o workspace e a permissão atuais antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Divisão de código (code-splitting)** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas fazem polling no daemon em um intervalo e a store compartilhada `zustand` em tempo real aplica os eventos enviados por push; não há camada de cache TanStack/React Query.
- **WebSocket** para inscritos de `OmnitronEvents` — um socket `DaemonWsClient` por aba.

## Adicionar uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou projeto da página, as permissões RPC exigidas e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rota leem a mesma definição. Use o construtor compartilhado de URL de workspace para links de recursos.
3. Faça leituras por meio do serviço tipado do Netron em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Exercite a entrada direta, as trocas de workspace e o papel com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação; para segredos reais, o lugar certo é o `OmnitronSecrets` do daemon.
- **Fazer polling em vez de se inscrever.** Quando `OmnitronEvents` já emite a alteração, use-o — isso economiza muitos roundtrips de RPC ao daemon.
- **Ignorar o `AuthGuard`.** Toda rota protegida deve ficar sob o wrapper `<AuthGuard>`; verificações de autenticação ad-hoc por página acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço tipados de `src/netron/client.ts` — eles transportam o token ao portador e oferecem tipos ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e funções {#ssh-and-role-administration}

O [workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para todas as funções humanas. Administradores podem criar contas, alterar funções e revogar sessões. As alterações de conta e seus respectivos registros de auditoria são confirmados em conjunto; as consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um cabeçalho de nível um oculto e o título da aba do navegador preservam o nome da página para acessibilidade. Os itens pai da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os cabeçalhos de conteúdo continuam identificando cartões e subseções.

O item ativo na barra lateral identifica a seção proprietária do recurso aberto. Os breadcrumbs pai apontam para inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com o workspace e o filtro originais.

O shell da aplicação ocupa a janela de visualização disponível. O cabeçalho, a navegação e a barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam a própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, preservando a saúde da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

O trabalho disparado pelo usuário responde imediatamente no ponto de ação. O componente compartilhado `OperationStatus` do Console mostra o nome da operação, o contexto relevante e o tempo de espera decorrido; os botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o status informa explicitamente que ainda aguarda confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem uma atualização falada a cada segundo; as preferências de movimento reduzido são respeitadas.

A conexão e o encerramento de SSH, a abertura e o salvamento de arquivos, os controles de transferência, as alterações de conta e função, as importações de stacks, as leituras, os planos e as alterações de topologia, o salvamento de definições de automação, a limpeza de releases e a atualização manual de nós usam esse feedback. Os erros permanecem na caixa de diálogo ou no workspace em que a operação foi solicitada. Mutações não são reexecutadas automaticamente. Um tempo limite de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última leitura bem-sucedida. Uma atualização explícita exibe o próprio estado de espera. As transferências mantêm o progresso de bytes e arquivos vindo do daemon; um envio aguardando publicação não indica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: confirmação imediata, um estado de espera fiel, um resultado confirmado ou uma falha acionável, além de detalhes sob demanda. Mantenha o feedback principal ao lado do controle iniciador; evite banners e caixas de diálogo duplicados. A conclusão desconhecida é um estado distinto, nunca sucesso nem uma porcentagem fabricada. O foco do teclado e os anúncios acessíveis de status fazem parte da ação, não de um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um indicador de carregamento (spinner) nem uma string de erro em inglês constituem um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido dá continuidade à linha selecionada em uma única superfície, com uma marca estreita indicando o nível e contexto alinhado separado por divisórias finas. Mensagens de várias linhas preservam as quebras de linha e tokens longos quebram dentro da janela de visualização. Em janelas estreitas, a mensagem passa para baixo do horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

**Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Os campos da aplicação, os horários do evento e da captura, o stream de origem, o trace e os rótulos permanecem legíveis sem abrir um cartão JSON. **Evento bruto** expõe o registro original completo, incluindo a sequência de captura e os metadados de recebimento. **Copiar JSON** copia esse registro e informa falhas na área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro de `TableViewport`. Foque uma região nomeada da tabela para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação fica fora das linhas roláveis e se reorganiza quando o contêiner é estreito. `maxHeight` restringe as linhas, não a paginação. O Console define uma largura mínima legível para tabelas operacionais largas em vez de espremer suas colunas na janela.

A Auditoria é um histórico exclusivo para administradores das ações do plano de controle entre projetos; o seletor de workspace não restringe seu escopo. Os filtros de recurso, ação e ator são explícitos. Cada linha mostra de forma compacta o carimbo de data/hora, a ação, o resultado e o ator. Expanda-a com um clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e os detalhes estruturados por meio do mesmo renderizador de campos usado nos logs de aplicação. Escape recolhe os detalhes. Identificadores longos quebram dentro da linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP admitidos pelo soquete Unix privado), **Sistema** (a própria ação do daemon), **Serviço** (outra entidade principal do plano de controle) e **Usuário** (uma conta do Console). A identidade armazenada completa permanece disponível nos detalhes; um selo não inventa um nome de usuário nem mescla entidades principais distintas.

**Carregar mais antigos** congela a página visível e segue o ID da último registro; o servidor ordena empates de carimbo de data/hora por ID e compara os carimbos de data/hora dentro do PostgreSQL, para que a menor precisão de tempo do JavaScript não pule registros. **Retomar** ou **Atualizar** volta para a página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e saudável. Os detalhes estruturados têm tamanho limitado e as credenciais são ocultadas tanto na gravação quanto na leitura, incluindo arrays aninhados de registros mais antigos. Marcadores históricos `[object]` não conseguem recuperar informações que nunca foram armazenadas.

Acesso usa um menu compacto de ações da conta, uma referência de funções recolhível e uma busca de permissões limpável com um estado explícito para ausência de resultados. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as substituições de MUI do Prism. Caixas de diálogo preenchem janelas de visualização pequenas usando `100dvh`; o conteúdo delas rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram de linha, pares de campos de formulário se empilham em janelas pequenas e ações secundárias de conta devolvem o foco do teclado ao seu gatilho quando fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu ou formulário não a executa.

A seleção de workspace usa o mesmo menu MUI e o mesmo espaçamento do Prism que as ações de linha, os controles Select e os menus de contexto. Os grupos do menu têm espaçamento simétrico nas divisórias, e o menu rola dentro da janela de visualização como uma única região de teclado. As teclas de seta movem entre os itens; Home/End alcançam as extremidades. **Adicionar projeto** abre o formulário de registro existente e é exibido apenas com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto `test/webapp` quanto os testes localizados junto ao código em `webapp/src`, usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão de nós da topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para o `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar uma definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta origens, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

**Agent Studio** conecta um operador a uma equipe por meio de conectores de assinatura locais. No workspace do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a uma stack. O operador revisa a proposta. A criação e a implantação de arquivos usam as permissões e o processo de revisão dos respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o watch usa a última configuração de inicialização ou recarga aceita pelo daemon, incluindo uma configuração selecionada de um projeto registrado. Isso não redescobre uma configuração não relacionada a partir do diretório de trabalho do processo chamador. Os watchers de build de aplicações registradas aparecem no mesmo status de watch que os watchers de arquivos clássicos.

Leituras de definição, builds iniciais e recompilações em modo watch resolvem rótulos de origem do compilador e diagnósticos em relação ao ponto de entrada do código-fonte. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte de pacotes do workspace é compilado sob a mesma política de resolução; pacotes instalados preservam sua identidade de dependência de tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes com abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e os viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um seletor A/B. A exportação padrão é `/`, limitada pela autorização do administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos detectados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes de rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`. A cobertura de backup, as consultas de auditoria, a saúde dos nós, o progresso de rollout e o progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações de tipos de serviço existentes permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações de daemon, banco de dados ou serviços, e um teste de regressão do grafo do compilador impõe essa fronteira.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build`
executa a verificação de tipos e gera o build em um diretório temporário antes
de publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca deixa o Vite
esvaziar o diretório que o nginx está servindo.

Os recursos com hash são admitidos antes da substituição atômica do novo HTML,
enquanto o diretório montado permanece no lugar. URLs existentes não podem ter
seus bytes alterados. O publicador mantém pelo menos três gerações e um período
de tolerância de sete dias; a limpeza remove apenas arquivos registrados em seu
registro de publicação cujos bytes não foram alterados. Ela nunca remove arquivos
não relacionados. O registro de publicação e um bloqueio exclusivo de escrita
ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado à força deixa
um bloqueio com seu PID para inspeção; verifique se o processo parou antes de
removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console completo pré-compilado antes do
congelamento; um pacote intencionalmente headless omite `webapp` por completo.
Nunca altere um runtime selado para adicionar recursos ausentes: prepare um
artefato completo, verifique-o e, em seguida, ative-o pelo fluxo de
[transferência de backend](./backend-handoff.md) e reconcilie o contêiner do
Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de recursos são armazenadas em cache: URLs com
hash de conteúdo são imutáveis; recursos sem hash exigem revalidação após uma
hora. Respostas com falha, incluindo chunks ausentes (404), usam
`Cache-Control: no-store`. Isso evita que a ausência temporária de um arquivo
mantenha o navegador preso em uma rota com falha após a recuperação. Navegadores
que armazenaram esse tipo de falha em cache a partir de versões mais antigas
podem exigir um recarregamento forçado.

Uma aba aberta mantém o build que já foi carregado. O Console compara seu ID de
build com a versão em `/console-version.json` usando o
[monitor de atualização do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build
  diferente.
- **Não foi possível carregar esta página.** Um recurso falhou ao carregar.
  Verifique a conexão antes de supor que há um novo build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu
rascunho e verifique qualquer operação pendente antes de escolher
**Recarregar**. A proteção contra alterações não salvas do editor de arquivos
também se aplica a um recarregamento explícito. O Console não atualiza a página
automaticamente nem repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir`
com um novo destino para verificar, empacotar e carimbar um candidato. Para
publicar a partir de um checkout revisado, execute o comando a seguir. Ele gera
o build novamente e atualiza o diretório `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, o bloqueio e os recursos para
recuperação. Uma atualização exclusiva do Console não reinicia o daemon, as
aplicações nem os workers de experimentos. A atualização do código de backend
continua sendo uma [operação separada de manutenção do daemon](./daemon.md#updating-a-source-runtime).

O Console configura o motor de gráficos usado pelo Prism com os renderizadores
de linha/área e barras, legendas, interação por teclado, barra de ferramentas,
exportações e anotações. Outros consumidores do Prism mantêm o motor padrão.
Adicione novas importações de gráficos em `src/charts.ts` do Console ao
introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam a ordem de
inicialização do código-fonte; teste a aplicação compilada em um navegador após
alterar regras de chunking, e não apenas com base em um código de saída
bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição interrompida de HTML,
recursos de abas abertas existentes, conflitos de URL imutável e retenção
limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos do nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas**
para ver cada intervalo de origem auditado, as linhas verificadas/esperadas, os
registros existentes e restaurados, o horário da verificação, a precisão mantida
e o histórico anterior indisponível. Isso usa as mesmas evidências de
`omnitron node check`; consulte o
[procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível
exibe sua explicação, o horário da verificação e a fonte de comprovação
separada. A auditoria original permanece disponível; nenhum aviso não resolvido
é limpo por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo faz polling em intervalos de dois segundos, com uma
janela limitada de até 50 eventos correspondentes por consulta, e retém até
2.000 linhas no navegador. Uma janela cheia é sinalizada explicitamente: uma
rajada pode exceder o que o acompanhamento exibe. Use um intervalo de tempo
histórico e paginação para acessar o registro completo retido no banco de dados,
incluindo eventos que chegam atrasados com timestamps de origem anteriores. Os
indicadores de captura/journal e de confirmação do banco de dados descrevem o
armazenamento durável independentemente dessa exibição limitada. Um indicador
saudável de ingestão não afirma que todas as linhas armazenadas estejam na tela
no momento.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado de implantação** em Releases e nos detalhes da stack
combina o inventário existente do projeto com o histórico de implantação. Ela
exibe a contagem real de aplicações em execução/configuradas de cada stack e a
alcançabilidade dos nós. A última implantação registrada é datada e vinculada
separadamente. A contagem de artefatos armazenados no controlador usa o filtro
de projeto selecionado. Gerar um artefato não inicia uma stack.

**Histórico: teste** é um rótulo histórico neutro. **Git: sem branch remoto**
descreve uma observação do controle de versão feita no momento do build, não
uma implantação local. Processos que não atestam sua release atual exibem
**Release atual não informada**. Leituras com falha e nós inacessíveis
permanecem como desconhecidos. As atualizações de inventário reutilizam o store
compartilhado do workspace; trocar de projeto descarta respostas atrasadas do
workspace antigo.

Os recibos de inicialização verificados aparecem separadamente do histórico de
implantação, com cobertura por nó e motivos concretos para evidências ausentes
ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação
explícita somente leitura com os arquivos compactados retidos. A ação exibe o
progresso e mantém seu resultado com timestamp separado da identidade de
inicialização: arquivos instalados modificados, releases base ambíguas e
backends de nó não suportados não se tornam uma release em execução verificada.
Pontos de entrada correspondentes são rotulados como verificações parciais, não
como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para executar a mesma comparação sob demanda em disco.
Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para conhecer os limites das evidências, o formato JSON e os códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície de operação pelo terminal
- [Referência de serviços](./services-reference.md) — cada RPC que o
  webapp consome
- [Arquitetura](./architecture.md) — onde o webapp se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` usado pelo webapp, além de
  componentes de interface selecionados (a maior parte da interface é MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC
  subjacente no navegador sobre o qual o cliente netron do Prism é construído
