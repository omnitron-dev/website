---
id: "it/lumen/use-cases"
slug: "/it/docs/lumen/use-cases"
title: "Casi d'uso di Lumen"
description: "Scegli un flusso di pubblicazione per un manuale, una documentazione interattiva o un servizio documentale autenticato."
locale: "it"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Casi d'uso di Lumen {#lumen-use-cases}

Scegli Lumen in base al ciclo di vita richiesto dai tuoi contenuti. Una guida pubblicata, una documentazione interattiva dei componenti e un servizio di modifica autenticato condividono le strutture dei documenti, ma richiedono attività diverse di distribuzione e verifica.

## Scegli il perimetro minimo utile {#choose-the-smallest-useful-boundary}

| Situazione | Base disponibile | Attività a carico dell'applicazione |
| --- | --- | --- |
| Documentazione pubblica di prodotto o SDK | Pagine statiche, controlli sul corpus, Pagefind, mirror ed esportazioni per agenti | Navigazione, esempi, verifica dei sorgenti, pubblicazione e reindirizzamenti |
| Documentazione tecnica privata | Proiezione per destinatari e artefatti statici indipendenti | Autenticazione al livello di hosting, policy di cache e separazione degli artefatti |
| Documentazione interattiva dei componenti | Isole React registrate, `ComponentExample` di Prism, visualizzazione del codice sorgente | Esempi compatibili con SSR, registrazione lato client, verifiche da tastiera e su browser |
| Pubblicazione matematica o tecnica | KaTeX, oggetti matematici numerati, grafo dei riferimenti e PDF offline con Typst | Revisione editoriale, notazione supportata, copertura dei font e ispezione dell'esportazione |
| Documentazione live all'interno di un'applicazione Titan | `LumenModule`, `LumenService`, policy di accesso, servizio di modifica live e adattatore MCP | Ammissione dell'identità, archiviazione, gestione dei conflitti di revisione e distribuzione del servizio |
| Portale di prodotto multilingua e multi-versione | Metadati di localizzazione, evidenza dell'obsolescenza delle traduzioni e layout personalizzati | Route di localizzazione, snapshot delle versioni, selettori, UI tradotta e validazione del recupero |

