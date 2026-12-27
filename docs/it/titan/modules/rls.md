---
id: "it/titan/modules/rls"
slug: "/it/docs/titan/modules/rls"
title: "Guardie di contesto RLS"
description: "I decoratori di guardia del contesto inclusi, la semantica di bypass e il confine con le policy del database."
locale: "it"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Guardie di contesto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` è un entry point pubblico per i decoratori
di guardia. Nonostante il percorso, non esporta alcun `RlsModule` da registrare.
I decoratori leggono direttamente il contesto `@kysera/rls` corrente.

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

Stabilisci un contesto attendibile prima di invocare il metodo. Un contesto fornito
da dati di richiesta non verificati non costituisce un confine di autorizzazione.

## Guardie e comportamento {#guards-and-behaviour}

| Export | Verifica |
| --- | --- |
| `RequireRlsContext(options?)` | Il contesto esiste, oltre ai requisiti selezionati per utente, tenant, ruolo e permesso |
| `RequireUser()` | Il contesto dispone di un utente |
| `RequireTenant()` | Il contesto dispone di un tenant |
| `RequireRole(role)` | Il contesto dispone di un utente e del ruolo specificato |
| `RequirePermission(permission)` | Il contesto dispone di un utente e del permesso specificato |
| `RequireAdmin()` | Il contesto è esplicitamente contrassegnato con `auth.isSystem`; una stringa di ruolo `admin` da sola non è sufficiente |
| `RlsProtected(message?)` | È presente un qualsiasi contesto RLS |
| `getRlsGuardRequirements(target, key)` | Legge i metadati di guardia dichiarati |
| `RlsGuardError` | Errore sollevato quando un requisito della guardia non è soddisfatto |
| `RLS_GUARD_METADATA_KEY` | Chiave dei metadati contenente i requisiti dichiarati |

`RequireRlsContextOptions` accetta `requireUser`, `requireTenant`,
`roles`, `permissions` e `message`. All'interno di `roles` e `permissions`,
l'implementazione accetta **qualsiasi** voce corrispondente. Fornire entrambi i gruppi
richiede che ciascun gruppo superi la verifica. Un contesto attendibile con `auth.isSystem`
**bypassa queste verifiche**.

Il wrapper è asincrono. Attendi i metodi protetti da guardia e testa sia le chiamate
accettate sia quelle rifiutate.

## Collegamento dell'autenticazione Netron al contesto RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (e `@omnitron-dev/titan-database/rls`)
esporta gli helper di runtime che mappano un `AuthContext` di Netron autenticato in
uno scope di esecuzione `@kysera/rls`:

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

Usa `mapAuthToRLSContext(auth, options?)` quando hai bisogno direttamente dell'oggetto
`RLSContext` mappato e limita `withSystemRLSContext` ai job interni sottoposti ad audit.

## Tre confini distinti {#three-separate-boundaries}

1. L'[autenticazione RPC](../netron/authentication.md) stabilisce l'identità.
2. Una guardia di contesto controlla se un metodo può essere eseguito in quel contesto.
3. L'[RLS del database](./database.mdx) vincola le righe lette o scritte.

Un decoratore da solo non installa policy sulle righe del database, non avvia una
transazione e non propaga l'identità attraverso una chiamata remota. Testa l'isolamento
dei tenant al confine del repository, inclusi il contesto mancante e una
richiesta cross-tenant.

Il più ampio [bridge RLS](../../auth/rls-bridge.md) è una proposta di design
per la composizione. Le sue estensioni di versionamento dei permessi e tracciamento delle attività
sono separate da queste guardie incluse.
