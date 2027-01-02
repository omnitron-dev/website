---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura na CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique sua instância e geração. **Ele consegue atender ao tráfego?** Inspecione as
verificações de prontidão da aplicação e a observação mais recente delas.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário caso ele esteja parado.
Use o comando de status para uma verificação somente leitura.

Este guia segue o [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Ele usa os mesmos serviços Netron RPC que a CLI. O workspace selecionado
e suas permissões determinam quais dados e ações estão disponíveis.

## Ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma versão de prévia do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Visão geral**, compare **Processo** e **Saúde**
   para `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Visão geral**. Quatro de cinco verificações passam. A fila de indexação
   relata 42 documentos aguardando, sendo que o mais antigo entrou na fila há 35 segundos.
3. Abra **Métricas**. Três requisições retornaram 5xx desde que o processo
   foi iniciado. O bloco de latência cobre 60 segundos e os gráficos exibem cinco
   minutos. Você não consegue determinar quando os erros ocorreram apenas a partir desse total.
4. Use **Ver logs** na visão geral da aplicação para inspecionar o intervalo
   próximo ao aviso. Verifique se a fila está sendo
   drenada antes de considerar um reinício. A contagem sozinha não diz
   se a indexação travou.

Para uma segunda visão da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um dos nomes diferir do seu alvo
atual, troque de workspace primeiro.

### Qual execução estou lendo? {#which-launch}

No cartão da aplicação local, leia **Runtime → Geração** junto com o
identificador do controlador e o ID do processo. Uma aplicação pode manter seu nome entre
reinícios. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura cobre | O que fazer em seguida |
| --- | --- | --- |
| **Visão geral** | O estado do processo e a prontidão são separados. Um relatório de uma geração diferente não pode verificar esta execução. | Leia avisos e falhas primeiro. Se o relatório expirou ou a atualização falhou, verifique o carimbo de data/hora antes de confiar em resultados anteriores. |
| **Logs** | O acompanhamento segue o identificador da aplicação local. Ele pode abranger múltiplas execuções. | Compare os horários com o momento da execução. Use **Pausar** para ler uma janela estável e **Atualizar logs** para buscar uma vez. |
| **Métricas** | O agregado corresponde ao identificador local. O histórico de CPU e memória exige uma permissão separada. | Escolha **Histórico** e depois **Dados** para ver os valores mais recentes, médios e de pico. Um traço indica ausência de amostra atual. Um zero indica um zero medido. |

**Ver logs** move o foco para a aba Logs. Adicione aos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Trocar de painel interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projetos** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topologia** estão disponíveis em ambos os workspaces e exibem o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. A partir da **Visão geral** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Aplicações** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de origem.

Escolha **Todas as stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm endereço próprio, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o destino inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho exibe apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Controles horizontais de cartões e linhas colocam a remoção na extremidade inicial, com espaçamento
extra antes dos comandos comuns. Rodapés de cartão mantêm esses comandos comuns
agrupados na extremidade final, e os grupos quebram linha em telas estreitas. Controles apenas com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de overflow usam o componente compartilhado `RowActions`: comandos comuns primeiro e
comandos destrutivos por último, atrás de um separador. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de função, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos é independente do
cursor. A paleta de comandos usa a mesma navegação autorizada que a barra lateral.
Os comandos de teclado acionam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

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
| Lista de arquivos | Shift+Cima/Baixo, Espaço, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Esquerda/Direita, Alt+Esquerda/Direita | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs exibidos mais recentes |
| Topologia | 0, 1 | Ajustar o grafo à tela, restaurar escala legível |

Entrar em um painel de arquivos com Tab a partir da barra lateral, F6 ou foco programático leva à
lista de arquivos, assim como selecionar uma linha com o ponteiro. Tab então alterna entre A e B.
Escape entra nas ferramentas do painel, onde a navegação normal por Tab fica disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e documento desse diálogo, nunca controles em segundo plano. Os demais atalhos e a entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de tecla já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace de Arquivos ou SSH retido e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões relevantes. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas apenas enquanto visíveis.
Evite instalar outro listener global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e verifique novamente as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processos/contêineres com relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de infraestrutura,
precedência de ambiente e referências de cofre da stack que o construtor de execução.
Diagnósticos somente leitura usam metadados de bootstrap capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando nenhuma declaração capturada está disponível,
as dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
Ele extrai endpoints de banco de dados, Redis, S3 e serviços declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem links de
cada consumidor; endpoints externos são nós separados com status **configurado / desconhecido**
até que haja evidência independente em tempo de execução.
Um endpoint local de loopback pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas permanecem como
endpoints configurados. A visualização do sistema limita os avisos de cobertura específicos de aplicação às
aplicações exibidas, enquanto as visualizações de projeto mantêm a cobertura da respectiva stack.

Selecione um nó e abra **Conexões** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; links de propriedade indicam **Provisionado para**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Userinfo, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e contêineres deste daemon com observações de
stacks remotas entre projetos; um workspace de projeto restringe esse inventário. Isso não é uma captura de pacotes: conexões
arbitrárias criadas apenas dentro do código da aplicação não são inferidas, e a configuração atual
pode diferir de um processo que ainda não foi reiniciado. Um contêiner verde
confirma a saúde relatada por ele, não a conexão de cada consumidor com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As faixas de consumidor/provedor deixam espaço para os links e se reorganizam em uma coluna em telas
estreitas. Selecionar um nó destaca suas conexões; o inspetor também fornece
uma representação textual. O plano de controle aparece uma única vez como o workspace do sistema,
não como um projeto de aplicação vazio. A identidade do pacote o distingue de uma aplicação
de usuário que porventura se chame `omnitron`.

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
| Estado | stores `zustand` em `src/stores/` |
| Divisão de código | `React.lazy()` por página; xterm carrega com SSH; componentes do Prism usam subcaminhos explícitos |

## Estrutura de arquivos {#filesystem-layout}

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
  - `pages/` — seções do Console carregadas sob demanda (lazy-loaded)
  - `components/` — blocos de construção compartilhados de UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para módulos nativos do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco
grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**,
**Infraestrutura** e **Administração**). O cabeçalho oferece um acionador rotulado
**Comandos** (`Ctrl/Cmd+K`) e um menu **Conta** mostrando seu nome de usuário e
função, opções explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**),
**Atalhos de teclado** e **Sair**. O daemon verifica cada leitura ou ação quando o
Console a chama. Após o login, abra um recurso pelo seu espaço de trabalho e nome
público. Endereços inválidos ou não autorizados exibem um aviso de indisponibilidade
com um link direto para a primeira página inicial acessível, sem reexecutar consultas
negadas; favoritos salvos validam permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação de proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicações e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Uma aplicação de projeto local abre na seção **Aplicações** do seu projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado na **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página a página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver suas aplicações, incluindo aquelas observadas
em um nó remoto. No espaço de trabalho do sistema, o inventário abrange os processos
deste daemon, agrupados por projeto registrado em linhas recolhíveis **Por projeto**
(mostrando contagens de problemas e totais online por projeto, com um grupo separado
de **Processos não atribuídos**) e uma alternância **Lista** para comparar cada
aplicação lado a lado por uso de recursos. Retornar de uma página de detalhes de
aplicação restaura o espaço de trabalho, a linha, a pesquisa/filtros, o modo de
visualização e os grupos recolhidos.
O resumo conta aplicações online e stacks em execução e totaliza a CPU e a memória
residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Uma aplicação pode estar online enquanto
sua sonda de saúde está falhando. **Saúde desconhecida** significa que o controlador
não tem observações. Falhas confirmadas e aplicações degradadas aparecem primeiro.
Use o campo de pesquisa de aplicações (**Filtrar aplicações**, Escape limpa mantendo
o foco) em conjunto com **Requer atenção** para restringir a tabela. Aplicações
paradas ocultam valores provisórios zerados de CPU, memória, tempo de atividade e
reinicializações; **Distribuição de recursos** abrange apenas aplicações online. Se
a URL selecionar uma stack que não existe mais no projeto, a Visão geral exibe um
aviso com **Ver todas as stacks**. **Métricas** também tem link direto a partir do
espaço de trabalho do sistema. Com o acesso apropriado, um nome local abre essa
aplicação e um nome remoto abre a stack que a reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU
ou memória na seleção. A partir do Console 0.4.13, o título e o ícone de seta (chevron) compartilham um único controle de alternância. Usuários de teclado podem focá-lo com Tab e alternar com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode exceder 100% quando
vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém
as últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário,
o Console mostra o erro e oferece **Tentar novamente**. A consulta periódica é pausada em uma aba oculta.

### Lista e detalhes de aplicações {#apps-list--detail}

Abra **Aplicações** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome da aplicação ou da stack, ou filtre por estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para uma aplicação local, **Visão geral** mostra suas medições de processo, pools de processos declarados, estado de build em watch (**Watch desativado**, **Watch não confirmado**, tentativa de build versus geração aceita e **Última atualização com falha vista aqui** após a recuperação) e verificações de saúde. **Logs** exibe suas entradas de log e filtros de nível, abrindo diretamente para o runtime selecionado e preservando seus filtros de lista anteriores ao retornar. **Métricas** carrega seu histórico quando aberta. Operadores com as permissões correspondentes podem iniciar uma aplicação parada, reiniciar ou parar uma aplicação em execução, ou atualizar as observações. Uma proteção compartilhada de comandos pendentes na aba abrange **Aplicações**, os detalhes da aplicação e **Topologia** (mantendo um bloqueio por identificador (handle) enquanto a operação está em andamento, para que cliques simultâneos em um processo não dupliquem comandos, e exigindo uma nova geração de inicialização — não apenas uma mudança de PID — para confirmar **Reiniciar**); os erros permanecem restritos a esse projeto, stack e identificador. Se um comando atingir o tempo limite ou perder a confirmação RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações de ciclo de vida remotas pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo status de execução,
aplicações online e configuradas, e contagem de nós.

Abra uma stack para inspecionar sua execução. O resumo mostra prontidão, cobertura
(incluindo `X/Y nodes observed` quando o inventário de aplicações é parcial),
saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó
reporta severidade ou um último erro mesmo com uma fila atual) e quaisquer falhas
observadas ou problemas de preservação (`Not ready`). **Execução** lista aplicações
e infraestrutura em conjunto com uma alternância **Detalhes do processo** que mantém
as colunas de PID, tempo de atividade e instância única recolhidas até serem
solicitadas. **Releases e histórico** carrega sob demanda as evidências de
inicialização e os resultados registrados quando aberta e consulta o estado da release
apenas enquanto ativa. **Configuração** mostra a declaração e a política de
infraestrutura. Para um operador com uma alteração permitida, essa aba é
**Configuração e ações**.
Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicações instaladas** aos operadores. A página de detalhes mostra o recibo de cada destino, as aplicações confirmadas e o motivo da falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications).

**Diagnosticar**, em um cartão de stack ou em sua página de detalhes, abre um
relatório de prontidão sob demanda. Ele é separado da ação Iniciar: nunca provisiona
serviços, inicia aplicações, executa comandos de saúde de contêiner nem aplica
migrações. O indicador de progresso aparece imediatamente; os resultados trazem o
horário de observação, motivos individuais e próximas ações. **Requer atenção**
oculta verificações confirmadas. Uma atualização com falha mantém o relatório
anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e
**Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada;
um nome pertencente a outra stack ou uma porta ocupada é um bloqueador. Imagens
ausentes exigem um pull; volumes nomeados ausentes iniciarão vazios. Bind mounts
ausentes bloqueiam a inicialização em vez de serem tratados como um diretório de
configuração vazio utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração
estática atual da aplicação. Declarações ausentes ou alteradas permanecem não
verificadas. Administradores podem usar **Atualizar declarações…**, que importa
explicitamente código confiável do projeto em processos isolados, e em seguida
repetir o diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks
remotas, valida a configuração e o posicionamento, mas deixa explicitamente os
pré-requisitos do host de destino não verificados; nunca usa o Docker desta estação
de trabalho como evidência para um nó remoto. Use o diagnóstico de Nós e
`omnitron infra inspect project/stack` para obter as evidências complementares de RPC
e de serviços do host. Credenciais de banco de dados, esquema, migrações e
inicialização bem-sucedida da aplicação permanecem fora dessa verificação.

As proporções de stacks e aplicações significam **em execução / configuradas** e
**online / implantações configuradas**, respectivamente. Um projeto com uma stack
remota em execução e uma stack local parada exibe `1/2 stacks`, e seis aplicações
declaradas em ambas as stacks exibem `6/12 apps`. Selecionar apenas a stack local
resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicações da mesma
resposta de inventário; respostas atrasadas não podem substituir os contadores de
outro espaço de trabalho. Observações com falha mantêm suas contagens com um
marcador de desatualizado. O menu de espaço de trabalho mostra os totais de stacks
configuradas para projetos inativos em vez de apresentar um status não observado
como ativo em tempo real.

O cartão de release de uma stack local rotula sua escolha durável como **Release
para a próxima inicialização**. Abra **Implantar release…** para verificar uma
release. **Preparar release** verifica seus arquivos antes de uma janela de
manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um
administrador pode escolher **Atualizar declarações…** para essa release e stack. A
caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack**
abre o destino quando seus processos atuais precisam parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado. Para evitar
inicializações duplicadas ou novas tentativas acidentais enquanto uma inicialização
está em andamento, a caixa de diálogo de implantação de release combina uma
referência síncrona de disparo com um marcador `sessionStorage` por aba e por
operador (`omnitron.submitted.*`) e exibe um cronômetro decorrido ao vivo
(`role="timer"` com `aria-live="off"`, anunciando estágios incertos via
`aria-valuetext`). Quando uma inicialização retorna `outcome.state === 'unconfirmed'`,
a caixa de diálogo registra uma `DeploymentObservation` vinculada ao `review.digest`
hexadecimal de 64 caracteres, `nodeId`, `releaseId`, `rollbackRelease`,
`recoveryRunId` e `manifestSha256`, consulta o status da stack a cada 5 segundos e
oferece **Verificar status da inicialização** para conferir a stack em execução sem
reenviar o início. Commits de sondagem de recuperação pós-gravação aceitam OIDs Git
completos em minúsculas (SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres), e tanto
o **Filtro de stack** do cabeçalho quanto os campos de recuperação usam alturas e
espaçamentos escalados em `rem` para que os rótulos não fiquem cortados com o texto
do navegador em 200%. **Usar árvore de trabalho…** aparece em stacks locais paradas
que permitem inicializações a partir do código-fonte. Ela inicia a stack a partir de
seu diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, habilite **Manter infraestrutura** para parar apenas as
aplicações. A confirmação passa a ser **Parar aplicações**, e o inventário rotula
os recursos mantidos como **Contêineres mantidos**. Com a opção desativada, **Parar
stack** remove os **Contêineres a remover** listados após o encerramento das
aplicações. Alternar os modos descarta a revisão anterior e obtém um novo digest; a
confirmação permanece desabilitada enquanto a revisão substituta está carregando,
incompleta ou não é suportada pelo controlador. Um visualizador pode inspecionar o
mesmo inventário, mas não pode executar nenhum dos dois tipos de parada. Contêineres
mantidos permanecem visíveis no diagnóstico de execução mesmo quando o status da
aplicação é **Parado**. Nenhum dos modos limpa a release selecionada, e ambos
desabilitam a retomada automática de aplicações até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual da aplicação
e qualquer evidência de release do proprietário descrevem a execução real. Um
registro de transferência ou apenas um ID selecionado não podem comprovar que todo
processo em execução carregou essa release. Consulte
[Fixar uma stack local](./releases.md#pin-a-local-stack) para os limites da CLI e de
recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs locais e replicados das aplicações. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; ao escolher **Todos os Apps**, esse filtro de aplicação
é removido.

**Nós → Diagnóstico → Em execução neste nó → Logs** leva tanto a aplicação quanto o
nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto
de produção não está registrado na máquina local. O mesmo diagnóstico exibe o veredito
de saúde e as verificações individuais de cada aplicação, separadamente do status do
processo: um processo online ainda pode ter uma fila de e-mails não saudável.

O Diagnóstico reporta o transporte RPC, a autenticação, a atualidade do heartbeat e a temporização de novas tentativas separadamente do backlog de replicação e das confirmações. Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos exibem contagens separadas de verificados/restaurados; um diário de reconciliação ilegível permanece como um aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnóstico operacional](./diagnostics.md#rpc-connection-and-replication).

O Diagnóstico separa o canal de replicação do relay opcional de telemetria.
Cada nó atualizado expõe sua observação do relay: um controlador pode reportar um
agregador de banco de dados local; um worker reporta explicitamente **não aplicável**
e aponta para a replicação durável. Um endpoint ausente em um backend mais antigo
permanece **indisponível**, assim como erros de autenticação e conectividade. A CLI e
o Console interpretam o mesmo contrato; a ausência de dados nunca se transforma em uma
leitura inventada de estado saudável ou de perda zero.

O modo ao vivo consulta periodicamente `OmnitronLogs.streamLogs`; intervalos de tempo e
páginas mais antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó,
aplicação, nível e rótulo. A paginação do histórico congela os limites `from` e `to`
e relê a linha de limite em cada página; se o histórico mudar sob o cursor, o Console
solicita que você atualize a visualização em vez de pular ou duplicar registros. Limpar
os filtros preserva os parâmetros de URL do projeto e da stack selecionados. A busca por aplicação, nó e mensagem permanece visível. **Filtros** expande rótulos,
níveis, intervalos de tempo e o comando CLI copiável; seu contador exibe os grupos de
filtros avançados ativos mesmo quando recolhido. Recolher esse painel não redefine a
consulta.
As mensagens ocupam uma linha separada em telas estreitas e expandem com Enter, Espaço
ou ponteiro, incluindo registros sem metadados estruturados. As cores do texto e da
severidade seguem o tema claro ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e histórica. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI, como `--level warn`, também inclui severidades mais altas. Expanda uma linha para inspecionar o nó de origem, os metadados estruturados e — quando um `traceId` estiver presente — ir diretamente para esse rastreamento distribuído em **Traces** sem perder seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Os filtros de busca, nível e tempo não são
incluídos nesse comando base; a opção `--grep` da CLI aceita uma expressão regular.
Use **Limpar filtros** para limpar os filtros de log ativos sem perder o espaço de
trabalho selecionado.

Administradores cujo papel inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Redefinir histórico** em **Logs**. A
confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação digitada
(`RESET LOGS` ou `RESET BOTH`) e oferece **Verificar registro de auditoria** caso a
resposta de confirmação seja perdida, de forma equivalente a [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Métricas** usa gráficos do Prism para CPU e memória residente, com janelas de 5
minutos, 15 minutos e 1 hora. Os intervalos (buckets) são médias de 10 segundos, 30
segundos e 1 minuto, respectivamente. Os rótulos de horário usam o fuso horário local
do navegador; os valores em bytes usam unidades binárias (KiB, MiB, GiB). O uso de CPU
não é limitado a 100%.

No espaço de trabalho do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações nas stacks selecionadas, usando o mesmo inventário de **Aplicações**. Os históricos preservam a identidade da métrica, da
aplicação e do nó que reportou. Aliases de stacks remotas são resolvidos a partir das
implantações de stack e do registro de nós; um nome de aplicação coincidente em outra
máquina não é incluído. Os totais por aplicação são o padrão; as linhas de processos
filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou teclado para ocultá-la/exibi-la e compare diretamente fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em telas móveis).
- **Dados** abre uma tabela rolável pelo teclado com o valor mais recente, média, pico,
  contagem de amostras e horário da última amostra. A média e o pico descrevem os
  buckets retornados, não os extremos brutos no nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha têm
  estados diferentes; atualizações que falharem mantêm o gráfico anterior com um aviso
  visível. O diagnóstico de armazenamento também separa a limitação intencional de
  arquivamento sob pressão de disco (`sampledOut`, exibida nos detalhes de status sem
  um aviso) das perdas por estouro de buffer (`droppedSamples`).
- **Ao vivo** controla a consulta periódica de 10 segundos. A atualização manual
  continua disponível. Alterar o escopo ou a janela carrega essa seleção uma vez mesmo
  quando o modo Ao vivo estiver pausado.
- A ingestão de logs abrange explicitamente todo o daemon. O painel opcional
  **Armazenamento de logs** exibe contagens acumuladas para todos os projetos,
  independentemente da janela de tempo selecionada. A varredura desse armazenamento
  ocorre somente enquanto o painel estiver expandido, automaticamente no máximo uma
  vez por minuto.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Redefinir histórico** em **Métricas**
  para visualizar e truncar o histórico de métricas do controlador (`RESET METRICS` ou
  `RESET BOTH` em `ReviewDialog`), com **Verificar registro de auditoria** disponível
  caso a resposta seja desconhecida.

Use o [Construtor de Dashboards](#dashboard-builder) em qualquer espaço de trabalho
para compor painéis. **Métricas** e o **Construtor de Dashboards** compartilham um
único leitor de histórico, portanto alterar o intervalo de tempo não busca novamente o
inventário de processos, as contagens de logs ou o status de armazenamento.

### Topologia {#topology}

A ação **Espaço de trabalho** abre o [editor de destinos](./topology.md): rascunhos
versionados, validação de alocação, o painel **Capacidade de réplicas** (com
**Adicionar réplicas ao rascunho** quando `capacity` é declarada na stack),
evidências de conexão e aceitação revisada; destinos aceitos ficam separados da
configuração de implantação e reinicialização; migrações em tempo de execução não são
executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de
`OmnitronProject.listStacks`, `OmnitronProject.getTopology`,
`OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e
`OmnitronInfra.listContainers`. Ele exibe as máquinas, aplicações, serviços
provisionados e o gateway da stack selecionada. As arestas representam a propriedade e
as dependências declaradas dos serviços, não o tráfego de rede observado. Uma leitura
incompleta é rotulada explicitamente.

O grafo abre em uma escala legível (100% quando um cartão cabe na tela), em vez de
reduzir todas as implantações para caber na janela. Cartões compactos do Prism exibem
nome, estado e leituras principais; listas de processos, identificadores de imagem e a
configuração completa permanecem no inspetor. Grafos de dependência usam raias de consumidor/provedor com um corredor livre de roteamento;
em telas estreitas, eles se tornam uma única coluna. Grafos sem evidências de
dependência usam uma grade compacta. O inspetor Conexões explica a evidência de cada
vínculo.

A barra de ferramentas oferece busca de nós, visualizações em grafo e em lista, zoom,
bloqueio de posição, tela cheia e atualização. **Ajustar grafo** exibe todos os nós.
Clique na porcentagem para retornar a uma escala legível. Arraste a tela para mover a
área visível, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command enquanto
rola para aplicar zoom. Quando a área do grafo tem foco, as teclas de seta deslocam a
visualização, `+` e `-` aplicam zoom, `0` ajusta o grafo e `1` restaura uma
visualização legível.
O minimapa possui uma margem interna ao redor de sua área de visualização e aparece
quando a tela tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de seta.
Segure Shift para movê-lo mais longe. **Bloquear posições dos nós** evita movimentos
acidentais. As posições persistem entre atualizações periódicas e recarregamentos
neste navegador para o projeto e a stack selecionados. **Organizar nós** limpa essas
posições e restaura o layout responsivo. Buscar ou selecionar um nó o traz para o campo
de visão em uma escala legível. Deslocar um cartão altera apenas sua posição no mapa.

Os vínculos declarados usam portas distintas e contornam os cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma
coluna usam o espaço livre ao lado deles. Telas largas posicionam os grupos de
implantação lado a lado. Telas estreitas apresentam uma única coluna. Selecione um nó para destacar seus vínculos imediatos ou escolha **Focar vínculos**
para isolá-los. Abra **Conexões** para ver as evidências registradas. Se um cartão
bloquear uma rota, seu relacionamento permanece disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e um painel modal
em janelas estreitas. As abas do Prism oferecem visão geral, conexões, configuração,
métricas e logs disponíveis. O histórico de CPU/memória de aplicações locais vem do
serviço de métricas, não de amostras inventadas quando a gaveta é aberta. As leituras
são atualizadas a cada consulta periódica; alterar o escopo limpa a seleção anterior.
Uma capacidade desconhecida do host não é renderizada como um medidor. Os controles de
ciclo de vida locais seguem as permissões do Console; aplicações remotas continuam
sendo gerenciadas por meio da stack à qual pertencem.

### Contêineres {#containers}

`/containers` no espaço de trabalho do Omnitron exibe o inventário Docker deste
controlador, incluindo contêineres do plano de controle e não atribuídos. Em um
projeto, **Todas as stacks** exibe os contêineres locais pertencentes a esse projeto e
os links para suas stacks remotas. A seleção de uma stack local restringe a tabela aos
seus rótulos de propriedade registrados. **Total local** contabiliza as linhas nesse
escopo.

Selecionar uma stack remota ou de cluster exibe a infraestrutura somente leitura
agrupada por nó, com as mesmas observações da página de detalhes da stack. Cada linha
disponível exibe o serviço e o contêiner, com suas portas reportadas, ciclo de vida,
saúde e configuração inicial. Um nó pode reportar um inventário vazio. Um inventário
indisponível exibe sua cobertura e qualquer motivo reportado. Expanda **Serviços
configurados** para inspecionar declarações cujo estado em tempo de execução ainda não
foi observado.

O acesso direto carrega localizações de stack ausentes por meio do armazenamento
compartilhado de projetos. Localizações desconhecidas exibem um estado de
carregamento; leituras com falha explicam o erro e oferecem Tentar novamente. A página
nunca trata metadados de stack indisponíveis como prova de que não existem stacks
remotas. A barra de status controla a atualização contínua, e leitores simultâneos
compartilham uma única requisição.

O inventário exibe o status observado, a imagem, a saúde, as portas publicadas e o
escopo. **Não reportado** não comprova saúde, e **Não pronto** inspeciona a sondagem
nativa mais recente do contêiner (`probeIssue`) independentemente da saúde agregada do
Docker. Abra **Verificar espaço** para inspecionar as margens de volume do host, os
limites de escrita do MinIO (com proteções contra snapshots expirados para que
estimativas desatualizadas não sejam reutilizadas) e as reservas de lotes de
armazenamento ativas ou pausadas. Inspecione os logs a partir de uma linha. Iniciar,
parar, remover e carregar logs vinculam cada mutação ao ID Docker exato do contêiner
revisado (`expectedContainerId`), exibem o progresso no contêiner afetado,
reconciliam respostas não confirmadas entre atualizações e impedem ações duplicadas
simultâneas para que um clique desatualizado não atue sobre um contêiner recriado.
Após uma solicitação de ciclo de vida, o Console atualiza o inventário observado antes
de habilitar outra ação. Um tempo limite esgotado ou RPC desconectado significa que a
confirmação está indisponível: a operação pode já ter sido concluída. O Console exibe
essa incerteza e nunca reexecuta a mutação automaticamente. Se a atualização também
falhar, a tabela mantém o último inventário com um erro de leitura separado;
inspecione o estado atual antes de tentar novamente. Outras falhas preservam seu
motivo reportado. As ações de ciclo de vida continuam respeitando papéis e
propriedade. Um indicador **Somente leitura** explica restrições de cluster ou da
plataforma; coloque o foco nele para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no workspace do sistema para ver transferências e inicializações registradas entre projetos. Escolha um projeto ou stack para filtrar a tabela. Uma stack registrada com um proprietário conhecido traz um link para a stack desse projeto. Abra **Stacks** para inspecionar o estado atual dela, **Releases** para selecionar uma compilação ou **Auditoria** para o histórico completo de eventos.

A tabela padrão mostra a inicialização registrada mais recente por stack,
incluindo sua origem, ator e release quando registrados. Ela não comprova o que
está em execução agora. A tabela separada de aplicativos legados preserva
registros mais antigos, cujos rótulos de versão solicitada e status de sucesso
não comprovavam a implantação de um artefato. Seu caminho antigo de mutação está
desabilitado tanto na RPC quanto no Console; use o fluxo de release/stack para
implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e a stack selecionados,
incluindo configurações importadas. Cada linha mostra o nó, o aplicativo, a
última fase e a mensagem de diagnóstico. **Detalhes da transferência** expõe o
ID da operação, o horário da observação e qualquer ID de release. Uma observação
desatualizada ou interrompida indica que a conclusão é desconhecida.
Controladores mais antigos podem retornar observações não atribuídas, que
aparecem em uma lista expansível separada. A página solicita apenas as
visualizações permitidas para o usuário atual. A CLI expõe as mesmas observações
por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os
workspaces. Quando a barra de status exibir uma contagem de alertas em disparo,
selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`.
Isso também funciona a partir do workspace de um projeto. O link da barra de
status exige permissão para ler o resumo de alertas, os alertas ativos e as
regras.

As notificações de área de trabalho e sonoras usam a permissão de leitura de
alertas ativos. A primeira leitura bem-sucedida registra o que já está em
disparo. Alertas subsequentes com severidade igual ou superior à selecionada em
**Configurações** podem notificar você a partir de qualquer página, inclusive em
uma aba em segundo plano. Revogar o acesso ou sair da sessão descarta as
leituras pendentes. Uma sessão recém-autorizada começa com sua própria lista de
alertas ativos.

A lista ativa mostra até os 100 alertas em disparo mais recentes, com severidade,
mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser
resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção
informará que não há alertas ativos. Reconhecer um alerta e editar sua regra
exigem, cada um, a permissão correspondente; atualizações e exclusões de regras
enviam um `expectedRevision` otimista para que edições simultâneas falhem de
forma controlada em vez de substituir umas às outras silenciosamente.

Um painel lateral unificado de **Notificações** (construído com o
`NotificationCenter` do Prism) combina notificações de alertas e fluxos em um
único feed e sincroniza recibos privados de leitura por conta entre abas por
meio de `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`.
As caixas de diálogo de revisão usam o `ReviewDialog` do Prism para que os
títulos e as ações de confirmação permaneçam visíveis durante a rolagem de
inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O workspace selecionado filtra as definições pelos destinos atuais e as execuções pelos destinos salvos na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução ao lado de seu escopo de destino. Uma definição com destinos em várias stacks aparece em cada workspace correspondente. Um recibo legado que contenha apenas um projeto aparece em **Todas as stacks** para esse projeto. Leituras com falha em páginas posteriores preservam o `page` atual no `AdminDataTable` para que **Página anterior** continue acessível.

**Cancelar execução** exibe um aviso prévio lembrando os operadores de que um processo remoto pode continuar após o cancelamento e de que o cancelamento não desfaz alterações remotas. Se a resposta RPC de cancelamento for perdida ou falhar, o Console atualiza o ID da execução e o pipeline originais (nunca tentando o cancelamento novamente de forma automática) e exibe o status observado ou a indisponibilidade junto com um alerta para verificar o trabalho remoto no nó. Tanto as linhas do histórico de execuções (mesmo sem acesso aos detalhes) quanto os detalhes da execução mostram um aviso de verificação de trabalho remoto para execuções em `cancelling`, `cancelled` e `interrupted`. Execuções com qualquer etapa reportando `remoteOutcome === 'unconfirmed'` são rebaixadas para o estado de aviso, retêm recibos de confirmação de build e implantação (exibindo **Não confirmado** na atividade de implantação), excluem etapas de build não confirmadas da última etapa de build concluída e rotulam os resultados das etapas (`· Script exited`, `· Remote command exited` ou `· Remote command unconfirmed`). A partir de uma execução interrompida, use **Inspecionar recibos remotos** para verificar o destino ou **Continuar etapas restantes** para retomar o trabalho revisado. Fechar o painel lateral de detalhes da execução restaura o foco do teclado para a área visível da tabela de histórico de execuções (ou para o campo de busca) quando a atualização em segundo plano remove a execução de um filtro ativo, e ignora a animação de deslizamento quando `prefers-reduced-motion: reduce` está ativo.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos no escopo do sistema,
alimentado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e
`OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de
log abre e carrega diretamente os traces correspondentes em uma única consulta,
preservando o contexto de navegação. A lista de traces consulta `queryTraces`
a cada 15 segundos (pausando enquanto a caixa de diálogo de detalhes do trace
estiver aberta, com atualização manual pelo botão da barra de ferramentas ou
pela tecla `R`).

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados com
10 linhas por página via `AdminDataTable`) por **Serviço**, **Operação** e
**Duração mín. (ms)**, ou redefina todos os filtros com um clique. Selecionar
uma linha de trace abre uma caixa de diálogo modal **Detalhes do trace** que
renderiza **`TraceTimeline`**, mostrando o serviço de cada span, a operação, a
barra relativa da linha do tempo, a duração e o chip de status `ok` / `error`.
Acima da lista, **Mapa de serviços** fica recolhido por padrão atrás de seu
controle de alternância; quando expandido, executa sua própria consulta
`getServiceMap` a cada 15 segundos e exibe em tabela as contagens de chamadas
de origem para destino, a latência média e o percentual de erros (destacado
sempre que `row.errorRate > 0`).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, nome do host e carimbo de data/hora da última visualização.
- Barra de disponibilidade (90 dias de segmentos verdes/amarelos/vermelhos —
  alimentada por `getUptimeBar`).
