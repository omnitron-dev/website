---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura pela CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique a instância e a geração dele. **Ele pode atender tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário se ele estiver parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações estão disponíveis.

## Ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de um build de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   de `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Visão geral**. Quatro de cinco verificações passaram. A fila do índice
   relata 42 documentos aguardando, com o mais antigo na fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde que o processo
   iniciou. O bloco de latência cobre 60 segundos e os gráficos exibem cinco
   minutos. Não é possível determinar a data dos erros apenas a partir desse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo
   ao redor do aviso. Verifique se a fila está
   esvaziando antes de considerar uma reinicialização. A contagem sozinha não indica
   se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um desses nomes for diferente do seu alvo
atual, troque de workspace primeiro.

### Qual inicialização estou consultando? {#which-launch}

No cartão da aplicação local, consulte **Runtime → Geração** junto com o
handle do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome entre
reinicializações. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura abrange | O que fazer em seguida |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de outra geração não pode verificar esta inicialização. | Leia primeiro avisos e falhas. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O acompanhamento (tail) segue o handle da aplicação local. Ele pode abranger várias inicializações. | Compare os horários com a inicialização. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma vez. |
| **Métricas** | O agregado refere-se ao handle local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e, em seguida, **Dados** para ver os valores mais recentes, médios e de pico. Um traço significa nenhuma amostra atual. Um zero significa um zero medido. |

**Ver logs** move o foco para a aba Logs. Adicione a URL da aplicação aos favoritos
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Mudar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis em ambos os workspaces e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. A partir da **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e uma recarga identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de onde você veio.

Escolha **Todas as stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o alvo inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho exibe apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartões e linhas posicionam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés dos cartões mantêm esses comandos comuns
juntos na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de overflow usam o componente compartilhado `RowActions`: comandos comuns primeiro e
comandos destrutivos por último, após um separador. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de papel, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos é independente do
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
| Tabelas | Cima/Baixo, Home/End, Page Up/Down | Percorrer linhas; Enter abre, Espaço seleciona, Escape retorna à viewport |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela sua lista de arquivos; alternar A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Cima/Baixo, Espaço, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Esquerda/Direita, Alt+Esquerda/Direita | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topologia | 0, 1 | Ajustar o grafo, restaurar escala legível |

Entrar em um painel de arquivos via Tab a partir da barra lateral, F6 ou foco programático posiciona o foco na
lista de arquivos, assim como selecionar uma linha com o ponteiro. Tab então alterna A/B.
Escape entra nas ferramentas do painel, onde a navegação normal por Tab fica disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 alterna entre regiões do workspace, excluindo breadcrumbs aninhados.
Também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e documento desse diálogo, nunca entre controles em segundo plano. Os demais atalhos e a entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de teclado já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace oculto e retido de Arquivos ou SSH
não pode executar atalhos para outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com o controle de ponteiro correspondente e verifique novamente as permissões no limite do RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A Topologia combina o status medido de processos/contêineres com os relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de
infraestrutura, precedência de ambiente e referências de vault da stack que o construtor de inicialização.
Diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando nenhuma declaração capturada está disponível,
dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
São extraídos endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem links de
cada consumidor; endpoints externos são nós separados com status **configurado / desconhecido**
até que haja evidência independente em tempo de execução.
Um endpoint local de loopback pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas continuam como
endpoints configurados. A visualização do sistema limita os avisos de cobertura específicos de aplicação às
aplicações exibidas, enquanto as visualizações de projeto mantêm a cobertura da stack.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; links de propriedade indicam **Provisionado para**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Informações de usuário (userinfo), caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível geram uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e contêineres deste daemon com observações de
stacks remotas entre projetos; um workspace de projeto restringe esse inventário. Isso não é uma captura de pacotes: conexões arbitrárias
criadas apenas dentro do código da aplicação não são inferidas, e a configuração atual
pode diferir de um processo que ainda não foi reiniciado. Um contêiner verde
confirma a saúde relatada por ele, não a conexão de cada consumidor com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As faixas de consumidor/provedor deixam espaço para links e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também oferece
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
| Gráficos | `Chart` / `useChart` do Prism (ApexCharts com carregamento tardio) |
| Grafos | `@xyflow/react` v13 (topologia, grafos de dependência) |
| Estado | Stores `zustand` em `src/stores/` |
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
  - `routes/` — definição de rotas
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — seções do Console com carregamento tardio
  - `components/` — blocos de construção de UI compartilhados
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para builtins do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco
grupos de tarefas (**Workspace**, **Entrega**, **Observabilidade**, **Infraestrutura**
e **Administração**). O cabeçalho oferece um botão rotulado **Comandos**
(`Ctrl/Cmd+K`) e um menu **Conta** mostrando seu nome de usuário e função, opções
explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado**
e **Sair**. O daemon verifica cada leitura ou ação quando o Console a solicita.
Após iniciar sessão, abra um recurso pelo seu workspace e nome público. Endereços
inválidos ou não autorizados exibem um aviso de indisponibilidade com um link direto
para a primeira página inicial acessível, sem repetir consultas negadas; favoritos salvos
validam permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Workspace SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação do proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação local de projeto abre na seção **Aplicações** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver suas aplicações, incluindo aquelas observadas
em um nó remoto. No workspace do sistema, o inventário abrange os processos deste
daemon, agrupados por projeto registrado em linhas recolhíveis **Por projeto** (mostrando
contagens de problemas por projeto e totais online, com um grupo separado **Processos não atribuídos**)
e uma alternância **Lista** para comparar cada aplicação lado a lado pelo uso de recursos.
Ao retornar de uma página de detalhes de aplicação, o workspace, a linha, a busca/filtros,
o modo de visualização e os grupos recolhidos são restaurados.
O resumo conta as aplicações online e stacks em execução e soma a CPU e a
memória residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto sua
sonda de saúde falha. **Saúde desconhecida** significa que o controlador não possui nenhuma
observação. Falhas confirmadas e aplicações degradadas aparecem primeiro. Use o campo de
busca de aplicações (**Filtrar aplicações**, Escape limpa o campo mantendo o foco)
junto com **Precisa de atenção** para refinar a tabela. Aplicações paradas ocultam
zeros de preenchimento para CPU, memória, uptime e reinicializações; **Distribuição de recursos**
abrange apenas aplicações online. Se a URL selecionar uma stack que não existe mais
no projeto, a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas**
também possui um link direto no workspace do sistema. Com o acesso adequado, um
nome local abre aquela aplicação e um nome remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória
na seleção. A partir do Console 0.4.13, o título e o chevron compartilham um único controle de alternância.
Quem usa teclado pode focar o controle com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando
vários núcleos estão em uso. Uma falha de atualização identifica a origem e mantém as
últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe
o erro e oferece **Tentar novamente**. A consulta periódica pausa quando a aba está oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, uptime, CPU e memória. Pesquise pelo nome da aplicação ou da stack, ou filtre por estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** exibe as medições do processo, os pools de processos declarados, o estado de build em modo watch (**Watch desativado**, **Watch não confirmado**, tentativa de build versus geração aceita e **Última atualização com falha vista aqui** após a recuperação) e as verificações de saúde. **Logs** exibe os registros de log e os filtros de nível, abrindo diretamente para o runtime selecionado e preservando seus filtros anteriores da lista ao retornar. **Métricas** carrega o histórico quando aberta. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma aplicação em execução, ou atualizar as observações. Uma proteção compartilhada de comandos pendentes na aba abrange **Aplicações**, os detalhes da aplicação e **Topologia** (mantendo um bloqueio em andamento por handle para que cliques simultâneos em um mesmo processo não dupliquem comandos e exigindo uma nova geração de inicialização — não apenas uma mudança de PID — para confirmar **Reiniciar**); os erros permanecem restritos àquele projeto, stack e handle. Se um comando atingir o tempo limite ou perder a confirmação de RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo status do runtime, aplicações
online e configuradas, e contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo exibe prontidão, cobertura
(incluindo `X/Y nodes observed` quando o inventário de aplicações está parcial),
saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó
reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer falhas
observadas ou problemas de preservação (`Not ready`). **Runtime** lista aplicações e
infraestrutura em conjunto com uma alternância **Detalhes do processo** que mantém as colunas de PID, uptime
e instância única recolhidas até serem solicitadas. **Releases e histórico**
carrega evidências de inicialização e resultados registrados sob demanda ao ser aberta e consulta o estado da release
apenas enquanto estiver ativa. **Configuração** exibe a declaração e a política de
infraestrutura. Para um operador com uma alteração permitida, essa aba aparece como **Configuração e ações**.
Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicações instaladas** aos operadores. A página de detalhes exibe o recibo de cada destino, as aplicações confirmadas e o motivo da falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, no cartão de uma stack ou em sua página de detalhes, abre um relatório
de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços, inicia aplicações,
executa comandos de saúde em contêineres ou aplica migrações. O indicador de progresso
aparece imediatamente; os resultados trazem o horário de observação, motivos individuais e
próximas ações. **Precisa de atenção** oculta itens verificados. Uma falha de atualização mantém
o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes
exigem um pull; volumes nomeados ausentes serão iniciados vazios. Bind mounts ausentes bloqueiam
a inicialização em vez de serem tratados como um diretório de configuração vazio e utilizável.

