---
id: "pl/titan/modules/storage"
slug: "/pl/docs/titan/modules/storage"
title: "Moduł titan-storage"
description: "Lokalna i oparta na S3 pamięć obiektowa za jednym kontraktem adaptera strumieniowego."
locale: "pl"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Moduł titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` dostarcza `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` oraz token wstrzykiwania `STORAGE_ADAPTER`. Odpowiada za bajty
obiektów i cykl życia adaptera. Rekordy kont, autoryzacja, tenanci, limity
(quotas), linki udostępniania i metadane aplikacji pozostają po stronie kodu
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

Moduł udostępnia `StorageModule.forRoot({ backend: 's3' | 'local' })` (bez opcji
`forRootAsync` ani `isGlobal`) i rejestruje jeden wybrany adapter przy użyciu
zależności konfiguracji i loggera Titan. Pakiet obecnie zawiera zależności
zestawu SDK dla S3; wybór lokalnego backendu pozwala uniknąć inicjalizacji
klienta S3, ale nie usuwa tych pakietów z instalacji. Oba adaptery implementują
ten sam serwerowy interfejs strumieniowy; nie jest to klient przesyłania
plików z poziomu przeglądarki.

## Konfiguracja i cykl życia {#configuration-and-lifecycle}

| Backend | Konfiguracja |
| --- | --- |
| Lokalny | `storage.local.basePath`; domyślnie `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcjonalnie `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Jeśli `storage.s3` nie jest obecne, S3 odczytuje ze środowiska zmienne
`S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` i `S3_BUCKET` — wszystkie cztery
zmienne muszą być ustawione, w przeciwnym razie inicjalizacja rzuci wyjątek.
Dane uwierzytelniające należy przekazywać poprzez konfigurację uruchomieniową.
Inicjalizacja lokalna rozwiązuje skonfigurowaną ścieżkę względem katalogu
roboczego aplikacji bez tworzenia plików. Pierwsza operacja na pamięci tworzy
i waliduje katalog główny; współbieżne operacje współdzielą tę pracę.
Nieużywany adapter lokalny pozostawia więc system plików nietknięty, gdy
aplikację obsługuje inny dostawca. Błąd inicjalizacji dociera do każdego
oczekującego wywołującego i można go ponowić po naprawieniu problemu z pamięcią.

Inicjalizacja S3 tworzy dwóch klientów SDK współdzielących jedną pulę gniazd HTTP —
standardowego klienta z ponawianiem prób oraz dedykowanego klienta jednorazowej
próby dla zapisów `singleAttempt: true` — i nie loguje żadnych wartości
dotyczących zasobnika (bucket) ani punktu końcowego (endpoint). `toJSON()` zwraca
`{ backend: 's3' }`, dzięki czemu serializacja adaptera nie może ujawnić
konfiguracji, poświadczeń ani klientów. `onDestroy()` niszczy obu klientów i
czyści aktywne miejsce docelowe. Własność cyklu życia należy do Titan, gdy
adapter jest zarejestrowany jako dostawca modułu. Wywołujący konstruujący
adapter bezpośrednio musi samodzielnie wywołać jego cykl życia.

### Przypinanie miejsca docelowego S3 {#pinning-an-s3-destination}

Gdy operacje na pamięci muszą być kierowane do jednego zweryfikowanego zasobnika
i punktu końcowego — nigdy do domyślnego punktu końcowego AWS w otoczeniu ani
zmodyfikowanej konfiguracji uruchomieniowej — przypnij `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) wczytany z niezależnego,
zaufanego planu:

- `S3Adapter.createVerified(config, logger, expected)` inicjalizuje nowy adapter
  i weryfikuje jego aktywną trasę bez wykonywania wywołań sieciowych, niszcząc
  adapter w przypadku niepowodzenia weryfikacji (wywołujący nadal odpowiada za
  `onDestroy()`).
- Na adapterze wstrzykniętym przez DI zawęź typ przez `storage instanceof S3Adapter`
  i wywołaj `storage.assertDestination(expected)` po inicjalizacji.
