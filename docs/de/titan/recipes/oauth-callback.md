---
sidebar_position: 8
id: "de/titan/recipes/oauth-callback"
slug: "/de/docs/titan/recipes/oauth-callback"
title: "OAuth-Callback"
description: "Anwendungseigene OAuth-State- und Session-Grenzen rund um die Auth-Primitive von Titan."
locale: "de"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth-Callback {#oauth-callback}

Titan stellt Bausteine für JWT-Verifizierung, signierte Ressourcen-Tokens,
Rate-Limiting und Storage bereit. Es implementiert jedoch weder einen
vollständigen OAuth-Client noch einen Einmal-Speicher für den OAuth-State. Diese
Seite beschreibt die Anwendungsgrenzen, die rund um diese Primitive erforderlich
sind; der bloße Import der Module stellt noch keinen funktionsfähigen oder
Replay-sicheren Anmelde-Flow her.

## Aufbau {#shape}

- Generieren Sie einen zufälligen State und einen PKCE-Verifier; senden Sie nur die Challenge in der Autorisierungsanfrage.
- Binden Sie den State an den initiierenden Browser bzw. die initiierende Session und verbrauchen Sie ihn atomar mit einer Ablaufprüfung.
- Tauschen Sie den Code beim konfigurierten Provider ein; validieren Sie das Identity-Token anhand der Schlüssel und Claims dieses Providers.
- Erstellen Sie die lokale Session über die Session-Autorität Ihrer Anwendung und die gewählte Cookie-Policy.

`titan-cache` bietet keine atomare Compare-and-Consume-API. Getrennte `get`- und
`delete`-Aufrufe können zu Race-Conditions führen und binden die Anfrage nicht
an einen Browser. Ein signiertes Ressourcen-Token verfügt zwar über ein
Ablaufdatum und eine eindeutige ID, jedoch über keinen integrierten
Einmal-Verbrauchsspeicher.

## Architektur {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Einrichtung {#setup}

Konfigurieren Sie einen JWT-Verifier für den tatsächlichen Algorithmus, die
JWKS-URL, den Issuer und die Audience des Providers. Ein symmetrisches Secret
für lokale Sessions ist kein Verifizierungsschlüssel für den externen Provider.
Verwenden Sie eine einzelne Verifier-Konfiguration niemals für nicht
zusammengehörige Issuer oder Audiences wieder.

Die Anwendung stellt außerdem einen autoritativen State-Store mit atomarem
Verbrauch, HTTP-Routen/Cookies, die Provider-Konfiguration, den Token-Austausch
sowie die Erstellung lokaler Sessions bereit. Persistieren Sie den State in einem
gemeinsam genutzten Storage, wenn Callbacks eine andere Replica erreichen
können. Ein LRU-Cache kann den State verdrängen und bietet keine
Replica-übergreifende Verbrauchsgarantie.

Wenden Sie Rate-Limits auf die tatsächlichen HTTP-/RPC-Handler an. Die bloße
Registrierung von `TitanRateLimitModule` schützt noch keinen nicht
instrumentierten Endpunkt.

## Implementierung {#implementation}

Die PKCE-Generierung erfolgt im Anwendungscode mithilfe der Krypto-Primitive von Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Das Folgende ist ein **anwendungseigener Vertrag** und kein Export von Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implementieren und testen Sie diese atomare Operation in der gewählten Datenbank
oder im Redis-Skript. Der Callback lehnt ein fehlendes Ergebnis bereits vor dem
Token-Austausch ab. Weder `get` gefolgt von `delete` noch `createSignedToken`
implementiert diesen Vertrag.

Verifizieren Sie nach dem Austausch das Identity-Token des Providers sowie die
anwendungsspezifischen Claims, bevor Sie eine lokale Session ausstellen.
`JWTService.createSignedToken` signiert eine Ressourcen-Payload (`resourceId`,
`resourcePath`, `operation`, optional `transform`); es handelt sich dabei um
keine allgemeine API zur Ausstellung von Logins oder Sessions. Wenn sich eine
Anwendung für einen Bootstrap-Link entscheidet, muss sie dessen Einmal-Grant
zusätzlich speichern und atomar verbrauchen. Eine kurze Ablaufzeit allein
verhindert keine Wiederverwendung.

## Hinweise zur modulübergreifenden Integration {#cross-module-wiring-notes}

| Bereich | Abgrenzung |
| --- | --- |
| State und PKCE | Generierung durch die Anwendung, Browser-Bindung, gemeinsamer Ablauf und atomarer Verbrauch |
| Provider-JWT | `JWTService.verify` mit Provider-spezifischen Schlüsseln, Issuer und Audience; das vollständige OAuth-Client-Verhalten verbleibt im Anwendungscode |
| State-Caching | Cache-TTL und `get`/`delete` gewährleisten keine Einmalverwendung |
| Signiertes Ressourcen-Token | Signatur und Ablaufzeit, keine Session-Erstellung und kein Replay-Schutz |
| Rate-Limiting | Auf die tatsächlichen Start- und Callback-Handler anwenden |
| Session | Die autoritative Instanz der Anwendung validiert die Identität und erstellt bzw. widerruft ihre Session |
| Refresh-Tokens | Im geschützten serverseitigen Speicher der Anwendung aufbewahren |

## Produktions-Checkliste {#production-checklist}

- Testen Sie gleichzeitige Callbacks: Nur einer darf denselben an den Browser gebundenen State verbrauchen.
- Lehnen Sie abgelaufene States sowie Callbacks aus einem anderen initiierenden Browser bzw. einer anderen Session ab.
- Verifizieren Sie das Identity-Token des gewählten Providers, bevor Sie die lokale Session erstellen.
- Halten Sie die Redirect-URI und die Provider-Endpunkte in einer vertrauenswürdigen Anwendungskonfiguration.
- Überprüfen Sie das Callback-Routing und die State-Speicherung über Replicas und Neustarts hinweg.
- Wenn Sie Bootstrap-Grants verwenden, testen Sie den atomaren Verbrauch und die Ablehnung von Replays getrennt von der Signaturverifizierung.

## Siehe auch {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + signierte URLs
- [`titan-cache`](../modules/cache.mdx) — State-Speicherung
- [`titan-ratelimit`](../modules/ratelimit.mdx) — Beide Endpunkte schützen
- [API-Service-Stack](./api-service.md) — Was nach der Authentifizierung des Benutzers ausgeführt wird