O diagnóstico somente leitura utiliza declarações de bootstrap salvas e a configuração
estática atual da aplicação. Declarações ausentes ou alteradas permanecem não verificadas. Administradores
podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto
em processos isolados, e em seguida repetir o diagnóstico. Essa é uma permissão
independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks remotas,
ela valida a configuração e a alocação, mas deixa explicitamente os pré-requisitos do host
de destino não verificados; ela nunca usa o Docker desta estação de trabalho como evidência para
um nó remoto. Use o diagnóstico de Nós e `omnitron infra inspect project/stack`
para obter as evidências complementares de RPC e de serviços do host. Credenciais de banco de dados,
esquema, migrações e inicialização bem-sucedida das aplicações permanecem fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e **implantações online /
configuradas**, respectivamente. Um projeto com uma stack remota em execução
e uma stack local parada exibe `1/2 stacks`, e seis aplicações declaradas em ambas
as stacks exibem `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`.
O rodapé e o painel leem stacks e aplicações da mesma resposta de inventário;
respostas atrasadas não podem substituir os contadores de outro workspace. Observações com falha
mantêm suas contagens com um marcador de desatualização. O menu de workspaces exibe totais de
stacks configuradas para projetos inativos em vez de apresentar um status não observado como ao vivo.

O cartão de release de uma stack local rotula sua escolha persistente como **Release para a próxima inicialização**. Abra **Implantar
release…** para verificar uma release. **Preparar release** verifica seus arquivos antes de uma
janela de manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um
administrador pode escolher **Atualizar declarações…** para aquela release e stack.
A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack** abre o
destino quando seus processos atuais precisarem parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado. **Usar árvore de trabalho…**
aparece em stacks locais paradas que permitem inicializações a partir do código-fonte. Ele inicia a stack
a partir do seu diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas as
aplicações. A confirmação passa a ser **Parar aplicações**, e o inventário
rotula os recursos preservados como **Contêineres mantidos**. Com a opção desativada,
**Parar stack** remove os **Contêineres a remover** listados após o encerramento das aplicações.
Trocar de modo descarta a revisão anterior e obtém um novo digest; a confirmação
permanece desativada enquanto a nova revisão estiver carregando, incompleta ou sem suporte
pelo controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma
das duas paradas. Os contêineres mantidos permanecem visíveis no diagnóstico de runtime mesmo quando o status
da aplicação for **Parada**. Nenhum dos modos limpa a release selecionada, e ambos desativam
a retomada automática das aplicações até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual da aplicação e qualquer
evidência de release vinda do proprietário descrevem a execução real. Um registro de transferência ou um
ID selecionado isoladamente não consegue comprovar que cada processo em execução carregou aquela release.
Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para os limites da CLI e de
recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs de aplicações locais e replicados. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O
padrão continua sendo o log do daemon; escolher **Todas as aplicações** remove
esse filtro de aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação
quanto o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações
cujo projeto de produção não está registrado na máquina local. Os mesmos
diagnósticos exibem o veredito de saúde de cada aplicação e as verificações
individuais, separadamente do status do processo: um processo online ainda pode
ter uma fila de e-mails não saudável.

Diagnósticos relata transporte RPC, autenticação, atualidade do heartbeat e tempo
de nova tentativa separadamente do backlog e das confirmações de replicação.
Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia
ou um nó não examinado. Reparos históricos exibem contagens separadas de
verificados/restaurados; um diário de reconciliação ilegível permanece como
aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Diagnósticos separa o canal de replicação do relay de telemetria opcional.
Cada nó atualizado expõe sua observação de relay: um controlador pode relatar um
agregador de banco de dados local; um worker relata explicitamente **não
aplicável** e aponta para a replicação durável. Um endpoint ausente em um
backend mais antigo permanece como **indisponível**, assim como erros de
autenticação e conectividade. A CLI e o Console interpretam o mesmo contrato; a
ausência nunca se transforma em uma leitura saudável ou de perda zero inventada.

