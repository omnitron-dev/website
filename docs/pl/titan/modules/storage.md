---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalny magazyn obiektów oraz S3 za wspólnym kontraktem adaptera strumieniowego."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Moduł titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` dostarcza `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`.
Odpowiada za bajty obiektów oraz cykl życia adaptera. Rekordy kont, autoryzacja,
najemcy, limity, linki udostępniania i metadane aplikacji pozostają po stronie kodu aplikacji.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

Moduł rejestruje jeden wybrany adapter, wykorzystując zależności konfiguracji i loggera
Titan. Pakiet zawiera obecnie zależności S3 SDK; wybór
lokalnego backendu pozwala uniknąć inicjalizacji klienta S3, ale nie usuwa tych
pakietów z instalacji. Oba adaptery implementują ten sam serwerowy
interfejs strumieniowy; nie jest to klient do przesyłania plików z poziomu przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Jeśli brak sekcji `storage.s3`, S3 odczytuje ze środowiska zmienne `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` oraz `S3_BUCKET`. Dane uwierzytelniające należy przekazywać poprzez
konfigurację czasu uruchomienia. Lokalna inicjalizacja rozwiązuje skonfigurowaną ścieżkę względem
katalogu roboczego aplikacji bez tworzenia plików. Pierwsza operacja na magazynie
tworzy i waliduje katalog główny; współbieżne operacje współdzielą tę pracę.
Nieużywany adapter lokalny pozostawia zatem system plików nietknięty, gdy aplikację
obsługuje inny dostawca. Błąd inicjalizacji dociera do każdego oczekującego
wywołującego i operację można ponowić po naprawieniu problemu z magazynem.

Inicjalizacja S3 tworzy klienta, a zamknięcie go niszczy. Własność cyklu życia
należy do Titan, gdy adapter jest zarejestrowany jako provider modułu. Wywołujący
tworzący adapter bezpośrednio musi samodzielnie zarządzać jego cyklem życia.

Metoda `exists()` zwraca `false` dla brakującego obiektu. Błędy uprawnień, niebezpieczne ścieżki
oraz uszkodzone metadane pozostają błędami. Obliczanie zajętości kończy się błędem w przypadku nieczytelnych
katalogów, zamiast zwracać pozornie kompletną sumę częściową.
Trwałe dane należy przechowywać poza zapieczętowanymi środowiskami uruchomieniowymi aplikacji oraz właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektów i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe udostępnianie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Wykorzystanie przestrzeni | `getStorageInfo` |

`put` przyjmuje strumień `Readable` lub `Buffer` z Node oraz `PutOptions`; `get` zwraca
strumień z metadanymi zawartości i obsługuje zakresy bajtów oraz odczyty warunkowe.
`list` wykorzystuje tokeny kontynuacji i może grupować prefiksy. Wyniki kopiowania i przesyłania
zawierają ETag i mogą zawierać identyfikator wersji z backendu. Nie wnioskuj o wersjonowaniu na podstawie
opcjonalnego pola w wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
i grupuje wywołania `deleteMany` w paczki po `1_000` kluczy (`S3_DELETE_BATCH`).

### Strumieniowy odczyt/zapis i podpisane adresy URL {#streaming-and-signed-urls}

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

### Przepływ przesyłania wieloczęściowego {#multipart-upload-flow}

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

W przypadku magazynu lokalnego przyznaj usłudze wyłączny dostęp do zapisu w jej katalogu głównym.
Operacje na obiektach odrzucają ścieżki wychodzące poza katalog główny oraz dowiązania symboliczne znajdujące się poniżej
niego. Katalog `.uploads` oraz pliki towarzyszące `.meta.json` należą do adaptera.
Kursor listowania jest powiązany z prefiksem i separatorem, które go utworzyły.
Strona wlicza do limitu `maxKeys` zarówno obiekty, jak i zgrupowane prefiksy.

Identyfikator przesyłania wieloczęściowego jest powiązany z jego oryginalnym kluczem obiektu. Finalizacja
waliduje przekazane numery części oraz tagi ETag i składa obiekt w
tym samym systemie plików przed zastąpieniem jego zawartości. Niepoprawne potwierdzenie części pozostawia
poprzednią zawartość dostępną, a przesłane części gotowe do ponowienia próby.

Użyj `listParts`, aby uzyskać autorytatywne numery części oraz tagi ETag z backendu
przed zakończeniem przesyłania wieloczęściowego. Lokalna ewidencja przesyłania wieloczęściowego jest przechowywana w pamięci
i przepada po restarcie procesu; użyj trwałego backendu, jeśli takie ograniczenie jest
nieakceptowalne. Obsługa podpisanych adresów URL w adapterze lokalnym wymaga również trasy dostarczania HTTP
po stronie aplikacji. Raportowanie użycia w S3 jest buforowane; nie stanowi ono atomowej bramki limitów.

## Granica aplikacji {#application-boundary}

Wyznacz dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność zasobów,
politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych w
serwisach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie z faktu powodzenia
operacji na magazynie. Błędy częściowego usuwania muszą pozostać widoczne dla zadań czyszczących.

Pełną listę eksportowanych typów znajdziesz w dokumentach [granice kompozycji](../../foundations/composition.md),
[współdzielona polityka dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx).
