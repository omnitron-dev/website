---
id: "pl/titan/modules/rls"
slug: "/pl/docs/titan/modules/rls"
title: "Strażnicy kontekstu RLS"
description: "Dostarczane dekoratory strażników kontekstu, semantyka ich pomijania oraz granica względem polityk bazodanowych."
locale: "pl"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Strażnicy kontekstu RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` to publiczny punkt wejścia dla dekoratorów
strażników. Pomimo takiej ścieżki nie eksportuje on modułu `RlsModule` do rejestracji.
Dekoratory odczytują bezpośrednio bieżący kontekst `@kysera/rls`.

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

Przed wywołaniem metody należy ustanowić zaufany kontekst. Kontekst dostarczony
z niezweryfikowanych danych żądania nie stanowi granicy autoryzacji.

## Strażnicy i ich zachowanie {#guards-and-behaviour}

| Eksport | Weryfikacja |
| --- | --- |
| `RequireRlsContext(options?)` | Kontekst istnieje oraz spełnione są wybrane wymagania dotyczące użytkownika, tenanta, ról i uprawnień |
| `RequireUser()` | Kontekst zawiera użytkownika |
| `RequireTenant()` | Kontekst zawiera tenanta |
| `RequireRole(role)` | Kontekst zawiera użytkownika oraz wskazaną rolę |
| `RequirePermission(permission)` | Kontekst zawiera użytkownika oraz wskazane uprawnienie |
| `RequireAdmin()` | Kontekst jest jawnie oznaczony flagą `auth.isSystem`; sam ciąg znaków roli `admin` jest niewystarczający |
| `RlsProtected(message?)` | Obecny jest dowolny kontekst RLS |
| `getRlsGuardRequirements(target, key)` | Odczytuje zadeklarowane metadane strażnika |
| `RlsGuardError` | Błąd zgłaszany, gdy wymaganie strażnika nie zostanie spełnione |
| `RLS_GUARD_METADATA_KEY` | Klucz metadanych zawierający zadeklarowane wymagania |

`RequireRlsContextOptions` przyjmuje pola `requireUser`, `requireTenant`,
`roles`, `permissions` oraz `message`. W obrębie `roles` i `permissions`
implementacja akceptuje **dowolny** pasujący wpis. Podanie obu grup
wymaga pozytywnej weryfikacji każdej z nich. Zaufany kontekst z `auth.isSystem`
**pomija te sprawdzenia**.

Opakowanie jest asynchroniczne. Wywołania metod chronionych przez strażników należy
poprzedzać `await` oraz testować zarówno wywołania zaakceptowane, jak i odrzucone.

## Przekazywanie uwierzytelnienia Netron do kontekstu RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` eksportuje funkcje pomocnicze czasu wykonania, które mapują
uwierzytelniony kontekst `AuthContext` z Netron na zakres wykonania `@kysera/rls`
(pakiet `@omnitron-dev/titan-database/rls` reeksportuje również `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext` oraz `RlsGuardError`, natomiast
`getCurrentRLSAuthContext` i `type AuthContext` są eksportowane wyłącznie z
`@omnitron-dev/titan/netron/auth`):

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

Użyj `mapAuthToRLSContext(auth, options?)`, gdy potrzebujesz bezpośrednio zmapowanego
obiektu `RLSContext`, a użycie `withSystemRLSContext` ogranicz do audytowanych zadań wewnętrznych.

## Trzy odrębne granice {#three-separate-boundaries}

1. [Uwierzytelnianie RPC](../netron/authentication.md) ustala tożsamość.
2. Strażnik kontekstu decyduje, czy metoda może zostać wykonana w tym kontekście.
3. [Bazodanowy RLS](./database.mdx) ogranicza odczytywane lub zapisywane wiersze.

Sam dekorator nie instaluje polityk wierszy w bazie danych, nie rozpoczyna
transakcji ani nie propaguje tożsamości przez zdalne wywołania. Testuj izolację
tenantów na granicy repozytorium, uwzględniając brak kontekstu oraz żądania
międzytenantowe.

Szerszy [mostek RLS](../../auth/rls-bridge.md) jest propozycją projektową
dotyczącą kompozycji. Jego rozszerzenia wersjonowania uprawnień i śledzenia aktywności
są niezależne od dostarczonych tu strażników.
