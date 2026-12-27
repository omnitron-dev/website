---
id: "de/titan/modules/rls"
slug: "/de/docs/titan/modules/rls"
title: "RLS-Kontext-Guards"
description: "Die mitgelieferten Kontext-Guard-Dekoratoren, ihre Bypass-Semantik und die Abgrenzung zu Datenbankrichtlinien."
locale: "de"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# RLS-Kontext-Guards {#rls-context-guards}

`@omnitron-dev/titan/module/rls` ist ein öffentlicher Einstiegspunkt für
Guard-Dekoratoren. Entgegen seinem Pfad exportiert er kein zu registrierendes
`RlsModule`. Die Dekoratoren lesen den aktuellen `@kysera/rls`-Kontext direkt aus.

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

Stellen Sie einen vertrauenswürdigen Kontext her, bevor Sie die Methode aufrufen.
Ein Kontext, der aus ungeprüften Request-Daten stammt, stellt keine
Autorisierungsgrenze dar.

## Guards und Verhalten {#guards-and-behaviour}

| Export | Prüfung |
| --- | --- |
| `RequireRlsContext(options?)` | Kontext ist vorhanden, plus die ausgewählten Anforderungen an User, Tenant, Rolle und Berechtigung |
| `RequireUser()` | Kontext enthält einen User |
| `RequireTenant()` | Kontext enthält einen Tenant |
| `RequireRole(role)` | Kontext enthält einen User und die genannte Rolle |
| `RequirePermission(permission)` | Kontext enthält einen User und die genannte Berechtigung |
| `RequireAdmin()` | Kontext ist explizit mit `auth.isSystem` markiert; ein reiner Rollen-String `admin` reicht nicht aus |
| `RlsProtected(message?)` | Ein beliebiger RLS-Kontext ist vorhanden |
| `getRlsGuardRequirements(target, key)` | Liest deklarierte Guard-Metadaten aus |
| `RlsGuardError` | Fehler, der ausgelöst wird, wenn eine Guard-Anforderung nicht erfüllt ist |
| `RLS_GUARD_METADATA_KEY` | Metadatenschlüssel, der die deklarierten Anforderungen enthält |

`RequireRlsContextOptions` akzeptiert `requireUser`, `requireTenant`,
`roles`, `permissions` und `message`. Innerhalb von `roles` und `permissions`
akzeptiert die Implementierung **jeden** passenden Eintrag. Werden beide
Gruppen angegeben, muss jede Gruppe bestehen. Ein vertrauenswürdiger Kontext
mit `auth.isSystem` **umgeht diese Prüfungen**.

Der Wrapper ist asynchron. Warten Sie per await auf geschützte Methoden und
testen Sie sowohl akzeptierte als auch abgelehnte Aufrufe.

## Drei getrennte Grenzen {#three-separate-boundaries}

1. Die [RPC-Authentifizierung](../netron/authentication.md) stellt die Identität fest.
2. Ein Kontext-Guard steuert, ob eine Methode in diesem Kontext ausgeführt werden darf.
3. [Datenbank-RLS](./database.mdx) schränkt die gelesenen oder geschriebenen Zeilen ein.

Ein Dekorator allein installiert keine Datenbank-Zeilenrichtlinien, startet
keine Transaktion und propagiert keine Identität über einen Remote-Aufruf hinweg.
Testen Sie die Tenant-Isolation an der Repository-Grenze, einschließlich eines
fehlenden Kontexts und eines Tenant-übergreifenden Requests.

Die umfassendere [RLS-Bridge](../../auth/rls-bridge.md) ist ein Designvorschlag
für die Komposition. Ihre Erweiterungen für Berechtigungsversionierung und
Aktivitätsverfolgung sind von diesen mitgelieferten Guards getrennt.
