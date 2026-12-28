---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura pela CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "38d4c9b0e8505df7"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique sua instância e geração. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e sua observação mais recente.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando o
Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário caso ele esteja parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Ele utiliza os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações estão disponíveis.

## Leia um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma build de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   de `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Visão geral**. Quatro de cinco verificações passam. A fila de indexação
   relata 42 documentos aguardando, com o mais antigo na fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde que o processo
   iniciou. O bloco de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível determinar a data dos erros apenas a partir desse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo
   em torno do aviso. Verifique se a fila está
   esvaziando antes de considerar uma reinicialização. A contagem sozinha não permite saber
   se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um dos nomes diferir do seu alvo
atual, troque de workspace primeiro.

### Qual execução estou lendo? {#which-launch}

No cartão da aplicação local, leia **Runtime → Geração** junto ao
identificador do controlador e ao ID do processo. Uma aplicação pode manter seu nome entre
reinicializações. Confira estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura cobre | O que fazer em seguida |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de uma geração diferente não pode verificar esta execução. | Leia primeiro os avisos e as falhas. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar nos resultados anteriores. |
| **Logs** | O tail segue o identificador da aplicação local. Ele pode abranger várias execuções. | Compare os horários com os da execução. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma vez. |
| **Métricas** | O agregado refere-se ao identificador local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e depois **Dados** para ver os valores mais recentes, médios e de pico. Um traço indica ausência de amostra atual. Um zero indica um zero medido. |

**Ver logs** move o foco para a aba Logs. Adicione aos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis em ambos os workspaces e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. A partir da **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativo na barra lateral. Com acesso ao inventário, a trilha de navegação pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **Todas as stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm seu próprio endereço, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o alvo inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho mostra apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartões e linhas posicionam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés dos cartões mantêm esses comandos comuns
agrupados na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de ações adicionais (overflow) usam o componente compartilhado `RowActions`: comandos comuns primeiro e
comandos destrutivos por último, após um separador. A navegação por teclado segue essa
ordem e Escape retorna ao seu acionador. Caixas de diálogo de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de função, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos é independente do
cursor. A paleta de comandos usa a mesma navegação autorizada que a barra lateral.
Os comandos de teclado invocam as ações existentes e preservam verificações de permissão,
caixas de diálogo de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / retroceder entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Up/Down, Home/End, Page Up/Down | Navegar pelas linhas; Enter abre, Space seleciona, Escape retorna à viewport |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela lista de arquivos; alternar A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Left/Right, Alt+Left/Right | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topologia | 0, 1 | Ajustar o grafo à tela, restaurar escala legível |

Entrar em um painel de arquivos usando Tab a partir da barra lateral, F6 ou foco programático leva à
sua lista de arquivos, assim como selecionar uma linha com o ponteiro. Tab então alterna entre A/B.
Escape entra nas ferramentas do painel, onde a navegação comum por Tab está disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 alterna entre regiões do workspace, excluindo trilhas de navegação aninhadas.
Ele também sai da entrada SSH; em uma caixa de diálogo do editor, percorre as abas, ferramentas
e o documento dessa caixa de diálogo, nunca os controles em segundo plano. Os demais atalhos e a entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de teclado já tratados.
Caixas de diálogo suspendem comandos em segundo plano. Um workspace de Arquivos ou SSH mantido em memória e oculto
não pode executar atalhos para outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
esses primitivos e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processos/contêineres com relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de
infraestrutura, precedência de ambiente e referências de cofre da stack que o construtor de execução.
Os diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte de aplicação. Os metadados
são preservados entre transferências de backend. Quando nenhuma declaração capturada está disponível,
dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
A operação extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Não é necessária nenhuma configuração separada de grafo. Serviços compartilhados recebem links de
cada consumidor; endpoints externos são nós separados com status **configurado / desconhecido**
até que haja evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas permanecem como
endpoints configurados. A visualização do sistema limita os avisos de cobertura específicos de aplicação às
aplicações que exibe, enquanto as visualizações de projeto mantêm a cobertura de sua stack.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; links de propriedade indicam **Provisionado para**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Informações de usuário (userinfo), caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte indisponível no backend produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e contêineres deste daemon com observações de stacks
remotas entre projetos; um workspace de projeto restringe esse inventário. Isto não é uma captura de pacotes: conexões
arbitrárias criadas apenas dentro do código da aplicação não são inferidas, e a configuração
atual pode diferir de um processo que ainda não foi reiniciado. Um contêiner
verde confirma a saúde relatada por ele, não a conexão de cada consumidor com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidor/provedor deixam espaço para os links e se reorganizam em uma única coluna em telas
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
| Estado | stores `zustand` em `src/stores/` |
| Divisão de código | `React.lazy()` por página; xterm carrega com SSH; componentes do Prism usam subcaminhos explícitos |

## Estrutura do sistema de arquivos {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — ativos estáticos entregues como estão
- `src/`
  - `main.tsx` — ponto de entrada
  - `app.tsx` — raiz <App/>
  - `routes/` — definição do roteador
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console carregadas sob demanda
  - `components/` — blocos compartilhados de construção da UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados dos serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso às páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para builtins do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco
grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**, **Infraestrutura**
e **Administração**). O cabeçalho oferece um acionador rotulado **Comandos**
(`Ctrl/Cmd+K`) e um menu **Conta** mostrando seu nome de usuário e função, opções
explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado**
e **Sair**. O daemon verifica cada leitura ou ação quando o Console a chama.
Após fazer login, abra um recurso pelo seu espaço de trabalho e nome público. Endereços
inválidos ou não autorizados exibem um aviso de indisponibilidade com um link direto para a primeira
página inicial acessível, sem repetir consultas negadas; favoritos salvos validam
permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação de proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicativos e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Um aplicativo de projeto local abre na seção **Aplicativos** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo independente pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver seus aplicativos, incluindo os observados em um
nó remoto. No espaço de trabalho do sistema, o inventário abrange os processos deste daemon.
O resumo contabiliza os aplicativos online e as stacks em execução e totaliza a CPU e a
memória residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Um aplicativo pode estar online enquanto sua
verificação de integridade está falhando. **Saúde desconhecida** significa que o controlador não tem observações.
Falhas confirmadas e aplicativos degradados aparecem primeiro. Use o campo de
busca de aplicativos (**Filtrar aplicativos**; a tecla Escape limpa o campo mantendo o foco)
junto com **Precisa de atenção** para refinar a tabela. Aplicativos parados ocultam
valores zerados de preenchimento para CPU, memória, tempo de atividade e reinicializações; **Distribuição de recursos**
abrange apenas aplicativos online. Se a URL selecionar uma stack que não existe mais
no projeto, a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas**
também tem link direto a partir do espaço de trabalho do sistema. Com o acesso apropriado, um
nome local abre esse aplicativo e um nome remoto abre a stack que o reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória
na seleção. A partir do Console 0.4.13, o título e o ícone de seta compartilham um único controle de alternância. Quem usa o teclado pode focá-lo com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando
vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém as
últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe
o erro e oferece **Tentar novamente**. A consulta periódica pausa quando a aba está oculta.

