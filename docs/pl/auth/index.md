---
sidebar_position: 0
id: "pl/auth/index"
slug: "/pl/docs/auth"
title: "Uwierzytelnianie i autoryzacja"
description: "Poznaj zaimplementowane interfejsy API dostępu i tokenów, a następnie zapoznaj się z proponowanym modelem autoryzacji aplikacji."
locale: "pl"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Uwierzytelnianie i autoryzacja {#authentication-authorisation}

:::info{title="Status implementacji"}
[Współdzielona polityka dostępu](./access-policy.md), adaptery JWT/sesji Titan oraz bramki autoryzacji Netron są już zaimplementowane. Strony wyraźnie oznaczone jako Design RFC opisują dodatkową architekturę aplikacji. Obecny demon Omnitron dostarcza wystawianie tokenów JWT, zarządzanie cyklem życia sesji oraz role `admin`, `operator` i `viewer` (zobacz `OmnitronAuth` w [dokumentacji usług](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Niniejsze strony opisują szerszy projekt autoryzacji aplikacji. Zaimplementowane mechanizmy sprawdzania ról demona opisano w sekcji [uwierzytelnianie operatorów](../omnitron/auth-rbac.md).
:::

Warstwa uwierzytelniania i autoryzacji Titan/Omnitron dzieli się na
cztery poziomy. Każdy poziom można komponować niezależnie — kolejną
stronę do przeczytania warto wybrać w zależności od tego, co chcesz osiągnąć.

| Jeśli chcesz…                                                  | Zacznij tutaj                             |
|----------------------------------------------------------------|-------------------------------------------|
| Współdzielić role i uprawnienia między serwerem a interfejsem UI | [Współdzielona polityka dostępu](./access-policy.md) |
| Zweryfikować token JWT i rozpoznać użytkownika                 | [Prymitywy JWT `@titan-auth`](../titan/modules/auth.mdx) (oraz `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` wymagający `service_role` + `sessions.resolve` — `./preset/service-token` dla tokenów S2S `ServiceTokenPolicy` o ograniczonym zakresie oraz `./owner-recovery` do odzyskiwania dostępu offline za pomocą kodu lub klucza passkey) |
| Zabezpieczyć metodę RPC rolą / uprawnieniem / polityką         | [Dekorator `@Auth` i PolicyEngine](../titan/netron/authentication.md) |
| Zbudować ciąg uprawnienia (składnia, symbole wieloznaczne, hierarchia) | [Uprawnienia](./permissions.md)           |
| Przyznać uprawnienie pojedynczemu użytkownikowi ponad jego rolę | [Nadpisania dla użytkowników](./overrides.md) |
| Zastosować warunki oparte na atrybutach (okno czasowe, MFA, IP) | [Warunki ABAC](./abac-conditions.md)      |
| Odwzorować kontekst autoryzacji na politykę `@kysera/rls`      | [Mostek RLS](./rls-bridge.md)             |
| Rejestrować każdą decyzję autoryzacyjną na potrzeby audytu     | [Ślad audytowy](./audit-trail.md)         |
| Dostarczać tokeny do klienta — ciasteczka lub nagłówek bearer oraz CSRF | [Wystawianie i transport tokenów](./token-issuance.md) |
| Zrozumieć, jak cztery warstwy ze sobą współpracują             | [Model mentalny](./mental-model.md)       |
| Przeprowadzić migrację z `@RequireRole(...)` na ciągi uprawnień | [Migracja: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Kolejność czytania dla osób integrujących po raz pierwszy {#reading-order-for-first-time-integrators}

1. **[Model mentalny](./mental-model.md)** — jedna strona, jeden diagram
   pokazujący, jak łączą się role / uprawnienia / warunki / RLS.
2. **[Uprawnienia](./permissions.md)** — gramatyka, symbole wieloznaczne,
   hierarchiczne nadawanie uprawnień przez prefiks. Przeczytaj raz, korzystaj zawsze.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — konfiguracja
   weryfikatora JWT i dekoratora `@Auth`.
4. **[Warunki ABAC](./abac-conditions.md)** — gdy potrzebujesz reguł
   dostępu uwzględniających dodatkowe atrybuty poza samą rolą
   i uprawnieniami (pora dnia, weryfikacja krokowa MFA, adres IP żądania, flaga funkcji).
5. **[Mostek RLS](./rls-bridge.md)** — gdy Twoje reguły kontroli
   dostępu muszą obowiązywać także na poziomie bazy danych.
6. **[Ślad audytowy](./audit-trail.md)** — gdy musisz po fakcie
   udowodnić, dlaczego dana decyzja została podjęta w określony sposób.

Każda strona zawiera odnośniki do działających przykładów w
[`recipes/api-service`](../titan/recipes/api-service.md) oraz
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
