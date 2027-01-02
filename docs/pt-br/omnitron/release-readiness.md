---
id: "pt-br/omnitron/release-readiness"
slug: "/pt-br/docs/omnitron/release-readiness"
title: "Prontidão para lançamento"
description: "Plano ordenado de implementação e aceitação para o plano de controle, execução, segurança, Console e integrações de pacotes."
locale: "pt-br"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Prontidão para lançamento {#release-readiness}

Esta página define os critérios de implementação e aceitação. Ela não é um relatório de status de lançamento em tempo real. Cada critério exige código, testes adversariais, documentação e verificação empacotada. A ativação de uma instalação exige seu próprio registro revisado. Acompanhe **implementado**, **verificado** e **ativado** separadamente: a aprovação de um teste de código-fonte não comprova que a frota em execução recebeu uma correção. Use o recibo de qualificação do candidato e o status de cada instalação para tomar essas decisões.

O escopo inclui os bloqueadores de lançamento conhecidos e as limitações de produto previamente identificadas. Não adie um item silenciosamente renomeando-o como um recurso de roadmap. Se uma dependência externa impedir a conclusão, registre a dependência exata e mantenha a capacidade indisponível ou explicitamente restrita até que seus critérios de aceitação sejam aprovados.

## Qualificação final para npm {#final-npm-qualification}

Congele um commit de código-fonte e prepare seu lote exato de arquivos. Verifique os recibos com `--status`. Reserve `--finish` para o [publicador autorizado](../community/contributing.md#release-process) no registro do Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

As transferências públicas do GitHub Actions aplicam um limite nativo de arquivo de `160 MiB` de forma uniforme tanto na verificação prévia quanto na seleção de download. Para qualificação de lançamento, `xec update qualify`, `xec update fetch` e `xec host-operator`, arquivos `>= 8 MiB` são baixados em intervalos paralelos de bytes de `1 MiB` distribuídos em até `6` workers simultâneos (tempo limite de `300 s` por requisição). Na primeira passagem, assim que `5` (`width - 1`) intervalos travam e são adiados, o despachante tenta novamente esses intervalos travados antes que a transferência se degrade para um único worker serializando a cauda; intervalos verificados permanecem em memória, a concorrência cai pela metade até `2` entre novas tentativas em erros transitórios de `GET failed`, e um único intervalo isolado se divide em dois subintervalos sem repetir downloads já verificados. Arquivos pequenos (`< 8 MiB`) e restaurações de CI usam um único GET ZIP nativo limitado, regido pelo prazo total da transferência mais um watchdog de inatividade de 5 minutos (`300 s`) (relatando progresso a cada `16 MiB`, rejeitando corpos parciais e tentando novamente por intervalos dentro do mesmo prazo somente se a falha ocorrer antes da chegada de qualquer byte após verificar novamente a seleção do artefato). `xec host-operator` grava o progresso da transferência em `stderr` e mantém seu recibo JSON em `stdout`. Passe `--native-archive <file>` para `xec update fetch` ou `xec host-operator` para reutilizar um ZIP privado verificado após uma transferência com falha (verificando novamente o ID da execução e o SHA-256 de forma independente). Jobs de CI com falha são relatados explicitamente durante a preparação do arquivo, e o receptor verifica o SHA-256 completo do ZIP e a lista exata de permissões de arquivos planejada antes de gravar arquivos `0600` no staging `0700`.

A preparação compila e empacota uma vez e, em seguida, retém os arquivos antes de verificar três consumidores npm independentes: o runtime mínimo, todos os pacotes públicos juntos e o Lumen isoladamente. Cada um verifica as identidades dos arquivos instalados e executa uma auditoria; o consumidor do Lumen também verifica o comportamento de SSR, MCP e navegador. `release.json` é gravado somente após a aceitação e a limpeza serem concluídas com êxito. Um consumidor rejeitado pode tentar novamente a aceitação com o mesmo produtor e os mesmos bytes de arquivo; entradas alteradas ou arquivos danificados recusam a reutilização.

`--status` e a publicação verificam o inventário de arquivos aceitos, os recibos canônicos do produtor e de aceitação, o commit de código-fonte, a receita, a política e o lockfile de dependências. A publicação não repete compilações, verificações de consumidores nem o hashing da árvore de runtime. O processo de publicação pode usar uma versão do Node ou um ambiente diferente do produtor registrado. Aceitação ausente, limpeza incompleta ou evidência alterada bloqueiam a publicação.

A qualificação do runtime é uma operação separada:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Ela verifica a preparação aceita como a primeira compilação limpa, executa uma segunda compilação independente e exige CI além de transição/rollback nativos nas versões do Node configuradas. A comparação, a CI e a qualificação nativa são executadas simultaneamente e retêm suas próprias evidências de estágio. Um estágio com falha ou indisponível permanece como com falha ou indisponível; a aceitação do npm não o substitui. Atualizações gerenciadas de runtime exigem essa qualificação. A qualificação completa do runtime não é um pré-requisito para a publicação no npm.

A aceitação do runtime também abrange o contrato de admissão da instalação de destino:

1. A admissão remota de lançamento usa o protocolo verificado do proprietário residente e o destino exato do Node que a instalação usará. Uma aplicação congelada é dona do seu SDK; a igualdade com o commit Git do proprietário não é um contrato de compatibilidade. Identidade ausente, protocolo de proprietário sem suporte, um fechamento incompleto ou um destino diferente devem recusar a entrega. Veja [admissão de lançamento](./releases.md).
2. As verificações de compilador e linter abrangem o código de produção e todas as fixtures de teste. Os testes de servidor do Omnitron herdam suas opções estritas de backend; os testes do Console usam sua configuração de navegador. Ambos pertencem à verificação normal de tipos do workspace.
3. A qualificação nativa entrega uma aplicação compilada com o SDK candidato por meio do proprietário de execução anterior, verifica seu grafo privado de dependências, reutiliza a instalação verificada e restaura a aplicação retida. Uma versão correspondente do controlador por si só não é prova de compatibilidade da aplicação. Registre a aceitação da CLI e do Console separadamente das fixtures isoladas.

Não reutilize um resultado aprovado de um commit anterior como prova para o selecionado. A preparação e a publicação não ativam a frota. Qualquer pausa em produção necessária precisa primeiro de um plano explícito de transição, verificação e rollback.

Para uma exportação de SDK de mantenedor, execute o critério de reprodutibilidade a partir do repositório de código-fonte:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Esse comando autônomo executa a instalação congelada comum e a compilação completa em dois checkouts independentes e, em seguida, compara tanto o runtime selado quanto cada arquivo de pacote normalizado. Uma saída bem-sucedida contém `runtime/`, `sdk/framework-manifest.json`, os arquivos do SDK e `QUALIFICATION.json`. Trate o recibo de qualificação como o marcador de conclusão; um diretório parcial não é uma exportação aceita. Sem `--revision`, o commit selecionado é `HEAD`.

O [fluxo de lançamento para mantenedores](../community/contributing.md#release-process) reutiliza a preparação aceita como a primeira compilação de reprodutibilidade, enquanto o comando autônomo cria ambas do zero. Exporte a partir dos arquivos verificados. Um status Git limpo não torna um diretório de compilação existente canônico: a publicação do Console retém ativos mais antigos com hash para que abas abertas possam continuar carregando seus chunks. Essas gerações servidas não pertencem a um novo arquivo de SDK. Não substitua arquivos de preparação selados por um empacotamento posterior de um checkout de trabalho.

## Invariantes {#invariants}

- Um projeto possui múltiplos ambientes/stacks; uma alocação identifica seu projeto, stack, carga de trabalho, revisão e encarnação do nó. Nomes de exibição e endereços de rede não estabelecem propriedade.
- Kysera é dona das primitivas de banco de dados e do maquinário de migração; Titan fornece ciclo de vida, política, contratos e integração reutilizáveis; Omnitron é dono da intenção e das operações de infraestrutura. Xec é dono da execução e do SSH; Prism é dono da interação reutilizável.
- CLI, Console e agentes usam os mesmos contratos de servidor, permissões, diário de operações e motivos de diagnóstico. Clientes nunca decidem se uma operação é segura.
- Toda mutação é admitida em relação à autoridade atual e aos recursos exatos. Um tempo limite esgotado significa um resultado desconhecido até ser reconciliado, não sucesso e não permissão para repetir.
- Aplicações em execução, experimentos fixados, dados e evidências históricas sobrevivem a atualizações de desenvolvimento e de backend. A substituição do proprietário de processo exige um plano revisado de pausa e rollback. Compilações a partir do código-fonte usam saídas isoladas.
- Recursos opcionais permanecem importáveis de forma independente. Um daemon básico não exige um SDK de agente, editor de navegador, conta em nuvem ou serviço de consenso.

## Gates de entrega ordenados {#ordered-delivery-gates}

| Gate | Implementação e fronteira arquitetural | Evidências de aceitação | Depende de |
| --- | --- | --- | --- |
| G00 — Linha de base | Inventarie revisões de código-fonte, artefatos ativos, proprietários, PIDs/horários de início das aplicações, esquema do banco de dados, recibos de replicação e ambiente de experimento fixado. Estabeleça um ambiente de testes isolado e reproduzível, além de fixtures de falhas. | Inventário de antes e depois, artefatos de rollback imutáveis, nenhuma substituição de dependências em execução durante o desenvolvimento. | — |
| G01 — Autoridade do cluster | Remova a autoridade de eleição anônima; vincule a identidade da máquina às operações permitidas. Substitua suposições voláteis de liderança por coordenação durável, semântica explícita de falhas e fencing. Rejeite a publicação insegura em rede com credenciais de administrador pré-semeadas. Declare exatamente qual disponibilidade de banco de dados/coordenação o cluster exige. | Testes de identidade forjada, replay, época obsoleta, reinicialização, controladores concorrentes, partição, perda de banco de dados e resposta atrasada. Nenhuma liderança ou efeito é admitido sob autoridade incerta. | G00 |
| G02 — Ciclo de vida da stack | Parada confirmada pelo nó com propriedade exata de projeto/stack/alocação, serialização e identidade durável da operação. Preserve a observação remota e a infraestrutura em falhas parciais. Trate novas tentativas, respostas perdidas, nós inacessíveis e identidades de implantação legadas sem interromper outra stack. | Testes multi-nó com um nó inacessível, falha de parada, encarnação obsoleta, reinicialização do controlador e requisição repetida. CLI e Console concordam sobre resultados parados, parciais e desconhecidos. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detém a implementação revisada do protocolo derivada de `ssh2`, sua atribuição MIT, contratos de cliente, SFTP e leases de conexão. O Xec Core adapta esse pacote para a execução de comandos; as aplicações não adicionam outro cliente SSH ou política de protocolo. Audite defeitos upstream e o fork próprio; verifique confiança, streaming, PTY/redimensionamento, encaminhamento, cancelamento e prazos limite. Os tipos públicos e o protocolo devem ser instalados e funcionar a partir dos mesmos arquivos empacotados. | Fixtures independentes de interoperabilidade com OpenSSH; autenticação por senha/chave/agente; incompatibilidade de host-key; transferência Unicode/binária; canais paralelos; contrapressão; transferência interrompida; descarte de túneis; nenhum vazamento de processos, descritores ou segredos. Verificações de fronteira de dependências distinguem importações diretas de entradas transitivas no lockfile. Reproduza relatos upstream relevantes e registre as mitigações. | G00; G02 antes da ativação da frota |
| G04 — Política de acesso compartilhada | Conclua concessões com escopo de recurso, funções personalizadas, negação explícita, tetos de delegação, revogação de sessão e suspensão de conta na camada de política compartilhada. Separe identidades humanas, de serviço e de agente; credenciais privilegiadas de máquina não podem se tornar delegação de usuário. Projete MFA/SSO como adaptadores de identidade opcionais com registro e recuperação testados. | Mesma matriz de permissão/negação via HTTP, Netron, CLI e Console; isolamento entre projetos; revogação em tempo real; testes de escalonamento de privilégios e sessão obsoleta; testes de integração de aplicações. | G01 |
| G05 — Transação de release | Descubra todos os workspaces publicáveis; valide exportações e ordenação de dependências. Torne o dry-run somente leitura, as tags de pré-lançamento corretas, as alterações no git com escopo delimitado, o push de tags exato e a publicação parcial retomável sem sobrescrever versões já publicadas. Corrija pontos de entrada de publicação ausentes. | Registro sandbox e repositórios remotos git cobrindo publicação interrompida, versão existente, tag divergente, árvore de trabalho suja, reexecução e pré-lançamento; o inventário de pacotes não tem omissões. A publicação permanece uma ação separada do operador. | G00 |
| G06 — Integração com o registro | Publique artefatos verificados do Xec/Kysera, consuma versões do registro nos manifestos do Omnitron e das aplicações e remova caminhos irmãos e sobrescritas de vendor no momento do release. Preserve workspaces intencionais de desenvolvimento como um modo explícito. Mantenha as migrações acessíveis por meio da fachada do Omnitron. | Instalação limpa, build e testes a partir de tarballs com repositórios irmãos indisponíveis; manifestos e lockfiles concordam; verificações de fechamento de runtime e de migração para cada aplicação. | G03, G04, G05 |
| G07 — Gates de qualidade obrigatórios | Corrija erros de lint/tipagem, fixtures obsoletas e comandos de teste que mascaram falhas. Exija lint, compilador, testes unitários/de integração/de segurança significativos, exportações de pacotes, documentação e verificações de instalação limpa no CI. Isole as fixtures de serviço e preserve a falha original durante o encerramento. | Testes com falha reprovam no CI; fixtures obrigatórias indisponíveis falham claramente; a matriz suportada de Node/plataformas passa; o site é compilado com verificações de links e conteúdo. | G01–G06; estender para cada gate posterior |
| G08 — Diagnósticos duráveis | Conclua confirmações de logs/métricas/auditoria, filas limitadas, sinalização de falhas e orçamentos de consulta. Preserve timestamps exatos e limites multilinhas, identidades de deduplicação e lacunas históricas explícitas. Adicione cursores retomáveis e um adaptador de notificações do Titan com entrega durável, novas tentativas e visibilidade de dead-letter. | Testes de queda/timeout/replay/carga, reconciliação da origem ao banco de dados, comportamento limitado de memória/armazenamento, códigos de diagnóstico idênticos no CLI/Console. Efeitos sensíveis têm evidência durável de auditoria ou são recusados. | G01, G02, G04 |
| G09 — Topologia canônica | Conclua os modelos de ambiente, alocação, vinculação de recursos e rotas, incluindo Docker/bare-metal/multi-nó e contratos de serviço isolados entre projetos. Estenda o editor de topologia e o modelo de leitura existentes; não introduza um registro de projetos paralelo. | Configuração portável de ida e volta; propriedade inequívoca; arestas de dependência a partir de evidências declaradas e observadas; evidências obsoletas/ausentes distinguidas; editor acessível em larguras estreitas e amplas. | G02, G04, G08 |
| G10 — Operações duráveis e recuperação | Reutilize um único ciclo de vida persistido de plano/admissão/execução/verificação para implantação, migração, substituição e escalonamento. Adicione fencing de encarnação de nó, reservas de capacidade, domínios de falha, pools de reserva, orçamentos de prontidão e compensação. A recuperação com estado exige um contrato de dados e fencing específico do provedor. | Queda do controlador em cada transição; entrega duplicada; perda de nó; capacidade esgotada; proprietário obsoleto; substituição segura sem estado; exercícios de recuperação com estado e rollback específicos do provedor. Sem replay cego ou failover automático de dados. | G01, G02, G08, G09 |
| G11 — Automação Xec | Armazene revisões executáveis e entradas imutáveis, exponha validação/progresso/saída e adicione agendamento durável e admissão de webhooks. Separe trabalho reiniciável de efeitos que exigem reconciliação. A execução não confiável usa uma fronteira real de isolamento com orçamentos de recursos e segredos. | Paridade CLI/Console; rejeição de adulteração de artefatos; comportamento de cancelamento/reinicialização; deduplicação de gatilhos; limites de escape de sandbox; saída e consumo de recursos delimitados. | G03, G04, G08, G10 |
| G12 — Adaptadores de agente | Adaptadores opcionais de SDK de provedor usam as mesmas identidades delegadas e contratos de operação revisados. Suporte a análise de logs, métricas, topologia e alertas antes da execução privilegiada. Resolva a autenticação de assinatura/API a partir dos contratos de provedor suportados, sem herdar tokens de administrador. | Aplicação por ferramenta, recurso, tempo e orçamento no servidor; concessões revogadas interrompem efeitos subsequentes; aprovação de plano exato; auditoria reproduzível; nenhum contorno arbitrário de terminal. | G04, G08, G10, G11 |
| G13 — Arquivos e terminal | Preserve o modelo duplo/multipainel enquanto adiciona fluxos eficientes de transferência Netron, cópias nó a nó retomáveis, verificações de conflito/versão, pré-visualizações delimitadas e edição segura. Conclua o feedback do ciclo de vida SSH e a recuperação/reacoplamento de sessão explicitamente autorizada. | Cópia/edição em nó real com alterações de permissão, cancelamento, reconexão, transferência parcial e edição concorrente; testes de escape de caminho/symlink; propriedade e expiração de sessão; verificação por teclado e em tamanho móvel. | G03, G04, G08 |
| G14 — Consistência de produto do Console | Aplique um único modelo de interação Prism à navegação, tabelas, filtros, menus, diálogos, logs, topologia, métricas, arquivos e SSH. Confirmação imediata, progresso da operação, repetir/cancelar e erros acionáveis compartilham estado do backend. Delimite o escopo dos comandos de teclado sem prender o foco; exponha atalhos descobríveis. Reduza os bundles iniciais por fronteiras de capacidade. | Fluxos de navegador para administrador/operador/visualizador/escopo personalizado, uso apenas por teclado, restauração de foco, rótulos para leitor de tela, viewports estreitos/amplos, reconexão e operações lentas/com falha; orçamentos medidos de bundle e renderização. | G02, G04, G08–G13 |
| G15 — Aceitação coordenada | Compile candidatos selados, verifique a expansão de migração e o rollback, ative o backend sem alterar os proprietários das aplicações quando possível e, em seguida, valide as aplicações e as interfaces públicas. Publique a documentação completa de pacotes/API/operações e as notas de lançamento com as fronteiras remanescentes declaradas com exatidão. | Suíte completa de instalação limpa, compilação do site, verificações de funções/SSH/arquivos/implantação via CLI e Console reais, identidades de aplicações estáveis, reconciliação de replicação e recibos, artefatos de experimento protegidos inalterados. | G00–G14 |

O G05 pode ser preparado enquanto não houver alterações ativas de runtime pendentes. O G07 cresce com cada
gate implementado; ele não é adiado para o final. O progresso avança por meio de commits pequenos e
revisáveis. As versões de pacotes só se tornam candidatas a release depois que seu
runtime, tipos públicos e artefatos empacotados passam pelos mesmos contratos. A compatibilidade do SDK
também exige atualização e rollback de aplicação pelo mesmo proprietário residente,
incluindo uma instalação de desenvolvimento cujo caminho de bootstrap permaneça inalterado. Registre
a capacidade do proprietário `applicationRuntimeResolution: 1` separadamente da versão do backend.
Inicializações com um novo proprietário e importações em um novo shell não qualificam essa transição.

## Contrato de ativação e rollback {#activation-and-rollback-contract}

Cada registro de ativação nomeia os digests atual e candidato, processos afetados,
alterações de configuração/esquema, comandos exatos, prazo limite de prontidão, sondas de aceitação,
gatilho de rollback e comandos de rollback. Faça backups antes da troca e verifique o
artefato de rollback antes de solicitar uma pausa. Não trate uma transferência apenas do backend como
permissão para substituir um proprietário de execução ou reiniciar aplicações.

Alterações aditivas compatíveis de esquema permanecem no lugar durante o rollback de binários; o rollback destrutivo
de esquema exige uma decisão separada de recuperação de dados. Verifique os binários antigo e novo
suportados contra o esquema expandido. Para alterações remotas de ciclo de vida, mantenha
a observação e a recuperação disponíveis mesmo que um nó não consiga confirmar um efeito.

O registro de release deve distinguir falhas, espera por prontidão de domínio e
evidência indisponível. Ele não deve declarar êxito a partir de um indicador verde de processo,
ocultar um aviso enfraquecendo seu limite, nem inferir que um processo inacessível foi
interrompido. Identidades de experimentos existentes e lacunas históricas permanecem intactas.

### Implantar um grupo de alterações {#roll-out-a-group-of-changes}

Selecione um commit de origem limpo para o lote e aguarde sua execução de CI. Compile para
cada sistema operacional, arquitetura e runtime Node de destino. Registre separadamente a revisão atual do backend,
do proprietário de processo e do Console, junto com a identidade e a integridade
da aplicação. Uma transferência de backend pode avançar o controlador enquanto o proprietário
existente continua executando as aplicações.

Atualize primeiro um nó de teste. Antes de passar para o próximo nó, verifique a RPC
autenticada, o avanço das confirmações de replicação, a entrega de um novo registro de log e
a integridade da aplicação em relação à linha de base. Em um controlador que serve o Console,
verifique também a versão publicada dos ativos e exercite a UI afetada. Se um novo
recurso exigir um proprietário diferente ou a reinicialização do Console, documente seus processos
afetados, critérios de parada, artefato de rollback e orçamento de recuperação antes de abrir
essa janela. Registre a última revisão aceita para cada componente e nó.

## Contrato de documentação {#documentation-contract}

Atualize a documentação da camada responsável junto com o código: Xec para execução,
Kysera para primitivas de banco de dados, Titan para integração reutilizável, Omnitron para
operações e Console, e os repositórios de aplicação para comportamento específico de domínio.
Forneça primeiro um caminho funcional curto e, em seguida, configuração, semântica de falha e recuperação,
permissões e exemplos. A documentação pública do framework usa projetos de exemplo
genéricos; detalhes privados de implantação pertencem às evidências do operador fora do pacote.

A arquitetura detalhada permanece em [Plano de controle resiliente](./resilient-control-plane.md).
Este plano fornece a ordem de entrega e os critérios de aceitação, não uma arquitetura concorrente.


## Evidências da implementação atual {#current-implementation-evidence}

O CI compara os artefatos de release a partir de dois checkouts independentes. O Omnitron 0.4.51
usa os contratos publicados do Xec `^0.13.11` para inspeção e encerramento duráveis de
recursos de execução, produção de releases retidos e a API separada `@xec-sh/ssh`
(com `scripts/ci/workspace-build.mjs` verificando os grafos de tarefas do Turbo e hashes de entrada,
`Workspace tests (application-1..3)` dividindo a suíte do Omnitron em três shards de CI
com verificação de 100% de cobertura da lista de arquivos do Vitest e simulação com `application-closure.mjs`
em `application-2`, o Xec validando source maps autocontidos dentro de
arquivos de release empacotados, cobertura de CI em instalação selada de
`@omnitron-dev/omnitron/storage-bootstrap` e recuperação exclusiva de journal durável
no Node 24 via `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
e verificações de paginação S3 do `titan-storage` rejeitando listagens parciais com status diferente de 200 ou limitadas inferiormente por
`StartAfter`/`Delimiter` antes da liquidação de cota).
O lockfile commitado registra as versões resolvidas e a integridade. A preparação de
release verifica tanto as declarações quanto as versões instaladas antes de alterar
versões ou compilar. A qualificação verifica os arquivos reais e o grafo de
dependências instalado; o recibo de um release anterior não qualifica um candidato
alterado. O caminho de entrega via npm é:

1. Publicar e verificar os pacotes Xec que fornecem esses contratos.
2. Gerar o lockfile real do registry e verificar uma instalação congelada do Omnitron.
   Aliases de código-fonte usados em testes isolados não satisfazem esse critério.
3. Preparar o lote de arquivos selados do Omnitron e verificar seus consumidores npm exatos.
   Publique apenas depois que a aceitação, a limpeza e os recibos canônicos forem confirmados.
4. Qualificar os consumidores de documentação em relação às versões publicadas de Lumen e Prism.

Antes de atualizar um runtime gerenciado, conclua separadamente a comparação independente de
builds, o CI e a transição/rollback nativos nas versões do Node selecionadas.
Reutilize evidências apenas por meio do contrato verificado de identidade de entrada da receita e, em seguida,
aplique o plano revisado de transição e rollback da instalação. A qualificação
pode ser executada em paralelo com a entrega via npm; publicar não certifica que ela foi aprovada.

Estes são requisitos de dependência e aceitação, não uma afirmação em tempo real de que um candidato
selecionado esteja publicado, qualificado para alterações de runtime ou ativo.

Execute `pnpm audit --audit-level low` para verificar as dependências de runtime e de desenvolvimento,
e `pnpm check:packages` para verificar cada exportação pública dentro dos arquivos empacotados.
Além disso, o CI e a preparação de release instalam os arquivos reais em um consumidor npm
independente e auditam suas dependências de produção: overrides de workspace não protegem
um consumidor publicado. O KB publica sua árvore testada de dependências de extração usando
bundled dependencies padrão do npm. A admissão do framework verifica a identidade, os arquivos e as arestas
de dependência declaradas de cada pacote incluído, tanto na instalação npm quanto após a materialização do grafo
portátil da aplicação. Bundles não declarados, arquivos alterados, dependências ausentes
e links de arquivo continuam resultando em recusa.
Cada alvo ainda precisa de sua própria identidade de runtime, evidência de inicialização e registro de rollout.

G09 e G14 incluem uma verificação em Chromium do componente de topologia de produção e de seu
worker de roteamento. Execute `pnpm --filter @omnitron/console test:browser` após instalar o
Playwright Chromium. O fixture exercita serviços compartilhados em 320, 768 e 1440 pixels
CSS. Todos os links declarados devem ser renderizados, os limites do painel e do inspetor devem caber na tela e
as posições alteradas com o ponteiro ou o teclado devem persistir após recarregar a página. Em uma instalação
em execução, compare também o número de links renderizados com o inventário e abra
uma conexão para inspecionar suas evidências. Consulte os [controles de topologia](./console.md#topology).

Para a [visualização do sistema](./console.md#system), leia um snapshot recente em cada nó
reportante e compare seu hostname e PID do daemon com o mesmo alvo selecionado por meio
do controlador na CLI e no Console. O CI verifica se uma identidade de máquina pode reportar seu
próprio host e não pode usar o método voltado ao usuário para retransmitir uma requisição a um terceiro nó.

Os testes de aceitação HTTP do daemon exercitam liveness e readiness públicos, erros de autenticação para os cinco RPCs detalhados de Health e acesso de leitura humano e de máquina. Os testes de replicação usam um peer TCP real expondo uma outbox desprotegida e verificam que o controlador a rejeita. A confirmação exclusiva de máquina e a reconciliação administrativa possuem testes separados. Os testes de recuperação de WAL incluem confirmações perdidas, respostas parciais, erros de disco e despejo por capacidade.

G05 usa as operações de release do Xec para descoberta de workspace, preparação de arquivos
imutáveis, verificação de tags e reconciliação de registry. O CI simula uma
publicação interrompida, uma retomada, um digest conflitante, um canal RC e uma
tag não relacionada em endpoints Git e npm isolados. Consulte o
[procedimento de release do mantenedor](../community/contributing.md#release-process).

G01 e G02 implementam admissão assinada de destinatário para paradas de stacks gerenciadas e recuperação de releases retidos de aplicação. O PostgreSQL
identifica o líder atual e o SQLite retém a maior época de cada destinatário.
O teste de takeover transfere a liderança após a etapa de aplicação e verifica que
o controlador anterior não consegue desativar a infraestrutura, mesmo após recriar o
destinatário. Métodos do protocolo de nó exigem uma identidade de máquina. A transferência de liderança
exige um administrador. A CLI e o Console exibem o nó, a época e o resultado do recibo.
A aceitação de recuperação transfere um lease real do PostgreSQL entre inicializações consecutivas da aplicação e verifica que o controlador antigo não consegue despachar a próxima. Os testes de proprietário exercitam processos reais e evidências de release. A ativação de frota e a aceitação ponta a ponta em produção são critérios separados. Alocações anteriores
exigem evidência explícita de propriedade. Provisionamento, roteamento e recuperação com estado
ainda precisam de fencing específico por operação.

O candidato Xec 0.13 de G03 move a implementação do protocolo para `@xec-sh/ssh`.
Trata-se de um fork próprio derivado de `ssh2`, com a atribuição MIT original;
não é um protocolo SSH recém-inventado. O pacote é responsável por autenticação,
verificação de host, canais, SFTP, encaminhamento e leases de conexão. O Core é responsável pela
adaptação de execução e mapeia falhas remotas para seu contrato comum de resultado.
Aplicações SSH diretas importam o pacote compartilhado; a automação do Omnitron usa
o adaptador do Core e seu driver de terminal usa `SSHClient`.

As políticas de confiança e autenticação fazem parte da identidade da conexão. Uma conexão
em pool revalida a confiança antes de um novo empréstimo; uma recusa de confiança impede novos
trabalhos sem encerrar silenciosamente outro lease ativo. A verificação estrita de host
é o padrão. Comandos, listeners encaminhados e transferências mantêm seus próprios
limites de requisição e cancelamento. Após o envio de um comando, a perda de transporte
pode deixar seu resultado desconhecido; o cancelamento não comprova que o processo remoto
parou e nunca autoriza repetição automática. Túneis ativos mantêm seus leases
durante prazos de ociosidade e tempo de vida. A limpeza normal é retomada após a liberação, e
os erros de limpeza permanecem observáveis para o proprietário.

Os testes do pacote com peer independente e artefato instalado cobrem pacotes
malformados, estouro da janela de recepção, escritas em buffer durante o fechamento do canal, escritas
ChaCha aninhadas, tratamento de resposta e fechamento SFTP, autenticação, confiança de chave de host
e limpeza com limites definidos. A aprovação dos testes no código-fonte comprova essas entradas de origem;
ela não estabelece a aceitação dos futuros arquivos npm. G03 e G06 exigem
os mesmos testes e importações de consumidores públicos contra o fechamento selecionado dos pacotes Core/SSH,
sem nenhum alias de código-fonte irmão fornecendo um contrato ausente. Após a
ativação, registre a versão em execução e repita as verificações de papel, chave de host e sessão
por meio da CLI e do Console nos nós de destino.
