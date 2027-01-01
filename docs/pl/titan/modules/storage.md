---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna i S3 pamięć obiektowa za jednym strumieniowym kontraktem adaptera."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Moduł titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` dostarcza `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` oraz token wstrzykiwania
`STORAGE_ADAPTER`. Odpowiada on za bajty obiektów oraz cykl życia adaptera.
Rekordy kont, autoryzacja, najemcy, limity, linki udostępniania i metadane
aplikacji pozostają w kodzie aplikacji.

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
`forRootAsync` ani `isGlobal`) i rejestruje jeden wybrany adapter przy użyciu
zależności konfiguracji oraz loggera Titan. Pakiet obecnie zawiera zależności S3
SDK; wybór lokalnego backendu pozwala uniknąć inicjalizacji klienta S3, ale nie
usuwa tych pakietów z instalacji. Oba adaptery implementują ten sam serwerowy
interfejs strumieniowy; nie jest to klient do przesyłania plików z poziomu
przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jeśli brakuje `storage.s3`, S3 odczytuje zmienne środowiskowe `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` oraz `S3_BUCKET` — wszystkie cztery zmienne
muszą być ustawione, w przeciwnym razie inicjalizacja rzuci wyjątek. Dane
uwierzytelniające należy przekazywać poprzez konfigurację uruchomieniową.
Inicjalizacja lokalna rozwiązuje skonfigurowaną ścieżkę względem katalogu
roboczego aplikacji bez tworzenia plików. Pierwsza operacja na magazynie tworzy
i weryfikuje katalog główny; współbieżne operacje współdzielą tę pracę.
Nieużywany adapter lokalny pozostawia więc system plików nietknięty, gdy
aplikację obsługuje inny dostawca. Nieudana inicjalizacja dociera do każdego
oczekującego wywołującego i może zostać ponowiona po naprawieniu problemu
z pamięcią masową.

Inicjalizacja S3 tworzy dwóch klientów SDK współdzielących jedną pulę gniazd
HTTP — standardowego klienta z mechanizmem ponowień oraz dedykowanego klienta
jednopróbowego dla zapisów z `singleAttempt: true` — i nie loguje żadnych
wartości bucketów ani punktów końcowych. `toJSON()` zwraca `{ backend: 's3' }`,
dzięki czemu serializacja adaptera nie może ujawnić konfiguracji, danych
uwierzytelniających ani klientów. `onDestroy()` niszczy obu klientów i czyści
aktywne miejsce docelowe. Własność cyklu życia należy do Titan, gdy adapter
jest zarejestrowany jako dostawca modułu. Wywołujący konstruujący adapter
bezpośrednio musi sam zarządzać jego cyklem życia.

### Przypinanie docelowego punktu S3 {#pinning-an-s3-destination}

Gdy operacje na pamięci masowej muszą kierować ruch wyłącznie do jednego
zweryfikowanego bucketa i punktu końcowego — nigdy do domyślnego punktu
końcowego AWS ani zmodyfikowanej konfiguracji uruchomieniowej — przypnij obiekt
`S3Destination` (`endpoint`, `bucket`, `region`, `forcePathStyle`) wczytany
z niezależnego, zaufanego planu:

- `S3Adapter.createVerified(config, logger, expected)` inicjalizuje nowy adapter
  i weryfikuje jego aktywną trasę bez wykonywania zapytań sieciowych, niszcząc
  adapter w przypadku niepowodzenia weryfikacji (wywołujący nadal odpowiada za
  `onDestroy()`).
- Na adapterze wstrzykniętym przez DI zawęź typ za pomocą
  `storage instanceof S3Adapter` i wywołaj
  `storage.assertDestination(expected)` po inicjalizacji.
- `endpoint` musi być jawnym, pozbawionym danych uwierzytelniających adresem
  origin HTTP lub HTTPS (bez userinfo, prefiksu ścieżki, ciągu zapytania ani
  fragmentu); `bucket`, `region` (domyślnie `'us-east-1'`) oraz
  `forcePathStyle` (domyślnie `true`) muszą być dokładnie zgodne.
- Po przypięciu warstwa pośrednia weryfikuje zarówno bieżącą konfigurację, jak
  i rozwiązane żądanie HTTP (`protocol`, `hostname`, `port` oraz prefiks
  ścieżki bucketa) przed każdym wysłaniem przez SDK — **w tym przy
  ponowieniach**, `getSignedUrl()` oraz `getStorageInfo()` (nawet przed
  zwróceniem buforowanego użycia).
- Każda niezgodność miejsca docelowego, nieprawidłowa trasa lub dryf
  konfiguracji rzuca oczyszczony błąd
  `S3 destination is unavailable or has changed` bez ujawniania danych
  uwierzytelniających, adresów URL czy nazw bucketów. Przypięty adapter odrzuca
  ponowną inicjalizację (`onInit()` rzuca wyjątek nawet po `onDestroy()`); po
  zmianie ustawień lub rotacji poświadczeń utwórz nowy `S3Adapter`.

