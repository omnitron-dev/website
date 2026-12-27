---
sidebar_position: 1
id: "pt-br/tutorial/index"
slug: "/pt-br/docs/tutorial"
title: "Visão geral"
description: "Um tutorial em 6 etapas — de uma pasta vazia até a aplicação implantada."
locale: "pt-br"
canonicalId: "tutorial/index"
canonicalSha256: "3999df39280a68aa"
---

# Tutorial — do zero à implantação {#tutorial-from-zero-to-deployed}

Construa sobre a [primeira chamada HTTP](../getting-started/quickstart.md#inside-the-call).
Cada etapa adiciona uma camada e inclui uma verificação antes de você avançar. Use a
mesma versão do SDK do Omnitron em todo o workspace. Estes exemplos têm como alvo a versão 0.4.40.

Ao final, você terá:
- Um backend Titan com autenticação + banco de dados.
- Um frontend React + Prism + netron-react.
- Testes unitários / de integração / E2E.
- Uma implantação em host único com Docker Compose.

## As etapas {#the-steps}

| Etapa | O que você constrói | Tempo |
| ----- | ------------------- | ----- |
| [1. Estrutura inicial](./01-scaffold.md) | Monorepo vazio → primeiro app Titan dizendo olá | 10 min |
| [2. Serviço](./02-service.md) | Um serviço RPC tipado apoiado por um banco de dados real | 20 min |
| [3. Autenticação](./03-auth.md) | Login com JWT, sessões e métodos protegidos por papel | 25 min |
| [4. Interface frontend](./04-frontend.md) | Interface React + Prism + netron-react chamando seu serviço | 30 min |
| [5. Testes](./05-tests.md) | Cobertura de testes unitários / de módulo / de integração / E2E | 25 min |
| [6. Implantação](./06-deploy.md) | Stack Docker Compose para um servidor | 30 min |

Total: ~2,5 horas partindo do zero.

## Convenções {#conventions}

- Comece cada etapa na raiz do workspace. Crie os diretórios pais
  para os arquivos mostrados e substitua quaisquer marcadores no formato `<assim>`.
- Cada etapa começa de onde a anterior terminou.
- O código final fica em `apps/api/` + `apps/web/` no seu
  monorepo.

## Pré-requisitos {#prerequisites}

- [Node.js para o serviço e o supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 com [roteamento de registro do projeto](../getting-started/package-registry.md#pnpm)
- Docker para o PostgreSQL local e a etapa de implantação
- O cliente `psql` para os arquivos SQL nas etapas 2 e 3
- Um editor de código (VS Code recomendado para TypeScript)

## O que este tutorial pressupõe que você saiba {#what-this-tutorial-assumes-you-know}

- TypeScript no nível de "já coloquei um app real em produção".
- React no nível de "useState + useEffect".
- Um pouco de SQL.
- Noções básicas de Git.

O que você **não** precisa:

- Experiência com DI (apresentaremos conforme necessário).
- Frameworks de RPC (o Netron se explicará por si só).
- Decorators (no nível do TypeScript, aprendidos por meio de exemplos).

## Ao concluir {#when-youre-done}

Você saberá como:
- Definir um serviço Titan e expô-lo via Netron.
- Usar o contêiner de DI de forma eficaz.
- Conectar autenticação + RLS.
- Construir uma interface React com tipos de ponta a ponta.
- Testar em todas as camadas.
- Publicar em produção.

Em seguida, aprofunde-se com a [documentação de referência](../intro.md) — cada
módulo, cada API, cada receita.
