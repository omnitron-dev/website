---
sidebar_position: 14
id: "de/omnitron/auth-rbac"
slug: "/de/docs/omnitron/auth-rbac"
title: "Authentifizierung & RBAC"
description: "Authentifizierung, Sitzungen, JWT, RBAC-Rollen und RLS-Kontextweitergabe."
locale: "de"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "aa713a3b1988f117"
---

# Authentifizierung & RBAC {#auth-rbac}

:::info
Diese Seite behandelt die **operatororientierte** Authentifizierungsoberfläche
(CLI, Webapp, MCP, Service-to-Service). Für die frameworkunabhängigen
Autorisierungsprimitive (Berechtigungsgrammatik, benutzerspezifische
Überschreibungen, ABAC-Bedingungen, RLS-Brücke, Audit-Trail) beginnen Sie bei
[Authentifizierung & Autorisierung](../auth/index.md).
:::

Omnitron authentifiziert menschliche Operatoren und Maschinenidentitäten auf der Control Plane. [Console-Zugriff](./access.md) dokumentiert den implementierten Kontoverwaltungs-Flow, der von Webapp und CLI gemeinsam genutzt wird. Die folgenden Beispiele zur Endbenutzeridentität sind Muster für die Anwendungsintegration; sie stellen keine zusätzlichen Console-Anmeldemethoden dar.

## Drei Identitätsoberflächen {#three-identity-surfaces}

| Oberfläche | Vertrauensquelle | Auth-Flow |
| ---------- | ---------------- | --------- |
| Lokale CLI | Dateiberechtigung auf Betriebssystemebene (Unix-Socket `0o600`) | Impliziter Admin – kein JWT erforderlich |
| Webapp / Remote-CLI | Von `OmnitronAuth.signIn` ausgestelltes JWT | Token-gestützter Peer; aktuelle Berechtigung wird bei jedem Aufruf geprüft |
| Service-to-Service (Cluster, Fleet, Sync) | Knotenspezifisches Signatur-Secret, erreicht über die registrierte SSH-Verbindung | Kurzlebiges `service_role`-JWT auf einem authentifizierten Peer |

Apps in Ihrem Ökosystem fügen eine **vierte** Oberfläche hinzu – Endbenutzer, die
sich gegenüber einer Ihrer Apps authentifizieren. Das empfohlene Muster (das von
der Produktionsreferenz verwendet wird) lautet:

| Ihre Oberfläche | Vertrauensquelle | Auth-Flow |
| --------------- | ---------------- | --------- |
| HTTP- / WS-Aufrufe von Endbenutzern | Von *Ihrer* Identity-App ausgestelltes JWT | Dasselbe JWT wird von jeder App im Fan-out verifiziert |

## Drei RBAC-Rollen {#three-rbac-roles}

| Rolle | Erbt | Was sie tun darf |
| ----- | ---- | ---------------- |
| `viewer` | — | Nur lesend: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + Lebenszyklus: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + beliebige Ausführung, SSH, Automatisierung, shutdown / reloadConfig / secrets / setMetricsEnabled |

Replikations-Ingestion und Outbox-Bestätigungen erfordern Administrator- oder
Service-Berechtigung. Operatoren können Diagnosedaten einsehen, aber keine
Persistenzbelege fälschen oder in der Warteschlange stehende Datensätze freigeben.

Methoden deklarieren explizite Rollenlisten über `VIEWER_ROLES`, `OPERATOR_ROLES` und `ADMIN_ROLES`. Die gemeinsame Hierarchie in `@omnitron-dev/access/roles` unterstützt außerdem Live-Principal-Prüfungen an Konto- und Terminalgrenzen. Unbekannte Rollen erhalten keine impliziten Berechtigungen.

