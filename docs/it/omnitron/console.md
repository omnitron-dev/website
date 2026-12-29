---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Trova l'applicazione giusta, leggi insieme readiness e metriche e confronta una vista di Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Console web {#web-console}

Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controllane l'istanza e la generazione. **Può servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la relativa osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato in quel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare un'istanza temporanea di Console se è arrestata.
Usa il comando status per una verifica in sola lettura.

Questa guida fa riferimento a [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot usano dati di esempio provenienti da una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensioni reali.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di indicizzazione
   segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non puoi datare gli errori basandoti solo su quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il solo conteggio non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con progetto
`sample` e stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra un
riavvio e l'altro. Controlla questi tre pannelli prima di trarre una conclusione.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Lo stato del processo e la readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | Il tail segue l'handle locale dell'applicazione. Può attraversare più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato riguarda l'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Seleziona **History**, quindi **Data** per i valori più recenti, medi e di picco. Un trattino indica l'assenza di un campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiando pannello si interrompono le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i relativi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, le applicazioni e i deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla vista **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb padre apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser torna al workspace da cui provenivi.

Seleziona **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack filtra tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riassume l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione all'estremità iniziale, con spaziatura aggiuntiva
prima dei comandi ordinari. I footer delle schede mantengono questi comandi ordinari
raggruppati all'estremità finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sole icone
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dietro un separatore. La navigazione da tastiera segue quell'ordine
e Esc torna al relativo trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli dei ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile contrassegna il controllo attivo; la selezione dei file è indipendente
dal cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli dei permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Attiva il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Su/Giù, Home/Fine, Pagina Su/Giù | Sfoglia le righe; Invio apre, Spazio seleziona, Esc torna alla viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello al suo elenco file; alterna A/B, anche su schermi stretti |
| File | Esc | Alterna tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai agli ultimi log visualizzati |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

L'ingresso in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico porta
sul relativo elenco file, proprio come la selezione di una riga con il puntatore. Tab alterna quindi tra A e B.
Esc accede agli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Esc
riporta all'elenco. Facendo clic su un input o un selettore se ne preserva intenzionalmente il
comportamento nativo. F6 sposta il focus tra le regioni del workspace, escludendo i breadcrumb annidati.
Consente inoltre di uscire dall'input SSH; in una finestra di editor scorre ciclicamente le schede, gli strumenti
e il documento di quella finestra, mai i controlli in background. Le altre scorciatoie e l'immissione di testo restano su quella superficie;
Console non intercetta comandi digitati, testo in fase di composizione o eventi di tasti già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto ma nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette usa `CommandPalette` di Prism; il comportamento condiviso per tabelle e ricerca
proviene da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti esistenti
di ricerca/aggiornamento possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener keydown globale. Mantieni il callback di ogni comando
condiviso con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

Topology combina lo stato misurato di processi/container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, lo stesso resolver
dell'infrastruttura, la precedenza delle variabili d'ambiente e i riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura usa i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente dell'applicazione. I metadati
vengono preservati tra i passaggi di consegna dei backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non vi siano evidenze runtime indipendenti.
Un endpoint loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso demone quando il suo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi loopback remoti restano sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici per applicazione alle
sole applicazioni visualizzate, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ogni relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti tratteggiati delle dipendenze descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo demone con le osservazioni
di stack remoti tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti: eventuali
connessioni arbitrarie create solo nel codice applicativo non vengono inferite e la configurazione
corrente può differire da un processo non ancora riavviato. Un container verde
conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio ai collegamenti e si ridispongono su una sola colonna sugli schermi
stretti. La selezione di un nodo ne evidenzia le connessioni; l'ispettore fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente chiamata casualmente `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | Prism `Chart` / `useChart` (ApexCharts con caricamento lazy) |
| Grafi | `@xyflow/react` (topologia, grafi delle dipendenze) |
| Stato | Store `zustand` in `src/stores/` |
| Code splitting | `React.lazy()` per pagina; xterm viene caricato con SSH; i componenti Prism usano subpath espliciti |

## Struttura del filesystem {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — asset statici distribuiti così come sono
- `src/`
  - `main.tsx` — entrypoint
  - `app.tsx` — radice <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni di Console con caricamento lazy
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del demone
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli built-in di Node inclusi da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la palette dei comandi utilizzano le stesse destinazioni, gli stessi permessi e gli stessi cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il demone verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, è possibile aprire una risorsa tramite il suo workspace e il nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un collegamento diretto alla prima pagina di destinazione accessibile, senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di eseguire la navigazione.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Recupero proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Rilasci, Distribuzioni, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Una distribuzione remota apre lo stack che la segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e il permesso di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Selezionate un progetto e uno stack per visualizzarne le applicazioni, incluse quelle rilevate su un nodo remoto. Nel workspace di sistema l'inventario copre i processi di questo demone. Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la memoria residente segnalate per la selezione.

Leggete insieme **Processo** e **Salute**. Un'applicazione può essere online mentre la sua sonda di integrità sta fallendo. **Salute sconosciuta** significa che il controller non dispone di alcuna rilevazione. Gli errori confermati e le applicazioni degradate compaiono per primi. Utilizzate il campo di ricerca delle applicazioni (**Filtra applicazioni**; Esc cancella il testo mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto pari a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** riguarda solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegata direttamente dal workspace di sistema. Con i permessi appropriati, un nome locale apre quell'applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandete **Distribuzione delle risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. Da Console 0.4.13, il titolo e la freccia condividono un unico controllo di apertura/chiusura. Chi usa la tastiera può spostarvi il focus con Tab e attivarlo con Invio o Spazio. La scala segue il valore massimo rilevato. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento non riuscito identifica l'origine e mantiene le ultime letture disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra l'errore e propone **Riprova**. Il polling periodico viene messo in pausa quando la scheda del browser è nascosta.

### Elenco e dettaglio delle app {#apps-list--detail}

Aprite **Applicazioni** in un progetto. Ogni riga identifica una distribuzione e il relativo stack, stato del processo, salute rilevata, istanze, PID, uptime, CPU e memoria. È possibile cercare per nome dell'applicazione o dello stack oppure filtrare per stato del processo. Azzerando questi filtri si ripristina l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente sul runtime selezionato e conservando i filtri dell'elenco precedente al ritorno. **Metriche** carica la cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le rilevazioni. Ogni riga convalida il proprio handle applicativo qualificato e mantiene un blocco sincrono per le operazioni in corso per singolo handle, in modo che clic simultanei su un processo non possano duplicare i comandi mentre le altre righe restano reattive; gli errori rimangono circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, Console consiglia di verificare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certezza. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Aprite uno stack per ispezionarne il runtime. Il riepilogo mostra lo stato di prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo riporta un livello di gravità o un ultimo errore anche in presenza di una coda aggiornata) ed eventuali guasti rilevati o problemi di preservazione (`Not ready`). **Runtime** elenca applicazioni e infrastruttura insieme a un selettore **Dettagli processo** che mantiene compresse le colonne relative a PID, uptime e singola istanza finché non vengono richieste. **Rilasci e cronologia** carica le evidenze di avvio e gli esiti registrati in modo lazy all'apertura ed esegue il polling dello stato del rilascio solo mentre è attivo. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore autorizzato a effettuare modifiche, questa scheda diventa **Configurazione e azioni**. Avvio, distribuzione e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato mette a disposizione degli operatori l'opzione **Riprendi app installate**. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Rivedi nuovo arresto…** apre l'inventario per una nuova revisione. Consultate [Riprendere le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella relativa pagina di dettaglio, apre un report di prontezza su richiesta. È separato dall'avvio: non effettua mai il provisioning dei servizi, non avvia applicazioni, non esegue comandi di verifica della salute dei container né applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano l'orario di rilevazione, le singole motivazioni e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito conserva il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome di proprietà di un altro stack o una porta occupata rappresentano un elemento bloccante. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate rimangono non verificate. Gli amministratori possono utilizzare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, e quindi ripetere la diagnostica. Questo permesso è indipendente dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti Docker locali. Per gli stack remoti, convalida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come prova per un nodo remoto. Utilizzate la diagnostica dei Nodi e `omnitron infra inspect project/stack` per ottenere le evidenze complementari relative a RPC e servizi host. Le credenziali del database, lo schema, le migrazioni e il buon esito dell'avvio dell'applicazione restano esclusi da questa verifica.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **distribuzioni online / configurate**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta di inventario; eventuali risposte tardive non possono sovrascrivere i contatori di un altro workspace. Le rilevazioni non riuscite mantengono i propri conteggi con un indicatore di dato obsoleto. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi anziché presentare uno stato non rilevato come attivo in tempo reale.