O modo ao vivo consulta periodicamente `OmnitronLogs.streamLogs`; intervalos de
tempo e páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros
de nó, aplicação, nível e rótulo. A paginação do histórico congela os limites
`from` e `to` e relê a linha de limite em cada página; se o histórico mudar sob
o cursor, o Console solicita que você atualize em vez de pular ou duplicar
registros. Limpar os filtros preserva os parâmetros de URL do projeto e da stack
selecionados. A busca por aplicação, nó e mensagem permanece visível. **Filtros**
expande rótulos, níveis, intervalos de tempo e o comando da CLI copiável; sua
contagem exibe os grupos de filtros avançados ativos mesmo quando recolhido.
Recolher esse painel não redefine a consulta. As mensagens ocupam uma linha
separada em telas estreitas e se expandem com Enter, Espaço ou clique/toque,
incluindo registros sem metadados estruturados. As cores de texto e de
severidade seguem o tema claro ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O
filtro de nível corresponde exatamente a cada nível selecionado nas
visualizações ao vivo e histórica. Escolha `unknown` para encontrar mensagens
cuja origem não forneceu nenhuma severidade reconhecível. Para a mesma seleção
em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um
filtro hierárquico da CLI, como `--level warn`, também inclui severidades mais
altas. Expanda uma linha para inspecionar seu nó de origem, metadados
estruturados e — quando um `traceId` estiver presente — ir diretamente para esse
trace distribuído em **Traces** sem perder os filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Filtros de busca, nível e tempo não
são incluídos nesse comando base; `--grep` na CLI é uma expressão regular. Use
**Limpar filtros** para remover os filtros de log ativos sem perder o workspace
selecionado.