### Lista e detalhes de aplicativos {#apps-list--detail}

Abra **Aplicativos** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome do aplicativo ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para um aplicativo local, **Visão geral** mostra as medições do processo, os pools de processos declarados e as verificações de integridade. **Logs** exibe as entradas de log e os filtros de nível, abrindo diretamente para o runtime selecionado e preservando os filtros anteriores da lista ao retornar. **Métricas** carrega seu histórico quando aberta. Operadores com as permissões correspondentes podem iniciar um aplicativo parado, reiniciar ou parar um aplicativo em execução ou atualizar as observações. Cada linha valida o identificador qualificado do aplicativo e mantém um bloqueio síncrono por identificador para requisições em andamento, de modo que cliques simultâneos em um processo não dupliquem comandos enquanto as outras linhas permanecem responsivas; os erros ficam restritos àquele projeto, stack e identificador. Se um comando atingir o tempo limite ou perder a confirmação RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar falha como certeza. Ações de ciclo de vida remotas pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo o status do runtime, os aplicativos online
e configurados e a contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra prontidão, cobertura
(incluindo `X/Y nodes observed` quando o inventário de aplicativos é parcial),
integridade da replicação (sinalizando `Check replication on N node(s)` quando um nó
reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer falhas observadas
ou problemas de preservação (`Not ready`). **Runtime** lista aplicativos e
infraestrutura juntos, com um botão de alternância **Detalhes do processo** que mantém as colunas de PID, tempo de atividade
e instância única recolhidas até que sejam solicitadas. **Releases e histórico**
carrega evidências de inicialização e resultados registrados sob demanda ao ser aberta e consulta o estado
da release apenas enquanto estiver ativa. **Configuração** mostra a declaração e a política de
infraestrutura. Para um operador com permissão para realizar alterações, essa aba se chama **Configuração e ações**.
Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicativos instalados** aos operadores. A página de detalhes mostra o recibo de cada destino, os aplicativos confirmados e o motivo de eventuais falhas. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicativos instalados](./projects.md#resume-installed-applications).

**Diagnosticar**, em um cartão de stack ou na página de detalhes dela, abre um relatório
de prontidão sob demanda. Esse recurso é separado de Iniciar: ele nunca provisiona serviços, inicia aplicativos,
executa comandos de verificação de integridade de contêineres nem aplica migrações. O indicador de progresso
aparece imediatamente; os resultados trazem o horário da observação, motivos individuais e
próximas ações. **Precisa de atenção** oculta as verificações confirmadas. Uma atualização com falha mantém
o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes
exigem um pull; volumes nomeados ausentes iniciarão vazios. Bind mounts ausentes bloqueiam
a inicialização em vez de serem tratados como um diretório de configuração vazio utilizável.

O diagnóstico somente leitura usa as declarações de inicialização salvas e a configuração estática atual
dos aplicativos. Declarações ausentes ou alteradas permanecem não verificadas. Administradores
podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto
em processos isolados, e depois repetir o diagnóstico. Essa é uma permissão
independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks remotas,
ela valida a configuração e o posicionamento, mas deixa explicitamente os pré-requisitos do host de destino
não verificados; ela nunca usa o Docker desta estação de trabalho como evidência para
um nó remoto. Use o diagnóstico de Nós e `omnitron infra inspect project/stack`
para obter evidências complementares de RPC e dos serviços do host. Credenciais de banco de dados,
esquema, migrações e inicialização bem-sucedida dos aplicativos ficam fora desta verificação.

As proporções de stacks e aplicativos significam **em execução / configuradas** e **implantações online /
configuradas**, respectivamente. Um projeto com uma stack remota em execução
e uma stack local parada mostra `1/2 stacks`, e seis aplicativos declarados em ambas
as stacks mostram `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`.
O rodapé e o painel leem stacks e aplicativos da mesma resposta de inventário;
respostas atrasadas não podem substituir os contadores de outro espaço de trabalho. Observações com falha
mantêm suas contagens com um marcador de desatualizado. O menu do espaço de trabalho exibe os totais de stacks
configuradas para projetos inativos em vez de apresentar status não observado como ao vivo.

O cartão de release de uma stack local rotula sua escolha persistente como **Release para a próxima inicialização**. Abra **Implantar
release…** para verificar uma release. **Preparar release** verifica seus arquivos antes de uma
janela de manutenção. Se as declarações do candidato estiverem ausentes ou desatualizadas, um
administrador pode escolher **Atualizar declarações…** para essa release e stack.
A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack** abre o
destino quando seus processos atuais precisam parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado. **Usar árvore de trabalho…**
aparece em stacks locais paradas que permitem inicializações a partir do código-fonte. Ela inicia a stack
a partir do seu diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas os
aplicativos. A confirmação passa a ser **Parar aplicativos**, e o inventário
rotula os recursos mantidos como **Contêineres mantidos**. Com a opção desativada,
**Parar stack** remove os **Contêineres a remover** listados após o encerramento dos aplicativos.
Alternar os modos descarta a revisão anterior e obtém um novo digest; a confirmação
permanece desabilitada enquanto a revisão substituta estiver carregando, incompleta ou não for suportada
pelo controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma das duas
paradas. Contêineres mantidos permanecem visíveis no diagnóstico de runtime mesmo quando o status
dos aplicativos é **Parado**. Nenhum dos modos limpa a release selecionada, e ambos desativam
a retomada automática de aplicativos até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual do aplicativo e qualquer evidência
de release do proprietário descrevem a execução real. Um registro de transferência ou apenas
um ID selecionado não comprova que todos os processos em execução carregaram essa release.
Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para os limites da CLI e de
recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs locais e replicados de aplicações. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; escolher **Todas as aplicações** remove esse filtro de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto o nó
do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto de
produção não está registrado na máquina local. Os mesmos diagnósticos exibem o veredito
de saúde e as verificações individuais de cada aplicação, separadamente do status do
processo: um processo online ainda pode ter uma fila de e-mails não saudável.

Os diagnósticos relatam transporte RPC, autenticação, atualidade do heartbeat e temporização de novas tentativas separadamente do backlog e das confirmações de replicação. Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de verificados/restaurados; um diário de reconciliação ilegível permanece como um aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay opcional de telemetria.
Cada nó atualizado expõe sua observação do relay: um controlador pode relatar um
agregador de banco de dados local; um worker relata explicitamente **não aplicável**
e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo
permanece como **indisponível**, assim como erros de autenticação e conectividade.
A CLI e o Console interpretam o mesmo contrato; a ausência nunca se torna uma leitura
inventada de saúde ou de perda zero.

O modo ao vivo consulta `OmnitronLogs.streamLogs` periodicamente; intervalos de tempo e
páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação,
nível e rótulo. A paginação do histórico congela os limites `from` e `to` e relê a linha
de fronteira em cada página; se o histórico mudar sob o cursor, o Console solicita que
você atualize a visualização em vez de pular ou duplicar entradas. Limpar os filtros
preserva os parâmetros de URL do projeto e da stack selecionados. A busca por aplicação,
nó e mensagem permanece visível. **Filtros** expande rótulos, níveis, intervalos de tempo
e o comando CLI copiável; sua contagem mostra os grupos de filtros avançados ativos mesmo
quando recolhido. Recolher esse painel não redefine a consulta. As mensagens ocupam uma
linha separada em telas estreitas e se expandem com Enter, Espaço ou ponteiro, incluindo
entradas sem metadados estruturados. As cores de texto e de severidade seguem o tema claro
ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de
nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e
histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma
severidade reconhecível. Para a mesma seleção em um nó remoto, use
`omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI,
como `--level warn`, também inclui severidades mais altas. Expanda uma linha para
inspecionar o nó de origem, os metadados estruturados e — quando um `traceId` estiver
presente — ir diretamente para esse rastreamento distribuído em **Traces** sem perder os
seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Os filtros de busca, nível e tempo não são
incluídos nesse comando base; a opção `--grep` da CLI é uma expressão regular. Use
**Limpar filtros** para remover os filtros de log ativos sem perder a área de trabalho
selecionada.

Administradores cuja função inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Redefinir histórico** em **Logs**. A
confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação digitada
(`RESET LOGS` ou `RESET BOTH`) e oferece **Verificar registro de auditoria** caso a
resposta de confirmação se perca, correspondendo a
[`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** usa gráficos do Prism para CPU e memória residente, com janelas de
5 minutos, 15 minutos e 1 hora. Os intervalos (buckets) são médias de 10 segundos,
30 segundos e 1 minuto, respectivamente. Os rótulos de tempo usam o fuso horário local
do navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é
limitada a 100%.

Na área de trabalho do sistema, os cartões resumem os processos do controlador. Em um
projeto, eles contam as aplicações nas stacks selecionadas, usando o mesmo inventário de
**Aplicações**. Os históricos preservam a identidade da métrica, da aplicação e do nó
que a reportou. Aliases de stacks remotas são resolvidos a partir das implantações de stack
e do registro de nós; uma aplicação com o mesmo nome em outra máquina não entra na conta; os
totais da aplicação são o padrão; as linhas de processos filhos são opcionais e não
devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou o teclado para ocultá-lo/exibi-lo e compare diretamente as fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em telas móveis).
- **Dados** abre uma tabela rolável pelo teclado com o valor mais recente, média, pico,
  contagem de amostras e horário da última amostra. A média e o pico descrevem os
  buckets retornados, não os extremos brutos no nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma falha na consulta têm
  estados diferentes; falhas de atualização mantêm o gráfico anterior com um aviso visível.
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual permanece
  disponível. Alterar o escopo ou a janela carrega essa seleção uma vez mesmo quando o
  modo Ao vivo está pausado.
