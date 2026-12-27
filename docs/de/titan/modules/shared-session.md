---
id: "de/titan/modules/shared-session"
slug: "/de/docs/titan/modules/shared-session"
title: "Shared-Session-Authentifizierung"
description: "Live-Session-Autorität, Widerruf und konsistente Berechtigungen über mehrere Backends hinweg."
locale: "de"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Shared-Session-Authentifizierung {#shared-session-authentication}

`createSharedSessionAuthManager` verifiziert JWTs über `IJWTService` und bindet
menschliche Anmeldeinformationen an eine aktive Live-Session. Die Anwendung ist für
Anmeldung, Persistenz, Rollenvokabular und Session-Erstellung zuständig. Titan
übernimmt die Claim-Validierung und die Durchsetzung auf Transportebene.
[Access](../../auth/access-policy.md) stellt die reinen Policy-Regeln bereit.

## Kanonische Autorität {#canonical-authority}

Verwenden Sie diesen Modus, wenn bereits die nächste Anfrage übernommene
Änderungen an Sessions, Konten oder Rollenberechtigungen widerspiegeln muss.
Geben Sie die Session und die Berechtigungen aus einem einzigen konsistenten
Snapshot zurück; rekonstruieren Sie die Autorität nicht aus einem
zwischengespeicherten JWT-Berechtigungs-Array.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` gibt `undefined` für einen nicht
vorhandenen oder widerrufenen Principal zurück, oder einen Datensatz mit
`userId`, `expiresAt`, `isRevoked`, `roles` und `permissions`. Optional kann
`activeRefreshTokenId` enthalten sein. Kontosperrung, MFA-Nachweis und
Rollenbedingungen gehören in diesen anwendungseigenen Lookup. Das Preset
validiert die Antwort und lehnt eine Abweichung zwischen Subjekt und Eigentümer
ab. Aktuelle Rollen und Berechtigungen ersetzen die entsprechenden JWT-Claims.

Ein Datenbank- oder RPC-Fehler liefert 503 zurück; er führt niemals zu einer
authentifizierten Anfrage oder zu der falschen Annahme, dass sich der Benutzer
abgemeldet hat. Fehlende, abgelaufene oder widerrufene Sessions werden mit 401
abgewiesen. Halten Sie Tokens und Signaturmaterial aus Logs heraus.

## Kooperierende Backends {#cooperating-backends}

`SessionAuthorityService` aus
`@omnitron-dev/titan-auth/preset/session-authority` adaptiert den Lookup für Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` erfordert **sowohl**
`service_role` als auch `sessions.resolve`. Es gibt einen minimalen
Autoritäts-Snapshot ohne Bearer-Anmeldeinformationen zurück. Ein Consumer stellt
einen `sessionAuthority`-Callback bereit, der diesen Service über seinen
authentifizierten Netron-Client aufruft. Konfigurieren Sie begrenzte Deadlines
und geben Sie diesen Client zusammen mit der Anwendung wieder frei. Greifen Sie
nicht auf veraltete Berechtigungen zurück, wenn der Eigentümer nicht erreichbar ist.

Stellen Sie den Endpunkt des Eigentümers vor den Consumern bereit. Sorgen Sie
für Hochverfügbarkeit durch redundante Eigentümer-Instanzen und eine geeignete
Datenbank-Failover-Richtlinie. Der Lookup ist schreibgeschützt (read-only);
Wiederholungsversuche müssen begrenzt bleiben. Dieser Vertrag vermeidet eine
zweite Kopie des Kontoschemas oder der Berechtigungs-Engine in jedem Backend.

## Registry-Kompatibilitätsmodus {#registry-compatibility-mode}

Alternativ können Sie `sessionRedis` mit `get(key)` und einem optionalen
`sessionLookup(sessionId)` für einen Registry-Miss oder -Ausfall bereitstellen.
Der Lookup gibt `userId`, `expiresAt`, `isRevoked` und optional
`activeRefreshTokenId` zurück. Bei einem regulären Registry-Treffer wird der
Fallback nicht herangezogen.

Das Preset **schreibt niemals in Redis**. Ein bedingungsloser
Cache-Schreibvorgang nach einem Lookup kann eine gleichzeitig widerrufene
Session wiederherstellen. Stellen Sie Einträge nur über einen Adapter wieder
her, der mit dem Widerruf serialisiert ist. Der Registry-Modus ist immer nur so
aktuell wie dieses Aktualisierungsprotokoll; verwenden Sie den kanonischen
Modus, um übernommene Zustände sofort durchzusetzen.

## Anmeldeinformationen und Ablauf {#credentials-and-expiry}

Menschliche Tokens erfordern begrenzte String-Claims für `sub` und `sid` sowie
einen endlichen, nicht abgelaufenen Integer für `exp`. Eine menschliche Session,
die `service_role` beansprucht, wird abgelehnt. Service-Tokens lassen `sid` weg
und müssen über einen separat kontrollierten Service-Credential-Flow ausgestellt
werden. Rollenvererbung kann einen menschlichen Benutzer nicht auf diese Stufe
hochstufen.

Netron revalidiert tokenbasierte persistente Peers vor Aufrufen,
Eigenschaftszugriffen und Core-Tasks. Der geprüfte Kontext ist an den jeweiligen
Aufruf gebunden, einschließlich Property-Gettern und -Settern. Der Token-Ablauf
begrenzt Einträge im Authentifizierungs-Cache. Ein bereits zugelassener Aufruf
behält seinen Snapshot bei; sensible Schreibvorgänge sollten zusätzlich
Eigentümerschaft und aktuelle Autorität unter den Sperren ihrer Transaktion
durchsetzen.

| Option | Bedeutung |
| --- | --- |
| `expectedIssuer` | Standardmäßig `omnitron`; `null` deaktiviert die Issuer-Prüfung explizit |
| `sessionAuthority` | Live-Session und Berechtigungen bei jeder Validierung; umgeht den Registry-Modus |
| `sessionKeyPrefix` | Registry-Namespace; standardmäßig `omni:session:` |
| `cacheTtl` | Veraltet (deprecated); dieses Preset speichert keine Authentifizierungsergebnisse im Cache |
| `cnfHmacSecret` | Prüft die Bestätigung eines Access-Tokens gegen die aktive Refresh-Token-ID |
| `roleExpander` | Optionale Rollenhierarchie der Anwendung |

Die Signaturprüfung kann von `IJWTService` zwischengespeichert werden; die
Live-Autorität ist eine davon getrennte Entscheidung. Wenn `cnf.fp` im
kanonischen Modus bei konfiguriertem Secret vorhanden ist, führt eine fehlende
oder geänderte aktive Refresh-Token-ID zur Ablehnung der Anmeldeinformationen.
Ältere Registry-Werte ohne Refresh-Token-IDs können diese Garantie nicht bieten.
Aussteller und Prüfer müssen sich über das Binding-Secret und das
Rotationsprotokoll einig sein.

## Session-Bedingungen {#session-conditions}

`evaluateSessionPolicy` aus `@omnitron-dev/access/session-policy` stellt einen
reinen Evaluator für `requireMfa`, die maximale Session-Dauer `maxSessionDuration`
in Minuten sowie `timeWindows` mit IANA-Zeitzonen bereit. Übergeben Sie den
ursprünglichen Erstellungszeitpunkt der Session und den persistierten Nachweis
einer abgeschlossenen MFA. Eine bloße Registrierung (Enrollment) reicht nicht aus.
Evaluieren Sie bei jeder geschützten Anfrage und Verlängerung; das Erneuern
eines Tokens darf das Alter der Session nicht zurücksetzen. Unbekannte oder
fehlerhafte Bedingungen schlagen sicher fehl (fail closed).

Weitere Informationen zum gesamten Lebenszyklus finden Sie unter
[JWT-Konfiguration](./auth.mdx), [RPC-Authentifizierung](../netron/authentication.md)
und [Token-Ausstellung](../../auth/token-issuance.md).
