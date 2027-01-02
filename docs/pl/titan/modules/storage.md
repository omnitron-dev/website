---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna i S3 pamięć obiektowa za jednym kontraktem strumieniowego adaptera."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# Moduł titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` udostępnia `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`. Odpowiada za bajty
obiektów i cykl życia adaptera. Rekordy kont, autoryzacja, najemcy, limity
(quotas), linki udostępniania oraz metadane aplikacji pozostają po stronie kodu
aplikacji.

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

Moduł udostępnia metodę `StorageModule.forRoot({ backend: 's3' | 'local' })` (bez
opcji `forRootAsync` ani `isGlobal`) i rejestruje jeden wybrany adapter z
wykorzystaniem zależności konfiguracji oraz loggera z Titan. Pakiet obecnie
zawiera zależności S3 SDK; wybór lokalnego backendu pozwala uniknąć inicjalizacji
klienta S3, ale nie usuwa tych pakietów z instalacji. Oba adaptery implementują
ten sam serwerowy interfejs strumieniowy; nie jest to przeglądarkowy klient do
przesyłania plików.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jeśli sekcja `storage.s3` nie jest obecna, S3 odczytuje ze środowiska zmienne
`S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` oraz `S3_BUCKET` — wszystkie
cztery zmienne muszą być ustawione, w przeciwnym razie inicjalizacja rzuci
wyjątek. Przekazuj dane uwierzytelniające poprzez konfigurację uruchomieniową.
Inicjalizacja lokalna rozwiązuje skonfigurowaną ścieżkę względem katalogu
roboczego aplikacji bez tworzenia plików. Dopiero pierwsza operacja na pamięci
masowej tworzy i waliduje katalog główny; współbieżne operacje współdzielą tę
pracę. Nieużywany lokalny adapter pozostawia więc system plików nietknięty, gdy
aplikację obsługuje inny dostawca. Błąd inicjalizacji dociera do każdego
oczekującego wywołującego i można go ponowić po usunięciu problemu z pamięcią
masową.

Inicjalizacja S3 tworzy dwóch klientów SDK współdzielących jedną pulę gniazd
HTTP — standardowego klienta z ponawianiem prób oraz dedykowanego klienta
jednorazowej próby dla zapisów `singleAttempt: true` — i nie loguje żadnych
wartości bucketów ani endpointów. `toJSON()` zwraca `{ backend: 's3' }`, dzięki
czemu serializacja adaptera nie może ujawnić konfiguracji, danych
uwierzytelniających ani klientów. `onDestroy()` niszczy obu klientów i czyści
aktywne miejsce docelowe. Własność cyklu życia należy do Titan, gdy adapter jest
zarejestrowany jako dostawca modułu. Wywołujący tworzący adapter bezpośrednio
musi samodzielnie zarządzać jego cyklem życia.

### Przypinanie miejsca docelowego S3 {#pinning-an-s3-destination}

Gdy operacje na pamięci masowej muszą kierować się wyłącznie do jednego
zweryfikowanego bucketa i endpointu — nigdy do domyślnego endpointu AWS z
otoczenia ani zmodyfikowanej konfiguracji uruchomieniowej — przypnij obiekt
`S3Destination` (`endpoint`, `bucket`, `region`, `forcePathStyle`) wczytany z
niezależnego, zaufanego planu:

- `S3Adapter.createVerified(config, logger, expected)` inicjalizuje nowy adapter
  i weryfikuje jego aktywną trasę bez wykonywania zapytań sieciowych, niszcząc
  adapter w przypadku niepowodzenia weryfikacji (wywołujący nadal odpowiada za
  wywołanie `onDestroy()`).
- Na adapterze wstrzykniętym przez DI zawęź typ przez
  `storage instanceof S3Adapter` i wywołaj
  `storage.assertDestination(expected)` po inicjalizacji.
- `endpoint` musi być jawnym źródłem HTTP lub HTTPS pozbawionym danych
  uwierzytelniających (bez userinfo, prefiksu ścieżki, ciągu zapytania ani
  fragmentu); `bucket`, `region` (domyślnie `'us-east-1'`) oraz
  `forcePathStyle` (domyślnie `true`) muszą zgadzać się dokładnie.
