---
sidebar_position: 1
id: "it/auth/permissions"
slug: "/it/docs/auth/permissions"
title: "Permessi"
description: "Verifica come avviene il matching dei pattern dei permessi nel core condiviso di accesso e dove un'applicazione deve applicarne il risultato."
locale: "it"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Permessi {#permissions}

Il matching dei permessi è implementato nel [core condiviso di accesso](./access-policy.md).
`@Auth({ permissions })` di Netron utilizza il matching **esplicito**. Le policy dell'applicazione
possono scegliere il matching **gerarchico**, impostazione predefinita di `access/permissions`.
Gli esempi in questa pagina descrivono i gate di trasporto e i cataloghi applicativi;
i ruoli operatore del supervisor restano una policy separata.

## Grammatica {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Esempi                                    | Note                                            |
|-------------|-------------------------------------------|-------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Dominio di livello superiore                    |
| `resource`  | `users`, `shops`, `employees`             | Entità all'interno dello scope                  |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo sulla risorsa                             |
| `sub`       | `own`, `assigned`                         | Raffinamento opzionale (es. `posts.edit.own`)   |

Chiavi di esempio per un registro gestito dall'applicazione:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Wildcard {#wildcards}

Concedere una wildcard autorizza ogni chiave che corrisponde al prefisso.

| Concesso             | Autorizza                                                                          |
|----------------------|------------------------------------------------------------------------------------|
| `*`                  | Ogni permesso in ogni scope (riservato al ruolo owner)                             |
| `admin.*`            | Ogni chiave che inizia con `admin.` (`admin.users.list`, `admin.users.ban`, …)     |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                           |

Il suffisso `.*` è la forma esplicita (e unica) di wildcard: la
voce concessa deve terminare con `.*` affinché si applichi l'espansione del prefisso. Un
prefisso semplice senza asterisco (`admin.users`) in **modalità esplicita** autorizza **solo**
la chiave esatta `admin.users` — non concede implicitamente le
chiavi sottostanti. Indica esplicitamente `.*` quando intendi "tutto ciò che si trova qui
sotto".

## Composizione {#composition}

Un metodo che elenca due permessi in `@Auth({permissions})`
richiede *entrambi* per impostazione predefinita:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Per una semantica *o l'uno o l'altro*, registra `BuiltInPolicies.requireAnyPermission`
su `PolicyEngine` e riferisciti ad essa tramite il suo nome generato. Il
campo `policies` di `@Auth` accetta **stringhe con i nomi** delle policy (oppure
un'espressione `{ all } / { any }` / `and|or|not` di tali nomi), mai
oggetti policy inline:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Consulta [Condizioni ABAC](./abac-conditions.md) per una
composizione più articolata (and / or / not, fascia oraria, gate MFA).

## Matcher {#matcher}

`permissionMatches(granted, required)` restituisce true quando:

1. `granted === '*'` (wildcard completo)
2. `granted === required` (corrispondenza esatta)
3. `granted` termina con `.*` e `required` inizia con quel prefisso
   (es. `admin.users.*` copre `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Il matcher si trova in
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
lo applica a un insieme di permessi concessi (restituisce true quando almeno una voce concessa
copre `required`). `@Auth({ permissions })` richiede **tutti** i
permessi elencati, ciascuno risolto tramite questo matcher.

## Scope {#scopes}

Due scope sono inclusi di serie; entrambi condividono il matcher, la
struttura del registro e il meccanismo di override — differiscono soltanto per
il punto in cui viene memorizzata l'autorizzazione.

| Scope       | Archiviazione                                  | Decoratore                        |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Il decoratore per lo scope org accetta un `OrgIdResolver` in modo che un singolo
permesso si applichi a una specifica organizzazione estratta dagli
argomenti della chiamata:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validazione {#validation}

Ogni chiave di permesso referenziata nella definizione di un ruolo viene
validata rispetto al registro al momento della scrittura:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` rifiutano l'intera mutazione in presenza di qualsiasi
chiave sconosciuta — il registro è la fonte di verità e gli errori di battitura
non raggiungono mai il livello di persistenza.

## Vedi anche {#see-also}

- [Override per singolo utente](./overrides.md) — concessioni aggiuntive su un
  singolo utente senza doverne promuovere il ruolo.
- [Condizioni ABAC](./abac-conditions.md) — gate non basati sui permessi
  (finestra temporale, MFA, IP).
- [Modello mentale](./mental-model.md) — come si compongono i livelli.
