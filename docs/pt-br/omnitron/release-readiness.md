---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão para lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Prontidão para lançamento {#release-readiness}

Esta página define critérios de implementação e aceitação. Ela não é um relatório em tempo real do status de lançamento. Cada critério exige código, testes adversariais, documentação e verificação empacotada. A ativação de uma instalação precisa de seu próprio registro revisado. Acompanhe **implementado**, **verificado** e **ativado** separadamente: um teste aprovado no código-fonte não garante que a frota em execução tenha recebido uma correção. Use o recibo de qualificação do candidato e o status de cada instalação para tomar essas decisões.

O escopo inclui os bloqueios de lançamento conhecidos e as limitações de produto identificadas anteriormente. Não adie um item silenciosamente renomeando-o como um recurso de roadmap. Se uma dependência externa impedir a conclusão, registre a dependência exata e mantenha a capacidade indisponível ou explicitamente limitada até que seus critérios de aceitação sejam aprovados.

## Qualificação final no npm {#final-npm-qualification}

Congele um commit do código-fonte e prepare seu lote exato de arquivos empacotados. Confira os recibos com `--status`. Reserve `--finish` para o [publicador autorizado](../community/contributing.md#release-process) no registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

A preparação compila e empacota uma única vez e, em seguida, retém os arquivos empacotados antes de verificar três consumidores npm independentes: o runtime mínimo, todos os pacotes públicos juntos e o Lumen isoladamente. Cada um verifica as identidades dos arquivos instalados e executa uma auditoria; o consumidor do Lumen também verifica o comportamento de SSR, MCP e navegador. `release.json` só é gravado após o sucesso da aceitação e da limpeza. Um consumidor rejeitado pode tentar novamente a aceitação usando o mesmo produtor e os mesmos bytes dos arquivos; entradas alteradas ou arquivos corrompidos impedem a reutilização.

`--status` e a publicação verificam o inventário de arquivos aceitos, os recibos canônicos do produtor e de aceitação, o commit do código-fonte, a receita, a política e o lockfile de dependências. A publicação não repete compilações, verificações de consumidores nem o cálculo de hash da árvore de runtime. O processo de publicação pode usar uma versão do Node ou um ambiente diferente do produtor registrado. Aceitação ausente, limpeza incompleta ou evidências alteradas bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, executa uma segunda compilação independente e exige CI além de transição/rollback nativos nas versões do Node configuradas. A comparação, o CI e a qualificação nativa são executados simultaneamente e retêm suas próprias evidências de estágio. Um estágio com falha ou indisponível permanece como falho ou indisponível; a aceitação no npm não o substitui. Atualizações gerenciadas de runtime exigem essa qualificação. A qualificação completa do runtime não é pré-requisito para a publicação no npm.

A aceitação do runtime também cobre o contrato de admissão da instalação de destino:

1. A admissão remota de lançamento usa o protocolo verificado do proprietário residente e o alvo exato do Node que a instalação usará. Uma aplicação congelada é dona de seu próprio SDK; a igualdade com o commit Git do proprietário não constitui um contrato de compatibilidade. Identidade ausente, protocolo de proprietário sem suporte, fechamento incompleto ou um alvo diferente devem recusar a entrega. Consulte [admissão de lançamento](./releases.md).
2. As verificações de compilador e linter cobrem o código de produção e todas as fixtures de teste. Os testes de servidor do Omnitron herdam suas opções estritas de backend; os testes do Console usam sua configuração de navegador. Ambos fazem parte da verificação de tipos normal do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por meio do proprietário de execução anterior, verifica seu grafo privado de dependências, reutiliza a instalação verificada e restaura a aplicação retida. Uma versão correspondente do controlador por si só não comprova a compatibilidade da aplicação. Registre a aceitação da CLI e do Console separadamente das fixtures isoladas.

Não reutilize um resultado aprovado de um commit anterior como prova para o commit selecionado. A preparação e a publicação não ativam a frota. Qualquer pausa em produção necessária exige antes um plano explícito de transição, verificação e rollback.

Para uma exportação do SDK por mantenedores, execute o critério de reprodutibilidade a partir do repositório de código-fonte:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando autônomo executa a instalação congelada padrão e a compilação completa em dois checkouts independentes e, em seguida, compara tanto o runtime selado quanto cada arquivo de pacote normalizado. Uma saída bem-sucedida contém `runtime/`, `sdk/framework-manifest.json`, os arquivos do SDK e `QUALIFICATION.json`. Trate o recibo de qualificação como o marcador de conclusão; um diretório parcial não é uma exportação aceita. Sem `--revision`, o commit selecionado é `HEAD`.

O [fluxo de lançamento para mantenedores](../community/contributing.md#release-process) reutiliza a preparação aceita como a primeira compilação de reprodutibilidade, enquanto o comando autônomo faz ambas do zero. Exporte a partir dos arquivos verificados. Um status limpo no Git não torna canônico um diretório de build existente: a publicação do Console retém ativos mais antigos com hash para que abas abertas continuem carregando seus chunks. Essas gerações servidas não pertencem a um novo arquivo do SDK. Não substitua os arquivos selados de preparação por um empacotamento posterior de um checkout de trabalho.

## Invariantes {#invariants}

- Um projeto possui múltiplos ambientes/stacks; uma alocação identifica seu projeto, stack, carga de trabalho, revisão e encarnação de nó. Nomes de exibição e endereços de rede não estabelecem propriedade.
- Kysera é responsável pelas primitivas de banco de dados e pelo mecanismo de migração; Titan fornece ciclo de vida reutilizável, política, contratos e integração; Omnitron é responsável pela intenção de infraestrutura e pelas operações. Xec é responsável pela execução e SSH; Prism é responsável pela interação reutilizável.
- CLI, Console e agentes usam os mesmos contratos de servidor, permissões, diário de operações e motivos de diagnóstico. Os clientes nunca decidem se uma operação é segura.
- Toda mutação é admitida em relação à autoridade atual e aos recursos exatos. Um timeout significa um resultado desconhecido até ser reconciliado, não sucesso e nem permissão para repetir a operação.
- Aplicações em execução, experimentos fixados, dados e evidências históricas sobrevivem a atualizações de desenvolvimento e de backend. A substituição do proprietário de processo exige um plano revisado de pausa e rollback. Compilações a partir do código-fonte usam saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon básico não exige um SDK de agente, editor de navegador, conta em nuvem ou serviço de consenso.

## Portões de entrega ordenados {#ordered-delivery-gates}

| Portão | Implementação e limite arquitetural | Evidência de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventariar revisões de origem, artefatos ativos, proprietários, PIDs e horários de início das aplicações, esquema do banco de dados, recibos de replicação e ambiente de experimento fixado. Estabelecer um ambiente de testes isolado e reproduzível, além de fixtures de falhas. | Inventário antes e depois, artefatos imutáveis de rollback e nenhuma substituição de dependências ativas durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remover a autoridade de eleição anônima; vincular a identidade da máquina às operações permitidas. Substituir suposições voláteis de liderança por coordenação durável, semântica explícita de falhas e fencing. Rejeitar publicação insegura em rede com credenciais de administrador pré-semeadas. Declarar exatamente qual disponibilidade de banco de dados/coordenação o cluster exige. | Testes de identidade forjada, replay, época obsoleta, reinicialização, controladores concorrentes, partição, perda de banco de dados e resposta atrasada. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida da stack | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável da operação. Preservar a observação remota e a infraestrutura em caso de falha parcial. Lidar com novas tentativas, respostas perdidas, nós inacessíveis e identidades de implantação legadas sem parar outra stack. | Testes multinó com um nó inacessível, falha na parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. CLI e Console concordam quanto aos resultados parado, parcial e desconhecido. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação de protocolo revisada derivada de `ssh2`, sua atribuição MIT, contratos de cliente, SFTP e concessões de conexão. O Xec Core adapta esse pacote para execução de comandos; as aplicações não adicionam outro cliente SSH nem outra política de protocolo. Auditar defeitos upstream e o fork próprio; verificar confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos limite. Os tipos públicos e o protocolo devem ser instalados e funcionar a partir dos mesmos arquivos empacotados. | Fixtures independentes de interoperabilidade com OpenSSH; autenticação por senha/chave/agente; incompatibilidade de chave de host; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; descarte de túnel; nenhum vazamento de processos, descritores ou segredos. Verificações de limite de dependência distinguem importações diretas de entradas transitivas no arquivo de lock. Reproduzir relatos upstream relevantes e registrar mitigações. | G00; G02 antes da ativação da frota |
| G04 — Política de acesso compartilhada | Concluir concessões no escopo de recursos, papéis personalizados, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separar identidades humanas, de serviço e de agente; credenciais de máquina privilegiadas não podem se tornar delegação de usuário. Projetar MFA/SSO como adaptadores de identidade opcionais com cadastro e recuperação testados. | Mesma matriz de permissão/negação via HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e sessão obsoleta; testes de integração de aplicações. | G01 |
| G05 — Transação de release | Descobrir todos os workspaces publicáveis; validar exportações e ordenação de dependências. Tornar o dry-run somente leitura, tags de pré-lançamento corretas, alterações no git delimitadas ao escopo, push de tags exato e publicação parcial retomável sem sobrescrever versões já publicadas. Reparar pontos de entrada de publicação ausentes. | Registro sandbox e repositórios remotos git cobrindo publicação interrompida, versão existente, tag divergente, árvore suja, reexecução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação permanece como uma ação separada do operador. | G00 |
| G06 — Integração com o registro | Publicar artefatos verificados de Xec/Kysera, consumir versões do registro nos manifestos do Omnitron e das aplicações e remover caminhos irmãos/sobrescritas de vendor no momento do release. Preservar workspaces intencionais de desenvolvimento como um modo explícito. Manter as migrações acessíveis por meio da fachada do Omnitron. | Instalação, compilação e testes limpos a partir de tarballs com repositórios irmãos indisponíveis; manifestos e locks concordam; verificações de fechamento em tempo de execução e migração para cada aplicação. | G03, G04, G05 |
| G07 — Portões de qualidade obrigatórios | Corrigir erros de lint/tipos, fixtures obsoletos e comandos de teste que mascaram falhas. Exigir lint, compilador, testes unitários/de integração/de segurança significativos, exportações de pacotes, documentação e verificações de instalação limpa na CI. Isolar fixtures de serviço e preservar a falha original durante o encerramento. | Testes em vermelho falham a CI; fixtures obrigatórios indisponíveis falham de forma clara; a matriz suportada de Node/plataformas é aprovada; o site é compilado com verificações de links e conteúdo. | G01–G06; estender para cada portão posterior |
| G08 — Diagnósticos duráveis | Concluir confirmações de logs/métricas/auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preservar timestamps exatos e limites multilinhas, identidades de deduplicação e lacunas históricas explícitas. Adicionar cursores retomáveis e um adaptador de notificação Titan com entrega durável, novas tentativas e visibilidade de dead-letter. | Testes de queda/timeout/replay/carga, reconciliação da origem ao banco de dados, comportamento limitado de memória e armazenamento, códigos de diagnóstico idênticos na CLI e no Console. Efeitos sensíveis têm evidência de auditoria durável ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Concluir modelos de ambiente, alocação, vinculação de recursos e rotas, incluindo Docker/bare-metal/multinó e contratos de serviço isolados entre projetos. Estender o editor de topologia e o modelo de leitura existentes; não introduzir um registro de projetos paralelo. | Configuração portátil de ida e volta; propriedade inequívoca; arestas de dependência a partir de evidências declaradas e observadas; evidências obsoletas/ausentes diferenciadas; editor acessível em tamanhos estreitos e largos. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilizar um único ciclo de vida persistido de plano/admissão/execução/verificação para implantação, migração, substituição e escalonamento. Adicionar fencing de encarnação de nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição sem estado segura; exercícios de recuperação com estado e rollback específicos do provedor. Sem replay cego ou failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação Xec | Armazenar revisões executáveis imutáveis e entradas, expor validação/progresso/saída e adicionar agendamento durável/admissão por webhook. Separar trabalho reiniciável de efeitos que exigem reconciliação. Execução não confiável usa um limite real de isolamento com orçamentos de recursos e segredos. | Paridade entre CLI e Console; rejeição de adulteração de artefato; comportamento de cancelamento/reinicialização; deduplicação de gatilhos; limites contra fuga de sandbox; saída e consumo de recursos limitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Adaptadores opcionais de SDK de provedor usam as mesmas identidades delegadas e contratos de operação revisados. Suportam análise de logs, métricas, topologia e alertas antes da execução privilegiada. Resolvem autenticação de assinatura/API a partir de contratos de provedor suportados, sem herdar tokens de administrador. | Aplicação de limites por ferramenta, recurso, tempo e orçamento no servidor; concessões revogadas interrompem efeitos subsequentes; aprovação de plano exato; auditoria reproduzível; nenhum contorno arbitrário de terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preservar o modelo de painel duplo/múltiplo enquanto adiciona streams eficientes de transferência Netron, cópias retomáveis de nó para nó, verificações de conflito/versão, pré-visualizações limitadas e edição segura. Concluir feedback do ciclo de vida SSH e recuperação/reconexão de sessão explicitamente autorizada. | Cópia/edição em nó real com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de fuga por caminho/symlink; propriedade e expiração de sessão; verificação por teclado e em tamanhos móveis. | G03, G04, G08 |
| G14 — Consistência de produto do Console | Aplicar um único modelo de interação Prism a navegação, tabelas, filtros, menus, diálogos, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, nova tentativa/cancelamento e erros acionáveis compartilham o estado do backend. Delimitar comandos de teclado sem prender o foco; expor atalhos descobríveis. Reduzir pacotes iniciais por limites de capacidade. | Fluxos de navegador para escopos de administrador/operador/visualizador/personalizado, uso apenas com teclado, restauração de foco, rótulos para leitores de tela, viewports estreitas/largas, reconexão e operações lentas/com falha; orçamentos medidos de pacote e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Compilar candidatos selados, verificar expansão e rollback de migração, ativar o backend sem alterar proprietários de aplicação quando possível e então validar aplicações e interfaces públicas. Publicar documentação completa de pacotes/API/operações e notas de lançamento com os limites remanescentes declarados com exatidão. | Suíte completa de instalação limpa, compilação do site, verificações de papéis/SSH/arquivos/implantação via CLI e Console reais, identidades estáveis de aplicação, reconciliação de replicação e recibos, artefatos protegidos de experimento inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações ativas de runtime pendentes. O G07 cresce a cada portão implementado; ele não é adiado para o final. O progresso avança por meio de commits pequenos e revisáveis. Versões de pacotes tornam-se candidatas a release somente depois que seu runtime, seus tipos públicos e seus artefatos empacotados passam pelos mesmos contratos. A compatibilidade de SDK também exige uma atualização e um rollback de aplicação por meio do mesmo proprietário residente, incluindo uma instalação de desenvolvimento cujo caminho de inicialização permanece inalterado. Registre a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão do backend. A inicialização com um novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e rollback {#activation-and-rollback-contract}

Cada registro de ativação nomeia os digests atual e candidato, os processos afetados, as alterações de configuração/esquema, os comandos exatos, o prazo limite de prontidão, as sondas de aceitação, o gatilho de rollback e os comandos de rollback. Faça backups antes da troca e verifique o artefato de rollback antes de solicitar uma pausa. Não trate uma transferência apenas do backend como permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis no esquema permanecem no lugar durante o rollback de binários; um rollback destrutivo de esquema exige uma decisão separada de recuperação de dados. Verifique os binários antigos e novos suportados em relação ao esquema expandido. Para alterações remotas de ciclo de vida, mantenha a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de release deve distinguir falhas, espera por prontidão de domínio e evidências indisponíveis. Ele não deve declarar sucesso com base em um indicador de processo verde, ocultar um aviso enfraquecendo seu limite nem inferir que um processo inacessível foi encerrado. Identidades de experimentos existentes e lacunas históricas permanecem intactas.

### Implantar um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um commit de origem limpo para o lote e aguarde a conclusão da respectiva execução de CI. Gere os artefatos de compilação para cada sistema operacional, arquitetura e ambiente Node de destino. Registre separadamente as revisões atuais do backend, do proprietário de processo e do Console, juntamente com a identidade e a saúde da aplicação. Uma transferência de backend pode avançar o controlador enquanto o proprietário existente continua executando as aplicações.

Atualize primeiro um nó de teste. Antes de avançar para o próximo nó, verifique RPC autenticado, avanço das confirmações de replicação, entrega de um novo registro de log e saúde da aplicação em comparação com a linha de base. Em um controlador que serve o Console, verifique também a versão dos ativos publicados e exercite a UI afetada. Se um novo recurso exigir um proprietário diferente ou uma reinicialização do Console, documente seus processos afetados, critérios de parada, artefato de rollback e orçamento de recuperação antes de abrir essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada proprietária em conjunto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e os repositórios de aplicação para comportamentos específicos de domínio.
Forneça primeiro um caminho curto funcional e, em seguida, a configuração, a semântica de
falha/recuperação, as permissões e os exemplos. A documentação pública do framework utiliza
projetos de exemplo genéricos; detalhes de implantação privada pertencem às evidências do
operador fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano fornece a ordem de entrega e os portões de aceitação, não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara artefatos de release a partir de dois checkouts independentes. O Omnitron 0.4.43
utiliza os contratos publicados do Xec `^0.13.10` para inspeção e encerramento duráveis de
recursos de execução, produção de releases retidas e a API separada `@xec-sh/ssh`.
O lockfile commitado registra as versões resolvidas e a integridade. A preparação de
release verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os arquivos compactados reais e o grafo de
dependências instalado; o recibo de uma release anterior não qualifica um candidato
alterado. O fluxo de entrega via npm é:

1. Publicar e verificar os pacotes do Xec que fornecem esses contratos.
2. Gerar o lockfile real do registro e verificar uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não satisfazem este portão.
3. Preparar o lote de arquivos compactados selados do Omnitron e verificar seus consumidores npm exatos.
   Publique somente após a confirmação da aceitação, da limpeza e dos recibos canônicos.
4. Qualificar os consumidores de documentação em relação às versões publicadas do Lumen e do Prism.

Antes de atualizar um runtime gerenciado, conclua separadamente a comparação independente de
builds, o CI e a transição/reversão nativa nas versões selecionadas do Node.
Reutilize evidências apenas por meio do contrato verificado de identidade de entrada da receita e,
em seguida, aplique o plano revisado de transição e reversão da instalação. A qualificação
pode ser executada em paralelo com a entrega via npm; a publicação não certifica que ela foi aprovada.

Estes são requisitos de dependência e aceitação, não uma afirmação ativa de que um candidato
selecionado esteja publicado, qualificado para alterações de runtime ou ativo.

Execute `pnpm audit --audit-level low` para verificar dependências de runtime e de desenvolvimento,
e `pnpm check:packages` para validar cada exportação pública dentro dos arquivos empacotados.
Além disso, o CI e a preparação de release instalam os arquivos compactados reais em um consumidor npm
independente e auditam suas dependências de produção: overrides de workspace não protegem
um consumidor publicado. O KB publica sua árvore de dependências de extração testada usando
dependências empacotadas padrão do npm. A admissão do framework verifica a identidade,
os arquivos e as arestas de dependência declaradas de cada pacote incluído, tanto na instalação npm quanto
após a materialização do grafo portátil da aplicação. Pacotes não declarados, arquivos alterados, dependências
ausentes e links de arquivos compactados continuam sendo motivos de recusa.
Cada alvo ainda precisa de sua própria identidade de runtime, evidência de inicialização e registro de rollout.

G09 e G14 incluem uma verificação no Chromium do componente de topologia de produção e de seu
worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após instalar o
Playwright Chromium. A fixture exercita serviços compartilhados em 320, 768 e 1440 pixels CSS.
Todos os links declarados devem ser renderizados, os limites do painel e do inspetor devem caber na tela e
as posições alteradas com o ponteiro ou o teclado devem persistir após o recarregamento. Em uma instalação
em execução, compare também o número de links renderizados com o inventário e abra
uma conexão para inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visualização do sistema](./console.md#system), leia um snapshot recente em cada nó
reportante e, em seguida, compare seu hostname e PID do daemon com o mesmo alvo selecionado por meio
do controlador na CLI e no Console. O CI verifica se uma identidade de máquina pode reportar seu
próprio host e não pode usar o método voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceitação HTTP do daemon exercitam os endpoints públicos de liveness e readiness, os erros de autenticação para os cinco RPCs detalhados de Health e o acesso de leitura humano e de máquina. Os testes de replicação usam um peer TCP real expondo uma outbox desprotegida e verificam se o controlador a rejeita. A confirmação exclusiva de máquina e a reconciliação administrativa possuem testes separados. Os testes de recuperação de WAL incluem confirmações perdidas, respostas parciais, erros de disco e despejo por capacidade.

G05 utiliza as operações de release do Xec para descoberta de workspaces, preparação de
arquivos compactados imutáveis, verificação de tags e reconciliação de registro. O CI ensaia uma
publicação interrompida, uma retomada, um digest conflitante, um canal RC e uma
tag não relacionada contra endpoints isolados de Git e npm. Consulte o
[procedimento de release para mantenedores](../community/contributing.md#release-process).

G01 e G02 implementam admissão assinada por destinatário para paradas de stacks gerenciadas e recuperação de releases de aplicação retidas. O PostgreSQL
identifica o líder atual e o SQLite retém a época mais alta de cada destinatário.
O teste de assunção transfere a liderança após a etapa da aplicação e verifica se
o controlador anterior não consegue desativar a infraestrutura, mesmo após recriar o
destinatário. Métodos do protocolo de nó exigem uma identidade de máquina. A transferência de liderança
exige um administrador. A CLI e o Console exibem o nó, a época e o resultado do recibo.
A aceitação de recuperação transfere um lease real do PostgreSQL entre inicializações consecutivas da aplicação e verifica se o controlador antigo não consegue despachar a próxima. Testes do proprietário exercitam processos reais e evidências de release. A ativação de frota e a aceitação ponta a ponta ao vivo são portões separados. Alocações anteriores
exigem evidência explícita de propriedade. Provisionamento, roteamento e recuperação com estado
ainda precisam de fencing específico por operação.

O candidato do Xec 0.13 para G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado do `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável por autenticação,
verificação de host, canais, SFTP, encaminhamento e leases de conexão. O Core é responsável pela
adaptação de execução e mapeia falhas remotas para seu contrato comum de resultados.
Aplicações SSH diretas importam o pacote compartilhado; a automação do Omnitron usa
o adaptador do Core e seu driver de terminal usa `SSHClient`.

A política de confiança e autenticação faz parte da identidade da conexão. Uma conexão
em pool revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede novos
trabalhos sem encerrar silenciosamente outro lease ativo. A verificação estrita de host
é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Após o despacho de um comando, a perda de transporte
pode deixar seu resultado desconhecido; o cancelamento não é prova de que o processo remoto
parou e nunca autoriza a repetição automática. Túneis ativos mantêm seus leases
ao longo dos prazos de ociosidade e de tempo de vida. A limpeza normal é retomada após a liberação, e
os erros de limpeza permanecem observáveis para o proprietário.

Os testes do pacote com peer independente e artefato instalado cobrem pacotes malformados,
estouro da janela de recebimento, gravações em buffer durante o fechamento do canal, gravações
ChaCha aninhadas, tratamento de resposta e fechamento SFTP, autenticação, confiança em chave de host
e limpeza com escopo delimitado. A aprovação nos testes de código-fonte serve como evidência para essas entradas de origem;
ela não estabelece a aceitação dos futuros arquivos compactados do npm. G03 e G06 exigem
os mesmos testes e importações de consumidores públicos contra o fechamento selecionado dos pacotes Core/SSH,
sem nenhum alias de código-fonte irmão suprindo um contrato ausente. Após a
ativação, registre a versão em execução e repita as verificações de função, chave de host e sessão
pela CLI e pelo Console nos nós de destino.
