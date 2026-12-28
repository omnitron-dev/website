---
id: "pt-br/omnitron/access"
slug: "/pt-br/docs/omnitron/access"
title: "Acesso ao Console"
description: "Papéis humanos, permissões RPC efetivas, administração de contas e revogação compartilhadas entre Console e CLI."
locale: "pt-br"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Acesso ao Console {#console-access}

A página **Acesso** (`/access`) mostra as permissões da conta atual. Administradores podem criar contas, alterar papéis e revogar sessões. `omnitron access` chama o mesmo serviço `OmnitronAccess`. O serviço é executado em um master com PostgreSQL e um serviço de auditoria.

## Uma única política entre interfaces {#one-policy-across-interfaces}

O daemon publica métodos com metadados `@Public({ auth: … })` do Titan. `OmnitronAccess.describe()` lê esses metadados dos serviços realmente registrados no Netron e os avalia com o validador de acesso e o gerenciador de autorização do Titan. O navegador recebe um catálogo de capacidades `service.method`; ele não mantém uma segunda matriz de papel para ação.

| Papel | Uso pretendido | Exemplos |
| --- | --- | --- |
| `viewer` | Observar a infraestrutura | Status, logs, métricas, saúde e histórico de implantação |
| `operator` | Operar aplicações | Leituras de viewer além de ciclo de vida, implantação e operações de nó permitidas |
| `admin` | Administrar o plano de controle | Ações de operator além de contas, configuração, segredos, terminais SSH e automação com código arbitrário |

Leituras de traces (`getTrace`, `queryTraces`, `getServiceMap`) permitem visualizadores (`viewer`).
A ingestão de traces (`ingestSpan`, `ingestBatch`) grava dados de monitoramento e exige
`operator` ou `admin`; o acesso de `viewer` não inclui o envio de telemetria.
Esses métodos RPC não concedem acesso implícito a identidades de máquina.

Estes são os papéis existentes do daemon, definidos por meio de `@omnitron-dev/access/roles`. As concessões exatas vêm de cada método RPC, e não deste resumo. `service_role` é uma identidade de máquina separada e não pode ser atribuída a uma conta humana.

O ponto de entrada restrito `@omnitron-dev/prism/auth` do Prism fornece guardas sem importar formulários ou layouts de autenticação. O Console controla a navegação, a entrada em páginas, os controles de mutação e os diálogos usando o catálogo. Ele é atualizado a cada 15 segundos enquanto estiver visível; uma falha na atualização limpa as concessões efetivas até que a verificação tenha sucesso. Uma alteração de papel é aplicada pelo servidor independentemente desse intervalo de atualização.

Uma concessão de catálogo descreve uma regra no nível de método. A propriedade do recurso, sessões ativas e outras verificações ainda se aplicam durante a invocação. Políticas dinâmicas que precisam dos argumentos da chamada são marcadas como **Condicional**, e a interface do usuário não as concede especulativamente. Um controle oculto nunca substitui a autorização do servidor.

## Gerenciar contas {#manage-accounts}

Em **Acesso → Contas do Console**, crie uma conta nomeada com o papel adequado menos privilegiado. A criação define o papel viewer por padrão. Nomes de usuário permitem de 1 a 128 letras, dígitos e `. _ @ + -`, começando com uma letra ou um dígito. A senha inicial e as alterações posteriores de senha usam a mesma validação: pelo menos 15 caracteres Unicode e no máximo 256 bytes UTF-8. Segredos nunca são incluídos em listagens de contas ou detalhes de auditoria.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Em um terminal, `--password-stdin` abre um prompt oculto. Um pipe é lido até EOF. Não coloque senhas em argumentos de shell ou em scripts versionados. A criação de contas no navegador exige HTTPS, com uma exceção de loopback para desenvolvimento local.

As listagens de contas contêm no máximo 100 entradas e um cursor de continuação. Use `omnitron access users --after <id>` para a próxima página. A opção global `--json` é suportada.

### Logins simultâneos {#concurrent-sign-ins}

Verificações de senha com falha para a mesma conta acumulam-se no PostgreSQL mesmo quando várias requisições chegam juntas. Uma vez bloqueada, a conta rejeita novos logins até o prazo registrado. Um login bem-sucedido verifica novamente o registro de senha atual, o bloqueio e o papel, depois cria a sessão e zera o contador em uma única transação. Uma falha no banco de dados desfaz ambas as gravações. A mesma política se aplica quando uma requisição do Console chega ao serviço via HTTP ou WebSocket.

## Alterar papéis e revogar sessões {#change-roles-and-revoke-sessions}

Revise o papel atual primeiro e depois envie-o como o valor anterior esperado:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

As alterações de papel são serializadas no PostgreSQL e revalidam o ator dentro da transação. Um papel esperado desatualizado falha em vez de sobrescrever a alteração de outro administrador. O último administrador não pode ser rebaixado. Um administrador humano não pode alterar o próprio papel; use outro administrador. A CLI local exclusiva do proprietário mantém seu caminho de recuperação autorizado pelo sistema operacional.

Alterar um papel exclui as sessões dessa conta e registra `account.role.change` na mesma transação. Criar uma conta registra `account.create`; a revogação explícita registra `account.sessions.revoke`. Se a inserção na auditoria falhar, a transação é revertida. Leia os eventos em **Auditoria** ou com `omnitron audit --resource account`.

A trilha de auditoria distingue um chamador humano ou de CLI local (`user`), um par do plano de controle (`service`) e trabalho autônomo do daemon (`system`). Um serviço mantém seu ID de sujeito autenticado; ter um ID não o transforma em um humano. O Console e a CLI mostram o tipo do serviço ao lado desse ID. Os registros de auditoria existentes mantêm suas evidências originais e não são reclassificados retrospectivamente.

Após o commit, o daemon invalida tokens em cache e remove a autoridade de pares persistentes admitidos. Uma validação já em andamento não pode restaurar uma concessão em cache após a revogação. O SSH verifica a sessão ativa a cada operação e durante sua varredura de ciclo de vida a cada dois segundos. A conta faz login novamente para obter seu novo papel.

Cada invocação autenticada por HTTP, WebSocket e TCP também verifica sua identidade admitida. JWTs humanos exigem uma sessão ativa no master (`sid`); um papel assinado sem uma sessão é insuficiente. Uma alteração de papel recusa um par existente em vez de alterar suas permissões após o portão do método. Um JWT expirado deve ser renovado mesmo que seu socket permaneça conectado. Uma indisponibilidade do armazenamento de sessões retorna `503 SESSION_STORE_UNAVAILABLE`, e não uma falsa revogação.

As assinaturas de eventos verificam novamente a autoridade antes de cada entrega. Cada par tem um envio em andamento, no máximo 256 eventos na fila e 1 MiB de carga útil na fila; um evento individual é limitado a 256 KiB. Uma falha de autorização, tempo limite de entrega ou estouro fecha o fluxo para que o Console retome o polling. Este é um fluxo de notificações ao vivo, não um diário de eventos reproduzível; reconectar atualiza o estado autoritativo.

A revogação encerra as sessões; ela não desativa uma conta nem altera sua senha. O titular pode fazer login novamente. Alterar a própria senha preserva a sessão do chamador e revoga as outras. O logout também invalida a autoridade em cache para a sessão afetada.

## Escopo e pontos de extensão {#scope-and-extension-points}

Os papéis do Console regem a administração da infraestrutura. Usuários de aplicações, associações a organizações e políticas específicas de locatários pertencem à camada de acesso da aplicação; veja [Autenticação e autorização](../auth/index.md). Selecionar um projeto no Console filtra o espaço de trabalho e **não** é um limite de segurança de locatário.

Esta versão gerencia os três papéis fixos do daemon. Ela não adiciona edição de papéis personalizados, concessões por projeto, convites, suspensão de conta, SSO, passkeys gerais de login de usuário do Console nem registro de MFA (a recuperação do proprietário da instalação usa uma cerimônia separada de passkey comissionada em `/auth/owner-recovery/enroll`; veja [Recuperação do proprietário da instalação](./auth-rbac.md#installation-owner-recovery)). Os campos de segundo fator no banco de dados por si só não habilitam esses fluxos. Adicione tais recursos por meio da política de acesso compartilhada e da autorização do servidor antes de expor controles no Console.

## Ativação {#activation}

Atualize o backend master e o Console como uma única versão. Antes de alternar o
frontend servido, verifique `omnitron access show` contra o master reiniciado.
Um daemon mais antigo sem `OmnitronAccess` não pode fornecer o catálogo de permissões;
a nova interface nega o acesso em vez de inventar concessões. Veja o
[Fluxo de build do Console](./console.md#production-build) para preparar ativos de validação
sem substituir um frontend em execução.

## Implementação e validação {#implementation-and-validation}

A implementação está em `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` e `webapp/src/auth/access.tsx`. Novos métodos públicos aparecem automaticamente no catálogo; novas ações da interface devem usar sua permissão RPC tipada.

Testes de integração exercitam transações reais do PostgreSQL e autorização HTTP: limites de papel, edições desatualizadas, proteção ao último administrador, reversão em falha de auditoria e revogação de tokens em cache. Um teste de regressão HTTP separado verifica que visualizadores podem ler traces, mas não podem
ingerir spans ou lotes, e que chamadas rejeitadas nunca chegam ao coletor.
Testes de navegador cobrem concessões pendentes, falhas de atualização, alterações de conta e isolamento de visualizador. Veja [Espaço de trabalho SSH](./terminal.md) para propriedade e limites específicos de terminal.

## Automação e futuros agentes {#automation-and-future-agents}

Métodos de pipeline do Xec exigem `admin`, incluindo leituras de definição e de histórico de execuções. Uma execução revalida a sessão humana e exige uma intenção de auditoria durável e a revisão verificada da definição. As permissões de ciclo de vida de aplicação de um operador não concedem execução arbitrária de shell. Veja [Automação com Xec](./automation.md).

Builds de release seguem o mesmo limite: operadores compilam código de projetos registrados
usando suas configurações declaradas. Uma fonte de SDK explícita ou uma substituição de ambiente
não vazia exige um administrador revalidado e uma intenção de auditoria durável antes
da execução. Ambos podem alterar qual código as ferramentas executam. Os registros de auditoria incluem apenas
nomes de variáveis de ambiente, e não seus valores; a revogação durante a gravação da auditoria
impede que o build seja iniciado.

O servidor MCP local usa o socket Unix administrativo do proprietário do daemon. A seleção de ferramentas em um cliente de agente não reduz essa autoridade subjacente. Não é uma identidade delegada. Agentes incorporados exigem um broker, workers isolados e concessões com escopo de recurso avaliadas por esta mesma camada de acesso; o [design de agentes](./agents.md) descreve esse limite e os testes de aceitação. Esse caminho delegado ainda não está habilitado.