- `endpoint` musi być jawnym, pozbawionym poświadczeń adresem origin HTTP lub
  HTTPS (bez userinfo, prefiksu ścieżki, ciągu zapytania ani fragmentu);
  `bucket`, `region` (domyślnie `'us-east-1'`) i `forcePathStyle` (domyślnie
  `true`) muszą zgadzać się dokładnie.
- Po przypięciu warstwa pośrednia (middleware) weryfikuje zarówno bieżącą
  konfigurację, jak i rozwiązane żądanie HTTP (`protocol`, `hostname`, `port`
  oraz prefiks ścieżki zasobnika) przed każdym wysłaniem przez SDK — **w tym
  ponownymi próbami**, `getSignedUrl()` oraz `getStorageInfo()` (nawet przed
  zwróceniem buforowanego użycia). W przypadku jednorazowego
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  oraz `scanPrefix()`, przypięty adapter dodatkowo wymusza jednoznaczne klucze
  obiektów (bez segmentów kropkowych, ukośników odwrotnych ani znaków
  sterujących), weryfikuje dokładną zserializowaną metodę HTTP, escapowaną
  ścieżkę, nagłówek `host`, parametry zapytania oraz brak `x-amz-copy-source`
  bezpośrednio przed transportem, a także ponownie sprawdza aktywne przypięcie
  przy powrocie (zapobiegając duplikacji wysłania w `putOnce` i niszcząc
  spóźnione odpowiedzi `GET`/`HEAD`, jeśli nastąpi dryft miejsca docelowego).
- Każda niezgodność miejsca docelowego, nieprawidłowa trasa lub dryft
  konfiguracji rzuca oczyszczony błąd
  `S3 destination is unavailable or has changed` bez ujawniania poświadczeń,
  adresów URL ani nazw zasobników. Przypięty adapter odrzuca ponowną
  inicjalizację (`onInit()` rzuca wyjątek nawet po `onDestroy()`); po zmianie
  ustawień lub rotacji poświadczeń należy skonstruować nowy `S3Adapter`.

Przypięcie weryfikuje rozwiązaną trasę żądania względem oczekiwanego planu; nie
jest w stanie zidentyfikować, co znajduje się za nazwą DNS lub serwerem proxy,
anulować już wysłanego żądania ani dowieść autoryzacji wywołującego.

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
(403), niebezpiecznych ścieżek, awarii połączenia i niejednoznacznych błędów.
Obliczanie użycia kończy się niepowodzeniem na nieczytelnych katalogach,
zamiast zwracać pozornie kompletną sumę częściową. Trwałe dane należy
przechowywać poza zapieczętowanymi środowiskami uruchomieniowymi aplikacji i
właściciela wykonania (execution-owner).

## Operacje {#operations}

Podczas kopiowania przekaż do adaptera S3 oryginalny klucz obiektu. Klucz taki jak `каталог/a b%20.png` zachowuje zarówno spację, jak i dosłowne `%20`. Adapter koduje nagłówek kopiowania.

| Obszar | Metody |
| --- | --- |
| Bajty i metadane obiektu | `put`, `get`, `head`, `exists` |
| Listowanie i kopiowanie | `list`, `copy` |
| Usuwanie | `delete`, `deleteMany` z błędami dla poszczególnych kluczy, `deleteVersionOnce` (wersjonowane S3) |
| Tymczasowe udostępnianie | `getSignedUrl` |
| Przesyłanie wieloczęściowe | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Wykorzystanie przestrzeni | `getStorageInfo`, `scanPrefix` (niebuforowana, ograniczona inwentaryzacja S3) |

Metoda `put` przyjmuje obiekt Node `Readable` lub `Buffer` oraz `PutOptions`; `get` zwraca
strumień z metadanymi zawartości i obsługuje zakresy bajtów oraz odczyty warunkowe.
Metoda `list` korzysta z tokenów kontynuacji i potrafi grupować prefiksy. Wyniki kopiowania
i przesyłania zawierają ETag oraz mogą zawierać identyfikator wersji backendu. Nie wnioskuj
o wersjonowaniu na podstawie opcjonalnego pola wyniku.

