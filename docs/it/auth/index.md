---
sidebar_position: 0
id: "it/auth/index"
slug: "/it/docs/auth"
title: "Autenticazione e autorizzazione"
description: "Individua le API di accesso e token implementate, quindi esplora il modello di autorizzazione applicativa proposto."
locale: "it"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Autenticazione e autorizzazione {#authentication-authorisation}

:::info{title="Stato dell'implementazione"}
La [policy di accesso condivisa](./access-policy.md), gli adapter JWT/di sessione di Titan e i gate di autorizzazione di Netron sono implementati. Le pagine contrassegnate esplicitamente come Design RFC descrivono un'architettura applicativa aggiuntiva. L'attuale daemon Omnitron include l'emissione di JWT, il ciclo di vita delle sessioni e i ruoli `admin`, `operator` e `viewer` (consulta `OmnitronAuth` in [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Queste pagine descrivono il design più ampio dell'autorizzazione applicativa. Consulta [autenticazione degli operatori](../omnitron/auth-rbac.md) per i controlli dei ruoli implementati nel daemon.
:::

La superficie auth di Titan/Omnitron è suddivisa in quattro livelli. Ogni
livello è componibile in modo indipendente; la prossima pagina da leggere
andrebbe scelta in base a ciò che stai cercando di fare.

| Se vuoi…                                                              | Inizia da qui                             |
|-----------------------------------------------------------------------|-------------------------------------------|
| Condividere ruoli e permessi tra server e UI                          | [Policy di accesso condivisa](./access-policy.md) |
| Verificare un JWT e risolvere un utente                               | [Primitive JWT di `@titan-auth`](../titan/modules/auth.mdx) (oltre a `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` protetto da `service_role` + `sessions.resolve` — e `./owner-recovery` per il recupero tramite codice offline o passkey) |
| Proteggere un metodo RPC tramite ruolo / permesso / policy            | [Decoratore `@Auth` e PolicyEngine](../titan/netron/authentication.md) |
| Comporre una stringa di permesso (grammatica, wildcard, gerarchia)    | [Permessi](./permissions.md)            |
| Concedere un permesso a un singolo utente in aggiunta al proprio ruolo | [Override per singolo utente](./overrides.md) |
| Applicare condizioni basate sugli attributi (finestra temporale, MFA, IP) | [Condizioni ABAC](./abac-conditions.md) |
| Proiettare il contesto di autenticazione su una policy `@kysera/rls`  | [Bridge RLS](./rls-bridge.md)             |
| Acquisire ogni decisione di autorizzazione per l'audit                | [Audit trail](./audit-trail.md)           |
| Inviare i token al client — cookie o bearer, e CSRF                   | [Emissione dei token e trasporti](./token-issuance.md) |
| Comprendere come si integrano i quattro livelli                       | [Modello mentale](./mental-model.md)      |
| Migrare da `@RequireRole(...)` alle stringhe di permesso              | [Migrazione: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordine di lettura per chi integra per la prima volta {#reading-order-for-first-time-integrators}

1. **[Modello mentale](./mental-model.md)** — una pagina, un diagramma,
   come si combinano ruoli / permessi / condizioni / RLS.
2. **[Permessi](./permissions.md)** — grammatica, wildcard,
   concessione gerarchica per prefisso. Leggila una volta, consultala per sempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configura il
   verificatore JWT e il decoratore `@Auth`.
4. **[Condizioni ABAC](./abac-conditions.md)** quando hai bisogno di
   gate oltre a ruoli/permessi (ora del giorno, step-up MFA,
   IP della richiesta, feature flag).
5. **[Bridge RLS](./rls-bridge.md)** quando i tuoi gate devono essere
   applicati anche a livello di database.
6. **[Audit trail](./audit-trail.md)** quando devi dimostrare,
   a posteriori, che una decisione è stata presa nel modo in cui è avvenuta.

Ogni pagina rimanda agli esempi eseguibili in
[`recipes/api-service`](../titan/recipes/api-service.md) e
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
