---
id: "it/auth/access-policy"
slug: "/it/docs/auth/access-policy"
title: "Policy di accesso condivisa"
description: "Ruoli e permessi compatti e portabili condivisi tra emittenti, server e interfacce."
locale: "it"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Policy di accesso condivisa {#shared-access-policy}

`@omnitron-dev/access` è il core delle policy già implementato e privo di dipendenze.
Funziona su browser, server e worker. Utilizza il tuo vocabolario di ruoli e il
tuo catalogo di permessi, oppure importa il preset opzionale della piattaforma.
Autenticazione, persistenza, proprietà delle risorse e infrastruttura restano scelte separate.

Installalo dal [registro dei pacchetti di Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Scegliere esattamente ciò che serve {#choose-exactly-what-you-need}

| Entry point | Include |
| --- | --- |
| `@omnitron-dev/access` | Factory dei ruoli e primitive dei permessi |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Corrispondenza, controlli compilati, helper per il catalogo e tipi |
| `@omnitron-dev/access/platform` | Preset opzionale `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Facade di compatibilità per il core e il preset della piattaforma |

Il pacchetto distribuisce moduli ESM e dichiarazioni con `sideEffects: false`. Non importa
built-in di Node, librerie JWT, il container Titan, React o client di rete. Sia gli
import mirati sia gli import nominati dalla root supportano il tree shaking. L'importazione
degli helper per i permessi non costruisce la gerarchia della piattaforma.

## Definire una policy dei ruoli {#define-a-role-policy}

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
moderazione e assegnazione. `inherits` aggiunge esplicitamente le capacità. Un revisore
ha un rango superiore a un autore, ma non eredita l'autorialità. Ruoli di pari rango
come `research` e `customer` possono restare indipendenti. L'ereditarietà deve essere aciclica;
genitori sconosciuti, ranghi non validi e definizioni vuote falliscono durante la costruzione.

Le definizioni vengono copiate e le espansioni sono precalcolate. Gli array restituiti non
possono mutare la policy. Applicazioni indipendenti possono riutilizzare i nomi dei ruoli senza
configurazione globale o stato condiviso.

| Operazione | Contratto |
| --- | --- |
| `rolePriority(role)` | Rango noto; `-1` per sconosciuto, null o undefined |
| `effectiveLevel(roles)` | Rango riconosciuto più alto; `-1` quando non ne esiste alcuno |
| `canSeeRole(actorRoles, targetRole)` | Target noto di rango pari o inferiore a quello dell'attore |
| `canModerateRole(actorRoles, targetRole)` | Target noto di rango strettamente inferiore a quello dell'attore |
| `visibleRolesFor(actorRoles, candidates)` | Filtra i candidati in base alla visibilità |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidati noti e assegnabili entro il rango; esclude il ruolo corrente fornito |
| `expandRoles(role)` / `expandRoleSet(roles)` | Espansione dell'ereditarietà stabile e deduplicata |
| `priorities` | Lookup congelato e privo di prototipo per adapter come la generazione SQL |

I ruoli sconosciuti non diventano mai target di visibilità, moderazione o assegnazione.
L'espansione conserva i claim sconosciuti per le applicazioni con ruoli indipendenti;
conservare una stringa non ne stabilisce l'autorità. Autentica il principal
prima di invocare la policy e valida le concessioni persistite rispetto al tuo catalogo.

## Condividere un catalogo dei permessi {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` conserva il vocabolario degli scope di un'applicazione.
`domain`, `category`, `label`, `description` e `risk` supportano le interfacce
amministrative; non modificano la corrispondenza. Restringi il catalogo allo scope
pertinente prima di validare una nuova concessione. `*` è accettato dal validatore, quindi
applica separatamente le regole su chi può delegarlo.

## Selezionare esplicitamente la semantica di corrispondenza {#select-matching-semantics-explicitly}

| Concessione → richiesto | `explicit` | `hierarchical` (predefinito) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilità di trasporto | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → qualsiasi chiave | true | true |

I punti definiscono la gerarchia; i due punti sono caratteri letterali. Non esiste alcun linguaggio
generico di glob o regex. Solo un `*` completo e il suffisso `.*` hanno significato di wildcard.
Preferisci chiavi concrete validate e non vuote nel catalogo di un'applicazione.

`permissionGrants` confronta una singola concessione. `hasPermission` scansiona un elenco per
una chiave richiesta. `createPermissionChecker` acquisisce uno snapshot delle concessioni una sola volta,
usa una ricerca esatta tramite Set ed esplora i confini delimitati dai punti della chiave richiesta.
I controlli ripetuti quindi non scansionano ogni concessione. Ricostruisci il checker dopo aver
modificato il principal o le concessioni; non mantenere un checker globale tra una richiesta e l'altra.

`hasAllPermissions` e `hasAnyPermission` compilano una volta per chiamata. Requisiti vuoti
soddisfano all-of e falliscono any-of. `resolvePermissions` restituisce le chiavi effettive riconosciute
nell'ordine del catalogo. `expandWildcards` è un helper di compatibilità: espande i wildcard
ma mantiene testualmente le concessioni concrete, incluse quelle non registrate.

## Comporre autenticazione e applicazione delle policy {#compose-authentication-and-enforcement}

- Con le sessioni opache, carica l'account e le concessioni dal tuo session adapter,
  poi valuta la policy pura. JWT e Titan Auth non sono necessari.
- Con il [preset shared-session](../titan/modules/shared-session.md), passa
  `roleExpander: rolePolicy.expandRoleSet`. Usa la stessa definizione durante l'emissione
  e la verifica dei token. Mantieni emittente, namespace della sessione e policy di revoca
  nell'adapter di autenticazione.
- Con il gate `@Auth` di Netron, la corrispondenza dei permessi rimane **esplicita**. I suoi
  helper esistenti ora delegano a questo core senza modificare tale contratto di trasporto.
- In una UI, usa lo stesso catalogo e lo stesso matcher per decidere quali azioni mostrare.
  Ogni mutazione richiede comunque una decisione lato server rispetto all'autorità corrente.

Prima di assegnare un ruolo, verifica che l'attore possa moderare il ruolo corrente
del target, valida il ruolo richiesto rispetto alle scelte consentite e applica le regole
di auto-modifica e di tenant. Le scelte di un menu a discesa da sole non costituiscono un controllo d'accesso.
Per il filtraggio SQL, rifiuta i ranghi target sconosciuti prima di confrontare i livelli: `-1 <= 3`
da solo esporrebbe erroneamente i ruoli sconosciuti. In caso di errore durante il lookup della policy,
nega l'accesso; un elenco di esclusioni vuoto equivale a una concessione senza restrizioni.

Le identità di servizio sono separate dal rango dei ruoli umani. Un claim denominato
`service_role` non autentica di per sé una macchina né aggira la policy sulle risorse.
Solo un confine di autenticazione attendibile può stabilire tale identità.

## Valutare i vincoli della policy di sessione {#evaluate-session-policy}

Usa `@omnitron-dev/access/session-policy` per applicare vincoli indipendenti dal trasporto e
dallo storage su una sessione già autenticata:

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

`evaluateSessionPolicy` applica il principio fail-closed in presenza di chiavi sconosciute, durate
non valide, finestre temporali malformate (fino a 64 finestre, nomi di fuso orario IANA validi) o
timestamp `createdAt` futuri. Le finestre notturne (`startHour > endHour`) si estendono
da `startHour` di ciascun giorno elencato fino a `endHour` del giorno successivo nel fuso
orario di tale finestra. Passare `null` consente esplicitamente la sessione senza vincoli aggiuntivi.

## Preset opzionale della piattaforma e migrazione {#optional-platform-preset-and-migration}

Il preset esporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` e `expandRoleSet`.

I suoi ranghi sono `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. `security` eredita solo `user`; `admin` combina moderazione e
sicurezza. Il claim dismesso `boss` si espande in `user` per compatibilità, ma non ha
rango né assegnabilità indipendenti. I claim sconosciuti attraversano l'espansione
senza diventare ruoli della piattaforma assegnabili.

Gli import `titan-auth/access` esistenti restano supportati. Le nuove policy condivise tra
UI e server dovrebbero importare direttamente `access/permissions` e `access/roles` oppure
`access/platform`. L'irrigidimento significativo è che i ruoli target sconosciuti vengono
rifiutati. I ruoli della piattaforma validi esistenti e i pattern di permessi mantengono
il proprio comportamento. Mantieni intenzionali la modalità esplicita di Netron e la modalità
gerarchica dell'applicazione durante la migrazione.

## Verifica e budget di build {#verification-and-build-budget}

Esegui `pnpm --filter @omnitron-dev/access test` e
`pnpm --filter @omnitron-dev/access check:bundle` nel workspace sorgente.
Il controllo del bundle compila ESM per il browser, rifiuta moduli runtime esterni e
preset di ruoli indesiderati, e impone un budget di 8 KiB minificati per ogni entry point testato.
Con esbuild 0.28.2, la fixture del permission-checker è di 328 byte minificati / 242
byte gzip; la fixture della factory dei ruoli è di 1.651 / 797 byte. Queste sono fixture
isolate, non dimensioni di bundle applicativi o misurazioni di latenza.

La suite di regressione copre gerarchie indipendenti, cicli, nomi a forma di prototipo,
ruoli sconosciuti, snapshot immutabili e concordanza esaustiva tra
corrispondenza compilata e su singola concessione in entrambe le modalità. I test dei consumer devono
inoltre coprire la proprietà del tenant, la revoca di token/sessioni e l'applicazione a livello di database.
