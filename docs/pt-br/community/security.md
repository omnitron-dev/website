---
sidebar_position: 2
id: "pt-br/community/security"
slug: "/pt-br/docs/community/security"
title: "Política de segurança"
description: "Como reportar vulnerabilidades + versões com suporte + SLA de divulgação."
locale: "pt-br"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Política de segurança {#security-policy}

## Versões com suporte {#supported-versions}

| Versão | Com suporte |
| ------- | :-------: |
| `0.x.x` (atual) | ✓ |
| Versões de desenvolvimento pré-`0.1.0` | ✗ |

Quando os lançamentos estáveis começarem, as janelas de suporte serão:

- **Versão principal atual** — correções completas de segurança e de bugs.
- **Versão principal anterior** — apenas correções de segurança por 12 meses após
  o lançamento da próxima versão principal.

## Como reportar uma vulnerabilidade {#reporting-a-vulnerability}

**Não abra issues públicas no GitHub** para relatos de segurança.

Envie os relatos por e-mail para: **security@omnitron.dev**

Inclua:

1. Pacote(s) e versão(ões) afetados.
2. Uma descrição clara da vulnerabilidade.
3. Passos para reproduzir ou código de prova de conceito.
4. Avaliação de impacto (exposição de dados, RCE, DoS, etc.).
5. Mitigação sugerida, se conhecida.
6. Seu nome + afiliação (opcional — para créditos).

Para material sensível, use o e-mail inicial para combinar um canal privado e verificar a chave de criptografia do destinatário antes de compartilhar anexos.

## O que acontece em seguida {#what-happens-next}

| Prazo | O que fazemos |
| -------- | ---------- |
| **24 horas** | Confirmação do recebimento do seu relato. |
| **72 horas** | Triagem inicial; classificação de severidade. |
| **7 dias** | Vulnerabilidade confirmada → correção em desenvolvimento; atribuição de CVE, se aplicável. |
| **30 dias** | Lançamento do patch (mais cedo para casos críticos ou explorados ativamente). |
| **+30 dias** | Divulgação pública com seus créditos (se você desejar). |

Para problemas excepcionalmente graves (exploração ativa, impacto em
massa), o prazo é reduzido — coordenamos com você em uma
trilha mais rápida.

## Classificação de severidade {#severity-classification}

Utilizamos as pontuações base do CVSS v3.1:

| Pontuação | Severidade | Resposta |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Crítica** | Patch em até 7 dias; divulgação coordenada |
| 7.0 – 8.9  | **Alta** | Patch em até 14 dias |
| 4.0 – 6.9  | **Média** | Patch no próximo lançamento regular (≤ 30 dias) |
| 0.1 – 3.9  | **Baixa** | Patch no próximo lançamento regular (≤ 60 dias) |

## Divulgação {#disclosure}

Quando uma correção é lançada:

1. Publicamos um **aviso de segurança** no GitHub.
2. As notas de lançamento destacam a correção com uma referência de CVE (se
   atribuído) e dão os créditos ao autor do relato.
3. Os usuários são notificados por meio de:
   - O feed de lançamentos no site da documentação.
   - GitHub Security Advisories.
   - O aviso de segurança do pacote npm `@omnitron-dev/titan`.

## Escopo {#scope}

No escopo: todo pacote npm sob `@omnitron-dev/*` distribuído a partir
do repositório [omni](https://github.com/omnitron-dev/omni).

Fora do escopo:

- O site de documentação em omnitron.dev (reporte nas issues do GitHub; não
  é sensível à segurança).
- Plugins de terceiros / módulos da comunidade — reporte aos seus
  respectivos mantenedores.
- Problemas em dependências upstream — reporte primeiro a esses
  projetos; coordenaremos a aplicação de patches downstream.

## O que analisamos primeiro {#what-we-look-at-first}

Áreas de maior risco:

1. **Autenticação** — verificação de JWT, gerenciamento de sessão, vinculação de
   tokens, rotação de refresh.
2. **RPC** — parsing de formato de transmissão (MessagePack), middleware,
   autenticação de rotas.
3. **Banco de dados** — RLS, construção de consultas, vinculação de parâmetros.
4. **Supervisão de processos** — RBAC do daemon do Omnitron, armazenamento de
   segredos, isolamento de processos filhos.
5. **Provisionamento de infraestrutura** — configuração de contêineres Docker,
   execução SSH em bare-metal.

## Hall da fama {#hall-of-fame}

Pesquisadores que divulgaram vulnerabilidades de forma responsável (com
permissão para serem citados):

*Nenhum ainda — a plataforma é recente demais para ter uma lista. Seja o primeiro.*

## Orientações de hardening {#hardening-guidance}

Checklists de implantação em produção por módulo:
[Checklist de segurança](../titan/modules/security-checklist.mdx).

Hardening do lado do operador:
[Autenticação e RBAC do Omnitron](../omnitron/auth-rbac.md) e
[Melhores práticas](../omnitron/best-practices.md).

## Avisos anteriores {#past-advisories}

Consulte os [avisos de segurança do projeto](https://github.com/omnitron-dev/omni/security/advisories) para ver relatos publicados e versões afetadas.

## Contato {#contact}

- **Relatos de vulnerabilidades**: security@omnitron.dev (PGP opcional)
- **Dúvidas gerais sobre segurança**: discuta no GitHub Discussions

Obrigado por ajudar a manter a plataforma segura.
