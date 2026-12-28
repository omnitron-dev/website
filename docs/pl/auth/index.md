---
sidebar_position: 0
id: "pl/auth/index"
slug: "/pl/docs/auth"
title: "Uwierzytelnianie i autoryzacja"
description: "Poznaj zaimplementowane interfejsy API dostępu i tokenów, a następnie zapoznaj się z proponowanym modelem autoryzacji aplikacji."
locale: "pl"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Uwierzytelnianie i autoryzacja {#authentication-authorisation}

:::info{title="Stan implementacji"}
[Współdzielona polityka dostępu](./access-policy.md), adaptery JWT/sesji w Titan oraz bramki autoryzacji w Netron są już zaimplementowane. Strony wyraźnie oznaczone jako Design RFC opisują dodatkową architekturę aplikacji. Obecny demon Omnitron zawiera wystawianie tokenów JWT, cykl życia sesji oraz role `admin`, `operator` i `viewer` (zobacz `OmnitronAuth` w [referencji usług](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Niniejsze strony opisują szerszy projekt autoryzacji aplikacji. Zobacz [uwierzytelnianie operatora](../omnitron/auth-rbac.md), aby poznać zaimplementowane mechanizmy sprawdzania ról demona.
:::

Obszar uwierzytelniania i autoryzacji w Titan/Omnitron jest podzielony na cztery warstwy. Każda warstwa może być komponowana niezależnie — kolejną stronę dobierz w zależności od tego, co chcesz osiągnąć.

| Jeśli chcesz…                                                   | Zacznij tutaj                                |
|------------------------------------------------------------------|----------------------------------------------|
| Współdzielić role i uprawnienia między serwerem a interfejsem UI | [Współdzielona polityka dostępu](./access-policy.md) |
| Zweryfikować token JWT i rozpoznać użytkownika                   | [Prymitywy JWT `@titan-auth`](../titan/modules/auth.mdx) (oraz `./preset/shared-session`, `./preset/session-authority` i `./owner-recovery`) |
| Zabezpieczyć metodę RPC za pomocą roli / uprawnienia / polityki  | [Dekorator `@Auth` i PolicyEngine](../titan/netron/authentication.md) |
| Zbudować ciąg uprawnień (gramatyka, znaki wieloznaczne, hierarchia) | [Uprawnienia](./permissions.md)           |
| Przyznać pojedynczemu użytkownikowi dodatkowe uprawnienie obok jego roli | [Nadpisania dla użytkowników](./overrides.md) |
| Zastosować warunki oparte na atrybutach (okno czasowe, MFA, IP)  | [Warunki ABAC](./abac-conditions.md)         |
| Przenieść kontekst uwierzytelniania na politykę `@kysera/rls`    | [Mostek RLS](./rls-bridge.md)                |
| Rejestrować każdą decyzję autoryzacyjną na potrzeby audytu       | [Ślad audytowy](./audit-trail.md)            |
| Dostarczyć tokeny do klienta — pliki cookie lub bearer oraz CSRF | [Wydawanie tokenów i transporty](./token-issuance.md) |
| Zrozumieć, jak współdziałają te cztery warstwy                   | [Model pojęciowy](./mental-model.md)         |
| Przeprowadzić migrację z `@RequireRole(...)` na ciągi uprawnień  | [Migracja: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Kolejność lektury przy pierwszej integracji {#reading-order-for-first-time-integrators}

1. **[Model pojęciowy](./mental-model.md)** — jedna strona, jeden diagram pokazujący, jak łączą się role, uprawnienia, warunki i RLS.
2. **[Uprawnienia](./permissions.md)** — gramatyka, znaki wieloznaczne, hierarchiczne nadawanie uprawnień przez prefiks. Przeczytaj raz, korzystaj zawsze jako z dokumentacji referencyjnej.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — skonfiguruj weryfikator JWT oraz dekorator `@Auth`.
4. **[Warunki ABAC](./abac-conditions.md)** — gdy potrzebujesz reguł dostępu opartych na dodatkowych warunkach, nie tylko na rolach czy uprawnieniach (pora dnia, podwyższony poziom MFA, adres IP żądania, flaga funkcji).
5. **[Mostek RLS](./rls-bridge.md)** — gdy reguły dostępu muszą obowiązywać również na poziomie bazy danych.
6. **[Ślad audytowy](./audit-trail.md)** — gdy musisz po fakcie udowodnić, dlaczego dana decyzja została podjęta w określony sposób.

Każda strona zawiera odnośniki do gotowych do uruchomienia przykładów w
[`recipes/api-service`](../titan/recipes/api-service.md) oraz
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
