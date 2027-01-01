---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura na CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique a instância e a geração dele. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando o
Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário se ele estiver parado.
Use o comando de status para uma verificação somente leitura.

Este guia acompanha o [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e as suas permissões determinam quais dados e ações estão disponíveis.

## Como ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma compilação de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Overview**, compare **Process** e **Health**
   para `search`. Todas as sete aplicações estão online. Uma reporta um aviso.
2. Abra **search → Overview**. Quatro de cinco verificações passam. A fila de indexação
   reporta 42 documentos aguardando, sendo que o mais antigo entrou na fila há 35 segundos.
3. Abra **Metrics**. Três requisições retornaram 5xx desde que o processo
   foi iniciado. O card de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível determinar a data dos erros apenas com esse total.
4. Use **View logs** na visão geral da aplicação para inspecionar o intervalo
   em torno do aviso. Verifique se a fila está
   esvaziando antes de considerar uma reinicialização. A contagem por si só não permite saber
   se a indexação travou.

Para obter uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se algum dos nomes diferir do seu destino
atual, troque de workspace primeiro.

### Qual inicialização estou lendo? {#which-launch}

No card da aplicação local, leia **Runtime → Generation** junto com o
identificador do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após uma
reinicialização. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura abrange | O que fazer em seguida |
| --- | --- | --- |
| **Overview** | O estado do processo e a prontidão são separados. Um relatório de uma geração diferente não pode verificar esta inicialização. | Leia primeiro os avisos e as falhas. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O tail segue o identificador local da aplicação. Ele pode abranger várias inicializações. | Compare os horários com a inicialização. Use **Pause** para ler uma janela estável e **Refresh logs** para buscar uma única vez. |
| **Metrics** | O agregado corresponde ao identificador local. O histórico de CPU e memória exige uma permissão separada. | Escolha **History** e depois **Data** para ver os valores mais recentes, médios e de pico. Um travessão indica ausência de amostra atual. Um zero indica um zero medido. |

**View logs** move o foco para a aba Logs. Salve nos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** exibe o controlador e os seus processos locais. **Projects** abre o registro. Escolha um projeto para trabalhar com as stacks, aplicações e implantações dele. Páginas como **Logs** e **Topology** estão disponíveis nos dois workspaces e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. Na visão **Overview** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Applications** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **All stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes de uma stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao projeto de build dela e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho mostra apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Controles horizontais de cards e linhas posicionam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Os rodapés de cards mantêm esses comandos comuns
juntos na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas com ícone
identificam a ação e o recurso correspondentes para tecnologias assistivas.

Menus de overflow usam o componente compartilhado `RowActions`: comandos comuns primeiro,
comandos destrutivos por último atrás de um separador. A navegação por teclado segue essa
ordem e Escape retorna ao gatilho. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de função, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um modelo único de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos é independente do
cursor. A paleta de comandos usa a mesma navegação autorizada da barra lateral.
Os comandos de teclado acionam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / recuar entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Up/Down, Home/End, Page Up/Down | Navegar pelas linhas; Enter abre, Space seleciona, Escape retorna à viewport |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela lista de arquivos; alternar entre A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e os controles dela |
| Lista de arquivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Left/Right, Alt+Left/Right | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs exibidos mais recentes |
| Topology | 0, 1 | Ajustar o grafo, restaurar a escala legível |

Entrar em um painel de arquivos usando Tab a partir da barra lateral, F6 ou foco programático leva
à lista de arquivos dele, assim como selecionar uma linha com o ponteiro. Em seguida, Tab alterna entre A e B.
Escape entra nas ferramentas do painel, onde a navegação comum por Tab está disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente o
comportamento nativo. F6 move entre as regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e documento desse diálogo, nunca entre controles em segundo plano. Os demais atalhos e entradas de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de tecla já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace de Files ou SSH mantido em memória e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões relevantes. Botões existentes
de busca e atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com o controle de ponteiro correspondente e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A visualização Topology combina o status medido de processos e contêineres com os relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de
infraestrutura, precedência de ambiente e referências de cofre da stack que o construtor de inicialização.
Os diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte de aplicação. Os metadados
são preservados durante transferências entre backends. Quando não há declaração capturada disponível,
as dependências de arquivo e ambiente ainda são exibidas e a cobertura é marcada como incompleta.
Ele extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Não é necessária nenhuma configuração separada de grafo. Serviços compartilhados recebem vínculos de
cada consumidor; endpoints externos aparecem como nós separados com status **configured / unknown**
até haver evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando o serviço e a porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem no respectivo nó físico; correspondências ambíguas continuam
como endpoints configurados. A visão do sistema limita os avisos de cobertura específicos de aplicação às
aplicações que exibe, enquanto as visões de projeto preservam a cobertura das suas stacks.

Selecione um nó e abra **Connections** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; vínculos de propriedade exibem **Provisioned for**. Vínculos de dependência tracejados descrevem
configuração, não tráfego medido. Informações de usuário, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível geram uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e os contêineres deste daemon com observações de
stacks remotas entre projetos; um workspace de projeto restringe esse inventário. Isso não é um rastreamento de pacotes: conexões arbitrárias
criadas apenas dentro do código da aplicação não são inferidas, e a configuração
atual pode diferir de um processo que ainda não foi reiniciado. Um contêiner
verde confirma a saúde reportada por ele, não a conexão de cada consumidor a ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As faixas de consumidor/provedor deixam espaço para os vínculos e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca as conexões dele; o inspetor também fornece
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
| Divisão de código | `React.lazy()` por página; xterm é carregado com SSH; componentes do Prism usam subcaminhos explícitos |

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
  - `pages/` — seções do Console carregadas sob demanda
  - `components/` — blocos de construção compartilhados da UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e vinculações tipadas de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos internos do Node trazidos pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco
grupos de tarefas (**Workspace**, **Entrega**, **Observabilidade**, **Infraestrutura**
e **Administração**). O cabeçalho oferece um botão rotulado **Comandos**
(`Ctrl/Cmd+K`) e um menu **Conta** que mostra seu nome de usuário e função, opções
explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado**
e **Sair**. O daemon verifica cada leitura ou ação quando o Console a chama.
Após entrar, abra um recurso pelo seu workspace e nome público. Endereços inválidos
ou não autorizados exibem um aviso de indisponibilidade com um link direto para a
primeira página inicial acessível, sem repetir consultas negadas; os favoritos salvos
validam permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Workspace SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação do proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação de projeto local abre na seção **Aplicações** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo independente pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver suas aplicações, incluindo aquelas observadas
em um nó remoto. No workspace do sistema, o inventário abrange os processos deste
daemon, agrupados por projeto registrado em linhas recolhíveis **Por projeto**
(mostrando a contagem de problemas e o total online por projeto, com um grupo
separado **Processos não atribuídos**) e uma alternância **Lista** para comparar
cada aplicação lado a lado pelo uso de recursos. Retornar da página de detalhes de
uma aplicação restaura o workspace, a linha, a busca/os filtros, o modo de
visualização e os grupos recolhidos.
O resumo contabiliza as aplicações online e as stacks em execução e soma a CPU e a
memória residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto
sua verificação de saúde está falhando. **Saúde desconhecida** significa que o
controlador não possui observação. Falhas confirmadas e aplicações degradadas
aparecem primeiro. Use o campo de busca de aplicações (**Filtrar aplicações**;
Escape limpa o campo mantendo o foco) junto com **Requer atenção** para restringir
a tabela. Aplicações paradas ocultam valores zero provisórios de CPU, memória, tempo
de atividade e reinicializações; **Distribuição de recursos** abrange apenas
aplicações online. Se a URL selecionar uma stack que não existe mais no projeto,
a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas** também tem
link direto a partir do workspace do sistema. Com o acesso apropriado, um nome local
abre essa aplicação e um nome remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU
ou memória na seleção. A partir do Console 0.4.13, o título e a seta compartilham um
único controle de alternância. Usuários de teclado podem focá-lo com Tab e alterná-lo
com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode ultrapassar 100%
quando vários núcleos estão em uso. Uma falha de atualização identifica a origem e
mantém as últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do
inventário, o Console exibe o erro e oferece **Tentar novamente**. A consulta periódica
é pausada em uma aba oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome da aplicação ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** mostra as medições do processo, os pools de processos declarados, o estado de build do modo watch (**Watch desativado**, **Watch não confirmado**, tentativa de build versus geração aceita e **Última atualização com falha vista aqui** após a recuperação) e as verificações de saúde. **Logs** mostra as entradas de log e os filtros por nível, abrindo diretamente para o runtime selecionado e preservando os filtros anteriores da lista quando você retorna. **Métricas** carrega o histórico quando aberto. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma aplicação em execução ou atualizar as observações. Uma proteção compartilhada de comandos pendentes na aba abrange **Aplicações**, os detalhes da aplicação e **Topologia** (mantendo um bloqueio em andamento por identificador para que cliques simultâneos em um mesmo processo não dupliquem comandos e exigindo uma nova geração de inicialização — não apenas uma mudança de PID — para confirmar **Reiniciar**); os erros permanecem restritos a esse projeto, stack e identificador. Se um comando expirar ou perder a confirmação RPC, o Console orienta verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. As ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo o status do runtime,
aplicações online e configuradas e a contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra a prontidão, a
cobertura (incluindo `X/Y nodes observed` quando o inventário de aplicações estiver
parcial), a saúde da replicação (sinalizando `Check replication on N node(s)` quando
um nó reporta severidade ou um último erro mesmo com a fila em dia) e quaisquer
falhas ou problemas de preservação observados (`Not ready`). **Runtime** lista
aplicações e infraestrutura juntas, com uma alternância **Detalhes do processo** que
mantém as colunas de PID, tempo de atividade e instância única recolhidas até serem
solicitadas. **Releases e histórico** carrega sob demanda as evidências de
inicialização e os resultados registrados ao ser aberta, e consulta o estado da
release apenas enquanto estiver ativa. **Configuração** mostra a declaração e a
política de infraestrutura. Para um operador com uma alteração permitida, esta aba
se chama **Configuração e ações**.
Iniciar, implantar e parar usam os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicações instaladas** aos operadores. A página de detalhes mostra o recibo, as aplicações confirmadas e o motivo de falha de cada alvo. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, no cartão de uma stack ou em sua página de detalhes, abre um
relatório de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona
serviços, inicia aplicações, executa comandos de saúde de contêineres nem aplica
migrações. O indicador de progresso aparece imediatamente; os resultados trazem o
horário da observação, motivos individuais e próximas ações. **Requer atenção**
oculta os itens verificados. Uma falha de atualização mantém o relatório anterior e
o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens
ausentes exigem um pull; volumes nomeados ausentes serão iniciados vazios. Bind
mounts ausentes bloqueiam a inicialização em vez de serem tratados como um diretório
de configuração vazio utilizável.

O diagnóstico somente leitura usa as declarações de bootstrap salvas e a configuração
estática atual das aplicações. Declarações ausentes ou alteradas permanecem não
verificadas. Administradores podem usar **Atualizar declarações…**, que importa
explicitamente código confiável do projeto em processos isolados, e então repetir
o diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks
remotas, valida a configuração e a alocação, mas deixa explicitamente os
pré-requisitos do host de destino não verificados; nunca usa o Docker desta estação
de trabalho como evidência para um nó remoto. Use o diagnóstico de Nós e
`omnitron infra inspect project/stack` para obter as evidências complementares de
RPC e de serviços do host. Credenciais de banco de dados, esquema, migrações e
inicialização bem-sucedida da aplicação permanecem fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e
**implantações online / configuradas**, respectivamente. Um projeto com uma stack
remota em execução e uma stack local parada mostra `1/2 stacks`, e seis aplicações
declaradas em ambas as stacks mostram `6/12 apps`. Selecionar apenas a stack local
exibe `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicações da mesma resposta
de inventário; respostas atrasadas não podem substituir os contadores de outro
workspace. Observações com falha mantêm suas contagens com um marcador de
desatualizado. O menu de workspaces exibe os totais de stacks configuradas para
projetos inativos, em vez de apresentar um status não observado como em tempo real.

O cartão de release de uma stack local rotula sua escolha persistente como
**Release para a próxima inicialização**. Abra **Implantar release…** para verificar
uma release. **Preparar release** verifica seus arquivos antes de uma janela de
manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um
administrador pode escolher **Atualizar declarações…** para essa release e stack.
A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack**
abre o destino quando seus processos atuais precisam parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado.
**Usar árvore de trabalho…** aparece em stacks locais paradas que permitem
inicialização a partir do código-fonte. Essa ação inicia a stack a partir de seu
diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, ative **Manter infraestrutura** para parar apenas as
aplicações. A confirmação passa a ser **Parar aplicações**, e o inventário rotula
os recursos preservados como **Contêineres mantidos**. Com a opção desativada,
**Parar stack** remove os **Contêineres a remover** listados após o encerramento
das aplicações. Alternar entre os modos descarta a revisão anterior e obtém um novo
digest; a confirmação permanece desabilitada enquanto a revisão substituta estiver
carregando, incompleta ou sem suporte no controlador. Um visualizador pode
inspecionar o mesmo inventário, mas não pode executar nenhuma das duas paradas.
Os contêineres mantidos permanecem visíveis no diagnóstico de runtime mesmo quando
o status das aplicações é **Parado**. Nenhum dos modos limpa a release selecionada,
e ambos desativam a retomada automática das aplicações até uma inicialização
explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual da aplicação
e qualquer evidência de release do proprietário descrevem a execução real. Um
registro de transferência ou um ID selecionado por si só não comprova que todo
processo em execução carregou essa release. Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack)
para conhecer os limites da CLI e de recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs de aplicação locais e replicados. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; escolher **All Apps** remove esse filtro de aplicação.

**Nodes → Diagnostics → Running on this node → Logs** leva tanto a aplicação
quanto o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações
cujo projeto de produção não está registrado na máquina local. Os mesmos diagnósticos
mostram o veredito de saúde e as verificações individuais de cada aplicação,
separadamente do status do processo: um processo online ainda pode ter uma fila de
e-mails não saudável.

A seção de diagnósticos relata o transporte RPC, a autenticação, a atualidade do heartbeat e os tempos de nova tentativa separadamente do backlog de replicação e das confirmações. Falhas de leitura preservam a própria causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de verificados/restaurados; um journal de reconciliação ilegível permanece como aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay de telemetria opcional.
Todo nó atualizado expõe sua observação de relay: um controller pode relatar um
agregador de banco de dados local; um worker relata explicitamente **not applicable**
e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo
permanece **unavailable**, assim como erros de autenticação e conectividade. A CLI
e o Console interpretam o mesmo contrato; ausência nunca vira uma leitura inventada
de saúde ou perda zero.

O modo em tempo real faz polling em `OmnitronLogs.streamLogs`; intervalos de tempo
e páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó,
aplicação, nível e rótulo. A paginação do histórico congela tanto o limite `from`
quanto o limite `to` e relê a linha de limite em cada página; se o histórico mudar
abaixo do cursor, o Console solicita que você atualize em vez de pular ou duplicar
entradas. Limpar os filtros preserva os parâmetros de URL do projeto e da stack
selecionados. A aplicação, o nó e a busca por mensagem permanecem visíveis.
**Filters** expande rótulos, níveis, intervalos de tempo e o comando CLI copiável;
sua contagem mostra os grupos de filtros avançados ativos mesmo quando recolhido.
Recolher esse painel não redefine a consulta. As mensagens ocupam uma linha separada
em telas estreitas e se expandem com Enter, Espaço ou ponteiro, incluindo entradas
sem metadados estruturados. As cores do texto e da severidade seguem o tema claro
ou escuro ativo. A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações em tempo real e histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico na CLI, como `--level warn`, também inclui severidades mais altas. Expanda uma linha para inspecionar o nó de origem, os metadados estruturados e — quando um `traceId` estiver presente — ir diretamente para esse trace distribuído em **Traces** sem perder os seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Filtros de busca, nível e tempo não são
incluídos nesse comando base; na CLI, `--grep` é uma expressão regular. Use
**Clear filters** para limpar os filtros de log ativos sem perder o workspace
selecionado.

Administradores cuja função inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Reset history** em **Logs**. A
confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação digitada
(`RESET LOGS` ou `RESET BOTH`) e oferece **Check audit record** se a resposta da
confirmação for perdida, correspondendo a [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Metrics** usa gráficos do Prism para CPU e memória residente, com janelas de
5 minutos, 15 minutos e 1 hora. Os buckets são médias de 10 segundos, 30 segundos e
1 minuto, respectivamente. Os rótulos de hora usam o fuso horário local do navegador;
os valores em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é limitada a 100%.

No workspace do sistema, os cartões resumem os processos do controller. Em um projeto, eles contabilizam as aplicações das stacks selecionadas, usando o mesmo inventário de **Applications**. Os históricos preservam a identidade da métrica, da aplicação e do nó que reportou. Aliases de stacks remotas são resolvidos a partir das implantações de stack e do registro de nós; uma aplicação com nome coincidente em outra máquina não é incluída. Totais por aplicação são o padrão; as linhas de processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou teclado para ocultá-la/exibi-la e compare diretamente fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em viewports móveis).
- **Data** abre uma tabela rolável por teclado com valor mais recente, média, pico,
  contagem de amostras e horário da última amostra. A média e o pico descrevem os
  buckets retornados, não extremos brutos no nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha
  têm estados diferentes; atualizações com falha preservam o gráfico anterior com
  um aviso visível.
- **Live** controla o polling de 10 segundos. A atualização manual continua disponível.
  Alterar o escopo ou a janela carrega essa seleção uma vez mesmo quando Live está pausado.
- A ingestão de logs abrange explicitamente todo o daemon. O painel opcional
  **Log store** mostra contagens cumulativas de todos os projetos, independentemente
  da janela de tempo selecionada. Sua varredura de armazenamento é executada apenas
  enquanto expandido, no máximo uma vez por minuto automaticamente.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Reset history** a partir de **Metrics**
  para pré-visualizar e truncar o histórico de métricas do controller (`RESET METRICS` ou
  `RESET BOTH` em `ReviewDialog`), com **Check audit record** disponível caso a
  resposta seja desconhecida.

Use [Dashboard Builder](#dashboard-builder) em qualquer um dos workspaces para compor painéis.
**Metrics** e **Dashboard Builder** compartilham um único leitor de histórico, portanto alterar o
intervalo de tempo não refaz a busca de inventário de processos, contagens de logs ou status de armazenamento.

### Topologia {#topology}

A ação **Workspace** abre o [editor de destinos](./topology.md): rascunhos versionados,
validação de alocação, o painel **Replica capacity** (com **Add replicas to draft**
quando `capacity` está declarado na stack), evidências de conexão e aprovação mediante
revisão. Cada destino aprovado permanece separado da configuração de implantação e
reinicialização; o editor não executa migrações em tempo de execução.

`/topology` é um diagrama de implantação construído a partir de `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Ele mostra as
máquinas, as aplicações, os serviços provisionados e o gateway da stack selecionada.
As arestas representam propriedade/dependências declaradas de serviços, não tráfego de
rede observado. Uma leitura incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe), em vez de encolher
todas as implantações para caber na janela. Cartões compactos do Prism mostram nome,
estado e leituras principais; listas de processos, identificadores de imagem e configuração
completa permanecem no inspetor. Grafos de dependência usam raias consumidor/provedor com
um espaçamento claro para roteamento; em telas estreitas, tornam-se uma única coluna.
Grafos sem evidência de dependência usam uma grade compacta. O inspetor Connections
explica a evidência de cada link.

