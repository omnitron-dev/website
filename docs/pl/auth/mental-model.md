---
sidebar_position: 6
id: "pl/auth/mental-model"
slug: "/pl/docs/auth/mental-model"
title: "Model mentalny"
description: "Prześledź proponowaną decyzję o dostępie w aplikacji od uwierzytelnionego aktora do uprawnienia i zasobu."
locale: "pl"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Model mentalny {#mental-model}

:::caution{title="RFC projektowe"}
Ta strona opisuje docelowy model autoryzacji. Omnitron dostarcza obecnie jedynie bazową warstwę uwierzytelniania; pokazana poniżej struktura warstw ról, uprawnień, warunków i RLS stanowi punkt odniesienia dla projektu.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Cztery warstwy. Współdzielą **jedną** tożsamość (rozwiązywaną z JWT
strukturę `AuthContext`), **jeden** mechanizm dopasowywania uprawnień (`permissionMatches` /
`hasPermission` w `netron/auth/utils.ts`), **jeden** licznik
(`perm-v:{userId}`) oraz **jeden** cel logowania audytu (`audit_logs`).

## Warstwa 1 — Role {#layer-1--roles}

Użytkownik ma jedną lub więcej ról. Każda rola określa domyślny
zestaw uprawnień. Role są ogólne — mniej niż dziesięć w skali
całej platformy i garstka na organizację. Predykaty poziomów
(`canModerateUserWithRole`) znajdują się w `@yourorg/auth-utils/role-hierarchy`
i są jedynym miejscem korzystającym z numerów priorytetów ról; bramki
sprawdzające konkretne możliwości weryfikują **uprawnienia**, a nie
role.

## Warstwa 2 — Uprawnienia {#layer-2--permissions}

Łańcuchy znaków z kanonicznego rejestru, dopasowywane przez `permissionMatches`,
zapisywane w tokenie JWT w momencie jego wystawienia. Symbol wieloznaczny `.*` rozwija się do
zestawu kluczy pod danym prefiksem (sam prefiks bez gwiazdki *nie* jest
uprawnieniem hierarchicznym — dopasowuje wyłącznie dokładny klucz). Mechanizm
dopasowujący stanowi **jedyne źródło prawdy** odpowiadające na pytanie „czy ten przyznany
zestaw autoryzuje wymagane uprawnienie?” — jest używany w niezmienionej postaci zarówno
w zakresie platformy, jak i organizacji, w serwerowym dekoratorze `@Auth`,
w kontekście polityk @kysera/rls oraz po stronie frontendu
w `<PermissionGuard>` / `usePermission()`.

## Warstwa 3 — Warunki ABAC {#layer-3--abac-conditions}

Gdy rola i uprawnienie nie wystarczają, `PolicyDefinition`
dołącza sprawdzenie atrybutów: okno czasowe, niedawne uwierzytelnianie wieloskładnikowe (step-up MFA),
adres IP żądania, flagę funkcji (feature flag) czy limit szybkości (rate-limit). Wbudowane fabryki pokrywają
typowe przypadki; własne polityki to zwykłe obiekty rejestrowane
w `PolicyEngine`. Kompozycja odbywa się za pomocą `{and|or|not}`.

## Warstwa 4 — RLS {#layer-4--rls}

Polityki @kysera/rls uruchamiają się przy każdym zapytaniu do bazy danych i korzystają z
TEGO SAMEGO `AuthContext`, który widzą bramki po stronie aplikacji. Poziom
STRICT (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) działa w trybie fail-closed przy
braku kontekstu uwierzytelniania — czysty kod SQL bez kontekstu nie doprowadzi do wycieku
danych. Pozostałe tabele działają w trybie permisywnym dla anonimowych odczytów.

## Propagacja na żywo {#live-propagation}

Każda zmiana efektywnego zestawu uprawnień użytkownika podbija licznik
`perm-v:{userId}`. Wrapper wywołania przy każdym zapytaniu porównuje
migawkę `pv` z tokenu JWT z bieżącą wartością licznika;
niezgodność ⇒ przepływ refresh-token ⇒ nowy token JWT ze zaktualizowanym zestawem.
Okno propagacji jest ograniczone do jednego pełnego wywołania RPC (round-trip) —
bez konieczności ponownego logowania.

## Dlaczego jeden model mentalny? {#why-one-mental-model}

Przed unifikacją:

- Mechanizm dopasowujący w zakresie platformy (`shared/permissions.ts`) akceptował
  tylko symbole wieloznaczne `.*`.
- Mechanizm dopasowujący w zakresie organizacji (`dynamic-policy.service.ts`) przechodził
  po segmentowych symbolach wieloznacznych ORAZ honorował hierarchiczne nadawanie prefiksów.
- Dwa rejestry (`shared/permissions.ts` + JSON ról organizacyjnych)
  mogły być ze sobą niespójne.
- Trzy kopie `ADMIN_ROLES = ['admin','superadmin']` po stronie frontendu
  rozjeżdżały się między sobą.
- Tabela `audit_logs` miała przepuszczającą (pass-through) politykę RLS.
- Trasa `/admin` była chroniona ręcznie zakodowanym zestawem ról, który
  po cichu wykluczał poziomy moderatora i bezpieczeństwa.

Każdy z tych przypadków był realnym błędem. Powyższa architektura eliminuje
je, sprawiając, że warstwy współdzielą wspólny fundament — istnieje dokładnie
jedno miejsce, w które należy zajrzeć, gdy autoryzacja zadziała (lub nie zadziała)
w nieoczekiwany sposób.

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — gramatyka, mechanizm dopasowujący, rejestr.
- [Nadpisania na poziomie użytkownika](./overrides.md) — addytywne uprawnienia i
  propagacja na żywo.
- [Warunki ABAC](./abac-conditions.md) — bramki nieoparte na uprawnieniach.
- [Mostek RLS](./rls-bridge.md) — egzekwowanie w warstwie bazy danych +
  obsługa permVer.
- [Ścieżka audytu](./audit-trail.md) — warstwa rozliczalności.
