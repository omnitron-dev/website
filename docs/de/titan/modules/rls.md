---
id: "de/titan/modules/rls"
slug: "/de/docs/titan/modules/rls"
title: "RLS-Kontext-Guards"
description: "Die ausgelieferten Kontext-Guard-Dekoratoren, ihre Bypass-Semantik und die Abgrenzung zu Datenbankrichtlinien."
locale: "de"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS-Kontext-Guards {#rls-context-guards}

`@omnitron-dev/titan/module/rls` ist ein öffentlicher Einstiegspunkt für
Guard-Dekoratoren. Trotz seines Pfads exportiert er kein `RlsModule` zur
Registrierung. Die Dekoratoren lesen direkt den aktuellen `@kysera/rls`-Kontext.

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

Stellen Sie vor dem Aufruf der Methode einen vertrauenswürdigen Kontext her. Ein
aus ungeprüften Anfragedaten bereitgestellter Kontext stellt keine
Autorisierungsgrenze dar.

## Guards und Verhalten {#guards-and-behaviour}

| Export | Prüfung |
| --- | --- |
| `RequireRlsContext(options?)` | Kontext existiert, zuzüglich der ausgewählten Benutzer-, Mandanten-, Rollen- und Berechtigungsanforderungen |
| `RequireUser()` | Kontext enthält einen Benutzer |
| `RequireTenant()` | Kontext enthält einen Mandanten |
| `RequireRole(role)` | Kontext enthält einen Benutzer und die angegebene Rolle |
| `RequirePermission(permission)` | Kontext enthält einen Benutzer und die angegebene Berechtigung |
| `RequireAdmin()` | Kontext ist explizit mit `auth.isSystem` markiert; ein `admin`-Rollenstring allein reicht nicht aus |
| `RlsProtected(message?)` | Ein beliebiger RLS-Kontext ist vorhanden |
| `getRlsGuardRequirements(target, key)` | Liest deklarierte Guard-Metadaten aus |
| `RlsGuardError` | Fehler, der ausgelöst wird, wenn eine Guard-Anforderung nicht erfüllt ist |
| `RLS_GUARD_METADATA_KEY` | Metadatenschlüssel, der die deklarierten Anforderungen enthält |

`RequireRlsContextOptions` akzeptiert `requireUser`, `requireTenant`,
`roles`, `permissions` und `message`. Innerhalb von `roles` und `permissions`
akzeptiert die Implementierung **jeden** passenden Eintrag. Werden beide Gruppen
angegeben, muss jede Gruppe bestanden werden. Ein vertrauenswürdiger Kontext mit
`auth.isSystem` **umgeht diese Prüfungen**.

Der Wrapper ist asynchron. Verwenden Sie await beim Aufruf geschützter Methoden
und testen Sie sowohl akzeptierte als auch abgelehnte Aufrufe.

## Netron-Auth mit dem RLS-Kontext verbinden {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (und `@omnitron-dev/titan-database/rls`)
exportiert die Runtime-Hilfsfunktionen, die einen authentifizierten
Netron-`AuthContext` in einen `@kysera/rls`-Ausführungsbereich abbilden:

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
`RLSContext`-Objekt direkt benötigen, und beschränken Sie `withSystemRLSContext`
auf geprüfte interne Jobs.

## Drei getrennte Grenzen {#three-separate-boundaries}

1. Die [RPC-Authentifizierung](../netron/authentication.md) stellt die Identität fest.
2. Ein Kontext-Guard steuert, ob eine Methode in diesem Kontext ausgeführt werden darf.
3. [Datenbank-RLS](./database.mdx) schränkt die gelesenen oder geschriebenen Zeilen ein.

Ein Dekorator allein installiert weder Zeilenrichtlinien in der Datenbank noch
startet er eine Transaktion oder propagiert Identität über einen Remote-Aufruf.
Testen Sie die Mandantenisolation an der Repository-Grenze, einschließlich eines
fehlenden Kontexts und einer mandantenübergreifenden Anfrage.

Die weiterführende [RLS-Bridge](../../auth/rls-bridge.md) ist ein Entwurfsvorschlag
für die Komposition. Ihre Erweiterungen für Berechtigungsversionierung und
Aktivitätsverfolgung sind von diesen ausgelieferten Guards getrennt.
