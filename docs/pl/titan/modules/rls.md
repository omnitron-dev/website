---
id: "pl/titan/modules/rls"
slug: "/pl/docs/titan/modules/rls"
title: "Strażnicy kontekstu RLS"
description: "Dostarczone dekoratory strażników kontekstu, semantyka ich omijania oraz granica względem polityk bazodanowych."
locale: "pl"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Strażnicy kontekstu RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` to publiczny punkt wejścia dla dekoratorów
strażników. Pomimo swojej ścieżki nie eksportuje modułu `RlsModule` do
rejestracji. Dekoratory odczytują bezpośrednio bieżący kontekst `@kysera/rls`.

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

Przed wywołaniem metody ustanów zaufany kontekst. Kontekst dostarczony z
niezweryfikowanych danych żądania nie stanowi granicy autoryzacji.

## Strażnicy i ich działanie {#guards-and-behaviour}

| Eksport | Sprawdzenie |
| --- | --- |
| `RequireRlsContext(options?)` | Istnienie kontekstu oraz wybrane wymagania dotyczące użytkownika, tenanta, roli i uprawnień |
| `RequireUser()` | Kontekst zawiera użytkownika |
| `RequireTenant()` | Kontekst zawiera tenanta |
| `RequireRole(role)` | Kontekst zawiera użytkownika oraz wskazaną rolę |
| `RequirePermission(permission)` | Kontekst zawiera użytkownika oraz wskazane uprawnienie |
| `RequireAdmin()` | Kontekst jest jawnie oznaczony flagą `auth.isSystem`; sam ciąg roli `admin` nie wystarcza |
| `RlsProtected(message?)` | Obecny jest dowolny kontekst RLS |
| `getRlsGuardRequirements(target, key)` | Odczytuje zadeklarowane metadane strażnika |
| `RlsGuardError` | Błąd zgłaszany, gdy wymaganie strażnika nie zostanie spełnione |
| `RLS_GUARD_METADATA_KEY` | Klucz metadanych zawierający zadeklarowane wymagania |

`RequireRlsContextOptions` przyjmuje opcje `requireUser`, `requireTenant`,
`roles`, `permissions` oraz `message`. W obrębie `roles` i `permissions`
implementacja akceptuje **dowolny** pasujący wpis. Podanie obu grup
wymaga spełnienia warunków w każdej z nich. Zaufany kontekst z flagą
`auth.isSystem` **omija te sprawdzenia**.

Wrapper jest asynchroniczny. Oczekuj na zakończenie metod chronionych
strażnikami (await) i testuj zarówno wywołania zaakceptowane, jak i
odrzucone.

## Trzy oddzielne granice {#three-separate-boundaries}

1. [Uwierzytelnianie RPC](../netron/authentication.md) ustanawia tożsamość.
2. Strażnik kontekstu decyduje, czy metoda może zostać wykonana w tym kontekście.
3. [Bazodanowy RLS](./database.mdx) ogranicza odczytywane lub zapisywane wiersze.

Sam dekorator nie instaluje bazodanowych polityk wierszy, nie rozpoczyna
transakcji ani nie propaguje tożsamości przez wywołanie zdalne. Przetestuj
izolację tenantów na granicy repozytorium, uwzględniając brak kontekstu
oraz żądanie między tenantami.

Szerszy [mostek RLS](../../auth/rls-bridge.md) to propozycja projektowa
dotycząca kompozycji. Jego rozszerzenia dotyczące wersji uprawnień oraz
śledzenia aktywności są niezależne od tych dostarczonych strażników.
