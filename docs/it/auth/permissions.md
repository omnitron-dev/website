---
sidebar_position: 1
id: "it/auth/permissions"
slug: "/it/docs/auth/permissions"
title: "Permessi"
description: "Scopri come avviene la corrispondenza dei pattern di permessi nel core di accesso condiviso e dove un'applicazione deve applicarne il risultato."
locale: "it"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Permessi {#permissions}

La corrispondenza dei permessi è implementata nel [core di accesso condiviso](./access-policy.md).
`@Auth({ permissions })` di Netron utilizza la corrispondenza **esplicita**. Le policy dell'applicazione
possono scegliere la corrispondenza **gerarchica**, che è l'impostazione predefinita di `access/permissions`.
Gli esempi in questa pagina descrivono i gate di trasporto e i cataloghi applicativi;
i ruoli operatore del supervisor restano una policy separata.

## Grammatica {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Esempi                                    | Note                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Dominio di primo livello                      |
| `resource`  | `users`, `shops`, `employees`             | Entità all'interno dello scope                |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo sulla risorsa                           |
| `sub`       | `own`, `assigned`                         | Raffinamento opzionale (es. `posts.edit.own`) |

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

L'assegnazione di una wildcard autorizza ogni chiave che corrisponde al prefisso.

| Concesso             | Autorizza                                                           |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Ogni permesso in ogni scope (riservato al ruolo owner)              |
| `admin.*`            | Ogni chiave che inizia con `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                            |

Il suffisso `.*` è la forma wildcard esplicita (e unica): la voce
concessa deve terminare con `.*` affinché venga applicata l'espansione del prefisso. Un
prefisso semplice senza asterisco (`admin.users`) in **modalità esplicita** autorizza **solo**
la chiave esatta `admin.users` — non concede implicitamente le
chiavi sottostanti. Specifica sempre `.*` quando intendi "tutto ciò che è sotto
questo prefisso".

## Composizione {#composition}

Un metodo che elenca due permessi in `@Auth({permissions})`
richiede *entrambi* per impostazione predefinita:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Per la semantica *almeno uno*, registra `BuiltInPolicies.requireAnyPermission`
su `PolicyEngine` e fai riferimento a essa tramite il nome generato. Il
campo `policies` di `@Auth` accetta **stringhe di nomi** di policy (oppure un'espressione
`{ all } / { any }` / `and|or|not` basata su di esse), mai
oggetti policy inline:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Consulta [Condizioni ABAC](./abac-conditions.md) per una composizione
più avanzata (and / or / not, fascia oraria, gate MFA).

## Matcher {#matcher}

`permissionMatches(granted, required)` restituisce true quando:

1. `granted === '*'` (wildcard completa)
2. `granted === required` (corrispondenza esatta)
3. `granted` termina con `.*` e `required` inizia con il prefisso
   (es. `admin.users.*` copre `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Il matcher risiede in
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
lo applica su un insieme di permessi concessi (true quando almeno una voce concessa
copre `required`). `@Auth({ permissions })` richiede **tutti** i
permessi elencati, ciascuno risolto tramite questo matcher.

## Scope {#scopes}

:::caution{title="Pattern gestito dall'applicazione"}
`@omnitron-dev/access` e `@omnitron-dev/titan` forniscono il matcher dei permessi
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) e il gate
`@Auth({ permissions, policies })` di Netron. I decoratori specifici per scope
(`@RequirePlatformPermission`, `@RequireOrgPermission`), le tabelle dei ruoli e le
costanti di catalogo (`PLATFORM_PERMISSIONS`) sono **pattern a livello applicativo**
che definisci sopra queste primitive — non sono export predefiniti.
:::

Un'architettura multi-tenant comune definisce due scope applicativi che condividono lo
stesso matcher, la stessa struttura del registro e lo stesso meccanismo di override, differenziandosi solo per il luogo
in cui ciascuna concessione viene archiviata:

| Scope       | Archiviazione applicativa tipica                    | Esempio di decoratore personalizzato |
|-------------|-----------------------------------------------------|--------------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`      |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`         |

Quando implementi un decoratore con scope organizzativo nella tua applicazione, fagli accettare
un `OrgIdResolver` in modo che una singola chiave di permesso sia limitata a un'organizzazione estratta
dagli argomenti della chiamata:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validazione {#validation}

Valida ogni chiave di permesso referenziata in una mutazione di ruolo dell'applicazione
rispetto al catalogo della tua applicazione usando `isValidPermissionKey` da
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Rifiuta l'intera mutazione di creazione o aggiornamento del ruolo nel tuo servizio
applicativo in presenza di qualsiasi chiave sconosciuta — il catalogo è la fonte di verità affinché eventuali refusi non
raggiungano mai la persistenza.

## Vedi anche {#see-also}

- [Override per utente](./overrides.md) — concessioni aggiuntive per un
  singolo utente senza dover modificare il suo ruolo.
- [Condizioni ABAC](./abac-conditions.md) — gate non basati sui permessi
  (finestra temporale, MFA, IP).
- [Modello mentale](./mental-model.md) — come si compongono i livelli.
