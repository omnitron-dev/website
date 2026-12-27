---
id: "pt-br/omnitron/access"
slug: "/pt-br/docs/omnitron/access"
title: "Acesso ao Console"
description: "Funções humanas, permissões RPC efetivas, administração de contas e revogação compartilhadas pelo Console e pela CLI."
locale: "pt-br"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Acesso ao Console {#console-access}

A página **Access** (`/access`) exibe as permissões da conta atual. Administradores podem criar contas, alterar funções e revogar sessões. `omnitron access` chama o mesmo serviço `OmnitronAccess`. O serviço é executado em um master com PostgreSQL e um serviço de auditoria.

## Uma única política entre interfaces {#one-policy-across-interfaces}

O daemon publica métodos com metadados `@Public({ auth: … })` do Titan. `OmnitronAccess.describe()` lê esses metadados dos serviços realmente registrados no Netron e os avalia com o validador de acesso e o gerenciador de autorização do Titan. O navegador recebe um catálogo de capacidades `service.method`; ele não mantém uma segunda matriz de função para ação.

| Função | Uso pretendido | Exemplos |
| --- | --- | --- |
| `viewer` | Observar a infraestrutura | Status, logs, métricas, integridade e histórico de implantações |
| `operator` | Operar aplicações | Leituras de viewer mais ciclo de vida, implantação e operações permitidas em nós |
| `admin` | Administrar o plano de controle | Ações de operator mais contas, configuração, segredos, terminais SSH e automação com código arbitrário |

Leituras de traces (`getTrace`, `queryTraces`, `getServiceMap`) permitem visualizadores.
A ingestão de traces (`ingestSpan`, `ingestBatch`) grava dados de monitoramento e exige
`operator` ou `admin`; o acesso de viewer não inclui o envio de telemetria.
Esses métodos RPC não concedem acesso implicitamente a identidades de máquina.

Essas são as funções existentes no daemon, definidas por meio de `@omnitron-dev/access/roles`. As permissões exatas vêm de cada método RPC, e não deste resumo. `service_role` é uma identidade de máquina separada e não pode ser atribuída a uma conta humana.

O ponto de entrada restrito `@omnitron-dev/prism/auth` do Prism fornece guards sem importar formulários ou layouts de autenticação. O Console controla a navegação, a entrada em páginas, os controles de mutação e os diálogos usando o catálogo. Ele é atualizado enquanto estiver visível a cada 15 segundos; uma falha na atualização limpa as permissões efetivas até que a verificação seja concluída com sucesso. Uma alteração de função é aplicada pelo servidor independentemente desse intervalo de atualização.

Uma permissão no catálogo descreve uma regra no nível do método. A propriedade do recurso, sessões ativas e outras verificações continuam sendo aplicadas durante a invocação. Políticas dinâmicas que precisam dos argumentos da chamada são marcadas como **Conditional**, e a interface não as concede de forma especulativa. Um controle oculto nunca substitui a autorização do servidor.

## Gerenciar contas {#manage-accounts}

Em **Access → Console accounts**, crie uma conta nomeada com a função menos privilegiada adequada. A criação usa viewer como padrão. Os nomes de usuário permitem de 1 a 128 letras, dígitos e `. _ @ + -`, começando com uma letra ou dígito. A senha inicial e as alterações posteriores de senha usam a mesma validação: pelo menos 15 caracteres Unicode e no máximo 256 bytes em UTF-8. Segredos nunca são incluídos em listagens de contas ou detalhes de auditoria.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Em um terminal, `--password-stdin` abre um prompt oculto. Um pipe é lido até EOF. Não coloque senhas em argumentos de shell nem em scripts versionados. A criação de contas no navegador exige HTTPS, com exceção de loopback para desenvolvimento local.

Listagens de contas contêm no máximo 100 entradas e um cursor de continuação. Use `omnitron access users --after <id>` para a próxima página. A opção global `--json` é suportada.

### Logins simultâneos {#concurrent-sign-ins}

Verificações de senha malsucedidas para a mesma conta se acumulam no PostgreSQL mesmo quando várias solicitações chegam juntas. Uma vez bloqueada, a conta rejeita novos logins até o prazo registrado. Um login bem-sucedido verifica novamente o registro atual de senha, o bloqueio e a função, e então cria a sessão e zera o contador em uma única transação. Uma falha no banco de dados desfaz ambas as gravações. A mesma política se aplica quando uma solicitação do Console chega ao serviço via HTTP ou WebSocket.

## Alterar funções e revogar sessões {#change-roles-and-revoke-sessions}

Revise a função atual primeiro e, em seguida, envie-a como o valor anterior esperado:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Alterações de função são serializadas no PostgreSQL e revalidam o ator dentro da transação. Uma função esperada desatualizada falha em vez de sobrescrever a alteração de outro administrador. O último administrador não pode ser rebaixado. Um administrador humano não pode alterar a própria função; use outro administrador. A CLI local exclusiva do proprietário mantém seu caminho de recuperação autorizado pelo sistema operacional.

Alterar uma função exclui as sessões daquela conta e registra `account.role.change` na mesma transação. Criar uma conta registra `account.create`; a revogação explícita registra `account.sessions.revoke`. Se a inserção de auditoria falhar, a transação é revertida. Leia os eventos em **Audit** ou com `omnitron audit --resource account`.

A trilha de auditoria distingue um chamador humano ou da CLI local (`user`), um par do plano de controle (`service`) e trabalho autônomo do daemon (`system`). Um serviço mantém seu ID de sujeito autenticado; ter um ID não o transforma em um usuário humano. O Console e a CLI mostram o tipo de serviço ao lado desse ID. Linhas de auditoria existentes preservam suas evidências originais e não são reclassificadas retroativamente.

Depois que a transação é confirmada, o daemon descarta os tokens armazenados em cache e retira a autoridade dos pares persistentes já admitidos. Uma validação já em andamento não pode restaurar uma permissão em cache após a revogação. O SSH verifica a sessão ativa a cada operação e durante sua varredura de ciclo de vida de dois segundos. A conta faz login novamente para obter sua nova função.

Toda invocação autenticada por HTTP, WebSocket e TCP também verifica sua identidade admitida. JWTs humanos exigem uma sessão ativa no master (`sid`); uma função assinada sem sessão é insuficiente. Uma alteração de função recusa um par existente em vez de alterar suas permissões após a verificação do método. Um JWT expirado deve ser renovado mesmo que seu socket permaneça conectado. Uma indisponibilidade do armazenamento de sessões retorna `503 SESSION_STORE_UNAVAILABLE`, e não uma revogação falsa.

Assinaturas de eventos verificam novamente a autoridade antes de cada entrega. Cada par tem um envio em andamento, no máximo 256 eventos na fila e 1 MiB de payload enfileirado; um evento individual é limitado a 256 KiB. Uma falha de autorização, tempo limite de entrega ou estouro fecha o stream para que o Console retome o polling. Este é um stream de notificações ao vivo, não um diário de eventos reproduzível; reconectar atualiza o estado autoritativo.

A revogação encerra sessões; ela não desativa uma conta nem altera sua senha. O proprietário pode fazer login novamente. Alterar a própria senha preserva a sessão do chamador e revoga as demais. O logout também invalida a autoridade em cache para a sessão afetada.

## Escopo e pontos de extensão {#scope-and-extension-points}

As funções do Console regem a administração da infraestrutura. Usuários de aplicação, associações a organizações e políticas específicas de locatário pertencem à camada de acesso da aplicação; consulte [Autenticação e autorização](../auth/index.md). Selecionar um projeto no Console filtra o workspace e **não** é uma fronteira de segurança de locatário.

Esta versão gerencia as três funções fixas do daemon. Ela não adiciona edição de funções personalizadas, permissões por projeto, convites, suspensão de contas, SSO, passkeys ou registro de MFA. Os campos de segundo fator do banco de dados, por si só, não habilitam esses fluxos. Adicione esses recursos por meio da política de acesso compartilhada e da autorização do servidor antes de expor controles no Console.

## Ativação {#activation}

Atualize o backend do master e o Console em uma única versão. Antes de alternar o
frontend servido, verifique `omnitron access show` contra o master reiniciado.
Um daemon mais antigo sem `OmnitronAccess` não pode fornecer o catálogo de permissões;
a nova interface então nega o acesso em vez de inventar permissões. Consulte o
[fluxo de trabalho de build do Console](./console.md#production-build) para validar
ativos em staging sem substituir um frontend em execução.

## Implementação e validação {#implementation-and-validation}

A implementação está em `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` e `webapp/src/auth/access.tsx`. Novos métodos públicos aparecem automaticamente no catálogo; novas ações de interface devem usar sua permissão RPC tipada.

Testes de integração exercitam transações reais do PostgreSQL e autorização HTTP: limites de função, edições desatualizadas, proteção ao último administrador, rollback por falha de auditoria e revogação de tokens em cache. Um teste de regressão HTTP separado verifica que visualizadores podem ler traces, mas não podem
ingerir spans ou batches, e que chamadas rejeitadas nunca chegam ao coletor.
Testes de navegador cobrem permissões pendentes, falha de atualização, alterações de conta e isolamento de viewer. Consulte [workspace SSH](./terminal.md) para propriedade e limites específicos de terminal.

## Automação e agentes futuros {#automation-and-future-agents}

Métodos de pipeline do Xec exigem `admin`, incluindo leituras de definição e histórico de execuções. Cada execução revalida a sessão humana e exige uma intenção de auditoria durável junto à revisão analisada da definição. As permissões de ciclo de vida de aplicação atribuídas a um operador não concedem execução arbitrária de shell. Consulte [automação do Xec](./automation.md).

Builds de release seguem a mesma fronteira: operadores compilam o código de projetos registrados
usando suas configurações declaradas. Uma fonte de SDK explícita ou uma substituição de ambiente
não vazia exige um administrador revalidado e uma intenção de auditoria durável antes
da execução. Ambos podem alterar quais ferramentas de código são executadas. Registros de auditoria incluem apenas
nomes de variáveis de ambiente, não seus valores; a revogação durante a gravação da auditoria
impede que o build seja iniciado.

O servidor MCP local usa o socket Unix administrativo do proprietário do daemon. A seleção de ferramentas em um cliente de agente não reduz essa autoridade subjacente. Não é uma identidade delegada. Agentes incorporados exigem um broker, workers isolados e permissões com escopo de recurso avaliadas por esta mesma camada de acesso; o [design de agentes](./agents.md) descreve a fronteira e os testes de aceitação. Esse caminho delegado ainda não está habilitado.