Przypięcie weryfikuje rozwiązaną trasę żądania względem oczekiwanego planu; nie
jest w stanie zidentyfikować, co znajduje się za nazwą DNS lub serwerem proxy,
anulować już wysłanego żądania ani potwierdzić uprawnień wywołującego.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Zarówno `LocalAdapter.exists()`, jak i `S3Adapter.exists()` zwracają `false`
**wyłącznie** w przypadku brakującego obiektu (`ENOENT` lokalnie; HTTP 404
`NotFound` lub `NoSuchKey` w S3), pozwalając na propagację błędów uprawnień
(403), niebezpiecznych ścieżek, awarii połączenia oraz niejednoznacznych
błędów. Obliczanie użycia kończy się niepowodzeniem przy nieczytelnych
katalogach, zamiast zwracać pozornie kompletny wynik częściowy. Przechowuj
trwałe dane poza odizolowanymi środowiskami uruchomieniowymi aplikacji oraz
właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty obiektu i metadane | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy |
| Tymczasowe dostarczanie | `getSignedUrl` |
| Wysyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Użycie | `getStorageInfo` |

`put` przyjmuje strumień Node `Readable` lub `Buffer` oraz `PutOptions`; `get`
zwraca strumień z metadanymi zawartości i obsługuje zakresy bajtów oraz odczyty
warunkowe. `list` używa tokenów kontynuacji i potrafi grupować prefiksy. Wyniki
kopiowania i wysyłania zawierają ETag i mogą zawierać identyfikator wersji
z backendu. Nie wnioskuj o wersjonowaniu na podstawie opcjonalnego pola wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` oraz `head(key, { signal })` akceptują `AbortSignal`
zarówno w `S3Adapter`, jak i `LocalAdapter`: przerwanie anuluje oczekujące
żądania SDK lub systemu plików, niszczy nieodebrany strumień S3 w trakcie
przesyłania nagłówków i zatrzymuje zwrócony strumień (w tym odczyty zakresów
bajtów).

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms
(`STORAGE_INFO_CACHE_TTL`), łączy współbieżne zimne skanowania bucketa od
różnych wywołujących (wypełniając pamięć podręczną dopiero po pełnym przejściu,
zwracając płytkie kopie oraz przerywając aktywne skanowania przy `onDestroy()`
lub ponownej inicjalizacji), odrzuca brakujące, puste, cykliczne lub
niepostępujące tokeny paginacji S3 w `list()`, `listParts()`
i `getStorageInfo()`, a także zwraca `contentType: ''` dla wpisów z `list()`
(użyj `head()`, aby uzyskać zapisany typ zawartości). Liczniki transportu
odczytu S3 oraz kolejki gniazd agenta HTTP możesz sprawdzać poprzez
`S3Adapter.getReadMetrics(): S3ReadMetrics` (udostępniającą numeryczne
`S3ReadCounters` dla `GET`/`HEAD`/`LIST` oraz `pool: { active, idle, queued }`,
z wyłączeniem `ListParts` i anulowanych oczekujących, bez kluczy, bucketów,
punktów końcowych ani nagłówków). W `LocalAdapter` metoda `put()` oblicza MD5
ETag i ignoruje `checksumSHA256`, `contentLength` oraz `singleAttempt`; `get()`
rzuca `new Error('Not Modified')` przy niezgodności warunkowej; `list()` domyślnie
ustawia `maxKeys` na `1000` (rzucając `RangeError` dla nieprawidłowych wartości);
`uploadPart()` waliduje `partNumber` w zakresie `1..10000`; natomiast
`getSignedUrl()` zwraca zastępczy lokalny URI `file` zawierający
`?expires=<ms>`.

### Jednopróbowe wysyłanie do S3 {#single-attempt-s3-uploads}

Przekaż `singleAttempt: true` w `PutOptions`, gdy wysyłanie należy do zadania
kontrolowanego pod kątem pojemności lub śledzonego pod kątem idempotencji i S3
SDK nie może automatycznie ponawiać `PutObject`. Adapter wysyła takie żądanie
przez swojego odizolowanego klienta (`maxAttempts: 1`,
`followRegionRedirects: false`) bez wpływu na zwykłe operacje PUT, odczyty,
kopiowania, wysyłania wieloczęściowe czy współbieżnych wywołujących.

- **Odrzucenia przed wysłaniem lub jawne** propagują bez zmian: błędy
  walidacji, podpisywania lub przypiętego miejsca docelowego przed wysłaniem
  w sieć, kody HTTP `3xx` (w tym `301`/`307` bez podążania za
  przekierowaniami), jawne kody `4xx` z wyjątkiem `408`, HTTP `507` oraz
  `XMinioStorageFull`.
- **Niejednoznaczne awarie po wysłaniu** (zerwane połączenia, `408`, `5xx` inne
  niż `507`/`XMinioStorageFull`) rzucają `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, z zachowanym `cause`; `error.key` zwraca
  klucz obiektu, utrzymując go jednocześnie poza `error.message` i serializacją
  JSON).