| Kontrakt opcji | Pola |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

Metody `get(key, { signal })` i `head(key, { signal })` przyjmują obiekt `AbortSignal`
zarówno w `S3Adapter`, jak i w `LocalAdapter`: przerwanie anuluje oczekujące żądania SDK
lub systemu plików, niszczy nieodebrany strumień S3 w trakcie przesyłania nagłówków oraz
zatrzymuje zwrócony strumień (włącznie z odczytami zakresów bajtów).

`S3Adapter` buforuje wyniki `getStorageInfo()` przez `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
scala współbieżne skanowania zimnego bucketa pomiędzy wywołującymi (wypełniając pamięć
podręczną dopiero po pełnym przejściu, zwracając płytkie kopie i przerywając aktywne skanowania
przy `onDestroy()` lub ponownej inicjalizacji), odrzuca brakujące, puste, cykliczne lub
niepostępujące tokeny stronicowania S3 w `list()`, `listParts()` i `getStorageInfo()` oraz
zwraca `contentType: ''` we wpisach `list()` (aby uzyskać zapisany typ zawartości, użyj
`head()`). Liczniki transportu odczytu S3 oraz kolejki gniazd agenta HTTP można sprawdzać za
pomocą metody instancji `storage.getReadMetrics(): S3ReadMetrics` na zainicjalizowanym
obiekcie `S3Adapter` (udostępnia ona numeryczne liczniki `S3ReadCounters` dla `GET`/`HEAD`/`LIST`
oraz `pool: { active, idle, queued }`, z wyłączeniem `ListParts` i anulowanych żądań oczekujących,
bez kluczy, bucketów, punktów końcowych ani nagłówków; wywołanie przed `onInit()` rzuca wyjątek).
W `LocalAdapter` metoda `put()` oblicza ETag MD5 i ignoruje `checksumSHA256`, `contentLength`
oraz `singleAttempt`; `get()` rzuca `new Error('Not Modified')` w przypadku niezgodności warunku;
`list()` domyślnie ustawia `maxKeys` na `1000` (rzucając `RangeError` dla nieprawidłowych wartości);
`uploadPart()` waliduje `partNumber` w zakresie `1..10000`; a `getSignedUrl()` zwraca zastępczy
lokalny identyfikator URI `file` z parametrem `?expires=<ms>`.

### Jednopróbowe przesyłanie do S3 {#single-attempt-s3-uploads}

Przekaż `singleAttempt: true` w `PutOptions`, gdy przesyłanie należy do zadania objętego
kontrolą pojemności lub śledzeniem idempotentności i SDK S3 nie może automatycznie ponawiać
żądania `PutObject`. Adapter wysyła takie żądanie przez swój odizolowany klient
(`maxAttempts: 1`, `followRegionRedirects: false`), nie wpływając na zwykłe żądania PUT,
odczyty, operacje kopiowania, przesyłanie wieloczęściowe ani współbieżnych wywołujących.

- **Odrzucenia przed wysłaniem lub jawne odrzucenia** są propagowane bez zmian: błędy
  walidacji, podpisywania lub przypiętego celu przed wysłaniem w sieć, kody HTTP `3xx`
  (w tym `301`/`307` bez podążania za przekierowaniami), jawne błędy `4xx` z wyjątkiem
  `408`, HTTP `507` oraz `XMinioStorageFull`.
- **Niejednoznaczne błędy po wysłaniu żądania** (zerwane połączenia, `408`, kody `5xx`
  inne niż `507`/`XMinioStorageFull`) rzucają wyjątek `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, z zachowanym `cause`; `error.key` zwraca klucz
  obiektu, jednocześnie wykluczając go z `error.message` oraz serializacji JSON).
- **Brakujący lub pusty ETag** przy udanym żądaniu z `singleAttempt: true` rzuca wyjątek
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, który nie jest
  błędem `S3PutOutcomeUnknownError`). Zwykłe żądania PUT zachowują dotychczasowy sposób
  zwracania `{ etag }`.

