---
sidebar_position: 6
id: "it/auth/mental-model"
slug: "/it/docs/auth/mental-model"
title: "Modello mentale"
description: "Traccia una decisione di accesso applicativa proposta da un attore autenticato fino a un permesso e a una risorsa."
locale: "it"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Modello mentale {#mental-model}

:::caution{title="RFC di progettazione"}
Questa pagina descrive il modello di autorizzazione target. Oggi Omnitron include solo la superficie di autenticazione di base; la stratificazione tra ruoli, permessi, condizioni e RLS illustrata di seguito è un riferimento progettuale.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Quattro livelli. Condividono **una** identità (l'`AuthContext` risolto dal JWT), **un** matcher dei permessi (`permissionMatches` / `hasPermission` in `netron/auth/utils.ts`), **un** contatore (`perm-v:{userId}`) e **un** sink di audit (`audit_logs`).

## Livello 1 — Ruoli {#layer-1--roles}

Un utente ha uno o più ruoli. Ogni ruolo identifica un set di permessi predefinito. I ruoli sono a grana grossa — meno di dieci a livello di piattaforma e una manciata per organizzazione. I predicati di livello (`canModerateUserWithRole`) risiedono in `@yourorg/auth-utils/role-hierarchy` e sono l'unico consumatore dei numeri di priorità dei ruoli; i gate interessati a capacità specifiche verificano i **permessi**, non i ruoli.

## Livello 2 — Permessi {#layer-2--permissions}

Stringhe nel registro canonico, confrontate da `permissionMatches` e integrate nel JWT al momento dell'emissione. La wildcard `.*` si espande al set di chiavi sotto il proprio prefisso (un prefisso semplice senza asterisco *non* è una concessione gerarchica: corrisponde solo alla chiave esatta). Il matcher è l'**unica fonte di verità** per stabilire «questo set concesso autorizza questo permesso richiesto?» — utilizzato invariato sia negli ambiti di piattaforma che di organizzazione, sul decoratore `@Auth` lato server, sul ctx di policy @kysera/rls e sul frontend con `<PermissionGuard>` / `usePermission()`.

## Livello 3 — Condizioni ABAC {#layer-3--abac-conditions}

Quando ruolo e permesso non bastano, una `PolicyDefinition` associa una verifica sugli attributi: finestra temporale, step-up MFA recente, IP della richiesta, feature flag, rate-limit. Le factory integrate coprono le casistiche comuni; le policy personalizzate sono semplici oggetti registrati su `PolicyEngine`. Composizione tramite `{and|or|not}`.

## Livello 4 — RLS {#layer-4--rls}

Le policy di @kysera/rls vengono eseguite a ogni query sul DB e consumano lo STESSO `AuthContext` visto dai gate lato applicazione. Il livello STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) fallisce in modo sicuro (fail-closed) in assenza di un contesto di autenticazione — l'SQL grezzo privo di contesto non può far trapelare dati. Le altre tabelle operano in modalità permissiva per le letture anonime.

## Propagazione live {#live-propagation}

Ogni modifica al set di permessi effettivi di un utente incrementa `perm-v:{userId}`. Il wrapper di invocazione confronta lo snapshot `pv` del JWT con il contatore live a ogni chiamata; una discrepanza ⇒ flusso di refresh del token ⇒ nuovo JWT con il set aggiornato. La finestra di propagazione è limitata a un singolo round-trip RPC — nessuna nuova autenticazione richiesta.

## Perché un unico modello mentale? {#why-one-mental-model}

Prima dell'unificazione:

- Il matcher per l'ambito di piattaforma (`shared/permissions.ts`) accettava solo wildcard `.*`.
- Il matcher per l'ambito di organizzazione (`dynamic-policy.service.ts`) attraversava le wildcard per segmento E supportava la concessione gerarchica per prefisso.
- Due registri (`shared/permissions.ts` + il JSON dei ruoli di organizzazione) potevano divergere.
- Tre copie frontend di `ADMIN_ROLES = ['admin','superadmin']` perdevano allineamento.
- `audit_logs` aveva una policy RLS pass-through.
- La rotta `/admin` applicava il controllo su un set di ruoli cablato manualmente che escludeva silenziosamente i livelli moderator e security.

Ognuno di questi era un bug reale. L'architettura sopra li elimina facendo sì che i livelli condividano lo stesso substrato — c'è esattamente un unico punto in cui guardare quando qualcosa autorizza (o non autorizza) in modo inatteso.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — grammatica, matcher, registro.
- [Override per utente](./overrides.md) — concessioni additive e propagazione live.
- [Condizioni ABAC](./abac-conditions.md) — gate non basati sui permessi.
- [Bridge RLS](./rls-bridge.md) — applicazione a livello DB + cablaggio di permVer.
- [Audit trail](./audit-trail.md) — livello di tracciabilità e responsabilità.