La scheda del rilascio di uno stack locale etichetta la propria scelta persistente come **Rilascio per il prossimo avvio**. Aprite **Distribuisci rilascio…** per verificare un rilascio. **Prepara rilascio** ne controlla i file prima di una finestra di manutenzione. Se le dichiarazioni del candidato sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quel rilascio e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i processi attuali devono essere arrestati. Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa working tree…** compare sugli stack locali arrestati che consentono gli avvii dai sorgenti: avvia lo stack dalla relativa directory registrata e modifica la scelta per i riavvii futuri.

In **Rivedi arresto…**, attivate **Mantieni infrastruttura** per arrestare soltanto le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse conservate come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma rimane disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un utente con ruolo viewer può ispezionare lo stesso inventario ma non può eseguire nessuno dei due arresti. I container conservati restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità azzera il rilascio selezionato ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intento di avvio. La salute corrente dell'applicazione ed eventuali evidenze del rilascio provenienti dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o il solo ID selezionato non possono stabilire che ogni processo in esecuzione abbia caricato quel rilascio. Consultate [Fissare uno stack locale](./releases.md#pin-a-local-stack) per la CLI e i limiti del ripristino dei dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un identificatore esatto dell'applicazione e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** si rimuove quel filtro applicativo.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasporta sia l'applicazione sia il nodo di registro in `/logs?app=…&node=…`. Questo funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto sullo stato di salute di ciascuna applicazione e i singoli controlli, separatamente dallo stato del processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, l'aggiornamento dell'heartbeat e le tempistiche dei tentativi separatamente dall'arretrato di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per elementi verificati e ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone l'osservazione del proprio relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza non diventa mai una lettura inventata di stato integro o di perdita zero.