- A ingestão de logs abrange explicitamente todo o daemon. O painel opcional
  **Armazenamento de logs** exibe contagens acumuladas para todos os projetos,
  independentemente da janela de tempo selecionada. A varredura desse armazenamento ocorre
  apenas enquanto ele está expandido, no máximo uma vez por minuto automaticamente.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Redefinir histórico** a partir de
  **Métricas** para visualizar e truncar o histórico de métricas do controlador
  (`RESET METRICS` ou `RESET BOTH` no `ReviewDialog`), com **Verificar registro de auditoria**
  disponível caso a resposta seja desconhecida.

Use o [Construtor de Dashboards](#dashboard-builder) em qualquer área de trabalho para compor painéis.
Seus gráficos de CPU e memória usam as mesmas observações retidas que a página **Métricas** do projeto.

### Topologia {#topology}

A ação **Área de trabalho** abre o [editor de alvo](./topology.md): rascunhos
versionados, validação de posicionamento, evidências de conexão e aceitação revisada.
Alvos aceitos são separados da configuração de implantação e reinicialização; migrações
em tempo de execução não são executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e
`OmnitronInfra.listContainers`. Ele exibe as máquinas, aplicações, serviços
provisionados e gateway da stack selecionada. As arestas representam a propriedade ou
dependências declaradas dos serviços, não o tráfego de rede observado. Uma leitura
incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe na tela), em vez de
reduzir todas as implantações para caberem na janela. Cartões compactos do Prism exibem
nome, estado e leituras principais; listas de processos, identificadores de imagem e a
configuração completa permanecem no inspetor. Grafos de dependência usam faixas de
consumidor/provedor com um corredor livre para roteamento; em telas estreitas, eles se
tornam uma única coluna. Grafos sem evidência de dependência usam uma grade compacta. O
inspetor de Conexões explica a evidência de cada conexão.

A barra de ferramentas oferece busca de nós, visualizações em grafo e lista, zoom,
bloqueio de posição, tela cheia e atualização. **Ajustar grafo** exibe todos os nós.
Clique na porcentagem para voltar a uma escala legível. Arraste o canvas para deslocar a
visualização, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command ao rolar
para aplicar zoom. Quando o canvas estiver em foco, as teclas de seta deslocam a
visualização, `+` e `-` ajustam o zoom, `0` ajusta o grafo e `1` restaura uma
visualização legível. O minimapa possui uma margem interna ao redor da sua área visível e
aparece quando o canvas tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de seta.
Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** impede movimentos
acidentais. As posições persistem entre atualizações periódicas e recarregamentos neste
navegador para o projeto e a stack selecionados. **Organizar nós** limpa essas posições e
restaura o layout responsivo. Buscar ou selecionar um nó o traz para a área visível em uma
escala legível. Deslocar um cartão altera apenas sua posição no mapa.

