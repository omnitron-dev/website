---
id: "de/titan/modules/rls"
slug: "/de/docs/titan/modules/rls"
title: "RLS-Kontext-Guards"
description: "Die mitgelieferten Kontext-Guard-Dekoratoren, ihre Bypass-Semantik und die Abgrenzung zu Datenbankrichtlinien."
locale: "de"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# RLS-Kontext-Guards {#rls-context-guards}

`@omnitron-dev/titan/module/rls` ist ein öffentlicher Einstiegspunkt für
Guard-Dekoratoren. Trotz des Pfads exportiert er kein `RlsModule` zur
Registrierung. Die Dekoratoren lesen den aktuellen `@kysera/rls`-Kontext direkt aus.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Stellen Sie vor dem Aufruf der Methode einen vertrauenswürdigen Kontext her.
Ein Kontext aus ungeprüften Anfragedaten stellt keine Autorisierungsgrenze dar.

## Guards und Verhalten {#guards-and-behaviour}

| Export | Prüfung |
| --- | --- |
| `RequireRlsContext(options?)` | Kontext existiert sowie die ausgewählten Benutzer-, Mandanten-, Rollen- und Berechtigungsanforderungen |
| `RequireUser()` | Kontext enthält einen Benutzer |
| `RequireTenant()` | Kontext enthält einen Mandanten |
| `RequireRole(role)` | Kontext enthält einen Benutzer und die genannte Rolle |
| `RequirePermission(permission)` | Kontext enthält einen Benutzer und die genannte Berechtigung |
| `RequireAdmin()` | Kontext ist explizit mit `auth.isSystem` markiert; ein reiner `admin`-Rollenstring reicht nicht aus |
| `RlsProtected(message?)` | Beliebiger RLS-Kontext ist vorhanden |
| `getRlsGuardRequirements(target, key)` | Liest deklarierte Guard-Metadaten aus |
| `RlsGuardError` | Fehler, der ausgelöst wird, wenn eine Guard-Anforderung nicht erfüllt ist |
| `RLS_GUARD_METADATA_KEY` | Metadatenschlüssel mit den deklarierten Anforderungen |

`RequireRlsContextOptions` akzeptiert `requireUser`, `requireTenant`,
`roles`, `permissions` und `message`. Innerhalb von `roles` und `permissions`
akzeptiert die Implementierung **jeden beliebigen** passenden Eintrag. Werden beide
Gruppen angegeben, muss jede Gruppe bestanden werden. Ein vertrauenswürdiger Kontext
mit `auth.isSystem` **umgeht diese Prüfungen**.

Der Wrapper ist asynchron. Rufen Sie geschützte Methoden asynchron mit await auf
und testen Sie sowohl akzeptierte als auch abgelehnte Aufrufe.

## Verbindung von Netron-Auth zum RLS-Kontext {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` exportiert die Runtime-Hilfsfunktionen, die einen
authentifizierten Netron-`AuthContext` auf einen `@kysera/rls`-Ausführungsbereich
abbilden (`@omnitron-dev/titan-database/rls` re-exportiert zudem `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext` und `RlsGuardError`, während
`getCurrentRLSAuthContext` und `type AuthContext` ausschließlich von
`@omnitron-dev/titan/netron/auth` exportiert werden):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Verwenden Sie `mapAuthToRLSContext(auth, options?)`, wenn Sie das abgebildete
`RLSContext`-Objekt direkt benötigen, und beschränken Sie `withSystemRLSContext` auf
auditierte interne Jobs.

## Drei getrennte Grenzen {#three-separate-boundaries}

1. Die [RPC-Authentifizierung](../netron/authentication.md) stellt die Identität fest.
2. Ein Kontext-Guard steuert, ob eine Methode in diesem Kontext ausgeführt werden darf.
3. [Datenbank-RLS](./database.mdx) schränkt die gelesenen oder geschriebenen Zeilen ein.

Ein Dekorator allein installiert keine Datenbank-Zeilenrichtlinien, startet keine
Transaktion und propagiert keine Identität über einen Remote-Aufruf hinweg. Testen Sie
die Mandantenisolation an der Repository-Grenze, einschließlich fehlendem Kontext und
mandantenübergreifender Anfragen.

Die weiterführende [RLS-Bridge](../../auth/rls-bridge.md) ist ein Entwurfsvorschlag
für die Komposition. Ihre Erweiterungen für Berechtigungsversionierung und
Aktivitätsverfolgung sind von diesen mitgelieferten Guards getrennt.
