---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna i oparta na S3 pamięć obiektowa za jednym kontraktem adaptera strumieniowego."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Moduł titan-storage {#titan-storage}

Pakiet `@omnitron-dev/titan-storage` udostępnia klasy `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`.
Odpowiada za bajty obiektów oraz cykl życia adaptera. Rekordy kont, autoryzacja,
najemcy, limity, linki udostępniania i metadane aplikacji pozostają po stronie kodu aplikacji.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Moduł rejestruje jeden wybrany adapter, wykorzystując zależności konfiguracji i loggera
frameworka Titan. Pakiet zawiera obecnie zależności S3 SDK; wybór lokalnego backendu
pozwala uniknąć inicjalizacji klienta S3, ale nie usuwa tych pakietów z instalacji.
Oba adaptery implementują ten sam serwerowy interfejs strumieniowy — nie jest to
klient do przesyłania plików z poziomu przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jeśli sekcja `storage.s3` nie jest zdefiniowana, adapter S3 odczytuje zmienne
środowiskowe `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` oraz `S3_BUCKET`.
Dane uwierzytelniające należy przekazywać poprzez konfigurację czasu uruchomienia.
Lokalna inicjalizacja rozwiązuje skonfigurowaną ścieżkę względem katalogu roboczego
aplikacji bez tworzenia plików. Pierwsza operacja na pamięci masowej tworzy i waliduje
katalog główny; współbieżne operacje współdzielą tę pracę. Nieużywany lokalny adapter
pozostawia więc system plików nietknięty, gdy aplikację obsługuje inny dostawca.
Błąd inicjalizacji jest przekazywany do każdego oczekującego wywołującego i operację
można ponowić po usunięciu problemu z pamięcią masową.

Inicjalizacja S3 tworzy klienta, a zamykanie go niszczy. Gdy adapter jest
zarejestrowany jako dostawca modułu, jego cyklem życia zarządza Titan. Kod
wywołujący, który konstruuje adapter bezpośrednio, musi samodzielnie wywołać
metody jego cyklu życia.

Metoda `exists()` zwraca `false` dla nieistniejącego obiektu. Błędy uprawnień,
niebezpieczne ścieżki oraz uszkodzone metadane nadal skutkują błędem. Obliczanie
zużycia przestrzeni kończy się niepowodzeniem w przypadku nieczytelnych katalogów,
zamiast zwracać pozornie kompletną sumę częściową. Trwałe dane należy przechowywać
poza odizolowanymi środowiskami uruchomieniowymi aplikacji oraz właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania należy przekazać do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter samodzielnie koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektów i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe udostępnianie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Zużycie przestrzeni | `getStorageInfo` |

Metoda `put` przyjmuje obiekt Node `Readable` lub `Buffer` oraz `PutOptions`;
metoda `get` zwraca strumień wraz z metadanymi zawartości i obsługuje zakresy bajtów
oraz odczyty warunkowe. Metoda `list` korzysta z tokenów kontynuacji i potrafi
grupować prefiksy. Wyniki kopiowania oraz przesyłania zawierają ETag i mogą
zawierać identyfikator wersji z backendu. Nie należy wnioskować o obsłudze
wersjonowania na podstawie opcjonalnego pola w wyniku.

### Strumieniowy odczyt/zapis oraz podpisane adresy URL {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Przebieg przesyłania wieloczęściowego {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

W przypadku lokalnej pamięci masowej usługa powinna mieć wyłączny dostęp do
zapisu w swoim katalogu głównym. Operacje na obiektach odrzucają ścieżki wychodzące
poza katalog główny oraz dowiązania symboliczne znajdujące się poniżej niego.
Katalog `.uploads` oraz pliki towarzyszące `.meta.json` należą wyłącznie do adaptera.
Kursor listowania jest powiązany z prefiksem i separatorem, dla których został wydany.
Pojedyncza strona wlicza do limitu `maxKeys` zarówno obiekty, jak i zgrupowane prefiksy.

Identyfikator przesyłania wieloczęściowego jest powiązany z oryginalnym kluczem
obiektu. Finalizacja waliduje podane numery części oraz znaczniki ETag i scala
obiekt w tym samym systemie plików przed zastąpieniem jego zawartości. Błędne
potwierdzenie części pozostawia poprzednią zawartość dostępną, a przesłane części
gotowe do ponowienia próby.

Przed zakończeniem przesyłania wieloczęściowego użyj metody `listParts`, aby
pobrać autorytatywne numery części i znaczniki ETag z backendu. Lokalne śledzenie
stanu przesyłania wieloczęściowego odbywa się w pamięci i jest tracone po restarcie
procesu — jeśli takie ograniczenie jest nieakceptowalne, należy użyć trwałego
backendu. Obsługa podpisanych adresów URL w lokalnym adapterze wymaga również
trasy dostarczania HTTP po stronie aplikacji. Raportowanie zużycia przestrzeni w S3
jest buforowane w pamięci podręcznej i nie stanowi atomowej blokady limitu.

## Granica aplikacji {#application-boundary}

Rozwiąż dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność
zasobów, politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych
w serwisach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie z faktu powodzenia
operacji na pamięci masowej. Błędy częściowego usunięcia muszą pozostać widoczne
dla zadań czyszczących.

Pełną listę eksportowanych typów znajdziesz w dokumentacji dotyczącej
[granic kompozycji](../../foundations/composition.md),
[współdzielonej polityki dostępu](../../auth/access-policy.md) oraz w
[indeksie API](../../reference/api-index.mdx).
