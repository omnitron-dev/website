---
id: "pt-br/reference/compatibility"
slug: "/pt-br/docs/reference/compatibility"
title: "Compatibilidade e status"
description: "Requisitos de runtime, limites de pacotes, versionamento e a distinção entre APIs implementadas e propostas de design."
locale: "pt-br"
canonicalId: "reference/compatibility"
canonicalSha256: "b42719a612b51724"
---

# Compatibilidade e status {#compatibility-and-status}

O [índice da API](./api-index.mdx) registra um snapshot Git das exportações públicas. Compare o commit exibido lá com a compilação que você usa. Para uma instalação via registry, consulte as declarações fornecidas e a tag correspondente à versão exata do seu pacote. As [notas de lançamento](../community/changelog.md) trazem links para os recursos lançados e seus respectivos guias.

| Superfície | Requisito ou limite |
| --- | --- |
| Titan | Node.js 22 ou mais recente (Bun `>=1.2.0` opcional), ESM |
| Lumen, `titan-lumen`, `netron-react` e `testing` | Node.js 22.12 ou mais recente (`>=22.12.0`) |
| CLI e daemon do Omnitron | Node.js 22.14+ na 22.x, 23.6+ na 23.x ou 24+ ([requisitos de instalação](../getting-started/installation.md#prerequisites)) |
| Diário de jobs de armazenamento (`openStorageJournal`) | Host POSIX e `node:sqlite` do Node.js com `enableDefensive` e `StatementSync.prototype.iterate` (linha de base testada: Node.js 24.13.0) |
| Workspace do código-fonte | pnpm 12.31.0; use a versão especificada no campo `packageManager` na raiz |
| Aplicações TypeScript | Decorators legados e metadados de decorators; consulte o [guia rápido](../getting-started/quickstart.md) |
| RPC no navegador | `netron-browser`; HTTP e WebSocket, independente do framework de UI |
| Integração com React | `netron-react` e Prism; consulte suas `peerDependencies` para dependências do React e de UI |
| Outros runtimes | Os [testes entre runtimes](../testing/cross-runtime.md) cobrem pacotes selecionados; eles não estabelecem suporte ao daemon no Bun ou no Deno |
| IPC do daemon | Sockets Unix; valide seu sistema operacional e alvo de implantação antes de adotar o daemon |
| Provisionamento de infraestrutura | Docker para infraestrutura baseada em contêineres; [bare-metal](../deployment/bare-metal.md) possui requisitos separados |
| Site de documentação | Um consumidor Lumen separado com seu próprio manifesto e versão do TypeScript; use a ponte canônica do SDK para código-fonte não publicado e um lock de registry para pacotes lançados |

## API implementada versus design {#implemented-api-versus-design}

O [Agent Studio](../omnitron/studio.md#team-room) e os [Fluxos de eventos](../omnitron/flows.md) incluem fluxos de trabalho disponíveis desde a versão 0.4.15 (lançamento atual: `0.4.47`). Páginas marcadas como **Proposta de design** ou **RFC de design** descrevem garantias adicionais ou comportamento em nível de aplicação. A [seção de autorização](../auth/index.md) inclui esses designs; ela não é uma chave que instala um sistema completo de permissões.

O daemon define os papéis de operador `admin`, `operator` e `viewer`. O acesso é verificado em relação à lista explícita de papéis de cada método. As credenciais do plano de controle usam uma identidade de serviço separada. Consulte [Autenticação e RBAC](../omnitron/auth-rbac.md) para ver os limites; as aplicações definem seus próprios papéis de usuário final.

## Versionamento {#versioning}

O Omnitron está em versão pré-1.0. Um lançamento minor pode alterar um contrato público.
Antes de atualizar:

1. Leia o [changelog](../community/changelog.md) e o guia de migração relevante.
2. Faça o commit do lockfile de pacotes e compile a partir desse grafo exato de dependências.
3. Compile tanto o servidor quanto o cliente em conformidade com o contrato pretendido.
4. Teste uma chamada RPC real, a autenticação e seu procedimento de recuperação.
5. Mantenha o artefato anterior da aplicação e um plano de recuperação do banco de dados.

Um tipo compartilhado detecta código incompatível durante a compilação. Ele não pode impedir que um cliente mais antigo, já implantado, chame um servidor mais novo. Planeje a compatibilidade retroativa ou uma implantação coordenada para esse caso.

## Reportando um problema de compatibilidade {#reporting-a-compatibility-problem}

Inclua a versão do pacote, a versão do Node.js, o sistema operacional, o transporte, a configuração do compilador e uma pequena reprodução em uma [issue](https://github.com/omnitron-dev/omni/issues).