- O horário da verificação de integridade registrada mais recente é atualizado junto com o status do nó, independentemente da agregação histórica mais lenta. Quando a leitura do histórico estiver indisponível, a última evidência é mantida e um aviso é exibido.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover, editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH inserido e bloqueia **Salvar** até que uma chave listada ou senha seja explicitamente selecionada para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase secreta ou marcar explicitamente a opção para remover a frase secreta armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** relata a participação no cluster, aplicativos não saudáveis do nó (expirando verificações de prontidão desatualizadas em vez de apresentar aprovações antigas como atuais) e as operações de destinatário anunciadas por esse backend; os filtros de nós não saudáveis mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

- **Instalar Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): exibido para usuários `admin` em nós Linux x86-64 não locais e desconectados sem um Omnitron ativo (mudando para **Status da instalação** enquanto uma solicitação estiver em andamento). Abrir a caixa de diálogo lê passivamente o registro `InitialNodeInstall` existente no controlador sem alterar nada; confirmar **Instalar** envia apenas o `nodeId` registrado e um ID de solicitação UUIDv4 gerado no cliente (nunca caminhos, comandos, contas ou URLs) e não instala nenhum aplicativo. O controlador seleciona a distribuição Linux x64 `v24.10.0` publicada de seu próprio commit limpo (`xec publish-initial-runtime`), verifica pacotes/conta/disco/systemd, instala e verifica `Owner PID`, `Guardian PID` e `Backend PID` além das atualizações gerenciadas, e habilita a inicialização no boot. A caixa de diálogo acompanha a solicitação ativa no `sessionStorage` por aba (exigindo um contexto seguro), consulta a cada 2 segundos nas fases (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), oferece **Tentar novamente** apenas em uma recusa pré-preparação com `retryable: true`, mantém **Detalhes da instalação** recolhível (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), preserva a instalação ativa ao ser fechada (reabrir lê o registro original do controlador), disponibiliza **Verificar status** em avisos/bloqueios e atualiza automaticamente o diretório de nós ao concluir.

