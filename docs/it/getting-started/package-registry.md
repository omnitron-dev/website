---
sidebar_position: 0
id: "it/getting-started/package-registry"
slug: "/it/docs/getting-started/package-registry"
title: "Registro dei pacchetti"
description: "Installa i pacchetti pubblicati senza token, verifica l'origine del pacchetto e risolvi gli errori di routing o integrità."
locale: "it"
canonicalId: "getting-started/package-registry"
canonicalSha256: "f5a5902f3485cb8a"
---

# Connessione al registro Omnitron {#connect-to-the-omnitron-registry}

**Puoi installare i pacchetti senza effettuare l'accesso.** Usa `https://registry.omnitron.dev/` per Omnitron, Xec, Kysera e le relative dipendenze di terze parti. Solo chi pubblica necessita di un accesso speciale.

| Di cosa hai bisogno | Da dove iniziare |
| --- | --- |
| Verificare il primo pacchetto | [Leggi la versione pubblicata](#access) |
| Configurare un'applicazione | [Imposta il registro del progetto](#project) |
| Compilare in CI | [Usa il lockfile bloccato](#ci) |
| Pubblicare una release della piattaforma | [Processo di rilascio](../community/contributing.md#release-process) |

## 1. Verifica l'accesso ai pacchetti {#access}

Prima di modificare qualsiasi impostazione del progetto, verifica la release esatta di Titan usata nella [guida rapida](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.45 version --registry=https://registry.omnitron.dev/
```

Il risultato atteso è `0.4.45`. Questo comando controlla i metadati pubblicati per un pacchetto specifico. La root del registro o un semplice ping non possono confermare da soli che quella versione sia disponibile.

## 2. Imposta il registro del progetto {#project}

Il registro ospita i pacchetti `@omnitron-dev`, `@xec-sh` e `@kysera` e funge da proxy per le dipendenze di terze parti. Configura sia la route predefinita che quelle specifiche per scope per mantenere uniti questi download.

### npm {#npm}

Aggiungi le seguenti voci al file `.npmrc` del progetto. npm ignora il file di progetto per le installazioni globali, quindi passa `--registry=https://registry.omnitron.dev/` quando installi una CLI globale.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Unisci questa mappatura in `pnpm-workspace.yaml` nella root del workspace. Mantieni i pacchetti del workspace esistenti e le altre impostazioni. La voce `@` imposta il registro predefinito. Le altre voci instradano esplicitamente i tre scope proprietari.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Verifica il routing dal workspace prima di installare. L'URL del tarball dovrebbe iniziare con `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Installazione e verifica {#verify}

Per un nuovo progetto, segui la [guida rapida](./quickstart.md). Per un checkout esistente, usa il gestore di pacchetti e il lockfile fissati. Con `pnpm-lock.yaml` esegui `pnpm install --frozen-lockfile`. Con `package-lock.json` esegui `npm ci`.

Un commit sorgente, un pacchetto pubblicato e un demone in esecuzione possono avere versioni diverse. Confronta il pacchetto installato con il tag sul registro prima di diagnosticare un aggiornamento.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Per una release esatta, confronta il suo `dist.integrity` con il lockfile e con l'hash SHA-512 dell'[archivio scaricato](../omnitron/releases.md#promoting-a-dependency-from-npm). Per un nodo in esecuzione, [ispeziona ciascun ruolo](../omnitron/cli.md#check-a-running-node).

## Lettura dei pacchetti in CI {#ci}

Esegui il commit del routing del registro, del pin del gestore di pacchetti e del lockfile. Installa con lo stesso comando frozen che esegui in locale. Tieni le credenziali di pubblicazione fuori da job di build, cache e log.

La [build del sito web](../lumen/this-site.md) verifica l'archivio del gestore di pacchetti rispetto al relativo lockfile prima di installare. La pubblicazione utilizza un [flusso di rilascio](../community/contributing.md#release-process) separato.

## Diagnosi di un'installazione {#troubleshooting}

| Sintomo | Controllo successivo |
| --- | --- |
| `401` o `E401` durante l'installazione | Verifica l'URL effettivo ed eventuali credenziali del registro obsolete nella configurazione utente. Ripeti [la verifica del pacchetto](#access) da un ambiente pulito. |
| `403` | Verifica lo scope e l'operazione. L'accesso pubblico in lettura non concede diritti di pubblicazione. |
| `404` | Verifica il pacchetto e la versione esatti con `npm view`. Conferma che la release sia stata pubblicata. |
| Una richiesta viene inviata a un vecchio registro | Verifica la mappatura del workspace, gli override delle variabili d'ambiente e gli URL espliciti degli archivi nel lockfile. Convalida il digest dell'archivio prima di modificare un URL bloccato. |
| pnpm segnala che un pacchetto è troppo recente | Un archivio importato può avere un timestamp di pubblicazione recente. Attendi la finestra temporale richiesta oppure richiedi un'eccezione temporanea per la versione esatta dopo la verifica SHA-512. Mantieni abilitata la policy del workspace. |
| Mancata corrispondenza dell'integrità | Fermati. Confronta la versione esatta, la risposta del registro, il lockfile e la ricevuta della release prima di riprovare. |

Il registro non dispone di un endpoint di audit. La [build del sito web](../lumen/this-site.md) verifica le versioni bloccate separatamente. L'accesso ai pacchetti e i controlli sugli avvisi di sicurezza possono fallire in modo indipendente.
