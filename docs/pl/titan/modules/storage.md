---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Pamięć obiektowa titan-storage"
description: "Lokalna pamięć obiektowa oraz S3 za jednym strumieniowym kontraktem adaptera."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Pamięć obiektowa titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` udostępnia `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`.
Odpowiada za bajty obiektów oraz cykl życia adaptera. Rekordy kont, autoryzacja,
tenanci, limity (quotas), linki udostępniania oraz metadane aplikacji pozostają po stronie kodu aplikacji.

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

Moduł udostępnia `StorageModule.forRoot({ backend: 's3' | 'local' })` (bez opcji
`forRootAsync` ani `isGlobal`) i rejestruje jeden wybrany adapter z użyciem
zależności konfiguracji i loggera Titan. Pakiet zawiera obecnie zależności S3
SDK; wybór lokalnego backendu pozwala uniknąć inicjalizacji klienta S3,
ale nie usuwa tych pakietów z instalacji. Oba adaptery implementują
ten sam serwerowy interfejs strumieniowy; nie jest to klient do przesyłania z poziomu przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Local | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jeśli brak `storage.s3`, S3 odczytuje ze środowiska zmienne `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` oraz `S3_BUCKET` — wszystkie cztery zmienne muszą
być ustawione, w przeciwnym razie inicjalizacja rzuci wyjątek. Dane uwierzytelniające należy przekazywać przez
konfigurację uruchomieniową (runtime). Inicjalizacja lokalna rozwiązuje skonfigurowaną ścieżkę względem
katalogu roboczego aplikacji bez tworzenia plików. Pierwsza operacja na pamięci
tworzy i waliduje katalog główny; współbieżne operacje współdzielą tę pracę.
Nieużywany adapter lokalny pozostawia więc system plików nienaruszony, gdy inny
dostawca obsługuje aplikację. Nieudana inicjalizacja dociera do każdego oczekującego
wywołującego i można ją ponowić po naprawieniu problemu z pamięcią.

Inicjalizacja S3 tworzy jego klienta; zamknięcie (teardown) go niszczy. Zarządzanie cyklem życia
należy do Titan, gdy adapter jest zarejestrowany jako dostawca modułu. Wywołujący
konstruujący adapter bezpośrednio musi samodzielnie wywoływać jego cykl życia.

Zarówno `LocalAdapter.exists()`, jak i `S3Adapter.exists()` zwracają `false` **wyłącznie**
dla brakującego obiektu (`ENOENT` lokalnie; HTTP 404 `NotFound` lub `NoSuchKey` w
S3), pozwalając jednocześnie na propagację błędów uprawnień (403), niebezpiecznych ścieżek, błędów połączenia
oraz niejednoznacznych błędów. Obliczanie użycia
kończy się błędem na nieczytelnych katalogach zamiast zwracać pozornie
kompletną sumę częściową. Trwałe dane należy utrzymywać poza zapieczętowanymi środowiskami uruchomieniowymi aplikacji oraz
właściciela wykonania (execution-owner).

## Operacje {#operations}

Podczas kopiowania przekaż oryginalny klucz obiektu do adaptera S3. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektów i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe udostępnianie | `getSignedUrl` |
| Przesyłanie wieloczęściowe (multipart) | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Użycie | `getStorageInfo` |

`put` przyjmuje strumień Node `Readable` lub `Buffer` oraz `PutOptions`; `get` zwraca
strumień z metadanymi zawartości oraz obsługuje zakresy bajtów i odczyty warunkowe.
`list` korzysta z tokenów kontynuacji i potrafi grupować prefiksy. Wyniki kopiowania oraz przesyłania
zawierają ETag i mogą zawierać identyfikator wersji backendu. Nie należy wnioskować o wersjonowaniu na podstawie
opcjonalnego pola wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` oraz `head(key, { signal })` przyjmują `AbortSignal` zarówno
w `S3Adapter`, jak i `LocalAdapter`: przerwanie anuluje oczekujące żądania SDK lub systemu plików,
niszczy nieodebrany strumień S3 w trakcie nagłówków i zatrzymuje zwrócony
strumień (w tym odczyty zakresów bajtów).

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
łączy współbieżne zimne skanowania bucketa pomiędzy wywołującymi (wypełniając pamięć podręczną dopiero
po pełnym przejściu, zwracając płytkie kopie oraz przerywając aktywne skanowania przy
`onDestroy()` lub ponownej inicjalizacji), grupuje wywołania `deleteMany` w partie po `1_000` kluczy
(`S3_DELETE_BATCH`), odrzuca brakujące, puste, cykliczne lub nieposuwające się do przodu tokeny
paginacji S3 w `list()`, `listParts()` oraz `getStorageInfo()`, a także
zwraca `contentType: ''` dla wpisów `list()` (użyj `head()`, aby pobrać zapisany typ
zawartości). Liczniki transportu odczytu S3 oraz kolejki gniazd agenta HTTP można sprawdzać poprzez
`S3Adapter.getReadMetrics(): S3ReadMetrics` (udostępniający numeryczne `S3ReadCounters`
dla `GET`/`HEAD`/`LIST` oraz `pool: { active, idle, queued }`, z wyłączeniem
`ListParts` i anulowanych oczekujących, bez żadnych kluczy, bucketów, endpointów ani nagłówków). W `LocalAdapter` metoda `put()` oblicza MD5 ETag i ignoruje
`checksumSHA256` / `contentLength`; `get()` rzuca `new Error('Not Modified')`
przy niezgodności warunkowej; `list()` przyjmuje domyślnie `maxKeys` równe `1000` (rzucając
`RangeError` dla nieprawidłowych wartości); `uploadPart()` waliduje `partNumber` w zakresie `1..10000`; a `getSignedUrl()`
zwraca zastępczy lokalny URI `file` zawierający `?expires=<ms>`.