Die Validierung menschlicher Token auf dem Master liest die aktuelle Kontorolle aus PostgreSQL. Ein alter JWT-Rollen-Claim kann eine herabgestufte Rolle nicht aufrechterhalten. `OmnitronAccess.describe()` leitet den UI-Katalog aus den Dekoratoren der laufenden Services und den Titan-Autorisierungsregeln ab. Siehe [Widerrufsverhalten](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Siehe [Daemon- / RPC-Oberfläche](./daemon.md#rpc-surface--omnitrondaemon-service)
für die vollständige Zuordnung aller Methoden zu Rollen.

## Gemeinsames JWT über Fan-out-Apps hinweg {#shared-jwt-across-fan-out-apps}

Ein einzelner Identitätseigentümer stellt Benutzer-Token aus; jedes Backend
verifiziert deren Signatur und fragt beim Eigentümer die aktuelle Sitzung und die
aktuellen Berechtigungen ab. Die Gültigkeit der Signatur allein begründet keine
aktuelle Berechtigung. Halten Sie menschliche Zugangsdaten und
Service-Zugangsdaten unter expliziter Ausstellerkontrolle und isolieren Sie
Signatur-Zugangsdaten nach Vertrauensgrenzen.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Shared-Auth-Factory-Muster {#shared-auth-factory-pattern}

Verwenden Sie das mitgelieferte [Shared-Session-Preset](../titan/modules/shared-session.md)
und stellen Sie einen anwendungseigenen `sessionAuthority(sessionId, userId)`-Adapter bereit.
Der Eigentümer liest seine Datenbank direkt; andere Backends rufen den geschützten
`SessionAuthority`-Service auf. Teilen Sie die Bootstrap-Verdrahtung in einem
Workspace-Paket, während Sie die Policy-Definitionen in der browser-sicheren Access-Schicht belassen.

Der Registry-Kompatibilitätsmodus unterstützt `sessionRedis` und `sessionLookup`,
stellt Cache-Einträge jedoch niemals automatisch wieder her. Cache-Wiederherstellung
und Widerruf müssen sich ein Serialisierungsprotokoll teilen. Ein Redis-Treffer
beweist nicht, dass ein neuerer Datenbank-Widerruf oder eine Berechtigungsänderung
propagiert wurde.

## Anwendungsautorität ohne doppelte Policy-Engines {#application-authority-without-duplicate-policy-engines}

Halten Sie drei Verantwortlichkeiten getrennt:

- **Access** wertet Berechtigungsschlüssel, Systemrollenhierarchie und Sitzungs-Policies aus.
- **Titan / Titan Auth** validieren Zugangsdaten, lösen die aktuelle Berechtigung
  auf, isolieren den Aufrufkontext und setzen die Transport-/Methodenzulassung durch.
- **Die Anwendung** besitzt ihre Konto-, Zuweisungs- und Ressourcendatensätze.
  Ihr kanonischer Adapter liest einen konsistenten Datenbank-Snapshot und verwendet
  die gemeinsamen Prädikate; CLI- und Browser-Steuerelemente nutzen diese Autorität.

Eine wiederverwendbare Anwendungs-Berechtigungsrolle sollte auf eine Definition
verweisen, anstatt deren Berechtigungen in jedes Konto zu kopieren. Trennen Sie
den Systemrang von solchen Definitionen: Das Umbenennen einer benutzerdefinierten
Rolle darf keine Service-Identität oder administrative Ebene erzeugen. Bilden Sie
die Vereinigungsmenge der zutreffenden Berechtigungen, verlangen Sie aber **alle**
zutreffenden Sitzungs-Policies. Fehlende zugewiesene Definitionen müssen den
Zugriff verweigern, statt Einschränkungen stillschweigend aufzuheben.

Serialisieren Sie sensible Zuweisungsänderungen mit dem aktuellen Akteur, Ziel
und den Rollendefinitionen. Überprüfen Sie die Delegations-Obergrenze und
schreiben Sie den Audit-Datensatz in derselben [Titan-Datenbanktransaktion](../titan/modules/database.mdx)
fest. Ein Formular sollte die bearbeitete Version oder die bearbeiteten
Zuweisungen mitführen, sodass gleichzeitige Änderungen einen Konflikt
zurückgeben, statt die Arbeit eines anderen Administrators zu überschreiben.

Refresh-Token-Rotation, Sitzungsverlängerung und Access-Token-Ausstellung gehören
ebenfalls in eine einzige Transaktion. Ein Fehler beim Signieren oder beim
Autoritätsspeicher muss das vorgelegte Refresh-Credential erhalten. Repositories
treten Titans Transaktionskontext bei, der das Transaktions-/Savepoint-Verhalten
an Kysera delegiert; sie dürfen innerhalb der Operation keine unabhängige
Transaktion starten. Aktualisieren Sie Kompatibilitäts-Caches nach dem Commit und
halten Sie sie aus Autorisierungsentscheidungen heraus.

Dies sind Anforderungen an die Anwendungsintegration. Das Shared-Session-Preset
erstellt weder das Rollenzuweisungsschema einer Anwendung noch einen
Refresh-Token-Speicher oder einen Editor.

## Ein Autorisierungs-Update aktivieren {#activate-an-authorization-update}

Behandeln Sie den Controller, den residenten Execution Owner und
Anwendungs-Runtimes als getrennte Artefakte. Ein erfolgreicher Backend-Handoff
aktualisiert den Controller; er ersetzt keinen Code, der bereits vom Owner oder
von einer Anwendung geladen wurde. Prüfen Sie jedes Artefakt, bevor Sie einen
Security-Rollout als abgeschlossen erklären. Ein Neustart des Owners erfordert
ein Wartungsfenster für die Anwendung; schließen Sie aus `handoffSupported` nicht
auf ein unterbrechungsfreies Owner-Upgrade.

Wenden Sie bei einer gemeinsamen Sitzungsautorität zuerst kompatible additive
Schema-Änderungen an und aktualisieren Sie anschließend die Autorität, ihre
Konsumenten und die UI zur Kontoverwaltung. Konfigurieren Sie den
Autoritäts-Endpunkt explizit. Geben Sie gleichzeitigen Netron-Clients eindeutige
Routing-Identitäten; ein gemeinsames Diagnose-Label ist keine Identität. Prüfen
Sie vor dem Start eines Artefakts, ob dessen Bootstrap-Adapter und die Anwendung
dieselbe Titan-Runtime auflösen.

Vergleichen Sie `omnitron access show --json` mit **Access** in der Console,
berücksichtigen Sie dabei jedoch deren Identitäten: Der nur für den Owner
zugängliche lokale Socket gewährt lokale administrative Autorität, während der
Browser die Rolle des angemeldeten Kontos besitzt. Verifizieren Sie einen Viewer
und einen Operator über den echten Token-Transport, einschließlich direkter
Aufrufe an verweigerte Methoden. Das bloße Ausblenden eines Navigationselements ist
keine Berechtigungsprüfung. Ändern Sie die Rolle des Testkontos bei bestehender
Verbindung und prüfen Sie den Sitzungswiderruf; entfernen Sie das temporäre
Konto und seine Sitzungen nach der Prüfung.

Behalten Sie additive Spalten während eines Code-Rollbacks bei. Sobald neue
Berechtigungszuweisungen oder Sitzungseinschränkungen verwendet werden, ist ein
älteres Artefakt, das diese ignoriert, kein sicheres Rollback-Ziel, selbst wenn
es das Schema lesen kann. Prüfen Sie vor der Wiederherstellung sowohl die
Datenkompatibilität als auch die Autorisierungssemantik.

## Token-Cache {#token-cache}

Das Shared-Session-Preset und der Omnitron-Daemon deaktivieren das Caching von
Authentifizierungsergebnissen. Die Signaturverifizierung kann unabhängig davon
gecacht werden. Netron revalidiert persistente token-gestützte Peers vor jedem
Aufruf, sodass eine Live-Rollenänderung das Methoden-Gate ohne erneute Verbindung
erreicht. Der Ablaufzeitpunkt begrenzt zudem gecachte Ergebnisse, wenn eine
andere Anwendung das Caching explizit aktiviert.

Fehler des Autoritätsspeichers bleiben bei 503. Sie erlauben keine veraltete
Autorisierung. Laufende Operationen behalten den Kontext, mit dem sie zugelassen
wurden; kritische Mutationen müssen zusätzlich Eigentümer- und
Autoritätsprüfungen auf Transaktionsebene verwenden.

## Token-Bindung über `cnf.fp` {#token-binding-via-cnffp}

Standard-JWT-Authentifizierung hat eine Schwäche: Ein gestohlenes kurzlebiges
Token funktioniert, bis es abläuft. **`cnf.fp` bindet das JWT an eine
Refresh-Kette** – wenn die Kette rotiert oder widerrufen wird, wird das JWT
sofort ungültig, noch vor seinem Ablauf.

So funktioniert es:

1. Die Identity-App stellt ein Refresh-Token aus und zeichnet dessen ID `rtid` auf.
2. Beim Ausstellen des Access-JWT prägt sie
   `cnf.fp = HMAC(secret, rtid)` in die JWT-Claims.
3. Jedes Backend führt nach der Verifizierung von Signatur + Sitzung zusätzlich Folgendes aus:
   a. Es schlägt die **aktuell aktive** Refresh-Token-ID der Sitzung
      aus dem kanonischen Autoritäts-Snapshot nach.
   b. Es berechnet `HMAC(secret, currentRtid)`.
   c. Wenn `cnf.fp` nicht übereinstimmt → Ablehnung mit 401.

Ergebnis: Wenn die Refresh-Kette rotiert (Benutzer hat sich anderswo angemeldet)
oder widerrufen wird (Benutzer hat das Passwort geändert), funktioniert das JWT
sofort nicht mehr, ohne auf `exp` zu warten.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Das HMAC-Secret ist konventionell identisch mit dem JWT-Signaturschlüssel – eine
einzige Rotationsfläche, die durch den `kid`-Mechanismus abgedeckt wird.

## Refresh-Token-Rotation {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Refresh-Token sind **einmalig verwendbar** – die Verwendung von `rtid_N` macht
es ungültig und erzeugt `rtid_N+1`. Die Wiederverwendung eines alten
Refresh-Tokens ist ein starkes Signal für Token-Diebstahl.

## Multi-Key-JWT-Verifizierung (Rotation ohne Ausfallzeit) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Setzen Sie beim Ausstellen `kid: 'k2025-04'` in den JWT-Header. Verifizierer
wählen den passenden Schlüssel anhand von `kid` aus. Rotieren Sie wie folgt:

1. Neuen Schlüssel unter einer neuen `kid` hinzufügen.
2. Mit dem Signieren über die neue `kid` beginnen (überall – koordiniertes Deployment).
3. Warten, bis alle Token des alten Schlüssels abgelaufen sind (`exp`).
4. Alten Schlüssel aus `verificationKeys` entfernen.

Keine Ausfallzeit, keine erzwungenen Abmeldungen.

## RLS-Kontextweitergabe {#rls-context-propagation}

Der Netron-Auth-Manager befüllt `authContext` in den Aufruf-Metadaten; der
**Aufruf-Wrapper** bildet diesen in einen kysera-RLS-Scope ab, sodass
Postgres-Policies die richtigen Sitzungsvariablen sehen.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Ein authentifizierter Aufruf installiert seinen RLS-Kontext für die Dauer des Aufrufs. Repositories, die mit dem Kysera-RLS-Plugin konfiguriert sind, lesen diesen Kontext. Dieser Wrapper leitet Aufrufe ohne Authentifizierungskontext an die öffentlichen Methoden- und Datenbank-Policies der Anwendung durch.

:::note{title="Ein Wrapper, zwei Stellen, die ihn anwenden"}
`transport/http/server.ts` wendet ihn pro Request an. Jeder Socket-Transport
– WebSocket, TCP, Unix – delegiert über `remote-peer.ts`, das ihn pro Aufruf
im `CALL`-Zweig anwendet und eine Metadaten-Map derselben Struktur erstellt,
sodass ein für HTTP geschriebener Wrapper unverändert funktioniert.

Bis vor Kurzem existierte nur die HTTP-Hälfte, und ein über WebSocket
eingehender Aufruf lief **ohne RLS-Kontext**. Das schlug fail-closed statt
fail-open fehl – kysera versieht `SELECT` mit einem unmöglichen Prädikat und
lässt `UPDATE` / `DELETE` keine Zeilen berühren –, sodass es sich als
Realtime-Seite äußerte, die schlicht leer war, weshalb es unentdeckt blieb:
Die falsche Antwort sah eher nach fehlenden Daten als nach einem Fehler aus.
:::

## Rollenhierarchie-Muster für Endbenutzer-RBAC {#role-hierarchy-patterns-for-end-user-rbac}

Deklarieren Sie für das eigene Rollensystem Ihrer Anwendung (getrennt von den
obigen Operator-Rollen) eine Hierarchie und überlassen Sie
Bibliotheksfunktionen die Vorrangregeln:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Zentralisierte Hierarchie = keine Ad-hoc-Prüfungen pro Feature. Abgestufte
Sichtbarkeit (Suchergebnisse, Profilansichten) und abgestufte Moderation
(wer wen bannen darf) setzen sich aus diesen Primitiven zusammen.

## Anonyme und Service-zu-Service-Endpunkte {#anonymous-and-service-to-service-endpoints}

Drei Authentifizierungsformen pro Methode:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Der Master-zu-Node-Pfad ist in `cluster/mesh-link.ts` und `cluster/slave-connector.ts` implementiert. Er nutzt die registrierte SSH-Verbindung des Nodes, um dessen Signier-Secret abzurufen, stellt ein HS256-JWT mit dem Issuer `omnitron` und der Rolle `service_role` (Standardlebensdauer fünf Minuten) aus und authentifiziert anschließend den persistenten Peer. Jeder RPC muss diese Identität explizit zulassen. `CONTROL_PLANE_ROLES` und `CONTROL_PLANE_READ_ROLES` machen diese Unterscheidung wiederverwendbar.

Die Maschinenidentität steht außerhalb der menschlichen Rollenhierarchie. Sie gewährt weder Kontoadministration noch interaktives SSH. Erstellen Sie kein menschliches Konto mit `service_role`, verwenden Sie keine Console-Sitzung als Maschinen-Credential weiter und leiten Sie Maschinenzugriff nicht aus einem Rollenrang ab.

## API-Key-Muster (für Headless-Integrationen) {#api-key-pattern-for-headless-integrations}

Für CI-Agents, Partner-Integrationen oder skriptgesteuerte Clients, die keine interaktive Anmeldung durchlaufen sollen:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Akzeptieren Sie anschließend in Ihrem Auth-Manager entweder ein JWT oder einen API-Key:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API-Keys führen ihre eigene Scope-Liste mit – enger gefasst als JWT-Rollen –, sodass ein kompromittierter Schlüssel nur die Berechtigungen öffnet, die Sie ihm ausdrücklich erteilt haben.

## Zweiter Faktor via TOTP / WebAuthn {#totp--webauthn-second-factor}

Verlangen Sie bei menschlichen Benutzern (insbesondere Admins) bei der Anmeldung einen zweiten Faktor:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / Passkeys sind stärker; der Ablauf hat dieselbe Struktur.

Console verfügt derzeit über keinen MFA-Registrierungs- oder Verifizierungsablauf. Die gespeicherten Felder `totpEnabled` / `pgpEnabled` implementieren keinen solchen Ablauf. `requiresMfa` ist keine erzwungene Titan-RPC-Option. Ein zukünftiges Zweitfaktor-Gate muss den Nachweis serverseitig verifizieren, an die aktuelle Sitzung binden und im gemeinsamen Autorisierungspfad durchsetzen, bevor eine UI ihn bewerben kann.

## Ein gekoppeltes Konto als Installationsinhaber wiederherstellen {#installation-owner-recovery}

*Protokoll v1 (Omnitron 0.4.17+).* Ein vorab registrierter Installationsinhaber kann das Passwort eines gekoppelten Kontos in einer teilnehmenden Anwendung ersetzen, nachdem der Anwendungszugriff verloren gegangen ist. Anders als bei regulären Passwortänderungen können eine Daemon-Rolle oder ein lokaler Unix-Socket allein diese Identität nicht herstellen.

### Eine Installation in Betrieb nehmen {#commissioning-owner-recovery}

1. **Inhaber-Passkey erstellen:** Öffnen Sie `/auth/owner-recovery/enroll` auf der HTTPS-Origin der Console, um einen benutzerverifizierenden ES256-Passkey zu erstellen und `id`, `publicKey` (SPKI PEM) sowie `userHandle` zu exportieren. Bewahren Sie den Offline-Ed25519-Commissioning-Key auf dem Provisioning-Host auf.
2. **Manifest offline signieren:** Legen Sie unveränderliche Installations-/Inhaber-/Subjekt-IDs, positive Generationen, exakte HTTPS-Origins, Public Keys von Controller und Empfänger, den exportierten Passkey-Deskriptor sowie `enrollmentTokenHash` (kleingeschriebener SHA-256-Hash eines zufälligen 32-Byte-base64url-Registrierungstokens, das dem Inhaber vertraulich übergeben wird) fest:

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Unabhängige Dual-Stores bereitstellen:** Erstellen Sie zwei leere reguläre `0600`-Dateien im Besitz des Daemons (`databasePath` und `continuityPath`) in getrennten `0700`-Verzeichnissen mit unabhängigen Backup-/Restore-Richtlinien. SQLite verwendet ein Rollback-Super-Journal über beide Dateien hinweg, um ein Snapshot-Rollback eines einzelnen Stores zu erkennen.
4. **Controller konfigurieren:** Schreiben Sie eine daemon-eigene `0600`-Authority-JSON-Datei mit `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` und `commission` (dem signierten Manifest) und setzen Sie `ownerRecovery.authorityFile` in der `~/.omnitron/config.json` des Masters. Slaves stellen den Authority-Service niemals bereit.
5. **Im angemeldeten Zustand koppeln:** Der Inhaber startet die Kopplung aus seiner aktiven Anwendungssitzung heraus, übermittelt das Registrierungstoken in Console und verifiziert den Passkey. `OmnitronOwnerRecovery.enroll` gibt einmalig **8 einmal verwendbare 128-Bit-Offline-Wiederherstellungscodes** zurück – bewahren Sie diese getrennt vom Authenticator auf. Die Authority begrenzt ausstehende Prüfungen auf `64` und limitiert Versuche mit Offline-Codes auf `8` pro 5 Minuten.

### Fünfstufiges Runtime-Wiederherstellungsprotokoll {#owner-recovery-runtime-protocol}

1. **Begin:** Das Anwendungs-Backend ruft `OmnitronOwnerRecovery@1.0.0.begin` über authentifiziertes Netron auf und bindet einen Intent-Digest sowie eine 5-Minuten-Frist an eine private, ablaufende Browser-Sitzung.
2. **Approve:** Auf der registrierten HTTPS-Origin des Controllers (`/auth/owner-recovery`) verifiziert der Inhaber die WebAuthn-Assertion und übermittelt einen Offline-Code an `approve`, wodurch der Code atomar verbraucht und die Subjektsperre erworben wird.
3. **Return:** Der Controller gibt eine kurzlebige, einmal verwendbare Continuation ausschließlich an den nachweisenden Browser frei, der per Same-Browser-Sitzungsprüfung an den registrierten HTTPS-Callback der Anwendung zurücksendet.
4. **Claim & apply:** Der Inhaber gibt das neue Passwort auf der Anwendungs-Origin ein; die Anwendung ruft `claim` auf, um einen domänengetrennten Grant zu erhalten, und führt `ApplicationOwnerRecovery@1.replaceOwnPassword` aus, wodurch in einer Transaktion der Passwort-Verifier aktualisiert, die Sitzungswiderrufs-Epoche erhöht und ein signierter Beleg geschrieben wird.
5. **Acknowledge / reconcile:** Die Anwendung übermittelt den signierten Beleg an `OmnitronOwnerRecovery.acknowledge`. Geht nach `claim` eine Antwort verloren, liefern `OmnitronOwnerRecovery.status` und `cancel` signierte `receipt-query`- / `fence`-Autorisierungen zurück, die die Anwendung gegen ihren eigenen `ApplicationOwnerRecovery@1`-Service ausführt (`cancel` schließt nur nicht beanspruchte Vorgänge; ein erneuter Versuch kann aus einer Operations-ID allein keine Autorität erneut ausstellen).

[Anwendungsintegration](../titan/modules/auth.mdx#owner-recovery-protocol) · [Inbetriebnahme- und Wiederherstellungsprotokoll](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Authentifizierung in WebSockets {#auth-in-websockets}

Die WS-Authentifizierung wird ausschließlich beim **Upgrade-Request** geprüft:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Nach dem Upgrade behält Netron das Credential privat ein und validiert dessen Berechtigung vor jedem Aufruf erneut. Geänderte Rollen erreichen das Methoden-Gate; widerrufene oder abgelaufene Credentials werden abgewiesen. Authentifizierungs-Credentials werden niemals im serialisierten Kontext offengelegt.

Zur Token-Rotation bei geöffnetem Socket: Der Client erhält einen `token.expiring-soon`-Push, aktualisiert das Token per HTTP und baut die WS-Verbindung neu auf. Die Anwendung kann auch einen explizit aktivierten Authentifizierungs-Task verwenden; Anwendungen, die ausschließlich HTTP-Cookies nutzen, sollten ihren etablierten Refresh-Flow beibehalten.

## Privater Runtime-Speicher {#private-runtime-storage}

Auf POSIX-Systemen werden Runtime-Verzeichnisse auf `0700` und Zustands-, Backup- sowie Journal-Dateien auf `0600` versiegelt. Beim Versiegeln wird das Ziel geöffnet, ohne einem Blatt-Symlink zu folgen, sein Typ und Eigentümer geprüft, die Berechtigungen auf dieser geöffneten Datei geändert und das Ergebnis verifiziert. Gemeinsam genutzte Hardlink-Dateien und inkompatible Eigentümer werden abgelehnt. Eine fehlgeschlagene Berechtigungsänderung gilt als fehlgeschlagener Vorgang, nicht als erfolgreiches unsicheres Backup.

Die Hauptdatei muss vorhanden sein. Fehlende optionale SQLite-Begleitdateien (`-wal`/`-shm`) sind zulässig; andere Zugriffsfehler werden weitergereicht. Verwenden Sie Symlinks nicht als Ersatz für private Runtime-Dateien. Diese Prüfungen sind POSIX-spezifisch; Windows-Deployments benötigen eine gleichwertige Owner-only-ACL-Richtlinie. Sie machen ein beschreibbares übergeordnetes Verzeichnis nicht zu einer Sandbox gegen einen privilegierten lokalen Prozess.

## Audit-Protokollierung {#audit-logging}

Der Daemon speichert Control-Plane-Ereignisse über `AuditService`. Die aktuellen Wire-Felder sind `action`, `resourceType`, `resourceId` und `details`; die Akteursidentität stammt aus dem Request-Kontext. Sie können Ereignisse über die Seite **Audit** in Console oder über `omnitron audit` auslesen.

Kontoerstellung, Rollenänderungen und Sitzungswiderruf schreiben ihre Audit-Zeilen in derselben PostgreSQL-Transaktion wie die Mutation. Ein Audit-Fehler setzt sie zurück. Interaktives SSH erfordert einen erfolgreichen Audit-Schreibvorgang vor Änderungen am Host-Trust oder dem Öffnen einer Sitzung; der Lifecycle-Abschluss erfolgt nach Best-Effort-Prinzip. Viele ältere Betriebspfade verwenden weiterhin Best-Effort-Auditing, um die Verfügbarkeit zu wahren. Diese Garantien unterscheiden sich und dürfen nicht als universelle Fail-Closed-Audit-Richtlinie dargestellt werden.

Tokens, Passwörter, SSH-Schlüssel, Befehle und Terminal-Transkripte sind von den neuen Konto-/Terminal-Audit-Details ausgeschlossen. Das Datenbank-Protokoll ist kein manipulationssicheres externes Archiv; Deployments, die diese Eigenschaft erfordern, benötigen ein separat kontrolliertes Audit-Sink.

## Anti-Patterns {#anti-patterns}

- **Eine Auth-Prüfung in benutzerdefinierten HTTP-Routen, die schwächer ist als die RPC-Oberfläche.** Rufen Sie auf beiden Pfaden stets dasselbe Zugriffsprädikat (`assertAccess`, `requireRole`) auf.
- **Tokens in URLs.** Sie tauchen in Proxy-Logs, im Browser-Verlauf und in Referer-Headern auf. Verwenden Sie immer `Authorization: Bearer`.
- **Kein `cnf.fp` bei kritischen Operationen.** Ein 15-Minuten-JWT ist für Lese-APIs in Ordnung; bei destruktiven Aktionen sollten Sie Token-Binding bevorzugen, sodass eine Rotation sofort ungültig macht.
- **Überspringen von RLS für „interne“ Services.** Interne Aufrufer führen ihren eigenen AuthContext mit; selbst die Abfragen der Identity-App profitieren von RLS als Defense-in-Depth.
- **API-Keys ohne Scopes.** Ein API-Key ohne Scopes ist ein verkapptes Credential mit Vollzugriff. Verlangen Sie immer eine Scope-Liste.
- **Ein Schlüssel für alles.** Trennen Sie Schlüssel nach Integration, damit Rotation und Widerruf granular erfolgen können.
- **Protokollierung von Tokens.** Selbst auf Debug-Ebene ermöglichen JWTs in Logs jedem mit Log-Zugriff, sich als Benutzer auszugeben. Protokollieren Sie bei Fehlern `kid` + `code`, niemals das vollständige Token.
- **`allowAnonymous: true` auf einem schreibenden Endpunkt.** Seien Sie explizit; schreibgeschütztes Auto-Discovery ist in Ordnung, aber alles, was Zustand schreibt, sollte eine Authentifizierung erfordern.

## Siehe auch {#see-also}

- [Daemon / Auth-Flow](./daemon.md#auth-flow) — die eigene Authentifizierung des Daemons
- [Console-Zugriff](./access.md) — Kontoverwaltung und effektive Berechtigungen
- [SSH-Workspace](./terminal.md) — angeheftete Terminals und Eigentümerschaft
- [Service-Referenz](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` und Terminal-Methoden
- [Best Practices / Gemeinsame Authentifizierung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — Referenz zum JWT-Modul
- [`titan-database`](../titan/modules/database.mdx) — RLS-Plugin
