---
id: "it/deployment/production-readiness"
slug: "/it/docs/deployment/production-readiness"
title: "Idoneità alla produzione"
description: "Una checklist pratica di accettazione per distribuzione, osservabilità, controllo degli accessi e ripristino."
locale: "it"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Idoneità alla produzione {#production-readiness}

Un processo che si avvia è solo la prima verifica. Prima di ammettere traffico di
produzione, verifica il contratto dell'applicazione, le sue dipendenze, l'artefatto
di distribuzione e il percorso di ripristino.

## Definisci cosa significa essere pronti {#define-what-is-ready}

| Controllo | Evidenze da raccogliere | Riferimento |
| --- | --- | --- |
| Build | Un artefatto riproducibile da un commit e un lockfile noti | [Distribuzione](./index.md) |
| Configurazione | Valori richiesti validati; segreti forniti a runtime | [Configurazione](../omnitron/configuration.md) |
| Dati | Migrazioni completate e credenziali dell'applicazione testate | [Database](../titan/modules/database.mdx) |
| Applicazione | Una chiamata RPC reale riesce con l'identità prevista | [Netron](../titan/netron.md) |
| Readiness | Le dipendenze richieste sono raggiungibili; i guasti rimuovono la readiness | [Health](../titan/modules/health.mdx) |
| Osservabilità | Errori, saturazione e guasti delle dipendenze sono visibili | [Osservabilità](../omnitron/observability.md) |
| Ripristino | Esistono un artefatto precedente e una procedura di ripristino dei dati testata | [Riferimento CLI](../omnitron/cli.md) |

Tratta questi elementi come criteri di accettazione per il tuo carico di lavoro. La sola
presenza di un modulo non dimostra il superamento di alcun controllo.

## Imposta il perimetro di accesso {#set-the-access-boundary}

Associa gli endpoint di controllo locali al loopback o a una rete ristretta. Termina
TLS su un proxy fidato quando opportuno. Configura l'autenticazione e
l'autorizzazione a livello di metodo prima di pubblicare gli endpoint RPC.

Testa le operazioni consentite e quelle negate con identità separate. Verifica che
i log e gli errori visibili al client non espongano credenziali o dettagli
dell'infrastruttura. Mantieni la policy di origine del browser separata
dall'autenticazione: CORS controlla il comportamento del browser, non l'accesso
server-to-server.

Consulta [sicurezza dei moduli](../titan/modules/security-checklist.mdx) e
[autenticazione dell'operatore](../omnitron/auth-rbac.md).

## Osserva i segnali giusti {#observe-the-right-signals}

Monitora gli errori delle richieste, la latenza, i riavvii dei processi, la saturazione
delle risorse e le dipendenze richieste da ciascuna applicazione. Assegna a ogni
allerta un responsabile e un'azione concreta.

Il listener delle metriche del daemon espone `/metrics` e `/healthz`. Il modulo
health di Titan espone lo stato di salute dell'applicazione su RPC; importarlo non
aggiunge route HTTP di health alla tua applicazione. Configura il probe del tuo
ingress o della tua piattaforma su un endpoint che hai effettivamente implementato.

Un controllo di liveness stabilisce se il processo debba essere riavviato. Un
controllo di readiness stabilisce se debba ricevere traffico. L'indisponibilità di una
dipendenza non dovrebbe generare automaticamente un ciclo infinito di riavvii.

## Esegui una prova di rilascio {#rehearse-a-release}

1. Compila da un checkout pulito e conserva la revisione dei sorgenti e l'artefatto.
2. Esegui le migrazioni del database con le credenziali e la policy di locking previste.
3. Distribuisci in un ambiente di staging con una configurazione rappresentativa.
4. Esegui una chiamata RPC autenticata e i principali percorsi utente finali.
5. Interrompi una dipendenza e verifica timeout, allerte e ripristino.
6. Invia SIGTERM sotto carico e verifica un arresto entro tempi limitati.
7. Ripristina l'artefatto precedente e verificane la compatibilità con lo schema.

Quando usi il supervisore, segui il suo
[orchestratore](../omnitron/orchestrator.md) e le
[pratiche operative](../omnitron/best-practices.md). Quando esegui Titan
direttamente, è il tuo process manager a gestire le policy di riavvio e rollout.

## Coordina i processi supervisionati in modo indipendente {#coordinate-independently-supervised-processes}

Registra separatamente gli artefatti del backend, del guardian e dell'execution-owner,
insieme all'inventario delle applicazioni, agli stack abilitati, allo stato di watch
e alle definizioni dei servizi nativi. Un passaggio di consegne del controller
dovrebbe preservare l'identità del proprietario e i processi applicativi; verifica
successivamente la riconnessione RPC e la consegna durevole di log/outbox. Un
cambio di PID del controller è previsto, mentre il riavvio di un'applicazione
richiede una spiegazione.

Se il proprietario deve essere sostituito, prepara una finestra di manutenzione
delimitata e gli artefatti precedenti prima di fermarlo. Richiedi una ricevuta di
arresto pulito del proprietario e conferma che i suoi processi figli siano terminati
prima di avviare un sostituto. Non cancellare un checkpoint di proprietà per aggirare
un arresto incerto. Ripristina gli stack abilitati e il watching dall'intento
dichiarato e verifica la readiness del dominio oltre alla presenza del processo prima
di passare all'host successivo.

Mantieni i contenuti privati di backup e configurazione sul rispettivo host
proprietario quando possibile; un piano di revisione può contenere percorsi, checksum
e risultati delle verifiche. Valida i backup online di SQLite tramite l'API di backup
di SQLite e i controlli di integrità. Leggere con successo un dump del database
dimostra la leggibilità dell'archivio, non la riuscita del ripristino del database;
registra quale verifica è stata effettivamente eseguita.

## Mantieni separati rollback e ripristino {#keep-rollback-and-restore-separate}

Il rollback del codice non annulla una modifica dello schema o dei dati. Preferisci
migrazioni additive quando la vecchia e la nuova versione devono coesistere. Esegui
backup adeguati al tuo data store e verifica un ripristino in un ambiente isolato.

Registra il recovery point tollerabile e il tempo effettivamente richiesto da un
ripristino. Conserva le credenziali di backup separatamente dalle credenziali
dell'applicazione. Evita di scoprire durante un incidente che il backup dipende
dallo stesso host guasto.

## Diagnostica un guasto {#diagnose-a-failure}

| Sintomo | Prime verifiche |
| --- | --- |
| Il listener rifiuta le connessioni | Stato del processo, indirizzo associato, porta e target del proxy |
| Il servizio RPC risulta mancante | ID esatto del servizio, registrazione del provider e log di esposizione |
| L'autenticazione riesce ma le chiamate falliscono | Elenco dei ruoli del metodo, audience del token e identità del chiamante |
| Un container fermato ricompare | [Riconciliazione dell'infrastruttura](../omnitron/infrastructure.md); modifica l'intento dichiarato tramite il supervisore |
| Un rilascio si avvia ma il traffico fallisce | Migrazioni, configurazione runtime, connettività delle dipendenze e readiness |
| L'arresto supera il budget temporale | Richieste pendenti, risorse aperte e scadenze degli hook di ciclo di vita |

Conserva le note dell'incidente con la revisione dell'applicazione, le modifiche di
configurazione, la cronologia e le evidenze osservate. Prosegui con la
[Risoluzione dei problemi](../troubleshooting.md) per i sintomi specifici dei pacchetti.
