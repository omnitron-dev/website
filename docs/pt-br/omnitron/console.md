---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura pela CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "8047ff9893b906ea"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique a instância e a geração dele. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário se ele estiver parado.
Use o comando de status para fazer uma verificação somente leitura.

Este guia acompanha o [Console 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações estão disponíveis.

## Interprete um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma compilação de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Overview**, compare **Process** e **Health**
   para `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Overview**. Quatro de cinco verificações passam. A fila de
   indexação relata 42 documentos aguardando, sendo o mais antigo enfileirado há 35 segundos.
3. Abra **Metrics**. Três requisições retornaram 5xx desde que o processo
   iniciou. O bloco de latência cobre 60 segundos e os gráficos exibem cinco
   minutos. Não é possível saber quando os erros ocorreram apenas a partir desse total.
4. Use **View logs** na visão geral da aplicação para inspecionar o intervalo
   em torno do aviso. Verifique se a fila está sendo
   esvaziada antes de considerar uma reinicialização. A contagem sozinha não consegue informar
   se a indexação travou.

Para uma segunda visualização da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um desses nomes for diferente do seu
destino atual, troque de workspace primeiro.

### Qual inicialização estou visualizando? {#which-launch}

No cartão da aplicação local, leia **Runtime → Generation** junto com o
handle do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após uma
reinicialização. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura cobre | O que fazer em seguida |
| --- | --- | --- |
| **Overview** | O estado do processo e a prontidão são separados. Um relatório de uma geração diferente não pode verificar esta inicialização. | Leia primeiro os avisos e as falhas. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O tail acompanha o handle local da aplicação. Ele pode abranger múltiplas inicializações. | Compare os horários com a inicialização. Use **Pause** para ler uma janela estável e **Refresh logs** para buscar uma única vez. |
| **Metrics** | O agregado refere-se ao handle local. O histórico de CPU e memória exige uma permissão separada. | Escolha **History** e depois **Data** para ver os valores mais recentes, médios e de pico. Um traço significa ausência de amostra atual. Um zero significa um zero medido. |

**View logs** move o foco para a aba Logs. Salve a URL da aplicação nos favoritos
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** exibe o controlador e seus processos locais. **Projects** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topology** estão disponíveis em ambos os workspaces e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. A partir de **Overview** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Applications** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **All stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho exibe apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartões e linhas colocam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés dos cartões mantêm esses comandos comuns
agrupados na extremidade final, e os grupos quebram de linha em telas estreitas. Controles somente
com ícone identificam a ação e o recurso correspondentes para tecnologias assistivas.

Os menus de overflow usam o componente compartilhado `RowActions`: comandos comuns primeiro,
comandos destrutivos por último após um separador. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancel
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de papel, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos independe
do cursor. A paleta de comandos usa a mesma navegação autorizada que a barra lateral.
Os comandos de teclado invocam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / recuar entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Up/Down, Home/End, Page Up/Down | Navegar entre linhas; Enter abre, Space seleciona, Escape retorna à janela de visualização |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela lista de arquivos; alternar A/B, inclusive em telas estreitas |
| Files | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Estender seleção, alternar seleção de um arquivo, selecionar entradas carregadas |
| Files | Enter, Left/Right, Alt+Left/Right | Abrir, diretório pai/selecionado, histórico de diretórios |
| Files | Ctrl/Cmd+L | Editar o caminho atual |
| Files | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs mais recentes exibidos |
| Topology | 0, 1 | Ajustar o grafo, restaurar escala legível |

Entrar em um painel de arquivos via Tab a partir da barra lateral, F6 ou foco programático posiciona o foco na
lista de arquivos, assim como selecionar uma linha com o ponteiro. Em seguida, Tab alterna entre A/B.
Escape entra nas ferramentas do painel, onde a navegação comum por Tab está disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre as regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e documento desse diálogo, nunca controles em segundo plano. Os demais atalhos e a entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de teclado já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace Files ou SSH mantido e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabelas e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

Topology combina o estado medido de processos/contêineres com os relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, o mesmo resolvedor
de infraestrutura, a mesma precedência de ambiente e as mesmas referências ao cofre da stack que o construtor de inicialização.
Os diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte de aplicação. Os metadados
são preservados entre transferências de backend. Quando não há declaração capturada disponível,
as dependências de arquivo/ambiente continuam sendo exibidas e a cobertura é marcada como incompleta.
Ele extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem vínculos de
cada consumidor; endpoints externos aparecem como nós separados com status **configured / unknown**
até que haja evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando o serviço e a porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem no respectivo nó físico; correspondências ambíguas permanecem
como endpoints configurados. A visualização do sistema limita os avisos de cobertura específicos de aplicação às
aplicações que ela exibe, enquanto as visualizações de projeto mantêm a cobertura de suas stacks.

Selecione um nó e abra **Connections** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; vínculos de propriedade exibem **Provisioned for**. Vínculos de dependência tracejados descrevem
configuração, não tráfego medido. Informações de usuário, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e os contêineres deste daemon com observações remotas
de stacks entre projetos; um workspace de projeto restringe esse inventário. Isso não é um rastreamento de pacotes: conexões
arbitrárias criadas apenas dentro do código da aplicação não são inferidas, e a configuração
atual pode diferir de um processo que ainda não foi reiniciado. Um contêiner
verde confirma a saúde relatada por ele, não a conexão de cada consumidor a ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidor/provedor deixam espaço para os vínculos e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também fornece
uma representação textual. O plano de controle aparece uma única vez como o workspace do sistema,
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
| Grafos | `@xyflow/react` v13 (topologia, grafos de dependência) |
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
  - `components/` — blocos de construção de UI compartilhados
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos nativos do Node incluídos pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco grupos de tarefas (**Área de trabalho**, **Entrega**, **Observabilidade**, **Infraestrutura** e **Administração**). O cabeçalho oferece o botão rotulado **Comandos** (`Ctrl/Cmd+K`) e o menu **Conta**, que exibe seu nome de usuário e função, opções explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado** e **Sair**. O daemon verifica cada leitura ou ação quando o Console a chama. Após o login, abra um recurso pela sua área de trabalho e pelo seu nome público. Endereços inválidos ou não autorizados mostram um aviso de indisponibilidade com um link direto para a primeira página inicial acessível, sem repetir consultas negadas; os favoritos salvos validam as permissões e as stacks existentes antes de navegar.

| Onde | Seções | Exemplos de URLs |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Área de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação do proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicativos e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Um aplicativo de projeto local abre na seção **Aplicativos** do respectivo projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver seus aplicativos, incluindo os observados em um nó remoto. Na área de trabalho do sistema, o inventário abrange os processos deste daemon, agrupados por projeto registrado em linhas recolhíveis **Por projeto** (exibindo a contagem de problemas e os totais online por projeto, com um grupo separado **Processos não atribuídos**) e uma alternância **Lista** para comparar todos os aplicativos lado a lado por uso de recursos. Retornar de uma página de detalhes de aplicativo restaura a área de trabalho, a linha, a busca/filtros, o modo de visualização e os grupos recolhidos.
O resumo contabiliza os aplicativos online e as stacks em execução e totaliza a CPU e a memória residente reportadas para a seleção.

Analise **Processo** e **Saúde** em conjunto. Um aplicativo pode estar online enquanto sua verificação de saúde está falhando. **Saúde desconhecida** significa que o controlador não tem observações. Falhas confirmadas e aplicativos degradados aparecem primeiro. Use o campo de busca de aplicativos (**Filtrar aplicativos**; a tecla Escape limpa mantendo o foco) junto com **Requer atenção** para restringir a tabela. Aplicativos parados ocultam valores zerados fictícios de CPU, memória, tempo de atividade e reinicializações; **Distribuição de recursos** abrange apenas aplicativos online. Se a URL selecionar uma stack que não existe mais no projeto, a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas** também tem link direto na área de trabalho do sistema. Com o acesso adequado, um nome local abre aquele aplicativo e um nome remoto abre a stack que o reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória na seleção. A partir do Console 0.4.13, o título e o chevron compartilham o mesmo controle de alternância. Quem navega pelo teclado pode focá-lo com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100% quando vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém as últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe o erro e oferece **Tentar novamente**. As consultas periódicas são pausadas quando a aba está oculta.

### Lista e detalhes de aplicativos {#apps-list--detail}

Abra **Aplicativos** em um projeto. Cada linha identifica uma implantação e sua stack, o estado do processo, a saúde observada, as instâncias, o PID, o tempo de atividade, a CPU e a memória. Pesquise pelo nome do aplicativo ou da stack ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para um aplicativo local, **Visão geral** mostra as medições do processo, os pools de processos declarados, o estado do build em watch (**Watch desativado**, **Watch não confirmado**, tentativa de build versus geração aceita e **Última atualização com falha vista aqui** após a recuperação) e as verificações de saúde. **Logs** exibe suas entradas de log e filtros de nível, abrindo diretamente para o runtime selecionado e preservando seus filtros de lista anteriores ao retornar. **Métricas** carrega seu histórico quando aberta. Operadores com as permissões correspondentes podem iniciar um aplicativo parado, reiniciar ou parar um em execução ou atualizar as observações. Uma proteção compartilhada de comandos pendentes na aba abrange **Aplicativos**, os detalhes do aplicativo e **Topologia** (mantendo um bloqueio em andamento por handle para que cliques simultâneos em um processo não dupliquem comandos e exigindo uma nova geração de inicialização — não apenas uma mudança de PID — para confirmar **Reiniciar**); os erros permanecem restritos àquele projeto, stack e handle. Se um comando atingir o tempo limite ou perder a confirmação RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. As ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo estado do runtime, aplicativos online e configurados e quantidade de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra prontidão, cobertura (incluindo `X/Y nodes observed` quando o inventário de aplicativos é parcial), saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer falhas observadas ou problemas de preservação (`Not ready`). **Runtime** lista aplicativos e infraestrutura junto com uma alternância **Detalhes do processo** que mantém as colunas de PID, tempo de atividade e instância única recolhidas até serem solicitadas. **Releases e histórico** carrega sob demanda as evidências de inicialização e os resultados registrados ao ser aberta e consulta o estado da release apenas enquanto ativa. **Configuração** exibe a declaração e a política de infraestrutura. Para um operador com uma alteração permitida, esta aba se chama **Configuração e ações**. Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicativos instalados** aos operadores. A página de detalhes mostra o recibo de cada destino, os aplicativos confirmados e o motivo da falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicativos instalados](./projects.md#resume-installed-applications).

**Diagnosticar**, em um cartão de stack ou em sua página de detalhes, abre um relatório de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços, inicia aplicativos, executa comandos de saúde de contêineres nem aplica migrações. O indicador de progresso aparece imediatamente; os resultados trazem o horário da observação, motivos individuais e próximas ações. **Requer atenção** oculta as verificações confirmadas. Uma atualização com falha mantém o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e **Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada; um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes exigem um pull; volumes nomeados ausentes iniciarão vazios. Bind mounts ausentes bloqueiam a inicialização em vez de serem tratados como um diretório de configuração vazio utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração estática atual dos aplicativos. Declarações ausentes ou alteradas permanecem não verificadas. Administradores podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto em processos isolados, e em seguida repetir o diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica pré-requisitos locais do Docker. Para stacks remotas, ela valida a configuração e o posicionamento, mas deixa explicitamente sem verificação os pré-requisitos do host de destino; ela nunca usa o Docker desta estação de trabalho como evidência para um nó remoto. Use os diagnósticos de Nós e `omnitron infra inspect project/stack` para obter as evidências complementares de RPC e serviços do host. Credenciais de banco de dados, esquema, migrações e inicialização bem-sucedida de aplicativos permanecem fora desta verificação.

As proporções de stacks e aplicativos significam **em execução / configuradas** e **implantações online / configuradas**, respectivamente. Um projeto com uma stack remota em execução e uma stack local parada mostra `1/2 stacks`, e seis aplicativos declarados em ambas as stacks mostram `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicativos da mesma resposta de inventário; respostas atrasadas não podem substituir os contadores de outra área de trabalho. Observações com falha mantêm suas contagens com um marcador de desatualização. O menu da área de trabalho mostra os totais de stacks configuradas para projetos inativos em vez de apresentar um estado não observado como ativo.

O cartão de release de uma stack local rotula sua escolha persistente como **Release para a próxima inicialização**. Abra **Implantar release…** para verificar uma release. **Preparar release** verifica seus arquivos antes de uma janela de manutenção. Se as declarações do candidato estiverem ausentes ou desatualizadas, um administrador pode escolher **Atualizar declarações…** para aquela release e stack. A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack** abre o destino quando seus processos atuais precisarem parar. Após uma parada confirmada, **Implantar** inicia o código selecionado. Para evitar inicializações duplicadas ou novas tentativas acidentais enquanto uma inicialização está em andamento, a caixa de diálogo de implantação de release combina uma referência síncrona de envio com um marcador `sessionStorage` por aba e por operador (`omnitron.submitted.*`) e exibe um cronômetro decorrido em tempo real (`role="timer"` com `aria-live="off"`, anunciando estágios incertos via `aria-valuetext`). Quando uma inicialização retorna `outcome.state === 'unconfirmed'`, a caixa de diálogo registra uma `DeploymentObservation` vinculada ao `review.digest` hexadecimal de 64 caracteres, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` e `manifestSha256`, consulta o estado da stack em intervalos de 5 segundos e oferece **Verificar estado da inicialização** para confirmar a stack em execução sem reenviar o comando de início. **Usar árvore de trabalho…** aparece em stacks locais paradas que permitem inicializações a partir do código-fonte. Essa opção inicia a stack a partir do diretório registrado e altera a escolha para futuras reinicializações.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas os aplicativos. A confirmação passa a ser **Parar aplicativos**, e o inventário rotula os recursos mantidos como **Contêineres mantidos**. Com a opção desativada, **Parar stack** remove os **Contêineres a remover** listados após o encerramento dos aplicativos. Alternar entre os modos descarta a revisão anterior e obtém um novo digest; a confirmação permanece desabilitada enquanto a revisão substituta está carregando, está incompleta ou não é suportada pelo controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma das paradas. Os contêineres mantidos permanecem visíveis nos diagnósticos de runtime mesmo quando o estado do aplicativo é **Parado**. Nenhum dos modos limpa a release selecionada, e ambos desativam a retomada automática de aplicativos até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual dos aplicativos e quaisquer evidências de release fornecidas pelo proprietário descrevem a execução real. Um registro de transferência ou um ID selecionado por si só não comprova que todo processo em execução carregou aquela release. Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para conhecer os limites da CLI e da recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs de aplicações locais e replicados. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; escolher **Todos os apps** remove esse filtro de
aplicação.

**Nós → Diagnósticos → Em execução neste nó → Logs** leva tanto a aplicação quanto
o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo
projeto de produção não está registrado na máquina local. Os mesmos diagnósticos
mostram o veredito de saúde e as verificações individuais de cada aplicação,
separadamente do status do processo: um processo online ainda pode ter uma fila de
e-mail não saudável.

Os diagnósticos informam transporte RPC, autenticação, atualidade do heartbeat e intervalo de novas tentativas separadamente da fila pendente e das confirmações de replicação. Falhas de leitura mantêm sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de itens verificados e restaurados; um diário de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay de telemetria opcional.
Cada nó atualizado expõe sua observação de relay: um controlador pode informar um
agregador de banco de dados local; um worker informa explicitamente **não aplicável**
e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo
permanece **indisponível**, assim como erros de autenticação e conectividade. A CLI
e o Console interpretam o mesmo contrato; a ausência nunca vira uma leitura
inventada de saúde ou de perda zero.

O modo ao vivo consulta `OmnitronLogs.streamLogs` periodicamente; intervalos de
tempo e páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de
nó, aplicação, nível e rótulo. A paginação do histórico congela os limites `from`
e `to` e relê a linha de limite em cada página; se o histórico mudar sob o cursor,
o Console pede que você atualize em vez de pular ou duplicar entradas. Limpar os
filtros preserva os parâmetros de URL do projeto e do stack selecionados. A busca
por aplicação, nó e mensagem permanece visível. **Filtros** expande rótulos,
níveis, intervalos de tempo e o comando de CLI copiável; sua contagem mostra os
grupos de filtros avançados ativos mesmo quando recolhido. Recolher este painel
não redefine a consulta. As mensagens ocupam uma linha separada em telas estreitas
e se expandem com Enter, Espaço ou ponteiro, incluindo entradas sem metadados
estruturados. As cores de texto e severidade seguem o tema claro ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro
de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e
históricas. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma
severidade reconhecível. Para a mesma seleção em um nó remoto, use
`omnitron logs <app> --node <node> --level unknown`. Um filtro de CLI hierárquico,
como `--level warn`, também inclui severidades mais altas. Expanda uma linha para
inspecionar o nó de origem, os metadados estruturados e — quando um `traceId` estiver
presente — ir diretamente para esse trace distribuído em **Traces** sem perder os
filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Os filtros de busca, nível e tempo não
são incluídos nesse comando base; o `--grep` da CLI é uma expressão regular. Use
**Limpar filtros** para limpar os filtros de log ativos sem perder o espaço de
trabalho selecionado.

Administradores cuja função inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Redefinir histórico** em **Logs**. A
confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação digitada
(`RESET LOGS` ou `RESET BOTH`) e oferece **Verificar registro de auditoria** se a
resposta de confirmação for perdida, em alinhamento com [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** usa gráficos do Prism para CPU e memória residente, com janelas de
5 minutos, 15 minutos e 1 hora. Os buckets são médias de 10 segundos, 30 segundos e
1 minuto, respectivamente. Os rótulos de horário usam o fuso horário local do
navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é
limitada a 100%.

No espaço de trabalho do sistema, os cartões resumem os processos do controlador.
Em um projeto, eles contam as aplicações nos stacks selecionados, usando o mesmo
inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da
aplicação e do nó que a reporta. Aliases de stacks remotos são resolvidos a partir
das implantações de stack e do registro de nós; um nome de aplicação coincidente em
outra máquina não é incluído. Os totais por aplicação são o padrão; as linhas de
processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou o teclado para ocultá-la ou exibi-la e compare diretamente as fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em telas móveis).
- **Dados** abre uma tabela rolável pelo teclado com o último valor, média, pico,
  contagem de amostras e horário da última amostra. A média e o pico descrevem os
  buckets retornados, não extremos brutos em nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha
  têm estados diferentes; atualizações com falha mantêm o gráfico anterior com um
  aviso visível. Os diagnósticos de armazenamento também separam a limitação
  intencional de arquivamento sob pressão de disco (`sampledOut`, exibida nos
  detalhes de status sem aviso) das perdas por estouro de buffer (`droppedSamples`).
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual
  continua disponível. Alterar o escopo ou a janela carrega essa seleção uma vez,
  mesmo quando o modo Ao vivo está pausado.
- A ingestão de logs é explicitamente global para o daemon. O painel opcional
  **Armazenamento de logs** exibe contagens acumuladas para todos os projetos,
  independentemente da janela de tempo selecionada. A varredura do armazenamento só
  é executada enquanto o painel está expandido, automaticamente no máximo uma vez
  por minuto.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Redefinir histórico** em
  **Métricas** para visualizar e truncar o histórico de métricas do controlador
  (`RESET METRICS` ou `RESET BOTH` no `ReviewDialog`), com **Verificar registro de
  auditoria** disponível se a resposta for desconhecida.

Use o [Construtor de painéis](#dashboard-builder) em qualquer um dos espaços de
trabalho para compor painéis. **Métricas** e **Construtor de painéis** compartilham
um único leitor de histórico, portanto alterar o intervalo de tempo não busca
novamente o inventário de processos, as contagens de logs ou o status de
armazenamento.

### Topologia {#topology}

A ação **Espaço de trabalho** abre o [editor de alvos](./topology.md): rascunhos
versionados, validação de posicionamento, o painel **Capacidade de réplicas** (com
**Adicionar réplicas ao rascunho** quando `capacity` do stack estiver declarado),
evidências de conexão e aceitação revisada. Esses alvos aceitos são separados da
configuração de implantação e reinicialização; migrações em tempo de execução não
são executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e
`OmnitronInfra.listContainers`. Ele mostra as máquinas, aplicações, serviços
provisionados e gateway do stack selecionado. As arestas representam a propriedade
ou dependências declaradas de serviço, não tráfego de rede observado. Uma leitura
incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe), em vez de encolher
todas as implantações para caber na janela. Os cartões compactos do Prism mostram
nome, estado e leituras principais; listas de processos, identificadores de imagem e
configuração completa permanecem no inspetor. Grafos de dependência usam faixas de
consumidor/provedor com um corredor de roteamento livre; em telas estreitas, viram
uma única coluna. Grafos sem evidência de dependência usam uma grade compacta. O
inspetor Conexões explica as evidências de cada ligação.

A barra de ferramentas oferece busca de nós, visualizações de grafo e lista, zoom,
bloqueio de posicionamento, tela cheia e atualização. **Ajustar grafo** mostra todos
os nós. Clique na porcentagem para voltar a uma escala legível. Arraste a tela para
mover, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command ao rolar para
aplicar zoom. Quando a tela está em foco, as teclas de seta movem a visualização,
`+` e `-` aplicam zoom, `0` ajusta o grafo e `1` restaura uma visualização legível.
O minimapa tem uma margem interna ao redor de sua área visível e aparece quando a
tela tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de
seta. Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** evita
movimentos acidentais. Os posicionamentos persistem entre atualizações periódicas e
recarregamentos neste navegador para o projeto e o stack selecionados. **Organizar
nós** limpa esses posicionamentos e restaura o layout responsivo. Buscar ou
selecionar um nó o traz para a área visível em uma escala legível. Arrastar um cartão
altera apenas sua posição no mapa.

As ligações declaradas usam portas distintas e contornam cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma
coluna usam o espaço livre ao lado deles. Telas largas colocam grupos de implantação
lado a lado. Telas estreitas apresentam uma coluna. Selecione um nó para destacar
suas ligações imediatas ou escolha **Focar ligações** para isolá-las. Abra
**Conexões** para ver as evidências registradas. Se um cartão bloquear uma rota, o
relacionamento permanece disponível nesta lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha
modal em janelas estreitas. As abas do Prism oferecem visão geral, conexões,
configuração, métricas e logs disponíveis. O histórico de CPU/memória para apps
locais vem do serviço de métricas, não de amostras inventadas quando a gaveta é
aberta. As leituras são atualizadas com o polling; alterar o escopo limpa a seleção
anterior. Capacidade de host desconhecida não é renderizada como um medidor. Os
controles locais de ciclo de vida seguem as permissões do Console; aplicações
remotas permanecem gerenciadas por meio de seu stack proprietário.

### Contêineres {#containers}

`/containers` no espaço de trabalho do Omnitron mostra o inventário Docker deste
controlador, incluindo contêineres do plano de controle e não atribuídos. Em um
projeto, **Todos os stacks** mostra os contêineres locais pertencentes a esse
projeto e links para seus stacks remotos. A seleção de um stack local restringe a
tabela aos rótulos de propriedade registrados para ele. **Total local** conta as
linhas nesse escopo.

Selecionar um stack remoto ou de cluster mostra a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes do stack. Cada
linha disponível mostra o serviço e o contêiner, com as portas, o ciclo de vida, a
saúde e a configuração informados. Um nó pode informar um inventário vazio. Um
inventário indisponível mostra sua cobertura e qualquer motivo informado. Expanda
**Serviços configurados** para inspecionar declarações cujo estado em tempo de
execução ainda não foi observado.

O acesso direto carrega locais de stack ausentes por meio do store de projetos
compartilhado. Locais desconhecidos exibem um estado de carregamento; leituras com
falha explicam o erro e oferecem Tentar novamente. A página nunca trata metadados
de stack indisponíveis como prova de que não existem stacks remotos. A barra de
status gerencia a atualização contínua, e leitores simultâneos compartilham uma
única requisição.

O inventário mostra status observado, imagem, saúde, portas publicadas e escopo.
**Não informado** não comprova saúde, e **Não pronto** inspeciona a sonda nativa
mais recente do contêiner (`probeIssue`) independentemente da saúde agregada do
Docker. Abra **Verificar espaço** para inspecionar as margens de volume do host,
os limites de escrita do MinIO (com proteções contra snapshots expirados para que
estimativas desatualizadas não possam ser reutilizadas) e as reservas de lote de
armazenamento ativas ou pausadas. Inspecione os logs a partir de uma linha.
Iniciar, parar, remover e carregar logs vinculam cada mutação ao ID Docker exato
do contêiner revisado (`expectedContainerId`), mostram o progresso no contêiner
afetado, reconciliam respostas não confirmadas entre atualizações e impedem ações
duplicadas simultâneas para que um clique desatualizado não atue sobre um contêiner
recriado. Após uma solicitação de ciclo de vida, o Console atualiza o inventário
observado antes de habilitar outra ação. Um tempo limite esgotado ou RPC
desconectado significa que a confirmação está indisponível: a operação pode já ter
sido concluída. O Console exibe essa incerteza e nunca reexecuta a mutação
automaticamente. Se a atualização também falhar, a tabela mantém o último inventário
com um erro de leitura separado; inspecione o estado atual antes de tentar
novamente. Outras falhas mantêm o motivo informado. As ações de ciclo de vida ainda
obedecem às funções e à propriedade. Um indicador **Somente leitura** explica
restrições de cluster ou da plataforma; coloque o foco nele para inspecionar o
motivo.

### Implantações {#deployments}

Abra **Implantações** no espaço de trabalho do sistema para ver as transferências e inicializações registradas entre projetos. Escolha um projeto ou um stack para filtrar a tabela. Um stack registrado com proprietário conhecido exibe um link para o stack daquele projeto. Abra **Stacks** para inspecionar o estado atual, **Releases** para selecionar um build ou **Auditoria** para consultar o histórico completo de eventos.

A tabela padrão mostra a inicialização registrada mais recente por stack, incluindo a
origem, o ator e a release quando registrados. Ela não comprova o que está em execução agora.
A tabela separada de aplicativos legados preserva registros mais antigos, cujos rótulos de versão
solicitados e status de sucesso não estabeleciam a implantação de um artefato. Seu antigo
caminho de mutação está desativado tanto no RPC quanto no Console; use o fluxo de trabalho de release/stack
para implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e o stack selecionados, incluindo configurações
importadas. Cada linha exibe o nó, o aplicativo, a última fase e a mensagem de diagnóstico.
**Detalhes da transferência** expõe o ID da operação, o horário da observação e qualquer ID de
release. Uma observação desatualizada ou interrompida indica que a conclusão é desconhecida.
Controladores anteriores podem retornar observações não atribuídas, que aparecem em uma lista
expansível separada. A página solicita apenas as visualizações permitidas para o usuário atual.
A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar os alertas em todos os espaços de trabalho.
Quando a barra de status mostrar uma contagem de alertas em disparo, selecione-a para ir diretamente para **Alertas
ativos** em `/alerts#firing`. Isso também funciona a partir de um espaço de trabalho de projeto. O
link da barra de status exige permissão para ler o resumo de alertas, os alertas ativos
e as regras.

As notificações da área de trabalho e sonoras usam a permissão de leitura de alertas ativos. A primeira
leitura bem-sucedida registra o que já está em disparo. Alertas subsequentes com severidade igual ou superior
à selecionada em **Configurações** podem notificar você a partir de qualquer página, incluindo uma
aba em segundo plano. Revogar o acesso ou sair da sessão descarta as leituras pendentes. Uma sessão
recém-autorizada começa com sua própria lista de alertas ativos.

A lista de alertas ativos mostra até os 100 alertas em disparo mais recentes, com sua
severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na lista
até ser resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção
informa que não há alertas ativos. Reconhecer um alerta e editar sua
regra exigem, cada um, a permissão correspondente; atualizações e exclusões de regras enviam
um `expectedRevision` otimista para que edições simultâneas falhem de forma limpa em vez de
se sobrescreverem silenciosamente.

Um painel lateral unificado de **Notificações** (construído com o `NotificationCenter` do Prism)
combina notificações de alertas e fluxos em um único feed e sincroniza recibos de leitura
privados por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`.
Os diálogos de revisão usam o `ReviewDialog` do Prism para que os títulos e as ações de confirmação
permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O espaço de trabalho selecionado filtra as definições pelos seus alvos atuais e as execuções pelos alvos salvos na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução ao lado do escopo de alvos. Uma definição com alvos em vários stacks aparece em cada espaço de trabalho correspondente. Um recibo legado que contém apenas um projeto aparece em **Todos os stacks** desse projeto. Leituras com falha em páginas posteriores preservam o valor atual de `page` em `AdminDataTable` para que **Página anterior** continue acessível. Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos de escopo de sistema, alimentado por
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e
`OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de log abre
e carrega os traces correspondentes diretamente em uma única consulta, preservando o contexto
de navegação. A lista de traces consulta `queryTraces` a cada 15 segundos (pausando enquanto o
diálogo de detalhes do trace estiver aberto, com atualização manual pelo botão da barra de ferramentas ou pela tecla `R`).

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados em 10 linhas por
página por meio de `AdminDataTable`) por **Serviço**, **Operação** e
**Duração mínima (ms)**, ou redefina todos os filtros com um clique. Selecionar uma linha de trace
abre um diálogo modal **Detalhes do trace** que renderiza **`TraceTimeline`**, exibindo
o serviço, a operação, a barra de linha do tempo relativa, a duração e o chip de status
`ok` / `error` de cada span. Acima da lista, **Mapa de serviços** vem recolhido por
padrão atrás de seu botão de alternância; quando expandido, executa sua própria consulta periódica
de 15 segundos a `getServiceMap` e exibe em tabela as contagens de chamadas da origem ao destino, a latência média
e o percentual de erro (destacado sempre que `row.errorRate > 0`).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, nome do host e carimbo de data/hora da última visualização.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos — alimentada por
  `getUptimeBar`).
