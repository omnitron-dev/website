---
id: "pt-br/reference/compatibility"
slug: "/pt-br/docs/reference/compatibility"
title: "Compatibilidade e status"
description: "Requisitos de runtime, limites de pacotes, versionamento e a distinção entre APIs implementadas e propostas de design."
locale: "pt-br"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Compatibilidade e status {#compatibility-and-status}

O [índice da API](./api-index.mdx) registra um snapshot Git das exportações públicas. Compare o commit exibido lá com a build que você utiliza. Para uma instalação via registro, consulte as declarações fornecidas e a tag da sua versão exata do pacote. As [notas de lançamento](../community/changelog.md) contêm links para os recursos lançados e seus respectivos guias.

| Superfície | Requisito ou limite |
| --- | --- |
| Titan | Node.js 22 ou superior (Bun `>=1.2.0` opcional), ESM |
| Lumen, `titan-lumen`, `netron-react` e `testing` | Node.js 22.12 ou superior (`>=22.12.0`) |
| CLI e daemon do Omnitron | Node.js 22.14+ na 22.x, 23.6+ na 23.x ou 24+ ([requisitos de instalação](../getting-started/installation.md#prerequisites)) |
| Workspace do código-fonte | pnpm 12.16.1; use a versão no campo `packageManager` da raiz |
| Aplicações TypeScript | Decorators legados e metadados de decorators; veja o [guia rápido](../getting-started/quickstart.md) |
| RPC no navegador | `netron-browser`; HTTP e WebSocket, independente do framework de UI |
| Integração React | `netron-react` e Prism; consulte suas `peerDependencies` para dependências de React e UI |
| Outros runtimes | [Testes entre runtimes](../testing/cross-runtime.md) cobrem pacotes selecionados; eles não estabelecem suporte ao daemon no Bun ou Deno |
| IPC do daemon | Sockets Unix; valide seu sistema operacional e destino de implantação antes de adotar o daemon |
| Provisionamento de infraestrutura | Docker para infraestrutura baseada em contêineres; [bare-metal](../deployment/bare-metal.md) possui requisitos separados |
| Site de documentação | Um consumidor Lumen separado com seu próprio manifesto e versão do TypeScript; use a ponte canônica de SDK para código-fonte não publicado e um lock de registro para pacotes lançados |

## API implementada versus design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) e [Fluxos de eventos](../omnitron/flows.md) incluem fluxos de trabalho disponíveis desde a versão 0.4.15 (versão atual: `0.4.43`). Páginas marcadas como **Design proposal** ou **Design RFC** descrevem garantias adicionais ou comportamento em nível de aplicação. A
[seção de autorização](../auth/index.md) inclui esses designs; ela não é
uma chave que instala um sistema completo de permissões.

O daemon define os papéis de operador `admin`, `operator` e `viewer`. O acesso é
verificado em relação à lista explícita de papéis de cada método. As credenciais do plano de controle
usam uma identidade de serviço separada. Veja [Autenticação e RBAC](../omnitron/auth-rbac.md)
para os limites; as aplicações definem seus próprios papéis de usuário final.

## Versionamento {#versioning}

O Omnitron está em estágio pré-1.0. Uma versão minor pode alterar um contrato público.
Antes de atualizar:

1. Leia o [changelog](../community/changelog.md) e o guia de migração relevante.
2. Faça commit do lockfile de pacotes e compile a partir desse grafo exato de dependências.
3. Compile tanto o servidor quanto o cliente em relação ao contrato pretendido.
4. Execute uma chamada RPC real, autenticação e seu procedimento de recuperação.
5. Mantenha o artefato anterior da aplicação e um plano de recuperação de banco de dados.

Um tipo compartilhado detecta código incompatível durante a compilação. Ele não pode
impedir que um cliente mais antigo, já implantado, chame um servidor mais novo.
Planeje compatibilidade retroativa ou um rollout coordenado para esse caso.

## Relatando um problema de compatibilidade {#reporting-a-compatibility-problem}

Inclua a versão do pacote, a versão do Node.js, o sistema operacional, o transporte,
a configuração do compilador e uma pequena reprodução em uma
[issue](https://github.com/omnitron-dev/omni/issues).
