---
id: "it/auth/access-policy"
slug: "/it/docs/auth/access-policy"
title: "Policy di accesso condivisa"
description: "Ruoli e permessi compatti e portabili condivisi tra issuer, server e interfacce."
locale: "it"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Policy di accesso condivisa {#shared-access-policy}

`@omnitron-dev/access` è il core di policy implementato senza dipendenze. Viene eseguito
in browser, server e worker. Usa il tuo vocabolario di ruoli e catalogo di permessi,
oppure importa il preset opzionale della piattaforma. Autenticazione, persistenza,
proprietà delle risorse e infrastruttura restano scelte separate.

Installalo dal [registro dei pacchetti Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Scegli esattamente ciò che ti serve {#choose-exactly-what-you-need}

| Entry point | Contenuto |
| --- | --- |
| `@omnitron-dev/access` | Factory per i ruoli e primitive per i permessi |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Matching, controlli compilati, helper per il catalogo e tipi |
| `@omnitron-dev/access/platform` | Preset opzionale `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Facade di compatibilità per il core e il preset della piattaforma |

Il pacchetto distribuisce moduli ESM e dichiarazioni con `sideEffects: false`. Non importa
moduli built-in di Node, librerie JWT, container Titan, React o client di rete. Sia
gli import mirati sia gli import nominali dalla root supportano il tree shaking. L'importazione
degli helper dei permessi non costruisce la gerarchia della piattaforma.

## Definisci una policy per i ruoli {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Rango ed ereditarietà rispondono a domande diverse. `level` ordina visibilità,
moderazione e assegnazione. `inherits` aggiunge esplicitamente capacità. Un revisore
ha un rango più alto rispetto a un autore ma non eredita la paternità dei contenuti.
Ruoli di ricerca e cliente di pari rango possono restare indipendenti. L'ereditarietà
deve essere aciclica; parent sconosciuti, ranghi non validi e definizioni vuote falliscono
in fase di costruzione.

Le definizioni vengono copiate e le espansioni sono precalcolate. Gli array restituiti
non possono mutare la policy. Applicazioni indipendenti possono riutilizzare nomi di ruoli
senza configurazione globale o stato condiviso.

| Operazione | Contratto |
| --- | --- |
| `rolePriority(role)` | Rango noto; `-1` se sconosciuto, null o undefined |
| `effectiveLevel(roles)` | Rango riconosciuto più alto; `-1` quando non ne esiste alcuno |
| `canSeeRole(actorRoles, targetRole)` | Target noto di rango pari o inferiore a quello dell'attore |
| `canModerateRole(actorRoles, targetRole)` | Target noto di rango strettamente inferiore a quello dell'attore |
| `visibleRolesFor(actorRoles, candidates)` | Filtra i candidati in base alla visibilità |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidati noti e assegnabili entro il rango; esclude il ruolo corrente fornito |
| `expandRoles(role)` / `expandRoleSet(roles)` | Espansione dell'ereditarietà stabile e deduplicata |
| `priorities` | Tabella di lookup congelata e priva di prototipo per adapter come la generazione SQL |

I ruoli sconosciuti non diventano mai target di visibilità, moderazione o assegnazione.
L'espansione preserva i claim sconosciuti per le applicazioni con ruoli indipendenti;
preservare una stringa non ne stabilisce l'autorità. Autentica il principal
prima di invocare la policy e valida i grant persistenti rispetto al tuo catalogo.

## Condividi un catalogo dei permessi {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` preserva il vocabolario di scope di un'applicazione.
`domain`, `category`, `label`, `description` e `risk` supportano le interfacce
amministrative; non modificano il matching. Limita il catalogo allo scope
pertinente prima di validare un nuovo grant. `*` è accettato dal validatore, quindi
applica separatamente il controllo su chi può delegarlo.

## Seleziona esplicitamente la semantica di matching {#select-matching-semantics-explicitly}

| Grant → richiesto | `explicit` | `hierarchical` (predefinito) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilità di trasporto | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → qualsiasi chiave | true | true |

I punti definiscono la gerarchia; i due punti sono caratteri letterali. Non esiste un linguaggio
generale di glob o regex. Solo un `*` completo e il suffisso `.*` hanno significato di wildcard.
Preferisci chiavi concrete non vuote e validate nel catalogo dell'applicazione.

`permissionGrants` confronta un singolo grant. `hasPermission` scorre una lista alla ricerca
di una chiave richiesta. `createPermissionChecker` acquisisce uno snapshot dei grant una sola volta,
usa una ricerca esatta tramite Set ed esplora i confini delimitati dai punti della chiave richiesta.
I controlli ripetuti non scansionano quindi ogni grant. Ricostruisci il checker dopo aver modificato
il principal o i grant; non mantenere un checker globale tra una richiesta e l'altra.

`hasAllPermissions` e `hasAnyPermission` compilano una sola volta per chiamata. Requisiti vuoti
soddisfano la condizione all-of e falliscono la condizione any-of. `resolvePermissions` restituisce
le chiavi effettive riconosciute nell'ordine del catalogo. `expandWildcards` è un helper di compatibilità:
espande le wildcard ma mantiene letteralmente i grant concreti, inclusi quelli non registrati.

## Componi autenticazione ed enforcement {#compose-authentication-and-enforcement}

- Con sessioni opache, carica l'account e i grant dal tuo adapter di sessione,
  quindi valuta la policy pura. JWT e Titan Auth non sono necessari.
- Con il [preset shared-session](../titan/modules/shared-session.md), passa
  `roleExpander: rolePolicy.expandRoleSet`. Usa la stessa definizione durante l'emissione
  e la verifica dei token. Mantieni issuer, namespace della sessione e policy di revoca
  nell'adapter di autenticazione.
- Con il gate `@Auth` di Netron, il matching dei permessi rimane **esplicito**. I relativi
  helper esistenti ora delegano a questo core senza modificare quel contratto di trasporto.
- In una UI, usa lo stesso catalogo e lo stesso matcher per decidere quali azioni mostrare.
  Ogni mutazione richiede comunque una decisione lato server rispetto all'autorità corrente.

Prima di assegnare un ruolo, verifica che l'attore possa moderare il ruolo corrente
del target, valida il ruolo richiesto rispetto alle opzioni consentite e applica
le regole di self-edit e di tenant. Le sole opzioni di un menu a discesa non costituiscono
un gate di accesso. Per il filtraggio SQL, rifiuta i ranghi target sconosciuti prima di confrontare i livelli: `-1 <= 3`
da solo esporrebbe erroneamente i ruoli sconosciuti. In caso di fallimento della lookup della policy, nega
l'accesso; una lista di esclusione vuota equivale a un grant senza restrizioni.

Le identità di servizio sono separate dal rango dei ruoli umani. Un claim chiamato
`service_role` non autentica di per sé una macchina né aggira la policy sulle risorse.
Solo un confine di autenticazione attendibile può stabilire tale identità.

## Valuta i vincoli della policy di sessione {#evaluate-session-policy}

Usa `@omnitron-dev/access/session-policy` per applicare vincoli indipendenti
dal trasporto e dallo storage su una sessione già autenticata:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` applica il comportamento fail-closed su chiavi sconosciute, durate non valide,
finestre temporali malformate (fino a 64 finestre, nomi di fuso orario IANA validi) o
timestamp `createdAt` nel futuro (verificati ogniqualvolta `maxSessionDuration` è impostato). Le finestre notturne (`startHour > endHour`) si estendono
da `startHour` di ciascun giorno elencato fino a `endHour` del giorno successivo in quel
fuso orario della finestra. Passare `null` consente esplicitamente la sessione senza vincoli
aggiuntivi.

## Preset opzionale della piattaforma e migrazione {#optional-platform-preset-and-migration}

Il preset esporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` ed `expandRoleSet`.

I suoi ranghi sono `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security eredita solo user; admin combina moderazione e
security. Il claim ritirato `boss` si espande a `user` per compatibilità, ma non ha
rango né assegnabilità indipendenti. I claim sconosciuti attraversano l'espansione
senza diventare ruoli di piattaforma assegnabili.

Gli import esistenti da `titan-auth/access` restano supportati. Le nuove policy condivise
tra UI e server dovrebbero importare direttamente `access/permissions` e `access/roles`
oppure `access/platform`. Il rafforzamento significativo è che i ruoli target sconosciuti
vengono rifiutati. I ruoli di piattaforma validi esistenti e i pattern di permessi mantengono
il loro comportamento. Durante la migrazione, mantieni intenzionalmente distinti la modalità esplicita
di Netron e quella gerarchica dell'applicazione.

## Verifica e budget di build {#verification-and-build-budget}

Esegui `pnpm --filter @omnitron-dev/access test` e
`pnpm --filter @omnitron-dev/access check:bundle` nel workspace sorgente.
Il controllo del bundle compila ESM per browser, rifiuta moduli runtime esterni e
preset di ruoli indesiderati, e impone un budget di 8 KiB minificati per ogni entry testata.
Con esbuild 0.28.2, la fixture del permission-checker è 328 byte minificati / 242
byte gzip; la fixture della role-factory è 1.651 / 797 byte. Si tratta di fixture
isolate, non di dimensioni di bundle applicativi o misure di latenza.

La suite di regressione copre gerarchie indipendenti, cicli, nomi con forma
di prototipo, ruoli sconosciuti, snapshot immutabili e concordanza esaustiva tra
il matching compilato e quello su singolo grant in entrambe le modalità. I test dei consumer devono inoltre
coprire la proprietà dei tenant, la revoca di token/sessioni e l'enforcement sul database.