- O horário da verificação de integridade registrada mais recente é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Uma leitura de histórico indisponível mantém a última evidência e exibe um aviso.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH inserido e bloqueia o botão **Salvar** até que uma chave listada ou senha seja selecionada explicitamente para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase secreta ou marcar explicitamente a opção para remover a frase secreta armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster, os aplicativos do nó que não estão íntegros (expirando verificações de prontidão desatualizadas em vez de apresentar aprovações antigas como atuais) e as operações de destinatário anunciadas por esse backend; filtros de nós não íntegros mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações gerenciadas de backend**, um administrador escolhe o build e a
ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado correspondente
para cada servidor. A preparação retorna um link imediatamente e exibe o progresso da
qualificação, um cronômetro em tempo real, chips **Atual no preflight** e
`preflightSelectionRevision` em **Detalhes do proprietário e reversão**. Revise o candidato,
o proprietário e o alvo de reversão de cada servidor antes de selecionar
**Aplicar plano revisado**. Parâmetros de URL `?rollout=` repetidos ou em branco são
rejeitados com uma redefinição para **Rollout mais recente**; uma proteção por aba com `sessionStorage` +
requisição em andamento bloqueia cliques duplicados em planejar/aplicar durante a reconciliação, descarta
recibos desatualizados ou regressivos (`discardSuperseded`), oferece os controles **Verificar status** e
**Acompanhar solicitação** e atualiza a tabela de nós automaticamente assim que um
rollout atinge um estado terminal. Visualizadores podem reabrir o recibo para ver o que foi
concluído e onde a execução parou. Consulte
[handoff da frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para preparação de artefatos, comandos CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo de sistema) para inspecionar a cobertura
de backup, os registros de arquivo e os recibos de operação sem executar mutações. A
página exige pelo menos uma das permissões `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Tanto **Backups**
(`/backups?tab=archives|operations`) quanto **Configurações**
(`/settings?tab=sessions|security|notifications`) suportam URLs `?tab=` que podem ser salvas nos favoritos,
histórico de Voltar/Avançar do navegador e fallback sensível a permissões; **Configurações** carrega as sessões
ativas sob demanda. Cada aba carrega
de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores
caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operações não confirmadas,
  agendamentos configurados (próxima execução, resultado da última execução, falhas, contagens de itens ignorados
  e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou
  ID do arquivo, com data em UTC e tamanho, indicando explicitamente origens legadas não registradas
  e o escopo do corpo do objeto.
- **Operações** (`listOperations`): recibos pendentes e revisados de backup/restauração,
  incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivo e os nomes de agendamento exibidos vêm do índice do controlador; eles
não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use
[`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos de escopo de sistema, atualizado a cada 15 segundos
enquanto a aba estiver visível e espelhado no seletor de espaços de trabalho do cabeçalho. Pesquise
projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição
e o identificador de registro do projeto, as contagens de stacks ativos em relação ao total de stacks registrados
(separando fontes de configuração primárias e importadas), o caminho absoluto do diretório,
os stacks habilitados e o tempo de registro; selecionar o cartão abre o espaço de trabalho
daquele projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados
do projeto mudam simultaneamente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura de um
  projeto inicial revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente
  contendo uma configuração do Omnitron (após pré-visualizar com
  `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack em subdiretórios
  ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório
  registrado e lista as configurações de stack anexadas.
- **Remover registro** (`removeProject`) — remove o registro do projeto sem
  excluir nenhum arquivo ou recurso retido no disco, exibindo os motivos de bloqueio
  (incluindo `runningStacks > 0`) quando a remoção for bloqueada.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na mesh quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** consulta os dados a cada cinco segundos enquanto a aba está visível. Pause-o para comparar números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o próprio snapshot pela mesh autenticada. Ambas as pontas devem suportar essa leitura. Se um nó mais antigo recusar a credencial da mesh, a página indica o nó e a permissão que você deve verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo próprio host.

A carga de CPU, a memória comprometida, o ponto de montagem mais cheio e a taxa de transferência de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade (uptime) do host e do daemon, a memória do processo, a build reportada e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em peers atualizados, a taxa agrega as interfaces externas ativas assim que há amostras disponíveis. Peers mais antigos reportam o escopo original de amostragem de rede.

Um snapshot parcial indica cada coletor ausente e o respectivo motivo. Um peer indisponível mantém sua última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como obsoleto. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e depois escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas disparados. Defina o título, a largura e, opcionalmente, o nome exato da aplicação. Um painel de aplicação acompanha o projeto e o stack selecionados. Painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou depois (incluindo
movimentações diretas pelo teclado com proteção contra conflitos em edições
concorrentes de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cartões se reorganizam em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma requisição de alerta com falha não pode se transformar em contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console que recebe o arquivo.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e para as
preferências de alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição,
  função, ID de usuário) ao lado do cartão **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha de autoatendimento validada no lado do cliente
  com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`,
  marca a sessão `current`, revoga sessões individuais não atuais por meio de
  `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando mais de uma
  outra sessão está ativa.
- **Notificações** — opções locais do navegador (`localStorage`) para notificações
  da área de trabalho (solicitando permissão de `Notification` do navegador ao ativar),
  alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu
**Conta** do cabeçalho, em vez de em uma aba separada de Configurações.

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
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo no transporte. Os IDs de sessão continuam sendo credenciais portadoras (bearer); o encerramento de sessão autenticado também verifica a titularidade.

## RBAC na UI {#rbac-in-the-ui}

O webapp usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há uma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura correspondente está concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` de projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer concessão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultos quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de método da conta atual; controles de conta de administrador exigem suas próprias concessões |
| Espaço de trabalho SSH | Somente administrador, com verificações ao vivo de sessão e titularidade em cada operação |
| Configurações | Preferências da conta/sessão atual e alteração de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação exclusiva de proteção (guard-only) do Prism. Verificação ausente ou com falha não concede nada. O daemon impõe as regras de forma independente em cada requisição. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

O webapp usa `OmnitronEvents` para atualizações em tempo real:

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

Os canais são validados em relação a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — nomes desconhecidos retornam `400 Bad Request`), e `unsubscribe()` não recebe argumentos porque libera a assinatura do peer chamador. O Console usa dois transportes para uma única API do Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/` (distinguindo quedas ambíguas de transporte de falhas confirmadas com `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e assina por meio de `OmnitronEvents`.

