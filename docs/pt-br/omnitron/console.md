---
sidebar_position: 11
id: "pt-br/omnitron/console"
slug: "/pt-br/docs/omnitron/console"
title: "Console web"
description: "Encontre a aplicação certa, interprete prontidão e métricas em conjunto e compare uma visualização do Console com uma verificação somente leitura pela CLI."
locale: "pt-br"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Console web {#web-console}

O Console ajuda você a responder a duas perguntas diferentes. **O processo está online?**
Verifique a instância e a geração dele. **Ele consegue atender tráfego?** Inspecione as
verificações de prontidão da aplicação e sua observação mais recente.

Em uma instalação que você opera, execute `omnitron webapp status` primeiro. Quando
o Console estiver em execução, abra a URL exibida nesse relatório e faça login. O atalho
`omnitron webapp open` também pode iniciar um Console temporário caso ele esteja parado.
Use o comando status para uma verificação somente leitura.

Este guia segue o [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Ele usa os mesmos serviços RPC do Netron que a CLI. O workspace selecionado
e as suas permissões determinam quais dados e ações ficam disponíveis.

## Ler um aviso {#read-a-warning}

As capturas de tela usam dados de exemplo de uma build de pré-visualização do Console.
Compare a stack, a prontidão e as métricas. Selecione uma imagem para abri-la em tamanho real.

<ConsoleGuide hydrate="visible" locale="pt-br" />

1. Em **Sample → staging → Overview**, compare **Process** e **Health**
   de `search`. Todas as sete aplicações estão online. Uma relata um aviso.
2. Abra **search → Overview**. Quatro de cinco verificações passam. A fila de indexação
   relata 42 documentos aguardando, sendo o mais antigo enfileirado há 35 segundos.
3. Abra **Metrics**. Três requisições retornaram 5xx desde que o processo
   iniciou. O bloco de latência cobre 60 segundos e os gráficos mostram cinco
   minutos. Não é possível datar os erros apenas com base nesse total.
4. Use **View logs** na visão geral da aplicação para inspecionar o intervalo
   em torno do aviso. Verifique se a fila está
   esvaziando antes de considerar uma reinicialização. A contagem por si só não informa
   se a indexação travou.

Para uma segunda visualização da mesma stack, use o
[construtor de comandos somente leitura](./cli.md#inspect-one-stack) com o projeto
`sample` e a stack `staging`. Se qualquer um dos nomes diferir do seu alvo atual,
troque de workspace primeiro.

### Qual inicialização estou lendo? {#which-launch}

No cartão da aplicação local, leia **Runtime → Generation** junto com o
identificador do controlador e o ID do processo. Uma aplicação pode manter o mesmo nome após uma
reinicialização. Verifique estes três painéis antes de tirar uma conclusão.

| Painel | O que a leitura cobre | O que fazer em seguida |
| --- | --- | --- |
| **Overview** | O estado do processo e a prontidão são separados. Um relatório de outra geração não pode verificar esta inicialização. | Leia avisos e falhas primeiro. Se o relatório expirou ou a atualização falhou, verifique o timestamp antes de confiar em resultados anteriores. |
| **Logs** | O tail acompanha o identificador da aplicação local. Ele pode abranger várias inicializações. | Compare os horários com a inicialização. Use **Pause** para ler uma janela estável e **Refresh logs** para buscar uma vez. |
| **Metrics** | O agregado refere-se ao identificador local. O histórico de CPU e memória exige uma permissão separada. | Escolha **History** e depois **Data** para ver os valores mais recente, médio e de pico. Um traço significa ausência de amostra atual. Um zero significa um zero medido. |

**View logs** move o foco para a aba Logs. Salve nos favoritos a URL da aplicação
com `?tab=logs` ou `?tab=metrics`. O texto de busca fica fora da URL.
Alternar entre painéis interrompe as leituras em segundo plano do painel anterior.

## Escopo de workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra o controlador e seus processos locais. **Projects** abre o registro. Escolha um projeto para trabalhar com suas stacks, aplicações e implantações. Páginas como **Logs** e **Topology** estão disponíveis em ambos os workspaces e mostram o inventário correspondente.

Por exemplo, suponha que os projetos `reports` e `billing` executem ambos uma aplicação chamada `api` em uma stack `dev`. A partir de **Overview** do sistema, abra a linha `reports/dev/api`. O destino é `/projects/reports/apps/dev/api`. O cabeçalho identifica o projeto e **Applications** fica ativo na barra lateral. Com acesso ao inventário, o breadcrumb pai abre a lista de aplicações. Um link compartilhado, uma nova aba e um recarregamento identificam todos a mesma aplicação. O botão Voltar do navegador retorna ao workspace de onde você veio.

Escolha **All stacks** para ver o inventário completo de um projeto. Escolha uma stack para restringir as listas, por exemplo `/projects/reports/apps?stack=dev`. Os detalhes da stack têm seu próprio endereço, como `/projects/reports/stacks/dev`. Uma release pertence ao seu projeto de build e pode ter observações de várias stacks. Selecionar uma stack restringe essas observações e define o alvo inicial de implantação.

O selo do workspace conta as stacks do projeto. O rodapé resume o escopo atual. Em telas estreitas, o cabeçalho mostra apenas o nome da stack. Abra o seletor para ler um nome longo por completo.

## Posicionamento consistente de ações {#consistent-action-placement}

Os controles horizontais de cartões e linhas colocam a remoção na borda inicial, com espaçamento extra
antes dos comandos comuns. Os rodapés dos cartões mantêm esses comandos comuns
agrupados na borda final, e os grupos quebram linha em telas estreitas. Controles somente com ícone
identificam sua ação e recurso para tecnologias assistivas.

Menus de contexto usam o componente compartilhado `RowActions`: comandos comuns primeiro,
comandos destrutivos por último após um separador. A navegação por teclado segue essa
ordem e Escape retorna ao acionador. Diálogos de confirmação mantêm Cancelar
antes da confirmação destrutiva explícita. Reordenar controles nunca remove
verificações de papel, restrições de propriedade, estados desabilitados ou etapas de confirmação.

## Um único modelo de teclado {#one-keyboard-model}

O Console usa três níveis de foco: **Console → região do workspace → controle**.
O anel de foco visível marca o controle ativo; a seleção de arquivos é independente do
cursor. A paleta de comandos usa a mesma navegação autorizada que a barra lateral.
Comandos de teclado invocam as ações existentes e preservam verificações de permissão,
diálogos de confirmação e estados desabilitados.

| Escopo | Teclas | Ação |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Encontrar uma página ou comando disponível |
| Console | Ctrl/Cmd+/ | Abrir o guia de teclado |
| Regiões | F6 / Shift+F6 | Avançar / retroceder entre navegação, ferramentas, tabelas e workspaces |
| Visualização atual | `/`, R | Focar a busca disponível; atualizar a visualização atual |
| Controles | Tab / Shift+Tab | Mover entre controles; setas operam abas e menus |
| Tabelas | Up/Down, Home/End, Page Up/Down | Navegar pelas linhas; Enter abre, Space seleciona, Escape retorna à área de visualização |
| Lista de arquivos | Tab / Shift+Tab | Entrar em um painel pela sua lista de arquivos; alternar entre A/B, inclusive em telas estreitas |
| Arquivos | Escape | Alternar entre a lista de arquivos e seus controles |
| Lista de arquivos | Shift+Up/Down, Space, Ctrl/Cmd+A | Estender seleção, alternar um arquivo, selecionar entradas carregadas |
| Arquivos | Enter, Left/Right, Alt+Left/Right | Abrir, diretório pai/selecionado, histórico de diretórios |
| Arquivos | Ctrl/Cmd+L | Editar o caminho atual |
| Arquivos | F2, F4, F5, Delete | Renomear, abrir/editar, copiar para o outro painel, mover para a lixeira |
| Logs | Home | Ir para os logs exibidos mais recentes |
| Topology | 0, 1 | Ajustar o grafo, restaurar a escala legível |

Entrar em um painel de arquivos por Tab a partir da barra lateral, F6 ou foco programático leva
à lista de arquivos dele, assim como selecionar uma linha com o ponteiro. Tab então alterna entre A/B.
Escape entra nas ferramentas do painel, onde a navegação comum por Tab está disponível; Escape
retorna à lista. Clicar em um campo de entrada ou seletor preserva intencionalmente seu
comportamento nativo. F6 move entre regiões do workspace, excluindo breadcrumbs aninhados.
Ele também sai da entrada SSH; em um diálogo de editor, alterna entre as abas, ferramentas
e documento desse diálogo, nunca controles em segundo plano. Seus outros atalhos e entrada de texto permanecem nessa superfície;
o Console não intercepta comandos digitados, texto em composição ou eventos de tecla já tratados.
Diálogos suspendem comandos em segundo plano. Um workspace de Files ou SSH retido e oculto
não pode executar atalhos de outra página.

A paleta de comandos usa `CommandPalette` do Prism; o comportamento compartilhado de tabela e busca
vem de `TableViewport` e `SearchInput` do Prism. Novas seções do Console devem usar
essas primitivas e `data-keyboard-region` para regiões significativas. Botões existentes de
busca/atualização podem expor `data-console-command`; workspaces especializados
registram ações de contexto com `useConsoleActions`, habilitadas somente enquanto visíveis.
Evite instalar outro ouvinte global de keydown. Mantenha o callback de cada comando
compartilhado com seu controle de ponteiro e reverifique as permissões na fronteira RPC.

## Evidências de dependência na topologia {#dependency-evidence-in-topology}

A topologia combina o status medido de processos/contêineres com relacionamentos configurados.
`OmnitronProject.getTopology` usa as mesmas definições de aplicação, resolvedor de
infraestrutura, precedência de ambiente e referências ao cofre da stack que o construtor de inicialização.
Diagnósticos somente leitura usam metadados de inicialização capturados e arquivos de configuração;
eles nunca importam bootstraps de aplicação nem compilam código-fonte da aplicação. Os metadados
são preservados entre transferências de backend. Quando nenhuma declaração capturada está disponível,
dependências de arquivo/ambiente ainda são exibidas e a cobertura é marcada como incompleta.
Ele extrai banco de dados, Redis, S3 e endpoints de serviço declarados, além de `dependsOn`.
Nenhuma configuração separada de grafo é necessária. Serviços compartilhados recebem links de
cada consumidor; endpoints externos são nós separados com status **configured / unknown**
até haver evidência independente em tempo de execução.
Um endpoint de loopback local pode corresponder a um contêiner compartilhado em outro projeto no
mesmo daemon quando seu serviço e sua porta publicada identificam exatamente um provedor.
Endereços de loopback remotos permanecem em seu nó físico; correspondências ambíguas permanecem como
endpoints configurados. A visualização do sistema limita avisos de cobertura específicos de aplicação às
aplicações que exibe, enquanto visualizações de projeto mantêm sua cobertura de stack.

Selecione um nó e abra **Connections** para inspecionar provedores, consumidores e as
chaves de configuração que estabelecem cada relacionamento. As setas apontam do consumidor para o
provedor; links de propriedade dizem **Provisioned for**. Links tracejados de dependência descrevem
configuração, não tráfego medido. Userinfo, caminhos de URL, parâmetros de consulta, hashes
e credenciais nunca entram nessa resposta de topologia. Definições ausentes ou
suporte de backend indisponível produzem uma mensagem de dados incompletos em vez de um
grafo vazio aparentemente completo.

O workspace do sistema combina as aplicações e contêineres deste daemon com observações
remotas de stack entre projetos; um workspace de projeto restringe esse inventário. Isto não é uma captura de pacotes: conexões
arbitrárias criadas apenas dentro do código da aplicação não são inferidas, e a configuração atual
pode diferir de um processo que ainda não foi reiniciado. Um contêiner verde
confirma sua integridade relatada, não a conexão de cada consumidor com ele.

A CLI retorna as mesmas evidências:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

As raias de consumidor/provedor deixam espaço para links e se reorganizam em uma coluna em telas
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
| Estado | stores `zustand` em `src/stores/` |
| Divisão de código | `React.lazy()` por página; xterm carrega com SSH; componentes do Prism usam subcaminhos explícitos |

## Estrutura de arquivos {#filesystem-layout}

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
  - `pages/` — seções do Console carregadas sob demanda
  - `components/` — blocos de construção compartilhados de UI
  - `hooks/` — hooks React personalizados
  - `netron/` — cliente Netron e bindings tipados de serviços do daemon
  - `auth/` — sessão, permissões efetivas e acesso a páginas
  - `stores/` — stores de estado zustand
  - `assets/` — ícones
  - `utils/`
  - `stubs/` — stubs de fs/path para builtins do Node importados pelo Prism
:::

## Mapa de rotas {#route-map}

A barra lateral e a paleta de comandos usam os mesmos destinos, permissões e cinco grupos de tarefas (**Espaço de trabalho**, **Entrega**, **Observabilidade**, **Infraestrutura** e **Administração**). O cabeçalho oferece um acionador rotulado **Comandos** (`Ctrl/Cmd+K`) e um menu **Conta** que mostra seu nome de usuário e função, opções explícitas de tema (**Claro**, **Escuro**, **Usar tema do sistema**), **Atalhos de teclado** e **Sair**. O daemon verifica cada leitura ou ação quando o Console a chama. Após o login, abra um recurso pelo seu espaço de trabalho e nome público. Endereços inválidos ou não autorizados exibem um aviso de indisponibilidade com um link direto para a primeira página inicial acessível sem repetir consultas negadas; favoritos salvos validam permissões e stacks existentes antes de navegar.

| Onde | Seções | URLs de exemplo |
| --- | --- | --- |
| Sistema | Projetos, Nós, Backups, Espaço de trabalho SSH, Arquivos, Traces, Alertas, Acesso, Auditoria, Sistema, Configurações e Recuperação de proprietário | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projeto | Aplicativos e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Ambos | Visão geral, Agent Studio, Fluxos, Releases, Implantações, Pipelines, Logs, Métricas, Topologia, Contêineres e Construtor de Painéis | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Um aplicativo de projeto local abre na seção **Aplicativos** de seu projeto. Uma implantação remota abre a stack que a reporta. Um processo autônomo pertence ao controlador e pode ser inspecionado a partir da **Visão geral** do sistema. A permissão de uma conta para inspecionar um processo e sua permissão para iniciá-lo ou pará-lo são verificadas separadamente.

## Página por página {#page-by-page}

### Visão geral {#dashboard}

Escolha um projeto e uma stack para ver seus aplicativos, incluindo aqueles observados em um nó remoto. No espaço de trabalho do sistema, o inventário abrange os processos deste daemon, agrupados por projeto registrado em linhas recolhíveis **Por projeto** (mostrando contagens de problemas por projeto e totais online, com um grupo separado **Processos não atribuídos**) e uma alternância **Lista** para comparar todos os aplicativos lado a lado por uso de recursos. Retornar de uma página de detalhes do aplicativo restaura o espaço de trabalho, a linha, a busca/filtros, o modo de visualização e os grupos recolhidos.
O resumo conta os aplicativos online e as stacks em execução e totaliza a CPU e a memória residente reportadas para a seleção.

Leia **Processo** e **Saúde** em conjunto. Um aplicativo pode estar online enquanto sua sonda de integridade está falhando. **Saúde desconhecida** significa que o controlador não possui observação. Falhas confirmadas e aplicativos degradados aparecem primeiro. Use o campo de busca de aplicativos (**Filtrar aplicativos**; Escape limpa mantendo o foco) em conjunto com **Precisa de atenção** para filtrar a tabela. Aplicativos parados ocultam números fictícios zerados de CPU, memória, tempo de atividade e reinicializações; **Distribuição de recursos** cobre apenas aplicativos online. Se a URL selecionar uma stack que não existe mais no projeto, a Visão geral exibe um aviso com **Ver todas as stacks**. **Métricas** também tem link direto no espaço de trabalho do sistema. Com o acesso apropriado, um nome local abre esse aplicativo e um nome remoto abre a stack que o reportou.

Expanda **Distribuição de recursos** para comparar as seis maiores leituras de CPU ou memória na seleção. A partir do Console 0.4.13, o título e a seta compartilham um único controle de alternância. Usuários de teclado podem focá-lo com Tab e alterná-lo com Enter ou Espaço. A escala acompanha a maior leitura. A CPU pode exceder 100% quando vários núcleos estão em uso. Uma atualização com falha identifica a origem e mantém as últimas leituras disponíveis. Antes da primeira leitura bem-sucedida do inventário, o Console exibe o erro e oferece **Tentar novamente**. A consulta periódica é pausada em uma guia oculta.

### Lista e detalhes de aplicativos {#apps-list--detail}

Abra **Aplicativos** em um projeto. Cada linha identifica uma implantação e sua stack, estado do processo, saúde observada, instâncias, PID, tempo de atividade, CPU e memória. Pesquise pelo nome do aplicativo ou da stack, ou filtre pelo estado do processo. Limpar esses filtros restaura o inventário dentro da stack selecionada.

Para um aplicativo local, **Visão geral** mostra as medições de processo, os pools de processos declarados, o estado de compilação do watch (**Watch desativado**, **Watch não confirmado**, tentativa de compilação versus geração aceita e **Última atualização com falha vista aqui** após a recuperação) e verificações de integridade. **Logs** mostra suas entradas de log e filtros de nível, abrindo diretamente para o runtime selecionado e preservando seus filtros de lista anteriores quando você retorna. **Métricas** carrega seu histórico quando aberto. Operadores com as permissões correspondentes podem iniciar um aplicativo parado, reiniciar ou parar um em execução, ou atualizar as observações. Uma proteção compartilhada de comando pendente na guia abrange **Aplicativos**, detalhes do aplicativo e **Topologia** (mantendo um bloqueio em andamento por identificador para que cliques simultâneos em um processo não dupliquem comandos, e exigindo uma nova geração de inicialização — não apenas uma alteração de PID — para confirmar **Reiniciar**); os erros permanecem com escopo limitado àquele projeto, stack e identificador. Se um comando atingir o tempo limite ou perder sua confirmação RPC, o Console recomenda verificar o processo antes de tentar novamente e atualiza o inventário em vez de reportar a falha como certeza. Ações remotas de ciclo de vida pertencem à stack de destino.

### Stacks {#stacks}

**Stacks** exibe cartões para o escopo atual, incluindo status do runtime, aplicativos online e configurados e contagem de nós.

Abra uma stack para inspecionar seu runtime. O resumo mostra a prontidão, a cobertura (incluindo `X/Y nodes observed` quando o inventário de aplicativos é parcial), a saúde da replicação (sinalizando `Check replication on N node(s)` quando um nó reporta severidade ou um último erro mesmo com uma fila atual) e quaisquer falhas observadas ou problemas de preservação (`Not ready`). **Runtime** lista aplicativos e infraestrutura juntamente com uma alternância **Detalhes do processo** que mantém as colunas de PID, tempo de atividade e instância única recolhidas até serem solicitadas. **Releases e histórico** carrega evidências de inicialização e resultados registrados sob demanda ao ser aberta e consulta o estado da release apenas enquanto ativa. **Configuração** mostra a declaração e a política de infraestrutura. Para um operador com permissão de alteração, esta guia é **Configuração e ações**. Iniciar, implantar e parar seguem os fluxos normais de revisão e autorização.

Uma stack com uma parada assinada confirmada oferece **Retomar aplicativos instalados** aos operadores. A página de detalhes mostra o recibo de cada destino, os aplicativos confirmados e o motivo da falha. Após uma recuperação parcial ou um recibo legado, **Revisar nova parada…** abre o inventário para uma nova revisão. Consulte [Retomar aplicativos instalados](./projects.md#resume-installed-applications).

**Diagnosticar**, em um cartão de stack ou em sua página de detalhes, abre um relatório de prontidão sob demanda. Ele é separado de Iniciar: nunca provisiona serviços, inicia aplicativos, executa comandos de integridade de contêineres nem aplica migrações. O indicador de progresso aparece imediatamente; os resultados trazem um horário de observação, motivos individuais e próximas ações. **Precisa de atenção** oculta verificações confirmadas. Uma atualização com falha mantém o relatório anterior e o marca como desatualizado.

O relatório distingue **Verificado**, **Alteração planejada**, **Bloqueado** e **Não verificado**. Um contêiner PostgreSQL ausente pode ser uma criação planejada; um nome pertencente a outra stack ou uma porta ocupada é um bloqueio. Imagens ausentes exigem um pull; volumes nomeados ausentes iniciarão vazios. Bind mounts ausentes bloqueiam a inicialização em vez de serem tratados como um diretório de configuração vazio utilizável.

O diagnóstico somente leitura usa declarações de bootstrap salvas e a configuração estática atual do aplicativo. Declarações ausentes ou alteradas permanecem não verificadas. Administradores podem usar **Atualizar declarações…**, que importa explicitamente código confiável do projeto em processos isolados, e então repetir o diagnóstico. Essa é uma permissão independente da visualização do relatório.

A primeira implementação verifica os pré-requisitos locais do Docker. Para stacks remotas, valida a configuração e o posicionamento, mas deixa explicitamente os pré-requisitos do host de destino não verificados; nunca usa o Docker desta estação de trabalho como evidência para um nó remoto. Use o diagnóstico de Nós e `omnitron infra inspect project/stack` para obter as evidências complementares de RPC e de serviços do host. Credenciais de banco de dados, esquema, migrações e inicialização bem-sucedida do aplicativo permanecem fora dessa verificação.

As proporções de stacks e aplicativos significam **em execução / configuradas** e **implantações online / configuradas**, respectivamente. Um projeto com uma stack remota em execução e uma stack local parada mostra `1/2 stacks`, e seis aplicativos declarados em ambas as stacks mostram `6/12 apps`. Selecionar apenas a stack local resulta em `0/1` e `0/6`. O rodapé e o painel leem stacks e aplicativos da mesma resposta de inventário; respostas tardias não podem substituir os contadores de outro espaço de trabalho. Observações com falha mantêm suas contagens com um marcador de desatualizado. O menu do espaço de trabalho mostra os totais de stacks configuradas para projetos inativos em vez de apresentar um status não observado como ativo.

O cartão de release de uma stack local rotula sua escolha durável como **Release para a próxima inicialização**. Abra **Implantar release…** para verificar uma release. **Preparar release** verifica seus arquivos antes de uma janela de manutenção. Se as declarações da candidata estiverem ausentes ou desatualizadas, um administrador pode escolher **Atualizar declarações…** para aquela release e stack. A caixa de diálogo verifica a admissão novamente após a captura. **Inspecionar stack** abre o destino quando seus processos atuais precisam parar.
Após uma parada confirmada, **Implantar** inicia o código selecionado. Para evitar inicializações duplicadas ou novas tentativas acidentais enquanto uma inicialização está em andamento, a caixa de diálogo de implantação de release combina uma referência de despacho síncrona com um marcador `sessionStorage` por guia e por operador (`omnitron.submitted.*`) e exibe um temporizador de tempo decorrido em tempo real (`role="timer"` com `aria-live="off"`, anunciando estágios incertos via `aria-valuetext`). Quando uma inicialização retorna `outcome.state === 'unconfirmed'`, a caixa de diálogo registra uma `DeploymentObservation` vinculada ao `review.digest` de 64 caracteres hexadecimais, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` e `manifestSha256`, consulta o status da stack em intervalos de 5 segundos e oferece **Verificar status da inicialização** para verificar a stack em execução sem reenviar o início. Commits de sonda de recuperação pós-gravação aceitam OIDs Git completos em letras minúsculas (SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres), e tanto o **Filtro de stack** do cabeçalho quanto as entradas de recuperação usam alturas e espaçamentos escalonados em `rem` para que os rótulos não sejam cortados com o texto do navegador em 200%. **Usar árvore de trabalho…** aparece em stacks locais paradas que permitem inicializações a partir do código-fonte. Ela inicia a stack a partir de seu diretório registrado e altera a escolha para reinicializações futuras.

Em **Revisar parada…**, habilite **Manter infraestrutura** para parar apenas os aplicativos. A confirmação se torna **Parar aplicativos**, e o inventário rotula os recursos mantidos como **Contêineres mantidos**. Com a opção desativada, **Parar stack** remove os **Contêineres a remover** listados após a saída dos aplicativos. Alternar entre os modos descarta a revisão anterior e obtém um novo digest; a confirmação permanece desabilitada enquanto a revisão substituta estiver carregando, incompleta ou sem suporte do controlador. Um visualizador pode inspecionar o mesmo inventário, mas não pode executar nenhuma das paradas. Contêineres mantidos permanecem visíveis no diagnóstico de runtime mesmo quando o status do aplicativo é **Parado**. Nenhum dos modos limpa a release selecionada, e ambos desabilitam a retomada automática de aplicativos até uma inicialização explícita.

O ID selecionado representa a intenção de inicialização. A saúde atual do aplicativo e quaisquer evidências de release do proprietário descrevem a execução real. Um registro de transferência ou um ID selecionado por si só não pode estabelecer que todos os processos em execução carregaram aquela release. Consulte [Fixar uma stack local](./releases.md#pin-a-local-stack) para obter os limites da CLI e de recuperação de dados.

### Logs {#logs}

O visualizador global inclui logs locais e replicados das aplicações. Selecione um
identificador exato de aplicação e, opcionalmente, um nó remoto registrado. O padrão
continua sendo o log do daemon; escolher **All Apps** remove esse filtro de aplicação.

**Nodes → Diagnostics → Running on this node → Logs** leva tanto a aplicação quanto
o nó do registro para `/logs?app=…&node=…`. Isso funciona para aplicações cujo projeto
de produção não está registrado na máquina local. Os mesmos diagnósticos mostram o
veredito de saúde e as verificações individuais de cada aplicação, separadamente do
status do seu processo: um processo online ainda pode ter uma fila de e-mails com problemas.

Os diagnósticos informam o transporte RPC, a autenticação, o frescor do heartbeat e os tempos de nova tentativa separadamente do backlog de replicação e das confirmações. Falhas de leitura preservam sua causa em vez de aparecerem como uma fila vazia ou um nó não examinado. Reparos históricos mostram contagens separadas de itens verificados/restaurados; um diário de reconciliação ilegível permanece como um aviso. A mesma interpretação está disponível por meio de `omnitron node check <id>`; consulte [diagnósticos operacionais](./diagnostics.md#rpc-connection-and-replication).

Os diagnósticos separam o canal de replicação do relay de telemetria opcional. Todo nó
atualizado expõe sua observação de relay: um controlador pode informar um agregador de
banco de dados local; um worker informa explicitamente **not applicable** e aponta
para a replicação durável. Um endpoint ausente em um backend mais antigo permanece
**unavailable**, assim como erros de autenticação e conectividade. A CLI e o Console
interpretam o mesmo contrato; uma ausência nunca se torna uma leitura inventada de
integridade ou de perda zero.

O modo ao vivo consulta `OmnitronLogs.streamLogs`; intervalos de tempo e páginas mais
antigas usam `queryLogs`. Ambos aplicam os mesmos filtros de nó, aplicação, nível e
rótulo. A paginação do histórico congela os limites `from` e `to` e relê a linha de
fronteira em cada página; se o histórico mudar sob o cursor, o Console solicita que
você atualize a visualização em vez de pular ou duplicar entradas. Limpar os filtros
preserva os parâmetros de URL do projeto e da stack selecionados. A busca por aplicação,
nó e mensagem permanece visível. **Filters** expande rótulos, níveis, intervalos de
tempo e o comando da CLI copiável; sua contagem mostra os grupos de filtros avançados
ativos mesmo quando recolhido. Recolher esse painel não redefine a consulta. As
mensagens ocupam uma linha separada em telas estreitas e expandem com Enter, Espaço ou
um ponteiro, incluindo entradas sem metadados estruturados. As cores de texto e
severidade seguem o tema claro ou escuro ativo.
A busca corresponde ao texto literal da mensagem nos registros armazenados. O filtro de nível corresponde exatamente a cada nível selecionado nas visualizações ao vivo e históricas. Escolha `unknown` para encontrar mensagens cuja origem não forneceu uma severidade reconhecível. Para a mesma seleção em um nó remoto, use `omnitron logs <app> --node <node> --level unknown`. Um filtro hierárquico da CLI como `--level warn` também inclui severidades mais altas. Expanda uma linha para inspecionar o nó de origem, os metadados estruturados e — quando um `traceId` estiver presente — ir diretamente para esse rastreamento distribuído em **Traces** sem perder seus filtros de log.

O controle de cópia fornece `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
para o escopo de aplicação/nó selecionado. Os filtros de busca, nível e tempo não são
incluídos nesse comando base; `--grep` na CLI é uma expressão regular. Use
**Clear filters** para limpar os filtros de log ativos sem perder o workspace
selecionado.

Administradores cujo papel inclui `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` também veem **Reset history** em **Logs**. A
confirmação usa o `ReviewDialog` do Prism com uma frase de confirmação digitada
(`RESET LOGS` ou `RESET BOTH`) e oferece **Check audit record** caso a resposta de
confirmação seja perdida, correspondendo a [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métricas {#metrics}

**Metrics** usa gráficos do Prism para CPU e memória residente, com janelas de 5 minutos,
15 minutos e 1 hora. Os buckets são médias de 10 segundos, 30 segundos e 1 minuto,
respectivamente. Os rótulos de tempo usam o fuso horário local do navegador; os valores
em bytes usam unidades binárias (KiB, MiB, GiB). A CPU não é limitada a 100%.

No workspace do sistema, os cartões resumem os processos do controlador. Em um projeto, eles contabilizam as aplicações em suas stacks selecionadas, usando o mesmo inventário de **Applications**. Os históricos preservam a identidade da métrica, da aplicação e do nó relator. Aliases de stacks remotas são resolvidos a partir das implantações de stack e do registro de nós; um nome de aplicação coincidente em outra máquina não é incluído. Os totais por aplicação são o padrão; linhas de processos filhos são opcionais e não devem ser somadas aos totais do processo pai.

- Selecione um chip de série com o ponteiro ou teclado para ocultá-lo/exibi-lo e compare diretamente as fontes rotuladas de CPU e memória (incluindo leituras compactas acessíveis em viewports móveis).
- **Data** abre uma tabela rolável por teclado com último valor, média, pico, contagem
  de amostras e horário da última amostra. Média e pico descrevem os buckets retornados,
  não extremos brutos em nível de evento.
- Buckets ausentes interrompem a linha. Uma janela vazia e uma consulta com falha possuem
  estados diferentes; atualizações com falha mantêm o gráfico anterior com um aviso
  visível. Os diagnósticos de armazenamento também separam a limitação intencional de
  arquivamento sob pressão de disco (`sampledOut`, exibida nos detalhes de status sem um
  aviso) das perdas por estouro de buffer (`droppedSamples`).
- **Live** controla a sondagem a cada 10 segundos. A atualização manual permanece disponível.
  Alterar o escopo ou a janela carrega essa seleção uma vez, mesmo quando o modo Live
  está pausado.
- A ingestão de logs é explicitamente global para o daemon. O painel opcional **Log store**
  mostra contagens cumulativas para todos os projetos, independentemente da janela de
  tempo selecionada. A varredura do armazenamento ocorre somente enquanto o painel está
  expandido, no máximo uma vez por minuto automaticamente.
- Administradores com `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` podem abrir **Reset history** em **Metrics** para
  visualizar e truncar o histórico de métricas do controlador (`RESET METRICS` ou
  `RESET BOTH` no `ReviewDialog`), com **Check audit record** disponível caso a
  resposta seja desconhecida.

Use o [Dashboard Builder](#dashboard-builder) em qualquer workspace para compor painéis.
**Metrics** e **Dashboard Builder** compartilham um único leitor de histórico, portanto
alterar o intervalo de tempo não busca novamente o inventário de processos, as contagens
de logs ou o status de armazenamento.

### Topologia {#topology}

A ação **Workspace** abre o [editor de alvos](./topology.md): rascunhos versionados,
validação de posicionamento, o painel **Replica capacity** (com **Add replicas to draft**
quando `capacity` da stack está declarada), evidências de conexão e aceitação revisada.
Alvos aceitos são separados da configuração de implantação e reinicialização; migrações
em tempo de execução não são executadas pelo editor.

`/topology` é um diagrama de implantação construído a partir de `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Ele mostra as máquinas,
aplicações, serviços provisionados e gateway da stack selecionada. As arestas representam
propriedade/dependências de serviço declaradas, não tráfego de rede observado. Uma leitura
incompleta é rotulada explicitamente.

O grafo abre em uma escala de fácil leitura (100% quando um cartão cabe), em vez de
encolher todas as implantações para caber na janela. Cartões compactos do Prism mostram
nome, estado e leituras principais; listas de processos, identificadores de imagem e a
configuração completa permanecem no inspetor. Grafos de dependência usam raias de
consumidor/provedor com um canal de roteamento nítido; em telas estreitas, eles se tornam
uma única coluna. Grafos sem evidência de dependência usam uma grade compacta. O inspetor
de Conexões explica a evidência de cada vínculo.

A barra de ferramentas fornece busca de nós, visualizações em grafo e em lista, zoom,
bloqueio de posicionamento, tela cheia e atualização. **Fit graph** exibe todos os nós.
Clique na porcentagem para voltar a uma escala de fácil leitura. Arraste a tela para
deslocar a vista, faça o gesto de pinça para aplicar zoom ou segure Ctrl/Command enquanto
rola para aplicar zoom. Quando a tela está em foco, as teclas de seta deslocam a vista,
`+` e `-` aplicam zoom, `0` ajusta o grafo à tela e `1` restaura uma visualização em
escala de fácil leitura. O minimapa tem uma margem interna ao redor de sua viewport e
aparece quando a tela tem espaço suficiente, inclusive quando um inspetor está aberto.

Arraste um cartão para reposicioná-lo. Um cartão em foco se move com as teclas de seta.
Segure Shift para movê-lo mais longe. **Lock node positions** evita movimentos acidentais.
Os posicionamentos persistem entre sondagens e recarregamentos neste navegador para o
projeto e a stack selecionados. **Arrange nodes** limpa esses posicionamentos e restaura
o layout responsivo. Pesquisar ou selecionar um nó o traz para a área visível em uma
escala confortável. Deslocar um cartão modifica somente a sua localização no mapa.

Os vínculos declarados usam portas distintas e contornam cartões intermediários.
Dependências compartilhadas usam trilhas separadas. Conexões entre cartões na mesma coluna
usam o espaço livre ao lado deles. Telas largas posicionam grupos de implantação lado a
lado. Telas estreitas apresentam uma única coluna. Selecione um nó para destacar seus
vínculos imediatos ou escolha **Focus links** para isolá-los. Abra **Connections** para
ver a evidência registrada. Se um cartão bloquear uma rota, seu relacionamento continuará
disponível nessa lista.

Selecionar um nó abre um inspetor ao lado do grafo em janelas largas e uma folha modal em
janelas estreitas. As abas do Prism oferecem visão geral, conexões, configuração, métricas
e logs quando disponíveis. O histórico de CPU/memória para aplicações locais vem do serviço
de métricas, não de amostras inventadas quando a gaveta é aberta. As leituras são
atualizadas com a sondagem; alterar o escopo limpa a seleção anterior. Capacidade de host
desconhecida não é renderizada como um medidor. Os controles locais de ciclo de vida seguem
as permissões do Console; aplicações remotas continuam sendo gerenciadas por meio da
stack proprietária.

### Contêineres {#containers}

`/containers` no workspace do Omnitron mostra o inventário Docker deste controlador,
incluindo contêineres do plano de controle e contêineres não atribuídos. Em um projeto,
**All stacks** mostra os contêineres locais pertencentes a esse projeto e links para suas
stacks remotas. A seleção de uma stack local restringe a tabela aos seus rótulos de
propriedade registrados. **Local total** conta as linhas nesse escopo.

Selecionar uma stack remota ou de cluster mostra a infraestrutura somente leitura agrupada
por nó, com as mesmas observações da página de detalhes da stack. Cada linha disponível
exibe o serviço e o contêiner, com suas portas informadas, ciclo de vida, integridade e
configuração. Um nó pode informar um inventário vazio. Um inventário indisponível mostra
sua cobertura e qualquer motivo informado. Expanda **Configured services** para inspecionar
declarações cujo estado em tempo de execução ainda não foi observado.

O acesso direto carrega localizações de stack ausentes por meio do armazenamento
compartilhado de projetos. Localizações desconhecidas mostram um estado de carregamento;
leituras com falha explicam o erro e oferecem Retry. A página nunca trata metadados de
stack indisponíveis como prova de que não existem stacks remotas. A barra de status
gerencia a atualização contínua, e leitores concorrentes compartilham uma única
requisição.

O inventário mostra o status observado, imagem, integridade, portas publicadas e escopo.
**Not reported** não comprova integridade, e **Not ready** inspeciona a sonda nativa mais
recente do contêiner (`probeIssue`) independentemente da integridade agregada do Docker.
Abra **Check space** para inspecionar as margens de volume do host, os limites de gravação
do MinIO (com proteções contra snapshots expirados para que estimativas obsoletas não
possam ser reutilizadas) e reservas em lote de armazenamento ativas ou pausadas.
Inspecione os logs a partir de uma linha. Iniciar, parar, remover e carregar logs vinculam
cada mutação ao ID Docker exato do contêiner revisado (`expectedContainerId`), mostram o
progresso no contêiner afetado, reconciliam respostas não confirmadas entre atualizações e
evitam ações duplicadas concorrentes para que um clique obsoleto não atue sobre um
contêiner recriado. Após uma requisição de ciclo de vida, o Console atualiza o inventário
observado antes de habilitar outra ação. Um tempo limite esgotado ou RPC desconectado
significa que a confirmação está indisponível: a operação pode já ter sido concluída. O
Console exibe essa incerteza e nunca reenvia a mutação automaticamente. Se a atualização
também falhar, a tabela mantém o último inventário com um erro de leitura separado;
inspecione o estado atual antes de tentar novamente. Outras falhas preservam o motivo
informado. As ações de ciclo de vida continuam obedecendo a papéis e propriedade. Um
indicador **Read only** explica restrições de cluster ou plataforma; coloque o foco nele
para inspecionar o motivo.

### Implantações {#deployments}

Abra **Implantações** no workspace do sistema para ver as transferências e as inicializações registradas entre projetos. Escolha um projeto ou uma stack para filtrar a tabela. Uma stack registrada com um proprietário conhecido traz um link para a stack desse projeto. Abra **Stacks** para inspecionar o estado atual, **Releases** para selecionar uma build ou **Auditoria** para consultar o histórico completo de eventos.

A tabela padrão mostra a inicialização registrada mais recente por stack, incluindo a origem, o agente e a release quando registrados. Ela não comprova o que está em execução no momento. A tabela separada de aplicativos legados preserva registros mais antigos, cujos rótulos de versão solicitada e status de sucesso não estabeleciam uma implantação de artefato. Seu caminho de mutação antigo está desativado tanto no RPC quanto no Console; use o fluxo de trabalho de release/stack para implantar ou retornar a uma release anterior.

As observações de transferência seguem o projeto e a stack selecionados, incluindo configurações importadas. Cada linha mostra o nó, o aplicativo, a última fase e a mensagem de diagnóstico. **Detalhes da transferência** expõe o ID da operação, o horário da observação e qualquer ID de release. Uma observação obsoleta ou interrompida indica que a conclusão é desconhecida. Controladores anteriores podem retornar observações sem atribuição, que possuem uma lista expansível separada. A página solicita apenas as visualizações permitidas para o usuário atual. A CLI expõe as mesmas observações por meio de `omnitron stack progress`.

### Alertas {#alerts}

Abra **Alertas** na navegação global para visualizar alertas em todos os workspaces. Quando a barra de status exibir uma contagem de disparos, selecione-a para ir diretamente para **Alertas ativos** em `/alerts#firing`. Isso também funciona a partir de um workspace de projeto. O link da barra de status exige permissão para ler o resumo de alertas, os alertas ativos e as regras.

As notificações da área de trabalho e sonoras usam a permissão de leitura de alertas ativos. A primeira leitura bem-sucedida registra o que já está disparando. Alertas subsequentes na severidade selecionada em **Configurações**, ou acima dela, podem notificar você em qualquer página, incluindo uma aba em segundo plano. Revogar o acesso ou sair da sessão descarta as leituras pendentes. Uma sessão recém-autorizada começa com sua própria lista de alertas ativos.

A lista ativa mostra até os 100 alertas disparados mais recentes, com severidade, mensagem e horário de disparo. Um alerta reconhecido permanece na lista até ser resolvido. Se os alertas forem normalizados antes de você abrir o link, a seção indicará que não há alertas ativos. Reconhecer um alerta e editar sua regra exigem, cada um, a permissão correspondente; atualizações e exclusões de regras passam um `expectedRevision` otimista para que edições simultâneas falhem de forma limpa em vez de se sobrescreverem silenciosamente.

Uma gaveta unificada de **Notificações** (construída com `NotificationCenter` do Prism) combina notificações de alertas e fluxos em um único feed e sincroniza confirmações de leitura privadas por conta entre abas por meio de `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e do evento push `daemon.inbox_changed`. Os diálogos de revisão usam `ReviewDialog` do Prism para que títulos e ações de confirmação permaneçam visíveis durante a rolagem de inventários longos.

### Pipelines {#pipelines}

Abra **Pipelines** para editar definições e **Execuções** para inspecionar as etapas de uma execução registrada. O workspace selecionado filtra definições por seus alvos atuais e execuções pelos alvos salvos na admissão; você pode pesquisar execuções diretamente e inspecionar o nome original da automação de cada execução junto ao escopo do alvo. Uma definição com alvos em várias stacks aparece em cada workspace correspondente. Um recibo legado apenas com um projeto aparece em **Todas as stacks** para esse projeto. Leituras com falha em páginas posteriores preservam o `page` atual em `AdminDataTable` para que **Página anterior** continue acessível.

**Cancelar execução** exibe um aviso prévio ao cancelamento lembrando os operadores de que um processo remoto pode continuar após o cancelamento e que o cancelamento não desfaz alterações remotas. Se a resposta RPC de cancelamento for perdida ou falhar, o Console atualiza o ID da execução original e o pipeline (nunca tentando cancelar novamente de forma automática) e exibe o status observado ou a indisponibilidade junto a um alerta para verificar o trabalho remoto no nó. Tanto as linhas do histórico de execuções (mesmo sem acesso aos detalhes) quanto os detalhes da execução exibem um alerta de verificação de trabalho remoto para execuções com status `cancelling`, `cancelled` e `interrupted`. Execuções em que qualquer etapa relate `remoteOutcome === 'unconfirmed'` são rebaixadas para o estado de alerta, retêm os recibos de confirmação de build e implantação (exibindo **Não confirmado** na atividade de implantação), excluem etapas de build não confirmadas da última etapa de build concluída e rotulam os resultados das etapas (`· Script exited`, `· Remote command exited` ou `· Remote command unconfirmed`). Em uma execução interrompida, use **Inspecionar recibos remotos** para verificar o alvo ou **Continuar etapas restantes** para retomar o trabalho revisado. Fechar a gaveta de detalhes da execução restaura o foco do teclado para a área visível da tabela de histórico de execuções (ou campo de busca) quando o polling em segundo plano remove a execução de um filtro ativo, e ignora a animação de deslizamento sob `prefers-reduced-motion: reduce`.

### Traces {#traces}

`/traces` é o visualizador de traces distribuídos no escopo do sistema respaldado por `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navegar a partir do `traceId` de uma entrada de log abre e carrega os traces correspondentes diretamente em uma única consulta, preservando o contexto de navegação. A lista de traces consulta `queryTraces` a cada 15 segundos (pausando enquanto o diálogo de detalhes do trace estiver aberto, com atualização manual pelo botão da barra de ferramentas ou pela tecla `R`).

Filtre a lista de traces recentes (até 50 traces correspondentes, paginados em 10 linhas por página via `AdminDataTable`) por **Serviço**, **Operação** e **Duração mín. (ms)**, ou redefina todos os filtros com um clique. Selecionar uma linha de trace abre um diálogo modal **Detalhes do trace** renderizando **`TraceTimeline`**, mostrando o serviço de cada span, a operação, a barra de linha do tempo relativa, a duração e o chip de status `ok` / `error`. Acima da lista, **Mapa de serviços** fica recolhido por padrão atrás de seu botão de alternância; quando expandido, executa sua própria consulta `getServiceMap` a cada 15 segundos e tabela contagens de chamadas da origem para o destino, latência média e percentual de erros (destacado sempre que `row.errorRate > 0`).

### Nós {#nodes}

`/nodes` — inventário de nós da frota. Por nó:
- Status, hostname e carimbo de data/hora da última visualização.
- Barra de disponibilidade (90 dias de segmentos verde/amarelo/vermelho — respaldada por `getUptimeBar`).
- O horário mais recente registrado de verificação de integridade é atualizado junto ao status do nó, independentemente da agregação histórica mais lenta. Uma leitura de histórico indisponível mantém a última evidência e exibe um alerta.
- Teste de conectividade SSH.
- Ações por nó: drenar, remover, editar.
- Editar o host, a porta SSH, o usuário ou o método de autenticação de um nó limpa qualquer rascunho de credencial SSH inserido e bloqueia **Salvar** até que uma chave listada ou senha seja selecionada explicitamente para o novo destino; chaves descobertas nunca são selecionadas automaticamente. Renomear um nó mantém suas credenciais armazenadas. Substituir uma chave criptografada exige uma nova frase secreta ou a marcação explícita da opção para remover a frase secreta armazenada. Perder o acesso à descoberta de chaves limpa apenas os campos de chave e frase secreta.
- **Diagnosticar** informa a participação no cluster, aplicativos não saudáveis do nó (expirando verificações de prontidão obsoletas em vez de apresentar aprovações antigas como atuais) e as operações de destinatário anunciadas por esse backend; filtros de nós não saudáveis mantêm o foco durante a investigação de diagnósticos com escopo definido. Evidências de participação ausentes de um daemon mais antigo são exibidas como desconhecidas.

Em **Nós → Atualizações de backends gerenciados**, um administrador escolhe a build e a ordem dos servidores. **Preparar a partir do catálogo do controlador** distribui um runtime selado correspondente para cada servidor. A preparação retorna um link imediatamente e mostra o progresso da qualificação, um cronômetro decorrido ao vivo, chips **Atual na pré-verificação** e `preflightSelectionRevision` em **Detalhes de proprietário e rollback**. Revise o candidato, o proprietário e o alvo de rollback de cada servidor antes de escolher **Aplicar plano revisado**. Parâmetros de URL `?rollout=` repetidos ou em branco são rejeitados com uma redefinição para **Rollout mais recente**; uma proteção por aba com `sessionStorage` + trava de requisição em andamento bloqueia cliques duplicados em planejar/aplicar durante a reconciliação, descarta recibos obsoletos ou regressivos (`discardSuperseded`), oferece os controles **Verificar status** e **Acompanhar solicitação** e atualiza a tabela de nós automaticamente assim que um rollout atinge um estado terminal. Visualizadores podem reabrir o recibo para ver o que foi concluído e onde a execução parou. Consulte a [transferência de frota](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) para preparação de artefatos, comandos de CLI e recuperação.

### Backups {#backups}

Abra **Infraestrutura → Backups** (`/backups`, escopo do sistema) para inspecionar a cobertura de backups, registros de arquivos e recibos de operação sem executar mutações. A página exige pelo menos uma das permissões `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Tanto **Backups** (`/backups?tab=archives|operations`) quanto **Configurações** (`/settings?tab=sessions|security|notifications`) oferecem suporte a URLs `?tab=` salváveis nos favoritos, histórico Voltar/Avançar do navegador e fallback com base em permissões; **Configurações** carrega sessões ativas sob demanda. Cada aba carrega de forma independente ao abrir com um botão manual **Atualizar** e oculta as linhas anteriores caso uma leitura falhe:

- **Cobertura** (`getBackupStatus`): avisos de pausa de admissão ou operação não confirmada, agendamentos configurados (próxima execução, resultado da última passagem, falhas, contagens ignoradas e excluídas), exclusões agendadas e cobertura por stack.
- **Arquivos** (`listBackups`): tabela pesquisável por origem, banco de dados, bucket ou ID do arquivo com data em UTC e tamanho, indicando explicitamente origens legadas não registradas e escopo de corpo de objeto.
- **Operações** (`listOperations`): recibos de backup/restauração pendentes e revisados, incluindo IDs de operação e estados `Reviewed · outcome still unknown`.

Os registros de arquivos e nomes de agendamentos exibidos vêm do índice do controlador; eles não verificam a acessibilidade do destino nem comprovam a prontidão para restauração. Use [`omnitron backup`](./cli.md#backups) para mutações e recuperação operacional.

### Projetos {#projects}

`/projects` é o registro de projetos no escopo do sistema, atualizado a cada 15 segundos enquanto a aba está visível e espelhado pelo seletor de workspace no cabeçalho. Pesquise projetos registrados por nome ou caminho; cada cartão exibe o nome de exibição e o identificador de registro do projeto, as contagens de stacks ativas em relação ao total de stacks registradas (separando fontes de configuração primárias e importadas), o caminho absoluto do diretório, as stacks habilitadas e o tempo desde o registro; selecionar o cartão abre o workspace daquele projeto. As edições de registro protegem contra revisões desatualizadas quando os metadados do projeto mudam simultaneamente.

As ações disponíveis seguem as permissões de `OmnitronProject`:

- **Criar projeto** (`reviewProjectCreation` e `createProject`) — gera a estrutura inicial de um projeto revisado.
- **Adicionar projeto existente** (`addProject`) — registra um diretório de repositório existente que contém uma configuração do Omnitron (após pré-visualizar com `omnitron init --existing --check`).
- **Importar stacks** (`importConfiguration`) — anexa configurações de stack de subdiretórios ao projeto selecionado.
- **Configurações do projeto** (`updateProject`) — atualiza o caminho do repositório registrado e lista as configurações de stack anexadas.
- **Remover registro** (`removeProject`) — remove o registro do projeto sem excluir quaisquer arquivos ou recursos retidos em disco, exibindo os motivos de bloqueio (incluindo `runningStacks > 0`) quando a remoção está bloqueada.

### Sistema {#system}

Abra `/system` para inspecionar o host que executa um daemon. **Host** seleciona o daemon conectado ou um nó registrado na malha quando a sua função permite leituras remotas. O nó selecionado e a aba de detalhes ficam na URL. Cada leitura identifica o host que reportou, o horário da coleta e a duração. **Ao vivo** consulta a cada cinco segundos enquanto a aba está visível. Pause para comparar números ou use **Atualizar snapshot do sistema** para uma única observação.

No Omnitron 0.4.15, **Inspecionar armazenamento** abre as leituras de hardware quando o host selecionado reporta uma falha. Na aba **Armazenamento**, o estado do hardware e a capacidade do sistema de arquivos permanecem visíveis de forma independente. Você pode ver quantos membros do espelho estão sincronizados mesmo quando um sistema de arquivos tem bastante espaço livre. Veja [Diagnosticar um espelho degradado](diagnostics.md#host-storage-health).

O controlador solicita ao nó selecionado o seu próprio snapshot pela malha autenticada. Ambas as pontas devem suportar essa leitura. Se um nó mais antigo recusar a credencial da malha, a página informa o nome do nó e a permissão a verificar. Um visualizador pode selecionar um nó. A credencial do nó só pode responder pelo seu próprio host.

Carga da CPU, memória comprometida, o ponto de montagem mais cheio e a taxa de transferência da rede compartilham um resumo compacto. **Visão geral** inclui o tempo de atividade do host e do daemon, memória do processo, o build reportado e carga expansível por núcleo. **Armazenamento** lista todos os pontos de montagem reportados por utilização com seus bytes disponíveis. **Rede** lista as interfaces externas reportadas com ambas as famílias de IP e a velocidade do link. Em peers atualizados, a taxa agrega as interfaces externas ativas assim que há amostras disponíveis. Peers mais antigos reportam seu escopo original de amostragem de rede.

Um snapshot parcial nomeia cada coletor ausente e o respectivo motivo. Um peer indisponível mantém sua última observação com um aviso. Trocar de host limpa a leitura anterior. Um snapshot com mais de 15 segundos é marcado como desatualizado. Um relógio remoto mais de 15 segundos adiantado é reportado separadamente. A CLI e os agentes podem obter o mesmo snapshot com `omnitron --json system --node <id>`.

### Construtor de Dashboards {#dashboard-builder}

Abra `/dashboard-builder`, selecione um dashboard e escolha **Editar layout**. **Adicionar painel** permite escolher contagens de aplicações e totais de recursos, histórico retido de CPU ou memória, falhas e reinicializações, runtime do controlador ou alertas disparando. Defina o título, a largura e o nome exato opcional da aplicação. Um painel de aplicação acompanha o projeto e a stack selecionados. Painéis do controlador identificam seu escopo explicitamente.

Use as opções de um painel para editá-lo, movê-lo para antes ou depois (incluindo movimentos diretos pelo teclado com proteção contra conflitos de edições simultâneas de layout) ou removê-lo. Essas ações funcionam pelo teclado. Os cartões são reorganizados em uma única coluna em telas estreitas. A ação **Dados** de um gráfico abre as observações exatas por trás dele. Gráficos históricos usam amostras retidas com seus carimbos de data e hora originais. Amostras ausentes deixam lacunas. Uma fonte indisponível ou permissão ausente aparece no painel afetado. Uma solicitação de alerta que falhou não pode se transformar em contagem zero.

Com **Ao vivo** pausado, selecionar outra fonte de dados ou janela de histórico faz a leitura uma única vez. **Atualizar** solicita outra observação.

**Opções do dashboard → Configurações** altera o nome, o intervalo de atualização e a janela de histórico. **Novo dashboard** inicia um painel vazio. **Duplicar** cria um layout independente. **Exportar layout** e **Importar layout** transferem JSON versionado entre navegadores. As importações validam o layout e criam um dashboard separado. As edições de layout são salvas neste navegador. Se o armazenamento recusar uma gravação, exporte o layout da sessão antes de fechar. O documento contém definições de painéis e filtros. As medições e permissões vêm do Console receptor.

### Configurações {#settings}

`/settings` usa quatro abas do Prism para a conta conectada e para as preferências de alerta locais ao navegador:

- **Geral** — exibe o perfil da conta atual (nome de usuário, nome de exibição, função, ID de usuário) ao lado do cartão **Runtime do backend** (`BackendRuntimeCard`).
- **Segurança** — alteração de senha por autoatendimento validada no lado do cliente com `consolePasswordError` antes de chamar `OmnitronAuth.changePassword`.
- **Sessões** — lista as sessões ativas de `OmnitronAuth.getActiveSessions`, marca a sessão `current`, revoga sessões individuais que não sejam a atual via `OmnitronAuth.signOut` e fornece **Revogar todas as outras** quando mais de uma outra sessão está ativa.
- **Notificações** — alternâncias locais no navegador (`localStorage`) para notificações na área de trabalho (solicitando a permissão `Notification` do navegador ao habilitar), alertas sonoros e o limite mínimo de severidade (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

A seleção de tema (**Claro**, **Escuro**, **Usar tema do sistema**) fica no menu **Conta** do cabeçalho, em vez de em uma aba separada de Configurações.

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

O token de acesso é mantido em `sessionStorage` sob a chave `omnitron_token` (por meio do `SessionTokenStorage` do Prism). O logout o limpa e chama `OmnitronAuth.signOut({ sessionId })`. Os métodos `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` declaram acesso anônimo de transporte. Os IDs de sessão continuam sendo credenciais ao portador; o encerramento de sessão autenticado verifica adicionalmente a propriedade.

## RBAC na interface {#rbac-in-the-ui}

A aplicação web usa as três funções humanas do daemon (`viewer`, `operator`, `admin`) por meio de `OmnitronAccess.describe()`. A resposta é construída a partir dos decoradores RPC ativos e das regras de autorização. Não há uma matriz de funções mantida de forma independente no navegador.

| Superfície | Comportamento |
| --- | --- |
| Navegação e páginas protegidas | Exibidas somente quando o método de leitura subjacente é concedido (`/audit` exige tanto `OmnitronAudit.available` quanto `OmnitronAudit.list`; `/pipelines` do projeto exige `OmnitronPipelines.listWorkspace`; `/backups` exige qualquer permissão de leitura de `OmnitronBackups`) |
| Controles e diálogos de mutação | Ocultados quando a capacidade RPC correspondente está ausente |
| Acesso | Exibe as concessões de métodos da conta atual; controles de contas de administrador exigem suas próprias concessões |
| Workspace SSH | Somente administrador, com verificações de sessão ativa e propriedade em cada operação |
| Configurações | Preferências atuais de conta/sessão e alterações de senha |

`useAccess()` e `Can` consomem capacidades tipadas `service.method`; `AccessBoundary` usa a entrada de autenticação somente de guarda do Prism. Verificação ausente ou com falha não concede nada. O daemon aplica cada solicitação de forma independente. Veja [Acesso ao Console](./access.md) para limites e pontos de extensão.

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

Os canais são validados em relação a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — nomes desconhecidos retornam `400 Bad Request`), e `unsubscribe()` não recebe argumentos porque libera a assinatura do peer chamador. O Console usa dois transportes para uma única API Netron. Chamadas tipadas como `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usam o transporte HTTP em `/netron/` (distinguindo quedas ambíguas de transporte de falhas confirmadas com `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Eventos push usam o transporte WebSocket em `/ws`. O navegador autentica seu peer Netron e assina por meio de `OmnitronEvents`.

A aplicação web assina por meio de um único `DaemonWsClient` (`src/netron/ws-client.ts`) que alimenta o store compartilhado em tempo real. A barra de status mantém uma assinatura por todo o Console autenticado, incluindo entrada direta em Acesso, Arquivos ou Terminal. As assinaturas de página compartilham a mesma conexão; sair de uma página não desconecta a barra de status.

**Ao vivo** significa que tanto a autenticação quanto a assinatura de eventos foram bem-sucedidas. **Polling** significa que o push está indisponível e o polling limitado fornece as atualizações. Liberar o último consumidor redefine o estado da conexão imediatamente; uma página conectada anteriormente não pode deixar para trás um indicador Ao vivo desatualizado. O encerramento de sessão e as sessões revogadas fecham suas assinaturas. Essas regras se aplicam a toda função autorizada.

## Modos de compilação e execução {#build--run-modes}

### Modo de desenvolvimento {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

O cliente RPC usa uma `baseUrl` relativa, portanto o servidor de desenvolvimento do Vite
faz o proxy do daemon para ele (veja `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP do daemon) e `/ws` → o transporte
Netron WebSocket do daemon na porta `:9802`. O daemon já deve estar
em execução (`omnitron up`).

O servidor de desenvolvimento fica propositalmente na porta `9810`, fora da faixa `9800`–`9803`.
Antes, ele solicitava a porta `9802` — a porta WebSocket do daemon —, o que o impedia
de iniciar enquanto o daemon com o qual ele precisa se comunicar estivesse em execução,
e seu próprio proxy `/ws` apontava de volta para si mesmo. Entre com a mesma conta que você usa na
compilação de produção — a migração `001_initial_schema` cria um único
usuário `admin` com senha `admin` na primeira inicialização do daemon, e a
senha deve ser alterada em Settings → Security antes de qualquer exposição externa. A inicialização do Console recorre a loopback enquanto essa credencial inicial permanecer em uso. Um master recusa o registro público via TCP/HTTP/WebSocket até que a verificação de credenciais confirme que a credencial inicial não é mais aceita; uma verificação indisponível também recusa a publicação.

### Compilação de produção {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

O pacote compilado é gerado em `webapp/dist/`. Ele **não** é servido
diretamente pelo daemon — `omnitron webapp start` inicia um
contêiner `omnitron-nginx` que monta `dist/`, o serve na porta
`:9800` e faz proxy reverso de `/netron/*` para o listener HTTP do daemon
(`:9801`) e de `/ws` para seu transporte WebSocket (`:9802`).

Um contêiner nginx em execução pode ler esse diretório diretamente. Para validação
enquanto o Console estiver servindo tráfego, use a [compilação isolada](#publishing-console-updates)
a partir da raiz do repositório Omni. O diretório de saída precisa ser novo.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Ative o backend e o frontend juntos quando uma alteração adicionar serviços RPC.
`OmnitronAccess` e `OmnitronTerminal` são registrados durante a inicialização do master;
copiar os ativos do navegador não os ativa. Planeje o reinício do daemon considerando
as cargas de trabalho supervisionadas, verifique os novos serviços pela CLI e então troque os
ativos servidos. Mantenha o frontend anterior disponível para reversão.

Antes do reinício, registre o status de cada aplicação e o estado dos processos filhos,
não apenas a contagem agregada online. Verifique se os executáveis nativos ainda existem,
se o grafo de dependências instalado resolve a instância pretendida do Titan e
se as verificações imutáveis de tempo de execução passam. Processos de longa duração podem permanecer saudáveis
mesmo depois que suas dependências em disco se tornaram incompatíveis com uma nova inicialização.

Preserve o backend anterior, o frontend, a configuração, um snapshot consistente do banco de dados,
os lockfiles e os artefatos reais de dependência. Apenas uma revisão de código-fonte ou um
manifesto de hashes não consegue reconstruir um runtime vinculado ao desenvolvimento não arquivado.
Não substitua o hash de integridade antigo de um experimento para admitir novas dependências;
registre uma continuação distinta e mantenha seus resultados anteriores.

Após a ativação, verifique as permissões efetivas com `omnitron access show`,
compare cada processo que estava em execução anteriormente com a linha de base e verifique a integridade
da aplicação além do status do processo. Teste as visualizações de admin, operator e viewer,
a revogação de sessão e uma conexão SSH verificada de forma independente. Confirme que
as alterações de confiança e os eventos do ciclo de vida do terminal aparecem em Audit. Remova contas
de teste temporárias e feche os shells de teste após a verificação.

### Abrir o aplicativo web {#open-the-webapp}

| Comando | Efeito |
| ------- | ------ |
| `omnitron webapp build` | Compila o pacote (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Inicia o contêiner `omnitron-nginx` servindo arquivos estáticos + gateway (`-f`/`--force` o recria) |
| `omnitron webapp stop` | Para e remove o contêiner nginx |
| `omnitron webapp status` | Informa se o contêiner do console está em execução / saudável |
| `omnitron webapp open` | Abre o aplicativo web em execução no navegador do sistema (inicia primeiro se estiver parado) |

Todos os comandos de ciclo de vida do Console oferecem suporte a `--json` com um único resultado estruturado e
sem texto de progresso. Uma etapa subsequente que falhe após uma inicialização bem-sucedida é relatada como
`outcome: "applied"`, em vez de sugerir que o Console foi parado novamente.
Use `omnitron --json webapp status` para inspecionar o estado observado do contêiner;
veja [Saída da CLI e resultados do ciclo de vida](./cli.md#webapp-console-ui).


## Seletor de projetos {#project-switcher}

O cabeçalho exibe o espaço de trabalho indicado pela URL atual. Use o menu de espaço de trabalho para revisitar um projeto. Abrir um link para outro projeto leva você ao proprietário do recurso, mesmo em uma nova aba. O botão Voltar do navegador retorna ao endereço anterior e ao seu filtro de stack.

## Dados vazios e indisponíveis {#empty--error-states}

Um inventário concluído com zero entradas exibe um estado vazio. Uma falha na leitura inicial
exibe o erro correspondente e uma ação para tentar novamente. Quando uma atualização falha após um
sucesso anterior, as páginas que mantêm a última observação a marcam como desatualizada.
A negação de acesso limpa as leituras protegidas na visualização afetada. Uma resposta tardia
da visualização anterior não pode preenchê-la novamente. Verifique o espaço de trabalho atual
e a permissão antes de tentar novamente.

## Características de desempenho {#performance-characteristics}

- **Divisão de código (code-splitting)** — cada página usa `React.lazy`.
- **HMR** — Vite + SWC; instantâneo em desenvolvimento.
- **Polling + push** — as páginas consultam o daemon em intervalos regulares e
  o armazenamento em tempo real compartilhado com `zustand` aplica os eventos enviados por push; sem
  camada de cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` vinculam o polling em `useLayoutEffect` (atualizando as referências de callback
  apenas após renderizações confirmadas) para que o `<Suspense>` do React desconecte os temporizadores e
  pause as leituras em segundo plano enquanto uma visualização estiver suspensa ou oculta, e os leitores
  de inventário montados permaneçam disponíveis durante os polls na fase de layout.
- **WebSocket** para assinantes de `OmnitronEvents` — um
  socket `DaemonWsClient` por aba.

## Adicionando uma nova página {#adding-a-new-page}

1. Coloque a página em `src/pages/` e registre sua rota lazy em `src/routes/index.tsx`.
2. Declare o escopo de sistema ou de projeto da página, as permissões RPC exigidas e o suporte a filtro de stack em `src/routes/navigation.tsx`. A barra lateral, a paleta de comandos e o guarda de rota leem a mesma definição. Use o construtor compartilhado de URL de espaço de trabalho para links de recursos.
3. Faça a leitura por meio do serviço tipado do Netron em `src/netron/client.ts`. Reutilize o inventário compartilhado para dados de projeto e `usePolledResource` para leituras atualizadas de forma independente.
4. Teste o acesso direto, as trocas de espaço de trabalho e a função com menos privilégios que pode usar a página.

## Antipadrões {#anti-patterns}

- **Armazenar segredos no `localStorage`.** Use apenas o token de autenticação;
  para segredos reais, o serviço `OmnitronSecrets` do daemon é o lugar
  correto.
- **Fazer polling em vez de assinar eventos.** Quando `OmnitronEvents`
  já emite a alteração, use-o — isso poupa ao daemon muitas
  idas e voltas de RPC.
- **Ignorar o `AuthGuard`.** Toda rota protegida deve ficar
  sob o wrapper `<AuthGuard>`; verificações de autenticação ad-hoc por página
  acabam divergindo.
- **Chamar o daemon diretamente com `fetch`.** Use os proxies de serviço
  tipados de `src/netron/client.ts` — eles transportam o
  token bearer e fornecem tipagem de ponta a ponta a partir dos DTOs do daemon.

## Administração de SSH e funções {#ssh-and-role-administration}

O [espaço de trabalho SSH](./terminal.md) oferece abas de terminal independentes, visualização dividida, busca, revisão de colagem e um ciclo de vida compartilhado entre CLI e backend por meio do Xec. Ele é carregado sob demanda (lazy loading) e permanece montado durante a navegação após o primeiro uso.

[Acesso](./access.md) exibe a política do daemon em execução para todas as funções humanas. Administradores podem criar contas, alterar funções e revogar sessões. As alterações de conta e seus registros de auditoria são confirmados juntos; consultas ao diretório de contas nunca retornam hashes de senha nem segredos de segundo fator.

## Navegação compacta e rolagem {#compact-navigation-and-scrolling}

As páginas do Console usam uma única trilha de navegação (breadcrumb) para localização e navegação. Um título oculto de nível um e o título da aba do navegador mantêm o nome da página para acessibilidade. Os itens pai da trilha usam roteamento no lado do cliente, de modo que navegar entre seções preserva os espaços de trabalho montados e suas sessões SSH. As ações da página permanecem ao lado da trilha; os cabeçalhos de conteúdo continuam identificando cartões e subseções.

O item ativo na barra lateral identifica a seção à qual pertence o recurso aberto. Os breadcrumbs pai apontam para inventários que o operador pode ler. O botão Voltar do navegador restaura a página de origem com seu espaço de trabalho e filtro originais.

O shell da aplicação ocupa a viewport disponível. Seu cabeçalho, navegação e barra de status permanecem dentro da janela, enquanto páginas comuns rolam na região principal. Os painéis SSH e o canvas de topologia controlam sua própria rolagem interna. A barra de status oculta progressivamente detalhes secundários em telas estreitas, mantendo a integridade da conexão e da aplicação. Os tokens de tema do Prism fornecem as cores de fundo, texto, cursor e seleção do terminal.


### Feedback para operações {#feedback-for-operations}

Tarefas disparadas pelo usuário respondem imediatamente no ponto da ação. O componente compartilhado
`OperationStatus` do Console exibe o nome da operação, o contexto relevante e o tempo de espera
decorrido; botões de carregamento do MUI evitam envios repetidos. Após dez segundos, o
status informa explicitamente que ainda aguarda confirmação. Esses indicadores representam
espera, não estimativas de progresso. Leitores de tela recebem o status da operação
sem anúncios falados a cada segundo; preferências de movimento reduzido são respeitadas.

Conexão e encerramento de SSH, abertura e salvamento de arquivos, controles de transferência, alterações de conta e
função, importações de stack, leituras/planos/alterações de topologia, salvamento de definições de automação,
limpeza de releases e atualização manual de nós usam esse feedback. Os erros permanecem
no diálogo ou espaço de trabalho onde a operação foi solicitada. Mutações não são
tentadas novamente de forma automática. Um timeout de requisição não deve ser descrito como prova de que a
operação remota falhou ou foi cancelada.

Durante uma atualização em segundo plano, a visualização autorizada atual pode manter a última
leitura bem-sucedida. Uma atualização explícita exibe seu próprio estado de espera. As transferências
mantêm o progresso de bytes e arquivos vindo do daemon; um upload aguardando publicação não
implica conclusão apenas porque todos os bytes foram transmitidos.

O contrato de design para toda nova ação é o mesmo: reconhecimento imediato,
um estado de espera fidedigno, um resultado confirmado ou uma falha acionável, e detalhes
sob demanda. Mantenha o feedback principal ao lado do controle que iniciou a ação; evite banners e
diálogos duplicados. Conclusão desconhecida é um estado distinto, nunca sucesso ou uma
porcentagem fabricada. O foco do teclado e os anúncios acessíveis de status fazem
parte da ação, não sendo um modo de interação adicional.

A CLI e os agentes devem receber as mesmas categorias de resultado e IDs de diagnóstico que o
Console. No RPC HTTP, erros numéricos estáveis distinguem acesso negado (403), identidade
perdida (401), conflitos (409) e autoridade indisponível (503). Nem um spinner
nem uma string de erro em inglês constituem um contrato de automação.

### Lendo um evento de log expandido {#reading-an-expanded-log-event}

Um evento expandido dá continuidade à linha selecionada em uma única superfície, com um destaque estreito de nível
e contexto alinhado separado por divisores finos. Mensagens multilinha mantêm
quebras de linha e tokens longos quebram dentro da viewport. Em janelas estreitas, a
mensagem passa para baixo do horário, da aplicação e do nível, e os campos de metadados se empilham.

**Enter** ou **Espaço** na linha a expande. **Escape** recolhe o evento e
retorna o foco ao controle de exibição. Campos da aplicação, horários do evento e de captura,
stream de origem, trace e rótulos permanecem legíveis sem abrir um cartão JSON.
**Raw event** expõe o registro original completo, incluindo a sequência de captura
e os metadados de recebimento. **Copy JSON** copia esse registro e informa falhas na área de transferência
com uma alternativa de texto selecionável.

### Tabelas, filtros e sobreposições {#tables-filters-and-overlays}

Os componentes compartilhados do Prism `Table` e `AdminDataTable` contêm a rolagem horizontal dentro de
`TableViewport`. Foque uma região de tabela nomeada para rolar com o teclado; linhas com
`onRowClick` também aceitam Enter e Espaço sem interceptar links ou
botões aninhados. A paginação permanece fora das linhas roláveis e se reorganiza quando seu
contêiner é estreito. `maxHeight` restringe as linhas, não a paginação. O Console dá às
tabelas operacionais largas uma largura mínima legível em vez de espremer suas
colunas na janela.

A auditoria é um histórico exclusivo para administradores das ações do plano de controle entre projetos;
o seletor de espaço de trabalho não a restringe. Os filtros de recurso, ação e ator
são explícitos. Cada linha mostra um timestamp compacto, ação, resultado e ator.
Expanda-a com um clique, Enter ou Espaço para ler horário exato, recurso, origem e
detalhes estruturados por meio do mesmo renderizador de campos usado nos logs de aplicação. Escape
recolhe os detalhes. Identificadores longos quebram linha dentro da própria linha.

Os selos de ator mantêm a distinção entre **Local client** (`omnitron-local`,
CLI ou MCP admitido pelo socket Unix privado), **System** (a própria ação do
daemon), **Service** (outro principal do plano de controle) e **User** (uma conta do
Console). A identidade completa armazenada continua disponível nos detalhes; um selo não
inventa um nome de usuário nem mescla principais distintos.

**Load older** congela a página visível e continua a partir do identificador do último registro.
Quando dois registros possuem o mesmo timestamp, o servidor os ordena pelo ID e compara os timestamps diretamente no PostgreSQL,
de modo que a precisão menor de timestamp do JavaScript não deixe registros de fora. **Resume** ou
**Refresh** retorna à página mais recente. Um cursor excluído exige atualização;
um histórico indisponível não é representado como uma trilha vazia e saudável. Detalhes
estruturados têm tamanho limitado e credenciais são ocultadas tanto na escrita quanto na leitura,
incluindo arrays aninhados de registros mais antigos. Marcadores históricos `[object]`
não conseguem recuperar informações que nunca foram armazenadas.

A seção Access usa um menu compacto de ações da conta, uma referência de funções recolhível e uma
busca de permissões limpável com um estado explícito de nenhum resultado. As permissões continuam
vindo do daemon; a reorganização visual não altera a política.

Formulários e menus herdam as sobrescritas de MUI do Prism. Diálogos preenchem viewports pequenas usando
`100dvh`; seu conteúdo rola enquanto os botões de ação permanecem acessíveis. Rótulos de menu longos
quebram linha, pares de formulário se empilham em janelas pequenas e ações secundárias de conta
retornam o foco do teclado ao seu gatilho quando fechadas. Abra um diálogo de confirmação
para revisar uma operação; simplesmente abrir um menu ou formulário não a executa.

A seleção de espaço de trabalho usa o mesmo menu MUI e espaçamento do Prism que ações de linha,
controles Select e menus de contexto. Grupos de menu têm espaçamento simétrico nos divisores,
e o menu rola dentro da viewport como uma única região de teclado. As teclas de seta
movem entre os itens; Home/End alcançam as extremidades. **Add project** abre o formulário
de registro existente e só é oferecido com `OmnitronProject.addProject`; abrir
o formulário não registra nada.

Execute todos os testes do Console com `pnpm --dir apps/omnitron/webapp test`. Esse comando
inclui tanto os testes de `test/webapp` quanto os colocados em `webapp/src` usando os mesmos aliases
da suíte do pacote, incluindo pontos reais de conexão de nós de topologia.

O Console passa o `omnitronTheme` compartilhado do Prism para `PrismProvider`. O tema fornece as superfícies clara e escura, a geometria dos componentes e os estados de interação.

## Espaço de trabalho de automação {#automation-workspace}

Administradores usam **Pipelines** para editar dependências de tarefas, selecionar alvos de execução e revisar uma definição exata antes de iniciar uma execução. Abra uma execução registrada para inspecionar suas etapas e saída. [Execução e recuperação de pipelines](./automation.md)

**Flows** conecta fontes, decisões e saídas. Um administrador pode testar um evento de amostra e inspecionar um efeito proposto antes de ativar o grafo no espaço de trabalho selecionado. [Construir um fluxo de eventos](./flows.md)

**Agent Studio** conecta um operador a uma equipe por meio de conectores de assinatura locais. No espaço de trabalho do sistema, uma entrevista pode recomendar um modelo inicial de projeto. Em um espaço de trabalho de projeto, a conversa pertence a esse projeto e pode ser limitada a uma stack. Rascunhos, anexos e envios pendentes permanecem isolados em sua conversa original, e IDs de destino de consulta duplicados são rejeitados. O operador revisa a proposta. A criação de arquivos e a implantação usam as permissões e o processo de revisão de seus respectivos serviços. [Experimentar o Agent Studio](./studio.md#try-agent-studio)

## Configuração de watch {#watch-configuration}

Reativar o watch usa a última configuração de inicialização ou recarregamento aceita pelo daemon, incluindo uma configuração selecionada a partir de um projeto registrado. Ele não redescobre uma configuração não relacionada no diretório de trabalho do chamador. Observadores de build (build watchers) para aplicações registradas aparecem no mesmo status de watch que os observadores de arquivos clássicos.

Leituras de definição, builds iniciais e rebuilds de watch resolvem rótulos de origem do compilador
e diagnósticos relativamente à entrada de origem. Eles não dependem do
diretório de trabalho do processo controlador. O código-fonte de pacotes do workspace é compilado
sob a mesma política de resolução; pacotes instalados mantêm sua identidade de
dependência em tempo de execução.


## Espaço de trabalho de arquivos {#file-workspace}

[Arquivos](./files.md) fornece duas localizações de nós independentes em abas, edição de texto com verificação de versão e cópias duráveis entre nós. Abas do Prism e viewports de tabela compartilham o shell do Console; o CodeMirror é carregado apenas quando um documento é aberto. Janelas estreitas mantêm ambos os painéis atrás de um alternador A/B. A exportação padrão é `/`, limitada pela autorização do administrador e pela conta do SO do daemon; a configuração do nó pode restringir raízes, torná-las somente leitura ou desabilitar o acesso. Selecionar um diretório expõe modos explícitos de arquivo compactado e empacotamento com restauração (pack-and-restore), com formatos verificados nos nós escolhidos. O progresso de transferência distingue snapshots, codificação, bytes na rede, restauração e publicação incompleta; falhas de limpeza mantêm uma ação dedicada de nova tentativa.


## Contratos de API compartilhados {#shared-api-contracts}

O Console e a CLI compartilham os contratos de transmissão exportados por `@omnitron-dev/omnitron/dto/services`, juntamente com contratos internos isolados de inicialização de serviço (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` em `shared/dto/internal-service.ts`). Cobertura de backup, consultas de auditoria, integridade dos nós, progresso de rollout e progresso de build de release são declarados na camada comum de DTO; as implementações do daemon consomem as mesmas definições. Exportações de tipos de serviço existentes permanecem disponíveis por compatibilidade. A verificação de tipos do Console não carrega módulos de daemon, banco de dados, comando, serviço ou implementação de runtime, e um teste de regressão do grafo de compilação verifica o grafo completo de arquivos resolvidos do Console usando o mesmo compilador `@typescript/native` invocado por `build-console`.

## Publicando atualizações do Console {#publishing-console-updates}

A partir de um checkout do código-fonte, `pnpm --filter @omnitron/console build` executa a verificação de tipos e compila para um diretório temporário antes de publicar. `omnitron webapp build` usa o mesmo caminho. Ele nunca deixa o Vite esvaziar o diretório que o nginx está servindo.

Os ativos com hash são admitidos antes que o novo HTML seja substituído atomicamente, enquanto o diretório montado permanece no lugar. As URLs existentes não podem alterar seus bytes. O publicador retém pelo menos três gerações e um período de carência de sete dias; a limpeza remove apenas os arquivos registrados em seu livro-razão de publicação cujos bytes estejam inalterados. Ele nunca remove arquivos não relacionados. O livro-razão e um bloqueio exclusivo de gravação ficam ao lado de `dist`, fora da raiz web. Um publicador encerrado abruptamente deixa um bloqueio com seu PID para inspeção; verifique se o processo foi interrompido antes de removê-lo.

O congelador de runtime recusa um pacote que contenha um diretório `webapp` sem `webapp/dist/index.html`. Inclua o Console pré-compilado completo antes de congelar; um pacote intencionalmente headless omite `webapp` por completo. Nunca altere um runtime selado para adicionar ativos ausentes: prepare um artefato completo, verifique-o e, em seguida, ative-o pelo fluxo de [handoff de backend](./backend-handoff.md) e reconcilie o contêiner do Console com `omnitron webapp start`.

Somente respostas de ativos bem-sucedidas são armazenadas em cache: URLs com hash de conteúdo são imutáveis; ativos sem hash exigem revalidação após uma hora. Respostas com falha, incluindo chunks ausentes (404), usam `Cache-Control: no-store`. Isso impede que um arquivo temporariamente ausente mantenha um navegador em uma rota com falha após a recuperação. Navegadores que armazenaram em cache essas falhas de versões anteriores podem exigir um recarregamento forçado.

Uma aba aberta mantém sua compilação carregada. O Console compara seu ID de compilação com a versão em `/console-version.json` usando o [monitor de atualizações do Prism](../frontend/prism/components.md#update-notices). Dois avisos oferecem **Reload** por motivos diferentes.

- **Console update available.** O servidor relatou um ID de compilação diferente.
- **This page could not load.** Um recurso falhou ao carregar. Verifique a conexão antes de presumir que há uma nova compilação disponível.

Uma rota com falha mantém os editores e terminais abertos montados. Salve seu rascunho e verifique qualquer operação pendente antes de escolher **Reload**. A proteção contra alterações não salvas do editor de arquivos também se aplica a um recarregamento explícito. O Console não atualiza a página automaticamente nem repete um comando.

A partir da raiz do código-fonte do Omni, use `pnpm exec xec build-console --out-dir` com um novo destino para verificar, empacotar e carimbar um candidato. Para publicar a partir de um checkout revisado, execute o comando a seguir. Ele compila novamente e atualiza o `webapp/dist` desse checkout.

```bash
pnpm exec xec build-console
```

Mantenha o checkout revisado, o bloqueio e os ativos anteriores para recuperação. Uma atualização somente do Console não reinicia o daemon, as aplicações ou os workers de experimento. Atualizar o código de backend continua sendo uma [operação de manutenção do daemon](./daemon.md#updating-a-source-runtime) separada.

O Console configura o mecanismo de gráficos usado pelo Prism com os renderizadores de linha/área e barras, legendas, interação por teclado, barra de ferramentas, exportações e anotações. Outros consumidores do Prism mantêm seu mecanismo padrão. Adicione importações de gráficos adicionais em `src/charts.ts` do Console ao introduzir outro tipo de gráfico. Os chunks do MUI/Emotion preservam a ordem de inicialização do código-fonte; teste o aplicativo compilado em um navegador após alterar as regras de chunking, não apenas com um código de saída bem-sucedido do empacotador.

A suíte de regressão do publicador inclui substituição de HTML interrompida, ativos existentes de abas abertas, conflitos de URL imutável e retenção limitada. Execute-a com `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Cobertura histórica nos diagnósticos de nó {#historical-coverage-in-node-diagnostics}

A leitura de replicação separa uma fila atual saudável da cobertura anterior à existência de recibos duráveis. Expanda **History before receipts · coverage and gaps** para ver cada intervalo de origem auditado, linhas verificadas/esperadas, registros existentes e restaurados, horário da verificação, precisão retida e histórico anterior indisponível. Isso usa as mesmas evidências que `omnitron node check`; consulte o [procedimento de recuperação](./cluster.md#history-before-delivery-receipts).

Quando uma recuperação revisada fecha uma lacuna conhecida, o painel expansível mostra sua explicação, o horário da verificação e a fonte de comprovação separada. A auditoria original permanece disponível; nenhum aviso não resolvido é limpo por uma leitura bem-sucedida da fila atual.


### Tail de logs ao vivo e histórico completo {#live-log-tail-and-complete-history}

O cartão da aplicação começa com até 200 entradas de log. Com um cursor, o tail ao vivo consulta em intervalos de dois segundos com uma janela limitada de até 50 eventos correspondentes por consulta e retém até 2.000 linhas no navegador. Uma janela preenchida é marcada explicitamente: uma rajada pode exceder o que o tail exibe. Use um intervalo de tempo histórico e paginação para obter o registro completo retido no banco de dados, incluindo eventos que chegam atrasados com timestamps de origem anteriores. Os indicadores de captura/journal e de confirmação do banco de dados descrevem o armazenamento durável independentemente dessa exibição limitada. Um indicador de ingestão saudável não afirma que todas as linhas armazenadas estejam atualmente na tela.


### Releases e implantações atuais {#releases-and-current-deployments}

A visualização **Deployment state** em Releases e nos detalhes da stack combina o inventário de projetos existente com o histórico de implantações. Ela mostra a contagem real de aplicações em execução/configuradas de cada stack e a alcançabilidade dos nós. A última implantação registrada é datada e vinculada separadamente. A contagem de artefatos armazenados do controlador usa o filtro de projeto selecionado. Compilar um artefato não inicia uma stack. Administradores podem abrir **Releases → Prune** para visualizar uma prévia da limpeza no escopo do projeto ou de todo o sistema (protegendo as seleções de stacks ativas) e confirmar a exclusão com o resumo SHA-256 `review` revisado da prévia. **Releases → Build** (`Project commit` e `Compare with`) e a preparação de release do emissor validam OIDs Git completos em minúsculas (SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres), exigem formatos de objeto Git correspondentes entre o commit do projeto e a base de comparação e retêm recibos de compilação ou implantação cujas etapas relatem `remoteOutcome === 'unconfirmed'`.

**History: test** é um rótulo histórico neutro. **Git: no remote branch** descreve uma observação do controle de versão no momento da compilação, não uma implantação local. Processos que não atestam sua release atual exibem **Current release not reported**. Leituras com falha e nós inacessíveis permanecem desconhecidos. As atualizações de inventário reutilizam a store compartilhada do espaço de trabalho; alterar projetos descarta respostas tardias do espaço de trabalho antigo.

Os recibos de inicialização verificados aparecem separadamente do histórico de implantações, com cobertura por nó e motivos concretos para evidências ausentes ou conflitantes. **Inspect installed files** inicia uma comparação explícita somente leitura com os arquivos arquivados retidos. A ação mostra o progresso e mantém seu resultado com timestamp separado da identidade de inicialização: arquivos instalados modificados, releases base ambíguas e backends de nó sem suporte não se tornam uma release em execução verificada. Pontos de entrada correspondentes são rotulados como verificações parciais, não como integridade completa da instalação.

`omnitron release status <project>` usa o mesmo modelo de leitura; adicione `--inspect-installed` para a mesma comparação sob demanda em disco. Consulte [Releases e verificação](./releases.md#understand-what-is-built-and-what-is-running) para conhecer os limites de evidência, JSON e códigos de saída.

## Veja também {#see-also}

- [CLI](./cli.md) — a mesma superfície de operador pelo terminal
- [Referência de serviços](./services-reference.md) — cada RPC que o aplicativo web consome
- [Arquitetura](./architecture.md) — onde o aplicativo web se situa
- [Prism](../frontend/prism/index.md) — fornece o cliente RPC `@omnitron-dev/prism/netron` que o aplicativo web usa, além de componentes de UI selecionados (a maior parte da UI é em MUI)
- [netron-browser](../frontend/netron/browser.md) — o transporte RPC subjacente no navegador no qual o cliente netron do Prism se baseia