La modalità Live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine meno recenti utilizzano `queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione della cronologia congela entrambi i limiti `from` e `to` e rilegge la riga di confine a ogni pagina; se la cronologia si sposta sotto il cursore, la Console ti invita ad aggiornare anziché saltare o duplicare le voci. La cancellazione dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando è compresso. Comprimere questo pannello non reimposta la query. Sui dispositivi a schermo stretto i messaggi occupano una riga separata e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della severità seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nelle viste live sia in quelle storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una severità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su gerarchia come `--level warn` include anche le severità superiori. Espandi una riga per ispezionarne il nodo di origine, i metadati strutturati e—quando è presente un `traceId`—passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; il flag CLI `--grep` è un'espressione regolare. Usa **Cancella filtri** per azzerare i filtri dei log attivi senza perdere l'area di lavoro selezionata.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` vedono anche **Reimposta cronologia** in **Log**. La conferma utilizza `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Verifica record di audit** nel caso in cui la risposta di conferma vada persa, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metriche** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket corrispondono rispettivamente a medie di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nell'area di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, conteggiano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le serie storiche preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti dai deployment degli stack e dal registro dei nodi; un'applicazione con lo stesso nome su un'altra macchina non viene inclusa. I totali dell'applicazione sono l'impostazione predefinita; le linee dei processi figli sono attivabili su richiesta e non devono essere sommate ai totali del processo padre.

- Seleziona un chip di serie con il puntatore o la tastiera per nasconderla/mostrarla e confrontare direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili su viewport mobili).
- **Dati** apre una tabella scorribile da tastiera con ultimo valore, media, picco, numero di campioni e orario dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati diversi; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente estesa all'intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reimposta cronologia** da **Metriche** per visualizzare in anteprima e troncare la cronologia delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Verifica record di audit** disponibile se l'esito della risposta è sconosciuto.

Usa il [Generatore di dashboard](#dashboard-builder) in una qualsiasi area di lavoro per comporre i pannelli. I suoi grafici di CPU e memoria utilizzano le stesse osservazioni archiviate della pagina **Metriche** del progetto.

### Topologia {#topology}

L'azione **Area di lavoro** apre l'[editor dei target](./topology.md): bozze versionate, convalida del posizionamento, evidenze delle connessioni e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi provisionati e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nella vista), anziché rimpicciolire tutti i deployment dentro la finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; elenchi di processi, identificatori delle immagini e configurazione completa rimangono nell'inspector. I grafi delle dipendenze usano corsie consumer/provider con un canale di instradamento libero; sugli schermi stretti diventano un'unica colonna. I grafi privi di evidenze delle dipendenze usano una griglia compatta. L'inspector Connessioni spiega le evidenze alla base di ciascun collegamento.

La barra degli strumenti fornisce la ricerca dei nodi, le viste grafo ed elenco, lo zoom, il blocco del posizionamento, lo schermo intero e l'aggiornamento. **Adatta grafo** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di lavoro per eseguire la panoramica, usa il pizzico per ingrandire/ridurre oppure tieni premuto Ctrl/Command mentre scorri per regolare lo zoom. Quando l'area di lavoro ha il focus, i tasti freccia spostano la vista, `+` e `-` regolano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e compare quando l'area di lavoro dispone di spazio sufficiente, anche quando è aperto un inspector.

Trascina una scheda per riposizionarla. Una scheda con focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla di più. **Blocca posizioni nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra un polling e l'altro e al ricaricamento della pagina in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout reattivo. La ricerca o la selezione di un nodo lo porta nella vista a una scala leggibile. Spostare una scheda ne modifica soltanto la posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto ad esse. Le aree di lavoro ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti diretti oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per visualizzare le evidenze registrate. Se una scheda blocca un percorso, la relativa relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un inspector accanto al grafo sulle finestre ampie e un pannello modale sulle finestre strette. Le schede Prism offrono le viste disponibili per panoramica, connessioni, configurazione, metriche e log. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del pannello. Le letture si aggiornano con il polling; la modifica dell'ambito cancella la selezione precedente. Una capacità host sconosciuta non viene rappresentata come indicatore. I controlli locali del ciclo di vita seguono i permessi della Console; le applicazioni remote rimangono gestite tramite lo stack proprietario.

### Container {#containers}

`/containers` nello workspace di Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle relative etichette di proprietà registrate. **Totale locale** conta le righe in tale ambito.

Selezionando uno stack remoto o di cluster viene mostrata l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina dei dettagli dello stack. Ogni riga disponibile mostra il servizio e il container, con le relative porte segnalate, il ciclo di vita, lo stato di salute e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato di runtime deve ancora essere osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e offrono l'opzione Riprova. La pagina non considera mai i metadati dello stack non disponibili come prova che non esistano stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono un'unica richiesta.

L'inventario mostra lo stato osservato, l'immagine, lo stato di salute, le porte pubblicate e l'ambito. **Non segnalato** non attesta lo stato di salute. È possibile ispezionare i log direttamente da una riga. Avvio, arresto, rimozione e caricamento dei log associano ogni mutazione all'ID Docker esatto del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato e impediscono azioni duplicate concorrenti, così che un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa indica che la conferma non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non riesegue mai automaticamente la mutazione. Se anche l'aggiornamento non riesce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare ruoli e proprietà. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; selezionalo per ispezionarne il motivo.

### Deployment {#deployments}

Apri **Deployment** nello workspace di sistema per visualizzare i trasferimenti e gli avvii registrati tra i progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi origine, attore e release quando registrati. Ciò non dimostra cosa sia attualmente in esecuzione. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e i relativi stati di successo non attestavano un deployment di artefatti. Il suo vecchio percorso di mutazione è disabilitato sia in RPC sia in Console; utilizza il flusso di lavoro release/stack per eseguire il deployment o tornare a una release precedente.

Le osservazioni sui trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra nodo, app, ultima fase e messaggio diagnostico. **Dettagli del trasferimento** espone l'ID dell'operazione, l'ora di osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Alert {#alerts}

Apri **Alert** nella navigazione globale per visualizzare gli alert in tutti gli workspace. Quando la barra di stato mostra un conteggio di alert attivi in corso, selezionalo per andare direttamente a **Alert attivi** all'indirizzo `/alerts#firing`. Questo funziona anche da uno workspace di progetto. Il collegamento nella barra di stato richiede il permesso di lettura del riepilogo degli alert, degli alert attivi e delle regole.

