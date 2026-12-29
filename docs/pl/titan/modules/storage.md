---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna i oparta na S3 pamięć obiektowa za jednym kontraktem adaptera strumieniowego."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Moduł titan-storage {#titan-storage}

Pakiet `@omnitron-dev/titan-storage` udostępnia interfejs `StorageAdapter`, klasy `LocalAdapter` i `S3Adapter`, moduł `StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`.
Odpowiada za bajty obiektów oraz cykl życia adaptera. Rekordy kont, autoryzacja, najemcy, limity (quoty), linki udostępniania i metadane aplikacji pozostają w kodzie aplikacji.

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

Moduł udostępnia metodę `StorageModule.forRoot({ backend: 's3' | 'local' })` (bez opcji `forRootAsync` ani `isGlobal`) i rejestruje jeden wybrany adapter z wykorzystaniem zależności konfiguracji oraz loggera platformy Titan. Pakiet obecnie zawiera zależności S3 SDK; wybór lokalnego backendu pozwala uniknąć inicjalizacji klienta S3, ale nie usuwa tych pakietów z instalacji. Oba adaptery implementują ten sam serwerowy interfejs strumieniowy — nie jest to klient do przesyłania plików z poziomu przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jeśli sekcja `storage.s3` jest nieobecna, adapter S3 odczytuje ze środowiska zmienne `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` oraz `S3_BUCKET` — wszystkie cztery zmienne muszą być ustawione, w przeciwnym razie inicjalizacja rzuci wyjątek. Poświadczenia należy dostarczać poprzez konfigurację uruchomieniową. Lokalna inicjalizacja rozwiązuje skonfigurowaną ścieżkę względem katalogu roboczego aplikacji bez tworzenia plików. Dopiero pierwsza operacja na pamięci masowej tworzy i waliduje katalog główny; współbieżne operacje współdzielą tę pracę. Nieużywany adapter lokalny pozostawia więc system plików nienaruszony, gdy aplikację obsługuje inny dostawca. Błąd inicjalizacji dociera do wszystkich oczekujących wywołań i operację można ponowić po usunięciu problemu z pamięcią masową.

Inicjalizacja S3 tworzy swojego klienta, a zamknięcie (teardown) go niszczy. Zarządzanie cyklem życia należy do platformy Titan, gdy adapter jest zarejestrowany jako provider modułu. Kod wywołujący, który konstruuje adapter bezpośrednio, musi samodzielnie zarządzać jego cyklem życia.

Metoda `LocalAdapter.exists()` zwraca `false` dla brakującego obiektu, pozwalając jednocześnie na propagację błędów uprawnień, niebezpiecznych ścieżek i uszkodzonych metadanych jako wyjątków.
`S3Adapter.exists()` zwraca `false` przy dowolnym błędzie `HeadObject` (w tym błędach uwierzytelniania, uprawnień lub sieci), dlatego wywołaj bezpośrednio `head()`, gdy musisz odróżnić brakujące obiekty od błędów transportu lub poświadczeń. Obliczanie zajętości kończy się błędem przy nieczytelnych katalogach, zamiast zwracać pozornie kompletną sumę częściową. Dane trwałe należy przechowywać poza zamkniętymi (sealed) środowiskami uruchomieniowymi aplikacji oraz właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter sam koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektu i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe dostarczanie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Zajętość | `getStorageInfo` |

Metoda `put` przyjmuje strumień Node `Readable` lub `Buffer` oraz `PutOptions`; `get` zwraca strumień wraz z metadanymi zawartości oraz obsługuje zakresy bajtów i odczyty warunkowe.
`list` korzysta z tokenów kontynuacji i potrafi grupować prefiksy. Wyniki kopiowania oraz przesyłania zawierają ETag i mogą zawierać identyfikator wersji z backendu. Nie należy wnioskować o włączeniu wersjonowania na podstawie opcjonalnego pola w wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms (`STORAGE_INFO_CACHE_TTL`), grupuje wywołania `deleteMany` w paczki po `1_000` kluczy (`S3_DELETE_BATCH`) oraz zwraca `contentType: ''` dla wpisów z `list()` (aby uzyskać zapisany typ zawartości, użyj `head()`). W przypadku `LocalAdapter` metoda `put()` oblicza MD5 ETag i ignoruje `checksumSHA256` / `contentLength`; `get()` rzuca `new Error('Not Modified')` przy niezgodności warunku; `list()` przyjmuje domyślnie `maxKeys` równe `1000` (rzucając `RangeError` dla nieprawidłowych wartości); `uploadPart()` waliduje `partNumber` w zakresie `1..10000`; a `getSignedUrl()` zwraca zastępczy lokalny URI `file` zawierający parametr `?expires=<ms>`.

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

W przypadku pamięci lokalnej nadaj usłudze wyłączne uprawnienia do zapisu w jej katalogu głównym.
Operacje na obiektach odrzucają ścieżki wychodzące poza katalog główny oraz dowiązania symboliczne znajdujące się poniżej niego. Katalog `.uploads` oraz pliki poboczne `.meta.json` należą wyłącznie do adaptera.
Kursor listowania jest powiązany z prefiksem i separatorem, dla których został wystawiony.
Strona zlicza zarówno obiekty, jak i zgrupowane prefiksy w ramach limitu `maxKeys`.

Identyfikator przesyłania wieloczęściowego jest powiązany z jego oryginalnym kluczem obiektu. Finalizacja waliduje przekazane numery części oraz wartości ETag i składa obiekt w tym samym systemie plików przed zastąpieniem jego zawartości. Nieprawidłowe potwierdzenie części pozostawia poprzednią zawartość dostępną, a przesłane części gotowe do ponowienia próby.

Użyj `listParts`, aby uzyskać autorytatywne numery części i wartości ETag z backendu przed zakończeniem przesyłania wieloczęściowego. Lokalna ewidencja przesyłania wieloczęściowego jest przechowywana w pamięci i ginie po restarcie procesu; użyj trwałego backendu, jeśli takie ograniczenie jest nieakceptowalne. Zachowanie podpisanych adresów URL w adapterze lokalnym wymaga również trasy dostarczania HTTP po stronie aplikacji. Raportowanie zajętości w S3 jest buforowane; nie stanowi ono atomowej bramki limitów.

## Granica aplikacji {#application-boundary}

Rozstrzygnij dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność zasobów, politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych w serwisach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie na podstawie pomyślnie zakończonej operacji na pamięci masowej. Błędy częściowego usunięcia muszą pozostać widoczne dla zadań czyszczących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[współdzieloną politykę dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby zapoznać się z pełną listą eksportowanych typów.