Administradores cuja função inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Redefinir histórico** em **Logs**.
A confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação
digitada (`RESET LOGS` ou `RESET BOTH`) e oferece **Verificar registro de
auditoria** caso a resposta de confirmação seja perdida, de forma equivalente a
[`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** usa gráficos do Prism para CPU e memória residente, com janelas de
5 minutos, 15 minutos e 1 hora. Os buckets são médias de 10 segundos, 30
segundos e 1 minuto, respectivamente. Os rótulos de hora usam o fuso horário
local do navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). A
CPU não é limitada a 100%.

No workspace do sistema, os cartões resumem os processos do controlador. Em um
projeto, eles contam as aplicações nas stacks selecionadas, usando o mesmo
inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da
aplicação e do nó relator. Aliases de stacks remotas são resolvidos a partir das
implantações de stack e do registro de nós; um nome de aplicação correspondente
em outra máquina não é incluído. Os totais por aplicação são o padrão; linhas de
processos filhos são opcionais e não devem ser somadas aos totais da aplicação.

- Selecione o chip de uma série com clique, toque ou teclado para ocultá-la/exibi-la e compare diretamente fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em viewports móveis).
- **Dados** abre uma tabela rolável por teclado com o valor mais recente, média,
  pico, contagem de amostras e horário da última amostra. A média e o pico
  descrevem os buckets retornados, não extremos brutos em nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com
  falha têm estados diferentes; atualizações que falham mantêm o gráfico
  anterior com um aviso visível. Os diagnósticos de armazenamento também separam
  a limitação intencional de arquivamento sob pressão de disco (`sampledOut`,
  exibido nos detalhes de status sem aviso) das perdas por estouro de buffer
  (`droppedSamples`).
- **Ao vivo** controla o polling de 10 segundos. A atualização manual permanece
  disponível. Alterar o escopo ou a janela carrega essa seleção uma vez, mesmo
  quando o modo Ao vivo está pausado.
- A ingestão de logs é explicitamente global para todo o daemon. O painel
  opcional **Armazenamento de logs** exibe contagens acumuladas para todos os
  projetos, independentemente da janela de tempo selecionada. A varredura do
  armazenamento só é executada enquanto o painel estiver expandido, no máximo
  uma vez por minuto automaticamente.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Redefinir histórico** em
  **Métricas** para visualizar e truncar o histórico de métricas do controlador
  (`RESET METRICS` ou `RESET BOTH` em `ReviewDialog`), com **Verificar registro
  de auditoria** disponível caso a resposta seja desconhecida.

Use o [Construtor de Painéis](#dashboard-builder) em qualquer workspace para
compor painéis. **Métricas** e **Construtor de Painéis** compartilham um único
leitor de histórico, portanto alterar o intervalo de tempo não busca novamente o
inventário de processos, as contagens de logs ou o status de armazenamento.

### Topologia {#topology}

A ação **Workspace** abre o [editor de destinos](./topology.md): rascunhos
versionados, validação de alocação, o painel **Capacidade de réplicas** (com
**Adicionar réplicas ao rascunho** quando `capacity` da stack está declarado),
evidências de conexão e aceitação revisada. Destinos aceitos são separados
da configuração de implantação e reinicialização; migrações em tempo de execução
não são executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e
`OmnitronInfra.listContainers`. Ele mostra as máquinas, aplicações, serviços
provisionados e gateway da stack selecionada. As arestas representam propriedade
ou dependências declaradas de serviços, não tráfego de rede observado. Uma
leitura incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe), em vez de
encolher todas as implantações para caber na janela. Cartões compactos do Prism
mostram um nome, estado e leituras principais; listas de processos,
identificadores de imagem e a configuração completa permanecem no inspetor.
Grafos de dependência usam raias de consumidor/provedor com um corredor livre
para roteamento; em telas estreitas, elas se tornam uma única coluna. Grafos sem
evidência de dependência usam uma grade compacta. O inspetor Conexões explica a
evidência de cada vínculo.

A barra de ferramentas oferece busca de nós, visualizações em grafo e lista,
zoom, bloqueio de posição, tela cheia e atualização. **Ajustar grafo** mostra
todos os nós. Clique na porcentagem para retornar a uma escala legível. Arraste
o canvas para deslocar a visão, faça o gesto de pinça para aplicar zoom ou
mantenha Ctrl/Command pressionado ao rolar para aplicar zoom. Quando o canvas
está em foco, as teclas de seta deslocam a visão, `+` e `-` aplicam zoom, `0`
ajusta o grafo e `1` restaura uma visualização legível.
O minimapa possui uma margem interna ao redor do seu viewport e aparece quando o
canvas tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de
seta. Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** evita
movimentações acidentais. As posições persistem entre ciclos de polling e
recarregamentos neste navegador para o projeto e a stack selecionados.
**Organizar nós** limpa essas posições e restaura o layout responsivo. Buscar ou
selecionar um nó o traz para a área visível em uma escala legível. Arrastar um
cartão altera apenas sua posição no mapa.

Os vínculos declarados usam portas distintas e contornam cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na
mesma coluna usam o espaço livre ao lado deles. Canvas largos colocam grupos de
implantação lado a lado. Telas estreitas apresentam uma única coluna. Selecione
um nó para destacar seus vínculos imediatos ou escolha **Focar vínculos** para
isolá-los. Abra **Conexões** para ver a evidência registrada. Se um cartão
bloquear uma rota, seu relacionamento permanece disponível nesta lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e um painel
modal em janelas estreitas. As abas do Prism oferecem as opções disponíveis de
visão geral, conexões, configuração, métricas e logs. O histórico de CPU/memória
para aplicações locais vem do serviço de métricas, não de amostras inventadas
quando a gaveta é aberta. As leituras são atualizadas com o polling; alterar o
escopo limpa a seleção anterior. A capacidade desconhecida do host não é
renderizada como um medidor. Os controles locais de ciclo de vida seguem as
permissões do Console; aplicações remotas permanecem gerenciadas pela stack à
qual pertencem.

### Contêineres {#containers}

`/containers` no workspace do Omnitron exibe o inventário do Docker deste
controlador, incluindo contêineres do plano de controle e não atribuídos. Em um
projeto, **Todas as stacks** exibe os contêineres locais pertencentes a esse
projeto e links para suas stacks remotas. A seleção de uma stack local restringe
a tabela aos seus rótulos de propriedade registrados. **Total local** conta as
linhas nesse escopo.

Selecionar uma stack remota ou de cluster exibe a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada
linha disponível exibe o serviço e o contêiner, com as portas, o ciclo de vida,
a saúde e a configuração relatados. Um nó pode relatar um inventário vazio. Um
inventário indisponível exibe sua cobertura e qualquer motivo relatado. Expanda
**Serviços configurados** para inspecionar declarações cujo estado em tempo de
execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do store
compartilhado do projeto. Localizações desconhecidas exibem um estado de
carregamento; leituras com falha explicam o erro e oferecem Tentar novamente. A
página nunca trata metadados de stack indisponíveis como prova de que não
existem stacks remotas. A barra de status controla a atualização contínua, e
leitores simultâneos compartilham uma única requisição.

O inventário exibe o status observado, a imagem, a saúde, as portas publicadas e
o escopo. **Não relatado** não estabelece saúde, e **Não pronto** inspeciona a
sonda nativa de contêiner mais recente (`probeIssue`) de forma independente da
saúde agregada do Docker. Abra **Verificar espaço** para inspecionar margens de
volume do host, limites de escrita do MinIO (com proteções de snapshot expirado
para que estimativas desatualizadas não possam ser reutilizadas) e reservas de
lote de armazenamento ativas ou pausadas. Inspecione os logs a partir de uma
linha. Iniciar, parar, remover e carregar logs vinculam cada mutação ao ID exato
do Docker do contêiner revisado (`expectedContainerId`), mostram o progresso no
contêiner afetado, reconciliam respostas não confirmadas entre atualizações e
impedem ações duplicadas simultâneas para que um clique desatualizado não possa
agir sobre um contêiner recriado. Após uma requisição de ciclo de vida, o
Console atualiza o inventário observado antes de habilitar outra ação. Um
timeout ou RPC desconectado significa que a confirmação está indisponível: a
operação pode já ter sido concluída. O Console exibe essa incerteza e nunca
repete a mutação automaticamente. Se a atualização também falhar, a tabela
mantém o último inventário com um erro de leitura separado; inspecione o estado
atual antes de tentar novamente. Outras falhas preservam o motivo relatado. As
ações de ciclo de vida ainda obedecem às funções e à propriedade. Um indicador
**Somente leitura** explica restrições de cluster ou de plataforma; focalize-o
para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no workspace do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou stack para filtrar a tabela. Uma stack registrada com proprietário conhecido possui link para a stack daquele projeto. Abra **Stacks** para inspecionar o estado atual, **Releases** para selecionar um build ou **Auditoria** para consultar o histórico completo de eventos.

A tabela padrão exibe a inicialização registrada mais recente por stack, incluindo origem, ator e release quando registrados. Ela não comprova o que está em execução agora. A tabela separada de aplicativos legados preserva registros mais antigos, cujos rótulos de versão solicitada e status de sucesso não comprovavam a implantação de um artefato. Seu caminho antigo de mutação está desabilitado tanto via RPC quanto no Console; utilize o fluxo de trabalho de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência acompanham o projeto e a stack selecionados, incluindo configurações importadas. Cada linha exibe o nó, o aplicativo, a última fase e a mensagem de diagnóstico. **Detalhes da transferência** revela o ID da operação, o horário da observação e qualquer ID de release. Uma observação desatualizada ou interrompida indica que a conclusão é desconhecida. Controladores mais antigos podem retornar observações sem atribuição, que aparecem em uma lista expansível separada. A página solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os workspaces. Quando a barra de status exibir uma contagem de alertas disparados, selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também funciona a partir de um workspace de projeto. O link na barra de status exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações na área de trabalho e sonoras utilizam a permissão de leitura de alertas ativos. A primeira leitura bem-sucedida registra o que já está disparado. Alertas subsequentes com severidade igual ou superior à selecionada em **Configurações** podem notificar você em qualquer página, incluindo em uma aba em segundo plano. Revogar o acesso ou encerrar a sessão descarta as leituras pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas ativos.

A lista ativa exibe até os 100 alertas disparados mais recentes, com severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção informa que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem a permissão correspondente para cada ação; atualizações e exclusões de regras enviam um `expectedRevision` otimista para que edições simultâneas falhem de forma limpa em vez de sobrescreverem umas às outras silenciosamente.

Uma gaveta unificada de **Notificações** (construída com o `NotificationCenter` do Prism) combina notificações de alertas e fluxos em um único feed e sincroniza confirmações de leitura privadas por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`. Os diálogos de revisão utilizam o `ReviewDialog` do Prism para que os títulos e as ações de confirmação permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O workspace selecionado filtra as definições pelos seus alvos atuais e as execuções pelos alvos salvos na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução junto ao seu escopo de destino. Uma definição com alvos em várias stacks aparece em cada workspace correspondente. Um recibo legado que contenha apenas um projeto aparece em **Todas as stacks** para esse projeto. Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Rastreamentos {#traces}

`/traces` é o visualizador de rastreamento distribuído com escopo de sistema, sustentado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de um registro de log abre e carrega os rastreamentos correspondentes diretamente em uma única consulta, preservando o contexto de navegação. As chamadas RPC da lista e do mapa de serviços são executadas em paralelo via `Promise.allSettled` com consulta periódica a cada 15 segundos (e atualização manual pelo botão da barra de ferramentas ou pela tecla `R`), de modo que uma falha em um endpoint exibe um aviso sem deixar a outra visualização em branco.

Filtre a lista de rastreamentos recentes (até 50 rastreamentos correspondentes, paginados via `AdminDataTable`) por **Serviço**, **Operação** e **Duração mínima (ms)**, ou redefina todos os filtros com um clique. Expandir uma linha de rastreamento abre sua hierarquia **SpanWaterfall**, exibindo o serviço, a operação, a barra relativa na linha do tempo, a duração e o indicador de status `ok` / `error` de cada span. Ao lado da lista, **Mapa de serviços** tabula as contagens de chamadas de origem para destino, a latência média e a porcentagem de erros (destacada quando a taxa de erro ultrapassa 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, nome do host e carimbo de data/hora do último contato.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos — sustentada por `getUptimeBar`).
- O horário mais recente de verificação de integridade registrada é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Quando a leitura do histórico está indisponível, a última evidência é mantida e um aviso é exibido.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH preenchido e bloqueia **Salvar** até que uma chave listada ou senha seja selecionada explicitamente para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase secreta ou a marcação explícita da opção para remover a frase secreta armazenada. Perder acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster, os aplicativos não saudáveis do nó (expirando verificações de prontidão desatualizadas em vez de apresentar aprovações antigas como atuais) e as operações receptoras anunciadas por esse backend; os filtros de nós não saudáveis mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações gerenciadas do backend**, um administrador escolhe o build e a sequência dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado compatível para cada servidor. A preparação retorna um link imediatamente e exibe o progresso da qualificação. Revise o candidato, o proprietário e o alvo de rollback de cada servidor antes de selecionar **Aplicar plano revisado**. Os visualizadores podem reabrir o recibo para verificar o que foi concluído e onde a execução parou. Consulte [passagem de controle da frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para preparação de artefatos, comandos da CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo de sistema) para inspecionar a cobertura de backup, os registros de arquivo e os recibos de operação sem executar mutações. A página exige acesso a pelo menos uma das seguintes operações: `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Tanto **Backups** (`/backups?tab=archives|operations`) quanto **Configurações** (`/settings?tab=sessions|security|notifications`) oferecem suporte a URLs com `?tab=` que podem ser salvas nos favoritos, histórico de Voltar/Avançar do navegador e fallback sensível a permissões; **Configurações** carrega as sessões ativas sob demanda. Cada aba carrega de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operação não confirmada, agendamentos configurados (próxima execução, resultado da última execução, falhas, contagens de itens ignorados e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e o escopo do corpo do objeto.
- **Operações** (`listOperations`): recibos de backup/restauração pendentes e revisados, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivo e os nomes de agendamento exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos com escopo de sistema, atualizado a cada 15 segundos enquanto a aba está visível e espelhado pelo seletor de workspace no cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total de stacks registradas (separando fontes de configuração primárias e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o workspace daquele projeto. Edições no registro protegem contra revisões desatualizadas quando os metadados do projeto mudam simultaneamente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — cria a estrutura inicial de um projeto revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente que contém uma configuração do Omnitron (após pré-visualizar com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — vincula configurações de stacks de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório registrado e lista as configurações de stacks vinculadas.
- **Remover registro** (`removeProject`) — remove o registro do projeto sem excluir nenhum arquivo nem recursos retidos em disco, exibindo os motivos de bloqueio (incluindo `runningStacks > 0`) quando a remoção estiver bloqueada.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na malha quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** consulta os dados a cada cinco segundos enquanto a aba estiver visível. Pause-o para comparar números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o seu próprio snapshot pela malha autenticada. Ambas as pontas devem oferecer suporte a essa leitura. Se um nó mais antigo recusar a credencial da malha, a página exibe o nome do nó e a permissão a ser verificada. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo seu próprio host.

Carga de CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, o build reportado e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em peers atualizados, a taxa agrega as interfaces externas ativas assim que há amostras disponíveis. Peers mais antigos reportam seu escopo original de amostragem de rede.

Um snapshot parcial nomeia cada coletor ausente e seu motivo. Um peer indisponível mantém sua própria última observação acompanhada de um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de Dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas em disparo. Defina o título, a largura e, opcionalmente, o nome exato da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Os painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou para depois (incluindo movimentos diretos pelo teclado com proteção contra conflitos em edições concorrentes de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cards são reorganizados em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Os gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma requisição de alertas com falha não pode se transformar em contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico realiza uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console de destino.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e as preferências de alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição, função, ID de usuário) ao lado do card **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha por autoatendimento validada no lado do cliente com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas a partir de `OmnitronAuth.getActiveSessions`, marca a sessão `current`, revoga sessões individuais que não sejam a atual via `OmnitronAuth.signOut` e disponibiliza **Revogar todas as outras** quando houver mais de uma outra sessão ativa.
- **Notificações** — opções locais do navegador (`localStorage`) para notificações na área de trabalho (solicitando a permissão `Notification` do navegador ao ativar), alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu **Conta** no cabeçalho, em vez de uma aba separada em Configurações.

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

O token de acesso fica armazenado em `sessionStorage` sob a chave `omnitron_token` (via `SessionTokenStorage` do Prism). O logout limpa esse valor e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de transporte. Os IDs de sessão continuam sendo credenciais ao portador (bearer); o encerramento autenticado de sessão verifica adicionalmente a propriedade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há nenhuma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura subjacente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` de projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer concessão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultos quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de método da conta atual; os controles de contas de administrador exigem suas próprias concessões |
| Espaço de trabalho SSH | Somente administrador, com verificações ativas de sessão e propriedade em cada operação |
| Configurações | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa o ponto de entrada de autenticação exclusivo para guarda do Prism. Verificação ausente ou com falha não concede nada. O daemon aplica as regras de forma independente em cada requisição. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

A aplicação web usa `OmnitronEvents` para atualizações em tempo real:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Os canais são validados em relação a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` etc. — nomes desconhecidos retornam `400 Bad Request`), e `unsubscribe()` não recebe argumentos porque libera a assinatura do peer chamador. O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/` (distinguindo quedas ambíguas de transporte de falhas confirmadas com `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Os eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e faz a assinatura por meio de `OmnitronEvents`.

A aplicação web faz a assinatura por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta o armazenamento compartilhado de tempo real. A barra de status mantém uma assinatura durante toda a sessão autenticada no Console, incluindo o acesso direto a Acesso, Arquivos ou Terminal. As assinaturas de página compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a assinatura de eventos foram bem-sucedidas. **Polling** significa que o push está indisponível e que um polling limitado fornece as atualizações. Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada anteriormente não pode deixar para trás um indicador Ao vivo desatualizado. O encerramento de sessão e as sessões revogadas fecham suas assinaturas. Essas regras se aplicam a todas as funções autorizadas.

## Modos de build e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento Vite faz o proxy do daemon para ele (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket do Netron do daemon em `:9802`. O daemon já deve estar em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente em `9810`, fora da faixa `9800`–`9803`. Ele costumava solicitar `9802` — a porta WebSocket do daemon — e, por isso, não conseguia iniciar enquanto o daemon com o qual precisa se comunicar estava em execução, e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta que você usa no build de produção — a migração `001_initial_schema` cria um único usuário inicial `admin` com senha `admin` na primeira inicialização do daemon, e a senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial permanecer em uso. Um master recusa o registro público de TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O pacote compilado fica em `webapp/dist/`. Ele **não** é servido diretamente pelo daemon — `omnitron webapp start` inicia um contêiner `omnitron-nginx` que monta `dist/`, serve os arquivos em `:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon (`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação enquanto o Console estiver atendendo tráfego, use o [build isolado](#publishing-console-updates) a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative backend e frontend juntos quando uma alteração adicionar serviços RPC. `OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master; copiar os arquivos estáticos do navegador não os ativa. Planeje a reinicialização do daemon considerando as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e só então troque os arquivos servidos. Mantenha o frontend anterior disponível para reversão.

Antes da reinicialização, registre o status de cada aplicação e o estado de seus processos filhos, não apenas a contagem agregada de instâncias online. Verifique se os executáveis nativos ainda existem, se o grafo de dependências instalado resolve a instância pretendida do Titan e se as verificações imutáveis de runtime passam. Processos de longa duração podem permanecer saudáveis depois que suas dependências em disco se tornaram incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do banco de dados, os lockfiles e os artefatos reais de dependência. Uma revisão do código-fonte ou um manifesto de hashes por si só não consegue reconstruir um runtime vinculado ao desenvolvimento que não tenha sido arquivado. Não substitua o hash de integridade antigo de um experimento para admitir novas dependências; registre uma continuação distinta e mantenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`, compare cada processo que estava em execução anteriormente com a linha de base e verifique a saúde das aplicações além do status dos processos. Teste as visualizações de administrador, operador e visualizador, a revogação de sessões e uma conexão SSH verificada de forma independente. Confirme se as alterações de confiança e os eventos do ciclo de vida do terminal aparecem em Auditoria. Remova as contas de teste temporárias e feche os shells de teste após a verificação.

### Abrir a aplicação web {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o pacote (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre a aplicação web em execução no navegador do sistema (inicia primeiro se estiver parada) |

Todos os comandos de ciclo de vida do Console oferecem suporte a `--json` com um único resultado estruturado e sem texto de progresso. Uma falha em uma etapa posterior após uma inicialização bem-sucedida é reportada como `outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente. Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner; consulte [Saída da CLI e resultados do ciclo de vida](./cli.md#webapp-console-ui).

## Alternador de projetos {#project-switcher}

O cabeçalho mostra o workspace indicado pela URL atual. Use o menu de workspace para voltar a um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído sem nenhum registro exibe um estado vazio. Uma falha na leitura
inicial exibe o erro correspondente e uma ação para tentar novamente. Quando uma atualização
falha após um sucesso anterior, as páginas que mantêm a última observação a marcam como
desatualizada. A negação de acesso limpa as leituras protegidas na visualização afetada. Uma
resposta tardia da visualização anterior não pode preenchê-la novamente. Verifique o workspace
atual e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Code-splitting** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em um intervalo e
  a store compartilhada de tempo real do `zustand` aplica os eventos recebidos por push; não há
  camada de cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando referências de callback
  apenas após renderizações confirmadas) para que o `<Suspense>` do React desconecte temporizadores e
  pause leituras em segundo plano enquanto uma visualização estiver suspensa ou oculta, e os leitores
  de inventário montados permaneçam disponíveis durante polls na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões de RPC exigidas e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rotas leem a mesma definição. Use o construtor compartilhado de URLs de workspace para links de recursos.
3. Faça leituras por meio do serviço tipado do Netron em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e a função com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos no `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o local correto é o `OmnitronSecrets` do daemon.
- **Fazer polling em vez de assinar eventos.** Quando o `OmnitronEvents`
  já emite a alteração, use-o — isso economiza muitas requisições RPC
  ao daemon.
- **Contornar o `AuthGuard`.** Toda rota protegida deve ficar
  sob o wrapper `<AuthGuard>`; verificações pontuais de autenticação por página
  acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço
  tipados de `src/netron/client.ts` — eles enviam o token bearer
  e oferecem tipagem ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e funções {#ssh-and-role-administration}

O [workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de texto colado e um ciclo de vida compartilhado entre CLI e back-end por meio do Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para todas as funções humanas. Administradores podem criar contas, alterar funções e revogar sessões. Alterações em contas e seus respectivos registros de auditoria são confirmadas em conjunto; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um título de nível um oculto e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pais da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo da barra lateral identifica a seção proprietária do recurso aberto. Os itens pais da trilha apontam para inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com o workspace e o filtro originais.

O shell da aplicação ocupa a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam a própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo as informações de conexão e integridade da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Ações iniciadas pelo usuário respondem imediatamente no próprio ponto de ação. O componente
compartilhado `OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo
de espera decorrido; botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o
status informa explicitamente que ainda aguarda confirmação. Esses são indicadores de espera, não
estimativas de progresso. Leitores de tela recebem o status da operação sem anúncios falados a
cada segundo; preferências de movimento reduzido são respeitadas.

Conexão e encerramento de SSH, abertura e salvamento de arquivos, controles de transferência,
alterações de contas e funções, importações de stacks, leituras/planos/alterações de topologia,
salvamento de definições de automação, limpeza de releases e atualização manual de nós utilizam
esse feedback. Os erros permanecem na caixa de diálogo ou no workspace onde a operação foi
solicitada. Mutações não são repetidas automaticamente. Um tempo limite de requisição não deve ser
descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última
leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. Transferências
mantêm o progresso em bytes/arquivos vindo do daemon; um upload aguardando publicação não indica
conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: confirmação imediata de recebimento, um estado
de espera fiel à realidade, um resultado confirmado ou uma falha acionável, e detalhes sob demanda.
Mantenha o feedback principal ao lado do controle que iniciou a ação; evite banners e caixas de
diálogo duplicados. Conclusão desconhecida é um estado distinto, nunca sucesso nem uma porcentagem
inventada. Foco de teclado e anúncios de status acessíveis fazem parte da ação, não de um modo
adicional de interação.

A CLI e os agentes devem receber as mesmas categorias de resultado e os mesmos IDs de diagnóstico
que o Console. No HTTP RPC, erros numéricos estáveis diferenciam acesso negado (403), identidade
perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner nem uma mensagem de
erro em inglês constituem um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido continua a linha selecionada em uma única superfície, com uma barra fina de
destaque indicando o nível e o contexto alinhado separado por divisórias discretas. Mensagens de
várias linhas preservam as quebras de linha e tokens longos quebram dentro da viewport. Em janelas
estreitas, a mensagem desce para baixo do horário, da aplicação e do nível, e os campos de
metadados são empilhados.

**Enter** ou **Espaço** na linha expande o evento. **Escape** recolhe o evento e devolve o foco ao
controle de expansão. Campos da aplicação, horários do evento e da captura, stream de origem, trace
e rótulos permanecem legíveis sem abrir um cartão JSON. **Evento bruto** exibe o registro original
completo, incluindo sequência de captura e metadados de recebimento. **Copiar JSON** copia esse
registro e informa falhas da área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro
de `TableViewport`. Coloque o foco em uma região de tabela nomeada para rolar com o teclado; linhas
com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A
paginação fica fora das linhas roláveis e se reorganiza quando o contêiner é estreito. `maxHeight`
limita as linhas, não a paginação. O Console define uma largura mínima legível para tabelas
operacionais largas em vez de comprimir suas colunas na janela.

Auditoria é um histórico restrito a administradores com ações do plano de controle em todos os
projetos; o seletor de workspace não restringe esse histórico. Os filtros de recurso, ação e ator
são explícitos. Cada linha mostra de forma compacta o carimbo de data/hora, a ação, o resultado e o
ator. Expanda a linha com um clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e
os detalhes estruturados por meio do mesmo renderizador de campos usado nos logs de aplicação.
Escape recolhe os detalhes. Identificadores longos quebram de linha dentro da própria linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP
admitidos pelo socket Unix privado), **Sistema** (ação do próprio daemon), **Serviço** (outra
entidade principal do plano de controle) e **Usuário** (uma conta do Console). A identidade completa
armazenada continua disponível nos detalhes; um selo não inventa um nome de usuário nem mescla
entidades principais distintas.

**Carregar mais antigos** congela a página visível e usa como referência o ID do último registro.
Registros com o mesmo horário são classificados por ID, e a comparação de datas e horas ocorre
diretamente no PostgreSQL, para que a menor precisão de timestamps no JavaScript não pule itens.
**Retomar** ou **Atualizar** volta para a página mais recente. Um cursor excluído exige
atualização; um histórico indisponível não é representado como uma trilha vazia e íntegra. Os
detalhes estruturados têm limite de tamanho e as credenciais são ocultadas tanto na gravação quanto
na leitura, incluindo arrays aninhados de registros antigos. Marcadores históricos `[object]` não
permitem recuperar informações que nunca foram armazenadas.

A página Acesso usa um menu compacto de ações de conta, uma referência recolhível de funções e uma
busca de permissões que pode ser limpa, com estado explícito de nenhum resultado. As permissões
continuam vindo do daemon; reorganizar os elementos visuais não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. As caixas de diálogo preenchem
viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem
acessíveis. Rótulos longos de menu quebram de linha, pares de campos se empilham em janelas
pequenas e ações secundárias de conta devolvem o foco de teclado ao elemento acionador ao serem
fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu
ou formulário não a executa.

A seleção de workspace usa o mesmo menu MUI e o espaçamento do Prism que ações de linha, controles
Select e menus de contexto. Grupos de menu têm espaçamento simétrico ao redor dos divisores, e o
menu rola dentro da viewport como uma única região de teclado. As teclas de seta movem entre os
itens; Home/End alcançam as extremidades. **Adicionar projeto** abre o formulário de cadastro
existente e só é oferecido com `OmnitronProject.addProject`; abrir o formulário não cadastra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui
tanto os testes em `test/webapp` quanto os testes colocalizados em `webapp/src`, usando os mesmos
aliases da suíte do pacote, incluindo pontos reais de conexão de nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar a definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

O **Agent Studio** conecta um operador a uma equipe por meio de conectores locais de assinatura. No workspace do sistema, uma entrevista pode recomendar um projeto inicial. Em um workspace de projeto, a conversa pertence àquele projeto e pode ser limitada a uma única stack. Rascunhos, anexos e envios pendentes permanecem isolados na conversa original, e IDs duplicados de destino de consulta são rejeitados. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimentar o Agent Studio](./studio.md#try-agent-studio)

## Configuração de observação {#watch-configuration}

Reativar o modo de observação (watch) usa a última configuração de inicialização ou recarga aceita pelo daemon, incluindo uma configuração selecionada de um projeto registrado. Isso não redescobre uma configuração não relacionada a partir do diretório de trabalho de quem fez a chamada. Observadores de build de aplicações registradas aparecem no mesmo status de observação que os observadores de arquivos clássicos.

Leituras de definição, builds iniciais e recompilações de observação resolvem rótulos de origem e diagnósticos do compilador em relação à entrada de código-fonte. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte dos pacotes do workspace é compilado sob a mesma política de resolução; os pacotes instalados preservam sua identidade de dependência em tempo de execução.


## Espaço de trabalho de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes em abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm os dois painéis por meio de uma alternância A/B. A exportação padrão é `/`, limitada pela autorização do administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos detectados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada para tentar novamente.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`. Cobertura de backup, consultas de auditoria, saúde dos nós, progresso de rollout e progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações de tipos de serviço existentes permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações de daemon, banco de dados ou serviços, e um teste de regressão do grafo do compilador impõe esse limite.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build` verifica os tipos e
gera o build em um diretório temporário antes de publicar. `omnitron webapp build`
usa o mesmo fluxo. Ele nunca deixa o Vite esvaziar o diretório que o nginx está servindo.

Os ativos com hash são adicionados antes de o novo HTML ser substituído de forma atômica, enquanto o
diretório montado permanece no lugar. URLs existentes não podem ter seus bytes alterados.
O publicador retém pelo menos três gerações e um período de carência de sete dias;
a limpeza remove apenas arquivos registrados em seu registro de publicação cujos bytes não tenham sido
alterados. Ela nunca remove arquivos não relacionados. O registro e uma trava exclusiva de gravação
ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado abruptamente deixa uma trava
com seu PID para inspeção; verifique se o processo parou antes de removê-la.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console pré-compilado completo antes de congelar;
um pacote intencionalmente headless omite `webapp` por completo. Nunca altere um runtime
selado para adicionar ativos ausentes: prepare um artefato completo, verifique-o, depois
ative-o por meio do fluxo de [handoff do backend](./backend-handoff.md) e
reconcilie o contêiner do Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de ativos são armazenadas em cache: URLs com hash de conteúdo são imutáveis;
ativos sem hash exigem revalidação após uma hora. Respostas com falha, incluindo
chunks ausentes (404), usam `Cache-Control: no-store`. Isso impede que um arquivo
temporariamente ausente mantenha o navegador em uma rota com falha após a recuperação. Navegadores
que armazenaram em cache essas falhas de versões anteriores podem exigir uma recarga forçada.

Uma aba aberta mantém o build carregado. O Console compara seu ID de build com a
versão em `/console-version.json` usando o
[monitor de atualizações do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build diferente.
- **Não foi possível carregar esta página.** Um recurso falhou ao carregar. Verifique a
  conexão antes de presumir que há um novo build disponível.

Uma rota com falha mantém editores e terminais abertos montados. Salve seu rascunho
e verifique qualquer operação pendente antes de escolher **Recarregar**. A proteção
contra alterações não salvas do editor de arquivos também se aplica a uma recarga explícita. O Console
não atualiza a página automaticamente nem repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir`
com um novo destino para verificar, empacotar e carimbar um candidato. Para publicar
a partir de um checkout revisado, execute o comando a seguir. Ele gera o build novamente
e atualiza o `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, a trava e os ativos para recuperação. Uma atualização apenas do Console não reinicia o
daemon, as aplicações nem os workers de experimentos. Atualizar o código do backend continua sendo uma
[operação de manutenção do daemon](./daemon.md#updating-a-source-runtime) separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os renderizadores de linha/área e barra,
legendas, interação por teclado, barra de ferramentas, exportações e anotações.
Outros consumidores do Prism mantêm o mecanismo padrão. Adicione novas importações de gráficos em
`src/charts.ts` do Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion
preservam a ordem de inicialização do código-fonte; teste a aplicação gerada em um navegador após
alterar regras de divisão em chunks, não apenas com um código de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição interrompida do HTML, ativos de
abas abertas existentes, conflitos de URL imutável e retenção limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos de nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas**
para ver cada intervalo de origem auditado, linhas verificadas/esperadas, registros existentes e restaurados,
horário da verificação, precisão retida e histórico anterior indisponível.
Isso usa as mesmas evidências de `omnitron node check`; consulte o
[procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível exibe sua explicação,
horário da verificação e fonte de comprovação separada. A auditoria original permanece disponível;
nenhum aviso não resolvido é limpo por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo (tail) consulta em intervalos de dois segundos com uma janela limitada de até 50
eventos correspondentes por consulta e retém até 2.000 linhas no navegador. Uma janela
preenchida é marcada explicitamente: um pico pode exceder o que o tail exibe. Use um
intervalo de tempo histórico e paginação para obter o registro completo retido no banco de dados,
incluindo eventos que chegam atrasados com carimbos de data/hora de origem anteriores. Os indicadores de
captura/journal e de confirmação do banco de dados descrevem o armazenamento durável independentemente dessa
exibição limitada. Um indicador de ingestão saudável não afirma que todas as
linhas armazenadas estão atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e nos detalhes da stack combina o
inventário de projetos existente com o histórico de implantações. Ela mostra a contagem real de
aplicações em execução/configuradas e a acessibilidade dos nós de cada stack. A última implantação
registrada tem data e link exibidos separadamente. A contagem de artefatos armazenados no controlador
usa o filtro de projeto selecionado. Gerar um artefato não inicia uma stack.
Administradores podem abrir **Releases → Limpar** para visualizar uma limpeza com escopo de projeto ou
de todo o sistema (protegendo as seleções ativas de stacks) e confirmar a exclusão
com o digest SHA-256 `review` revisado na prévia.

**Histórico: test** é um rótulo histórico neutro. **Git: sem branch remota** descreve
uma observação de controle de versão no momento do build, não uma implantação local. Processos que
não atestam sua release atual exibem **Release atual não informada**. Leituras com falha
e nós inacessíveis permanecem desconhecidos. Atualizações de inventário reutilizam o armazenamento compartilhado
do workspace; trocar de projeto descarta respostas atrasadas do workspace antigo.

Recibos de inicialização verificados aparecem separadamente do histórico de implantações, com cobertura
por nó e motivos concretos para evidências ausentes ou conflitantes. **Inspecionar
arquivos instalados** inicia uma comparação explícita somente leitura com os arquivos compactados retidos.
A ação exibe o progresso e mantém seu resultado com carimbo de data/hora separado da identidade de
inicialização: arquivos instalados modificados, releases base ambíguas e backends de nó não suportados
não se tornam uma release verificada em execução. Pontos de entrada correspondentes são
rotulados como verificações parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para a mesma comparação sob demanda em disco. Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para os limites das evidências, JSON e códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma interface de operação pelo terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs que a
  webapp consome
- [Arquitetura](./architecture.md) — onde a webapp se posiciona
- [Prism](../frontend/prism/index.md) — fornece o
  cliente RPC `@omnitron-dev/prism/netron` usado pela webapp, além de
  componentes de interface selecionados (a maior parte da interface usa MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte
  RPC subjacente no navegador sobre o qual o cliente netron do Prism é construído