A barra de ferramentas oferece busca de nós, visualizações em grafo e lista, zoom,
bloqueio de posicionamento, tela cheia e atualização. **Fit graph** mostra todos os nós.
Clique no percentual para retornar a uma escala legível. Arraste a tela para deslocar,
faça o gesto de pinça para dar zoom ou mantenha Ctrl/Command pressionado enquanto rola
para dar zoom. Quando a tela está em foco, as teclas de seta deslocam a visualização,
`+` e `-` ajustam o zoom, `0` enquadra o grafo e `1` restaura uma visualização legível.
O minimapa possui uma margem interna ao redor de sua área visível e aparece quando a tela
tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de seta.
Mantenha Shift pressionado para movê-lo mais longe. **Lock node positions** evita movimentos
acidentais. As posições persistem entre ciclos de polling e recarregamentos neste navegador
para o projeto e a stack selecionados. **Arrange nodes** limpa essas posições e restaura o
layout responsivo. Buscar ou selecionar um nó o traz para a área visível em uma escala
legível. Arrastar um cartão altera apenas sua posição no mapa.

Os links declarados usam portas distintas e contornam cartões intermediários. Dependências
compartilhadas usam trilhas separadas. Conexões entre cartões na mesma coluna usam o espaço
livre ao lado deles. Telas largas posicionam grupos de implantação lado a lado. Telas
estreitas apresentam uma única coluna. Selecione um nó para destacar seus links imediatos
ou escolha **Focus links** para isolá-los. Abra **Connections** para ver as evidências
registradas. Se um cartão bloquear uma rota, seu relacionamento continua disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha modal em
janelas estreitas. As abas do Prism oferecem as seções disponíveis de visão geral, conexões,
configuração, métricas e logs. O histórico de CPU/memória de aplicações locais vem do serviço
de métricas, não de amostras inventadas quando o painel lateral é aberto. As leituras são
atualizadas com o polling; alterar o escopo limpa a seleção anterior. Capacidades desconhecidas
do host não são renderizadas como medidores. Os controles locais de ciclo de vida seguem as
permissões do Console; aplicações remotas continuam gerenciadas por meio da stack proprietária.