Le notifiche desktop e sonore utilizzano il permesso di lettura degli alert attivi. La prima lettura riuscita registra ciò che è già in stato di attivazione. Gli alert successivi di gravità pari o superiore a quella selezionata in **Impostazioni** possono inviarti una notifica da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione annulla le letture in sospeso. Una sessione appena autorizzata inizia con il proprio elenco di alert attivi.

L'elenco attivo mostra fino ai 100 alert in corso più recenti, con gravità, messaggio e ora di attivazione. Un alert confermato rimane nell'elenco finché non si risolve. Se gli alert rientrano prima che tu apra il collegamento, la sezione indica che non ci sono alert attivi. La conferma di un alert e la modifica della relativa regola richiedono ciascuna il permesso corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un parametro ottimistico `expectedRevision` in modo che le modifiche concorrenti falliscano in modo pulito invece di sovrascriversi silenziosamente a vicenda.

Un pannello unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) combina le notifiche di alert e flussi in un unico feed e sincronizza le conferme di lettura private per account tra le schede tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni e **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Lo workspace selezionato filtra le definizioni in base ai relativi target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito di destinazione. Una definizione con target in più stack appare in ciascuno workspace corrispondente. Una ricevuta legacy associata a un solo progetto appare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per controllare il target o **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Trace {#traces}

`/traces` è il visualizzatore di trace distribuite con ambito di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre e carica direttamente le trace corrispondenti in un'unica query mantenendo il contesto di navigazione. Entrambe le RPC dell'elenco e della mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled` con un polling ogni 15 secondi (con aggiornamento manuale tramite il pulsante della barra degli strumenti o `R`), in modo che un errore in un endpoint mostri un avviso senza svuotare l'altra vista.

Filtra l'elenco delle trace recenti (fino a 50 trace corrispondenti, impaginate tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un solo clic. Espandendo una riga di trace si apre la relativa gerarchia **SpanWaterfall** che mostra il servizio, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error` di ogni span. Accanto all'elenco, **Mappa dei servizi** tabula i conteggi delle chiamate da origine a destinazione, la latenza media e la percentuale di errore (evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, hostname, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'orario dell'ultimo health check registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per singolo nodo: drain, rimozione, modifica.
- La modifica di host, porta SSH, utente o metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziali SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le credenziali archiviate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase archiviata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti invece di presentare vecchi esiti positivi come attuali) e le operazioni destinatario pubblicizzate da quel backend; i filtri per nodi non integri mantengono il focus durante l'analisi della diagnostica mirata. La mancanza di prove di partecipazione da un daemon più vecchio viene mostrata come sconosciuta.

In **Nodi → Aggiornamenti backend gestiti**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente su ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere **Applica piano revisionato**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Ciascuna scheda si carica in modo indipendente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, fallimenti, conteggi di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, indicando esplicitamente le origini legacy non registrate e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né attestano l'idoneità al ripristino. Usa [`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti a livello di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e riflesso nel selettore del workspace nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato del progetto e l'identificativo nel registro, il conteggio degli stack attivi rispetto al totale degli stack registrati (separando le sorgenti di configurazione principali da quelle importate), il percorso assoluto della directory, gli stack abilitati e l'età della registrazione; selezionando la scheda si apre il workspace di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano in modo concorrente.