Zapisz unikalny klucz obiektu, identyfikator operacji i oczekiwany skrót przed wysłaniem
żądania, uzgadniaj niepewne wyniki za pomocą `head(key)` i `get(key)` na tym samym adapterze
oraz opieraj się na trwałych dowodach po stronie aplikacji, zamiast traktować błąd przesyłania
lub późniejszy odczyt jako dowód zatwierdzenia operacji w aplikacji. Opcja `singleAttempt`
ogranicza wyłącznie ponowienia na poziomie SDK — nie zapobiega ponownemu wywołaniu przez
klienta ani ponowieniom ze strony serwera proxy.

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
`storage.deleteVersionOnce(expected, key, versionId)`, aby usunąć jedną zweryfikowaną,
niezmienną wersję obiektu przez odizolowany klient jednopróbowy
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Odrzuca żądanie **przed wysłaniem** (`Invalid S3 version deletion target`), gdy
  `versionId` jest pusty, zawiera białe znaki, znaki niedrukowalne, jest zbyt długi (`> 1024`),
  ma dosłowną wartość `'null'`/`'undefined'`/`'*'` (bez rozróżniania wielkości liter) lub gdy
  `key` jest niejednoznaczny (segmenty z kropkami, ukośniki wsteczne, znaki sterujące,
  `> 1024` bajtów UTF-8, nieprawidłowy Unicode).
- Weryfikuje `expected` względem aktywnego przypięcia, sprawdza dokładnie zserializowaną
  metodę `DELETE`, host, zakodowaną ścieżkę oraz parametr zapytania `versionId` (odrzucając
  dodatkowe parametry zapytania inne niż `x-id=DeleteObject`) tuż przed warstwą transportową,
  a następnie ponownie sprawdza aktywne przypięcie po powrocie odpowiedzi.