L'ultima riga rappresenta un progetto di integrazione. Se il requisito principale è disporre di flussi pronti all'uso per localizzazione e versioni, confronta direttamente queste funzionalità con [Docusaurus, Starlight, Rspress e altri sistemi](./comparison.md#locales-and-versions).

## Pubblica una guida con verifiche ripetibili {#publish-a-guide-with-repeatable-checks}

Mantieni i sorgenti dei documenti e il codice attendibile del sito sotto controllo di versione. Esegui i controlli sul corpus prima di generare una pubblicazione completa. Una configurazione minima è mostrata nella [panoramica](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Ispeziona l'HTML generato, i risultati di ricerca, il mirror Markdown e la voce per gli agenti di una pagina rappresentativa. Per una guida SDK, compila gli esempi che importano il pacchetto rispetto alle versioni che i lettori installeranno: `codeExamplesGate` non esegue quella compilazione al posto tuo. Per una migrazione, confronta le route e i frammenti generati rispetto alla pubblicazione precedente, inclusi gli anchor raggiunti dall'esterno del sito.

Il risultato può essere servito come file statici. Il sistema di pubblicazione necessita comunque di un host, certificati, regole di cache e un metodo di rollback. La sostituzione locale dell'output di Lumen non è un servizio di distribuzione.

## Spiega un'API con un componente funzionante {#explain-an-api-with-a-working-component}

Inserisci l'esempio in un normale modulo React in TypeScript. Usa i controlli e i token di tema di Prism, registra il componente con Lumen e mostra il codice sorgente dallo stesso modulo. Il lettore può così ispezionare l'implementazione esatta anziché un'approssimazione mantenuta separatamente.

Il rendering iniziale richiede un'anteprima statica utile. I controlli devono diventare utilizzabili solo dopo che i rispettivi handler sono stati collegati. Le dipendenze esclusive del browser richiedono un percorso di caricamento esplicito. La [vetrina](./showcase.md) mostra la navigazione, la modifica e l'esecuzione isolata, e indica quali azioni influiscono solo sulla memoria del browser.

Per codice che si limita a illustrare un risultato, usa un blocco di codice. Usa Twoslash quando un'annotazione di tipo generata dal compilatore aiuta la spiegazione. Usa il playground isolato per un piccolo calcolo JavaScript modificabile. Si tratta di tipi di evidenza diversi: uno screenshot, un'annotazione di tipo e un'esecuzione riuscita non sono intercambiabili.

## Pubblica un articolo scientifico o tecnico {#publish-a-research-or-engineering-paper}

Mantieni la parte narrativa, le equazioni e le relazioni matematiche dichiarate nell'albero del documento. Un grafo può rilevare un riferimento non risolto o un ciclo di dipendenze; spetta comunque ai revisori valutare l'argomentazione e le relative evidenze.

Configura `pdf.paperSections` ed esegui `lumen pdf --outDir papers`. Ispeziona le pagine risultanti, i font, le equazioni e i fallback dei sorgenti per i diagrammi. Le trasformazioni HTML e PDF servono contesti di lettura diversi, quindi non è implicita la parità visiva. Consulta la sezione sulla [stesura di documenti matematici](./authoring.md#mathematical-documents).

Lumen non fornisce una pipeline di esecuzione Jupyter/Knitr. Per ricerche basate su notebook Python/R/Julia, confronta Quarto o MyST e i rispettivi flussi di riproducibilità prima di decidere se un'integrazione personalizzata sia giustificata.

## Aggiungi servizi autenticati quando necessario {#add-authenticated-services-when-needed}

Titan-Lumen è un'integrazione server opzionale. `LumenService` legge e cerca i documenti consentiti, espone i documenti modificabili tramite chiamate autorizzate e supporta modifiche consapevoli di revisione e hash. `LumenMcpAdapter` instrada le letture MCP attraverso l'handler Netron dell'host esistente. Il server MCP della CLI locale rimane un'interfaccia anonima sul corpus di file.

Un prodotto di modifica utilizzabile richiede un host autenticato, persistenza configurata, permessi, un editor connesso al servizio e un'esperienza di gestione dei conflitti e dei nuovi tentativi. `ResearchEditor` di Prism fornisce un'interfaccia di modifica; non prende quelle decisioni di distribuzione. Una knowledge base configurata è un percorso di ricerca aggiuntivo, non qualcosa che una build statica avvia automaticamente.

Valida l'intero percorso della richiesta con i ruoli effettivi del chiamante, inclusi i tentativi di lettura negati, una revisione di modifica obsoleta e un risultato di ricerca con restrizioni. Non presentare un editor in memoria nel browser come modifica collaborativa persistente.

## Cosa misurare prima dell'adozione {#what-to-measure-before-adopting}

Usa il tuo corpus e lettori rappresentativi. Registra il tempo di pubblicazione, la dimensione degli artefatti, il codice client per ogni route rilevante, la dimensione di trasferimento e la pertinenza della ricerca, il tempo fino all'utilizzabilità dei controlli, il comportamento da tastiera e lo sforzo necessario per riprodurre la build. Testa il percorso di hosting ed esportazione scelto con contenuti ad accesso riservato, ove applicabile.

Queste misurazioni rappresentano evidenze decisionali, non classifiche universali. Un indice locale scambia la dipendenza da un servizio esterno con la generazione di artefatti e i download lato client. Un'isola personalizzata offre controllo, ma crea anche codice da mantenere. Un compilatore condiviso riduce le trasformazioni duplicate, ma ogni formato esportato richiede comunque una validazione.

## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Stesura dei contenuti](./authoring.md)
- [Framework applicativo Titan](../titan/overview.md)