### Contêineres {#containers}

`/containers` no workspace do Omnitron mostra o inventário Docker deste controller,
incluindo contêineres do plano de controle e não atribuídos. Em um projeto,
**All stacks** mostra contêineres locais pertencentes a esse projeto e links para suas
stacks remotas. A seleção de uma stack local restringe a tabela aos seus rótulos de
propriedade registrados. **Local total** conta as linhas nesse escopo.

Selecionar uma stack remota ou de cluster mostra a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada linha
disponível exibe o serviço e o contêiner, com suas portas relatadas, o ciclo de vida,
a saúde e a configuração. Um nó pode relatar um inventário vazio. Um inventário indisponível
exibe sua cobertura e qualquer motivo relatado. Expanda **Configured services** para
inspecionar declarações cujo estado em tempo de execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do store compartilhado
de projetos. Localizações desconhecidas mostram um estado de carregamento; leituras com
falha explicam o erro e oferecem Retry. A página nunca trata metadados de stack indisponíveis
como prova de que não existem stacks remotas. A barra de status controla a atualização contínua,
e leitores concorrentes compartilham uma única requisição.

O inventário mostra status observado, imagem, saúde, portas publicadas e escopo.
**Not reported** não comprova saúde, e **Not ready** inspeciona a sonda nativa mais
recente do contêiner (`probeIssue`) independentemente da saúde agregada do Docker.
Abra **Check space** para inspecionar margens de volume do host, limites de gravação
do MinIO (com proteções contra snapshots expirados para que estimativas obsoletas não
possam ser reutilizadas) e reservas ativas ou pausadas de lotes de armazenamento.
Inspecione logs a partir de uma linha. Iniciar, parar, remover e carregar logs vinculam
cada mutação ao ID exato do Docker do contêiner revisado (`expectedContainerId`), mostram
o progresso no contêiner afetado, reconciliam respostas não confirmadas entre atualizações
e evitam ações duplicadas concorrentes para que um clique obsoleto não atue sobre um
contêiner recriado. Após uma requisição de ciclo de vida, o Console atualiza o inventário
observado antes de habilitar outra ação. Um timeout ou uma desconexão de RPC significa
que a confirmação não está disponível: a operação pode já ter sido concluída. O Console
mostra essa incerteza e nunca reexecuta a mutação automaticamente. Se a atualização também
falhar, a tabela mantém o último inventário com um erro de leitura separado; inspecione o
estado atual antes de tentar novamente. Outras falhas preservam o motivo relatado. Ações
de ciclo de vida continuam obedecendo às funções e à propriedade. Um indicador **Read only**
explica restrições de cluster ou da plataforma; coloque-o em foco para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no espaço de trabalho do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou uma stack para refinar a tabela. Uma stack registrada com proprietário conhecido possui um link para a stack desse projeto. Abra **Stacks** para inspecionar o estado atual, **Releases** para selecionar um build ou **Auditoria** para acessar o histórico completo de eventos.