- Po przypięciu warstwa pośrednia weryfikuje zarówno bieżącą konfigurację, jak i
  rozwiązane żądanie HTTP (`protocol`, `hostname`, `port` oraz prefiks ścieżki
  bucketa) przed każdym wysłaniem żądania przez SDK — **włącznie z ponowieniami
  prób**, `getSignedUrl()` oraz `getStorageInfo()` (nawet przed zwróceniem użycia
  z pamięci podręcznej). W przypadku jednorazowej próby
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  oraz `scanPrefix()`, przypięty adapter dodatkowo wymusza jednoznaczne klucze
  obiektów (bez segmentów kropkowych, ukośników wstecznych ani znaków
  sterujących), weryfikuje dokładną zserializowaną metodę HTTP, zakodowaną
  ścieżkę, nagłówek `host`, parametry zapytania oraz brak nagłówka
  `x-amz-copy-source` tuż przed transportem, a także ponownie sprawdza aktywne
  przypięcie przy powrocie (zapobiegając zduplikowanemu wysłaniu przy `putOnce` i
  niszcząc spóźnione odpowiedzi `GET`/`HEAD` w razie dryfu miejsca docelowego).
- Każda niezgodność miejsca docelowego, nieprawidłowa trasa lub dryf konfiguracji
  rzuca oczyszczony błąd `S3 destination is unavailable or has changed` bez
  ujawniania danych uwierzytelniających, adresów URL ani nazw bucketów.
  Przypięty adapter odrzuca ponowną inicjalizację (`onInit()` rzuca wyjątek
  nawet po wywołaniu `onDestroy()`); po zmianie ustawień lub rotacji danych
  uwierzytelniających utwórz nowy obiekt `S3Adapter`.

Przypięcie weryfikuje rozwiązaną trasę żądania względem oczekiwanego planu; nie
jest w stanie zidentyfikować tego, co znajduje się za nazwą DNS lub serwerem
proxy, anulować już wysłanego żądania ani dowieść autoryzacji wywołującego.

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
(403), niebezpiecznych ścieżek, awarii połączeń oraz niejednoznacznych błędów.
Obliczanie wykorzystania przestrzeni kończy się błędem na nieczytelnych
katalogach, zamiast zwracać pozornie kompletny wynik częściowy. Przechowuj
trwałe dane poza zapieczętowanymi środowiskami uruchomieniowymi aplikacji oraz
właściciela wykonania.

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter sam koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty i metadane obiektu | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami per klucz, `deleteVersionOnce` (wersjonowane S3) |
| Tymczasowe udostępnianie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Wykorzystanie | `getStorageInfo`, `scanPrefix` (niebuforowana, ograniczona inwentaryzacja S3) |

Metoda `put` przyjmuje strumień Node `Readable` lub `Buffer` oraz `PutOptions`; `get` zwraca
strumień z metadanymi zawartości i obsługuje zakresy bajtów oraz odczyty warunkowe.
`list` używa tokenów kontynuacji i potrafi grupować prefiksy. Wyniki kopiowania i przesyłania
zawierają ETag i mogą zawierać identyfikator wersji z backendu. Nie należy wnioskować o wersjonowaniu
na podstawie opcjonalnego pola wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

Zarówno w `S3Adapter`, jak i w `LocalAdapter`, metody `get(key, { signal })` i `head(key, { signal })`
akceptują `AbortSignal`: przerwanie anuluje oczekujące żądania SDK lub systemu plików,
niszczy nieodebrany strumień S3 w trakcie odbioru nagłówków oraz zatrzymuje zwrócony
strumień (w tym odczyty zakresów bajtów).

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
scala współbieżne zimne skany bucketa między wywołującymi (wypełniając pamięć podręczną dopiero
po pełnym przejściu, zwracając płytkie kopie i przerywając aktywne skany w `onDestroy()` lub
przy ponownej inicjalizacji), odrzuca brakujące, puste, cykliczne lub nieposuwające się naprzód
tokeny paginacji S3 w `list()`, `listParts()` i `getStorageInfo()`, oraz zwraca
`contentType: ''` dla wpisów z `list()` (aby uzyskać zapisany typ zawartości, użyj `head()`).
Liczniki transportu odczytu S3 oraz kolejki gniazd agenta HTTP można sprawdzać metodą instancji
`storage.getReadMetrics(): S3ReadMetrics` na zainicjalizowanym `S3Adapter` (udostępniającą liczbowe
`S3ReadCounters` dla `GET`/`HEAD`/`LIST` oraz `pool: { active, idle, queued }`, z wyłączeniem
`ListParts` i anulowanych oczekujących, bez kluczy, bucketów, endpointów ani nagłówków; wywołanie
przed `onInit()` rzuca wyjątek). W `LocalAdapter` metoda `put()` oblicza ETag MD5 i ignoruje
`checksumSHA256`, `contentLength` oraz `singleAttempt`; `get()` rzuca `new Error('Not Modified')`
przy niezgodności warunku; `list()` przyjmuje domyślnie `maxKeys` równe `1000` (rzucając
`RangeError` dla nieprawidłowych wartości); `uploadPart()` waliduje `partNumber` w zakresie `1..10000`;
natomiast `getSignedUrl()` zwraca zastępcze lokalne URI `file` zawierające `?expires=<ms>`.

