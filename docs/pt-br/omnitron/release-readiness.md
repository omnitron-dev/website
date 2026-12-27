---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão para lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Prontidão para lançamento {#release-readiness}

Esta página define os portões de implementação e aceitação. Ela não é um relatório
de status de lançamento em tempo real. Cada portão exige código, testes adversariais,
documentação e verificação empacotada. A ativação de uma instalação precisa do seu
próprio registro revisado. Acompanhe **implementado**, **verificado** e **ativado**
separadamente: um teste aprovado no código-fonte não comprova que a frota em execução
recebeu a correção. Use o recibo de qualificação do candidato e o status de cada
instalação para tomar essas decisões.

O escopo inclui os bloqueadores de lançamento conhecidos e as limitações de produto
identificadas anteriormente. Não adie um item silenciosamente renomeando-o como um
recurso de roadmap. Se uma dependência externa impedir a conclusão, registre a
dependência exata e mantenha o recurso indisponível ou explicitamente restrito até
que seus critérios de aceitação sejam aprovados.

## Qualificação final no npm {#final-npm-qualification}

Congele um commit de código-fonte e prepare seu lote exato de arquivos empacotados.
Verifique os recibos com `--status`. Reserve `--finish` para o [publicador autorizado](../community/contributing.md#release-process) no registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

A preparação compila e empacota uma única vez e, em seguida, retém os arquivos
empacotados antes de verificar três consumidores npm independentes: o runtime mínimo,
todos os pacotes públicos juntos e o Lumen isoladamente. Cada um verifica as identidades
dos arquivos instalados e executa uma auditoria; o consumidor do Lumen também verifica
o comportamento de SSR, MCP e navegador. `release.json` é gravado somente após a
conclusão bem-sucedida da aceitação e da limpeza. Um consumidor rejeitado pode tentar
novamente a aceitação com o mesmo produtor e os mesmos bytes de arquivo; entradas
alteradas ou arquivos danificados recusam a reutilização.

`--status` e a publicação verificam o inventário de arquivos aceitos, os recibos
canônicos do produtor e da aceitação, o commit de código-fonte, a receita, a política
e o lockfile de dependências. A publicação não repete compilações, verificações de
consumidores ou hashing da árvore de runtime. O processo de publicação pode usar uma
versão do Node ou um ambiente diferente do produtor registrado. Aceitação ausente,
limpeza incompleta ou evidências alteradas bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, executa uma
segunda compilação independente e exige CI mais transição/rollback nativo nas
versões do Node configuradas. A comparação, a CI e a qualificação nativa são
executadas simultaneamente e retêm suas próprias evidências de estágio. Um estágio
que falhou ou está indisponível permanece reprovado ou indisponível; a aceitação no
npm não o substitui. Atualizações gerenciadas do runtime exigem essa qualificação.
A qualificação completa do runtime não é um pré-requisito para a publicação no npm.

A aceitação do runtime também cobre o contrato de admissão da instalação de destino:

1. A admissão de lançamento remoto usa o protocolo do proprietário residente verificado
   e o alvo exato do Node que a instalação usará. Uma aplicação congelada é dona do
   seu SDK; a igualdade com o commit Git do proprietário não é um contrato de
   compatibilidade. Identidade ausente, protocolo de proprietário sem suporte,
   fechamento incompleto ou um alvo diferente devem recusar a entrega. Consulte
   [admissão de lançamento](./releases.md).
2. As verificações de compilador e linter cobrem o código de produção e todas as
   fixtures de teste. Os testes de servidor do Omnitron herdam suas opções estritas
   de backend; os testes do Console usam sua configuração de navegador. Ambos
   pertencem à verificação de tipos normal do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por
   meio do proprietário de execução anterior, verifica seu grafo de dependências
   privado, reutiliza a instalação verificada e restaura a aplicação retida. Uma
   versão correspondente do controlador por si só não comprova a compatibilidade da
   aplicação. Registre a aceitação da CLI e do Console separadamente das fixtures
   isoladas.

Não reutilize um resultado aprovado de um commit anterior como prova para o commit
selecionado. A preparação e a publicação não ativam a frota. Qualquer pausa ativa
necessária exige primeiro um plano explícito de transição, verificação e rollback.

Para uma exportação do SDK por um mantenedor, execute o portão de reprodutibilidade a
partir do repositório de código-fonte:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando autônomo executa a instalação congelada comum e a compilação completa em
dois checkouts independentes e, em seguida, compara tanto o runtime selado quanto
cada arquivo empacotado normalizado. Uma saída bem-sucedida contém `runtime/`,
`sdk/framework-manifest.json`, os arquivos do SDK e `QUALIFICATION.json`. Trate o
recibo de qualificação como o marcador de conclusão; um diretório parcial não é uma
exportação aceita. Sem `--revision`, o commit selecionado é `HEAD`.

O [fluxo de trabalho de lançamento para mantenedores](../community/contributing.md#release-process)
reutiliza a preparação aceita como a primeira compilação de reprodutibilidade, enquanto
o comando autônomo faz ambas do zero. Exporte a partir dos arquivos verificados. Um
status Git limpo não torna canônico um diretório de compilação existente: a publicação
do Console retém ativos com hash mais antigos para que abas abertas possam continuar
carregando seus chunks. Essas gerações servidas não pertencem a um novo arquivo do SDK.
Não substitua arquivos de preparação selados por um empacotamento posterior de um
checkout de trabalho.

## Invariantes {#invariants}

- Um projeto possui vários ambientes/stacks; uma alocação identifica seu projeto,
  stack, carga de trabalho, revisão e encarnação do nó. Nomes de exibição e endereços
  de rede não estabelecem propriedade.
- O Kysera detém as primitivas de banco de dados e o maquinário de migração; o
  Titan fornece ciclo de vida, política, contratos e integração reutilizáveis; o
  Omnitron detém a intenção e as operações de infraestrutura. O Xec detém a execução
  e o SSH; o Prism detém a interação reutilizável.
- A CLI, o Console e os agentes usam os mesmos contratos de servidor, permissões,
  diário de operações e motivos de diagnóstico. Os clientes nunca decidem se uma
  operação é segura.
- Toda mutação é admitida com base na autoridade atual e nos recursos exatos. Um
  timeout significa um resultado desconhecido até ser reconciliado, não sucesso e
  nem permissão para reproduzir a operação.
- Aplicações em execução, experimentos fixados, dados e evidências históricas
  sobrevivem a atualizações de desenvolvimento e de backend. A substituição do
  proprietário do processo exige um plano revisado de pausa e rollback. Compilações
  a partir do código-fonte usam saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon básico
  não exige um SDK de agente, editor de navegador, conta na nuvem ou serviço de
  consenso.

## Portões de entrega ordenados {#ordered-delivery-gates}

| Portão | Fronteira de implementação e arquitetura | Evidência de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventarie revisões de código-fonte, artefatos ativos, proprietários, PIDs e horários de início de aplicações, esquema do banco de dados, recibos de replicação e ambiente de experimento fixado. Estabeleça um ambiente de testes isolado e reproduzível e fixtures de falha. | Inventário antes/depois, artefatos imutáveis de rollback, nenhuma substituição de dependência ativa durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remova a autoridade de eleição anônima; vincule a identidade da máquina às operações permitidas. Substitua suposições voláteis de liderança por coordenação durável, semântica explícita de falha e fencing. Rejeite publicação de rede insegura com credenciais de administrador semeadas. Declare exatamente de qual disponibilidade de banco de dados/coordenação o cluster precisa. | Testes de identidade forjada, replay, época obsoleta, reinicialização, controladores concorrentes, partição, banco de dados perdido e resposta atrasada. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida da stack | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável da operação. Preserve a observação remota e a infraestrutura em falhas parciais. Trate novas tentativas, respostas perdidas, nós inacessíveis e identidades legadas de implantação sem parar outra stack. | Testes multinó com um nó inacessível, falha na parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. CLI e Console concordam sobre resultados parados, parciais e desconhecidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação de protocolo revisada derivada de `ssh2`, sua atribuição MIT, contratos de cliente, SFTP e concessões de conexão. O Xec Core adapta esse pacote para execução de comandos; as aplicações não adicionam outro cliente SSH ou política de protocolo. Audite defeitos do upstream e o fork próprio; verifique confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos limite. Os tipos públicos e o protocolo devem ser instalados e funcionar a partir dos mesmos arquivos empacotados. | Fixtures independentes de interoperabilidade com OpenSSH; autenticação por senha/chave/agente; incompatibilidade de chave de host; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; descarte de túnel; nenhum processo, descritor ou segredo vazado. Verificações de fronteira de dependência distinguem importações diretas de entradas transitivas de lockfile. Reproduza relatos relevantes do upstream e registre mitigações. | G00; G02 antes da ativação da frota |
| G04 — Política de acesso compartilhada | Conclua concessões com escopo por recurso, papéis personalizados, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separe identidades humanas, de serviço e de agente; credenciais privilegiadas de máquina não podem se tornar delegação de usuário. Projete MFA/SSO como adaptadores de identidade opcionais com registro e recuperação testados. | Mesma matriz de permissão/negação via HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e sessão obsoleta; testes de integração de aplicações. | G01 |
| G05 — Transação de lançamento | Descubra todos os workspaces publicáveis; valide exportações e ordenação de dependências. Torne o dry-run somente leitura, as tags de pré-lançamento corretas, as alterações Git com escopo definido, o push de tag exato e a publicação parcial retomável sem sobrescrever versões publicadas. Corrija pontos de entrada de publicação ausentes. | Registro em sandbox e remotes Git cobrindo publicação interrompida, versão existente, tag divergente, árvore suja, reexecução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação continua sendo uma ação separada do operador. | G00 |
| G06 — Integração com o registro | Publique artefatos verificados do Xec/Kysera, consuma versões do registro nos manifestos do Omnitron e das aplicações e remova caminhos irmãos e sobrescritas de vendor em tempo de lançamento. Preserve workspaces de desenvolvimento intencionais como um modo explícito. Mantenha as migrações acessíveis pela fachada do Omnitron. | Instalação/compilação/testes limpos a partir de tarballs com repositórios irmãos indisponíveis; manifestos e lockfiles concordam; verificações de fechamento em tempo de execução e de migração para cada aplicação. | G03, G04, G05 |
| G07 — Portões de qualidade obrigatórios | Corrija erros de lint/tipagem, fixtures obsoletas e comandos de teste que mascaram falhas. Exija lint, compilador, testes unitários/de integração/de segurança significativos, exportações de pacotes, documentação e verificações de instalação limpa no CI. Isole as fixtures de serviço e preserve a falha original durante a limpeza. | Testes que falham reprovam o CI; fixtures obrigatórias indisponíveis falham de forma clara; a matriz suportada de Node/plataformas passa; o site compila com verificações de links e conteúdo. | G01–G06; estenda para cada portão posterior |
| G08 — Diagnósticos duráveis | Conclua confirmações de logs/métricas/auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preserve carimbos de data/hora exatos e limites de múltiplas linhas, identidades de deduplicação e lacunas históricas explícitas. Adicione cursores retomáveis e um adaptador de notificações do Titan com entrega durável, novas tentativas e visibilidade de dead-letter. | Testes de crash/timeout/replay/carga, reconciliação da origem ao banco de dados, comportamento limitado de memória e armazenamento, códigos de diagnóstico idênticos no CLI e no Console. Efeitos sensíveis têm evidência durável de auditoria ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Conclua modelos de ambiente, alocação, vinculação de recursos e rotas, incluindo Docker/bare-metal/multinó e contratos de serviço isolados entre projetos. Estenda o editor de topologia e o modelo de leitura existentes; não introduza um registro de projetos paralelo. | Configuração portátil de ida e volta; propriedade inequívoca; arestas de dependência a partir de evidências declaradas e observadas; evidências obsoletas/ausentes distinguidas; editor acessível em tamanhos estreitos e largos. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilize um ciclo de vida persistido de plano/admissão/execução/verificação para implantação, migração, substituição e escalonamento. Adicione fencing de encarnação do nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição segura sem estado; exercícios de recuperação com estado e rollback específicos do provedor. Sem replay cego ou failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação com Xec | Armazene revisões executáveis e entradas imutáveis, exponha validação/progresso/saída e adicione agendamento durável e admissão por webhook. Separe o trabalho reiniciável dos efeitos que exigem reconciliação. A execução não confiável usa uma fronteira real de isolamento com orçamentos de recursos e segredos. | Paridade entre CLI e Console; rejeição de adulteração de artefato; comportamento de cancelamento/reinicialização; deduplicação de gatilhos; limites de escape de sandbox; saída e consumo de recursos limitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agentes | Adaptadores opcionais de SDK de provedores usam as mesmas identidades delegadas e contratos de operação revisados. Suporte a análise de logs, métricas, topologia e alertas antes da execução privilegiada. Resolva autenticação por assinatura/API a partir de contratos de provedor suportados, sem herdar tokens de administrador. | Aplicação por ferramenta, recurso, tempo e orçamento no servidor; concessões revogadas interrompem efeitos subsequentes; aprovação exata do plano; auditoria reproduzível; nenhum contorno arbitrário por terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preserve o modelo de painel duplo/múltiplo enquanto adiciona fluxos eficientes de transferência pelo Netron, cópias retomáveis entre nós, verificações de conflito/versão, pré-visualizações limitadas e edição segura. Conclua o retorno do ciclo de vida SSH e a recuperação/reconexão de sessão explicitamente autorizada. | Cópia/edição em nó real com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de escape por caminho/symlink; propriedade e expiração de sessão; verificação por teclado e em tamanho móvel. | G03, G04, G08 |
| G14 — Consistência de produto do Console | Aplique um único modelo de interação do Prism a navegação, tabelas, filtros, menus, diálogos, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, repetição/cancelamento e erros acionáveis compartilham o estado do backend. Limite o escopo dos comandos de teclado sem prender o foco; exponha atalhos descobríveis. Reduza os pacotes iniciais pelas fronteiras de capacidade. | Fluxos de navegador para administrador/operador/visualizador/escopo personalizado, uso exclusivo por teclado, restauração de foco, rótulos para leitores de tela, viewports estreitas e largas, reconexão e operações lentas ou com falha; orçamentos medidos de bundle e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Construa candidatos selados, verifique a expansão e o rollback de migrações, ative o backend sem alterar os proprietários das aplicações sempre que possível e, em seguida, valide as aplicações e interfaces públicas. Publique documentação completa de pacotes/API/operações e notas de lançamento com as fronteiras restantes declaradas com exatidão. | Suíte completa de instalação limpa, compilação do site, verificações de papéis/SSH/arquivos/implantação via CLI e Console reais, identidades estáveis das aplicações, reconciliação de replicação e recibos, artefatos protegidos de experimento inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações ativas de runtime pendentes. O G07 cresce com cada portão implementado; ele não é adiado para o final. O progresso avança por meio de commits pequenos e revisáveis. As versões de pacotes tornam-se candidatas a lançamento somente depois que seu runtime, tipos públicos e artefatos empacotados passam pelos mesmos contratos. A compatibilidade do SDK também exige atualização e rollback de uma aplicação por meio do mesmo proprietário residente, incluindo uma instalação de desenvolvimento cujo caminho de inicialização permaneça inalterado. Registre a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão do backend. A inicialização com um novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e rollback {#activation-and-rollback-contract}

Cada registro de ativação nomeia os digests atual e candidato, os processos afetados, as alterações de configuração/esquema, os comandos exatos, o prazo limite de prontidão, as sondas de aceitação, o gatilho de rollback e os comandos de rollback. Faça backups antes da troca e verifique o artefato de rollback antes de solicitar uma pausa. Não trate uma transferência apenas de backend como permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis de esquema permanecem em vigor durante o rollback de binário; o rollback destrutivo de esquema exige uma decisão separada de recuperação de dados. Verifique os binários antigos e novos suportados em relação ao esquema expandido. Para alterações remotas de ciclo de vida, mantenha a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de lançamento deve distinguir falhas, espera pela prontidão de domínio e evidências indisponíveis. Ele não deve declarar sucesso a partir de um indicador verde de processo, ocultar um aviso enfraquecendo seu limite ou inferir que um processo inacessível parou. Identidades de experimentos existentes e lacunas históricas permanecem intactas.

### Distribuir um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um commit de origem limpo para o lote e aguarde sua execução de CI. Compile para cada sistema operacional, arquitetura e runtime Node de destino. Registre separadamente a revisão atual do backend, do proprietário de processo e do Console, juntamente com a identidade e a integridade da aplicação. Uma transferência de backend pode avançar o controlador enquanto o proprietário existente continua executando as aplicações.

Atualize primeiro um nó de teste. Antes de passar para o próximo nó, verifique o RPC autenticado, o avanço das confirmações de replicação, a entrega de um novo registro de log e a integridade da aplicação em relação à linha de base. Em um controlador que serve o Console, verifique também a versão publicada dos ativos e exercite a UI afetada. Se um novo recurso exigir um proprietário diferente ou uma reinicialização do Console, documente os processos afetados, os critérios de parada, o artefato de rollback e o orçamento de recuperação antes de abrir essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada responsável junto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e os repositórios de aplicação para o comportamento específico de domínio.
Forneça primeiro um caminho curto que funcione e, em seguida, configuração, semântica de falha
e recuperação, permissões e exemplos. A documentação pública do framework usa projetos de exemplo
genéricos; detalhes de implantação privados pertencem às evidências do operador fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano define a ordem de entrega e os critérios de aceitação, não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara os artefatos de lançamento a partir de dois checkouts independentes. O Omnitron 0.4.13
usa os contratos publicados do Xec 0.13.2 para inspeção e encerramento duráveis de recursos de execução,
produção de lançamentos retidos e a API separada `@xec-sh/ssh`.
O lockfile commitado registra as versões resolvidas e a integridade. A preparação
do lançamento verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os pacotes compactados reais e o grafo de
dependências instalado; o recibo de um lançamento anterior não qualifica um candidato
alterado. O fluxo de entrega via npm é:

1. Publicar e verificar os pacotes do Xec que fornecem esses contratos.
2. Gerar o lockfile real do registro e verificar uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não atendem a esse critério.
3. Preparar o lote de pacotes compactados selados do Omnitron e verificar seus consumidores npm exatos.
   Publicar somente após a confirmação da aceitação, da higienização e dos recibos canônicos.
4. Qualificar os consumidores de documentação em relação às versões publicadas do Lumen e do Prism.

Antes de atualizar um runtime gerenciado, conclua separadamente a comparação independente de
builds, o CI e a transição/reversão nativa nas versões selecionadas do Node.
Reutilize evidências apenas por meio do contrato verificado de identidade de entrada da receita e, em seguida,
aplique o plano revisado de transição e reversão da instalação. A qualificação
pode ser executada em paralelo à entrega via npm; a publicação não certifica que ela tenha sido aprovada.

Estes são requisitos de dependência e aceitação, não uma afirmação em tempo real de que um candidato
selecionado esteja publicado, qualificado para alterações de runtime ou ativo.

Execute `pnpm audit --audit-level low` para verificar dependências de runtime e de desenvolvimento,
e `pnpm check:packages` para verificar cada exportação pública dentro dos pacotes compactados.
O CI e a preparação de lançamento também instalam os pacotes compactados reais em um consumidor
npm independente e auditam suas dependências de produção: sobrescritas de workspace não protegem
um consumidor publicado. O KB publica sua árvore de dependências de extração testada usando dependências
empacotadas padrão do npm. A admissão do framework verifica a identidade, os arquivos e as arestas de
dependência declaradas de cada pacote incluído, tanto na instalação npm quanto após a materialização
do grafo portátil da aplicação. Pacotes empacotados não declarados, arquivos alterados, dependências ausentes
e links de arquivos compactados continuam sendo recusados.
Cada destino ainda precisa de sua própria identidade de runtime, evidência de inicialização e registro de implantação.

G09 e G14 incluem uma verificação no Chromium do componente de topologia de produção e de seu
worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após instalar o
Playwright Chromium. O cenário de teste exercita serviços compartilhados em 320, 768 e 1440 pixels
CSS. Todos os links declarados devem ser renderizados, os limites do painel e do inspetor devem caber na tela e
as posições alteradas com o ponteiro ou teclado devem persistir após recarregar a página. Em uma instalação em execução,
compare também o número de links renderizados com o inventário e abra
uma conexão para inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visão do sistema](./console.md#system), leia um snapshot recente em cada nó que reporta
dados e, em seguida, compare o hostname e o PID do daemon com o mesmo destino selecionado pelo
controlador na CLI e no Console. O CI verifica se uma identidade de máquina pode reportar seu
próprio host e não pode usar o método voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceitação HTTP do daemon exercitam os endpoints públicos de liveness e readiness, os erros de autenticação para os cinco RPCs detalhados de Health e o acesso de leitura humano e de máquina. Os testes de replicação usam um peer TCP real expondo uma outbox desprotegida e verificam que o controlador a rejeita. A confirmação exclusiva para máquinas e a reconciliação administrativa possuem testes separados. Os testes de recuperação de WAL incluem confirmações perdidas, respostas parciais, erros de disco e remoção por limite de capacidade.

G05 usa as operações de lançamento do Xec para descoberta de workspace, preparação imutável de
pacotes compactados, verificação de tags e reconciliação de registro. O CI simula uma
publicação interrompida, uma retomada, um digest conflitante, um canal RC e uma
tag não relacionada contra endpoints isolados do Git e do npm. Consulte o
[procedimento de lançamento para mantenedores](../community/contributing.md#release-process).

G01 e G02 implementam admissão assinada de destinatários para paradas gerenciadas de stacks e recuperação de lançamentos de aplicação retidos. O PostgreSQL
identifica o líder atual e o SQLite retém a maior época de cada destinatário.
O teste de assunção transfere a liderança após a etapa da aplicação e verifica que
o controlador anterior não consegue desativar a infraestrutura, mesmo após recriar o
destinatário. Os métodos de protocolo de nó exigem uma identidade de máquina. A transferência de liderança
exige um administrador. A CLI e o Console mostram o nó, a época e o resultado do recibo.
A aceitação da recuperação transfere uma concessão real do PostgreSQL entre inicializações consecutivas da aplicação e verifica que o controlador antigo não consegue despachar a próxima. Os testes de proprietário exercitam processos reais e evidências de lançamento. A ativação da frota e a aceitação ponta a ponta em ambiente ativo são critérios separados. Alocações anteriores
exigem evidência explícita de propriedade. Provisionamento, roteamento e recuperação com estado
ainda precisam de isolamento específico por operação.

O candidato Xec 0.13 do G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado de `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável por autenticação,
verificação de host, canais, SFTP, encaminhamento e concessões de conexão. O Core é responsável pela
adaptação da execução e mapeia falhas remotas para seu contrato comum de resultados.
Aplicações SSH diretas importam o pacote compartilhado; a automação do Omnitron usa
o adaptador do Core e seu driver de terminal usa `SSHClient`.

A política de confiança e autenticação faz parte da identidade da conexão. Uma conexão em pool
revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede novos
trabalhos sem encerrar silenciosamente outra concessão ativa. A verificação estrita de host
é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Após o envio de um comando, a perda de transporte
pode deixar seu resultado desconhecido; o cancelamento não é prova de que o processo remoto
foi interrompido e nunca autoriza repetição automática. Túneis ativos mantêm suas concessões
durante os prazos de ociosidade e tempo de vida. O encerramento normal de recursos é retomado após a liberação, e
erros nessa etapa permanecem observáveis para o proprietário.

Os testes do pacote com peer independente e artefato instalado cobrem pacotes
malformados, estouro da janela de recepção, escritas em buffer durante o fechamento de canal, escritas
ChaCha aninhadas, tratamento de resposta e fechamento SFTP, autenticação, confiança em chave de host
e descarte delimitado de recursos. A aprovação dos testes sobre o código-fonte fornece evidência para essas entradas de origem;
ela não estabelece a aceitação dos futuros pacotes compactados no npm. G03 e G06 exigem
os mesmos testes e importações de consumidores públicos contra o fechamento selecionado dos pacotes Core/SSH,
sem nenhum alias de código-fonte irmão suprindo um contrato ausente. Após a
ativação, registre a versão em execução e repita as verificações de papel, chave de host e sessão
por meio da CLI e do Console nos nós de destino.