As conexões declaradas usam portas distintas e contornam os cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma
coluna usam o espaço livre ao lado deles. Em canvas largos, os grupos de implantação são
posicionados lado a lado. Telas estreitas exibem uma única coluna. Selecione um nó para
destacar suas conexões imediatas ou escolha **Focar conexões** para isolá-las. Abra
**Conexões** para ver as evidências registradas. Se um cartão bloquear uma rota, seu
relacionamento permanece disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha modal
em janelas estreitas. As abas do Prism oferecem as seções disponíveis de visão geral,
conexões, configuração, métricas e logs. O histórico de CPU/memória para aplicações locais
vem do serviço de métricas, não de amostras inventadas quando o painel lateral é aberto.
As leituras são atualizadas com a consulta periódica; alterar o escopo limpa a seleção
anterior. A capacidade desconhecida do host não é renderizada como um medidor. Os
controles locais de ciclo de vida seguem as permissões do Console; aplicações remotas
continuam gerenciadas pela stack responsável.

### Contêineres {#containers}

`/containers` no workspace do Omnitron exibe o inventário Docker deste
controlador, incluindo os contêineres do plano de controle e os não atribuídos.
Em um projeto, **Todas as stacks** mostra os contêineres locais pertencentes a
esse projeto e cria links para suas stacks remotas. A seleção de uma stack local
restringe a tabela aos rótulos de propriedade registrados dela. **Total local**
conta as linhas nesse escopo.

Ao selecionar uma stack remota ou de cluster, é exibida a infraestrutura em
modo somente leitura agrupada por nó, com as mesmas observações da página de
detalhes da stack. Cada linha disponível mostra o serviço e o contêiner, com
suas portas, ciclo de vida, saúde e configuração reportados. Um nó pode reportar
um inventário vazio. Um inventário indisponível exibe sua cobertura e qualquer
motivo informado. Expanda **Serviços configurados** para inspecionar declarações
cujo estado em tempo de execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do armazenamento
compartilhado de projetos. Localizações desconhecidas mostram um estado de
carregamento; leituras com falha explicam o erro e oferecem a opção Tentar
novamente. A página nunca trata metadados de stack indisponíveis como prova de
que não existem stacks remotas. A barra de status controla a atualização
contínua, e leitores concorrentes compartilham uma única requisição.

O inventário exibe o status observado, a imagem, a saúde, as portas publicadas e
o escopo. **Não informado** não comprova que o contêiner está saudável.
Inspecione os logs a partir de uma linha. Iniciar, parar, remover e carregar logs
vinculam cada mutação ao ID Docker exato do contêiner revisado
(`expectedContainerId`), exibem o progresso no contêiner afetado e impedem ações
duplicadas simultâneas para que um clique desatualizado não atue em um contêiner
recriado. Após uma requisição de ciclo de vida, o Console atualiza o inventário
observado antes de habilitar outra ação. Um tempo limite esgotado ou RPC
desconectado significa que a confirmação está indisponível: a operação pode já
ter sido concluída. O Console exibe essa incerteza e nunca reexecuta a mutação
automaticamente. Se a atualização também falhar, a tabela mantém o último
inventário com um erro de leitura separado; inspecione o estado atual antes de
tentar novamente. Outras falhas preservam o motivo informado. As ações de ciclo
de vida continuam obedecendo a papéis e propriedade. Um indicador **Somente
leitura** explica restrições de cluster ou da plataforma; coloque o foco nele
para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no workspace do sistema para ver transferências e
inicializações registradas entre projetos. Escolha um projeto ou stack para
restringir a tabela. Uma stack registrada com um proprietário conhecido traz um
link para a stack desse projeto. Abra **Stacks** para inspecionar seu estado
atual, **Releases** para selecionar um build ou **Auditoria** para o histórico
completo de eventos.

A tabela padrão mostra a inicialização registrada mais recente por stack,
incluindo sua origem, ator e release quando registrados. Ela não comprova o que
está em execução no momento. A tabela separada de apps legados preserva registros
mais antigos, cujos rótulos de versão solicitados e status de sucesso não
comprovavam a implantação de um artefato. Seu caminho antigo de mutação está
desabilitado tanto no RPC quanto no Console; use o fluxo de trabalho de
release/stack para implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e a stack selecionados,
incluindo configurações importadas. Cada linha exibe o nó, o app, a última fase
e a mensagem de diagnóstico. **Detalhes da transferência** expõe o ID da
operação, o horário da observação e qualquer ID de release. Uma observação
desatualizada ou interrompida indica que a conclusão é desconhecida.
Controladores mais antigos podem retornar observações sem atribuição, que têm
uma lista expansível separada. A página solicita apenas as visualizações
permitidas para o usuário atual. A CLI expõe as mesmas observações por meio de
`omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os
workspaces. Quando a barra de status exibir uma contagem de alertas disparados,
selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`.
Isso também funciona a partir de um workspace de projeto. O link da barra de
status exige permissão para ler o resumo de alertas, os alertas ativos e as
regras.

As notificações de área de trabalho e sonoras usam a permissão de leitura de
alertas ativos. A primeira leitura bem-sucedida registra o que já está em
disparo. Alertas subsequentes com severidade igual ou superior à selecionada em
**Configurações** podem notificar você em qualquer página, incluindo em uma aba
em segundo plano. Revogar o acesso ou sair da conta descarta as leituras
pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas
ativos.

A lista ativa mostra até os 100 alertas disparados mais recentes, com sua
severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na
lista até ser resolvido. Se os alertas forem normalizados antes de você abrir o
link, a seção indica que não há alertas ativos. Reconhecer um alerta e editar
sua regra exigem, cada uma, a permissão correspondente; atualizações e exclusões
de regras enviam um `expectedRevision` otimista para que edições concorrentes
falhem de forma clara, em vez de se sobrescreverem silenciosamente.

