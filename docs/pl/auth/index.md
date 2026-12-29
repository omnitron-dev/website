---
sidebar_position: 0
id: "pl/auth/index"
slug: "/pl/docs/auth"
title: "Uwierzytelnianie i autoryzacja"
description: "Znajdź zaimplementowane interfejsy API dostępu i tokenów, a następnie poznaj proponowany model autoryzacji aplikacji."
locale: "pl"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Uwierzytelnianie i autoryzacja {#authentication-authorisation}

:::info{title="Status implementacji"}
[Wspólna polityka dostępu](./access-policy.md), adaptery JWT/sesji Titan oraz bramki autoryzacji Netron są już zaimplementowane. Strony wyraźnie oznaczone jako Design RFC opisują dodatkową architekturę aplikacji. Obecny daemon Omnitron dostarcza wydawanie tokenów JWT, zarządzanie cyklem życia sesji oraz role `admin`, `operator` i `viewer` (zob. `OmnitronAuth` w [dokumentacji usług](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Niniejsze strony opisują szerszy projekt autoryzacji aplikacji. Zaimplementowane mechanizmy sprawdzania ról w daemonie znajdziesz w sekcji [uwierzytelnianie operatorów](../omnitron/auth-rbac.md).
:::

Obszar uwierzytelniania i autoryzacji Titan/Omnitron składa się z czterech warstw.
Każdą warstwę można niezależnie komponować; kolejną stronę
wybierz w zależności od realizowanego zadania.

| Jeśli chcesz…                                                                       | Zacznij tutaj                                                                                                                                                                                                                    |
|-------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Współdzielić role i uprawnienia między serwerem a interfejsem UI                    | [Wspólna polityka dostępu](./access-policy.md)                                                                                                                                                                                   |
| Zweryfikować token JWT i ustalić tożsamość użytkownika                              | [Prymitywy JWT `@titan-auth`](../titan/modules/auth.mdx) (oraz `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` wymagający `service_role` + `sessions.resolve` — i `./owner-recovery` do odzyskiwania dostępu za pomocą kodu offline lub klucza passkey) |
| Zabezpieczyć metodę RPC na podstawie roli, uprawnienia lub polityki                 | [Dekorator `@Auth` i PolicyEngine](../titan/netron/authentication.md)                                                                                                                                                            |
| Zbudować ciąg uprawnień (składnia, znaki wieloznaczne, hierarchia)                  | [Uprawnienia](./permissions.md)                                                                                                                                                                                                  |
| Przyznać pojedynczemu użytkownikowi dodatkowe uprawnienie ponad przypisaną rolę     | [Nadpisania dla poszczególnych użytkowników](./overrides.md)                                                                                                                                                                     |
| Zastosować warunki oparte na atrybutach (okno czasowe, MFA, IP)                     | [Warunki ABAC](./abac-conditions.md)                                                                                                                                                                                             |
| Odwzorować kontekst uwierzytelniania i autoryzacji na politykę `@kysera/rls`        | [Mostek RLS](./rls-bridge.md)                                                                                                                                                                                                    |
| Rejestrować każdą decyzję autoryzacyjną na potrzeby audytu                          | [Ścieżka audytu](./audit-trail.md)                                                                                                                                                                                               |
| Przekazać tokeny klientowi — pliki cookie lub nagłówek bearer oraz ochrona CSRF     | [Wydawanie i transport tokenów](./token-issuance.md)                                                                                                                                                                             |
| Zrozumieć, jak współdziałają cztery warstwy                                         | [Model mentalny](./mental-model.md)                                                                                                                                                                                              |
| Przejść z `@RequireRole(...)` na ciągi uprawnień                                    | [Migracja: auth v1 → v2](../titan/migrations/auth-1-to-2.md)                                                                                                                                                                     |

## Kolejność czytania przy pierwszej integracji {#reading-order-for-first-time-integrators}

1. **[Model mentalny](./mental-model.md)** — jedna strona, jeden diagram:
   jak łączą się role, uprawnienia, warunki i RLS.
2. **[Uprawnienia](./permissions.md)** — składnia, znaki wieloznaczne,
   hierarchiczne nadawanie przez prefiks. Przeczytaj raz, korzystaj zawsze.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — skonfiguruj
   weryfikator JWT i dekorator `@Auth`.
4. **[Warunki ABAC](./abac-conditions.md)**, gdy potrzebujesz
   kontroli dostępu wykraczającej ponad same role lub uprawnienia (pora dnia,
   podwyższone uwierzytelnianie MFA, adres IP żądania, flaga funkcji).
5. **[Mostek RLS](./rls-bridge.md)**, gdy Twoje bramki muszą
   obowiązywać również na poziomie bazy danych.
6. **[Ścieżka audytu](./audit-trail.md)**, gdy musisz później
   udowodnić, dlaczego dana decyzja została podjęta właśnie w taki sposób.

Każda strona odsyła do uruchamialnych przykładów w
[`recipes/api-service`](../titan/recipes/api-service.md) oraz
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