Em **Nós → Atualizações gerenciadas do backend**, um administrador escolhe a
compilação e a ordem dos servidores. **Preparar do catálogo do controlador**
distribui um runtime selado correspondente para cada servidor. A preparação
retorna um link imediatamente e mostra o progresso da qualificação, um
cronômetro decorrido em tempo real, chips **Atual no preflight** e
`preflightSelectionRevision` em **Detalhes do proprietário e reversão**. Revise
o candidato, o proprietário e o destino de reversão de cada servidor antes de
escolher **Aplicar plano revisado**. Layouts estreitos quebram a linha em chips
longos de status de rollout e de destino (`multilineChipSx`), posicionam
**Verificar status** antes de **Último rollout** e movem o foco do teclado para
o título **Atualizações gerenciadas do backend** antes que
**Aplicar plano revisado** ou **Reconciliar status do nó** seja desabilitado ou
desapareça ao enviar (evitando que uma tecla Enter mantida pressionada ative um
controle adjacente). Parâmetros de URL `?rollout=` repetidos ou em branco são
rejeitados com uma redefinição para **Último rollout**; uma proteção com
`sessionStorage` por aba + verificação de requisição em andamento bloqueia
cliques duplicados de planejamento/aplicação durante a reconciliação, descarta
recibos desatualizados ou regressivos (`discardSuperseded`), oferece os controles
**Verificar status** e **Acompanhar solicitação** e atualiza a tabela de nós
automaticamente assim que um rollout atinge um estado terminal. Os visualizadores
podem reabrir o recibo para ver o que foi concluído e onde a execução parou.
Consulte [handoff da frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
para preparação de artefatos, comandos de CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo do sistema) para inspecionar a cobertura de backup, os registros de arquivos e os comprovantes de operação sem executar mutações. A página exige pelo menos um dos métodos `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Tanto **Backups** (`/backups?tab=archives|operations`) quanto **Configurações** (`/settings?tab=sessions|security|notifications`) oferecem suporte a URLs `?tab=` que podem ser salvas nos favoritos, histórico de Voltar/Avançar do navegador e fallback baseado em permissões; **Configurações** carrega as sessões ativas sob demanda. Cada aba carrega de forma independente ao ser aberta, conta com um botão manual **Atualizar** e oculta as linhas anteriores se uma leitura falhar:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou de operações não confirmadas, agendamentos configurados (próxima execução, resultado da última passagem, falhas, contagens de itens ignorados e excluídos), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo, com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e o escopo do corpo dos objetos.
- **Operações** (`listOperations`): comprovantes de backup/restauração pendentes e revisados, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivos e os nomes de agendamento exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos de escopo do sistema, atualizado a cada 15 segundos enquanto a aba está visível e espelhado pelo seletor de workspace do cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total registrado (separando fontes de configuração primárias e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o workspace desse projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados do projeto mudam de forma concorrente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — cria a estrutura de um projeto inicial revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente que contém uma configuração do Omnitron (após pré-visualizar com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório registrado e lista as configurações de stack anexadas.
- **Remover registro** (`removeProject`) — cancela o registro do projeto sem excluir nenhum arquivo nem recurso retido em disco, exibindo os motivos de bloqueio (incluindo `runningStacks > 0`) quando a remoção estiver bloqueada.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado da malha quando seu papel permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou os dados, o horário da coleta e a duração. **Ao vivo** realiza consultas a cada cinco segundos enquanto a aba está visível. Pause-o para comparar os números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem amplo espaço livre. Consulte [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o seu próprio snapshot pela malha autenticada. Ambas as pontas devem suportar essa leitura. Se um nó mais antigo recusar a credencial da malha, a página informa o nome do nó e a permissão que deve ser verificada. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo próprio host.

Carga da CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência da rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, a memória do processo, a build reportada e a carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização, com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em peers atualizados, a taxa agrega as interfaces externas ativas assim que as amostras estão disponíveis. Peers mais antigos reportam o escopo original de amostragem de rede.

Um snapshot parcial informa cada coletor ausente e o respectivo motivo. Um peer indisponível mantém sua própria última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas ativos. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Os painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou para depois (incluindo movimentos diretos pelo teclado com proteção de conflito contra edições concorrentes de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cartões se reorganizam em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Gráficos históricos usam amostras retidas com seus timestamps originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma solicitação de alertas que falhou não pode se transformar em uma contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz uma única leitura. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um quadro vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console receptor.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e as preferências de alerta locais do navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição, papel, ID do usuário) ao lado do cartão **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha em autoatendimento validada no lado do cliente com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas retornadas por `OmnitronAuth.getActiveSessions`, marca a sessão `current`, revoga sessões individuais não atuais via `OmnitronAuth.signOut` e oferece **Revogar todas as outras** quando mais de uma outra sessão está ativa.
- **Notificações** — alternâncias locais do navegador (`localStorage`) para notificações da área de trabalho (solicitando a permissão `Notification` do navegador ao ativar), alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu **Conta** do cabeçalho, e não em uma aba separada de Configurações.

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

O token de acesso é mantido em `sessionStorage` sob a chave `omnitron_token` (por meio do `SessionTokenStorage` do Prism). O logout limpa esse token e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso de transporte anônimo. Os IDs de sessão continuam sendo credenciais ao portador; o encerramento de sessão autenticado verifica adicionalmente a propriedade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa os três papéis humanos do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há nenhuma matriz de papéis mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas apenas quando o método de leitura subjacente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` de projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer permissão de leitura de `OmnitronBackups`) |
| Controles e caixas de diálogo de mutação | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as permissões de método da conta atual; os controles de conta de administrador exigem suas próprias permissões |
| Workspace SSH | Apenas administrador, com verificações ao vivo de sessão e propriedade em cada operação |
| Configurações | Preferências da conta/sessão atual e alterações de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação somente de proteção do Prism. Uma verificação ausente ou com falha não concede nada. O daemon aplica as regras de forma independente a cada requisição. Consulte [Acesso ao Console](./access.md) para ver os limites e pontos de extensão.

