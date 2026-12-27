---
sidebar_position: 14
id: "de/omnitron/auth-rbac"
slug: "/de/docs/omnitron/auth-rbac"
title: "Authentifizierung & RBAC"
description: "Authentifizierung, Sitzungen, JWT, RBAC-Rollen, RLS-Kontextweitergabe."
locale: "de"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "bddece20149e2ca4"
---

# Authentifizierung & RBAC {#auth-rbac}

:::info
Diese Seite behandelt die **operatororientierte** Auth-Oberfläche
(CLI, Webapp, MCP, Service-to-Service). Für die frameworkunabhängigen
Autorisierungsprimitive (Berechtigungsgrammatik, benutzerspezifische
Überschreibungen, ABAC-Bedingungen, RLS-Bridge, Audit-Trail) beginnen Sie
bei [Authentifizierung & Autorisierung](../auth/index.md).
:::

Omnitron authentifiziert menschliche Operatoren und Maschinenidentitäten auf der Control Plane. [Console-Zugriff](./access.md) dokumentiert den implementierten Kontoverwaltungsablauf, den Webapp und CLI gemeinsam nutzen. Die folgenden Beispiele zur Endbenutzeridentität sind Anwendungs-Integrationsmuster; sie stellen keine zusätzlichen Console-Anmeldemethoden dar.

## Drei Identitätsoberflächen {#three-identity-surfaces}

| Oberfläche | Vertrauensquelle | Auth-Ablauf |
| ---------- | ---------------- | ----------- |
| Lokale CLI | Dateiberechtigung auf Betriebssystemebene (Unix-Socket `0o600`) | Impliziter Admin — kein JWT erforderlich |
| Webapp / Remote-CLI | Von `OmnitronAuth.signIn` ausgestelltes JWT | Token-gestützter Peer; aktuelle Berechtigung wird bei jedem Aufruf geprüft |
| Service-to-Service (Cluster, Fleet, Sync) | Knotenspezifisches Signatur-Secret, das über die registrierte SSH-Verbindung erreicht wird | Kurzlebiges `service_role`-JWT auf einem authentifizierten Peer |

Apps in Ihrem Ökosystem fügen eine **vierte** Oberfläche hinzu — Endbenutzer,
die sich bei einer Ihrer Apps authentifizieren. Das empfohlene
Muster (das von der Produktionsreferenz verwendet wird) ist:

| Ihre Oberfläche | Vertrauensquelle | Auth-Ablauf |
| --------------- | ---------------- | ----------- |
| HTTP-/WS-Aufrufe von Endbenutzern | JWT, das von *Ihrer* Identity-App ausgestellt wurde | Dasselbe JWT wird von jeder App im Fan-out verifiziert |

## Drei RBAC-Rollen {#three-rbac-roles}

| Rolle | Erbt von | Was sie darf |
| ----- | -------- | ------------ |
| `viewer` | — | Nur Lesen: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + Lebenszyklus: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + beliebige Ausführung, SSH, Automatisierung, shutdown / reloadConfig / secrets / setMetricsEnabled |

Replikations-Ingestion und Outbox-Bestätigungen erfordern Administrator- oder
Service-Berechtigung. Operatoren können Diagnosedaten einsehen, aber keine
Persistenzbelege fälschen oder eingereihte Datensätze freigeben.

Methoden deklarieren explizite Rollenlisten über `VIEWER_ROLES`, `OPERATOR_ROLES` und `ADMIN_ROLES`. Die gemeinsame Hierarchie in `@omnitron-dev/access/roles` unterstützt zudem Live-Principal-Prüfungen an Konto- und Terminalgrenzen. Unbekannte Rollen erhalten keine impliziten Berechtigungen.