A tabela padrão exibe a inicialização registrada mais recente por stack, incluindo sua origem, ator e release quando registrados. Ela não comprova o que está em execução no momento. A tabela separada de aplicativos legados preserva registros mais antigos, cujos rótulos de versão solicitados e status de sucesso não estabeleciam uma implantação de artefato. Seu antigo caminho de mutação está desabilitado tanto no RPC quanto no Console; use o fluxo de trabalho de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência acompanham o projeto e a stack selecionados, incluindo configurações importadas. Cada linha exibe o nó, o aplicativo, a última fase e a mensagem de diagnóstico. **Detalhes da transferência** expõe o ID da operação, o horário da observação e qualquer ID de release. Uma observação desatualizada ou interrompida indica que a conclusão é desconhecida. Controladores mais antigos podem retornar observações sem atribuição, que ficam em uma lista expansível separada. A página solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os espaços de trabalho. Quando a barra de status exibir uma contagem de disparos, selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também funciona a partir de um espaço de trabalho de projeto. O link na barra de status exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações na área de trabalho e sonoras usam a permissão de leitura de alertas ativos. A primeira leitura bem-sucedida registra o que já está disparado. Alertas subsequentes com severidade igual ou superior à selecionada em **Configurações** podem notificar você a partir de qualquer página, inclusive em uma aba em segundo plano. Revogar o acesso ou encerrar a sessão descarta leituras pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas ativos.

