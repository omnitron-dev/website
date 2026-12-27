---
id: "pt-br/getting-started/developer-map"
slug: "/pt-br/docs/getting-started/developer-map"
title: "Mapa do desenvolvedor"
description: "Rotas diretas de uma tarefa de desenvolvimento até o guia, a referência de API e a etapa de verificação."
locale: "pt-br"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Mapa do desenvolvedor {#developer-map}

Escolha a tarefa que você está fazendo agora. Cada rota conecta um guia prático
à referência necessária quando a aplicação se torna mais complexa.

## Construir um backend {#build-a-backend}

| Tarefa | Guia | Verificar |
| --- | --- | --- |
| Configurar acesso aos pacotes | [Configuração do registry](./package-registry.md) | Ler os metadados do pacote e verificar o host de arquivos |
| Iniciar um serviço | [Início rápido](./quickstart.md) · [Ciclo de vida](../titan/application/lifecycle.md) | Compilar, fazer uma chamada RPC, encerrar de forma limpa |
| Organizar dependências | [Sistema de módulos](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Resolver o grafo e testar sobrescritas |
| Armazenar dados | [Banco de dados](../titan/modules/database.mdx) | Executar migrações e testar o rollback de transações |
| Autenticar chamadas | [Emissão de tokens](../auth/token-issuance.md) · [Autenticação RPC](../titan/netron/authentication.md) | Testar credenciais ausentes, expiradas e insuficientes |
| Isolar tenants | [Guards de contexto](../titan/modules/rls.md) · [Banco de dados](../titan/modules/database.mdx) | Tentar uma leitura e escrita entre tenants |
| Coordenar trabalho | [Locks](../titan/modules/lock.mdx) · [Agendador](../titan/modules/scheduler.mdx) | Testar perda de lock, tarefas sobrepostas e encerramento |
| Recuperar-se de dependências | [Resiliência](../titan/resilience/overview.md) | Exercitar timeout, esgotamento e recuperação |

## Construir uma interface {#build-an-interface}

| Tarefa | Guia | Verificar |
| --- | --- | --- |
| Chamar RPC de qualquer UI | [Cliente para navegador](../frontend/netron/browser.md) | Conectar, chamar, tratar um erro tipado, desconectar |
| Consultar a partir do React | [Bindings para React](../frontend/netron/react.md) · [Cache](../frontend/netron/caching.md) | Carregamento, estado vazio, erro, mutação e invalidação |
| Compor uma tela | [Componentes Prism](../frontend/prism/components.md) · [Layouts](../frontend/prism/layouts.md) | Navegação por teclado e viewport estreito |
| Capturar entradas | [Formulários](../frontend/prism/forms.md) | Validação no cliente e rejeição no servidor |
| Persistir preferências | [Estado](../frontend/prism/state.md) · [Tema](../frontend/prism/theme.md) | Hidratação e uma migração de estado persistido |
| Chamar um endpoint REST | [Cliente HTTP](../frontend/prism/http.md) | Cancelamento e política explícita de retentativas |
| Adaptar código-fonte de componentes | [CLI do Prism](../frontend/prism/cli.md) | Revisar o código copiado e o diff do registry |
| Validar acessibilidade | [Acessibilidade](../frontend/prism/accessibility.md) | Foco, rótulos, ambos os temas e zoom |

## Testar e operar {#test-and-operate}

| Tarefa | Guia | Verificar |
| --- | --- | --- |
| Testar um módulo | [Testes](../testing/index.md) · [Helpers de teste](../testing/testing-package.md) | Aguardar a limpeza; isolar estado e armazenamento |
| Supervisionar aplicações | [Operações](../omnitron/overview.md) · [Configuração](../omnitron/configuration.md) | Comportamento de saúde, reinicialização e encerramento |
| Publicar uma release | [Ciclo de vida de releases](../omnitron/releases.md) | Build, gate, deploy, atestação e ensaio de rollback |
| Diagnosticar um deploy | [CLI](../omnitron/cli.md) · [Observabilidade](../omnitron/observability.md) | Inspecionar o runtime real e suas descobertas de diagnóstico |
| Preparar para produção | [Prontidão para produção](../deployment/production-readiness.md) | Exercitar procedimentos de falha e recuperação |

## Criar projetos e automatizar tarefas {#projects-and-automation}

| Tarefa | Guia | Verificar |
| --- | --- | --- |
| Escolher um starter | [Projetos e stacks](../omnitron/projects.md#choose-a-project) | Executar o serviço gerado, operação de banco de dados ou tarefa Xec |
| Conectar uma equipe de agentes | [Agent Studio](../omnitron/studio.md#team-room) | Atribuir uma tarefa delimitada e inspecionar seu resultado na sala do projeto |
| Responder a um evento do host | [Fluxos de eventos](../omnitron/flows.md#disk-space) | Visualizar leituras normais, de pouco espaço e de recuperação antes da ativação |
| Inspecionar uma execução interrompida | [Pipelines](../omnitron/automation.md) | Comparar resultados das etapas com recibos remotos antes de retomar |

## Encontrar a API exata {#find-the-exact-api}

Use o [índice de pacotes](../reference/packages.md) para escolher uma dependência
e o [índice de APIs](../reference/api-index.mdx) para encontrar uma exportação ou um caminho
de importação. O [mapa de módulos](../titan/modules/module-map.mdx) explica a composição.
O [glossário](../reference/glossary.md) esclarece a terminologia.

Páginas marcadas como **Design RFC** descrevem uma arquitetura de aplicação que requer
implementação adicional. Leia a referência do módulo entregue antes de
adotar o formato de código de um RFC.