Die Validierung menschlicher Tokens auf dem Master liest die aktuelle Kontorolle aus PostgreSQL. Ein veralteter JWT-Rollen-Claim kann eine herabgestufte Rolle nicht aufrechterhalten. `OmnitronAccess.describe()` leitet den UI-Katalog aus den Decorators der laufenden Dienste und den Titan-Autorisierungsregeln ab. Siehe [Widerrufsverhalten](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Siehe [Daemon-/RPC-Oberfläche](./daemon.md#rpc-surface--omnitrondaemon-service)
für die vollständige Rollenzuordnung nach Methode.

## Gemeinsames JWT über Fan-out-Apps hinweg {#shared-jwt-across-fan-out-apps}

Ein Identity-Owner stellt Benutzer-Tokens aus; jedes Backend verifiziert deren Signatur
und fragt den Owner nach der aktuellen Sitzung und den Berechtigungen. Die Signaturgültigkeit allein
begründet keine aktuelle Berechtigung. Halten Sie menschliche und Service-Anmeldeinformationen unter
expliziter Ausstellerkontrolle und isolieren Sie Signatur-Anmeldeinformationen nach Vertrauensgrenze.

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

## Gemeinsames Auth-Factory-Muster {#shared-auth-factory-pattern}

Verwenden Sie das mitgelieferte [Shared-Session-Preset](../titan/modules/shared-session.md)
und stellen Sie einen anwendungseigenen `sessionAuthority(sessionId, userId)`-Adapter bereit.
Der Owner liest direkt aus seiner Datenbank; andere Backends rufen den geschützten
`SessionAuthority`-Dienst auf. Teilen Sie die Bootstrap-Verdrahtung in einem Workspace-Paket,
während Policy-Definitionen im browser-sicheren Access-Layer verbleiben.

Der Registry-Kompatibilitätsmodus unterstützt `sessionRedis` und `sessionLookup`, stellt
Cache-Einträge jedoch niemals automatisch wieder her. Cache-Wiederherstellung und Widerruf
müssen sich ein Serialisierungsprotokoll teilen. Ein Redis-Treffer beweist nicht, dass ein neuerer
Datenbankwiderruf oder eine Berechtigungsänderung propagiert wurde.

## Anwendungsautorität ohne doppelte Policy-Engines {#application-authority-without-duplicate-policy-engines}

Halten Sie drei Verantwortlichkeiten getrennt:

- **Access** wertet Berechtigungsschlüssel, Systemrollen-Hierarchie und Sitzungs-Policies aus.
- **Titan / Titan Auth** validieren Anmeldeinformationen, lösen die aktuelle Berechtigung auf, isolieren
  den Aufrufkontext und setzen die Transport-/Methodenzulassung durch.
- **Die Anwendung** besitzt ihre Konto-, Zuweisungs- und Ressourcendatensätze. Ihr
  kanonischer Adapter liest einen konsistenten Datenbank-Snapshot und verwendet die gemeinsamen
  Prädikate; CLI- und Browser-Steuerelemente nutzen diese Autorität.

Eine wiederverwendbare Anwendungsberechtigungsrolle sollte auf eine Definition verweisen, anstatt
deren Berechtigungen in jedes Konto zu kopieren. Trennen Sie den Systemrang von solchen Definitionen:
Das Umbenennen einer benutzerdefinierten Rolle darf keine Service-Identität oder administrative Stufe erzeugen.
Bilden Sie die Vereinigungsmenge der zutreffenden Berechtigungen, verlangen Sie jedoch **alle** zutreffenden Sitzungs-Policies. Fehlende
zugewiesene Definitionen müssen den Zugriff verweigern, anstatt Einschränkungen stillschweigend aufzuheben.

Serialisieren Sie sensible Zuweisungsänderungen mit dem aktuellen Akteur, Ziel und den Rollendefinitionen.
Prüfen Sie die Delegations-Obergrenze und schreiben Sie den Audit-Datensatz in derselben
[Titan-Datenbanktransaktion](../titan/modules/database.mdx). Ein Formular sollte
die Version oder die bearbeiteten Zuweisungen mitführen, sodass gleichzeitige Änderungen einen
Konflikt zurückgeben, anstatt die Arbeit eines anderen Administrators zu überschreiben.

Refresh-Token-Rotation, Sitzungsverlängerung und Access-Token-Ausstellung gehören ebenfalls
in eine einzige Transaktion. Ein Fehler beim Signieren oder im Authority-Store muss das
vorgelegte Refresh-Credential bewahren. Repositories treten dem Transaktionskontext von Titan bei,
der das Transaktions-/Savepoint-Verhalten an Kysera delegiert; sie dürfen innerhalb des Vorgangs keine
unabhängige Transaktion starten. Aktualisieren Sie Kompatibilitäts-Caches nach dem
Commit und halten Sie sie aus Autorisierungsentscheidungen heraus.

Dies sind Anforderungen an die Anwendungsintegration. Das Shared-Session-Preset
erstellt weder das Rollenzuweisungs-Schema einer Anwendung noch einen Refresh-Token-Store oder Editor.

## Ein Autorisierungsupdate aktivieren {#activate-an-authorization-update}

Behandeln Sie den Controller, den residenten Execution-Owner und die Anwendungs-Runtimes als
getrennte Artefakte. Ein erfolgreiches Backend-Handoff aktualisiert den Controller; es
ersetzt keinen Code, der bereits vom Owner oder von einer Anwendung geladen wurde. Prüfen Sie jedes
Artefakt, bevor Sie einen Sicherheits-Rollout als abgeschlossen erklären. Ein Neustart des Owners
erfordert ein Anwendungs-Wartungsfenster; leiten Sie aus `handoffSupported` kein unterbrechungsfreies
Owner-Upgrade ab.

Wenden Sie bei einer gemeinsamen Session-Autorität zuerst kompatible additive Schema-Änderungen an
und aktualisieren Sie dann die Autorität, ihre Konsumenten und die Kontoverwaltungs-UI. Konfigurieren Sie
den Authority-Endpunkt explizit. Geben Sie gleichzeitigen Netron-Clients eindeutige
Routing-Identitäten; ein gemeinsames Diagnose-Label ist keine Identität. Prüfen Sie vor dem Start
eines Artefakts, dass dessen Bootstrap-Adapter und die Anwendung dieselbe Titan-Runtime auflösen.

Vergleichen Sie `omnitron access show --json` mit Console **Access**, berücksichtigen Sie dabei aber
deren Identitäten: Der lokale Socket nur für den Owner gewährt lokale administrative
Autorität, während der Browser die Rolle des angemeldeten Kontos besitzt. Verifizieren Sie einen Viewer
und einen Operator über den echten Token-Transport, einschließlich direkter Aufrufe
verweigerter Methoden. Das bloße Ausblenden eines Navigationselements ist keine Berechtigungsprüfung. Ändern Sie
die Rolle des Testkontos während einer bestehenden Verbindung und verifizieren Sie den Sitzungswiderruf; entfernen Sie
das temporäre Konto und seine Sitzungen nach der Prüfung.

Behalten Sie additive Spalten während eines Code-Rollbacks bei. Sobald neue Berechtigungszuweisungen oder
Sitzungseinschränkungen verwendet werden, ist ein älteres Artefakt, das diese ignoriert, kein sicheres
Rollback-Ziel, selbst wenn es das Schema lesen kann. Prüfen Sie sowohl die Datenkompatibilität als auch die
Autorisierungssemantik, bevor Sie es wiederherstellen.

## Token-Cache {#token-cache}

Das Shared-Session-Preset und der Omnitron-Daemon deaktivieren das Caching von Authentifizierungsergebnissen.
Die Signaturverifizierung kann unabhängig gecacht werden. Netron revalidiert
persistente token-gestützte Peers vor jedem Aufruf, sodass eine Live-Rollenänderung
das Methoden-Gate ohne erneute Verbindung erreicht. Der Ablaufzeitpunkt begrenzt zudem gecachte Ergebnisse,
wenn eine andere Anwendung das Caching explizit aktiviert.

Fehler des Authority-Stores liefern weiterhin 503. Sie erlauben keine veraltete Autorisierung.
Laufende Operationen behalten den Kontext, mit dem sie zugelassen wurden; kritische
Mutationen müssen zusätzlich Eigentümer- und Berechtigungsprüfungen auf Transaktionsebene verwenden.

## Token-Bindung über `cnf.fp` {#token-binding-via-cnffp}

Standard-JWT-Auth hat eine Schwäche: Ein gestohlenes kurzlebiges Token
funktioniert bis zu seinem Ablauf. **`cnf.fp` bindet das JWT an eine Refresh-Kette** —
rotiert die Kette oder wird sie widerrufen, wird das JWT
sofort und noch vor Ablauf ungültig.

So funktioniert es:

1. Die Identity-App stellt ein Refresh-Token aus und zeichnet dessen ID `rtid` auf.
2. Beim Ausstellen des Access-JWT prägt sie
   `cnf.fp = HMAC(secret, rtid)` in die JWT-Claims ein.
3. Jedes Backend tut nach der Verifizierung von Signatur + Sitzung zusätzlich Folgendes:
   a. Es schlägt die **aktuell aktive** Refresh-Token-ID der Sitzung
      im kanonischen Authority-Snapshot nach.
   b. Es berechnet `HMAC(secret, currentRtid)`.
   c. Wenn `cnf.fp` nicht übereinstimmt → Ablehnung mit 401.

Ergebnis: Wenn die Refresh-Kette rotiert (Benutzer hat sich anderswo angemeldet)
oder widerrufen wird (Benutzer hat das Passwort geändert), funktioniert das JWT sofort nicht
mehr, ohne auf `exp` zu warten.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Das HMAC-Secret ist konventionell derselbe Schlüssel wie der JWT-Signaturschlüssel —
eine einzige Rotationsoberfläche, die durch den `kid`-Mechanismus gehandhabt wird.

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

Refresh-Tokens sind **einmalig verwendbar** — die Verwendung von `rtid_N` macht es ungültig
und erzeugt `rtid_N+1`. Die Wiederverwendung eines alten Refresh-Tokens ist ein
starkes Signal für Token-Diebstahl.

## Multi-Key-JWT-Verifizierung (Rotation ohne Ausfallzeit) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Setzen Sie bei der Ausstellung `kid: 'k2025-04'` im JWT-Header. Verifizierer
wählen den passenden Schlüssel anhand von `kid`. Rotieren Sie wie folgt:

1. Fügen Sie einen neuen Schlüssel unter einer neuen `kid` hinzu.
2. Beginnen Sie mit der Signierung mit der neuen `kid` (überall — koordiniertes Deployment).
3. Warten Sie, bis alle Tokens mit dem alten Schlüssel ablaufen (`exp`).
4. Entfernen Sie den alten Schlüssel aus `verificationKeys`.

Keine Ausfallzeit, keine erzwungenen Abmeldungen.

## RLS-Kontextweitergabe {#rls-context-propagation}

Der Netron-Auth-Manager füllt `authContext` in den Aufruf-Metadaten;
der **Aufruf-Wrapper** bildet dies in einen kysera-RLS-Scope ab,
sodass Postgres-Policies die richtigen Sitzungsvariablen sehen.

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

Ein authentifizierter Aufruf installiert seinen RLS-Kontext für die Dauer des Aufrufs. Repositories, die mit dem Kysera-RLS-Plugin konfiguriert sind, lesen diesen Kontext. Dieser Wrapper leitet Aufrufe ohne Authentifizierungskontext an die öffentlichen Methoden- und Datenbank-Policies der Anwendung weiter.

:::note{title="Ein Wrapper, zwei Stellen, die ihn anwenden"}
`transport/http/server.ts` wendet ihn pro Request an. Jeder Socket-Transport —
WebSocket, TCP, Unix — verteilt über
`remote-peer.ts`, das ihn pro Aufruf im `CALL`-Zweig anwendet
und eine Metadaten-Map derselben Form erstellt, sodass ein für
HTTP geschriebener Wrapper unverändert funktioniert.

Bis vor Kurzem existierte nur die HTTP-Hälfte, und ein über WebSocket
eingehender Aufruf lief **ohne RLS-Kontext**. Das schlug geschlossen
statt offen fehl — kysera gibt `SELECT` ein unmögliches Prädikat
und lässt `UPDATE` / `DELETE` keine Zeilen berühren —, sodass es sich als
Realtime-Seite äußerte, die einfach leer war, weshalb es unbemerkt blieb:
Die falsche Antwort sah eher nach fehlenden Daten als nach einem Fehler aus.
:::

## Rollenhierarchie-Muster für Endbenutzer-RBAC {#role-hierarchy-patterns-for-end-user-rbac}

Deklarieren Sie für das eigene Rollensystem Ihrer Anwendung (getrennt von den
obigen Operator-Rollen) eine Hierarchie und überlassen Sie Bibliotheksfunktionen
die Rangfolge:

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
(wer wen sperren darf) setzen sich aus diesen Primitiven zusammen.

## Anonyme und Service-to-Service-Endpunkte {#anonymous-and-service-to-service-endpoints}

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

Der Master-to-Node-Pfad ist in `cluster/mesh-link.ts` und `cluster/slave-connector.ts` implementiert. Er nutzt die registrierte SSH-Verbindung des Nodes, um das Signier-Secret dieses Nodes abzurufen, stellt ein HS256-JWT mit dem Aussteller `omnitron` und der Rolle `service_role` aus (Standard-Gültigkeitsdauer von fünf Minuten) und authentifiziert anschließend den persistenten Peer. Jeder RPC muss diese Identität explizit zulassen. `CONTROL_PLANE_ROLES` und `CONTROL_PLANE_READ_ROLES` machen diese Unterscheidung wiederverwendbar.

Die Maschinenidentität steht außerhalb der menschlichen Rollenhierarchie. Sie gewährt weder Kontoverwaltung noch interaktives SSH. Legen Sie kein menschliches Konto mit `service_role` an, verwenden Sie keine Console-Sitzung als Maschinen-Credential weiter und leiten Sie keinen Maschinenzugriff aus einem Rollenrang ab.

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

API-Keys tragen ihre eigene Scope-Liste — enger gefasst als JWT-Rollen — sodass ein kompromittierter Key nur die Türen öffnet, die Sie ihm freigegeben haben.

## TOTP / WebAuthn als zweiter Faktor {#totp--webauthn-second-factor}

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

WebAuthn / Passkeys sind stärker; derselbe Ablauf.

Console verfügt derzeit über keinen MFA-Registrierungs- oder -Verifizierungsablauf. Die gespeicherten Felder `totpEnabled` / `pgpEnabled` implementieren keinen solchen Ablauf. `requiresMfa` ist keine durchgesetzte Titan-RPC-Option. Ein künftiges Second-Factor-Gate muss den Nachweis serverseitig verifizieren, ihn an die aktuelle Sitzung binden und im gemeinsamen Autorisierungspfad durchsetzen, bevor eine UI dies anbieten darf.

## Verknüpftes Konto als Installationsinhaber wiederherstellen {#installation-owner-recovery}

Bevor der Zugriff verloren geht, nehmen Sie die Installation in Betrieb, verknüpfen das Anwendungskonto und registrieren den Inhaber in Console. Bewahren Sie die Offline-Wiederherstellungscodes getrennt vom Passkey auf. Die Wiederherstellung steht für diese spezifische Installation und das verknüpfte Konto zur Verfügung.

Während der Wiederherstellung prüft der Inhaber das Konto und den Vorgang in Console und bestätigt mit dem Passkey sowie einem unbenutzten Code. Die Anwendung erhält das Ersatzpasswort, widerruft die bestehenden Sitzungen des Kontos und protokolliert das Ergebnis in derselben Transaktion. Nach einer verlorenen Antwort können Anwendungsreplikate die signierte Quittung für den ursprünglichen Vorgang lesen. Ein Abbruch muss eine Änderung berücksichtigen, die die Anwendung bereits festgeschrieben hat. [Anwendungsintegration](../titan/modules/auth.mdx#owner-recovery-protocol) · [Inbetriebnahme- und Wiederherstellungsprotokoll](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Authentifizierung in WebSockets {#auth-in-websockets}

Die WS-Authentifizierung wird nur beim **Upgrade-Request** verifiziert:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Nach dem Upgrade behält Netron das Credential privat ein und validiert dessen Berechtigung vor jedem Aufruf erneut. Geänderte Rollen erreichen das Methoden-Gate; widerrufene oder abgelaufene Credentials werden abgewiesen. Authentifizierungs-Credentials werden im serialisierten Kontext niemals offengelegt.

Für die Token-Rotation bei geöffnetem Socket: Der Client erhält einen `token.expiring-soon`-Push, aktualisiert das Token per HTTP und verbindet WS neu. Die Anwendung kann auch einen explizit aktivierten Authentifizierungs-Task nutzen; Anwendungen, die ausschließlich HTTP-Cookies verwenden, sollten ihren etablierten Refresh-Ablauf beibehalten.

## Privater Runtime-Speicher {#private-runtime-storage}

Auf POSIX-Systemen werden Runtime-Verzeichnisse auf `0700` und Status-, Backup- sowie Journal-Dateien auf `0600` versiegelt. Beim Versiegeln wird das Ziel geöffnet, ohne einem Blatt-Symlink zu folgen, dessen Typ und Eigentümer geprüft, die Berechtigungen dieser geöffneten Datei geändert und das Ergebnis verifiziert. Gemeinsam genutzte Hardlink-Dateien und inkompatible Eigentümer werden abgelehnt. Eine fehlgeschlagene Berechtigungsänderung gilt als fehlgeschlagene Operation und nicht als erfolgreiches unsicheres Backup.

Die Hauptdatei muss existieren. Fehlende optionale SQLite-Begleitdateien `-wal`/`-shm` sind zulässig; andere Zugriffsfehler werden weitergereicht. Verwenden Sie keine Symlinks als Ersatz für private Runtime-Dateien. Diese Prüfungen sind POSIX-spezifisch; Windows-Deployments benötigen eine gleichwertige Owner-only-ACL-Richtlinie. Sie machen ein beschreibbares übergeordnetes Verzeichnis nicht zu einer Sandbox gegen einen privilegierten lokalen Prozess.

## Audit-Logging {#audit-logging}

Der Daemon speichert Control-Plane-Ereignisse über `AuditService`. Die aktuellen Wire-Felder sind `action`, `resourceType`, `resourceId` und `details`; die Akteur-Identität stammt aus dem Request-Kontext. Lesen Sie Ereignisse über die Seite **Audit** in Console oder mit `omnitron audit`.

Kontoerstellung, Rollenänderungen und Sitzungswiderruf schreiben ihre Audit-Zeilen in derselben PostgreSQL-Transaktion wie die Mutation. Ein Audit-Fehler setzt sie zurück (Rollback). Interaktives SSH erfordert einen erfolgreichen Audit-Schreibvorgang vor Änderungen am Host-Trust oder dem Öffnen einer Sitzung; der Abschluss des Lebenszyklus erfolgt nach dem Best-Effort-Prinzip. Viele ältere Betriebspfade nutzen noch Best-Effort-Auditing, um die Verfügbarkeit zu wahren. Diese Garantien unterscheiden sich und dürfen nicht als universelle Fail-Closed-Audit-Richtlinie dargestellt werden.

Tokens, Passwörter, SSH-Keys, Befehle und Terminal-Transkripte sind aus den neuen Konto-/Terminal-Audit-Details ausgeschlossen. Das Datenbank-Protokoll ist kein manipulationssicheres externes Archiv; Deployments, die diese Eigenschaft benötigen, brauchen ein separat kontrolliertes Audit-Ziel.

## Anti-Patterns {#anti-patterns}

- **Eine Auth-Prüfung in benutzerdefinierten HTTP-Routen, die schwächer ist als die RPC-Oberfläche.** Rufen Sie in beiden Pfaden stets dasselbe Zugriffsprädikat (`assertAccess`, `requireRole`) auf.
- **Tokens in URLs.** Sie erscheinen in Proxy-Logs, im Browser-Verlauf und in Referer-Headern. Verwenden Sie immer `Authorization: Bearer`.
- **Kein `cnf.fp` bei kritischen Operationen.** Ein 15-Minuten-JWT ist für Lese-APIs in Ordnung; bevorzugen Sie bei destruktiven Aktionen Token-Binding, damit eine Rotation sofort invalidiert.
- **Überspringen von RLS für „interne“ Services.** Interne Aufrufer bringen ihren eigenen AuthContext mit; selbst die eigenen Abfragen der Identitäts-App profitieren von RLS als Defense-in-Depth.
- **API-Keys ohne Scopes.** Ein API-Key ohne Scope ist ein getarntes Vollmacht-Credential. Verlangen Sie immer eine Scope-Liste.
- **Ein Key für alles.** Trennen Sie Keys pro Integration, damit Rotation und Widerruf granular möglich sind.
- **Protokollieren von Tokens.** Selbst auf Debug-Ebene ermöglichen JWTs in Logs jedem mit Log-Zugriff, sich als Benutzer auszugeben. Protokollieren Sie bei Fehlern `kid` + `code`, niemals das vollständige Token.
- **`allowAnonymous: true` bei einem mutierenden Endpunkt.** Seien Sie explizit; schreibgeschütztes Auto-Discovery ist in Ordnung, aber alles, was Zustand schreibt, sollte eine Authentifizierung erfordern.

## Siehe auch {#see-also}

- [Daemon / Auth-Flow](./daemon.md#auth-flow) — die eigene Authentifizierung des Daemons
- [Console-Zugriff](./access.md) — Kontoverwaltung und effektive Berechtigungen
- [SSH-Arbeitsbereich](./terminal.md) — angeheftete Terminals und Eigentümerschaft
- [Services-Referenz](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` und Terminal-Methoden
- [Best Practices / Gemeinsame Authentifizierung](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — Referenz zum JWT-Modul
- [`titan-database`](../titan/modules/database.mdx) — RLS-Plugin
