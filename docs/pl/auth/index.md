---
sidebar_position: 0
id: "pl/auth/index"
slug: "/pl/docs/auth"
title: "Uwierzytelnianie i autoryzacja"
description: "Znajdź zaimplementowane interfejsy API dostępu i tokenów, a następnie poznaj proponowany model autoryzacji aplikacji."
locale: "pl"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Uwierzytelnianie i autoryzacja {#authentication-authorisation}

:::info{title="Status implementacji"}
[Wspólna polityka dostępu](./access-policy.md), adaptery JWT/sesji Titan oraz bramki autoryzacyjne Netron są już zaimplementowane. Strony wyraźnie oznaczone jako Design RFC opisują dodatkową architekturę aplikacji. Obecny demon Omnitron udostępnia wydawanie tokenów JWT, cykl życia sesji oraz role `admin`, `operator` i `viewer` (zobacz `OmnitronAuth` w [dokumentacji referencyjnej usług](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Niniejsze strony opisują szerszy projekt autoryzacji aplikacji. Zaimplementowane sprawdzanie ról w demonie znajdziesz w sekcji [uwierzytelnianie operatorów](../omnitron/auth-rbac.md).
:::

Obszar uwierzytelniania i autoryzacji Titan/Omnitron dzieli się na cztery
warstwy. Każdą warstwę można niezależnie komponować; kolejną stronę
wybierz w zależności od tego, co chcesz osiągnąć.

| Jeśli chcesz…                                                                      | Zacznij tutaj                                                         |
|------------------------------------------------------------------------------------|-----------------------------------------------------------------------|
| Współdzielić role i uprawnienia między serwerem a interfejsem UI                   | [Wspólna polityka dostępu](./access-policy.md)                        |
| Zweryfikować JWT i ustalić tożsamość użytkownika                                   | [Prymitywy JWT `@titan-auth`](../titan/modules/auth.mdx)              |
| Zabezpieczyć metodę RPC na podstawie roli / uprawnienia / polityki                 | [Dekorator `@Auth` i PolicyEngine](../titan/netron/authentication.md) |
| Skomponować ciąg uprawnienia (gramatyka, symbole wieloznaczne, hierarchia)         | [Uprawnienia](./permissions.md)                                       |
| Przyznać pojedynczemu użytkownikowi dodatkowe uprawnienie ponad jego rolę          | [Nadpisania dla użytkowników](./overrides.md)                         |
| Zastosować warunki oparte na atrybutach (okno czasowe, MFA, IP)                    | [Warunki ABAC](./abac-conditions.md)                                  |
| Odwzorować kontekst autoryzacji na politykę `@kysera/rls`                          | [Mostek RLS](./rls-bridge.md)                                         |
| Rejestrować każdą decyzję autoryzacyjną na potrzeby audytu                         | [Ścieżka audytu](./audit-trail.md)                                    |
| Dostarczać tokeny do klienta — pliki cookie lub tokeny bearer oraz CSRF            | [Wydawanie i transport tokenów](./token-issuance.md)                  |
| Zrozumieć, jak te cztery warstwy ze sobą współpracują                              | [Model mentalny](./mental-model.md)                                   |
| Zmigrować z `@RequireRole(...)` na ciągi uprawnień                                 | [Migracja: auth v1 → v2](../titan/migrations/auth-1-to-2.md)          |

## Kolejność lektury dla osób integrujących po raz pierwszy {#reading-order-for-first-time-integrators}

1. **[Model mentalny](./mental-model.md)** — jedna strona, jeden diagram,
   pokazujący jak łączą się role, uprawnienia, warunki i RLS.
2. **[Uprawnienia](./permissions.md)** — gramatyka, symbole wieloznaczne,
   hierarchiczne nadawanie przez prefiks. Przeczytaj raz i traktuj jako stały
   punkt odniesienia.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — skonfiguruj
   weryfikator JWT oraz dekorator `@Auth`.
4. **[Warunki ABAC](./abac-conditions.md)** — gdy potrzebujesz
   dodatkowych reguł kontroli oprócz samych ról i uprawnień (pora dnia,
   podwyższona weryfikacja MFA, adres IP żądania, flaga funkcji).
5. **[Mostek RLS](./rls-bridge.md)** — gdy reguły kontroli muszą
   obowiązywać również w warstwie bazy danych.
6. **[Ścieżka audytu](./audit-trail.md)** — gdy musisz po fakcie
   udowodnić, że dana decyzja została podjęta w określony sposób.

Każda strona odsyła do działających przykładów w
[`recipes/api-service`](../titan/recipes/api-service.md) oraz
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