### Jednopróbowe przesyłanie do S3 {#single-attempt-s3-uploads}

Przekaż `singleAttempt: true` w `PutOptions`, gdy przesyłanie należy do
zadania objętego kontrolą pojemności lub śledzeniem idempotentności i S3 SDK nie może
automatycznie ponawiać `PutObject`. Adapter wysyła takie żądanie przez swój odizolowany
klient (`maxAttempts: 1`, `followRegionRedirects: false`), nie wpływając na zwykłe operacje PUT,
odczyty, kopiowania, przesyłania wieloczęściowe ani współbieżnych wywołujących.

- **Odrzucenia przed wysłaniem lub jawne odrzucenia** propagują się bez zmian: błędy walidacji,
  podpisywania lub przypiętego celu przed wysłaniem w sieć, kody HTTP `3xx`
  (w tym `301`/`307` bez podążania za przekierowaniami), jawne kody `4xx` z wyjątkiem
  `408`, HTTP `507` oraz `XMinioStorageFull`.
- **Niejednoznaczne błędy po wysłaniu** (zerwane połączenia, `408`, kody `5xx` inne
  niż `507`/`XMinioStorageFull`) rzucają `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, zachowane `cause`; `error.key` zwraca
  klucz obiektu, pozostawiając go poza `error.message` i serializacją JSON).
- **Brakujący lub pusty ETag** przy sukcesie operacji z `singleAttempt: true` rzuca
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, niebędący
  `S3PutOutcomeUnknownError`). Zwykłe operacje PUT zachowują dotychczasowy sposób zwracania `{ etag }`.

Zapisz unikalny klucz obiektu, identyfikator operacji oraz oczekiwany skrót przed wysłaniem,
uzgadniaj niepewne wyniki za pomocą `head(key)` i `get(key)` na tym samym
adapterze i polegaj na trwałych dowodach po stronie aplikacji zamiast traktować błąd
przesyłania lub późniejszy odczyt jako potwierdzenie zatwierdzenia na poziomie aplikacji. `singleAttempt`
ogranicza wyłącznie ponowienia w SDK — nie zapobiega ponownym wywołaniom po stronie klienta ani ponowieniom przez proxy.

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

### Jednopróbowe usuwanie wersji (`deleteVersionOnce`) {#single-attempt-version-deletion}

Na przypiętym, wersjonowanym buckecie S3 wywołaj
`storage.deleteVersionOnce(expected, key, versionId)`, aby usunąć jedną zweryfikowaną
niezmienną wersję obiektu przez odizolowany klient jednopróbowy
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Odrzuca **przed wysłaniem** (`Invalid S3 version deletion target`) w przypadku
  pustego, złożonego z samych białych znaków, zawierającego znaki niedrukowalne lub zbyt długiego (`> 1024`) `versionId`,
  literałów `'null'`/`'undefined'`/`'*'` (bez rozróżniania wielkości liter) albo niejednoznacznego `key`
  (segmenty z kropkami, ukośniki odwrotne, znaki sterujące, `> 1024` bajtów UTF-8, nieprawidłowy
  Unicode).
- Weryfikuje `expected` względem aktywnego przypięcia, sprawdza dokładną zserializowaną
  metodę `DELETE`, host, zakodowaną ścieżkę oraz parametr zapytania `versionId` (odrzucając dodatkowe
  parametry zapytania poza `x-id=DeleteObject`) tuż przed transportem oraz
  ponownie sprawdza aktywne przypięcie po powrocie.
- Rozwiązuje się do `{ versionId }` **wyłącznie** przy odpowiedzi HTTP `204` ze zgodnym
  `VersionId === versionId` oraz `!DeleteMarker`. Każdy inny status po wysłaniu,
  brakujące lub niezgodne potwierdzenie, dryf miejsca docelowego lub błąd transportu
  rzuca `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Nigdy nie ponawiaj ślepo ani nie
  cofaj się do samego `delete()` po kluczu; uzgodnij dokładną parę `(key, versionId)` przed
  zwolnieniem limitu.

### Ograniczona inwentaryzacja prefiksu (`scanPrefix`) {#bounded-prefix-inventory}