## Fluxo de eventos em tempo real {#real-time-event-flow}

A aplicação web usa `OmnitronEvents` para atualizações ao vivo:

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

Os canais são validados em relação a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — nomes desconhecidos retornam `400 Bad Request`), e `unsubscribe()` não recebe argumentos porque libera a assinatura do peer chamador. O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/` (distinguindo quedas ambíguas de transporte de falhas confirmadas com `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Os eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e assina por meio de `OmnitronEvents`.

A aplicação web realiza a assinatura por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta o armazenamento compartilhado em tempo real. A barra de status mantém uma assinatura durante todo o uso do Console autenticado, incluindo entrada direta em Acesso, Arquivos ou Terminal. As assinaturas de página compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a assinatura de eventos foram concluídas com sucesso. **Polling** significa que o push está indisponível e um polling limitado fornece as atualizações. Liberar o último consumidor redefine imediatamente o estado da conexão; uma página conectada anteriormente não pode deixar um indicador Ao vivo desatualizado. O logout e as sessões revogadas encerram suas assinaturas. Essas regras se aplicam a todos os papéis autorizados.

## Modos de build / execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento do Vite
atua como proxy para o daemon (consulte `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte WebSocket Netron
do daemon em `:9802`. O daemon já precisa estar em execução (`omnitron up`).

O servidor de desenvolvimento fica deliberadamente em `9810`, fora da faixa `9800`–`9803`.
Antes ele pedia `9802` — a porta WebSocket do daemon —, de modo que não
conseguia iniciar enquanto o daemon com o qual deve se comunicar estava em execução,
e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta que você usa na
compilação de produção — a migração `001_initial_schema` cria inicialmente um único
usuário `admin` com senha `admin` na primeira inicialização do daemon, e a
senha deve ser alterada em Configurações → Segurança antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial continuar em uso. Um master recusa o registro público de TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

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
copiar ativos do navegador não os ativa. Planeje o reinício do daemon considerando
as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e depois troque os
ativos servidos. Mantenha o frontend anterior disponível para rollback.

Antes do reinício, registre o status de cada aplicação e o estado dos processos-filhos,
não apenas a contagem agregada de instâncias online. Verifique se os executáveis nativos ainda existem,
se o grafo de dependências instalado resolve a instância pretendida do Titan e
se as verificações imutáveis de runtime passam. Processos de longa duração podem permanecer saudáveis
mesmo depois que suas dependências em disco se tornam incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente
do banco de dados, os lockfiles e os artefatos reais de dependência. Uma revisão do código-fonte ou um
manifesto de hashes isoladamente não consegue reconstruir um runtime com vínculos de desenvolvimento não arquivado.
Não substitua o hash de integridade antigo de um experimento para admitir novas dependências;
registre uma continuação distinta e mantenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`,
compare cada processo que estava em execução anteriormente com a linha de base e verifique a saúde
da aplicação além do status do processo. Teste as visões de admin, operador e visualizador,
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

Todos os comandos de ciclo de vida do Console suportam `--json` com um único resultado estruturado e
sem texto de progresso. Uma etapa subsequente que falha após uma inicialização bem-sucedida é reportada como
`outcome: "applied"`, em vez de dar a entender que o Console foi parado novamente.
Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner;
consulte [Saída da CLI e resultados do ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projeto {#project-switcher}

O cabeçalho exibe o workspace indicado pela URL atual. Use o menu de workspace para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao respectivo filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na leitura
inicial exibe o erro e uma ação para tentar novamente. Quando uma atualização falha após um
sucesso anterior, as páginas que mantêm a última observação a rotulam como desatualizada.
A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta atrasada
da visualização anterior não pode repovoá-la. Verifique o workspace atual
e as permissões antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Divisão de código (code-splitting)** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas fazem polling no daemon em um intervalo e
  o store compartilhado em tempo real `zustand` aplica os eventos recebidos por push; não há
  camada de cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando referências de callback
  apenas após renderizações confirmadas) para que o `<Suspense>` do React desconecte temporizadores e
  pause leituras em segundo plano enquanto uma visualização estiver suspensa ou oculta, e os leitores
  de inventário montados permaneçam disponíveis durante polls na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Como adicionar uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota sob demanda (lazy) em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC necessárias e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guard de rota leem a mesma definição. Use o construtor compartilhado de URLs de workspace para links para recursos.
3. Faça leituras por meio do serviço Netron tipado em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados do projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de workspace e o perfil com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos em `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o `OmnitronSecrets` do daemon é o lugar
  certo.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents`
  já emite a alteração, use-o — isso economiza muitas chamadas de ida e volta RPC
  ao daemon.
- **Ignorar `AuthGuard`.** Toda rota protegida deve ficar
  dentro do wrapper `<AuthGuard>`; verificações de autenticação avulsas por página
  geram inconsistências.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço tipados
  de `src/netron/client.ts` — eles carregam o
  token bearer e fornecem tipagem de ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e perfis {#ssh-and-role-administration}

O [Workspace SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda (lazy) e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para todos os perfis humanos. Administradores podem criar contas, alterar perfis e revogar sessões. Alterações de conta e suas respectivas linhas de auditoria são confirmadas juntas; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação e rolagem compactas {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um título oculto de nível um e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pais da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os workspaces montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os títulos de conteúdo continuam identificando cartões e subseções.

O item ativo da barra lateral identifica a seção proprietária do recurso aberto. Os breadcrumbs pais apontam para inventários que o operador tem permissão para ler. O botão Voltar do navegador restaura a página de origem com o workspace e o filtro originais.

O shell da aplicação ocupa toda a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto as páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam sua própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a integridade da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Ações disparadas pelo usuário respondem imediatamente no ponto de origem. O componente compartilhado `OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo de espera decorrido; botões de carregamento do MUI impedem envios repetidos. Após dez segundos, o status informa explicitamente que ainda está aguardando confirmação. Esses são indicadores de espera, não estimativas de progresso. Leitores de tela recebem o status da operação sem uma atualização falada a cada segundo; as preferências de movimento reduzido são respeitadas.

Conexão/encerramento de SSH, abertura e salvamento de arquivos, controles de transferência, alterações de contas e funções, importações de stacks, leituras/planos/alterações de topologia, salvamento de definições de automação, limpeza de releases e atualização manual de nós usam esse feedback. Os erros permanecem na caixa de diálogo ou no workspace em que a operação foi solicitada. Mutações não são repetidas automaticamente. Um timeout de requisição não deve ser descrito como prova de que a operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a leitura bem-sucedida mais recente. Uma atualização explícita exibe seu próprio estado de espera. As transferências mantêm o progresso de bytes/arquivos vindo do daemon; um upload aguardando publicação não implica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: confirmação imediata de recebimento, um estado de espera fiel à realidade, um resultado confirmado ou uma falha acionável e detalhes sob demanda. Mantenha o feedback principal ao lado do controle que iniciou a ação; evite banners e caixas de diálogo duplicados. A conclusão desconhecida é um estado distinto, nunca um sucesso nem uma porcentagem fabricada. O foco do teclado e os anúncios acessíveis de status fazem parte da ação, e não de um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o Console. No HTTP RPC, erros numéricos estáveis distinguem acesso negado (403), identidade perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner nem uma mensagem de erro em inglês constituem um contrato de automação.

### Leitura de um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido dá continuidade à linha selecionada em uma única superfície, com um destaque fino de nível e contexto alinhado separado por divisórias finas. Mensagens de várias linhas mantêm as quebras de linha e tokens longos quebram dentro da viewport. Em janelas estreitas, a mensagem passa para baixo do horário, da aplicação e do nível, e os campos de metadados ficam empilhados.

**Enter** ou **Espaço** na linha expande o evento. **Escape** recolhe o evento e devolve o foco ao controle de expansão. Campos da aplicação, horários do evento e de captura, fluxo de origem, trace e rótulos permanecem legíveis sem abrir um cartão JSON. **Raw event** expõe o registro original completo, incluindo a sequência de captura e os metadados de recebimento. **Copy JSON** copia esse registro e informa falhas da área de transferência com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados `Table` e `AdminDataTable` do Prism contêm a rolagem horizontal dentro de `TableViewport`. Foque uma região de tabela nomeada para rolar com o teclado; linhas com `onRowClick` também aceitam Enter e Espaço sem interceptar links ou botões aninhados. A paginação permanece fora das linhas roláveis e se reorganiza quando seu contêiner é estreito. `maxHeight` limita as linhas, não a paginação. O Console define uma largura mínima legível para tabelas operacionais amplas em vez de espremer suas colunas na janela.

A auditoria é um histórico restrito a administradores das ações do plano de controle entre projetos; o seletor de workspace não a restringe. Os filtros de recurso, ação e ator são explícitos. Cada linha exibe um timestamp compacto, ação, resultado e ator. Expanda-a com um clique, Enter ou Espaço para ler o horário exato, o recurso, a origem e os detalhes estruturados por meio do mesmo renderizador de campos usado nos logs de aplicação. Escape recolhe os detalhes. Identificadores longos quebram de linha dentro da própria linha.

Os selos de ator mantêm a distinção entre **Local client** (`omnitron-local`, CLI ou MCP admitido pelo socket Unix privado), **System** (a própria ação do daemon), **Service** (outro principal do plano de controle) e **User** (uma conta do Console). A identidade completa armazenada permanece disponível nos detalhes; o selo não inventa um nome de usuário nem mescla principais distintos.

**Load older** congela a página visível e segue a partir do ID do item mais antigo. O back-end define a sequência dos empates de timestamp pelo ID e compara os timestamps diretamente no PostgreSQL, impedindo que a menor precisão de timestamps no JavaScript pule registros. **Resume** ou **Refresh** retorna à página mais recente. Um cursor excluído exige atualização; um histórico indisponível não é representado como uma trilha vazia e íntegra. Os detalhes estruturados têm tamanho limitado e as credenciais são mascaradas tanto na escrita quanto na leitura, incluindo arrays aninhados de registros antigos. Marcadores históricos `[object]` não conseguem recuperar informações que nunca foram armazenadas.

A área de acesso usa um menu compacto de ações de conta, uma referência recolhível de funções e uma busca de permissões limpável com um estado explícito de nenhum resultado. As permissões continuam vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. Caixas de diálogo preenchem viewports pequenas usando `100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos longos de menu quebram de linha, pares de formulário ficam empilhados em janelas pequenas e ações secundárias de conta devolvem o foco do teclado ao seu gatilho quando fechadas. Abra uma caixa de diálogo de confirmação para revisar uma operação; apenas abrir um menu ou formulário não a executa.

A seleção de workspace usa o mesmo menu do MUI e o mesmo espaçamento do Prism que ações de linha, controles Select e menus de contexto. Os grupos do menu têm espaçamento simétrico nos divisores, e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta navegam entre os itens; Home/End levam às extremidades. **Add project** abre o formulário de registro existente e é exibido apenas com `OmnitronProject.addProject`; abrir o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando inclui tanto os testes em `test/webapp` quanto os testes colocados junto ao código em `webapp/src`, usando os mesmos aliases da suíte do pacote, incluindo pontos reais de conexão dos nós de topologia.

O Console passa o tema compartilhado `omnitronTheme` do Prism para `PrismProvider`. O tema fornece as superfícies claras e escuras, a geometria dos componentes e os estados de interação.

## Workspace de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar destinos de execução e revisar a definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e sua saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de exemplo e inspecionar o efeito proposto antes de ativar o grafo no workspace selecionado. [Criar um fluxo de eventos](./flows.md)

**Agent Studio** conecta um operador a uma equipe por meio de conectores locais de assinatura. No workspace do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um workspace de projeto, a conversa pertence a esse projeto e pode ser limitada a uma única stack. Rascunhos, anexos e envios pendentes permanecem isolados em sua conversa original, e IDs de destino de consulta duplicados são rejeitados. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimente o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o watch usa a configuração de inicialização ou recarga mais recente aceita pelo daemon, incluindo uma configuração selecionada de um projeto registrado. Ele não redescobre uma configuração não relacionada a partir do diretório de trabalho de quem fez a chamada. Observadores de build para aplicações registradas aparecem no mesmo status de watch que os observadores clássicos de arquivos.

Leituras de definição, builds iniciais e rebuilds de watch resolvem os rótulos de origem e diagnósticos do compilador em relação à entrada de origem. Eles não dependem do diretório de trabalho do processo controlador. O código-fonte dos pacotes do workspace é compilado sob a mesma política de resolução; pacotes instalados mantêm sua identidade de dependência em tempo de execução.


## Workspace de arquivos {#file-workspace}

[Arquivos](./files.md) oferece dois locais de nó independentes em abas, edição de texto com verificação de versão e cópias duráveis entre nós. As abas e viewports de tabela do Prism compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um alternador A/B. A exportação padrão é `/`, limitada pela autorização de administrador e pela conta do sistema operacional do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um único diretório expõe modos explícitos de arquivo compactado e de empacotamento e restauração, com formatos detectados nos nós escolhidos. O progresso da transferência distingue snapshots, codificação, bytes de rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de comunicação exportados por `@omnitron-dev/omnitron/dto/services`, junto com contratos internos isolados de inicialização de serviços (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` em `shared/dto/internal-service.ts`). Cobertura de backup, consultas de auditoria, integridade dos nós, progresso de rollout e progresso de build de release são declarados na camada DTO comum; as implementações do daemon consomem as mesmas definições. Exportações existentes de tipos de serviço permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega módulos de daemon, banco de dados, comando, serviço ou implementação de runtime, e um teste de regressão do grafo do compilador verifica o grafo completo de arquivos resolvidos do Console usando o mesmo compilador `@typescript/native` invocado por `build-console`.

## Publicação de atualizações do Console {#publishing-console-updates}

A partir de um checkout de código-fonte, `pnpm --filter @omnitron/console build`
faz a verificação de tipos e o build em um diretório temporário antes de
publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca permite que o
Vite esvazie o diretório que o nginx está servindo.

Os assets com hash são admitidos antes que o novo HTML seja substituído
atomicamente, enquanto o diretório montado permanece no lugar. As URLs
existentes não podem ter seus bytes alterados. O publicador mantém pelo menos
três gerações e um período de carência de sete dias; a limpeza remove apenas
arquivos gravados em seu registro de publicação cujos bytes permaneçam
inalterados. Ele nunca remove arquivos não relacionados. O registro e um
bloqueio exclusivo de escrita ficam ao lado de `dist`, fora da raiz web. Um
publicador encerrado à força deixa um bloqueio com seu PID para inspeção;
verifique se o processo parou antes de removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem
`webapp/dist/index.html`. Inclua o Console pré-compilado completo antes de
congelar; um pacote intencionalmente headless omite `webapp` por completo.
Nunca altere um runtime selado para adicionar assets ausentes: prepare um
artefato completo, verifique-o, depois ative-o por meio do fluxo de
[transferência do backend](./backend-handoff.md) e reconcilie o contêiner do
Console com `omnitron webapp start`.

Apenas respostas bem-sucedidas de assets são armazenadas em cache: URLs com
hash de conteúdo são imutáveis; assets sem hash exigem revalidação após uma
hora. Respostas com falha, incluindo chunks ausentes (404), usam
`Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente
mantenha um navegador em uma rota com falha após a recuperação. Navegadores que
armazenaram em cache essas falhas de versões anteriores podem exigir um
recarregamento forçado.

Uma aba aberta mantém o build carregado. O Console compara seu ID de build com
a versão em `/console-version.json` usando o
[monitor de atualizações do Prism](../frontend/prism/components.md#update-notices).
Dois avisos oferecem **Recarregar** por motivos diferentes.

- **Atualização do Console disponível.** O servidor informou um ID de build
  diferente.
- **Não foi possível carregar esta página.** Falha ao carregar um recurso.
  Verifique a conexão antes de presumir que há um novo build disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu
rascunho e verifique qualquer operação pendente antes de escolher **Recarregar**.
A proteção contra alterações não salvas do editor de arquivos também se aplica
a um recarregamento explícito. O Console não atualiza a página automaticamente
nem repete comandos.

A partir da raiz do código-fonte do Omni, use
`pnpm exec xec build-console --out-dir` com um novo destino para verificar,
empacotar e carimbar um candidato. Para publicar a partir de um checkout
revisado, execute o comando a seguir. Ele faz o build novamente e atualiza o
`webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado anterior, o bloqueio e os assets para recuperação.
Uma atualização somente do Console não reinicia o daemon, as aplicações nem os
workers de experimento. Atualizar o código do backend continua sendo uma
[operação de manutenção do daemon](./daemon.md#updating-a-source-runtime)
separada.

O Console configura o motor de gráficos usado pelo Prism com os renderizadores
de linha/área e barra, legendas, interação por teclado, barra de ferramentas,
exportações e anotações. Outros consumidores do Prism mantêm seu motor padrão.
Adicione novas importações de gráficos em `src/charts.ts` do Console ao
introduzir outro tipo de gráfico. Os chunks de MUI/Emotion preservam a ordem
de inicialização do código-fonte; teste a aplicação compilada em um navegador
após alterar as regras de divisão em chunks, não apenas confiando em um código
de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição de HTML interrompida,
assets de abas abertas existentes, conflitos de URL imutável e retenção
limitada. Execute-a com
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos do nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à
existência de recibos duráveis. Expanda
**Histórico antes dos recibos · cobertura e lacunas** para cada intervalo de
origem auditado, linhas verificadas/esperadas, registros existentes e
restaurados, horário de verificação, precisão retida e histórico anterior
indisponível. Isso usa as mesmas evidências de `omnitron node check`; consulte
o [procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, a seção expansível
exibe sua explicação, horário de verificação e fonte de comprovação separada.
A auditoria original permanece disponível; nenhum aviso não resolvido é removido
por uma leitura bem-sucedida da fila atual.


### Acompanhamento de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação inicia com até 200 entradas de log. Com um cursor, o
acompanhamento ao vivo faz consultas em intervalos de dois segundos, com uma
janela limitada a até 50 eventos correspondentes por consulta, e retém até
2.000 linhas no navegador. Uma janela preenchida é marcada explicitamente: um
pico pode exceder o que o acompanhamento exibe. Use um intervalo de tempo
histórico e paginação para consultar o registro completo retido no banco de
dados, incluindo eventos atrasados com carimbos de data/hora de origem
anteriores. Os indicadores de captura/journal e de confirmação do banco de
dados descrevem o armazenamento durável independentemente dessa exibição
limitada. Um indicador de ingestão saudável não afirma que todas as linhas
armazenadas estejam visíveis na tela no momento.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Estado da implantação** em Releases e nos detalhes da stack
combina o inventário existente do projeto com o histórico de implantações. Ela
mostra a contagem real de aplicações em execução/configuradas de cada stack e a
acessibilidade dos nós. A última implantação registrada exibe data e link
separados. A contagem de artefatos armazenados no controlador usa o filtro de
projeto selecionado. Gerar um artefato não inicia uma stack. Os administradores
podem abrir **Releases → Limpar** para visualizar uma prévia da limpeza com
escopo de projeto ou em todo o sistema (protegendo as seleções ativas de
stacks) e confirmar a exclusão com o digest SHA-256 `review` revisado da
prévia. **Releases → Compilar** (`Project commit` e `Compare with`) e a
preparação de release do emissor validam OIDs Git completos em letras minúsculas
(SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres), exigem formatos de objeto
Git correspondentes entre o commit do projeto e a base de comparação e deixam
de emitir recibos de build ou implantação cujas etapas informem
`remoteOutcome === 'unconfirmed'`.

**Histórico: teste** é um rótulo histórico neutro. **Git: sem branch remoto**
descreve uma observação de controle de versão feita em tempo de build, não uma
implantação local. Processos que não atestam seu release atual exibem
**Release atual não informado**. Leituras com falha e nós inacessíveis
permanecem desconhecidos. As atualizações de inventário reutilizam o
armazenamento compartilhado do espaço de trabalho; trocar de projeto descarta
respostas atrasadas do espaço de trabalho anterior.

Os recibos de inicialização verificados aparecem separados do histórico de
implantações, com cobertura por nó e motivos concretos para evidências ausentes
ou conflitantes. **Inspecionar arquivos instalados** inicia uma comparação
explícita somente leitura com os arquivos compactados retidos. A ação exibe o
progresso e mantém seu resultado com carimbo de data/hora separado da
identidade de inicialização: arquivos instalados modificados, releases base
ambíguos e backends de nó sem suporte não se tornam um release em execução
verificado. Pontos de entrada correspondentes são rotulados como verificações
parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione
`--inspect-installed` para fazer a mesma comparação sob demanda em disco.
Consulte
[Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running)
para os limites das evidências, JSON e códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície de operação pelo terminal
- [Referência de serviços](./services-reference.md) — todas as RPCs consumidas
  pela webapp
- [Arquitetura](./architecture.md) — onde a webapp se encaixa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC
  `@omnitron-dev/prism/netron` usado pela webapp, além de componentes de
  interface selecionados (a maior parte da interface usa MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC
  subjacente no navegador sobre o qual o cliente netron do Prism é construído