Le azioni disponibili seguono i permessi `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera lo scaffolding di un progetto iniziale verificato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — associa le configurazioni di stack delle sottodirectory al progetto selezionato.
- **Impostazioni del progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni di stack associate.
- **Rimuovi progetto** (`removeProject`) — annulla la registrazione del progetto senza eliminare alcun file su disco. La rimozione rimane disabilitata ogniqualvolta `runningStacks > 0` finché tutti gli stack in esecuzione in quel progetto non vengono arrestati.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un demone. **Host** seleziona il demone connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni lettura identifica l'host segnalante, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna snapshot di sistema** per una singola rilevazione.

In Omnitron 0.4.15, **Ispeziona storage** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Storage**, lo stato hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem ha ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot attraverso la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta le credenziali della mesh, la pagina indica il nodo e il permesso da verificare. Un `viewer` può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Il carico della CPU, la memoria allocata, il mount più pieno e il throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del demone, la memoria di processo, la build segnalata e il carico espandibile per singolo core. **Storage** elenca tutti i mount segnalati per utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità di collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un clock remoto avanti di oltre 15 secondi viene segnalato separatamente. CLI e agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Costruttore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** ti consente di scegliere i conteggi delle applicazioni e i totali delle risorse, la cronologia conservata di CPU o memoria, gli errori e i riavvii, il runtime del controller o gli avvisi attivi. Imposta il titolo, la larghezza e il nome esatto opzionale dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro le modifiche concorrenti al layout) oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano i campioni conservati con i loro timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Una sorgente non disponibile o un permesso mancante viene mostrato sul pannello interessato. Una richiesta di avvisi fallita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, selezionando un'altra sorgente dati o finestra temporale la si legge una sola volta. **Aggiorna** richiede un'altra osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra temporale. **Nuova dashboard** crea una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON versionato tra browser. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo storage rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account connesso e le preferenze di avviso locali del browser:

- **Generale** — mostra il profilo dell'account corrente (nome utente, nome visualizzato, ruolo, ID utente) insieme alla scheda **Runtime backend** (`BackendRuntimeCard`).
- **Sicurezza** — cambio password self-service validato lato client con `consolePasswordError` prima di invocare `OmnitronAuth.changePassword`.
- **Sessioni** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`, contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite `OmnitronAuth.signOut` e offre **Revoca tutte le altre** quando è attiva più di un'altra sessione.
- **Notifiche** — interruttori locali del browser (`localStorage`) per le notifiche desktop (che richiedono il permesso `Notification` del browser all'abilitazione), gli avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selezione del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**) si trova nel menu **Account** dell'intestazione anziché in una scheda separata delle Impostazioni.

## Flusso di autenticazione {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Il token di accesso è conservato in `sessionStorage` sotto la chiave `omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso anonimo a livello di trasporto. Gli ID di sessione rimangono credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nella UI {#rbac-in-the-ui}

L'applicazione web utilizza i tre ruoli umani del demone (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita a partire dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste alcuna matrice dei ruoli mantenuta separatamente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` del progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli di mutazione e finestre di dialogo | Nascosti quando manca la corrispondente capacità RPC |
| Accesso | Mostra i permessi dei metodi dell'account corrente; i controlli degli account amministratore richiedono i propri permessi specifici |
| Workspace SSH | Solo amministratori, con verifica attiva della sessione e della titolarità su ogni operazione |
| Impostazioni | Preferenze dell'account/sessione correnti e modifica della password |

`useAccess()` e `Can` utilizzano capacità tipizzate `service.method`; `AccessBoundary` usa l'entry point di autenticazione solo-guardia di Prism. Una verifica mancante o fallita non concede nulla. Il demone applica i controlli in modo indipendente su ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

## Flusso degli eventi in tempo reale {#real-time-event-flow}

L'applicazione web utilizza `OmnitronEvents` per gli aggiornamenti in tempo reale:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

I canali vengono validati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — i nomi sconosciuti restituiscono `400 Bad Request`), e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/` (distinguendo le interruzioni di trasporto ambigue dai fallimenti confermati tramite `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

L'applicazione web si sottoscrive tramite un singolo `DaemonWsClient` (`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso. La barra di stato mantiene una sottoscrizione attiva in tutta la Console autenticata, incluso l'accesso diretto a Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono la stessa connessione; abbandonare una pagina non disconnette la barra di stato.

