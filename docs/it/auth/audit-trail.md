---
sidebar_position: 5
id: "it/auth/audit-trail"
slug: "/it/docs/auth/audit-trail"
title: "Registro di audit"
description: "Proposta di progettazione per registrare chi ha autorizzato un'azione dell'applicazione e come ricondurla a una voce di audit."
locale: "it"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Registro di audit {#audit-trail}

:::caution{title="RFC di progettazione"}
La disciplina strutturata `audit_logs` + attore-da-JWT descritta qui fa parte dello stack di autenticazione pianificato. L'attuale Omnitron emette l'attività dell'operatore solo nel log del daemon; la tabella di audit tipizzata e gli helper riportati di seguito sono progettazioni di riferimento.
:::

Ogni mutazione rilevante per l'autorizzazione finisce nella tabella
`audit_logs` della piattaforma. Il registro è il substrato di
tracciabilità della piattaforma: senza di esso, la ricostruzione
post-incidente è impossibile su una piattaforma chiusa e anonima.

## Struttura {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Due invarianti che la piattaforma protegge meccanicamente:

1. **`actorId` viene sempre prelevato dal JWT verificato**
   (helper `actorId()` in `@yourorg/auth-utils`). Non viene MAI
   letto da un DTO di richiesta. Questo elimina la classe di bug
   di spoofing dell'attore (falsificare il DTO per far apparire il
   nome di qualcun altro sulla propria azione).
2. **La tabella `audit_logs` appartiene al livello STRICT RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Una query raw `sql\`SELECT …\`` senza un contesto autenticato
   si rifiuta di restituire righe: gli unici writer legittimi sono
   i percorsi di codice del livello di servizio in esecuzione con
   un JWT reale o l'escape hatch `'system'` (migrazioni, worker).

## Cosa viene registrato {#what-gets-logged}

| Superficie | Prefisso dell'azione |
|-----------------------------------------------|------------------------------------------|
| Sospensione / ban / cambio di ruolo utente | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD dei ruoli (piattaforma) | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Override dei permessi di piattaforma per singolo utente | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Override dei permessi di organizzazione per singolo dipendente | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Trasferimento forzato della proprietà dell'organizzazione (ripristino admin) | `admin.org.ownership.forceTransferred` |
| Ciclo di vita dell'organizzazione (approva / sospendi / banna / verifica) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Moderazione dei negozi | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Controversie | `dispute.moderatorAssigned`, `dispute.resolved` |
| Autenticazione (azioni privilegiate su un utente) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Ogni metodo RPC lato admin che muta una risorsa privilegiata
scrive direttamente tramite `AuditLogRepository.log()` oppure
delega a un servizio che lo fa (i servizi per singolo permesso
in [Override per singolo utente](./overrides.md) costituiscono
il modello canonico).

## Invariante di ripristino e acquisizione dell'attore {#recovery--actor-capture-invariant}

La superficie di ripristino admin
(`OrganizationsService.forceTransferOwnership`) richiede che
l'operatore fornisca un `reason` (minimo 8 caratteri) e lo
acquisisce nel registro di audit insieme all'ID
dell'amministratore che esegue il ripristino:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Lo stesso pattern si applica ad altre azioni di tipo ripristino;
il motivo è imposto a livello di schema RPC-zod in modo che
non diventi mai facoltativo per convenzione.

## Superficie di lettura {#read-surface}

La UI di amministrazione legge tramite il servizio RPC `Audit`:

- `/admin/audit` — feed globale, filtrabile per `action`,
  `targetType`, `targetId`, intervallo di date.
- Schede di audit per singolo utente / singola organizzazione —
  stessa query, con ambito limitato all'entità.

Il percorso di lettura stesso è vincolato a `admin.audit.view`
e doppiamente protetto dalla policy STRICT RLS su `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

In `@kysera/rls`, `deny(op, condition)` blocca quando la condizione
è vera; se invocato senza condizione, nega **sempre**. Combinato
con `skipFor: ['system']`, le operazioni di scrittura vengono
rifiutate per ogni ruolo eccetto `'system'`, pertanto le voci di
audit possono essere scritte solo tramite il percorso autorizzato
del livello di servizio, mai tramite una INSERT raw inviata dal
client.

## Oscuramento {#redaction}

I blob `details` a formato libero vengono scritti così come sono. Due regole:

1. **Non includere mai password, segreti o token.** Il formato
   convenzionale è `{ field: 'password', changed: true }` —
   registra che il campo è cambiato, non il suo valore.
2. **Per i campi di testo a formato libero** (ad esempio `reason`),
   il valore rimane esattamente come lo ha digitato l'operatore.
   Il registro di audit è interno agli amministratori della
   piattaforma.

Una passata di oscuramento sulle voci storiche è un job batch
separato — consulta la checklist di sicurezza per la procedura.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — `admin.audit.view` e il
  registro in cui risiede.
- [Bridge RLS](./rls-bridge.md) — garanzie del livello STRICT su
  `audit_logs`.
- [Modello mentale](./mental-model.md) — come l'audit collega i
  quattro livelli.