Aby uzgadniać limity z rzeczywistym stanem S3, wywołaj
`storage.scanPrefix(expected, prefix, { signal, maxPages })` na przypiętym
`S3Adapter`. W przeciwieństwie do `getStorageInfo()`, `scanPrefix` nigdy nie korzysta z 60-sekundowej
pamięci podręcznej użycia:

- Waliduje niepusty, poprawnie sformułowany `prefix` (`<= 1024` bajtów UTF-8) oraz bezpieczną
  liczbę całkowitą `maxPages >= 1` (`Invalid S3 prefix scan bounds`), a także weryfikuje
  na każdej stronie dokładne zserializowane żądanie `GET` `ListObjectsV2` (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, bez `delimiter` i dodatkowych parametrów).
- Wymusza ścisłą kolejność bajtową UTF-8 dla kluczy i jawnie kończy się błędem przy brakujących,
  ujemnych lub niebezpiecznych rozmiarach, `CommonPrefixes`, powtórzonych kluczach albo niekompletnej /
  przekroczonej paginacji (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), zwracając `{ usedBytes, objectCount }`
  dopiero po zweryfikowaniu ostatniej strony.

### Potwierdzenia usuwania zbiorczego {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` z góry tworzy migawkę i deduplikuje `keys` (modyfikacja
tablicy wejściowej po wywołaniu nie ma żadnego efektu; zachowywana jest dokładna dosłowna pisownia kluczy)
oraz sprawdza przed wysłaniem jakiejkolwiek partii, czy każdy wpis jest niepustym łańcuchem znaków
(`Invalid S3 deletion key`). Klucze są wysyłane w partiach po `1_000` kluczy
(`S3_DELETE_BATCH`, `Quiet: false`), a każdy żądany klucz w danej partii musi
pojawić się **dokładnie raz** w `Deleted` oraz `Errors` z identyczną pisownią:

- Brakujące klucze kończą się odrzuceniem z błędem `Incomplete S3 deletion result`.
- Puste, zduplikowane, sprzeczne (zarówno w `Deleted`, jak i w `Errors`) lub niepowiązane
  klucze kończą się odrzuceniem z błędem `Unexpected or repeated S3 deletion result`.
- Błędy dla poszczególnych kluczy korzystają z wartości zastępczej `Message || Code || 'Deletion failed'`.

Odrzucenie natychmiast przerywa operację przed wysłaniem kolejnej partii. Wcześniejsze partie
mogły już usunąć obiekty, dlatego wywołujący muszą uzgodnić wcześniejsze klucze w przypadku
odrzucenia i nadal sprawdzać `errors`, gdy obietnica zostanie rozwiązana.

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

W przypadku pamięci lokalnej zapewnij usłudze wyłączny dostęp do zapisu w jej katalogu głównym.
Operacje na obiektach odrzucają ścieżki wychodzące poza katalog główny oraz dowiązania symboliczne
pod nim. Katalog `.uploads` i pliki towarzyszące `.meta.json` należą do adaptera.
Kursor listowania jest powiązany z prefiksem i separatorem, dla których został wydany.
Strona wlicza do `maxKeys` zarówno obiekty, jak i zgrupowane prefiksy.

Identyfikator przesyłania wieloczęściowego jest powiązany z oryginalnym kluczem obiektu. Finalizacja
waliduje przekazane numery części i znaczniki ETag oraz składa obiekt w
tym samym systemie plików przed zastąpieniem jego zawartości. Błędne potwierdzenie części pozostawia
poprzednią zawartość dostępną, a przesłane części gotowe do ponowienia.

Użyj `listParts`, aby uzyskać autorytatywne numery części i znaczniki ETag z backendu
przed zakończeniem przesyłania wieloczęściowego. Lokalna ewidencja przesyłań wieloczęściowych jest utrzymywana w pamięci
i znika po restarcie procesu; użyj trwałego backendu, jeśli takie ograniczenie jest
nieakceptowalne. Obsługa podpisanych adresów URL w lokalnym adapterze wymaga także trasy
dostarczania HTTP w aplikacji. Raportowanie wykorzystania S3 jest buforowane; nie stanowi atomowej bramki limitów.

## Granica aplikacji {#application-boundary}

Rozwiąż dozwolony klucz obiektu przed wywołaniem adaptera. Egzekwuj własność
zasobów, politykę dostępu, limity przesyłania oraz transakcyjne zmiany metadanych w
usługach aplikacji. Nigdy nie wywodź autoryzacji wyłącznie z pomyślnej
operacji w pamięci masowej. Błędy częściowego usunięcia muszą pozostać widoczne dla zadań porządkujących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[współdzieloną politykę dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby zapoznać się z pełnymi wyeksportowanymi typami.