**Live** significa che sia l'autenticazione sia la sottoscrizione agli eventi sono andate a buon fine. **Polling** significa che il push non è disponibile e un polling limitato fornisce gli aggiornamenti. Il rilascio dell'ultimo consumer reimposta immediatamente lo stato della connessione; una pagina precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni revocate chiudono le rispettive sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
fa da proxy verso il demone (vedere `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del demone) e `/ws` → il trasporto WebSocket
Netron del demone su `:9802`. Il demone deve essere già in esecuzione
(`omnitron up`).

Il server di sviluppo si trova deliberatamente sulla porta `9810`, al di fuori
dell'intervallo `9800`–`9803`. In precedenza richiedeva la porta `9802` — la porta
WebSocket del demone — quindi non poteva avviarsi mentre il demone con cui deve
comunicare era in esecuzione, e il suo stesso proxy `/ws` puntava a se stesso.
Accedi con lo stesso account che usi per la build di produzione: la migrazione
`001_initial_schema` crea un singolo utente seed `admin` con password `admin` al
primo avvio del demone, e la password deve essere cambiata tramite Impostazioni → Sicurezza
prima dell'esposizione esterna. L'avvio della Console ripiega sul loopback finché
questo seed rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket
finché la verifica delle credenziali non conferma che il seed non è più accettato;
anche una verifica non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato finisce in `webapp/dist/`. **Non** viene servito direttamente
dal demone: `omnitron webapp start` avvia un container `omnitron-nginx` che monta
`dist/`, lo serve su `:9800` e agisce da reverse proxy per `/netron/*` verso il
listener HTTP del demone (`:9801`) e `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la
validazione mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva insieme backend e frontend quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare gli asset del browser non può attivarli. Pianifica il riavvio del demone
attorno ai carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI,
quindi cambia gli asset serviti. Mantieni disponibile il frontend precedente per
un eventuale rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e lo stato dei
processi figli, non soltanto il conteggio aggregato online. Verifica che gli
eseguibili nativi esistano ancora, che il grafo delle dipendenze installate
risolva l'istanza Titan prevista e che i controlli di runtime immutabili abbiano
esito positivo. I processi a lunga esecuzione possono rimanere in stato sano
dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Preserva il backend precedente, il frontend, la configurazione, uno snapshot
coerente del database, i lockfile e gli artefatti effettivi delle dipendenze.
Una revisione dei sorgenti o un manifest degli hash da soli non possono ricostruire
un runtime non archiviato collegato in sviluppo. Non sostituire il vecchio hash di
integrità di un esperimento per ammettere nuove dipendenze; registra una
continuazione distinta e conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e controlla
lo stato di salute dell'applicazione oltre allo stato del processo. Testa le viste
admin, operator e viewer, la revoca delle sessioni e una connessione SSH verificata
in modo indipendente. Verifica che le modifiche alla fiducia e gli eventi del
ciclo di vita del terminale compaiano in Audit. Rimuovi gli account di test
temporanei e chiudi le shell di test dopo la verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della console è in esecuzione / in salute |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è arrestata) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo
risultato strutturato e senza testo di avanzamento. Un'operazione successiva fallita
dopo un avvio riuscito viene segnalata come `outcome: "applied"`, anziché implicare
che la Console sia stata nuovamente arrestata. Usa `omnitron --json webapp status` per
ispezionare lo stato osservato del container; consulta
[Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del
workspace per tornare a un progetto. L'apertura di un link a un altro progetto ti
porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro
del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura
iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento
fallisce dopo un successo precedente, le pagine che mantengono l'ultima osservazione
la contrassegnano come obsoleta. La negazione dell'accesso azzera le letture protette
nella vista interessata. Una risposta tardiva dalla vista precedente non può
ripopolarla. Controlla il workspace corrente e i permessi prima di riprovare.

## Caratteristiche delle prestazioni {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata con `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il demone a intervalli regolari e lo
  store realtime condiviso `zustand` applica gli eventi ricevuti in push; nessun
  livello di cache TanStack/React Query. `usePolledResource` e `usePollingEffect`
  associano il polling in `useLayoutEffect` (aggiornando i ref delle callback solo
  dopo i render completati) in modo che `<Suspense>` di React disconnetta i timer e
  metta in pausa le letture in background mentre una vista è sospesa o nascosta, e
  i lettori di inventario montati rimangano disponibili durante i poll in fase di layout.
- **WebSocket** per i sottoscrittori di `OmnitronEvents` — un socket
  `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina in `src/pages/` e registra la sua rotta lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la command palette e il route guard leggono la stessa definizione. Usa il builder URL condiviso del workspace per i link alle risorse.
3. Leggi tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati di progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di workspace e il ruolo con privilegi minimi che può usare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Usa solo il token di autenticazione;
  per i segreti veri e propri, il posto giusto è `OmnitronSecrets` del demone.
- **Fare polling anziché sottoscriversi.** Quando `OmnitronEvents`
  emette già la modifica, usalo: risparmia al demone molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni rotta protetta deve stare
  sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad-hoc per singola pagina
  generano divergenze.
- **Chiamare il demone direttamente con `fetch`.** Usa i proxy
  di servizio tipizzati da `src/netron/client.ts`: trasportano il
  token bearer e forniscono tipi end-to-end dai DTO del demone.

## Amministrazione SSH e ruoli {#ssh-and-role-administration}

Il [workspace SSH](./terminal.md) fornisce schede terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita CLI/backend condiviso tramite Xec. Viene caricato in modalità lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del demone in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, cambiare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono committate insieme; le query alla directory degli account non restituiscono mai hash delle password o segreti di secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per indicare la posizione e navigare. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I livelli superiori del breadcrumb usano il routing lato client, quindi la navigazione tra le sezioni preserva gli spazi di lavoro montati e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare le schede e le sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb superiori rimandano agli inventari leggibili dall'operatore. Il pulsante Indietro del browser ripristina la pagina di provenienza con lo spazio di lavoro e il filtro originali.

La shell dell'applicazione occupa l'intero viewport disponibile. Intestazione, navigazione e barra di stato rimangono fisse nella finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e il canvas della topologia gestiscono autonomamente il proprio scorrimento interno. Su schermi stretti, la barra di stato nasconde progressivamente i dettagli secondari mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori per lo sfondo del terminale, il testo, il cursore e la selezione.


### Feedback per le operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto rilevante e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza un aggiornamento vocale ogni secondo; le preferenze per la riduzione del movimento vengono rispettate.

La connessione e la chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e ruoli, le importazioni di stack, le letture/pianificazioni/modifiche della topologia, i salvataggi delle definizioni di automazione, la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono nella finestra di dialogo o nello spazio di lavoro in cui è stata richiesta l'operazione. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte e file fornito dal demone; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato oppure un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che ha avviato l'azione; evita banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo né una percentuale fittizia. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non sono una modalità di interazione aggiuntiva.

CLI e agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono l'accesso negato (403), la perdita dell'identità (401), i conflitti (409) e l'autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto di automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e un contesto allineato separato da divisori sottili. I messaggi multilinea mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Sulle finestre strette il messaggio si sposta sotto l'orario, l'applicazione e il livello, mentre i campi dei metadati si impilano.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e riporta il focus sul controllo di apertura. I campi dell'applicazione, gli orari di evento e acquisizione, lo stream di origine, la traccia e le etichette rimangono leggibili senza dover aprire una scheda JSON. **Evento grezzo** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e segnala eventuali errori degli appunti offrendo un fallback di testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Spostando il focus su un'area della tabella dotata di nome è possibile scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane all'esterno delle righe scorrevoli e si riorganizza quando il suo contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile anziché comprimere le loro colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i progetti; il selettore dello spazio di lavoro non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (azione propria del demone), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa memorizzata rimane disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Carica precedenti** congela la pagina visibile e segue l'ID dell'ultima voce. Il server ordina gli eventuali timestamp uguali per ID e confronta i timestamp all'interno di PostgreSQL, in modo che la minore precisione dei timestamp di JavaScript non possa saltare alcun record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede l'aggiornamento; una cronologia non disponibile non viene rappresentata come un registro vuoto e sano. I dettagli strutturati hanno una dimensione limitata e le credenziali vengono oscurate sia in scrittura che in lettura, inclusi gli array annidati provenienti da record precedenti. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

La sezione Access utilizza un menu compatto per le azioni dell'account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito in caso di nessuna corrispondenza. I permessi continuano a provenire dal demone; la riorganizzazione visiva non modifica le policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono i viewport piccoli utilizzando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione rimangono raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie di campi dei moduli si impilano sulle finestre piccole e le azioni secondarie dell'account restituiscono il focus da tastiera al controllo che le ha aperte quando vengono chiuse. Apri una finestra di conferma per esaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione dello spazio di lavoro utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di voci nel menu hanno una spaziatura simmetrica dei divisori e il menu scorre all'interno del viewport come un'unica area di navigazione da tastiera. I tasti freccia spostano tra le voci; Inizio/Fine raggiungono le estremità. **Aggiungi progetto** apre il modulo di registrazione esistente ed è proposto solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia i test colocati in `webapp/src` utilizzando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Spazio di lavoro Automation {#automation-workspace}

Gli amministratori utilizzano **Pipelines** per modificare le dipendenze delle attività, selezionare i target di esecuzione ed esaminare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nello spazio di lavoro selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** mette in collegamento un operatore con un team tramite connettori di sottoscrizione locali. Nello spazio di lavoro di sistema un'intervista guidata può consigliare uno starter di progetto. In uno spazio di lavoro di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal demone, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I build watcher per le applicazioni registrate compaiono nello stesso stato di watch dei classici file watcher.

Le letture delle definizioni, le build iniziali e le ricompilazioni in watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto all'entry sorgente. Non dipendono dalla directory di lavoro del processo controller. I sorgenti dei pacchetti dello spazio di lavoro vengono compilati secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Spazio di lavoro File {#file-workspace}

[File](./files.md) fornisce due posizioni di nodi indipendenti organizzate a schede, modifica del testo con controllo di versione e copie durevoli tra nodi. Le schede di Prism e i viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo all'apertura di un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account OS del demone; la configurazione del nodo può restringere le root, renderle di sola lettura o disabilitare l'accesso. La selezione di una singola directory espone modalità esplicite di archiviazione in file e di impacchettamento e ripristino, con formati verificati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, la salute dei nodi, l'avanzamento del rollout e l'avanzamento delle build di release sono dichiarati nel livello DTO comune; le implementazioni del demone utilizzano le stesse definizioni. Le esportazioni esistenti dei tipi di servizio rimangono disponibili per compatibilità. Il typechecking della Console non carica le implementazioni di demone, database o servizi, e un test di regressione sul grafo del compilatore garantisce tale confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il controllo dei tipi e
compila in una directory temporanea prima della pubblicazione. `omnitron webapp build`
utilizza lo stesso percorso. Non consente mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito atomicamente, mentre la
directory montata rimane al suo posto. Gli URL esistenti non possono cambiare i propri byte.
Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni;
la pulizia rimuove esclusivamente i file registrati nel proprio registro di pubblicazione i cui byte siano
rimasti invariati. Non elimina mai file non correlati. Il registro e un lock esclusivo in scrittura
si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock
con il proprio PID per l'ispezione; verifica che il processo si sia arrestato prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di
`webapp/dist/index.html`. Includi la Console precompilata completa prima del congelamento;
un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime
sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi
attivalo tramite il workflow di [passaggio di consegne del backend](./backend-handoff.md) e
riconcilia il container della Console con `omnitron webapp start`.

Vengono messe in cache solo le risposte degli asset andate a buon fine: gli URL con hash basato sul contenuto sono immutabili;
gli asset privi di hash richiedono una rivalidazione dopo un'ora. Le risposte fallite, inclusi i
chunk mancanti (404), utilizzano `Cache-Control: no-store`. Questo impedisce che un file
temporaneamente mancante mantenga un browser su una rotta fallita dopo il ripristino. I browser
che hanno memorizzato in cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la propria build caricata. La Console confronta il proprio ID di build con la
versione in `/console-version.json` utilizzando il
[monitoraggio degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices).
Due avvisi offrono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un ID di build diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verifica la
  connessione prima di dare per scontato che sia disponibile una nuova build.

Una rotta fallita lascia montati gli editor e i terminali aperti. Salva la tua bozza
e verifica eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche
non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console
non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, usa `pnpm exec xec build-console --out-dir`
con una nuova destinazione per verificare, creare il bundle e marcare un candidato. Per pubblicare
da un checkout revisionato, esegui il seguente comando. Compila nuovamente
e aggiorna la directory `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il checkout revisionato precedente, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia il
demone, le applicazioni né i worker degli esperimenti. L'aggiornamento del codice backend rimane un'operazione
separata di [manutenzione del demone](./daemon.md#updating-a-source-runtime).

La Console configura il motore di grafici utilizzato da Prism con i renderer a linee/aree e a barre,
le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni.
Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungi ulteriori importazioni di grafici nel
file `src/charts.ts` della Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion
preservano l'ordine di inizializzazione dei sorgenti; testa l'app compilata in un browser dopo
aver modificato le regole di chunking, non limitarti a un codice di uscita positivo del bundler.

La suite di regressione del publisher include la sostituzione interrotta dell'HTML, gli asset
delle schede aperte esistenti, i conflitti su URL immutabili e la conservazione limitata. Eseguila con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente sana dalla copertura antecedente
all'esistenza delle ricevute durevoli. Espandi **Cronologia prima delle ricevute · copertura e lacune**
per ciascun intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e
ripristinati, l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile.
Questa vista utilizza le stesse evidenze di `omnitron node check`; consulta la
[procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione,
l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile;
nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Coda live dei log e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione inizia con un massimo di 200 voci di log. Con un cursore, la
coda live esegue il polling a intervalli di due secondi con una finestra limitata fino a 50
eventi corrispondenti per poll e conserva fino a 2.000 righe nel browser. Una finestra
satura viene contrassegnata esplicitamente: un picco improvviso può superare quanto mostrato dalla coda. Usa un
intervallo temporale storico e la paginazione per consultare l'intero registro conservato nel database,
inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal
e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa
visualizzazione limitata. Un indicatore di acquisizione sano non garantisce che ogni
riga archiviata sia attualmente visibile sullo schermo.


### Release e deployment correnti {#releases-and-current-deployments}

La vista **Stato del deployment** in Release e nei dettagli dello stack combina l'inventario
esistente del progetto con la cronologia dei deployment. Mostra il conteggio effettivo
delle applicazioni in esecuzione/configurate di ciascuno stack e la raggiungibilità dei nodi. L'ultimo deployment
registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller
utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive
un'osservazione del controllo sorgente al momento della build, non un deployment locale. I processi che
non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture
fallite e i nodi irraggiungibili restano sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store
condiviso del workspace; cambiando progetto vengono scartate le risposte tardive del vecchio workspace.

Le ricevute di avvio verificate appaiono separatamente dalla cronologia dei deployment, con copertura
per nodo e motivazioni concrete per evidenze mancanti o contrastanti. **Ispeziona
file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati.
L'azione mostra l'avanzamento e mantiene il risultato dotato di timestamp separato dall'identità di avvio:
file installati modificati, release di base ambigue e backend dei nodi non supportati
non diventano una release in esecuzione verificata. Gli entry point corrispondenti sono
etichettati come controlli parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungi
`--inspect-installed` per eseguire lo stesso confronto su disco su richiesta. Consulta
[Release e verifica](./releases.md#understand-what-is-built-and-what-is-running)
per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia operatore dal terminale
- [Riferimento ai servizi](./services-reference.md) — ogni RPC
  consumata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC
  `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a
  componenti UI selezionati (la maggior parte dell'interfaccia è in MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC
  browser sottostante su cui si basa il client netron di Prism