### Strumieniowy odczyt/zapis i podpisane URL-e {#streaming-and-signed-urls}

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

Dla pamięci lokalnej należy przyznać usłudze wyłączny dostęp do zapisu w jej katalogu głównym.
Operacje na obiektach odrzucają ścieżki wychodzące poza katalog główny oraz dowiązania symboliczne poniżej
niego. Katalog `.uploads` oraz pliki poboczne `.meta.json` należą do adaptera.
Kursor listowania należy do prefiksu i separatora (delimiter), które go wystawiły.
Strona zlicza zarówno obiekty, jak i zgrupowane prefiksy do limitu `maxKeys`.

Identyfikator przesyłania wieloczęściowego jest powiązany z oryginalnym kluczem obiektu. Finalizacja
waliduje dostarczone numery części oraz tagi ETag i składa obiekt w
tym samym systemie plików przed zastąpieniem jego zawartości. Błędne potwierdzenie części pozostawia
poprzednią zawartość dostępną, a przesłane części gotowe do ponowienia.

Użyj `listParts`, aby uzyskać autorytatywne numery części i tagi ETag z backendu
przed zakończeniem przesyłania wieloczęściowego. Lokalna ewidencja przesyłania wieloczęściowego znajduje się w pamięci operacyjnej
i jest tracona po restarcie procesu; użyj trwałego backendu, jeśli takie ograniczenie jest
nieakceptowalne. Zachowanie podpisanych URL-i adaptera lokalnego wymaga również trasy dostarczania HTTP
po stronie aplikacji. Raportowanie użycia S3 jest buforowane; nie stanowi atomowej bramki limitów.

## Granica aplikacji {#application-boundary}

Rozwiąż dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność zasobów,
politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych w
usługach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie z pomyślnej
operacji na pamięci. Błędy częściowego usuwania muszą pozostać widoczne dla zadań czyszczących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[współdzielona polityka dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby poznać pełne eksportowane typy.