A lista de alertas ativos exibe até os 100 alertas disparados mais recentes, com severidade, mensagem e horário do disparo. Um alerta reconhecido permanece na lista até ser resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção informa que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem, cada um, a permissão correspondente; atualizações e exclusões de regras enviam um `expectedRevision` otimista para que edições simultâneas falhem de forma limpa em vez de se sobrescreverem silenciosamente.

Uma gaveta unificada de **Notificações** (construída com o `NotificationCenter` do Prism) combina notificações de alerta e de fluxo em um único feed e sincroniza confirmações de leitura privadas por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`. As caixas de diálogo de revisão usam o `ReviewDialog` do Prism para que títulos e ações de confirmação permaneçam visíveis durante a rolagem de inventários extensos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O espaço de trabalho selecionado filtra as definições pelos seus destinos atuais e as execuções pelos destinos gravados na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução ao lado do escopo de destino. Uma definição com destinos em várias stacks aparece em cada espaço de trabalho correspondente. Um recibo legado que contém apenas um projeto aparece em **Todas as stacks** para esse projeto. Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o destino ou **Continuar etapas restantes** para retomar o trabalho revisado.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos no escopo do sistema, alimentado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de log abre e carrega diretamente os traces correspondentes em uma única consulta, preservando o contexto de navegação. As RPCs de lista e de mapa de serviços são executadas em paralelo via `Promise.allSettled` com atualização automática a cada 15 segundos (além de atualização manual pelo botão da barra de ferramentas ou pela tecla `R`), de modo que uma falha em um endpoint exibe um aviso sem deixar a outra visualização em branco.

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados por meio de `AdminDataTable`) por **Serviço**, **Operação** e **Duração mín. (ms)**, ou redefina todos os filtros com um clique. Expandir uma linha de trace abre sua hierarquia **SpanWaterfall**, exibindo o serviço, a operação, a barra de linha do tempo relativa, a duração e o indicador de status `ok` / `error` de cada span. Ao lado da lista, **Mapa de serviços** tabula a contagem de chamadas de origem para destino, a latência média e o percentual de erros (destacado quando a taxa de erro ultrapassa 5%).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, nome do host e carimbo de data/hora do último contato.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos — alimentada por `getUptimeBar`).
- O horário da última verificação de integridade registrada é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Se a leitura do histórico estiver indisponível, a última evidência é mantida e um aviso é exibido.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover e editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH inserido e bloqueia **Salvar** até que uma chave listada ou senha seja explicitamente selecionada para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó preserva suas credenciais armazenadas. Substituir uma chave criptografada exige informar uma nova frase-senha ou marcar explicitamente a opção para remover a frase-senha armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase-senha.
- **Diagnosticar** informa a participação no cluster, os aplicativos do nó em estado não íntegro (expirando verificações de prontidão desatualizadas em vez de apresentar aprovações antigas como atuais) e as operações de destinatário anunciadas por esse backend; os filtros de nós não íntegros mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações gerenciadas de backend**, um administrador escolhe o build e a ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado correspondente para cada servidor. A preparação retorna um link imediatamente e exibe o progresso da qualificação. Revise o candidato, o proprietário e o destino de reversão de cada servidor antes de escolher **Aplicar plano revisado**. Visualizadores podem reabrir o recibo para ver o que foi concluído e onde a execução parou. Consulte [transferência da frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para preparação de artefatos, comandos da CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo do sistema) para inspecionar a cobertura de backups, os registros de arquivo e os recibos de operação sem executar mutações. A página exige pelo menos uma das permissões `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Tanto **Backups** (`/backups?tab=archives|operations`) quanto **Configurações** (`/settings?tab=sessions|security|notifications`) oferecem suporte a URLs `?tab=` marcáveis nos favoritos, histórico de Voltar/Avançar do navegador e fallback sensível a permissões; **Configurações** carrega as sessões ativas sob demanda. Cada aba é carregada de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores se uma leitura falhar:

