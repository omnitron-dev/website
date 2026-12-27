---
id: "it/titan/modules/rls"
slug: "/it/docs/titan/modules/rls"
title: "Guardie di contesto RLS"
description: "I decoratori di guardia di contesto forniti, la loro semantica di bypass e il confine con le policy del database."
locale: "it"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Guardie di contesto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` è un entry point pubblico per i decoratori
di guardia. Nonostante il percorso, non esporta un `RlsModule` da registrare.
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

Stabilisci un contesto attendibile prima di invocare il metodo. Un contesto
fornito da dati di richiesta non verificati non costituisce un confine di autorizzazione.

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
| `RlsGuardError` | Errore sollevato quando un requisito di guardia non è soddisfatto |
| `RLS_GUARD_METADATA_KEY` | Chiave dei metadati contenente i requisiti dichiarati |

`RequireRlsContextOptions` accetta `requireUser`, `requireTenant`,
`roles`, `permissions` e `message`. All'interno di `roles` e `permissions`,
l'implementazione accetta **qualsiasi** voce corrispondente. Se vengono forniti
entrambi i gruppi, ciascun gruppo deve essere soddisfatto. Un contesto
attendibile con `auth.isSystem` **ignora questi controlli**.

Il wrapper è asincrono. Attendi con `await` i metodi protetti da guardia e
testa sia le chiamate accettate sia quelle rifiutate.

## Tre confini distinti {#three-separate-boundaries}

1. L'[autenticazione RPC](../netron/authentication.md) stabilisce l'identità.
2. Una guardia di contesto controlla se un metodo può essere eseguito in tale contesto.
3. La [RLS del database](./database.mdx) vincola le righe lette o scritte.

Un decoratore da solo non installa policy sulle righe del database, non avvia
una transazione né propaga l'identità attraverso una chiamata remota. Testa
l'isolamento dei tenant al confine del repository, includendo l'assenza di
contesto e una richiesta cross-tenant.

Il più ampio [bridge RLS](../../auth/rls-bridge.md) è una proposta di
progettazione per la composizione. Le sue estensioni di versionamento dei
permessi e di tracciamento delle attività sono separate da queste guardie fornite.
