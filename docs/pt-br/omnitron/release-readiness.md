---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão de lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Prontidão de lançamento {#release-readiness}

Esta página define portões de implementação e aceitação. Ela não é um relatório
de status de lançamento em tempo real. Cada portão exige código, testes
adversariais, documentação e verificação empacotada. A ativação de uma
instalação requer seu próprio registro revisado. Acompanhe **implementado**,
**verificado** e **ativado** separadamente: um teste aprovado no código-fonte
não comprova que a frota em execução recebeu uma correção. Use o recibo de
qualificação do candidato e o status de cada instalação para tomar essas
decisões.

O escopo inclui os bloqueadores de lançamento conhecidos e as limitações de
produto identificadas anteriormente. Não adie silenciosamente um item
renomeando-o como recurso de roadmap. Se uma dependência externa impedir a
conclusão, registre a dependência exata e mantenha a capacidade indisponível ou
explicitamente limitada até que seus critérios de aceitação sejam aprovados.

## Qualificação final no npm {#final-npm-qualification}

Congele um único commit de origem e prepare seu lote exato de arquivos
compactados. Confira os recibos com `--status`. Reserve `--finish` para o
[publicador autorizado](../community/contributing.md#release-process) no
registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Artefatos de lançamento grandes do GitHub Actions (`8–160 MiB` em `github.com`)
são baixados em intervalos de bytes de `1 MiB` com até `6` workers simultâneos
(tempo limite de `300 s` por requisição), mantendo os intervalos verificados na
memória e reduzindo a concorrência pela metade até o mínimo de `2` ao longo de
até `2` novas tentativas em erros transitórios `GET failed`; o receptor verifica
o SHA-256 completo do ZIP e a lista exata de permissões de arquivos planejados
antes de gravar arquivos `0600` em uma área de preparação `0700`.

A preparação compila e empacota uma única vez e, em seguida, retém os arquivos
compactados antes de verificar três consumidores npm independentes: o runtime
mínimo, todos os pacotes públicos juntos e o Lumen isoladamente. Cada um
verifica as identidades dos arquivos compactados instalados e executa uma
auditoria; o consumidor do Lumen também verifica o comportamento de SSR, MCP e
navegador. O `release.json` só é gravado após a aceitação e a limpeza terem
êxito. Um consumidor rejeitado pode repetir a aceitação usando o mesmo produtor e
os mesmos bytes de arquivo compactado; entradas alteradas ou arquivos
compactados danificados recusam a reutilização.

`--status` e a publicação verificam o inventário de arquivos compactados
aceito, os recibos canônicos do produtor e da aceitação, o commit de origem, a
receita, a política e o lockfile de dependências. A publicação não repete
compilações, verificações de consumidores nem o cálculo de hash da árvore do
runtime. O processo de publicação pode usar uma versão do Node ou um ambiente
diferente do registrado para o produtor. Aceitação ausente, limpeza incompleta
ou evidências alteradas bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, executa uma
segunda compilação independente e exige CI, além de transição e rollback nativos
nas versões configuradas do Node. A comparação, a CI e a qualificação nativa
são executadas em paralelo e mantêm suas próprias evidências de etapa. Uma etapa
com falha ou indisponível permanece como falha ou indisponível; a aceitação no
npm não a substitui. Atualizações gerenciadas de runtime exigem essa
qualificação. A qualificação completa do runtime não é pré-requisito para a
publicação no npm.

A aceitação do runtime também abrange o contrato de admissão da instalação de
destino:

1. A admissão remota de lançamento usa o protocolo verificado do proprietário
   residente e o destino exato do Node que aquela instalação usará. Uma
   aplicação congelada é proprietária do seu SDK; a igualdade com o commit Git
   do proprietário não é um contrato de compatibilidade. Identidade ausente,
   protocolo de proprietário sem suporte, fechamento incompleto ou destino
   diferente devem recusar a entrega. Consulte
   [admissão de lançamento](./releases.md).
2. As verificações do compilador e do linter abrangem o código de produção e
   todos os fixtures de teste. Os testes de servidor do Omnitron herdam suas
   opções estritas de backend; os testes do Console usam sua configuração de
   navegador. Ambos fazem parte da verificação de tipos normal do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por
   meio do proprietário de execução anterior, verifica seu grafo privado de
   dependências, reutiliza a instalação verificada e restaura a aplicação
   retida. Uma versão correspondente do controlador, por si só, não é prova de
   compatibilidade da aplicação. Registre a aceitação da CLI e do Console
   separadamente dos fixtures isolados.

Não reutilize um resultado aprovado de um commit anterior como prova para o
commit selecionado. A preparação e a publicação não ativam a frota. Qualquer
pausa necessária em ambiente ativo exige primeiro um plano explícito de
transição, verificação e rollback.

Para uma exportação de SDK do mantenedor, execute o portão de reprodutibilidade
a partir do repositório de origem:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando independente executa a instalação congelada padrão e a compilação
completa em dois checkouts independentes e, em seguida, compara tanto o runtime
selado quanto cada arquivo compactado de pacote normalizado. Uma saída
bem-sucedida contém `runtime/`, `sdk/framework-manifest.json`, os arquivos
compactados do SDK e `QUALIFICATION.json`. Trate o recibo de qualificação como o
marcador de conclusão; um diretório parcial não é uma exportação aceita. Sem
`--revision`, o commit selecionado é `HEAD`.

O [fluxo de lançamento do mantenedor](../community/contributing.md#release-process)
reutiliza a preparação aceita como a primeira compilação de reprodutibilidade,
enquanto o comando independente executa ambas do zero. Exporte a partir dos
arquivos compactados verificados. Um status Git limpo não torna canônico um
diretório de compilação existente: a publicação do Console mantém ativos mais
antigos com hash para que abas abertas possam continuar carregando seus chunks.
Essas gerações servidas não pertencem a um novo arquivo compactado do SDK. Não
substitua arquivos compactados de preparação selados por um empacotamento
posterior de um checkout de trabalho.

## Invariantes {#invariants}

- Um projeto possui vários ambientes/stacks; uma alocação identifica seu
  projeto, stack, carga de trabalho, revisão e encarnação de nó. Nomes de
  exibição e endereços de rede não estabelecem propriedade.
- Kysera é responsável pelas primitivas de banco de dados e pelo mecanismo de
  migração; Titan fornece ciclo de vida, política, contratos e integração
  reutilizáveis; Omnitron é responsável pela intenção e pelas operações de
  infraestrutura. Xec é responsável pela execução e SSH; Prism é responsável
  pela interação reutilizável.
- CLI, Console e agentes usam os mesmos contratos de servidor, permissões,
  diário de operações e motivos de diagnóstico. Clientes nunca decidem se uma
  operação é segura.
- Toda mutação é admitida com base na autoridade atual e nos recursos exatos. Um
  tempo limite significa resultado desconhecido até a reconciliação, não
  sucesso nem permissão para reexecutar.
- Aplicações em execução, experimentos fixados, dados e evidências históricas
  sobrevivem a atualizações de desenvolvimento e de backend. A substituição do
  proprietário de processo requer um plano revisado de pausa e rollback.
  Compilações de origem usam saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon
  básico não exige um SDK de agente, editor de navegador, conta na nuvem ou
  serviço de consenso.

## Portões de entrega ordenados {#ordered-delivery-gates}

| Portão | Implementação e limite arquitetural | Evidência de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventariar revisões de origem, artefatos ativos, proprietários, PIDs/horários de início das aplicações, esquema do banco de dados, recibos de replicação e ambiente de experimento fixado. Estabelecer um ambiente de testes isolado e reproduzível e fixtures de falha. | Inventário de antes/depois, artefatos imutáveis de reversão, sem substituição de dependências ativas durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remover a autoridade de eleição anônima; vincular a identidade da máquina às operações permitidas. Substituir premissas voláteis de liderança por coordenação durável, semântica explícita de falha e fencing. Rejeitar publicação insegura na rede com credenciais iniciais de administrador. Declarar exatamente qual disponibilidade de banco de dados/coordenação o cluster exige. | Testes de identidade forjada, replay, época obsoleta, reinicialização, controladores concorrentes, partição, perda de banco de dados e resposta atrasada. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida de stacks | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável de operação. Preservar a observação remota e a infraestrutura em caso de falha parcial. Tratar tentativas repetidas, respostas perdidas, nós inacessíveis e identidades legadas de implantação sem parar outra stack. | Testes multinó com um nó inacessível, falha de parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. CLI/Console concordam quanto aos resultados parado, parcial e desconhecido. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação de protocolo revisada derivada de `ssh2`, sua atribuição MIT, contratos de cliente, SFTP e concessões de conexão. O Xec Core adapta esse pacote para execução de comandos; aplicações não adicionam outro cliente SSH ou política de protocolo. Auditar defeitos upstream e o fork próprio; verificar confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos. Tipos públicos e o protocolo devem ser instalados e funcionar a partir dos mesmos arquivos empacotados. | Fixtures independentes de interoperabilidade OpenSSH; autenticação por senha/chave/agente; divergência de chave de host; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; descarte de túnel; sem vazamento de processos, descritores ou segredos. Verificações de limite de dependências distinguem importações diretas de entradas transitivas do arquivo de bloqueio. Reproduzir relatos upstream relevantes e registrar mitigações. | G00; G02 antes da ativação da frota |
| G04 — Política de acesso compartilhada | Concluir concessões com escopo de recurso, papéis personalizados, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separar identidades humanas, de serviço e de agente; credenciais privilegiadas de máquina não podem se tornar delegação de usuário. Projetar MFA/SSO como adaptadores de identidade opcionais com cadastro e recuperação testados. | Mesma matriz de permissão/negação via HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e sessão obsoleta; testes de integração de aplicações. | G01 |
| G05 — Transação de release | Descobrir todos os workspaces publicáveis; validar exportações e ordenação de dependências. Tornar a simulação (dry-run) somente leitura, as tags de pré-lançamento corretas, as alterações do git restritas ao escopo, o envio de tags exato e a publicação parcial retomável sem sobrescrever versões publicadas. Corrigir pontos de entrada de publicação ausentes. | Registro de sandbox e remotos git cobrindo publicação interrompida, versão existente, tag divergente, árvore suja, nova execução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação permanece uma ação separada do operador. | G00 |
| G06 — Integração com registro | Lançar artefatos verificados de Xec/Kysera, consumir versões do registro nos manifestos do Omnitron e das aplicações e remover caminhos irmãos/sobrescritas de vendor no momento da release. Preservar workspaces intencionais de desenvolvimento como um modo explícito. Manter as migrações acessíveis pela fachada do Omnitron. | Instalação/compilação/teste limpos a partir de tarballs com repositórios irmãos indisponíveis; manifestos e arquivos de bloqueio concordam; verificações de fechamento em tempo de execução e de migração para cada aplicação. | G03, G04, G05 |
| G07 — Portões de qualidade obrigatórios | Corrigir erros de lint/tipagem, fixtures obsoletas e comandos de teste que mascaram falhas. Exigir verificações de lint, compilador, testes significativos unitários/de integração/de segurança, exportações de pacotes, documentação e instalação limpa no CI. Isolar fixtures de serviço e preservar a falha original durante a limpeza. | Testes vermelhos fazem o CI falhar; fixtures obrigatórias indisponíveis falham de forma clara; a matriz suportada de Node/plataformas passa; o site é compilado com verificações de links/conteúdo. | G01–G06; estender para cada portão posterior |
| G08 — Diagnósticos duráveis | Concluir confirmações de logs/métricas/auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preservar timestamps exatos/limites multilinha, identidades de deduplicação e lacunas históricas explícitas. Adicionar cursores retomáveis e um adaptador de notificação Titan com entrega durável, novas tentativas e visibilidade de dead-letter. | Testes de queda/timeout/replay/carga, reconciliação da origem ao banco de dados, comportamento limitado de memória/armazenamento, códigos de diagnóstico idênticos no CLI/Console. Efeitos sensíveis têm evidência de auditoria durável ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Concluir modelos de ambiente, alocação, vínculo de recursos e rotas, incluindo Docker/bare-metal/multinó e contratos de serviço isolados entre projetos. Estender o editor de topologia e o modelo de leitura existentes; não introduzir um registro paralelo de projetos. | Configuração portátil de ida e volta (round-trip); propriedade inequívoca; arestas de dependência a partir de evidências declaradas e observadas; evidências obsoletas/ausentes distinguidas; editor acessível em tamanhos estreitos e largos. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilizar um único ciclo de vida persistido de plano/admissão/execução/verificação para implantação, migração, substituição e escalonamento. Adicionar fencing de encarnação do nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição segura sem estado; exercícios de recuperação com estado específica do provedor e de reversão. Sem replay cego ou failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação Xec | Armazenar revisões executáveis e entradas imutáveis, expor validação/progresso/saída e adicionar agendamento durável/admissão de webhooks. Separar trabalho reiniciável de efeitos que exigem reconciliação. A execução não confiável usa um limite real de isolamento com orçamentos de recursos e segredos. | Paridade entre CLI/Console; rejeição de adulteração de artefatos; comportamento de cancelamento/reinicialização; deduplicação de gatilhos; limites contra escape de sandbox; saída e consumo de recursos limitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agentes | Adaptadores opcionais de SDK de provedor usam as mesmas identidades delegadas e contratos de operação revisados. Suportar análise de logs, métricas, topologia e alertas antes da execução privilegiada. Resolver autenticação por assinatura/API a partir dos contratos suportados do provedor, sem herdar tokens de administrador. | Aplicação no servidor de limites por ferramenta, recurso, tempo e orçamento; concessões revogadas interrompem efeitos subsequentes; aprovação do plano exato; auditoria reproduzível; sem contornos arbitrários de terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preservar o modelo de painel duplo/multipainel adicionando fluxos eficientes de transferência Netron, cópias retomáveis nó a nó, verificações de conflito/versão, pré-visualizações limitadas e edição segura. Concluir o feedback do ciclo de vida SSH e a recuperação/reconexão de sessão explicitamente autorizada. | Cópia/edição em nós reais com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de escape por caminho/link simbólico; propriedade e expiração de sessão; verificação por teclado e em tamanhos móveis. | G03, G04, G08 |
| G14 — Consistência de produto do Console | Aplicar um único modelo de interação Prism à navegação, tabelas, filtros, menus, diálogos, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, nova tentativa/cancelamento e erros acionáveis compartilham o estado do backend. Limitar comandos de teclado ao escopo sem prender o foco; expor atalhos fáceis de descobrir. Reduzir os bundles iniciais por limites de capacidade. | Fluxos de navegador para escopos administrador/operador/visualizador/personalizado, uso apenas por teclado, restauração de foco, rótulos para leitores de tela, viewports estreitas e largas, reconexão e operações lentas/com falha; orçamentos medidos de bundle e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Compilar candidatos selados, verificar expansão e reversão de migrações, ativar o backend sem alterar os proprietários das aplicações sempre que possível e, em seguida, validar aplicações e interfaces públicas. Publicar documentação completa de pacotes/APIs/operações e notas de release com os limites remanescentes declarados com exatidão. | Suíte completa de instalação limpa, compilação do site, verificações de papéis/SSH/arquivos/implantação via CLI e Console reais, identidades estáveis de aplicações, reconciliação de replicação e recibos, artefatos de experimento protegidos inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações ativas de tempo de execução pendentes. O G07 cresce a cada
portão implementado; ele não é adiado para o final. O progresso avança por meio de commits
pequenos e revisáveis. As versões de pacotes tornam-se candidatas a release somente depois que
seu runtime, seus tipos públicos e seus artefatos empacotados passam pelos mesmos contratos. A compatibilidade de SDK
também exige atualização e reversão de uma aplicação pelo mesmo proprietário residente,
incluindo uma instalação de desenvolvimento cujo caminho de bootstrap permanece inalterado. Registre
a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão
do backend. A inicialização de um novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e reversão {#activation-and-rollback-contract}

Cada registro de ativação informa os digests atual e candidato, os processos afetados,
as alterações de configuração/esquema, os comandos exatos, o prazo de prontidão, as sondas de aceitação,
o gatilho de reversão e os comandos de reversão. Faça backups antes da troca e verifique o
artefato de reversão antes de solicitar uma pausa. Não trate uma transferência apenas de backend como
permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis de esquema permanecem aplicadas durante a reversão binária; a reversão
destrutiva de esquema exige uma decisão separada de recuperação de dados. Verifique os binários antigos
e novos suportados em relação ao esquema expandido. Para alterações remotas de ciclo de vida, mantenha
a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de release deve distinguir falhas, espera pela prontidão do domínio e
evidência indisponível. Ele não deve declarar sucesso a partir de um indicador verde de processo,
ocultar um aviso enfraquecendo seu limite nem inferir que um processo inacessível foi
interrompido. As identidades de experimento existentes e as lacunas históricas permanecem intactas.

### Implantar um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um único commit de origem limpo para o lote e aguarde a execução do CI. Compile para
cada plataforma de destino (sistema operacional, arquitetura de CPU e ambiente de execução Node). Registre separadamente as revisões atuais do backend,
do proprietário de processo e do Console, junto com a identidade e a integridade
das aplicações. Uma transferência de backend pode avançar o controlador enquanto o proprietário
existente continua executando as aplicações.

Atualize primeiro um nó de teste. Antes de avançar para o próximo nó, verifique a RPC
autenticada, o avanço das confirmações de replicação, a entrega de um registro de log recente e
a integridade da aplicação em relação à linha de base. Em um controlador que serve o Console,
verifique também a versão publicada dos ativos e exercite a interface afetada. Se um novo
recurso exigir um proprietário diferente ou a reinicialização do Console, documente os processos
afetados, os critérios de parada, o artefato de reversão e o orçamento de recuperação antes de abrir
essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada responsável junto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e repositórios de aplicação para comportamento específico de domínio.
Apresente primeiro um caminho funcional curto e, depois, configuração, semântica de
falha/recuperação, permissões e exemplos. A documentação pública do framework usa projetos
de exemplo genéricos; detalhes privados de implantação pertencem às evidências do operador
fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano fornece a ordem de entrega e os critérios de aceitação, não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara os artefatos de release de dois checkouts independentes. O Omnitron 0.4.48
usa os contratos publicados do Xec `^0.13.11` para inspeção e encerramento duráveis de
recursos de execução, produção de releases retidas e a API separada `@xec-sh/ssh`
(com `scripts/ci/workspace-build.mjs` verificando os grafos de tarefas do Turbo e os hashes de entrada,
o Xec validando source maps autocontidos dentro dos arquivos compactados de release,
a cobertura de CI em instalação selada de `@omnitron-dev/omnitron/storage-bootstrap`
e da anexação em caso de perda de lease via `node test/runtime/storage-bootstrap.js dist`, além das
verificações de paginação S3 de `titan-storage` rejeitando listagens parciais com status diferente de 200 ou com limite inferior via
`StartAfter`/`Delimiter` antes da consolidação da cota).
O lockfile confirmado no repositório registra as versões resolvidas e a integridade. A preparação de
release verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os arquivos compactados reais e o grafo de
dependências instalado; o recibo de uma release anterior não qualifica um candidato
alterado. O fluxo de entrega npm é:

1. Publique e verifique os pacotes Xec que fornecem esses contratos.
2. Gere o lockfile real do registro e verifique uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não satisfazem esta etapa de aceitação.
3. Prepare o lote de arquivos compactados selados do Omnitron e verifique seus consumidores npm exatos.
   Publique somente depois que a aceitação, a limpeza e os recibos canônicos forem confirmados.
4. Qualifique os consumidores de documentação em relação às versões publicadas do Lumen e do Prism.

Antes de atualizar um ambiente de execução gerenciado, conclua separadamente a
comparação independente de builds, o CI e a transição/reversão nativa nas versões
selecionadas do Node. Reutilize evidências apenas por meio do contrato verificado de
identidade de entrada da receita e, em seguida, aplique o plano revisado de transição e
reversão da instalação. A qualificação pode ocorrer em paralelo com a entrega npm; a
publicação não certifica que ela foi aprovada.

Estes são requisitos de dependência e aceitação, não uma afirmação em tempo real de
que um candidato selecionado está publicado, qualificado para alterações no ambiente de execução ou ativo.

Execute `pnpm audit --audit-level low` para verificar as dependências de execução e de
desenvolvimento e `pnpm check:packages` para verificar cada exportação pública dentro
dos arquivos compactados. O CI e a preparação de release também instalam os arquivos
compactados reais em um consumidor npm independente e auditam suas dependências de
produção: sobrescritas de workspace não protegem um consumidor publicado. O KB publica
sua árvore de dependências de extração testada usando dependências empacotadas padrão
do npm. A admissão do framework verifica a identidade, os arquivos e as arestas de
dependência declaradas de cada pacote incluído, tanto na instalação npm quanto após a
materialização do grafo portátil da aplicação. Pacotes empacotados não declarados,
arquivos alterados, dependências ausentes e links nos arquivos compactados continuam
sendo recusados.
Cada destino ainda precisa de sua própria identidade de execução, evidência de
inicialização e registro de implantação.

G09 e G14 incluem uma verificação em Chromium do componente de topologia de produção e
de seu worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após
instalar o Playwright Chromium. O cenário de teste exercita serviços compartilhados em 320,
768 e 1440 pixels CSS. Todos os links declarados devem ser renderizados, os limites do
painel e do inspetor devem caber na tela e as posições alteradas com o ponteiro ou o
teclado devem persistir após o recarregamento. Em uma instalação em execução, compare
também o número de links renderizados com o inventário e abra uma conexão para
inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visualização de Sistema](./console.md#system), leia um snapshot atualizado em cada nó
que envia relatórios e, em seguida, compare seu hostname e PID do daemon com o mesmo
destino selecionado por meio do controlador na CLI e no Console. O CI verifica se uma
identidade de máquina consegue reportar seu próprio host e não consegue usar o método
voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceitação HTTP do daemon exercitam as verificações públicas de atividade (liveness) e prontidão (readiness), erros de autenticação para os cinco RPCs detalhados de Health e o acesso de leitura humano e de máquina. Os testes de replicação usam um par TCP real que expõe uma outbox desprotegida e verificam se o controlador o rejeita. A confirmação exclusiva de máquina e a reconciliação administrativa têm testes separados. Os testes de recuperação de WAL incluem confirmações perdidas, respostas parciais, erros de disco e despejo por capacidade.

O G05 usa as operações de release do Xec para descoberta de workspace, preparação de
arquivos compactados imutáveis, verificação de tags e reconciliação de registro. O CI
ensaia uma publicação interrompida, uma retomada, um digest conflitante, um canal RC e
uma tag não relacionada em endpoints Git e npm isolados. Consulte o
[procedimento de release para mantenedores](../community/contributing.md#release-process).

G01 e G02 implementam a admissão assinada de destinatários para paradas gerenciadas de
stacks e recuperação de releases retidas da aplicação. O PostgreSQL identifica o líder
atual e o SQLite retém a maior época (epoch) de cada destinatário. O teste de assunção de
liderança transfere a liderança após a etapa da aplicação e verifica se o controlador
anterior não consegue descomissionar a infraestrutura, mesmo após recriar o destinatário.
Os métodos de protocolo de nó exigem uma identidade de máquina. A transferência de
liderança exige um administrador. A CLI e o Console exibem o nó, a época e o resultado do
recibo. A aceitação de recuperação transfere um lease real do PostgreSQL entre
inicializações consecutivas da aplicação e verifica se o controlador antigo não consegue
despachar a próxima. Os testes do proprietário exercitam processos reais e evidências de
release. A ativação da frota e a aceitação ponta a ponta em ambiente real são etapas de
aceitação separadas. Alocações anteriores exigem evidência explícita de propriedade. O
provisionamento, o roteamento e a recuperação com estado ainda precisam de isolamento
(fencing) específico por operação.

O candidato Xec 0.13 do G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado do `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável pela autenticação,
verificação de host, canais, SFTP, encaminhamento e leases de conexão. O Core é
responsável pela adaptação da execução e mapeia falhas remotas para seu contrato comum de
resultados. Aplicações SSH diretas importam o pacote compartilhado; a automação do
Omnitron usa o adaptador do Core e seu driver de terminal usa `SSHClient`.

A política de confiança e autenticação faz parte da identidade da conexão. Uma conexão
em pool revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede
novos trabalhos sem encerrar silenciosamente outro lease ativo. A verificação estrita de
host é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Depois que um comando é despachado, a perda de
transporte pode deixar seu resultado desconhecido; o cancelamento não é prova de que o
processo remoto parou e nunca autoriza reexecução automática. Túneis ativos retêm seus
leases mesmo após os prazos de inatividade e de tempo de vida. A limpeza normal é
retomada após a liberação, e os erros de limpeza permanecem observáveis para o
proprietário.

Os testes com par independente e com artefatos instalados do pacote cobrem pacotes
malformados, estouro da janela de recepção, escritas em buffer durante o fechamento do
canal, escritas ChaCha aninhadas, tratamento de respostas e fechamento SFTP, autenticação,
confiança de chave de host e limpeza limitada. Já o sucesso dos testes no código-fonte é
evidência para essas entradas de código-fonte; não estabelece a aceitação dos futuros
arquivos compactados npm. G03 e G06 exigem os mesmos testes e importações públicas de
consumidor em relação ao fechamento selecionado dos pacotes Core/SSH, sem nenhum alias de
código-fonte irmão suprindo um contrato ausente. Após a ativação, registre a versão em
execução e repita as verificações de função, chave de host e sessão por meio da CLI e do
Console nos nós de destino.
