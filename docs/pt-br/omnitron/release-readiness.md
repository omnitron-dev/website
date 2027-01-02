---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão para lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Prontidão para lançamento {#release-readiness}

Esta página define os critérios de implementação e aceitação. Ela não é um relatório
de status de lançamento em produção. Cada critério exige código, testes adversariais,
documentação e verificação empacotada. A ativação de uma instalação exige seu próprio
registro revisado. Acompanhe **implementado**, **verificado** e **ativado** separadamente:
um teste de código-fonte aprovado não comprova que a frota em execução recebeu uma
correção. Use o recibo de qualificação do candidato e o status de cada instalação para
essas decisões.

O escopo inclui os bloqueios de lançamento conhecidos e as limitações de produto
identificadas anteriormente. Não adie um item silenciosamente renomeando-o como um
recurso de roadmap. Se uma dependência externa impedir a conclusão, registre a
dependência exata e mantenha a capacidade indisponível ou explicitamente limitada até
que seus critérios de aceitação sejam aprovados.

## Qualificação final no npm {#final-npm-qualification}

Congele um commit de origem e prepare seu lote exato de arquivos. Verifique os recibos com `--status`. Reserve `--finish` para o [publicador autorizado](../community/contributing.md#release-process) no registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Artefatos de lançamento grandes do GitHub Actions (`8–160 MiB` no `github.com`) são
transmitidos por meio de um único GET de ZIP nativo limitado durante a qualificação no
Linux, recorrendo a intervalos de bytes de `1 MiB` entre até `6` workers simultâneos
(tempo limite de `300 s` por requisição) apenas se o GET falhar antes da chegada dos
bytes. Intervalos verificados permanecem em memória, a simultaneidade cai pela metade até
`2` entre novas tentativas em erros transitórios `GET failed`, e um único intervalo
retido é concluído em dois subintervalos sem repetir downloads já verificados. Passe
`--native-archive <file>` em `xec update fetch` ou `xec host-operator` para reutilizar
um ZIP privado verificado após uma transferência com falha (verificando novamente o ID da
execução e o SHA-256 de forma independente). Jobs de CI com falha são relatados
explicitamente durante a preparação dos arquivos, e o receptor verifica o SHA-256 completo
do ZIP e a lista exata de arquivos planejados permitidos antes de gravar arquivos `0600`
no staging `0700`.

A preparação compila e empacota uma vez e, em seguida, retém os arquivos antes de verificar
três consumidores npm independentes: o runtime mínimo, todos os pacotes públicos juntos e
o Lumen isoladamente. Cada um verifica as identidades dos arquivos instalados e executa uma
auditoria; o consumidor do Lumen também verifica o comportamento de SSR, MCP e navegador.
`release.json` só é gravado após a aceitação e a limpeza serem concluídas com êxito. Um
consumidor rejeitado pode tentar novamente a aceitação com o mesmo produtor e os mesmos
bytes de arquivo; entradas alteradas ou arquivos danificados recusam a reutilização.

`--status` e a publicação verificam o inventário de arquivos aceito, os recibos canônicos
do produtor e de aceitação, o commit de origem, a receita, a política e o lockfile de
dependências. A publicação não repete compilações, verificações de consumidores ou hashing
da árvore de runtime. O processo de publicação pode usar uma versão do Node ou um ambiente
diferente do produtor registrado. Aceitação ausente, limpeza incompleta ou evidências
alteradas bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, realiza uma segunda
compilação independente e exige CI mais transição/rollback nativos nas versões do Node
configuradas. A comparação, o CI e a qualificação nativa são executados simultaneamente e
retêm as evidências de seu próprio estágio. Um estágio com falha ou indisponível permanece
com falha ou indisponível; a aceitação no npm não o substitui. Atualizações gerenciadas do
runtime exigem essa qualificação. A qualificação completa do runtime não é um
pré-requisito para a publicação no npm.

A aceitação do runtime também cobre o contrato de admissão da instalação de destino:

1. A admissão de lançamento remoto usa o protocolo verificado do proprietário residente e o
   alvo exato do Node que a instalação usará. Uma aplicação congelada é dona de seu SDK;
   a igualdade com o commit Git do proprietário não é um contrato de compatibilidade.
   Identidade ausente, protocolo de proprietário sem suporte, um fechamento incompleto ou um
   alvo diferente devem recusar a entrega. Consulte [admissão de lançamento](./releases.md).
2. As verificações de compilador e linter cobrem o código de produção e todas as fixtures
   de teste. Os testes de servidor do Omnitron herdam suas opções estritas de backend; os
   testes do Console usam sua configuração de navegador. Ambos pertencem à verificação de
   tipos normal do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por meio do
   proprietário de execução anterior, verifica seu grafo de dependências privado, reutiliza
   a instalação verificada e restaura a aplicação retida. Uma versão correspondente do
   controlador por si só não é prova de compatibilidade da aplicação. Registre a aceitação
   da CLI e do Console separadamente das fixtures isoladas.

Não reutilize um resultado aprovado de um commit anterior como prova para o commit
selecionado. A preparação e a publicação não ativam a frota. Qualquer pausa necessária em
produção precisa primeiro de um plano explícito de transição, verificação e rollback.

Para uma exportação do SDK por mantenedores, execute o critério de reprodutibilidade a
partir do repositório de código-fonte:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando independente executa a instalação congelada comum e a compilação completa em
dois checkouts independentes e, em seguida, compara tanto o runtime selado quanto cada
arquivo de pacote normalizado. Uma saída bem-sucedida contém `runtime/`,
`sdk/framework-manifest.json`, os arquivos do SDK e `QUALIFICATION.json`. Trate o recibo
de qualificação como o marcador de conclusão; um diretório parcial não é uma exportação
aceita. Sem `--revision`, o commit selecionado é `HEAD`.

O [fluxo de trabalho de lançamento para mantenedores](../community/contributing.md#release-process)
reutiliza a preparação aceita como a primeira compilação de reprodutibilidade, enquanto o
comando independente faz ambas do zero. Exporte a partir dos arquivos verificados. Um
status limpo no Git não torna um diretório de compilação existente canônico: a publicação
do Console retém ativos antigos com hash para que abas abertas possam continuar carregando
seus chunks. Essas gerações servidas não pertencem a um novo arquivo do SDK. Não
substitua arquivos de preparação selados por um empacotamento posterior de um checkout de
trabalho.

## Invariantes {#invariants}

- Um projeto possui múltiplos ambientes/stacks; uma alocação identifica seu projeto,
  stack, workload, revisão e encarnação de nó. Nomes de exibição e endereços de rede não
  estabelecem propriedade.
- Kysera é responsável pelas primitivas de banco de dados e pelo mecanismo de migração;
  Titan fornece ciclo de vida, políticas, contratos e integração reutilizáveis; Omnitron é
  responsável pela intenção de infraestrutura e operações. Xec é responsável pela execução
  e SSH; Prism é responsável pela interação reutilizável.
- CLI, Console e agentes usam os mesmos contratos de servidor, permissões, diário de
  operações e motivos de diagnóstico. Os clientes nunca decidem se uma operação é segura.
- Toda mutação é admitida com base na autoridade atual e nos recursos exatos. Um tempo
  limite excedido significa um resultado desconhecido até ser reconciliado, não sucesso e
  nem permissão para repetir.
- Aplicações em execução, experimentos fixados, dados e evidências históricas sobrevivem
  a atualizações de desenvolvimento e de backend. A substituição do proprietário do processo
  exige um plano revisado de pausa e rollback. Compilações a partir do código-fonte usam
  saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon básico não
  exige um SDK de agente, editor no navegador, conta na nuvem ou serviço de consenso.

## Portões de entrega ordenados {#ordered-delivery-gates}

| Portão | Implementação e limite arquitetural | Evidência de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventarie revisões de código-fonte, artefatos ativos, proprietários, PIDs/horários de início de aplicações, esquema de banco de dados, recibos de replicação e o ambiente de experimento fixado. Estabeleça um ambiente de testes isolado e reproduzível com fixtures de falha. | Inventário de antes e depois, artefatos de reversão imutáveis e nenhuma substituição de dependências em execução durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remova a autoridade de eleição anônima; vincule a identidade da máquina às operações permitidas. Substitua suposições voláteis de liderança por coordenação durável, semântica explícita de falha e fencing. Rejeite a publicação insegura em rede com credenciais iniciais de administrador. Declare exatamente qual disponibilidade de banco de dados e coordenação o cluster exige. | Testes de identidade forjada, replay, época obsoleta, reinicialização, controladores concorrentes, partição, perda de banco de dados e resposta atrasada. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida da stack | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável de operação. Preserve a observação remota e a infraestrutura em caso de falha parcial. Trate novas tentativas, respostas perdidas, nós inacessíveis e identidades de implantação legadas sem interromper outra stack. | Testes multinó com um nó inacessível, falha na parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. A CLI e o Console concordam quanto a resultados parados, parciais e desconhecidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação revisada do protocolo derivada de `ssh2`, sua atribuição MIT, contratos de cliente, SFTP e concessões de conexão. O Xec Core adapta esse pacote para a execução de comandos; as aplicações não adicionam outro cliente SSH nem outra política de protocolo. Audite defeitos do upstream e o fork mantido internamente; verifique confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos limite. Os tipos públicos e o protocolo devem ser instalados e funcionar a partir dos mesmos pacotes arquivados. | Fixtures independentes de interoperabilidade com OpenSSH; autenticação por senha/chave/agente; incompatibilidade de chave de host; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; descarte de túnel; nenhum vazamento de processos, descritores ou segredos. Verificações de limite de dependência distinguem importações diretas de entradas transitivas do lockfile. Reproduza relatos relevantes do upstream e registre as mitigações. | G00; G02 antes da ativação da frota |
| G04 — Política de acesso compartilhada | Conclua concessões com escopo de recurso, papéis personalizados, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separe identidades humanas, de serviço e de agente; credenciais privilegiadas de máquina não podem se tornar delegação de usuário. Projete MFA/SSO como adaptadores opcionais de identidade com cadastro e recuperação testados. | Mesma matriz de permissão/negação via HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e sessão obsoleta; testes de integração de aplicações. | G01 |
| G05 — Transação de release | Descubra todos os workspaces publicáveis; valide exportações e ordenação de dependências. Torne a simulação (dry-run) somente leitura, as tags de pré-lançamento corretas, as alterações no git com escopo delimitado, o push de tags exato e a publicação parcial retomável sem sobrescrever versões já publicadas. Corrija pontos de entrada de publicação ausentes. | Registro sandbox e remotos git cobrindo publicação interrompida, versão existente, tag divergente, árvore de trabalho suja, reexecução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação permanece como uma ação separada do operador. | G00 |
| G06 — Integração com o registro | Publique artefatos verificados do Xec/Kysera, consuma versões do registro nos manifestos do Omnitron e das aplicações e remova caminhos irmãos e sobrescritas de vendor no momento do release. Preserve workspaces intencionais de desenvolvimento como um modo explícito. Mantenha as migrações acessíveis por meio da fachada do Omnitron. | Instalação limpa, build e testes a partir de tarballs com repositórios irmãos indisponíveis; manifestos e arquivos de lock concordam entre si; verificações de fechamento de runtime e migração para cada aplicação. | G03, G04, G05 |
| G07 — Portões de qualidade obrigatórios | Corrija erros de lint e de tipos, fixtures obsoletas e comandos de teste que mascaram falhas. Exija no CI verificações de lint, compilador, testes significativos (unitários, de integração e de segurança), exportações de pacotes, documentação e instalação limpa. Isole fixtures de serviço e preserve a falha original durante a etapa de limpeza. | Testes que falham reprovam o CI; fixtures obrigatórias indisponíveis falham de forma clara; a matriz de versões do Node e plataformas suportadas passa; o site é compilado com verificações de links e conteúdo. | G01–G06; estenda para cada portão posterior |
| G08 — Diagnósticos duráveis | Conclua confirmações de logs, métricas e auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preserve carimbos de data/hora exatos, limites multilinha, identidades de desduplicação e lacunas históricas explícitas. Adicione cursores retomáveis e um adaptador de notificação do Titan com entrega durável, novas tentativas e visibilidade de dead-letter. | Testes de falha abrupta, timeout, replay e carga, reconciliação da origem ao banco de dados, comportamento limitado de memória e armazenamento, códigos de diagnóstico idênticos na CLI e no Console. Efeitos sensíveis têm evidência durável de auditoria ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Conclua os modelos de ambiente, alocação, vinculação de recursos e rotas, incluindo contratos de serviço em Docker, bare-metal, multinó e isolados entre projetos. Estenda o editor de topologia e o modelo de leitura existentes; não introduza um registro paralelo de projetos. | Configuração portável de ida e volta; propriedade inequívoca; arestas de dependência a partir de evidências declaradas e observadas; evidência obsoleta e ausente diferenciadas; editor acessível em telas estreitas e largas. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilize um único ciclo de vida persistido de planejamento, admissão, execução e verificação para implantação, migração, substituição e escalonamento. Adicione fencing de encarnação de nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição segura sem estado; exercícios de recuperação com estado e reversão específicos do provedor. Nenhum replay cego ou failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação com Xec | Armazene revisões executáveis e entradas imutáveis, exponha validação, progresso e saída, e adicione agendamento durável e admissão de webhooks. Separe trabalho reiniciável de efeitos que exigem reconciliação. A execução não confiável utiliza um limite real de isolamento com orçamentos de recursos e segredos. | Paridade entre CLI e Console; rejeição de adulteração de artefatos; comportamento de cancelamento e reinicialização; desduplicação de gatilhos; limites contra escape de sandbox; saída e consumo de recursos limitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Adaptadores opcionais de SDK de provedores usam as mesmas identidades delegadas e os contratos de operação revisados. Ofereça suporte à análise de logs, métricas, topologia e alertas antes de qualquer execução privilegiada. Resolva a autenticação de assinatura/API a partir dos contratos de provedor suportados, sem herdar tokens de administrador. | Aplicação de limites por ferramenta, recurso, tempo e orçamento no servidor; concessões revogadas interrompem efeitos subsequentes; aprovação exata do plano; auditoria reproduzível; nenhum contorno arbitrário pelo terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preserve o modelo de painel duplo ou múltiplo enquanto adiciona fluxos eficientes de transferência via Netron, cópias retomáveis entre nós, verificações de conflito e versão, pré-visualizações limitadas e edição segura. Conclua o retorno de status do ciclo de vida SSH e a recuperação ou reconexão de sessão explicitamente autorizada. | Cópia e edição em nó real com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de escape por caminho ou link simbólico; propriedade e expiração de sessão; verificação de teclado e telas móveis. | G03, G04, G08 |
| G14 — Consistência de produto no Console | Aplique um único modelo de interação Prism à navegação, tabelas, filtros, menus, caixas de diálogo, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, nova tentativa/cancelamento e erros acionáveis compartilham estado com o backend. Restrinja comandos de teclado ao escopo sem aprisionar o foco; exponha atalhos fáceis de descobrir. Reduza os pacotes iniciais conforme os limites de capacidade. | Fluxos no navegador para administrador, operador, visualizador e escopo personalizado, uso exclusivo por teclado, restauração de foco, rótulos para leitores de tela, viewports estreitas e largas, reconexão e operações lentas ou com falha; orçamentos medidos de bundle e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Gere candidatos selados, verifique a expansão e a reversão de migrações, ative o backend sem alterar os proprietários das aplicações sempre que possível e, em seguida, valide as aplicações e interfaces públicas. Publique documentação completa de pacotes, APIs e operações e notas de versão com os limites remanescentes declarados com exatidão. | Suíte completa em instalação limpa, build do site, verificações de papéis, SSH, arquivos e implantação via CLI e Console reais, identidades estáveis de aplicações, reconciliação de replicação e recibos, e artefatos de experimento protegidos inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações de runtime ativas pendentes. O G07 cresce com cada
portão implementado; ele não é adiado para o final. O progresso avança por meio de commits pequenos e
revisáveis. Versões de pacotes tornam-se candidatas a release somente depois que seu
runtime, tipos públicos e artefatos empacotados passam pelos mesmos contratos. A compatibilidade de SDK
também exige uma atualização e uma reversão de aplicação por meio do mesmo proprietário residente,
incluindo uma instalação de desenvolvimento cujo caminho de inicialização permanece inalterado. Registre
a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão do
backend. Inicializações com novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e reversão {#activation-and-rollback-contract}

Cada registro de ativação informa os digests atual e candidato, processos afetados,
alterações de configuração e esquema, comandos exatos, prazo de prontidão, sondas de aceitação,
gatilho de reversão e comandos de reversão. Faça backups antes da troca e verifique o
artefato de reversão antes de solicitar uma pausa. Não trate uma transferência apenas do backend como
permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis de esquema permanecem aplicadas durante a reversão de binários; uma reversão
destrutiva de esquema exige uma decisão separada de recuperação de dados. Verifique os binários antigos
e novos suportados contra o esquema expandido. Para alterações remotas de ciclo de vida, mantenha
a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de release deve distinguir falhas, espera pela prontidão do domínio e
evidência indisponível. Ele não deve declarar êxito apenas por um indicador verde de processo,
ocultar um aviso enfraquecendo seu limite nem inferir que um processo inacessível foi
interrompido. Identidades de experimentos existentes e lacunas históricas permanecem intactas.

### Implante um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um único commit de código-fonte limpo para o lote e aguarde a execução do CI. Gere o build para
cada sistema operacional, arquitetura e runtime do Node de destino. Registre separadamente as revisões atuais do backend,
do proprietário de processos e do Console, junto com a identidade e a integridade
das aplicações. Uma transferência do backend pode avançar o controlador enquanto o proprietário
existente continua executando as aplicações.

Atualize primeiro um nó de teste. Antes de passar para o próximo nó, verifique o RPC
autenticado, o avanço das confirmações de replicação, a entrega de um registro de log recente e a
integridade da aplicação em relação à linha de base. Em um controlador que serve o Console,
verifique também a versão publicada dos ativos e exercite a interface afetada. Se um novo
recurso exigir um proprietário diferente ou a reinicialização do Console, documente os processos
afetados, critérios de parada, artefato de reversão e orçamento de recuperação antes de abrir
essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada proprietária junto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e os repositórios de aplicação para comportamento específico de domínio.
Forneça primeiro um caminho curto e funcional e, em seguida, configuração, semântica de falha e recuperação,
permissões e exemplos. A documentação pública do framework usa projetos de exemplo
genéricos; detalhes de implantação privados pertencem às evidências do operador fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano fornece a ordem de entrega e os critérios de aceitação, e não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara artefatos de release a partir de dois checkouts independentes. O Omnitron 0.4.49
usa os contratos publicados do Xec `^0.13.11` para inspeção e encerramento duráveis
de recursos de execução, produção de releases retidas e a API separada `@xec-sh/ssh`
(com `scripts/ci/workspace-build.mjs` verificando grafos de tarefas do Turbo e hashes de entrada,
o Xec validando source maps autocontidos dentro de arquivos de release empacotados,
cobertura de CI em instalação selada de `@omnitron-dev/omnitron/storage-bootstrap`
e anexação em perda de lease via `node test/runtime/storage-bootstrap.js dist`, e
verificações de paginação S3 do `titan-storage` rejeitando listagens parciais diferentes de 200 ou com limite inferior em
`StartAfter`/`Delimiter` antes da liquidação de cota).
O lockfile commitado registra as versões resolvidas e a integridade. A preparação de
release verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os arquivos empacotados reais e o grafo de
dependências instalado; o recibo de uma release anterior não qualifica um candidato
alterado. O caminho de entrega no npm é:

1. Publicar e verificar os pacotes Xec que fornecem esses contratos.
2. Gerar o lockfile real do registro e verificar uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não satisfazem esse critério.
3. Preparar o lote de arquivos empacotados selados do Omnitron e verificar seus consumidores npm exatos.
   Publique somente após a confirmação da aceitação, da limpeza e dos recibos canônicos.
4. Qualificar os consumidores de documentação em relação às versões publicadas do Lumen e do Prism.

Antes de atualizar um runtime gerenciado, conclua separadamente a comparação independente
de builds, o CI e a transição/reversão nativa nas versões do Node selecionadas.
Reutilize evidências apenas por meio do contrato verificado de identidade de entrada da receita e,
em seguida, aplique o plano revisado de transição e reversão da instalação. A qualificação
pode ser executada em paralelo com a entrega no npm; a publicação não certifica que ela foi aprovada.

Estes são requisitos de dependência e aceitação, e não uma afirmação em tempo real de que um candidato
selecionado esteja publicado, qualificado para alterações de runtime ou ativo.

Execute `pnpm audit --audit-level low` para verificar dependências de runtime e de desenvolvimento,
e `pnpm check:packages` para verificar cada exportação pública dentro dos arquivos empacotados.
Além disso, o CI e a preparação de release instalam os arquivos empacotados reais em um consumidor
npm independente e auditam suas dependências de produção: overrides de workspace não protegem
um consumidor publicado. O KB publica sua árvore de dependências de extração testada usando
bundled dependencies padrão do npm. A admissão do framework verifica a identidade,
os arquivos e as arestas de dependência declaradas de cada pacote incluído, tanto na instalação npm quanto após a
materialização do grafo portável da aplicação. Pacotes embutidos não declarados, arquivos alterados, dependências ausentes
e links de arquivos empacotados continuam sendo recusados.
Cada alvo ainda precisa de sua própria identidade de runtime, evidência de inicialização e registro de rollout.

G09 e G14 incluem uma verificação no Chromium do componente de topologia de produção e de seu
worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após instalar o
Playwright Chromium. O fixture exercita serviços compartilhados em 320, 768 e 1440 pixels CSS.
Todos os links declarados devem ser renderizados, os limites do painel e do inspetor devem caber na tela, e
as posições alteradas com o ponteiro ou teclado devem persistir após o recarregamento. Em uma instalação em execução, compare também o número de links renderizados com o inventário e abra
uma conexão para inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visão do Sistema](./console.md#system), leia um snapshot recente em cada nó
relator e, em seguida, compare seu hostname e PID do daemon com o mesmo alvo selecionado por meio
do controlador na CLI e no Console. O CI verifica se uma identidade de máquina pode relatar seu
próprio host e não pode usar o método voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceitação HTTP do daemon exercitam liveness e readiness públicos, erros de autenticação para os cinco RPCs detalhados de Health e acesso de leitura humano e de máquina. Os testes de replicação usam um peer TCP real expondo um outbox desprotegido e verificam que o controlador o rejeita. O reconhecimento exclusivo de máquina e a reconciliação administrativa possuem testes separados. Os testes de recuperação de WAL incluem reconhecimentos perdidos, respostas parciais, erros de disco e despejo por capacidade.

G05 usa as operações de release do Xec para descoberta de workspace, preparação imutável
de arquivos empacotados, verificação de tags e reconciliação com o registro. O CI ensaia uma
publicação interrompida, uma retomada, um digest conflitante, um canal RC e uma
tag não relacionada contra endpoints isolados do Git e do npm. Consulte o
[procedimento de release de mantenedores](../community/contributing.md#release-process).

G01 e G02 implementam admissão assinada de destinatários para paradas de stacks gerenciadas e recuperação de releases de aplicação retidas. O PostgreSQL
identifica o líder atual e o SQLite retém o maior epoch de cada destinatário.
O teste de takeover transfere a liderança após a etapa da aplicação e verifica que
o controlador anterior não consegue desativar a infraestrutura, mesmo após recriar o
destinatário. Os métodos do protocolo de nó exigem uma identidade de máquina. A transferência de liderança
exige um administrador. A CLI e o Console mostram o nó, o epoch e o resultado do recibo.
A aceitação de recuperação transfere um lease real do PostgreSQL entre inicializações consecutivas da aplicação e verifica que o controlador antigo não consegue despachar a próxima. Os testes de proprietário exercitam processos reais e evidências de release. A ativação da frota e a aceitação ponta a ponta em ambiente ativo são critérios separados. Alocações anteriores
exigem evidências explícitas de propriedade. Provisionamento, roteamento e recuperação com estado
ainda precisam de fencing específico por operação.

O candidato Xec 0.13 de G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado de `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável por autenticação,
verificação de host, canais, SFTP, encaminhamento e leases de conexão. O Core é responsável pela
adaptação de execução e mapeia falhas remotas para seu contrato comum de resultado.
Aplicações SSH diretas importam o pacote compartilhado; a automação do Omnitron usa
o adaptador do Core e seu driver de terminal usa `SSHClient`.

A política de confiança e autenticação faz parte da identidade da conexão. Uma conexão
em pool revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede novos
trabalhos sem encerrar silenciosamente outro lease ativo. A verificação estrita de host
é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Após o despacho de um comando, a perda de transporte
pode deixar seu resultado desconhecido; o cancelamento não é prova de que o processo remoto
parou e nunca autoriza repetição automática. Túneis ativos mantêm seus leases
durante prazos de ociosidade e de tempo de vida. A limpeza normal é retomada após a liberação, e
erros de limpeza permanecem observáveis para o proprietário.

Os testes de peer independente e de artefato instalado do pacote cobrem pacotes
malformados, estouro da janela de recebimento, escritas em buffer durante o fechamento do canal, escritas
ChaCha aninhadas, tratamento de resposta e fechamento SFTP, autenticação, confiança de chave de host
e liberação delimitada de recursos. A aprovação dos testes na origem serve como evidência para essas entradas de código-fonte;
ela não estabelece aceitação dos futuros arquivos empacotados no npm. G03 e G06 exigem
os mesmos testes e importações públicas de consumidor contra o fechamento selecionado dos pacotes Core/SSH,
sem nenhum alias de código-fonte irmão fornecendo um contrato ausente. Após a
ativação, registre a versão em execução e repita as verificações de papel, chave de host e sessão
por meio da CLI e do Console nos nós-alvo.
