---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Object storage locale e S3 dietro un unico contratto adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Modulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e il token di injection `STORAGE_ADAPTER`.
Gestisce i byte degli oggetti e il ciclo di vita dell'adapter. Record degli account, autorizzazione,
tenant, quote, link di condivisione e metadati applicativi restano nel codice dell'applicazione.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Il modulo registra l'adapter selezionato utilizzando le dipendenze di configurazione e logger
di Titan. Attualmente il pacchetto include le dipendenze dell'SDK S3; scegliere
il backend locale evita di inizializzare un client S3, ma non rimuove tali
pacchetti dall'installazione. Entrambi gli adapter implementano la stessa interfaccia
di streaming lato server; non si tratta di un client di upload per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; il valore predefinito è `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente. Fornisci le credenziali tramite
la configurazione di runtime. L'inizializzazione locale risolve il percorso configurato rispetto
alla directory di lavoro dell'applicazione senza creare file. La prima operazione di
storage crea e valida la root; le operazioni concorrenti condividono questo lavoro.
Un adapter locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita raggiunge ogni chiamante
in attesa e può essere ritentata dopo aver risolto il problema di storage.

L'inizializzazione di S3 crea il relativo client; il teardown lo distrugge. La titolarità
del ciclo di vita appartiene a Titan quando l'adapter è registrato come provider del modulo. Un chiamante
che costruisce direttamente un adapter deve invocarne personalmente il ciclo di vita.

`exists()` restituisce `false` per un oggetto mancante. Errori di permessi, percorsi non sicuri
e metadati corrotti restano errori. Il calcolo dell'utilizzo fallisce sulle directory
illeggibili anziché restituire un totale parziale apparentemente completo.
Mantieni i dati persistenti al di fuori dei runtime sigillati dell'applicazione e dell'execution-owner.

## Operazioni {#operations}

Passa la chiave originale dell'oggetto all'adapter S3 durante la copia. Una chiave come `каталог/a b%20.png` conserva sia lo spazio sia il valore letterale `%20`. L'adapter codifica l'intestazione di copia.

| Area | Metodi |
| --- | --- |
| Byte degli oggetti e metadati | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Distribuzione temporanea | `getSignedUrl` |
| Upload multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo` |

`put` accetta un `Readable` o `Buffer` di Node e `PutOptions`; `get` restituisce uno
stream con metadati sul contenuto e supporta intervalli di byte e letture condizionali.
`list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e upload
riportano un ETag e possono includere un ID di versione del backend. Non dedurre il versioning da
un campo opzionale del risultato.

Per lo storage locale, concedi al servizio l'accesso esclusivo in scrittura alla sua root.
Le operazioni sugli oggetti rifiutano i percorsi che escono dalla root e i collegamenti simbolici
al di sotto di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adapter.
Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno generato.
Una pagina conteggia sia gli oggetti sia i prefissi raggruppati ai fini di `maxKeys`.

Un ID di upload multipart è vincolato alla chiave originale dell'oggetto. La finalizzazione
valida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo
stesso filesystem prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia
disponibile il contenuto precedente e le parti caricate pronte per un nuovo tentativo.

Usa `listParts` per ottenere i numeri di parte e gli ETag autorevoli del backend
prima di completare un upload multipart. Il tracciamento multipart locale avviene in memoria
e va perso al riavvio del processo; usa un backend durevole quando questo vincolo è
inaccettabile. Anche il comportamento degli URL firmati dell'adapter locale richiede una route HTTP
di distribuzione nell'applicazione. La segnalazione dell'utilizzo di S3 è memorizzata nella cache; non costituisce un controllo atomico delle quote.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di chiamare l'adapter. Applica la titolarità
delle risorse, le policy di accesso, i limiti di upload e le modifiche transazionali ai metadati nei
servizi applicativi. Non dedurre mai l'autorizzazione semplicemente da un'operazione di
storage riuscita. Gli errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consulta i [confini di composizione](../../foundations/composition.md),
la [policy di accesso condivisa](../../auth/access-policy.md) e
l'[indice delle API](../../reference/api-index.mdx) per l'elenco completo dei tipi esportati.
