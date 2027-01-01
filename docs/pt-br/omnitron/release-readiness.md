---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão para lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "7fcdda1449a41a0d"
---

# Prontidão para lançamento {#release-readiness}

Esta página define critérios de implementação e aceitação. Ela não é um relatório ao vivo de status de lançamento. Cada critério exige código, testes adversariais, documentação e verificação empacotada. A ativação de uma instalação exige seu próprio registro revisado. Acompanhe **implementado**, **verificado** e **ativado** separadamente: um teste aprovado no código-fonte não comprova que a frota em execução recebeu uma correção. Use o recibo de qualificação do candidato e o status de cada instalação para tomar essas decisões.

O escopo inclui os bloqueadores de lançamento conhecidos e as limitações de produto identificadas anteriormente. Não adie um item silenciosamente renomeando-o como recurso de roadmap. Se uma dependência externa impedir a conclusão, registre a dependência exata e mantenha a capacidade indisponível ou explicitamente limitada até que seus critérios de aceitação sejam aprovados.

## Qualificação final no npm {#final-npm-qualification}

Congele um commit de código-fonte e prepare o lote exato de arquivos empacotados. Verifique os recibos com `--status`. Reserve `--finish` para o [publicador autorizado](../community/contributing.md#release-process) no registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

A preparação compila e empacota uma única vez e retém os arquivos empacotados antes de verificar três consumidores npm independentes: o runtime mínimo, todos os pacotes públicos juntos e o Lumen isoladamente. Cada consumidor verifica as identidades dos arquivos empacotados instalados e executa uma auditoria; o consumidor do Lumen também verifica o comportamento de SSR, MCP e do navegador. `release.json` só é gravado após a aceitação e a limpeza serem concluídas com sucesso. Um consumidor rejeitado pode repetir a aceitação com o mesmo produtor e os mesmos bytes dos arquivos empacotados; entradas alteradas ou arquivos empacotados danificados impedem a reutilização.

`--status` e a publicação verificam o inventário aceito de arquivos empacotados, os recibos canônicos de produção e aceitação, o commit de código-fonte, a receita, a política e o lockfile de dependências. A publicação não repete compilações, verificações de consumidores nem o cálculo de hash da árvore de runtime. O processo de publicação pode usar uma versão do Node ou um ambiente diferente daquele registrado pelo produtor. Aceitação ausente, limpeza incompleta ou evidências alteradas bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, executa uma segunda compilação independente e exige CI além de transição/reversão nativa nas versões do Node configuradas. A comparação, o CI e a qualificação nativa são executados simultaneamente e mantêm suas próprias evidências de etapa. Uma etapa que falhar ou estiver indisponível permanece como falha ou indisponível; a aceitação no npm não a substitui. Atualizações gerenciadas do runtime exigem essa qualificação. A qualificação completa do runtime não é um pré-requisito para a publicação no npm.

A aceitação do runtime também abrange o contrato de admissão da instalação de destino:

1. A admissão remota de lançamentos usa o protocolo verificado do proprietário residente e o destino exato do Node que a instalação usará. Uma aplicação congelada é dona do seu próprio SDK; igualdade com o commit Git do proprietário não é um contrato de compatibilidade. Identidade ausente, protocolo de proprietário não suportado, fechamento incompleto ou destino diferente devem recusar a entrega. Consulte [admissão de lançamentos](./releases.md).
2. As verificações de compilador e linter abrangem o código de produção e todas as fixtures de teste. Os testes de servidor do Omnitron herdam suas opções estritas de backend; os testes do Console usam sua configuração de navegador. Ambos fazem parte da verificação de tipos normal do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por meio do proprietário de execução anterior, verifica seu grafo privado de dependências, reutiliza a instalação verificada e restaura a aplicação retida. Uma versão correspondente do controlador, por si só, não comprova compatibilidade da aplicação. Registre a aceitação da CLI e do Console separadamente das fixtures isoladas.

Não reutilize um resultado aprovado de um commit anterior como prova para o commit selecionado. A preparação e a publicação não ativam a frota. Qualquer pausa necessária em produção exige primeiro um plano explícito de transição, verificação e reversão.

Para uma exportação do SDK por mantenedores, execute o critério de reprodutibilidade a partir do repositório de código-fonte:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando independente executa a instalação congelada padrão e a compilação completa em dois checkouts independentes e, em seguida, compara tanto o runtime selado quanto cada arquivo empacotado normalizado. Uma saída bem-sucedida contém `runtime/`, `sdk/framework-manifest.json`, os arquivos empacotados do SDK e `QUALIFICATION.json`. Trate o recibo de qualificação como o marcador de conclusão; um diretório parcial não é uma exportação aceita. Sem `--revision`, o commit selecionado é `HEAD`.

O [fluxo de lançamento para mantenedores](../community/contributing.md#release-process) reutiliza a preparação aceita como a primeira compilação de reprodutibilidade, enquanto o comando independente gera ambas do zero. Exporte a partir dos arquivos empacotados verificados. Um status Git limpo não torna canônico um diretório de compilação existente: a publicação do Console retém ativos mais antigos com hash para que abas abertas possam continuar carregando seus chunks. Essas gerações servidas não pertencem a um novo arquivo empacotado do SDK. Não substitua os arquivos empacotados selados da preparação por um empacotamento posterior de um checkout de trabalho.

## Invariantes {#invariants}

- Um projeto possui múltiplos ambientes/stacks; uma alocação identifica seu projeto, stack, carga de trabalho, revisão e encarnação de nó. Nomes de exibição e endereços de rede não estabelecem propriedade.
- Kysera é responsável pelas primitivas de banco de dados e pelo mecanismo de migração; Titan fornece ciclo de vida, política, contratos e integração reutilizáveis; Omnitron é responsável pela intenção e pelas operações de infraestrutura. Xec é responsável pela execução e por SSH; Prism é responsável pela interação reutilizável.
- CLI, Console e agentes usam os mesmos contratos de servidor, permissões, diário de operações e motivos de diagnóstico. Clientes nunca decidem se uma operação é segura.
- Toda mutação é admitida em relação à autoridade atual e aos recursos exatos. Um timeout significa um resultado desconhecido até ser reconciliado, não sucesso e não permissão para reexecutar.
- Aplicações em execução, experimentos fixados, dados e evidências históricas sobrevivem a atualizações de desenvolvimento e de backend. A substituição do proprietário do processo exige um plano revisado de pausa e reversão. Compilações a partir do código-fonte usam saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon básico não requer um SDK de agente, editor no navegador, conta em nuvem nem serviço de consenso.

## Portões de entrega ordenados {#ordered-delivery-gates}

| Portão | Implementação e limite arquitetural | Evidência de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventariar revisões de código-fonte, artefatos ativos, proprietários, PIDs/horários de início das aplicações, esquema do banco de dados, recibos de replicação e ambiente de experimento fixado. Estabelecer um ambiente de teste isolado e reproduzível com fixtures de falha. | Inventário de antes e depois, artefatos imutáveis de reversão e nenhuma substituição de dependências ativas durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remover a autoridade de eleição anônima; vincular a identidade da máquina às operações permitidas. Substituir premissas voláteis de liderança por coordenação durável, semântica explícita de falhas e isolamento (fencing). Rejeitar a publicação insegura na rede com credenciais de administrador pré-carregadas. Declarar exatamente qual disponibilidade de banco de dados/coordenação o cluster exige. | Testes de identidade forjada, repetição (replay), época obsoleta, reinicialização, controladores concorrentes, partição, perda de banco de dados e respostas atrasadas. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida da stack | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável da operação. Preservar a observação remota e a infraestrutura em caso de falha parcial. Lidar com novas tentativas, respostas perdidas, nós inacessíveis e identidades legadas de implantação sem interromper outra stack. | Testes em múltiplos nós com um nó inacessível, falha de parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. CLI e Console concordam sobre resultados parados, parciais e desconhecidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação revisada do protocolo derivada de `ssh2`, sua atribuição MIT, os contratos de cliente, SFTP e as concessões de conexão. O Xec Core adapta esse pacote para execução de comandos; as aplicações não adicionam outro cliente SSH nem outra política de protocolo. Auditar defeitos upstream e o fork mantido; verificar confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos. Os tipos públicos e o protocolo precisam ser instalados e operar a partir dos mesmos pacotes de distribuição. | Fixtures independentes de interoperabilidade com OpenSSH; autenticação por senha/chave/agente; divergência de chave de host; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; encerramento de túneis; nenhum vazamento de processos, descritores ou segredos. Verificações de limite de dependências distinguem importações diretas de entradas transitivas de lock. Reproduzir relatos relevantes do upstream e registrar mitigações. | G00; G02 antes da ativação na frota |
| G04 — Política de acesso compartilhada | Concluir concessões com escopo de recurso, papéis personalizados, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separar identidades humanas, de serviço e de agentes; credenciais privilegiadas de máquina não podem se tornar delegação de usuário. Projetar MFA/SSO como adaptadores opcionais de identidade com cadastro e recuperação testados. | Mesma matriz de permissão/negação por HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e de sessão obsoleta; testes de integração das aplicações. | G01 |
| G05 — Transação de publicação | Descobrir todos os workspaces publicáveis; validar exportações e ordenação de dependências. Tornar a simulação (dry-run) somente leitura, as tags de pré-lançamento corretas, as alterações no git delimitadas, o push de tags exato e a publicação parcial retomável sem sobrescrever versões já publicadas. Corrigir pontos de entrada de publicação ausentes. | Registro sandbox e remotos git cobrindo publicação interrompida, versão existente, tag divergente, árvore com alterações pendentes, reexecução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação permanece como uma ação separada do operador. | G00 |
| G06 — Integração com o registro | Publicar artefatos verificados de Xec/Kysera, consumir versões do registro nos manifestos do Omnitron e das aplicações, e remover caminhos irmãos e substituições de vendor usados no momento do lançamento. Preservar workspaces intencionais de desenvolvimento como um modo explícito. Manter as migrações acessíveis por meio da fachada do Omnitron. | Instalação, compilação e testes limpos a partir de tarballs com repositórios irmãos indisponíveis; manifestos e arquivos de lock concordam entre si; verificações de fechamento de runtime e migração para cada aplicação. | G03, G04, G05 |
| G07 — Portões de qualidade obrigatórios | Corrigir erros de lint/tipos, fixtures obsoletas e comandos de teste que mascaram falhas. Exigir na CI verificações de lint, compilador, testes significativos de unidade/integração/segurança, exportações de pacotes, documentação e instalação limpa. Isolar fixtures de serviço e preservar a falha original durante a limpeza. | Testes com falha derrubam a CI; fixtures obrigatórias indisponíveis falham de forma clara; a matriz suportada de Node/plataformas passa; o site é compilado com verificações de links e conteúdo. | G01–G06; estender para cada portão posterior |
| G08 — Diagnósticos duráveis | Concluir confirmações de logs/métricas/auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preservar carimbos de data/hora exatos e limites de múltiplas linhas, identidades de deduplicação e lacunas históricas explícitas. Adicionar cursores retomáveis e um adaptador de notificações do Titan com entrega durável, novas tentativas e visibilidade de fila morta (dead-letter). | Testes de queda/tempo esgotado/replay/carga, reconciliação da origem ao banco de dados, comportamento limitado de memória e armazenamento, códigos de diagnóstico idênticos na CLI e no Console. Efeitos sensíveis têm evidência durável de auditoria ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Concluir os modelos de ambiente, alocação, vinculação de recursos e rotas, incluindo Docker/bare-metal/múltiplos nós e contratos isolados de serviço entre projetos. Estender o editor de topologia e o modelo de leitura existentes; não introduzir um registro paralelo de projetos. | Configuração portável de ida e volta; propriedade inequívoca; arestas de dependência obtidas de evidências declaradas e observadas; distinção entre evidências obsoletas e ausentes; editor acessível em telas estreitas e largas. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilizar um único ciclo de vida persistido de plano/admissão/execução/verificação para implantação, migração, substituição e escalonamento. Adicionar fencing por encarnação do nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição segura sem estado; simulações de recuperação com estado e reversão específicas do provedor. Nenhuma reexecução cega nem failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação Xec | Armazenar revisões executáveis e entradas imutáveis, expor validação/progresso/saída e adicionar agendamento durável e admissão de webhooks. Separar trabalhos reiniciáveis de efeitos que exigem reconciliação. A execução não confiável utiliza uma fronteira real de isolamento com orçamentos de recursos e segredos. | Paridade entre CLI e Console; rejeição de adulteração de artefatos; comportamento de cancelamento e reinicialização; deduplicação de gatilhos; limites contra escape do sandbox; saída e consumo de recursos limitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Adaptadores opcionais de SDK de provedores utilizam as mesmas identidades delegadas e contratos de operação revisados. Suportar análise de logs, métricas, topologia e alertas antes da execução privilegiada. Resolver autenticação de assinatura/API a partir de contratos suportados do provedor, sem herdar tokens de administrador. | Aplicação no servidor de limites por ferramenta, recurso, tempo e orçamento; concessões revogadas interrompem efeitos subsequentes; aprovação exata do plano; auditoria reproduzível; nenhum contorno arbitrário pelo terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preservar o modelo de painel duplo/múltiplo enquanto se adicionam fluxos eficientes de transferência pelo Netron, cópias retomáveis entre nós, verificações de conflito/versão, pré-visualizações limitadas e edição segura. Concluir o retorno de estado do ciclo de vida SSH e a recuperação/reanexação de sessão explicitamente autorizada. | Cópia/edição em nós reais com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de escape de caminho/link simbólico; propriedade e expiração de sessão; verificação por teclado e em tamanhos móveis. | G03, G04, G08 |
| G14 — Consistência de produto no Console | Aplicar um único modelo de interação Prism à navegação, tabelas, filtros, menus, diálogos, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, repetir/cancelar e erros acionáveis compartilham o estado do backend. Limitar o escopo dos comandos de teclado sem prender o foco; expor atalhos fáceis de descobrir. Reduzir os bundles iniciais por limites de capacidade. | Fluxos no navegador para administrador/operador/visualizador/escopo personalizado, uso apenas por teclado, restauração de foco, rótulos para leitores de tela, viewports estreitos/largos, reconexão e operações lentas/com falha; orçamentos medidos de bundle e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Gerar candidatos selados, verificar expansão e reversão de migrações, ativar o backend sem alterar os proprietários das aplicações sempre que possível e, em seguida, validar aplicações e interfaces públicas. Publicar documentação completa de pacotes/API/operações e notas de versão com os limites remanescentes declarados com exatidão. | Suíte completa de instalação limpa, compilação do site, verificações de papéis/SSH/arquivos/implantação pela CLI e pelo Console reais, identidades estáveis das aplicações, reconciliação de replicação e recibos, e artefatos protegidos de experimento inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações ativas de runtime pendentes. O G07 cresce a cada
portão implementado; ele não é adiado para o final. O progresso avança por meio de commits pequenos
e revisáveis. As versões dos pacotes tornam-se candidatas a lançamento somente depois que seu
runtime, tipos públicos e artefatos empacotados passarem pelos mesmos contratos. A compatibilidade do SDK
também exige uma atualização e reversão de aplicação pelo mesmo proprietário residente,
incluindo uma instalação de desenvolvimento cujo caminho de inicialização permaneça inalterado. Registre
a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão do
backend. A inicialização de um novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e reversão {#activation-and-rollback-contract}

Cada registro de ativação informa os digests atual e candidato, os processos afetados,
as alterações de configuração/esquema, os comandos exatos, o prazo de prontidão, as sondas de aceitação,
o gatilho de reversão e os comandos de reversão. Faça backups antes da troca e verifique o
artefato de reversão antes de solicitar uma pausa. Não trate uma transição apenas do backend como
permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis de esquema permanecem aplicadas durante uma reversão de binário; uma reversão
destrutiva de esquema exige uma decisão separada de recuperação de dados. Verifique os binários
antigo e novo suportados em relação ao esquema expandido. Para alterações remotas de ciclo de vida, mantenha
a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de lançamento deve distinguir falhas, espera por prontidão do domínio e
evidências indisponíveis. Ele não deve declarar sucesso a partir de um indicador verde de processo,
ocultar um aviso enfraquecendo seu limite nem inferir que um processo inacessível foi
interrompido. Identidades de experimentos existentes e lacunas históricas permanecem intactas.

### Implantar um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um commit limpo de código-fonte para o lote e aguarde a execução da CI. Compile para
cada sistema operacional, arquitetura e runtime Node de destino. Registre a revisão atual do backend,
do proprietário de processo e do Console separadamente, junto com a identidade e a saúde das
aplicações. Uma transição do backend pode avançar o controlador enquanto o proprietário
existente continua executando as aplicações.

Atualize um nó de teste primeiro. Antes de avançar para o próximo nó, verifique o RPC
autenticado, o avanço das confirmações de replicação, a entrega de um novo registro de log e a
saúde das aplicações em relação à linha de base. Em um controlador que serve o Console,
verifique também a versão publicada dos ativos e exercite a interface afetada. Se um novo
recurso exigir um proprietário diferente ou a reinicialização do Console, documente os processos
afetados, os critérios de parada, o artefato de reversão e o orçamento de recuperação antes de abrir
essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada responsável junto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e repositórios de aplicação para comportamentos específicos de domínio.
Apresente primeiro um caminho curto que funcione e, depois, configuração, semântica de falha/recuperação,
permissões e exemplos. A documentação pública do framework usa projetos de exemplo
genéricos; detalhes privados de implantação pertencem às evidências do operador fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano fornece a ordem de entrega e os critérios de aceite, não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara os artefatos de release obtidos de dois checkouts independentes. O Omnitron 0.4.45
usa os contratos publicados do Xec `^0.13.11` para inspeção e encerramento duráveis de
recursos de execução, produção de releases retidas e a API separada `@xec-sh/ssh`
(com `scripts/ci/workspace-build.mjs` verificando os grafos de tarefas do Turbo e hashes de entrada,
e o Xec validando source maps autocontidos dentro dos arquivos compactados de release).
O lockfile versionado registra as versões resolvidas e a integridade. A preparação de
release verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os arquivos compactados reais e o grafo de
dependências instalado; o recibo de uma release anterior não qualifica um candidato
alterado. O fluxo de entrega npm é:

1. Publique e verifique os pacotes Xec que fornecem esses contratos.
2. Gere o lockfile real do registro e verifique uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não satisfazem este critério.
3. Prepare o lote selado de arquivos compactados do Omnitron e verifique seus consumidores npm exatos.
   Publique apenas depois que o aceite, a limpeza e os recibos canônicos forem confirmados.
4. Qualifique os consumidores de documentação em relação às versões publicadas do Lumen e do Prism.

Antes de atualizar um runtime gerenciado, conclua separadamente a comparação independente de
builds, o CI e a transição e o rollback nativos nas versões selecionadas do Node.
Reutilize evidências apenas por meio do contrato verificado de identidade de entrada da receita e, em seguida,
aplique o plano revisado de transição e rollback da instalação. A qualificação
pode ser executada em paralelo com a entrega npm; a publicação não certifica que ela foi aprovada.

Esses são requisitos de dependência e aceite, não uma afirmação em tempo real de que um candidato
selecionado está publicado, qualificado para alterações de runtime ou ativo.

Execute `pnpm audit --audit-level low` para verificar as dependências de runtime e desenvolvimento,
e `pnpm check:packages` para verificar cada exportação pública dentro dos arquivos compactados.
Além disso, no CI e na preparação de release, os arquivos compactados reais são instalados em um consumidor
npm independente e suas dependências de produção são auditadas: overrides de workspace não protegem
um consumidor publicado. O KB publica sua árvore testada de dependências de extração usando bundled
dependencies padrão do npm. A admissão do framework verifica a identidade, os arquivos e as arestas de
dependência declaradas de cada pacote incluído, tanto na instalação npm quanto depois que o grafo
portátil da aplicação é materializado. Bundles não declarados, arquivos alterados, dependências ausentes
e links em arquivos compactados continuam sendo recusados.
Cada destino ainda precisa de sua própria identidade de runtime, evidência de inicialização e registro de rollout.

G09 e G14 incluem uma verificação no Chromium do componente de topologia de produção e de seu
worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após instalar o
Playwright Chromium. O fixture exercita serviços compartilhados em 320, 768 e 1440 pixels
CSS. Todos os links declarados devem ser renderizados, os limites do painel e do inspetor devem caber na tela, e
as posições alteradas com o ponteiro ou o teclado devem persistir após recarregar a página. Em uma instalação
em execução, compare também o número de links renderizados com o inventário e abra
uma conexão para inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visualização System](./console.md#system), leia um snapshot atualizado em cada nó
emissor de relatórios e, em seguida, compare seu hostname e PID do daemon com o mesmo destino selecionado pelo
controlador na CLI e no Console. O CI verifica que uma identidade de máquina pode reportar o
próprio host e não pode usar o método voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceite HTTP do daemon exercitam as verificações públicas de liveness e readiness, os erros de autenticação para as cinco RPCs detalhadas de Health e o acesso de leitura humano e de máquina. Os testes de replicação usam um peer TCP real que expõe uma outbox desprotegida e verificam que o controlador a rejeita. A confirmação exclusiva de máquina e a reconciliação administrativa têm testes separados. Os testes de recuperação do WAL incluem confirmações perdidas, respostas parciais, erros de disco e despejo por capacidade.

G05 usa as operações de release do Xec para descoberta de workspaces, preparação de
arquivos compactados imutáveis, verificação de tags e reconciliação de registro. O CI ensaia uma
publicação interrompida, uma retomada, um digest conflitante, um canal RC e uma
tag não relacionada contra endpoints Git e npm isolados. Consulte o
[procedimento de release para mantenedores](../community/contributing.md#release-process).

G01 e G02 implementam admissão assinada do destinatário para paradas de stacks gerenciadas e recuperação de releases retidas de aplicações. O PostgreSQL
identifica o líder atual e o SQLite retém a maior época de cada destinatário.
O teste de tomada de controle transfere a liderança após a etapa da aplicação e verifica que
o controlador anterior não pode desativar a infraestrutura, mesmo após recriar o
destinatário. Os métodos do protocolo de nó exigem uma identidade de máquina. A transferência de liderança
exige um administrador. A CLI e o Console exibem o nó, a época e o resultado do recibo.
O aceite de recuperação transfere um lease real do PostgreSQL entre inicializações consecutivas da aplicação e verifica que o controlador antigo não pode despachar a próxima. Os testes do proprietário exercitam processos reais e evidências de release. A ativação da frota e o aceite ponta a ponta em execução real são etapas separadas. Alocações anteriores
exigem evidência explícita de propriedade. Provisionamento, roteamento e recuperação com estado
ainda precisam de fencing específico por operação.

O candidato Xec 0.13 de G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado de `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável por autenticação,
verificação de host, canais, SFTP, encaminhamento e leases de conexão. O Core é responsável pela
adaptação de execução e mapeia falhas remotas para seu contrato comum de resultados.
Aplicações SSH diretas importam o pacote compartilhado; a automação do Omnitron usa o
adaptador do Core e seu driver de terminal usa `SSHClient`.

As políticas de confiança e autenticação fazem parte da identidade da conexão. Uma conexão
em pool revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede novos
trabalhos sem encerrar silenciosamente outro lease ativo. A verificação estrita de host
é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Depois que um comando é despachado, a perda de transporte
pode deixar seu resultado desconhecido; o cancelamento não comprova que o processo remoto
parou e nunca autoriza reexecução automática. Túneis ativos mantêm seus leases
ao longo dos prazos de ociosidade e tempo de vida. A limpeza normal é retomada após a liberação, e
erros de limpeza permanecem observáveis para o proprietário.

Os testes do pacote com peer independente e com artefatos instalados cobrem pacotes
malformados, estouro da janela de recepção, gravações em buffer durante o fechamento do canal, gravações
ChaCha aninhadas, tratamento de respostas e fechamento do SFTP, autenticação, confiança em chave de host
e limpeza com escopo definido. O sucesso dos testes no código-fonte é evidência para essas entradas de código-fonte;
ele não estabelece o aceite dos futuros arquivos compactados npm. G03 e G06 exigem
os mesmos testes e importações públicas de consumidor contra o fechamento selecionado dos pacotes
Core/SSH, sem nenhum alias de código-fonte irmão fornecendo um contrato ausente. Após a
ativação, registre a versão em execução e repita as verificações de papel, chave de host e sessão
pela CLI e pelo Console nos nós de destino.
