---
id: "pl/foundations/composition"
slug: "/pl/docs/foundations/composition"
title: "Kompozycja i granice budowania"
description: "Najpierw wybieraj małe prymitywy, a następnie świadomie dokładaj warstwy transportu, interfejsy użytkownika i infrastrukturę."
locale: "pl"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Kompozycja i granice budowania {#composition-and-build-boundaries}

Wybieraj pakiety według odpowiedzialności. Współdzielona polityka domenowa powinna działać bez
kontenera serwera, a komponent przeglądarkowy nie powinien importować kodu bazy danych ani obsługi JWT.
Katalogi aplikacji, niezmienniki biznesowe oraz własność danych utrzymuj w
samej aplikacji. Adaptery frameworka dodawaj wyłącznie na granicy, która ich wymaga.

| Potrzeba | Najmniejszy właściwy punkt wejścia | Dodaj w razie potrzeby |
| --- | --- | --- |
| Role i decyzje dotyczące uprawnień | `@omnitron-dev/access` | Preset platformy, weryfikator sesji, adaptery zasobów |
| RPC w przeglądarce | `@omnitron-dev/netron-browser/client` | Powiązania z Reactem i narzędzia deweloperskie |
| Prymitywy interfejsu React | `@omnitron-dev/prism/ui` | Mapy, edytory, grafy wiedzy oraz ich punkty wejścia CSS |
| Proces usługi i DI | `@omnitron-dev/titan/application` | Uwierzytelnianie, baza danych, pamięć podręczna i inne moduły |
| Bajty obiektów | `@omnitron-dev/titan-storage` | Metadane aplikacji, limity, własność i udostępnianie |
| Nadzór nad procesami | `@omnitron-dev/omnitron` | Wdrażanie, telemetria i przepływy operacyjne |

## Zachowaj przenośność polityki {#keep-policy-portable}

Umieść definicje ról i katalog uprawnień we współdzielonym pakiecie aplikacji.
Serwer wykorzystuje go do egzekwowania dostępu, a interfejs użytkownika do dostosowywania dostępnych akcji. Wystawca
i weryfikator tokenów korzystają z tego samego rozwinięcia. Oddziel rangę od dziedziczenia, aby
niezależne możliwości nie zlały się w jedną drabinę hierarchii. Działające prymitywy znajdziesz w
[przewodniku po polityce dostępu](../auth/access-policy.md).

Adaptery tłumaczą uwierzytelniony kontekst oraz stan domeny na tę politykę.
Odpowiadają za izolację najemców, granice transakcji, unieważnianie pamięci podręcznej oraz
zachowanie w przypadku awarii. Nieudane wyszukanie nie może przypadkowo skutkować nieograniczonym
zestawem uprawnień. Nie traktuj nazw usług ani schematów aplikacji jako wartości domyślnych frameworka.

## Odizoluj kosztowne funkcje za granicą importu {#keep-expensive-features-behind-an-import-boundary}

Prymitywy interfejsu Prism importuj z `/ui`. Mapy, edytory badawcze lub grafy
wiedzy ładuj z ich własnych publicznych punktów wejścia dokładnie tam, gdzie dana funkcja jest używana. Jawnie
importuj powiązany arkusz stylów. Obsługiwane ścieżki wymieniono w [przewodniku Prism](../frontend/prism/index.md) oraz w
[indeksie API](../reference/api-index.mdx).

Dla współdzielonych kontraktów używaj `import type`. Unikaj współdzielonych plików typu barrel, które reeksportują
zarówno politykę przeglądarkową, jak i adaptery Node: ewaluacja takiego pliku może wciągnąć kod
serwerowy do paczki przeglądarkowej. Obsługiwaną granicę stanowi pole `exports` w manifeście pakietu;
katalog źródłowy nie staje się automatycznie publiczną ścieżką importu.

## Zweryfikuj artefakt {#verify-the-artifact}

Sprawdzanie typów potwierdza jedynie ich zgodność. Zbuduj również rzeczywiste punkty wejścia dla przeglądarki i serwera,
przeanalizuj wchodzące w ich skład moduły oraz przetestuj spakowany pakiet po stronie
konsumentów. Osobno mierz odizolowane zestawy testowe i całe chunki aplikacji.
Utrzymuj budżet regresji rozmiaru dla małych prymitywów i weryfikuj działanie tree shakingu,
zamiast zakładać, że `sideEffects: false` gwarantuje optymalny wynik w paczce każdego konsumenta.

Podczas prac nad frameworkiem korzystaj z zależności workspace. W przypadku konsumenta przed
publikacją w rejestrze przenośność między maszynami zapewnia zapisane w repozytorium archiwum pakietu ze skrótem zawartości i
plikiem lockfile. Lokalny symlink bezwzględny jest wyłącznie udogodnieniem deweloperskim,
a nie powtarzalną zależnością wydaniową.
