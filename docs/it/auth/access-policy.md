---
id: "it/auth/access-policy"
slug: "/it/docs/auth/access-policy"
title: "Policy di accesso condivisa"
description: "Ruoli e permessi compatti e portabili condivisi tra issuer, server e interfacce."
locale: "it"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Policy di accesso condivisa {#shared-access-policy}

`@omnitron-dev/access` è il core di policy implementato e privo di dipendenze. Funziona
in browser, server e worker. Utilizza il tuo vocabolario di ruoli e catalogo dei permessi,
oppure importa il preset opzionale della piattaforma. Autenticazione, persistenza,
titolarità delle risorse e infrastruttura restano scelte separate.

Questa guida fa riferimento al workspace sorgente corrente. Per una release su registry che
include il pacchetto, installalo normalmente:

```bash
pnpm add @omnitron-dev/access
```

Prima di tale release, compilalo e impacchettalo dal workspace del framework, quindi aggiungi
l'archivio risultante alla tua applicazione ed esegui il commit del relativo lockfile:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Per un checkout riproducibile, copia l'archivio nella directory `vendor/`
dell'applicazione e usa una dipendenza relativa `file:vendor/...tgz`. Il workspace del
framework e la versione installata dal registry possono differire; verifica gli
`exports` del pacchetto installato prima di adottare un nuovo entry point.

## Scegli esattamente ciò che ti serve {#choose-exactly-what-you-need}

| Entry point | Contenuto |
| --- | --- |
| `@omnitron-dev/access` | Factory dei ruoli e primitive per i permessi |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Matching, verifiche compilate, helper per il catalogo e tipi |
| `@omnitron-dev/access/platform` | Preset opzionale `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Facade di compatibilità per il core e il preset della piattaforma |

Il pacchetto distribuisce ESM e dichiarazioni con `sideEffects: false`. Non importa alcun
built-in di Node, libreria JWT, container Titan, React o client di rete. Sia gli import
mirati che un import con nome dalla root supportano il tree shaking. L'importazione degli
helper dei permessi non costruisce la gerarchia della piattaforma.

## Definisci una policy dei ruoli {#define-a-role-policy}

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
ha un rango più alto di un autore, ma non ne eredita la paternità. I ruoli di ricerca e
cliente di pari rango possono restare indipendenti. L'ereditarietà deve essere aciclica;
genitori sconosciuti, ranghi non validi e definizioni vuote falliscono in fase di costruzione.

Le definizioni vengono copiate e le espansioni sono precalcolate. Gli array restituiti non
possono mutare la policy. Applicazioni indipendenti possono riutilizzare i nomi dei ruoli
senza configurazione globale né stato condiviso.

| Operazione | Contratto |
| --- | --- |
| `rolePriority(role)` | Rango noto; `-1` se sconosciuto, null o undefined |
| `effectiveLevel(roles)` | Rango riconosciuto più alto; `-1` se non ne esiste alcuno |
| `canSeeRole(actorRoles, targetRole)` | Target noto con rango pari o inferiore a quello dell'attore |
| `canModerateRole(actorRoles, targetRole)` | Target noto con rango strettamente inferiore a quello dell'attore |
| `visibleRolesFor(actorRoles, candidates)` | Filtra i candidati in base alla visibilità |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidati noti e assegnabili entro il rango; esclude il ruolo corrente fornito |
| `expandRoles(role)` / `expandRoleSet(roles)` | Espansione dell'ereditarietà stabile e deduplicata |
| `priorities` | Lookup immutabile e privo di prototipo per adapter come la generazione SQL |

I ruoli sconosciuti non diventano mai target di visibilità, moderazione o assegnazione.
L'espansione preserva i claim sconosciuti per applicazioni con ruoli indipendenti;
preservare una stringa non ne stabilisce l'autorità. Autentica il principal
prima di invocare la policy e valida i grant persistiti rispetto al tuo catalogo.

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

`PermissionDefinition<Scope>` preserva il vocabolario degli scope di un'applicazione.
`domain`, `category`, `label`, `description` e `risk` supportano le interfacce
amministrative; non modificano il matching. Limita il catalogo allo scope pertinente
prima di validare un nuovo grant. `*` è accettato dal validatore, quindi controlla
separatamente chi può delegarlo.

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

I punti definiscono la gerarchia; i due punti sono caratteri letterali. Non esiste alcun
linguaggio generico di glob o regex. Solo un `*` completo e un suffisso `.*` hanno
significato di wildcard. Preferisci chiavi concrete validate e non vuote nel catalogo di
un'applicazione.

`permissionGrants` confronta un singolo grant. `hasPermission` scansiona una lista per una
chiave richiesta. `createPermissionChecker` acquisisce uno snapshot dei grant una sola volta,
usa un lookup esatto su Set e verifica i confini delimitati dai punti della chiave richiesta.
Le verifiche ripetute non scansionano quindi ogni grant. Ricostruisci il checker dopo aver
modificato il principal o i grant; non mantenere un checker globale tra le richieste.

`hasAllPermissions` e `hasAnyPermission` compilano una volta per chiamata. Requisiti vuoti
soddisfano all-of e falliscono any-of. `resolvePermissions` restituisce le chiavi effettive
riconosciute nell'ordine del catalogo. `expandWildcards` è un helper di compatibilità:
espande le wildcard ma mantiene invariati i grant concreti, inclusi quelli non registrati.

## Componi autenticazione ed enforcement {#compose-authentication-and-enforcement}

- Con sessioni opache, carica l'account e i grant dal tuo adapter di sessione,
  quindi valuta la policy pura. JWT e Titan Auth non sono necessari.
- Con il [preset shared-session](../titan/modules/shared-session.md), passa
  `roleExpander: rolePolicy.expandRoleSet`. Usa la stessa definizione durante l'emissione
  e la verifica del token. Mantieni issuer, namespace di sessione e policy di revoca
  nell'adapter di autenticazione.
- Con il gate `@Auth` di Netron, il matching dei permessi resta **esplicito**. I suoi
  helper esistenti ora delegano a questo core senza modificare quel contratto di trasporto.
- In una UI, usa lo stesso catalogo e lo stesso matcher per decidere quali azioni mostrare.
  Ogni mutazione richiede comunque una decisione lato server rispetto all'autorità corrente.

Prima di assegnare un ruolo, verifica che l'attore possa moderare il ruolo corrente del
target, valida il ruolo richiesto rispetto alle scelte consentite e applica le regole di
auto-modifica e di tenant. Le scelte di un menu a tendina da sole non costituiscono un
controllo di accesso. Per il filtraggio SQL, rifiuta i ranghi di target sconosciuti prima di
confrontare i livelli: `-1 <= 3` da solo esporrebbe erroneamente i ruoli sconosciuti. In
caso di errore nel lookup della policy, nega l'accesso; una lista di esclusione vuota
equivale a un grant senza restrizioni.

Le identità di servizio sono separate dal rango dei ruoli umani. Un claim chiamato
`service_role` non autentica di per sé una macchina né aggira la policy sulle risorse.
Solo un confine di autenticazione attendibile può stabilire tale identità.

## Preset opzionale della piattaforma e migrazione {#optional-platform-preset-and-migration}

Il preset esporta `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` e `expandRoleSet`.

I suoi ranghi sono `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security eredita solo user; admin combina moderation e
security. Il claim ritirato `boss` si espande in `user` per compatibilità, ma non ha
alcun rango indipendente né assegnabilità. I claim sconosciuti attraversano l'espansione
senza diventare ruoli assegnabili della piattaforma.

Gli import esistenti di `titan-auth/access` restano supportati. Le nuove policy condivise
tra UI e server dovrebbero importare direttamente `access/permissions` e `access/roles`
oppure `access/platform`. La restrizione significativa consiste nel rifiuto dei ruoli target
sconosciuti. I ruoli validi della piattaforma e i pattern di permessi esistenti mantengono il
loro comportamento. Mantieni intenzionali la modalità esplicita di Netron e la modalità
gerarchica dell'applicazione durante la migrazione.

## Verifica e budget di build {#verification-and-build-budget}

Esegui `pnpm --filter @omnitron-dev/access test` e
`pnpm --filter @omnitron-dev/access check:bundle` nel workspace sorgente.
La verifica del bundle compila ESM per browser, rifiuta moduli runtime esterni e
preset di ruoli indesiderati, e impone un budget di 8 KiB minificati per ogni entry testato.
Con esbuild 0.28.2, la fixture di permission-checker è 328 byte minificati / 242
byte gzip; la fixture di role-factory è 1.651 / 797 byte. Si tratta di fixture
isolate, non di dimensioni di bundle applicativi o misurazioni di latenza.

La suite di regressione copre gerarchie indipendenti, cicli, nomi con forma di prototipo,
ruoli sconosciuti, snapshot immutabili e concordanza esaustiva tra matching compilato e su
singolo grant in entrambe le modalità. I test dei consumer devono inoltre coprire
la titolarità dei tenant, la revoca di token/sessioni e l'enforcement su database.
