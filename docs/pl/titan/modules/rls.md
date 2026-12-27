---
id: "pl/titan/modules/rls"
slug: "/pl/docs/titan/modules/rls"
title: "Strażnicy kontekstu RLS"
description: "Dostarczane dekoratory strażników kontekstu, semantyka ich pomijania oraz granica względem polityk bazy danych."
locale: "pl"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Strażnicy kontekstu RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` to publiczny punkt wejścia dla dekoratorów
strażników. Mimo swojej ścieżki nie eksportuje on modułu `RlsModule` do
rejestracji. Dekoratory bezpośrednio odczytują bieżący kontekst `@kysera/rls`.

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

Przed wywołaniem metody należy ustanowić zaufany kontekst. Kontekst
pochodzący z niezweryfikowanych danych żądania nie stanowi granicy autoryzacji.

## Strażnicy i ich działanie {#guards-and-behaviour}

| Eksport | Sprawdzenie |
| --- | --- |
| `RequireRlsContext(options?)` | Kontekst istnieje oraz spełnione są wybrane wymagania dotyczące użytkownika, tenanta, ról i uprawnień |
| `RequireUser()` | Kontekst zawiera użytkownika |
| `RequireTenant()` | Kontekst zawiera tenanta |
| `RequireRole(role)` | Kontekst zawiera użytkownika oraz wskazaną rolę |
| `RequirePermission(permission)` | Kontekst zawiera użytkownika oraz wskazane uprawnienie |
| `RequireAdmin()` | Kontekst jest jawnie oznaczony jako `auth.isSystem`; sama rola `admin` jako ciąg znaków nie wystarcza |
| `RlsProtected(message?)` | Obecny jest dowolny kontekst RLS |
| `getRlsGuardRequirements(target, key)` | Odczytuje zadeklarowane metadane strażnika |
| `RlsGuardError` | Błąd zgłaszany, gdy wymaganie strażnika nie jest spełnione |
| `RLS_GUARD_METADATA_KEY` | Klucz metadanych zawierający zadeklarowane wymagania |

`RequireRlsContextOptions` przyjmuje pola `requireUser`, `requireTenant`,
`roles`, `permissions` oraz `message`. W obrębie `roles` i `permissions`
implementacja akceptuje **dowolny** pasujący wpis. Podanie obu grup
wymaga spełnienia warunków każdej z nich. Zaufany kontekst z flagą `auth.isSystem`
**omija te sprawdzenia**.

Wrapper jest asynchroniczny. Wywołania metod chronionych strażnikami należy
poprzedzać `await` oraz testować zarówno wywołania zaakceptowane, jak i odrzucone.

## Mapowanie uwierzytelniania Netron na kontekst RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (oraz `@omnitron-dev/titan-database/rls`)
eksportuje funkcje pomocnicze czasu wykonania, które mapują uwierzytelniony
kontekst `AuthContext` z Netron na zakres wykonania `@kysera/rls`:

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

Użyj `mapAuthToRLSContext(auth, options?)`, gdy potrzebujesz bezpośrednio
zmapowanego obiektu `RLSContext`, a użycie `withSystemRLSContext` ogranicz
do audytowanych zadań wewnętrznych.

## Trzy odrębne granice {#three-separate-boundaries}

1. [Uwierzytelnianie RPC](../netron/authentication.md) ustanawia tożsamość.
2. Strażnik kontekstu kontroluje, czy metoda może wykonać się w danym kontekście.
3. [RLS bazy danych](./database.mdx) ogranicza odczytywane lub zapisywane wiersze.

Sam dekorator nie instaluje polityk wierszy w bazie danych, nie rozpoczyna
transakcji ani nie propaguje tożsamości przez wywołanie zdalne. Izolację
tenantów należy testować na granicy repozytorium, uwzględniając brak kontekstu
oraz żądanie między tenantami.

Szerszy [mostek RLS](../../auth/rls-bridge.md) to propozycja projektowa
dotycząca kompozycji. Jego rozszerzenia dotyczące wersjonowania uprawnień
oraz śledzenia aktywności są niezależne od tych dostarczanych strażników.