O webapp faz a assinatura por meio de um único `DaemonWsClient`
(`src/netron/ws-client.ts`) que alimenta o store compartilhado de tempo real.
A barra de status mantém uma assinatura durante toda a navegação no Console autenticado,
incluindo a entrada direta em Acesso, Arquivos ou Terminal. As assinaturas de página compartilham
a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a assinatura de eventos foram concluídas com sucesso.
**Polling** significa que o push está indisponível e um polling limitado fornece as atualizações.
Liberar o último consumidor redefine o estado da conexão imediatamente; uma página previamente
conectada não pode deixar para trás um indicador Ao vivo obsoleto. O encerramento de sessão e as sessões
revogadas fecham suas assinaturas. Essas regras se aplicam a toda função autorizada.

## Modos de build e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa um `baseUrl` relativo, portanto o servidor de desenvolvimento Vite
faz proxy para o daemon (veja `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket
Netron do daemon em `:9802`. O daemon já precisa estar em execução
(`omnitron up`).

O servidor de desenvolvimento fica deliberadamente na porta `9810`, fora da faixa `9800`–`9803`.
Antes ele solicitava a porta `9802` — a porta WebSocket do daemon —, portanto
não conseguia iniciar enquanto o daemon com o qual precisa se comunicar estava em execução,
e seu próprio proxy `/ws` apontava de volta para si mesmo. Faça login com a mesma conta que você usa no
build de produção — a migração `001_initial_schema` cria um único usuário
`admin` com senha `admin` na primeira inicialização do daemon, e a
senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial continuar em uso. Um master recusa o registro público TCP/HTTP/WebSocket até que a verificação de credencial confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O bundle compilado é gravado em `webapp/dist/`. Ele **não** é servido
diretamente pelo daemon — `omnitron webapp start` inicia um
contêiner `omnitron-nginx` que monta `dist/`, serve os arquivos em
`:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon
(`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação
enquanto o Console estiver atendendo tráfego, use o [build isolado](#publishing-console-updates)
a partir da raiz do repositório Omni. O diretório de saída precisa ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC.
`OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master;
copiar os ativos do navegador não consegue ativá-los. Planeje a reinicialização do daemon considerando
as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e, então, troque os
ativos servidos. Mantenha o frontend anterior disponível para rollback.

Antes da reinicialização, registre o status de cada aplicação e o estado dos processos filhos,
não apenas a contagem agregada online. Verifique se os executáveis nativos ainda existem,
se o grafo de dependências instalado resolve a instância esperada do Titan e
se as verificações imutáveis de runtime passam. Processos de longa duração podem permanecer saudáveis
mesmo depois de suas dependências em disco se tornarem incompatíveis com uma nova inicialização.

Preserve o backend, o frontend, a configuração, um snapshot consistente do banco de dados,
os lockfiles e os artefatos reais de dependência anteriores. Uma revisão do código-fonte ou um
manifesto de hash por si só não consegue reconstruir um runtime vinculado ao desenvolvimento que não foi arquivado.
Não substitua o hash de integridade antigo de um experimento para admitir novas dependências;
registre uma continuação distinta e mantenha os resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`,
compare cada processo que estava em execução anteriormente com a linha de base e verifique a saúde
das aplicações além do status dos processos. Teste as visões de administrador, operador e visualizador,
a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se
as alterações de confiança e os eventos de ciclo de vida do terminal aparecem em Auditoria. Remova contas
de teste temporárias e feche os shells de teste após a verificação.

### Abrir o webapp {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos e gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do Console está em execução / saudável |
| `omnitron webapp open` | Abre o webapp em execução no navegador do sistema (inicia antes se estiver parado) |

Todos os comandos de ciclo de vida do Console suportam `--json` com um único resultado estruturado e
sem texto de progresso. Uma etapa posterior que falhe após uma inicialização bem-sucedida é reportada como
`outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente.
Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner;
consulte [Saída da CLI e resultados de ciclo de vida](./cli.md#webapp-console-ui).

## Seletor de projeto {#project-switcher}

O cabeçalho mostra o workspace indicado pela URL atual. Use o menu de workspaces para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na
leitura inicial exibe o erro correspondente e uma ação para tentar novamente.
Quando uma atualização falha após um sucesso anterior, as páginas que mantêm a
última observação a rotulam como desatualizada. Uma recusa de acesso limpa as
leituras protegidas na visualização afetada. Uma resposta atrasada da
visualização anterior não pode preenchê-la novamente. Verifique o workspace
atual e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Divisão de código (code-splitting)** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon periodicamente e a store
  em tempo real compartilhada com `zustand` aplica os eventos enviados por push;
  não há camada de cache com TanStack/React Query. `usePolledResource` e
  `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando as
  referências de callback apenas após renderizações confirmadas), para que o
  `<Suspense>` do React desconecte temporizadores e pause leituras em segundo
  plano enquanto uma visualização estiver suspensa ou oculta, mantendo leitores
  de inventário montados disponíveis durante sondagens na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um socket
  `DaemonWsClient` por aba.

## Como adicionar uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre a rota com carregamento sob demanda em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC necessárias e o suporte ao filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guardião de rotas leem a mesma definição. Use o construtor compartilhado de URLs de workspace para links de recursos.
3. Faça as leituras por meio do serviço Netron tipado em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e o papel com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o `OmnitronSecrets` do daemon é o lugar certo.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents` já emite
  a alteração, use-o — isso economiza muitas idas e voltas RPC no daemon.
- **Ignorar o `AuthGuard`.** Toda rota protegida deve ficar dentro do wrapper
  `<AuthGuard>`; verificações pontuais de autenticação por página acabam
  divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies tipados de
  serviço em `src/netron/client.ts` — eles enviam o token bearer e oferecem
  tipagem de ponta a ponta a partir dos DTOs do daemon.

## SSH e administração de papéis {#ssh-and-role-administration}

O [workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend via Xec. Ele é carregado sob demanda e permanece montado durante a navegação após o primeiro uso.

A página [Acesso](./access.md) mostra a política do daemon em execução para todo papel humano. Administradores podem criar contas, alterar papéis e revogar sessões. Alterações de conta e seus registros de auditoria são confirmados em conjunto; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e deslocamento. Um título de nível um oculto e o título da aba do navegador preservam o nome da página para acessibilidade. Os itens pai da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo da barra lateral identifica a seção proprietária do recurso aberto. Os itens pai da trilha levam a inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com o workspace e o filtro originais.

O shell da aplicação ocupa a viewport disponível. O cabeçalho, a navegação e a barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia têm rolagem interna própria. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a saúde da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Ações disparadas pelo usuário respondem imediatamente no ponto de ação. O
componente compartilhado `OperationStatus` do Console exibe o nome e o contexto
relevante dessa operação, além do tempo de espera decorrido; botões de
carregamento do MUI impedem envios repetidos. Após dez segundos, o status
informa explicitamente que ainda aguarda confirmação. Esses são indicadores de
espera, não estimativas de progresso. Leitores de tela recebem o status dessa
operação sem anúncios falados a cada segundo; preferências de movimento reduzido
são respeitadas.

Conexão e encerramento de SSH, abertura e salvamento de arquivos, controles de
transferência, alterações de conta e de papel, importações de stack,
leituras/planos/alterações de topologia, salvamentos de definições de automação,
limpeza de releases e atualização manual de nós usam esse feedback. Os erros
permanecem no diálogo ou workspace em que a operação foi solicitada. Mutações não
são repetidas automaticamente. Um timeout de requisição não deve ser descrito
como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode
manter a última leitura bem-sucedida. Uma atualização explícita exibe seu próprio
estado de espera. As transferências mantêm o progresso de bytes e arquivos
fornecido pelo daemon; um upload aguardando publicação não implica conclusão
apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: reconhecimento imediato, um
estado de espera fiel, um resultado confirmado ou uma falha acionável e detalhes
sob demanda. Mantenha o feedback principal ao lado do controle que iniciou a
ação; evite banners e diálogos duplicados. Conclusão desconhecida é um estado
distinto, nunca sucesso nem uma porcentagem fabricada. O foco do teclado e os
anúncios acessíveis de status fazem parte da ação, não de um modo de interação
adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de
diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem
acesso negado (403), identidade perdida (401), conflitos (409) e autoridade
indisponível (503). Nem um spinner nem uma mensagem de erro em inglês constituem
um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido dá continuidade à linha selecionada em uma única superfície,
com um destaque estreito de nível e contexto alinhado separado por divisores
finos. Mensagens de várias linhas preservam quebras de linha e tokens longos
quebram dentro da viewport. Em janelas estreitas, a mensagem passa para baixo do
horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

**Enter** ou **Espaço** na linha expande o evento. **Escape** recolhe o evento e
devolve o foco ao controle de expansão. Campos da aplicação, horários do evento
e de captura, stream de origem, trace e rótulos permanecem legíveis sem abrir um
cartão JSON. **Evento bruto** expõe o registro original completo, incluindo a
sequência de captura e os metadados de recebimento. **Copiar JSON** copia esse
registro e informa falhas da área de transferência com uma alternativa de texto
selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a
rolagem horizontal dentro de `TableViewport`. Foque uma região de tabela nomeada
para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço
sem interceptar links ou botões aninhados. A paginação fica fora das linhas com
rolagem e se reorganiza quando o contêiner é estreito. `maxHeight` limita as
linhas, não a paginação. O Console define uma largura mínima legível para
tabelas operacionais largas, em vez de espremer suas colunas na janela.

A Auditoria é um histórico exclusivo para administradores das ações do plano de
controle entre projetos; o seletor de workspace não a restringe. Os filtros de
recurso, ação e ator são explícitos. Cada linha exibe um carimbo de data/hora
compacto, ação, resultado e ator. Expanda a linha com um clique, Enter ou Espaço
para ler horário exato, recurso, origem e detalhes estruturados por meio do mesmo
renderizador de campos dos logs de aplicação. Escape recolhe os detalhes.
Identificadores longos quebram linha dentro da própria linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`,
CLI ou MCP admitidos pelo socket Unix privado), **Sistema** (ação do próprio
daemon), **Serviço** (outro principal do plano de controle) e **Usuário** (uma
conta do Console). A identidade armazenada completa permanece disponível nos
detalhes; um selo não inventa um nome de usuário nem mescla principais
distintos.

**Carregar mais antigos** congela a página visível e acompanha o ID do último
registro. Empates de carimbo de data/hora são ordenados por ID no servidor, e as
comparações ocorrem dentro do PostgreSQL, para que a precisão menor de data/hora
do JavaScript não ignore registros. **Retomar** ou **Atualizar** volta à página
mais recente. Um cursor excluído exige atualização; um histórico indisponível
não é apresentado como uma trilha vazia e íntegra. Detalhes estruturados têm
tamanho limitado e credenciais são mascaradas tanto na gravação quanto na
leitura, incluindo arrays aninhados de registros mais antigos. Marcadores
históricos `[object]` não permitem recuperar informações que nunca foram
armazenadas.

A seção Acesso usa um menu compacto de ações de conta, uma referência recolhível
de papéis e uma busca limpável de permissões com estado explícito de nenhum
resultado. As permissões continuam vindo do daemon; reorganizar a interface não
altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. Diálogos ocupam
viewports pequenas usando `100dvh`; o conteúdo rola enquanto os botões de ação
permanecem acessíveis. Rótulos longos de menu quebram linha, pares de campos se
empilham em janelas pequenas e ações secundárias de conta devolvem o foco do
teclado ao elemento acionador ao serem fechadas. Abra um diálogo de confirmação
para revisar uma operação; simplesmente abrir um menu ou formulário não a
executa.

A seleção de workspace usa o mesmo menu MUI e o mesmo espaçamento do Prism que
as ações de linha, os controles Select e os menus de contexto. Grupos de menu
têm espaçamento simétrico ao redor dos divisores, e o menu rola dentro da
viewport como uma única região de teclado. As setas navegam entre os itens;
Home/End levam às extremidades. **Adicionar projeto** abre o formulário de
cadastro existente e só é exibido com `OmnitronProject.addProject`; abrir o
formulário não cadastra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`.
Esse comando inclui tanto os testes em `test/webapp` quanto os testes
localizados junto ao código em `webapp/src` usando os mesmos aliases da suíte do
pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o tema compartilhado `omnitronTheme` do Prism para
`PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos
componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar a definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saídas. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

O **Agent Studio** conecta o operador a uma equipe por meio de conectores de assinatura locais. No workspace de sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a um único stack. Rascunhos, anexos e envios pendentes permanecem isolados na conversa original, e IDs duplicados de destino de consulta são rejeitados. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão dos respectivos serviços. [Experimentar o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reabilitar o watch utiliza a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada a partir de um projeto registrado. Isso não redescobre uma configuração não relacionada no diretório de trabalho do chamador. Os watchers de build para aplicações registradas aparecem no mesmo status de watch que os watchers de arquivos clássicos.

Leituras de definição, builds iniciais e rebuilds do watch resolvem os rótulos de origem
e os diagnósticos do compilador em relação à entrada de código-fonte. Eles não dependem do
diretório de trabalho do processo controlador. O código-fonte dos pacotes do workspace é compilado
sob a mesma política de resolução; pacotes instalados preservam sua identidade de
dependência em tempo de execução.


## Espaço de trabalho de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes em abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado somente quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um seletor A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotar e restaurar, com formatos sondados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`. A cobertura de backup, as consultas de auditoria, a saúde dos nós, o progresso de rollout e o progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações existentes de tipos de serviço permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações do daemon, de banco de dados ou de serviços, e um teste de regressão do grafo do compilador garante esse limite.

## Publicação de atualizações do Console {#publishing-console-updates}

A partir de um checkout de código-fonte, `pnpm --filter @omnitron/console build` executa a
verificação de tipos e faz o build em um diretório temporário antes de publicar. `omnitron webapp build`
usa o mesmo caminho. Ele nunca permite que o Vite esvazie o diretório que o nginx está servindo.

Os assets com hash são admitidos antes que o novo HTML seja substituído atomicamente, enquanto o
diretório montado permanece no lugar. URLs existentes não podem ter seus bytes alterados.
O publicador retém pelo menos três gerações e um período de carência de sete dias;
a limpeza remove apenas arquivos registrados em seu ledger de publicação cujos bytes não
foram alterados. Ela nunca remove arquivos não relacionados. O ledger e um bloqueio exclusivo
de escrita ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado abruptamente deixa um bloqueio
com seu PID para inspeção; verifique se o processo foi interrompido antes de removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console pré-compilado completo antes do congelamento;
um pacote intencionalmente headless omite `webapp` por completo. Nunca altere um runtime
selado para adicionar assets ausentes: prepare um artefato completo, verifique-o e então
ative-o por meio do fluxo de trabalho de [handoff do backend](./backend-handoff.md) e
reconcilie o contêiner do Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de assets são armazenadas em cache: URLs com hash de conteúdo são imutáveis;
assets sem hash exigem revalidação após uma hora. Respostas com falha, incluindo
chunks ausentes (404), usam `Cache-Control: no-store`. Isso impede que um arquivo
temporariamente ausente mantenha o navegador em uma rota com falha após a recuperação. Navegadores
que armazenaram essas falhas em cache de versões anteriores podem exigir um recarregamento forçado.

Uma aba aberta mantém o build que carregou. O Console compara seu ID de build com a
versão em `/console-version.json` usando o
[monitor de atualizações do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build diferente.
- **Não foi possível carregar esta página.** Falha ao carregar um recurso. Verifique a
  conexão antes de presumir que há um novo build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu rascunho
e verifique qualquer operação pendente antes de escolher **Recarregar**. A proteção contra
alterações não salvas do editor de arquivos também se aplica a um recarregamento explícito. O Console
não atualiza a página automaticamente nem repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir`
com um novo destino para verificar, empacotar e carimbar um candidato. Para publicar
a partir de um checkout revisado, execute o comando a seguir. Ele executa o build novamente
e atualiza o diretório `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, o bloqueio e os assets para recuperação. Uma atualização somente do Console não reinicia o
daemon, as aplicações nem os workers de experimento. Atualizar o código do backend continua sendo uma
[operação de manutenção do daemon](./daemon.md#updating-a-source-runtime) separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os renderizadores de linha/área e
barras, legendas, interação por teclado, barra de ferramentas, exportações e anotações.
Outros consumidores do Prism mantêm o mecanismo padrão. Adicione novas importações de gráficos em
`src/charts.ts` do Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion
preservam a ordem de inicialização do código-fonte; teste a aplicação gerada em um navegador após
alterar as regras de divisão em chunks, sem se basear apenas em um código de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição interrompida de HTML, assets de
abas abertas existentes, conflitos de URL imutável e retenção limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica no diagnóstico de nós {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à existência
de recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas**
para ver cada intervalo de origem auditado, linhas verificadas/esperadas, registros existentes e restaurados,
horário da verificação, precisão retida e histórico anterior indisponível.
Isso usa as mesmas evidências de `omnitron node check`; consulte o
[procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, o painel expansível exibe sua explicação,
horário da verificação e fonte de comprovação separada. A auditoria original permanece disponível;
nenhum aviso não resolvido é removido por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação inicia com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo consulta o servidor em intervalos de dois segundos com uma janela limitada de até 50
eventos correspondentes por consulta e retém até 2.000 linhas no navegador. Uma janela
cheia é marcada explicitamente: uma rajada pode exceder o que o acompanhamento ao vivo exibe. Use um
intervalo de tempo histórico e paginação para acessar o registro completo retido no banco de dados,
incluindo eventos que chegam atrasados com carimbos de data/hora de origem anteriores. Os indicadores de
captura/journal e de confirmação do banco de dados descrevem o armazenamento durável independentemente dessa
exibição limitada. Um indicador de ingestão saudável não afirma que todas as
linhas armazenadas estão atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado de implantação** em Releases e nos detalhes do stack combina o inventário
de projetos existente com o histórico de implantações. Ela mostra a contagem real de aplicações
em execução/configuradas de cada stack e a acessibilidade dos nós. A última implantação registrada
é datada e vinculada separadamente. A contagem de artefatos armazenados no controlador
usa o filtro de projeto selecionado. Gerar um artefato não inicia um stack.
Administradores podem abrir **Releases → Limpar** para pré-visualizar a limpeza no escopo do projeto ou
em todo o sistema (protegendo seleções de stack ativas) e confirmar a exclusão
com o digest SHA-256 `review` revisado na pré-visualização.

**Histórico: test** é um rótulo histórico neutro. **Git: sem branch remota** descreve
uma observação de controle de versão no momento do build, não uma implantação local. Processos que
não atestam seu release atual exibem **Release atual não informado**. Leituras
com falha e nós inacessíveis permanecem desconhecidos. Atualizações de inventário reutilizam o armazenamento
compartilhado do workspace; trocar de projeto descarta respostas atrasadas do workspace anterior.

Recibos de inicialização verificados aparecem separadamente do histórico de implantações, com cobertura
por nó e motivos concretos para evidências ausentes ou conflitantes. **Inspecionar
arquivos instalados** inicia uma comparação explícita somente leitura com os arquivos compactados retidos.
A ação exibe o progresso e mantém seu resultado com carimbo de data/hora separado da identidade de
inicialização: arquivos instalados modificados, releases base ambíguos e backends de nó sem suporte
não se tornam um release em execução verificado. Pontos de entrada correspondentes são
rotulados como verificações parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para a mesma comparação sob demanda em disco. Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para os limites de evidência, JSON e códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma interface de operação pelo terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs que a
  aplicação web consome
- [Arquitetura](./architecture.md) — onde a aplicação web se posiciona
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` usado pela aplicação web, além de
  componentes de UI selecionados (a maior parte da UI é MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC
  subjacente para navegador sobre o qual o cliente netron do Prism é construído