- **Cobertura** (`getBackupStatus`): avisos de pausa na admissão ou de operações não confirmadas, agendamentos configurados (próxima execução, resultado da última execução, falhas e contagens de itens ignorados e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e o escopo do corpo do objeto.
- **Operações** (`listOperations`): recibos de backup/restauração pendentes e revisados, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivo e nomes de agendamento exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos no escopo do sistema, atualizado a cada 15 segundos enquanto a aba está visível e espelhado pelo seletor de espaço de trabalho no cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, a contagem de stacks ativas em relação ao total registrado (separando fontes de configuração principais e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o espaço de trabalho desse projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados do projeto mudam simultaneamente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura inicial de um projeto revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente contendo uma configuração do Omnitron (após pré-visualização com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório registrado e lista as configurações de stack anexadas.
- **Remover registro** (`removeProject`) — remove o registro do projeto sem excluir arquivos nem recursos retidos em disco, exibindo os motivos de bloqueio (incluindo `runningStacks > 0`) quando a remoção for bloqueada.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na malha quando sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que a reportou, o horário da coleta e a duração. **Ao vivo** faz polling a cada cinco segundos enquanto a aba está visível. Pause-o para comparar números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o próprio snapshot pela malha autenticada. Ambas as pontas devem suportar essa leitura. Se um nó mais antigo recusar a credencial da malha, a página indica o nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó pode responder apenas pelo próprio host.

Carga de CPU, memória comprometida, o ponto de montagem mais cheio e a vazão de rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, memória do processo, o build reportado e carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em pares atualizados, a taxa agrega as interfaces externas ativas assim que há amostras disponíveis. Pares mais antigos reportam seu escopo original de amostragem de rede.

Um snapshot parcial nomeia cada coletor ausente e o respectivo motivo. Um par indisponível mantém sua última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto adiantado em mais de 15 segundos é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas ativos. Defina o título, a largura e, opcionalmente, o nome exato da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou depois (incluindo movimentos diretos pelo teclado com proteção contra conflitos em edições concorrentes de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cards são reorganizados em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas que o originam. Gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma requisição de alerta que falhou não pode se transformar em uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console de destino.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e as preferências de alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição, função, ID do usuário) ao lado do card **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha por autoatendimento, validada no cliente com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`, marca a sessão `current`, revoga sessões individuais que não sejam a atual via `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando mais de uma outra sessão está ativa.
- **Notificações** — opções locais do navegador (`localStorage`) para notificações na área de trabalho (solicitando a permissão `Notification` do navegador ao ativar), alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu **Conta** no cabeçalho, em vez de em uma aba separada de Configurações.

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

O token de acesso é armazenado em `sessionStorage` sob a chave `omnitron_token` (via `SessionTokenStorage` do Prism). O logout o remove e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo no transporte. Os IDs de sessão continuam sendo credenciais portadoras (bearer); o encerramento de sessão autenticado verifica adicionalmente a titularidade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC e das regras de autorização ativos. Não há uma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura correspondente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` do projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer permissão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultos quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as permissões de método da conta atual; controles de conta de administrador exigem suas próprias permissões |
| Espaço de trabalho SSH | Somente administrador, com verificações ao vivo de sessão e titularidade em cada operação |
| Configurações | Preferências da conta/sessão atual e alteração de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação somente de guarda do Prism. Uma verificação ausente ou que falhou não concede nada. O daemon impõe as regras de forma independente em cada requisição. Consulte [Acesso ao Console](./access.md) para limites e pontos de extensão.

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

Os canais são validados em relação a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'` etc. — nomes desconhecidos retornam `400 Bad Request`), e `unsubscribe()` não recebe argumentos porque libera a assinatura do par chamador. O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/` (distinguindo quedas ambíguas de transporte de falhas confirmadas com `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Eventos por push usam o transporte WebSocket em `/ws`. O navegador autentica seu par Netron e assina por meio de `OmnitronEvents`.

A aplicação web faz a assinatura por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta o store compartilhado de tempo real. A barra de status mantém uma assinatura durante todo o uso autenticado do Console, inclusive na entrada direta em Acesso, Arquivos ou Terminal. As assinaturas das páginas compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a assinatura de eventos foram concluídas com sucesso. **Polling** significa que o push está indisponível e um polling limitado fornece as atualizações. Liberar o último consumidor redefine o estado da conexão imediatamente; uma página conectada anteriormente não pode deixar um indicador Ao vivo obsoleto para trás. O logout e as sessões revogadas encerram suas assinaturas. Essas regras se aplicam a todas as funções autorizadas.

## Modos de build e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento do Vite faz proxy para o daemon (consulte `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket do Netron no daemon em `:9802`. O daemon já deve estar em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente na porta `9810`, fora do intervalo `9800`–`9803`. Antes ele solicitava a `9802` — a porta WebSocket do daemon —, portanto não conseguia iniciar enquanto o daemon com o qual precisa se comunicar estava em execução, e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta que você usa no build de produção — a migração `001_initial_schema` semeia um único usuário `admin` com senha `admin` na primeira inicialização do daemon, e a senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial continuar em uso. Um master recusa o registro público em TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Build de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O pacote compilado é gerado em `webapp/dist/`. Ele **não** é servido diretamente pelo daemon — `omnitron webapp start` inicia um contêiner `omnitron-nginx` que monta `dist/`, serve os arquivos em `:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon (`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação enquanto o Console está servindo tráfego, use o [build isolado](#publishing-console-updates) a partir da raiz do repositório Omni. O diretório de saída deve ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC. `OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master; copiar ativos do navegador não pode ativá-los. Planeje a reinicialização do daemon considerando as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e então troque os ativos servidos. Mantenha o frontend anterior disponível para reversão.

Antes da reinicialização, registre o status de cada aplicação e o estado dos processos filhos, não apenas a contagem agregada online. Verifique se os executáveis nativos ainda existem, se o grafo de dependências instalado resolve a instância pretendida do Titan e se as verificações de runtime imutável passam. Processos de longa duração podem permanecer saudáveis depois que suas dependências em disco se tornaram incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do banco de dados, lockfiles e os artefatos reais de dependência. Uma revisão de código-fonte ou um manifesto de hashes por si só não consegue reconstruir um runtime vinculado ao desenvolvimento que não foi arquivado. Não substitua o hash de integridade antigo de um experimento para admitir novas dependências; registre uma continuação distinta e retenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`, compare cada processo que estava em execução anteriormente com a linha de base e verifique a saúde das aplicações além do status dos processos. Teste as visualizações de administrador, operador e visualizador, a revogação de sessão e uma conexão SSH verificada de forma independente. Verifique se as alterações de confiança e os eventos de ciclo de vida do terminal aparecem em Auditoria. Remova contas de teste temporárias e feche shells de teste após a verificação.

### Abrir a aplicação web {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o pacote (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo os arquivos estáticos e o gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre a aplicação web em execução no navegador do sistema (inicia primeiro se estiver parada) |

Todos os comandos de ciclo de vida do Console suportam `--json`, retornando um único resultado estruturado e sem texto de progresso. Uma etapa subsequente que falhe após uma inicialização bem-sucedida é reportada como `outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente. Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner; consulte [Saída da CLI e resultados do ciclo de vida](./cli.md#webapp-console-ui).

## Seletor de projeto {#project-switcher}

O cabeçalho exibe o espaço de trabalho nomeado pela URL atual. Use o menu de espaço de trabalho para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído sem entradas exibe um estado vazio. Uma falha na leitura inicial exibe o erro correspondente e uma ação para tentar novamente. Quando uma atualização falha após um sucesso anterior, as páginas que mantêm a última observação a rotulam como desatualizada. A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta atrasada da visualização anterior não pode preenchê-la novamente. Verifique o espaço de trabalho atual e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Code-splitting** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em um intervalo e a store em tempo real compartilhada do `zustand` aplica os eventos enviados por push; não há camada de cache TanStack/React Query. `usePolledResource` e `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando as referências de callback somente após renderizações confirmadas) para que o `<Suspense>` do React desconecte temporizadores e pause leituras em segundo plano enquanto uma visualização estiver suspensa ou oculta, e os leitores de inventário montados permaneçam disponíveis durante polls na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota carregada sob demanda em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões de RPC exigidas e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rota leem a mesma definição. Use o construtor compartilhado de URL de espaço de trabalho para links de recursos.
3. Faça leituras pelo serviço tipado do Netron em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste a entrada direta, as trocas de espaço de trabalho e o papel com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação; para segredos reais, o `OmnitronSecrets` do daemon é o lugar certo.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents` já emite a mudança, use-o — isso evita muitas idas e voltas de RPC no daemon.
- **Ignorar o `AuthGuard`.** Toda rota protegida deve ficar dentro do wrapper `<AuthGuard>`; verificações avulsas de autenticação por página acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço tipados de `src/netron/client.ts` — eles enviam o token bearer e fornecem tipagem de ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e papéis {#ssh-and-role-administration}

A [Área de trabalho SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ela é carregada sob demanda e permanece montada durante a navegação após o primeiro uso.

[Acesso](./access.md) mostra a política do daemon em execução para todo papel humano. Administradores podem criar contas, alterar papéis e revogar sessões. Alterações de conta e suas linhas de auditoria são confirmadas em conjunto; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um título de nível um oculto e o título da aba do navegador preservam o nome da página para acessibilidade. Os itens pais da trilha usam roteamento no lado do cliente, portanto navegar entre seções preserva os espaços de trabalho montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cards e subseções.

O item ativo da barra lateral identifica a seção proprietária do recurso aberto. Os breadcrumbs pais levam a inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com seu espaço de trabalho e filtro originais.

A estrutura da aplicação ocupa a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto as páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia gerenciam sua própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a saúde da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Ações disparadas pelo usuário respondem imediatamente no ponto de ação. O `OperationStatus` compartilhado do Console exibe o nome da operação, o contexto relevante e o tempo de espera decorrido; botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o status informa explicitamente que ainda aguarda confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem um anúncio falado a cada segundo; preferências de movimento reduzido são respeitadas.

Conexão e encerramento de SSH, abertura e salvamento de arquivos, controles de transferência, alterações de contas e papéis, importações de stacks, leituras/planos/alterações de topologia, salvamentos de definições de automação, limpeza de releases e atualização manual de nós usam esse feedback. Erros permanecem na caixa de diálogo ou no espaço de trabalho onde a operação foi solicitada. Mutações não são repetidas automaticamente. Um timeout de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. Transferências mantêm o progresso de bytes/arquivos vindo do daemon; um upload aguardando publicação não implica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: resposta imediata, um estado de espera fidedigno, um resultado confirmado ou uma falha acionável e detalhes sob demanda. Mantenha o feedback principal ao lado do controle iniciador; evite banners e caixas de diálogo duplicados. Conclusão desconhecida é um estado distinto, nunca sucesso nem uma porcentagem fabricada. Foco de teclado e anúncios de status acessíveis fazem parte da ação, não um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o Console. Em HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner nem uma string de erro em inglês constituem um contrato de automação.

### Lendo um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido continua a linha selecionada em uma única superfície, com um destaque estreito de nível e contexto alinhado separado por divisores finos. Mensagens de várias linhas preservam quebras de linha e tokens longos quebram dentro da viewport. Em janelas estreitas, a mensagem desce para baixo do horário, da aplicação e do nível, e os campos de metadados se empilham.

Pressionar **Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Campos da aplicação, horários de evento e de captura, fluxo de origem, trace e rótulos permanecem legíveis sem abrir um card JSON. **Evento bruto** expõe o registro original completo, incluindo sequência de captura e metadados de recebimento. **Copiar JSON** copia esse registro e informa falhas da área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism mantêm a rolagem horizontal dentro de `TableViewport`. Foque uma região de tabela nomeada para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação fica fora das linhas roláveis e se reorganiza quando o contêiner é estreito. `maxHeight` restringe as linhas, não a paginação. O Console define uma largura mínima legível para tabelas operacionais largas em vez de comprimir suas colunas na janela.

Auditoria é um histórico exclusivo para administradores das ações do plano de controle entre projetos; o seletor de espaço de trabalho não a restringe. Os filtros de recurso, ação e ator são explícitos. Cada linha exibe carimbo de data/hora compacto, ação, resultado e ator. Expanda-a com um clique, Enter ou Espaço para ler horário exato, recurso, origem e detalhes estruturados pelo mesmo renderizador de campos dos logs de aplicação. Escape recolhe os detalhes. Identificadores longos quebram dentro da linha.

Os selos de ator preservam a distinção entre **Cliente local** (`omnitron-local`, CLI ou MCP admitidos pelo socket Unix privado), **Sistema** (ação do próprio daemon), **Serviço** (outra entidade principal do plano de controle) e **Usuário** (uma conta do Console). A identidade completa armazenada permanece disponível nos detalhes; um selo não inventa um nome de usuário nem mescla entidades principais distintas.

**Carregar mais antigos** congela a página visível e segue o ID da último registro. O servidor ordena empates de carimbo de data/hora por ID e compara esses valores dentro do PostgreSQL, para que a menor precisão de tempo do JavaScript não pule registros. **Retomar** ou **Atualizar** volta para a página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e saudável. Detalhes estruturados têm tamanho limitado e credenciais são ocultadas tanto na escrita quanto na leitura, incluindo arrays aninhados de registros antigos. Marcadores históricos `[object]` não conseguem recuperar informações que nunca foram armazenadas.

Acesso usa um menu compacto de ações da conta, uma referência de papéis recolhível e uma busca de permissões que pode ser limpa com um estado explícito para quando não houver correspondências. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. Caixas de diálogo preenchem viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram linha, pares de formulário se empilham em janelas pequenas e ações secundárias da conta devolvem o foco do teclado ao seu gatilho quando fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu ou formulário não a executa.

A seleção de espaço de trabalho usa o mesmo menu MUI e espaçamento do Prism que ações de linha, controles Select e menus de contexto. Grupos de menu têm espaçamento simétrico nos divisores, e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta movem entre os itens; Home/End chegam às extremidades. **Adicionar projeto** abre o formulário de registro existente e só é oferecido com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto os testes em `test/webapp` quanto os testes em `webapp/src` próximos ao código, usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para o `PrismProvider`. O tema fornece as superfícies clara e escura, a geometria dos componentes e os estados de interação.

## Espaço de trabalho de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar uma definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Fluxos** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no espaço de trabalho selecionado. [Crie um fluxo de eventos](./flows.md)

O **Agent Studio** conecta um operador a uma equipe por meio de conectores locais de assinatura. No espaço de trabalho do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um espaço de trabalho de projeto, a conversa pertence a esse projeto e pode ser limitada a uma única stack. Rascunhos, anexos e envios pendentes permanecem isolados em sua conversa original, e IDs duplicados de destino de consulta são rejeitados. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o watch usa a última configuração de inicialização ou recarga aceita pelo daemon, incluindo uma configuração selecionada a partir de um projeto registrado. Isso não redescobre uma configuração não relacionada a partir do diretório de trabalho do chamador. Os watchers de build para aplicativos registrados aparecem no mesmo status de watch que os watchers clássicos de arquivos.

As leituras de definição, os builds iniciais e os rebuilds de watch resolvem os rótulos de origem e os diagnósticos do compilador em relação à entrada de origem. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte de pacotes do workspace é compilado sob a mesma política de resolução; pacotes instalados mantêm sua identidade de dependência em tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes em abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado somente quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um alternador A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um diretório expõe modos explícitos de arquivo (archive) e de empacotamento e restauração, com formatos sondados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de transmissão exportados por `@omnitron-dev/omnitron/dto/services`. A cobertura de backups, as consultas de auditoria, a integridade dos nós, o progresso de rollout e o progresso de build de releases são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. As exportações existentes de tipos de serviço permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega implementações do daemon, de banco de dados ou de serviços, e um teste de regressão do grafo do compilador garante essa fronteira.

## Publicação de atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build` executa a verificação de tipos e faz o build em um diretório temporário antes de publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca permite que o Vite esvazie o diretório que o nginx está servindo.

Os recursos com hash são admitidos antes que o novo HTML seja substituído atomicamente, enquanto o diretório montado permanece no lugar. URLs existentes não podem ter seus bytes alterados. O publicador retém pelo menos três gerações e um período de carência de sete dias; a limpeza remove apenas arquivos listados em seu registro de publicação cujos bytes permaneçam inalterados. Ele nunca remove arquivos não relacionados. O registro de publicação e uma trava exclusiva de gravação ficam ao lado de `dist`, fora da raiz web. Um publicador interrompido à força deixa uma trava com seu PID para inspeção; verifique se o processo parou antes de removê-la.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem `webapp/dist/index.html`. Inclua o Console pré-compilado completo antes de congelar; um pacote intencionalmente headless omite `webapp` por completo. Nunca altere um runtime selado para adicionar recursos ausentes: prepare um artefato completo, verifique-o, depois ative-o por meio do fluxo de trabalho de [handoff de backend](./backend-handoff.md) e reconcilie o contêiner do Console com `omnitron webapp start`.

Somente respostas bem-sucedidas de recursos são armazenadas em cache: URLs com hash de conteúdo são imutáveis; recursos sem hash exigem revalidação após uma hora. Respostas com falha, incluindo chunks ausentes (404), usam `Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente mantenha um navegador em uma rota com falha após a recuperação. Navegadores que armazenaram em cache esse tipo de falha em versões anteriores podem exigir um recarregamento forçado.

Uma aba aberta mantém seu build carregado. O Console compara seu ID de build com a versão em `/console-version.json` usando o [monitor de atualizações do Prism](../frontend/prism/components.md#update-notices). Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build diferente.
- **Esta página não pôde ser carregada.** Um recurso falhou ao carregar. Verifique a conexão antes de presumir que há um novo build disponível.

Uma rota com falha mantém editores e terminais abertos montados. Salve seu rascunho e verifique qualquer operação pendente antes de escolher **Recarregar**. A proteção contra alterações não salvas do editor de arquivos também se aplica a um recarregamento explícito. O Console não atualiza a página automaticamente nem repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir` com um novo destino para verificar, empacotar e carimbar um candidato. Para publicar a partir de um checkout revisado, execute o comando a seguir. Ele executa o build novamente e atualiza o `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado, a trava e os recursos anteriores para recuperação. Uma atualização somente do Console não reinicia o daemon, os aplicativos nem os workers de experimento. Atualizar código de backend continua sendo uma [operação de manutenção do daemon](./daemon.md#updating-a-source-runtime) separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os renderizadores de linha/área e barra, legendas, interação por teclado, barra de ferramentas, exportações e anotações. Outros consumidores do Prism mantêm o mecanismo padrão. Adicione novas importações de gráficos em `src/charts.ts` do Console ao introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam a ordem de inicialização do código-fonte; teste o aplicativo compilado em um navegador após alterar as regras de divisão em chunks, não apenas com um código de saída bem-sucedido do bundler.

A suíte de regressão do publicador inclui substituição de HTML interrompida, recursos existentes de abas abertas, conflitos de URL imutável e retenção limitada. Execute-a com `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos de nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura antes de existirem recibos duráveis. Expanda **Histórico antes dos recibos · cobertura e lacunas** para ver cada intervalo de origem auditado, linhas verificadas/esperadas, registros existentes e restaurados, horário de verificação, precisão retida e histórico anterior indisponível. Isso usa as mesmas evidências que `omnitron node check`; veja o [procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, o painel expansível mostra sua explicação, o horário de verificação e a fonte de prova separada. A auditoria original permanece disponível; nenhum aviso não resolvido é removido por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs em tempo real e histórico completo {#live-log-tail-and-complete-history}

O cartão do aplicativo começa com até 200 entradas de log. Com um cursor, o acompanhamento em tempo real consulta em intervalos de dois segundos com uma janela limitada de até 50 eventos correspondentes por consulta e retém até 2.000 linhas no navegador. Uma janela cheia é marcada explicitamente: uma rajada pode exceder o que o acompanhamento exibe. Use um intervalo de tempo histórico e paginação para o registro completo retido no banco de dados, incluindo eventos atrasados com timestamps de origem anteriores. Os indicadores de captura/journal e de confirmação do banco de dados descrevem o armazenamento durável independentemente dessa exibição limitada. Um indicador de ingestão saudável não afirma que todas as linhas armazenadas estejam atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado de implantação** em Releases e nos detalhes da stack combina o inventário existente do projeto com o histórico de implantações. Ela mostra a contagem real de aplicativos em execução/configurados de cada stack e a acessibilidade dos nós. A última implantação registrada é datada e vinculada separadamente. A contagem de artefatos armazenados do controlador usa o filtro de projeto selecionado. Compilar um artefato não inicia uma stack. Administradores podem abrir **Releases → Limpar** para pré-visualizar a limpeza com escopo de projeto ou de todo o sistema (protegendo seleções de stacks ativas) e confirmar a exclusão com o digest SHA-256 `review` revisado da pré-visualização.

**Histórico: test** é um rótulo histórico neutro. **Git: sem branch remoto** descreve uma observação do controle de versão feita no momento do build, não uma implantação local. Processos que não atestam seu release atual exibem **Release atual não informado**. Leituras com falha e nós inacessíveis permanecem como desconhecidos. As atualizações de inventário reutilizam o armazenamento compartilhado do workspace; trocar de projeto descarta respostas atrasadas do workspace antigo.

Recibos de inicialização verificados aparecem separadamente do histórico de implantações, com cobertura por nó e motivos concretos para evidências ausentes ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação explícita somente leitura com os archives retidos. A ação mostra o progresso e mantém seu resultado com timestamp separado da identidade de inicialização: arquivos instalados modificados, releases base ambíguos e backends de nó sem suporte não se tornam um release em execução verificado. Pontos de entrada correspondentes são rotulados como verificações parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione `--inspect-installed` para a mesma comparação sob demanda em disco. Veja [Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running) para os limites das evidências, JSON e códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície de operação pelo terminal
- [Referência de serviços](./services-reference.md) — cada RPC que o webapp consome
- [Arquitetura](./architecture.md) — onde o webapp se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC `@omnitron-dev/prism/netron` usado pelo webapp, além de componentes selecionados de interface (a maior parte da interface é MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC subjacente de navegador sobre o qual o cliente netron do Prism é construído