- **Brakujący lub pusty ETag** przy udanym żądaniu z `singleAttempt: true`
  rzuca `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`,
  nie jest to `S3PutOutcomeUnknownError`). Zwykłe operacje PUT zachowują swoje
  dotychczasowe zachowanie polegające na zwracaniu `{ etag }`.

Zapisz unikalny klucz obiektu, identyfikator operacji oraz oczekiwany skrót
przed wysłaniem, uzgadniaj niepewne wyniki za pomocą `head(key)` i `get(key)`
na tym samym adapterze oraz polegaj na trwałych dowodach po stronie aplikacji,
zamiast traktować błąd wysyłania lub kolejny odczyt jako dowód zatwierdzenia
w aplikacji. `singleAttempt` ogranicza wyłącznie ponowienia po stronie SDK — nie
zapobiega powtórzeniom po stronie wywołującego ani ponowieniom serwera proxy.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Potwierdzenia usuwania zbiorczego {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` wykonuje z góry migawkę i deduplikuje `keys`
(modyfikacja tablicy wejściowej po wywołaniu nie ma żadnego efektu; zachowana
zostaje dokładna, dosłowna pisownia kluczy) oraz waliduje, czy każdy wpis jest
niepustym ciągiem znaków przed wysłaniem jakiejkolwiek paczki
(`Invalid S3 deletion key`). Klucze są wysyłane w paczkach po `1_000` sztuk
(`S3_DELETE_BATCH`, `Quiet: false`), a każdy żądany klucz w danej paczce musi
pojawić się **dokładnie raz** w `Deleted` oraz `Errors` z identyczną pisownią:

- Brakujące klucze kończą się odrzuceniem z błędem
  `Incomplete S3 deletion result`.
- Puste, zduplikowane, sprzeczne (zarówno w `Deleted`, jak i `Errors`) lub
  niezwiązane klucze kończą się odrzuceniem z błędem
  `Unexpected or repeated S3 deletion result`.
- Błędy poszczególnych kluczy w ostateczności przyjmują wartość
  `Message || Code || 'Deletion failed'`.

Odrzucenie przerywa operację natychmiast przed wysłaniem jakiejkolwiek kolejnej
paczki. Wcześniejsze paczki mogły już usunąć obiekty, dlatego wywołujący muszą
uzgodnić wcześniejsze klucze w razie odrzucenia oraz zawsze sprawdzać `errors`,
gdy obietnica zakończy się powodzeniem.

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

### Przepływ wysyłania wieloczęściowego {#multipart-upload-flow}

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

W przypadku pamięci lokalnej przyznaj usłudze wyłączny dostęp do zapisu w jej
katalogu głównym. Operacje na obiektach odrzucają ścieżki wychodzące poza
katalog główny oraz dowiązania symboliczne znajdujące się poniżej niego.
Katalog `.uploads` i pliki pomocnicze `.meta.json` należą do adaptera. Kursor
listowania jest przypisany do prefiksu oraz separatora, które go wygenerowały.
Strona wlicza do `maxKeys` zarówno obiekty, jak i zgrupowane prefiksy.

Identyfikator wysyłania wieloczęściowego jest powiązany ze swoim oryginalnym
kluczem obiektu. Finalizacja waliduje przekazane numery części oraz tagi ETag
i składa obiekt w tym samym systemie plików przed zastąpieniem jego zawartości.
Błędne potwierdzenie części pozostawia poprzednią zawartość dostępną,
a przesłane części gotowe do ponowienia.

Użyj `listParts`, aby pobrać z backendu autorytatywne numery części i tagi ETag
przed zakończeniem wysyłania wieloczęściowego. Lokalna ewidencja wysyłania
wieloczęściowego jest przechowywana w pamięci i ginie po restarcie procesu;
jeśli takie ograniczenie jest nieakceptowalne, użyj trwałego backendu. Obsługa
podpisanych adresów URL przez adapter lokalny wymaga również trasy
dostarczania HTTP po stronie aplikacji. Raportowanie użycia w S3 jest buforowane;
nie stanowi ono atomowej bramki limitów.

## Granica aplikacji {#application-boundary}

Rozwiąż dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność
zasobów, politykę dostępu, limity wysyłania oraz transakcyjne zmiany metadanych
w usługach aplikacji. Nigdy nie wyprowadzaj autoryzacji wyłącznie z faktu
powodzenia operacji na magazynie. Błędy częściowego usuwania muszą pozostać
widoczne dla zadań czyszczących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[współdzieloną politykę dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby zapoznać się z pełnym
zestawem eksportowanych typów.