- Zwraca `{ versionId }` **wyłącznie** przy statusie HTTP `204` ze zgodnym
  `VersionId === versionId` oraz `!DeleteMarker`. Każdy inny status po wysłaniu, brakujące
  lub niezgodne potwierdzenie, zmiana miejsca docelowego lub błąd transportu rzuca wyjątek
  `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Nigdy
  nie ponawiaj żądania na ślepo ani nie przechodź awaryjnie na `delete()` operujące wyłącznie
  na kluczu; uzgodnij dokładną parę `(key, versionId)` przed zwolnieniem limitu przestrzeni.

### Ograniczona inwentaryzacja prefiksu (`scanPrefix`) {#bounded-prefix-inventory}

Aby uzgodnić limity przestrzeni z bieżącym stanem S3, wywołaj
`storage.scanPrefix(expected, prefix, { signal, maxPages })` na przypiętym adapterze
`S3Adapter`. W przeciwieństwie do `getStorageInfo()`, metoda `scanPrefix` nigdy nie korzysta
z 60-sekundowej pamięci podręcznej zużycia przestrzeni:

- Waliduje niepusty, poprawnie sformatowany `prefix` (`<= 1024` bajtów UTF-8) oraz bezpieczną
  liczbę całkowitą `maxPages >= 1` (`Invalid S3 prefix scan bounds`), a także weryfikuje na
  każdej stronie dokładnie zserializowane żądanie `GET` `ListObjectsV2` (`list-type=2`,
  `max-keys=1000`, `prefix`, `continuation-token`, brak `delimiter` i dodatkowych parametrów).
- Wymusza status HTTP `200` (`$metadata.httpStatusCode === 200`, odrzucając odpowiedzi
  częściowe takie jak `206`), odrzuca odpowiedzi z niepustym polem `StartAfter` lub
  `Delimiter`, aby częściowe lub ograniczone od dołu listingi nie mogły poświadczać pustego
  prefiksu przed rozliczeniem limitu przestrzeni, wymusza ścisłe sortowanie kluczy według
  bajtów UTF-8 oraz jawnie kończy się błędem w przypadku brakujących, ujemnych lub
  niebezpiecznych rozmiarów, obecności `CommonPrefixes`, powtarzających się kluczy bądź
  niekompletnego albo przekroczonego stronicowania (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  zwracając `{ usedBytes, objectCount }` dopiero po zweryfikowaniu ostatniej strony.

### Potwierdzenia masowego usuwania {#bulk-deletion-receipts}

Metoda `S3Adapter.deleteMany(keys)` z góry tworzy migawkę i deduplikuje `keys` (modyfikacja
tablicy wejściowej po wywołaniu nie ma żadnego wpływu; zachowywana jest dokładna, dosłowna
pisownia kluczy) oraz waliduje przed wysłaniem jakiejkolwiek partii, czy każdy wpis jest
niepustym ciągiem znaków (`Invalid S3 deletion key`). Klucze są wysyłane w partiach po
`1_000` kluczy (`S3_DELETE_BATCH`, `Quiet: false`), a każdy żądany klucz w danej partii
musi pojawić się **dokładnie raz** łącznie w polach `Deleted` i `Errors` z identyczną pisownią:

- Brakujące klucze powodują odrzucenie z błędem `Incomplete S3 deletion result`.
- Puste, zduplikowane, sprzeczne (obecne jednocześnie w `Deleted` i `Errors`) lub
  niepowiązane klucze powodują odrzucenie z błędem `Unexpected or repeated S3 deletion result`.
- Błędy poszczególnych kluczy korzystają z komunikatu zapasowego `Message || Code || 'Deletion failed'`.

Odrzucenie natychmiast zatrzymuje operację przed wysłaniem kolejnych partii. Wcześniejsze
partie mogły już usunąć obiekty, dlatego w razie odrzucenia wywołujący muszą uzgodnić
wcześniejsze klucze, a w przypadku spełnienia obietnicy nadal sprawdzać tablicę `errors`.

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

W przypadku pamięci lokalnej przyznaj usłudze wyłączny dostęp do zapisu w jej katalogu
głównym. Operacje na obiektach odrzucają ścieżki wychodzące poza katalog główny oraz
dowiązania symboliczne znajdujące się poniżej niego. Katalog `.uploads` i pliki poboczne
`.meta.json` należą do adaptera. Kursor listowania jest powiązany z prefiksem i separatorem,
które go wygenerowały. Strona zlicza do limitu `maxKeys` zarówno obiekty, jak i zgrupowane
prefiksy.

Identyfikator przesyłania wieloczęściowego jest powiązany ze swoim oryginalnym kluczem
obiektu. Finalizacja waliduje przekazane numery części oraz wartości ETag i składa obiekt
w tym samym systemie plików przed zastąpieniem jego zawartości. Błędne potwierdzenie części
pozostawia dotychczasową zawartość dostępną, a przesłane części gotowe do ponowienia próby.

Użyj `listParts`, aby przed zakończeniem przesyłania wieloczęściowego pobrać z backendu
autorytatywne numery części i wartości ETag. Lokalna ewidencja przesyłania wieloczęściowego
jest przechowywana w pamięci i ginie po restarcie procesu; jeśli takie ograniczenie jest
nieakceptowalne, użyj trwałego backendu. Obsługa podpisanych adresów URL w adapterze lokalnym
wymaga również trasy HTTP dostarczającej pliki po stronie aplikacji. Raportowanie wykorzystania
przestrzeni S3 jest buforowane; nie stanowi ono atomowej bramki limitu przestrzeni.

## Granica aplikacji {#application-boundary}

Przed wywołaniem adaptera ustal dozwolony klucz obiektu. Egzekwuj własność zasobów, politykę
dostępu, limity przesyłania oraz transakcyjne zmiany metadanych w usługach aplikacji. Nigdy
nie wywodź autoryzacji wyłącznie z faktu, że operacja na magazynie danych zakończyła się
powodzeniem. Błędy częściowego usuwania muszą pozostawać widoczne dla zadań czyszczących.

Zobacz [granice kompozycji](../../foundations/composition.md),
[współdzieloną politykę dostępu](../../auth/access-policy.md) oraz
[indeks API](../../reference/api-index.mdx), aby poznać pełną listę eksportowanych typów.
