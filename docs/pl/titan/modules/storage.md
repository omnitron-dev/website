---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna pamięć obiektowa i S3 za jednym kontraktem adaptera strumieniowego."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Moduł titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` dostarcza `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`.
Zarządza bajtami obiektów i cyklem życia adaptera. Rekordy kont, autoryzacja,
tenanci, limity przydziału, linki udostępniania oraz metadane aplikacji pozostają w kodzie aplikacji.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Moduł rejestruje jeden wybrany adapter, korzystając z zależności konfiguracji
i loggera dostarczanych przez Titan. Pakiet zawiera obecnie zależności S3 SDK;
wybór lokalnego backendu pozwala uniknąć inicjalizacji klienta S3, ale nie usuwa
tych pakietów z instalacji. Oba adaptery implementują ten sam serwerowy interfejs
strumieniowy; nie jest to klient przesyłania plików po stronie przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jeśli `storage.s3` nie jest obecne, S3 odczytuje ze środowiska zmienne
`S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` oraz `S3_BUCKET`. Dane
uwierzytelniające należy przekazywać poprzez konfigurację uruchomieniową.
Inicjalizacja lokalna rozwiązuje skonfigurowaną ścieżkę względem katalogu
roboczego aplikacji bez tworzenia plików. Pierwsza operacja na pamięci tworzy
i weryfikuje katalog główny; współbieżne operacje współdzielą tę pracę.
Nieużywany lokalny adapter pozostawia więc system plików nienaruszony, gdy
aplikację obsługuje inny dostawca. Nieudana inicjalizacja dociera do każdego
oczekującego wywołującego i może zostać ponowiona po usunięciu problemu z pamięcią.

Inicjalizacja S3 tworzy klienta; wyłączenie (teardown) go niszczy. Odpowiedzialność
za cykl życia należy do Titan, gdy adapter jest zarejestrowany jako dostawca
modułu. Wywołujący konstruujący adapter bezpośrednio musi samodzielnie wywołać
jego cykl życia.

`exists()` zwraca `false` dla brakującego obiektu. Błędy uprawnień,
niebezpieczne ścieżki oraz uszkodzone metadane pozostają błędami. Obliczanie
zużycia kończy się niepowodzeniem przy nieczytelnych katalogach, zamiast zwracać
pozornie kompletny wynik częściowy. Trwałe dane należy przechowywać poza
odizolowanymi środowiskami uruchomieniowymi aplikacji oraz właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter sam koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektu i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe dostarczanie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Zużycie | `getStorageInfo` |

`put` akceptuje strumień Node `Readable` lub `Buffer` oraz `PutOptions`;
`get` zwraca strumień z metadanymi zawartości i obsługuje zakresy bajtów oraz
odczyty warunkowe. `list` wykorzystuje tokeny kontynuacji i może grupować
prefiksy. Wyniki kopiowania i przesyłania zawierają ETag i mogą zawierać
identyfikator wersji backendu. Nie należy wnioskować o wersjonowaniu na podstawie
opcjonalnego pola wyniku.

W przypadku pamięci lokalnej należy zapewnić usłudze wyłączny dostęp do zapisu
w jej katalogu głównym. Operacje na obiektach odrzucają ścieżki wychodzące poza
katalog główny oraz dowiązania symboliczne znajdujące się poniżej niego. Katalog
`.uploads` oraz pliki towarzyszące `.meta.json` należą do adaptera. Kursor
listowania jest przypisany do prefiksu i separatora, które go wystawiły.
Strona zlicza zarówno obiekty, jak i zgrupowane prefiksy w ramach limitu `maxKeys`.

Identyfikator przesyłania wieloczęściowego jest powiązany z oryginalnym kluczem
obiektu. Finalizacja weryfikuje dostarczone numery części oraz wartości ETag
i składa obiekt w tym samym systemie plików przed zastąpieniem jego zawartości.
Błędne potwierdzenie części pozostawia poprzednią zawartość dostępną, a przesłane
części gotowe do ponowienia.

Użyj `listParts`, aby uzyskać z backendu autorytatywne numery części i wartości
ETag przed ukończeniem przesyłania wieloczęściowego. Lokalna ewidencja
przesyłania wieloczęściowego jest przechowywana w pamięci i ulega utracie przy
restarcie procesu; użyj trwałego backendu, gdy takie ograniczenie jest
nieakceptowalne. Obsługa podpisanych adresów URL przez lokalny adapter wymaga
również odpowiedniej trasy dostarczania HTTP w aplikacji. Raportowanie zużycia S3
jest buforowane w pamięci podręcznej; nie stanowi atomowej bramki limitu.

## Granica aplikacji {#application-boundary}

Rozwiąż dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność
zasobów, politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych
w usługach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie z pomyślnej operacji
na pamięci. Błędy częściowego usuwania muszą pozostać widoczne dla zadań czyszczących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[wspólną politykę dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby zapoznać się z pełną listą eksportowanych typów.
