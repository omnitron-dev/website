---
sidebar_position: 0
id: "it/auth/index"
slug: "/it/docs/auth"
title: "Autenticazione e autorizzazione"
description: "Trova le API di accesso e gestione dei token implementate, quindi esplora il modello di autorizzazione applicativa proposto."
locale: "it"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Autenticazione e autorizzazione {#authentication-authorisation}

:::info{title="Stato dell'implementazione"}
La [politica di accesso condivisa](./access-policy.md), gli adattatori JWT/sessione di Titan e i gate di autorizzazione di Netron sono già implementati. Le pagine contrassegnate esplicitamente come Design RFC descrivono un'ulteriore architettura applicativa. L'attuale daemon Omnitron include l'emissione di JWT, il ciclo di vita delle sessioni e i ruoli `admin`, `operator` e `viewer` (vedi `OmnitronAuth` in [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Queste pagine descrivono il design più ampio dell'autorizzazione applicativa. Consulta [autenticazione degli operatori](../omnitron/auth-rbac.md) per i controlli dei ruoli implementati nel daemon.
:::

La superficie auth di Titan/Omnitron è suddivisa in quattro livelli. Ogni
livello è componibile in modo indipendente; la prossima pagina da leggere
va scelta in base a ciò che stai cercando di realizzare.

| Se desideri…                                                   | Inizia da qui                             |
|----------------------------------------------------------------|-------------------------------------------|
| Condividere ruoli e permessi tra server e UI                   | [Politica di accesso condivisa](./access-policy.md) |
| Verificare un JWT e risolvere un utente                        | [Primitive JWT di `@titan-auth`](../titan/modules/auth.mdx) (oltre a `./preset/shared-session`, `./preset/session-authority` e `./owner-recovery`) |
| Proteggere un metodo RPC con un ruolo / permesso / policy      | [Decoratore `@Auth` e PolicyEngine](../titan/netron/authentication.md) |
| Comporre una stringa di permesso (grammatica, wildcard, gerarchia) | [Permessi](./permissions.md)          |
| Concedere un permesso a un singolo utente in aggiunta al suo ruolo | [Override per utente](./overrides.md) |
| Applicare condizioni basate su attributi (finestra temporale, MFA, IP) | [Condizioni ABAC](./abac-conditions.md) |
| Proiettare il contesto auth su una policy `@kysera/rls`        | [Bridge RLS](./rls-bridge.md)             |
| Registrare ogni decisione di autorizzazione per l'audit        | [Audit trail](./audit-trail.md)           |
| Inviare i token al client — cookie o bearer, e CSRF            | [Emissione dei token e trasporti](./token-issuance.md) |
| Capire come si integrano i quattro livelli                     | [Modello mentale](./mental-model.md)      |
| Migrare da `@RequireRole(...)` alle stringhe di permesso       | [Migrazione: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordine di lettura per i primi integratori {#reading-order-for-first-time-integrators}

1. **[Modello mentale](./mental-model.md)** — una pagina, un diagramma su
   come si combinano ruoli / permessi / condizioni / RLS.
2. **[Permessi](./permissions.md)** — grammatica, wildcard e concessione
   gerarchica per prefisso. Da leggere una volta, da consultare sempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configura il
   verificatore JWT e il decoratore `@Auth`.
4. **[Condizioni ABAC](./abac-conditions.md)** quando hai bisogno di
   controlli oltre a ruolo/permesso (orario della giornata, step-up MFA,
   IP della richiesta, feature flag).
5. **[Bridge RLS](./rls-bridge.md)** quando i tuoi controlli devono
   essere applicati anche a livello di database.
6. **[Audit trail](./audit-trail.md)** quando devi dimostrare,
   a posteriori, perché una decisione è stata presa in un certo modo.

Ogni pagina rimanda agli esempi eseguibili in
[`recipes/api-service`](../titan/recipes/api-service.md) e
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