Uma gaveta unificada de **Notificações** (criada com o `NotificationCenter` do
Prism) combina notificações de alertas e de fluxos em um único feed e sincroniza
confirmações privadas de leitura por conta entre abas por meio de
`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e
do evento push `daemon.inbox_changed`. Os diálogos de revisão usam o
`ReviewDialog` do Prism para que os cabeçalhos e as ações de confirmação
permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as
etapas de uma execução registrada. O workspace selecionado filtra as definições
pelos seus destinos atuais e as execuções pelos destinos salvos na admissão;
você pode pesquisar execuções diretamente e inspecionar o nome original da
automação de cada execução ao lado de seu escopo de destino. Uma definição com
destinos em várias stacks aparece em cada workspace correspondente. Um recibo
legado que contém apenas um projeto aparece em **Todas as stacks** desse
projeto. Em uma execução interrompida, use **Inspecionar recibos remotos** para
verificar o destino ou **Continuar etapas restantes** para retomar o trabalho
revisado.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos no escopo do sistema,
alimentado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e
`OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de
log abre e carrega os traces correspondentes diretamente em uma única consulta,
preservando o contexto de navegação. Os RPCs da lista e do mapa de serviços são
executados em paralelo via `Promise.allSettled` em um ciclo de polling de 15
segundos (com atualização manual pelo botão da barra de ferramentas ou pela
tecla `R`), de modo que uma falha em um endpoint exibe um aviso sem deixar a
outra visualização em branco.

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados por
meio de `AdminDataTable`) por **Serviço**, **Operação** e **Duração mínima
(ms)**, ou redefina todos os filtros com um clique. Expandir uma linha de trace
abre sua hierarquia **SpanWaterfall**, exibindo o serviço, a operação, a barra
relativa na linha do tempo, a duração e o chip de status `ok` / `error` de cada
span. Ao lado da lista, o **Mapa de serviços** tabula a contagem de chamadas da
origem ao destino, a latência média e o percentual de erros (destacado quando a
taxa de erros ultrapassa 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, hostname e timestamp da última comunicação.
- Barra de disponibilidade (90 dias de segmentos verdes, amarelos e vermelhos —
  alimentada por `getUptimeBar`).
- O horário da verificação de saúde registrada mais recente é atualizado junto
  com o status do nó, independentemente da agregação histórica mais lenta. Uma
  leitura de histórico indisponível mantém a última evidência e exibe um aviso.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó
  limpa qualquer rascunho de credencial SSH inserido e bloqueia **Salvar** até
  que uma chave listada ou senha seja explicitamente selecionada para o novo
  destino; chaves descobertas nunca são selecionadas automaticamente. Renomear
  um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada
  exige uma nova frase secreta (passphrase) ou marcar explicitamente a opção
  para remover a frase secreta armazenada. Perder o acesso à descoberta de
  chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster, as aplicações não
  saudáveis do nó (expirando verificações de prontidão desatualizadas em vez de
  apresentar aprovações antigas como atuais) e as operações de destinatário
  anunciadas por esse backend; filtros de nós não saudáveis mantêm o foco
  enquanto os diagnósticos com escopo são investigados. Evidências de
  participação ausentes de um daemon mais antigo são exibidas como
  desconhecidas.

Em **Nós → Atualizações gerenciadas do backend**, um administrador escolhe o
build e a ordem dos servidores. **Preparar a partir do catálogo do controlador**
distribui um runtime selado correspondente para cada servidor. A preparação
retorna um link imediatamente e exibe o progresso da qualificação. Revise o
candidato, o proprietário e o destino de rollback de cada servidor antes de
escolher **Aplicar plano revisado**. Os visualizadores podem reabrir o recibo
para ver o que foi concluído e onde a execução parou. Consulte
[transferência de frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para preparação de artefatos, comandos de CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo do sistema) para
inspecionar a cobertura de backup, os registros de arquivo e os recibos de
operação sem executar mutações. A página exige pelo menos uma das permissões
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou
`OmnitronBackups.listOperations`. Cada aba é carregada de forma independente ao
ser aberta, conta com um botão manual **Atualizar** e oculta as linhas
anteriores caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operação
  não confirmada, agendamentos configurados (próxima execução, resultado da
  última execução, contagens de falhas, itens ignorados e itens excluídos),
  exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados,
  bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente
  origens legadas não registradas e o escopo do corpo do objeto.
- **Operações** (`listOperations`): recibos de backup/restauração pendentes e
  revisados, incluindo IDs de operação e estados
  `Reviewed · outcome still unknown`.

Os registros de arquivo e nomes de agendamento exibidos vêm do índice do
controlador; eles não verificam a acessibilidade do destino nem comprovam
prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para
mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos com escopo de sistema, atualizado a cada 15 segundos
enquanto a aba está visível e espelhado pelo seletor de espaço de trabalho no cabeçalho. Pesquise
projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição
e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total registrado
(separando fontes de configuração primárias e importadas), o caminho absoluto do diretório,
as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o espaço de trabalho
desse projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados
do projeto mudam de forma concorrente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura
  de um projeto inicial revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório
  existente contendo uma configuração do Omnitron (após pré-visualizar com
  `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de
  subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório
  registrado e lista as configurações de stack anexadas.
- **Remover projeto** (`removeProject`) — remove o registro do projeto sem
  excluir nenhum arquivo em disco. A remoção permanece desabilitada sempre que
  `runningStacks > 0`, até que todas as stacks em execução nesse projeto sejam interrompidas.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó de malha registrado quando a sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou, o horário da coleta e a duração. **Ao vivo** faz polling a cada cinco segundos enquanto a aba está visível. Pause-o para comparar números ou use **Atualizar instantâneo do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem amplo espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o seu próprio instantâneo pela malha autenticada. Ambas as pontas devem suportar essa leitura. Se um nó mais antigo recusar a credencial da malha, a página informa o nome do nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo seu próprio host.

Carga de CPU, memória comprometida, a montagem mais cheia e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, a compilação reportada e a carga expansível por núcleo. **Armazenamento** lista todas as montagens reportadas por utilização com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em pares atualizados, a taxa agrega as interfaces externas ativas assim que as amostras estão disponíveis. Pares mais antigos reportam seu escopo original de amostragem de rede.

Um instantâneo parcial nomeia cada coletor ausente e o motivo. Um par indisponível mantém sua própria última observação com um aviso. Trocar de host limpa a leitura anterior. Um instantâneo com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo instantâneo com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e depois escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas em disparo. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou para depois (incluindo
movimentações diretas por teclado com proteção contra conflitos em edições concorrentes de layout) ou
removê-lo. Essas ações funcionam pelo teclado. Os cartões se reorganizam em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Gráficos históricos usam amostras retidas com seus carimbos de data/hora originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma solicitação de alerta com falha não pode se transformar em uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painel e filtros. As medições e permissões vêm do Console de destino.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e as preferências de
alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição,
  função, ID de usuário) ao lado do cartão **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha em autoatendimento validada no lado do cliente com
  `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`,
  marca a sessão `current`, revoga sessões individuais não atuais via
  `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando mais de uma
  outra sessão está ativa.
- **Notificações** — alternâncias locais do navegador (`localStorage`) para notificações
  na área de trabalho (solicitando a permissão `Notification` do navegador ao ativar), alertas
  sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu
**Conta** do cabeçalho, em vez de uma aba separada de Configurações.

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
o limpa e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de transporte. Os IDs de sessão permanecem credenciais ao portador; o encerramento de sessão autenticado também verifica a propriedade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há uma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas somente quando o método de leitura subjacente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` do projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer permissão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as permissões de método da conta atual; os controles de conta de administrador exigem suas próprias permissões |
| Espaço de trabalho SSH | Somente administrador, com verificações ao vivo de sessão e propriedade em cada operação |
| Configurações | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades `service.method` tipadas; `AccessBoundary` usa a entrada de autenticação somente de proteção (guard-only) do Prism. Uma verificação ausente ou com falha não concede nada. O daemon impõe as regras de forma independente em cada solicitação. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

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

O Console usa dois transportes para uma única API do Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/`. Eventos de push usam o transporte WebSocket em `/ws`. O navegador autentica seu par Netron e faz a inscrição por meio de `OmnitronEvents`.

A aplicação web faz a inscrição por meio de um único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta o armazenamento em tempo real compartilhado.
A barra de status mantém uma inscrição durante todo o Console autenticado,
incluindo a entrada direta em Acesso, Arquivos ou Terminal. As inscrições de página compartilham
a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a inscrição em eventos foram concluídas com sucesso.
**Polling** significa que o envio por push está indisponível e o polling limitado fornece as atualizações.
Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada
anteriormente não pode deixar um indicador Ao vivo desatualizado para trás. O encerramento de sessão e sessões revogadas
fecham suas inscrições. Essas regras se aplicam a todas as funções autorizadas.

## Modos de build / execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa um `baseUrl` relativo, de modo que o servidor de desenvolvimento Vite
faz o proxy do daemon para ele (veja `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → transporte WebSocket do Netron
do daemon em `:9802`. O daemon já deve estar em execução
(`omnitron up`).

O servidor de desenvolvimento fica deliberadamente na porta `9810`, fora da faixa `9800`–`9803`.
Antes, ele pedia a porta `9802` — a porta WebSocket do daemon — então não
conseguia iniciar enquanto o daemon com o qual ele precisa se comunicar estava em execução,
e seu próprio proxy `/ws` apontava de volta para ele mesmo. Entre com a mesma conta que você usa no
build de produção — a migração `001_initial_schema` cria inicialmente um único
usuário `admin` com senha `admin` na primeira inicialização do daemon, e a
senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial permanecer em uso. Um master recusa o registro público TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado vai para `webapp/dist/`. Ele **não** é servido
diretamente pelo daemon — `omnitron webapp start` inicia um
contêiner `omnitron-nginx` que monta `dist/`, o serve na porta
`:9800` e faz proxy reverso de `/netron/*` para o listener HTTP
do daemon (`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler este diretório diretamente. Para validação
enquanto o Console estiver atendendo tráfego, use o [build isolado](#publishing-console-updates)
a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC.
`OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master;
copiar os ativos do navegador não os ativa. Planeje a reinicialização do daemon considerando
as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e, em seguida, troque os
ativos servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status de cada aplicação e o estado dos processos filhos,
não apenas a contagem agregada de serviços online. Verifique se os executáveis nativos ainda existem,
se o grafo de dependências instalado resolve a instância correta do Titan e
se as verificações imutáveis de runtime passam. Processos de longa duração podem permanecer saudáveis
mesmo depois que suas dependências em disco se tornam incompatíveis com uma inicialização do zero.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do banco de dados,
os lockfiles e os artefatos reais de dependência. Uma revisão do código-fonte ou um
manifesto de hashes, por si sós, não conseguem reconstruir um runtime vinculado ao desenvolvimento e não arquivado.
Não substitua o hash de integridade antigo de um experimento para admitir novas dependências;
registre uma continuação distinta e mantenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`,
compare cada processo que estava em execução antes com a linha de base e verifique a saúde das aplicações
além do status dos processos. Teste as visualizações de admin, operador e visualizador,
a revogação de sessões e uma conexão SSH verificada de forma independente. Verifique se
as alterações de confiança e os eventos do ciclo de vida do terminal aparecem em Auditoria. Remova contas
de teste temporárias e feche shells de teste após a verificação.

### Abrir o webapp {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre o webapp em execução no navegador do sistema (inicia-o antes se estiver parado) |

Todos os comandos de ciclo de vida do Console aceitam `--json`, retornando um único resultado estruturado e
sem texto de progresso. Uma etapa subsequente que falhe após uma inicialização bem-sucedida é reportada como
`outcome: "applied"`, em vez de sugerir que o Console foi parado novamente.
Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner;
veja [saída da CLI e resultados do ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projetos {#project-switcher}

O cabeçalho exibe o workspace indicado pela URL atual. Use o menu de workspace para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na leitura
inicial exibe o erro correspondente e uma ação para tentar novamente. Quando uma atualização falha após um
sucesso anterior, as páginas que mantêm a última observação a marcam como desatualizada.
A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta atrasada
da visualização anterior não pode preenchê-la novamente. Verifique o workspace atual
e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Code-splitting** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em intervalos e
  a store em tempo real compartilhada do `zustand` aplica os eventos enviados por push; não há
  camada de cache com TanStack/React Query. `usePolledResource` e
  `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando as referências de callback
  somente após renderizações confirmadas), de modo que o `<Suspense>` do React desconecte os temporizadores e
  pause as leituras em segundo plano enquanto uma visualização estiver suspensa ou oculta, e os leitores
  de inventário montados permaneçam disponíveis durante o polling na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC necessárias e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rotas leem a mesma definição. Use o construtor compartilhado de URLs de workspace para links de recursos.
3. Faça a leitura por meio do serviço Netron tipado em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e o papel com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o lugar certo é o `OmnitronSecrets` do
  daemon.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents`
  já emitir a alteração, use-o — isso economiza muitas
  viagens de ida e volta RPC ao daemon.
- **Contornar o `AuthGuard`.** Toda rota protegida deve ficar
  dentro do wrapper `<AuthGuard>`; verificações de autenticação avulsas por página
  acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de
  serviço tipados de `src/netron/client.ts` — eles enviam o
  token bearer e fornecem tipagem de ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e papéis {#ssh-and-role-administration}

O [workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) mostra a política do daemon em execução para cada papel humano. Administradores podem criar contas, alterar papéis e revogar sessões. As alterações de conta e seus respectivos registros de auditoria são confirmados juntos; as consultas ao diretório de contas nunca retornam hashes de senha ou segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um título oculto de nível um e o título da aba do navegador mantêm o nome da página para fins de acessibilidade. Os níveis superiores da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo na barra lateral identifica a seção à qual o recurso aberto pertence. Os breadcrumbs superiores vinculam aos inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com seu workspace e filtro originais.

O shell da aplicação ocupa toda a viewport disponível. Seu cabeçalho, sua navegação e sua barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam a própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a saúde da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback de operações {#feedback-for-operations}

As ações acionadas pelo usuário respondem imediatamente no ponto de interação. O componente compartilhado `OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo de espera decorrido; os botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o status informa explicitamente que ainda aguarda confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem anúncios sonoros a cada segundo; preferências de movimento reduzido são respeitadas.

A conexão e o encerramento de sessões SSH, a abertura e o salvamento de arquivos, os controles de transferência, as alterações de conta e função, as importações de stacks, as leituras, os planos e as alterações de topologia, o salvamento de definições de automação, a limpeza de releases e a atualização manual de nós usam esse feedback. Os erros permanecem na caixa de diálogo ou no workspace em que a operação foi solicitada. Mutações não são repetidas automaticamente. Um tempo limite de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. As transferências preservam o progresso de bytes e arquivos fornecido pelo daemon; um upload aguardando publicação não indica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: confirmação imediata de recebimento, um estado de espera fiel à realidade, um resultado confirmado ou uma falha acionável e detalhes sob demanda. Mantenha o feedback principal ao lado do controle que iniciou a ação; evite banners e caixas de diálogo duplicados. A conclusão desconhecida é um estado distinto, nunca sucesso nem uma porcentagem fabricada. O foco do teclado e os anúncios acessíveis de status fazem parte da ação, não sendo um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner nem uma mensagem de erro em inglês constituem um contrato de automação.

### Lendo um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido dá continuidade à linha selecionada em uma única superfície, com um marcador lateral fino indicando o nível e o contexto alinhado separado por divisórias discretas. Mensagens de várias linhas preservam quebras de linha, e tokens longos quebram dentro da viewport. Em janelas estreitas, a mensagem desce para baixo do horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

Pressionar **Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Campos da aplicação, horários de evento e de captura, fluxo de origem, trace e rótulos permanecem legíveis sem abrir um cartão JSON. **Evento bruto** expõe o registro original completo, incluindo sequência de captura e metadados de recebimento. **Copiar JSON** copia esse registro e informa falhas da área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro de `TableViewport`. Foque uma região de tabela nomeada para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação fica fora das linhas roláveis e se reorganiza quando o contêiner é estreito. `maxHeight` restringe as linhas, não a paginação. O Console atribui às tabelas operacionais largas uma largura mínima legível em vez de espremer suas colunas na janela.

A Auditoria é um histórico exclusivo para administradores das ações do control plane em todos os projetos; o seletor de workspace não a restringe. Os filtros de recurso, ação e ator são explícitos. Cada linha mostra um carimbo de data/hora compacto, ação, resultado e ator. Expanda-a com um clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e os detalhes estruturados usando o mesmo renderizador de campos dos logs de aplicação. Escape recolhe os detalhes. Identificadores longos quebram de linha dentro da própria linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP admitidos pelo socket Unix privado), **Sistema** (ação do próprio daemon), **Serviço** (outro principal do control plane) e **Usuário** (uma conta do Console). A identidade completa armazenada permanece disponível nos detalhes; um selo não inventa um nome de usuário nem mescla principais distintos.

**Carregar mais antigos** congela a página visível e continua a partir do identificador do registro final. Empates de timestamp são desempatados pelo ID no backend, com a comparação desses valores feita diretamente no PostgreSQL, impedindo que a menor precisão de timestamps do JavaScript pule registros. **Retomar** ou **Atualizar** volta para a página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e saudável. Os detalhes estruturados têm tamanho limitado e credenciais são ocultadas tanto na gravação quanto na leitura, incluindo arrays aninhados de registros mais antigos. Marcadores históricos `[object]` não conseguem recuperar informações que nunca foram armazenadas.

A seção Acesso usa um menu compacto de ações da conta, uma referência de funções recolhível e uma busca de permissões que pode ser limpa, com um estado explícito de nenhum resultado. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as substituições de MUI do Prism. As caixas de diálogo preenchem viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram linha, pares de formulários se empilham em janelas pequenas e ações secundárias de conta devolvem o foco do teclado ao controle de origem quando fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu ou formulário não a executa.

A seleção de workspace usa o mesmo menu MUI e espaçamento do Prism que as ações de linha, os controles Select e os menus de contexto. Os grupos de menu têm espaçamento simétrico entre divisórias e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta movem entre os itens; Home/End levam às extremidades. **Adicionar projeto** abre o formulário de registro existente e só é exibido com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto os testes em `test/webapp` quanto os testes colocalizados em `webapp/src`, usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar a definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Crie um fluxo de eventos](./flows.md)

**Agent Studio** conecta um operador a uma equipe por meio de conectores locais de assinatura. No workspace de sistema, uma entrevista pode recomendar um projeto inicial (starter). Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a uma única stack. O operador analisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão dos respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de monitoramento (watch) {#watch-configuration}

Reativar o watch usa a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada a partir de um projeto registrado. Isso não redescobre uma configuração não relacionada no diretório de trabalho do chamador. Observadores de build (watchers) para aplicações registradas aparecem no mesmo status de watch que os observadores clássicos de arquivos.

Leituras de definição, builds iniciais e reconstruções acionadas pelo watch resolvem rótulos de origem e diagnósticos do compilador em relação à entrada de código-fonte. Eles não dependem do diretório de trabalho do processo do controlador. O código-fonte de pacotes do workspace é compilado sob a mesma política de resolução; pacotes instalados preservam sua identidade de dependência em tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes com abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e as viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm os dois painéis atrás de um seletor A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotamento com restauração, com formatos detectados nos nós escolhidos. O progresso de transferência distingue snapshots, codificação, bytes de rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada para nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`. Cobertura de backup, consultas de auditoria, saúde dos nós, progresso de rollout e progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações existentes de tipos de serviço permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações de daemon, banco de dados ou serviços, e um teste de regressão do grafo do compilador garante esse limite.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build`
executa a verificação de tipos e faz o build em um diretório temporário antes de
publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca permite que o
Vite esvazie o diretório que o nginx está servindo.

Os assets com hash são admitidos antes de o novo HTML ser substituído
atomicamente, enquanto o diretório montado permanece no lugar. URLs existentes
não podem ter seus bytes alterados. O publicador mantém pelo menos três gerações
e um período de carência de sete dias; a limpeza remove apenas os arquivos
registrados em seu registro de publicação cujos bytes permaneçam inalterados.
Ele nunca remove arquivos não relacionados. O registro de publicação e um
bloqueio exclusivo de gravação ficam ao lado de `dist`, fora da raiz web. Um
publicador interrompido à força deixa um bloqueio com seu PID para inspeção;
verifique se o processo foi encerrado antes de removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console pré-compilado completo antes do
congelamento; um pacote intencionalmente headless omite `webapp` por completo.
Nunca altere um runtime selado para adicionar assets ausentes: prepare um
artefato completo, verifique-o, em seguida ative-o por meio do fluxo de
[transferência de backend](./backend-handoff.md) e reconcilie o contêiner do
Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de assets são armazenadas em cache: URLs com hash
de conteúdo são imutáveis; assets sem hash exigem revalidação após uma hora.
Respostas com falha, incluindo chunks ausentes (404), usam
`Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente
mantenha o navegador em uma rota com falha após a recuperação. Navegadores que
armazenaram essas falhas em cache de versões anteriores podem exigir um
recarregamento forçado.

Uma aba aberta mantém o build carregado. O Console compara seu ID de build com a
versão em `/console-version.json` usando o
[monitor de atualização do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build
  diferente.
- **Não foi possível carregar esta página.** Um recurso falhou ao carregar.
  Verifique a conexão antes de supor que há um novo build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu
rascunho e verifique qualquer operação pendente antes de escolher **Recarregar**.
A proteção contra alterações não salvas do editor de arquivos também se aplica a
um recarregamento explícito. O Console não atualiza a página automaticamente nem
repete um comando.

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
workers de experimento. Atualizar o código do backend continua sendo uma
[operação de manutenção do daemon](./daemon.md#updating-a-source-runtime)
separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os
renderizadores de linha/área e de barras, legendas, interação por teclado, barra
de ferramentas, exportações e anotações. Outros consumidores do Prism mantêm o
mecanismo padrão. Adicione outras importações de gráficos em `src/charts.ts` do
Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam
a ordem de inicialização do código-fonte; teste o aplicativo compilado em um
navegador após alterar as regras de divisão em chunks, e não apenas com um
código de saída bem-sucedido do bundler.

A suíte de regressão do publicador inclui substituição interrompida de HTML,
assets de abas abertas existentes, conflitos de URL imutável e retenção limitada.
Execute-a com `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica no diagnóstico de nós {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda
**Histórico antes dos recibos · cobertura e lacunas** para ver cada intervalo de
origem auditado, as linhas verificadas/esperadas, os registros existentes e
restaurados, o horário da verificação, a precisão mantida e o histórico anterior
indisponível. Isso usa as mesmas evidências que `omnitron node check`; consulte
o [procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, o painel expansível
mostra sua explicação, o horário da verificação e a fonte de comprovação
separada. A auditoria original permanece disponível; nenhum aviso não resolvido é
limpo por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo consulta em intervalos de dois segundos com uma janela
limitada de até 50 eventos correspondentes por consulta e retém até 2.000
linhas no navegador. Uma janela cheia é marcada explicitamente: uma rajada pode
exceder o que o acompanhamento exibe. Use um intervalo de tempo histórico e
paginação para consultar o registro completo retido no banco de dados, incluindo
eventos que chegam atrasados com carimbos de data/hora de origem anteriores. Os
indicadores de captura/journal e de confirmação do banco de dados descrevem o
armazenamento durável independentemente dessa exibição limitada. Um indicador de
ingestão saudável não significa que todas as linhas armazenadas estejam
atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e nos detalhes da stack
combina o inventário existente do projeto com o histórico de implantações. Ela
mostra a contagem real de aplicações em execução/configuradas de cada stack e a
acessibilidade dos nós. A última implantação registrada é datada e vinculada
separadamente. A contagem de artefatos armazenados do controlador usa o filtro
de projeto selecionado. Fazer o build de um artefato não inicia uma stack.

**Histórico: teste** é um rótulo histórico neutro. **Git: sem branch remoto**
descreve uma observação do controle de versão no momento do build, não uma
implantação local. Processos que não atestam sua release atual exibem
**Release atual não informada**. Leituras com falha e nós inacessíveis
permanecem desconhecidos. Atualizações de inventário reutilizam o armazenamento
compartilhado do workspace; trocar de projeto descarta respostas atrasadas do
workspace anterior.

Recibos de inicialização verificados aparecem separadamente do histórico de
implantações, com cobertura por nó e motivos concretos para evidências ausentes
ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação
explícita somente leitura com os arquivos compactados retidos. A ação exibe o
progresso e mantém seu resultado com carimbo de data/hora separado da identidade
de inicialização: arquivos instalados modificados, releases base ambíguas e
backends de nó não suportados não se tornam uma release em execução verificada.
Pontos de entrada correspondentes são rotulados como verificações parciais, não
como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para a mesma comparação sob demanda em disco. Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para ver os limites de evidência, o JSON e os códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície do operador a partir do terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs que o
  webapp consome
- [Arquitetura](./architecture.md) — onde o webapp se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` usado pelo webapp, além de componentes de UI
  selecionados (a maior parte da UI é em MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC subjacente
  para navegador sobre o qual o cliente netron do Prism é construído
