---
sidebar_position: 2
id: "it/auth/overrides"
slug: "/it/docs/auth/overrides"
title: "Override per utente"
description: "Proposta di progettazione per concedere o negare un singolo permesso in aggiunta ai permessi predefiniti dei ruoli."
locale: "it"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Override per utente {#per-user-overrides}

:::caution{title="RFC di progettazione"}
Gli override dei permessi per utente al di sopra dei valori predefiniti del ruolo fanno parte dello stack di autorizzazione pianificato. Attualmente Omnitron memorizza solo `(user, role)`; la tabella degli override e le regole di unione seguenti rappresentano il design di destinazione.
:::

L'**insieme dei permessi effettivi** di un utente è l'unione di:

1. I permessi predefiniti di ogni ruolo che ricopre, E
2. Eventuali **permessi personalizzati** concessi direttamente all'utente.

Il livello di override è strettamente additivo — gli override possono solo
AGGIUNGERE; per rimuovere un permesso derivato da un ruolo, modifica il ruolo
dell'utente anziché negare una singola voce. Questo mantiene il percorso
di "risoluzione" come una singola unione di insiemi, senza semantiche di
sottrazione impreviste.

## Perché esistono gli override {#why-overrides-exist}

Senza gli override, l'unico modo per concedere a un moderatore una
singola funzionalità aggiuntiva — ad esempio `admin.security.alerts` —
sarebbe promuoverlo al livello `security`, che include l'intero set
`admin.security.*`. Gli override esprimono l'intento più circoscritto
senza effetti collaterali.

## Due ambiti, stessa struttura {#two-scopes-identical-shape}

| Ambito         | Colonna di archiviazione                | Servizio                    |
|----------------|-----------------------------------------|-----------------------------|
| Piattaforma    | `users.customPermissions: string[]`     | `UserPermissionService`     |
| Organizzazione | `employees.customPermissions: string[]` | `EmployeePermissionService` |

Ogni servizio espone le stesse tre operazioni:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Ogni mutazione esegue tre operazioni in modo atomico:

1. **Valida** la chiave del permesso rispetto al registro canonico
   (`isValidPlatformPermission` / `isValidOrgPermission`). Gli errori di
   battitura vengono rifiutati.
2. **Scrive una riga nell'audit log** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Incrementa la versione dei permessi del destinatario** in modo che ogni
   access token attivo in suo possesso diventi obsoleto alla richiesta
   successiva e il flusso di refresh ne generi uno nuovo con l'insieme aggiornato.

## Risoluzione {#resolution}

`auth.service.signin` / `refresh` legge sia l'insieme derivato dal
ruolo sia gli override e inserisce l'unione nel JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

La stessa struttura si applica nell'ambito dell'organizzazione tramite
`DynamicPolicyService.loadPermissions`.

## Propagazione in tempo reale {#live-propagation}

Una concessione o una revoca attiva `AuthService.bumpPermissionVersion(userId)`,
che incrementa il contatore `omni:perm-v:{userId}` in Redis.
A ogni chiamata autenticata, il wrapper di invocazione
([Bridge RLS → applicazione di permVer](./rls-bridge.md)) confronta
il claim `pv` del JWT con il contatore attivo:

- Uguali → la richiesta procede.
- Snapshot del token precedente → `PERMISSION_VERSION_STALE` (401).
  Il flusso refresh-token del client genera un nuovo JWT con l'insieme
  aggiornato; la richiesta originale viene ritentata automaticamente.
  Nessun nuovo accesso richiesto.

La finestra di propagazione è limitata a un singolo round-trip RPC.

## Superficie RPC di amministrazione {#admin-rpc-surface}

Gli endpoint lato piattaforma risiedono su `UsersService` e sono
protetti da `admin.users.permissions` (dichiarato `critical` nel
registro — un ruolo `admin` generico NON lo riceve per impostazione
predefinita, l'operatore lo concede esplicitamente):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Gli endpoint lato organizzazione risiedono su `Organizations` e utilizzano
lo stesso permesso `org.roles.assign` usato dall'assegnazione dei ruoli
(gli override per dipendente appartengono alla stessa superficie di autorità
dell'assegnazione dei ruoli all'interno di un'organizzazione):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — registro, grammatica, matcher.
- [Bridge RLS](./rls-bridge.md) — contatore permVer + wrapper di
  invocazione.
- [Audit trail](./audit-trail.md) — cosa scrive ogni mutazione.
