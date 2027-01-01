---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Trova l'applicazione giusta, leggi insieme readiness e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Console web {#web-console}

La Console aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e generazione. **Può servire traffico?** Esamina i
controlli di readiness dell'applicazione e la relativa osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
la Console è in esecuzione, apri l'URL indicato in quel report e accedi. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per una verifica in sola lettura.

Questa guida segue la [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio di una build di anteprima della Console.
Confronta lo stack, la readiness e le metriche. Seleziona un'immagine per aprirla a dimensioni reali.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di indicizzazione
   segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del processo.
   Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non è possibile datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   intorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il conteggio da solo non può indicare
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dal target
corrente, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome anche dopo un
riavvio. Controlla questi tre pannelli prima di trarre una conclusione.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Lo stato del processo e la readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda dei log segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con quelli dell'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una volta sola. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica che non è presente alcun campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane escluso dall'URL.
Il cambio di pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento della pagina identificano tutti la stessa applicazione. Il pulsante Indietro del browser torna al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack filtra tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riepiloga l'ambito corrente. Sugli schermi stretti l'intestazione mostra soltanto il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul bordo iniziale, con una
spaziatura aggiuntiva prima dei comandi ordinari. I footer delle schede raggruppano tali comandi
ordinari sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sole icone
identificano la propria azione e risorsa per le tecnologie assistive.

I menu overflow usano il componente condiviso `RowActions`: prima i comandi ordinari,
poi i comandi distruttivi alla fine oltre un separatore. La navigazione da tastiera segue
quell'ordine ed Escape riporta il focus sul trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

La Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile contrassegna il controllo attivo; la selezione dei file è indipendente
dal cursore. La palette dei comandi usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida ai tasti |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Metti a fuoco la ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Up/Down, Home/End, Page Up/Down | Sfoglia le righe; Invio apre, Spazio seleziona, Escape torna alla viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello sul suo elenco file; passa tra A/B, anche su schermi stretti |
| File | Escape | Passa tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Up/Down, Space, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva un file, seleziona le voci caricate |
| File | Enter, Left/Right, Alt+Left/Right | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Delete | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai ai log visualizzati più recenti |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra
sul relativo elenco file, esattamente come selezionando una riga con il puntatore. Tab passa quindi tra A/B.
Escape accede agli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Il clic su un input o selettore ne preserva intenzionalmente il
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra di dialogo dell'editor scorre le schede, gli strumenti
e il documento di quella finestra, mai i controlli in background. Le altre scorciatoie e l'input testuale restano associati a quella superficie;
la Console non intercetta i comandi digitati, la composizione di testo o gli eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto nascosto
non può eseguire scorciatoie destinate a un'altra pagina.

La palette dei comandi usa `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
proviene da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni della Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti di ricerca/aggiornamento
esistenti possono esporre `data-console-command`; i workspace specializzati
registrano le azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale `keydown`. Mantieni il callback di ciascun comando
condiviso con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi/container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, lo stesso resolver dell'infrastruttura,
la stessa precedenza dell'ambiente e gli stessi riferimenti al vault dello stack usati dal builder di avvio.
La diagnostica in sola lettura utilizza i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente delle applicazioni. I metadati
vengono preservati attraverso i passaggi di consegne tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza runtime indipendente.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il relativo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti rimangono sul proprio nodo fisico; le corrispondenze ambigue restano
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici delle applicazioni a
quelle visualizzate, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta di topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti invece di un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni degli stack
remoti tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti: le connessioni arbitrarie
create solo all'interno del codice applicativo non vengono dedotte e la configurazione corrente
può differire da quella di un processo non ancora riavviato. Un container verde
conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio ai collegamenti e si ridispongono su una sola colonna sugli schermi
stretti. La selezione di un nodo ne evidenzia le connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione utente
che per caso si chiama `omnitron`.

## Stack tecnologico {#tech-stack}

| Layer | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | Prism `Chart` / `useChart` (ApexCharts caricato in modalità lazy) |
| Grafi | `@xyflow/react` v13 (topologia, grafi delle dipendenze) |
| Stato | Store `zustand` in `src/stores/` |
| Code splitting | `React.lazy()` per pagina; xterm si carica con SSH; i componenti Prism usano sottopercorsi espliciti |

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
  - `pages/` — sezioni della Console caricate in modalità lazy
  - `components/` — elementi costitutivi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli builtin di Node importati da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la command palette utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione include un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra il nome utente e il ruolo, le opzioni esplicite per il tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** e **Esci**. Il daemon verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, è possibile aprire una risorsa tramite il suo workspace e il nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di risorsa non disponibile con un collegamento diretto alla prima pagina di destinazione accessibile, senza ripetere le query negate; i segnalibri salvati verificano i permessi e gli stack esistenti prima di eseguire la navigazione.

| Ambito | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Recupero owner | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Release, Deployment, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di un progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Un deployment remoto apre lo stack che lo segnala. Un processo standalone appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account per ispezionare un processo e quello per avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Seleziona un progetto e uno stack per visualizzarne le applicazioni, incluse quelle rilevate su un nodo remoto. Nel workspace di sistema l'inventario comprende i processi di questo daemon, raggruppati per progetto registrato in righe comprimibili **Per progetto** (che mostrano il conteggio dei problemi per progetto e i totali online, con un gruppo separato **Processi non assegnati**) e un selettore **Elenco** per confrontare fianco a fianco tutte le applicazioni in base all'uso delle risorse. Il ritorno da una pagina di dettaglio di un'applicazione ripristina il workspace, la riga, i filtri/ricerca, la modalità di visualizzazione e i gruppi compressi.
Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la memoria residente segnalate per la selezione.

Leggi insieme **Processo** e **Salute**. Un'applicazione può essere online mentre il suo probe di integrità sta fallendo. **Salute sconosciuta** indica che il controller non dispone di alcuna rilevazione. I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**, il tasto Esc svuota il campo mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero per CPU, memoria, uptime e riavvii; **Distribuzione risorse** riguarda solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, la Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegata direttamente dal workspace di sistema. Con i permessi adeguati, un nome locale apre quell'applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione risorse** per confrontare i sei valori più alti di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e l'icona a freccia condividono un unico controllo di apertura/chiusura. Gli utenti da tastiera possono raggiungerlo con Tab e attivarlo con Invio o Spazio. La scala si adatta al valore più elevato. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e mantiene gli ultimi valori disponibili. Prima della prima lettura riuscita dell'inventario, la Console mostra l'errore e propone **Riprova**. Il polling periodico viene messo in pausa quando la scheda è nascosta.

### Elenco e dettaglio applicazioni {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica un deployment e il relativo stack, lo stato del processo, lo stato di salute rilevato, le istanze, il PID, l'uptime, la CPU e la memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati, lo stato della build in watch (**Watch disattivo**, **Watch non confermato**, tentativo di build rispetto alla generazione accettata e **Ultimo aggiornamento non riuscito rilevato qui** dopo il ripristino) e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente per il runtime selezionato e conservando i filtri dell'elenco precedenti al ritorno. **Metriche** carica lo storico all'apertura. Gli operatori con i relativi permessi possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le rilevazioni. Una protezione condivisa nella scheda per i comandi in sospeso copre **Applicazioni**, il dettaglio dell'applicazione e **Topologia** (mantenendo un blocco per handle sulle operazioni in corso affinché clic simultanei su uno stesso processo non possano duplicare i comandi, e richiedendo una nuova generazione di avvio — non soltanto una variazione del PID — per confermare **Riavvia**); gli errori restano circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, la Console consiglia di verificare il processo prima di riprovare e aggiorna l'inventario invece di segnalare il fallimento come certo. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra la disponibilità (readiness), la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo riporta un livello di gravità o un ultimo errore anche in presenza di una coda aggiornata) ed eventuali guasti rilevati o problemi di preservazione (`Not ready`). **Runtime** elenca le applicazioni e l'infrastruttura insieme a un selettore **Dettagli processo** che mantiene compresse le colonne di PID, uptime e singola istanza finché non vengono richieste. **Release e cronologia** carica le evidenze di avvio e gli esiti registrati in modo lazy all'apertura ed esegue il polling dello stato della release solo mentre è attiva. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore abilitato a una modifica consentita, questa scheda diventa **Configurazione e azioni**. Avvio, deploy e arresto utilizzano i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone agli operatori **Riprendi app installate**. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o in presenza di una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova verifica. Consulta [Riprendi applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, presente su una scheda di stack o nella relativa pagina di dettaglio, apre un report on-demand sulla disponibilità. È separata dall'avvio: non effettua mai il provisioning di servizi, non avvia app, non esegue comandi di verifica dell'integrità nei container e non applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano l'ora di rilevazione, le singole motivazioni e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito mantiene il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome di proprietà di un altro stack o una porta occupata rappresentano un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio invece di essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente codice attendibile del progetto in processi isolati, e poi ripetere la diagnostica. Questo permesso è indipendente da quello per visualizzare il report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti, valida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come prova per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari su RPC e servizi dell'host. Le credenziali del database, lo schema, le migrazioni e il corretto avvio dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **deployment online / configurati**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, mentre sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il footer e la dashboard leggono stack e app dalla stessa risposta dell'inventario; risposte tardive non possono sostituire i contatori di un altro workspace. Le rilevazioni non riuscite mantengono i propri conteggi con un indicatore di dato obsoleto. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi invece di presentare uno stato non rilevato come attivo.

La scheda della release di uno stack locale etichetta la propria scelta persistente come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della candidata sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando è necessario arrestare i processi correnti.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa working tree…** compare sugli stack locali arrestati che consentono avvii da sorgenti. Avvia lo stack dalla sua directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, abilita **Mantieni infrastruttura** per arrestare soltanto le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma resta disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un viewer può ispezionare lo stesso inventario ma non può eseguire alcun arresto. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato di salute corrente dell'applicazione e le eventuali evidenze di release provenienti dall'owner descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da solo non può dimostrare che ogni processo in esecuzione abbia caricato quella release. Consulta [Fissa uno stack locale](./releases.md#pin-a-local-stack) per la CLI e i limiti del recupero dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** viene rimosso tale filtro applicativo.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasferisce sia l'applicazione sia il nodo di registro in `/logs?app=…&node=…`. Questo funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto di integrità e i singoli controlli di ciascuna applicazione separatamente dallo stato del processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e i tempi di ripetizione separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa invece di apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per elementi verificati e ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza non viene mai trasformata in una lettura fittizia di stato integro o di perdita zero.

La modalità Live interroga periodicamente `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine meno recenti utilizzano `queryLogs`. Entrambe applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione della cronologia blocca entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se la cronologia si sposta sotto il cursore, Console invita ad aggiornare anziché saltare o duplicare voci. La rimozione dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non azzera la query. I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nella vista live sia in quella storica. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su gerarchia come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo di origine, i metadati strutturati e — quando è presente un `traceId` — passare direttamente alla relativa traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando di base; nella CLI `--grep` è un'espressione regolare. Usa **Cancella filtri** per azzerare i filtri di log attivi senza perdere il workspace selezionato.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` vedono anche **Reimposta cronologia** in **Log**. La conferma utilizza `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Verifica record di audit** nel caso in cui la risposta di conferma vada persa, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metriche** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket sono medie rispettivamente di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nel workspace di sistema, le schede riepilogano i processi del controller. In un progetto, conteggiano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le cronologie preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti dai deployment degli stack e dal registro dei nodi; un nome applicativo corrispondente su un'altra macchina non viene incluso. I totali per applicazione sono l'impostazione predefinita; le righe dei processi figli sono facoltative (opt-in) e non devono essere sommate ai totali del processo padre.

- Seleziona il chip di una serie con il puntatore o la tastiera per nasconderla/mostrarla e confrontare direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili su viewport mobili).
- **Dati** apre una tabella scorrevole da tastiera con ultimo valore, media, picco, numero di campioni e ora dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query non riuscita hanno stati distinti; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane sempre disponibile. Modificando ambito o finestra, la selezione viene caricata una volta anche quando Live è in pausa.
- L'acquisizione dei log ha esplicitamente ambito daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, automaticamente al massimo una volta al minuto.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reimposta cronologia** da **Metriche** per visualizzare in anteprima e troncare la cronologia delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Verifica record di audit** disponibile se la risposta è sconosciuta.

Usa [Dashboard Builder](#dashboard-builder) in uno qualsiasi dei workspace per comporre i pannelli. **Metriche** e **Dashboard Builder** condividono un unico lettore di cronologia, quindi modificare l'intervallo temporale non richiede un nuovo recupero dell'inventario dei processi, dei conteggi dei log o dello stato di archiviazione.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate, validazione del posizionamento, il pannello **Capacità repliche** (con **Aggiungi repliche alla bozza** quando è dichiarata la `capacity` dello stack), evidenze delle connessioni e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi provisionati e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nella vista), anziché rimpicciolire ogni deployment all'interno della finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa rimangono nell'ispettore. I grafi delle dipendenze usano corsie consumer/provider con uno spazio di instradamento ben definito; sugli schermi stretti diventano una colonna singola. I grafi senza evidenza di dipendenze usano una griglia compatta. L'ispettore Connessioni spiega l'evidenza di ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste a grafo e a elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Adatta grafo** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di lavoro per spostare la vista, pizzica per fare zoom oppure tieni premuto Ctrl/Command mentre scorri per regolare lo zoom. Quando l'area di lavoro ha il focus, i tasti freccia spostano la vista, `+` e `-` regolano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa ha un margine interno attorno al proprio viewport e compare quando l'area di lavoro dispone di spazio sufficiente, anche quando un ispettore è aperto.

Trascina una scheda per riposizionarla. Una scheda con il focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla di più. **Blocca posizioni dei nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra un polling e l'altro e al ricaricamento della pagina in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout reattivo. La ricerca o la selezione di un nodo lo porta nella vista a una scala leggibile. Spostare una scheda modifica esclusivamente la sua posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto ad esse. Le aree di lavoro ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una colonna singola. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Isola collegamenti** per isolarli. Apri **Connessioni** per vedere le evidenze registrate. Se una scheda blocca un percorso, la relativa relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafo sulle finestre larghe e un pannello modale su quelle strette. Le schede di Prism offrono riepilogo, connessioni, configurazione, metriche e log disponibili. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del pannello. Le letture si aggiornano con il polling; cambiare ambito cancella la selezione precedente. La capacità sconosciuta dell'host non viene renderizzata come indicatore. I controlli locali del ciclo di vita seguono i permessi di Console; le applicazioni remote rimangono gestite tramite lo stack proprietario.

### Container {#containers}

`/containers` nel workspace Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali appartenenti a quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di titolarità registrate. **Totale locale** conta le righe in quell'ambito.

La selezione di uno stack remoto o di cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di integrità e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile ne mostra la copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato a runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni mancanti degli stack tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano il problema e offrono Riprova. La pagina non considera mai i metadati non disponibili dello stack come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori simultanei condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, integrità, porte pubblicate e ambito. **Non segnalato** non attesta l'integrità e **Non pronto** ispeziona l'ultimo probe nativo del container (`probeIssue`) indipendentemente dall'integrità aggregata di Docker. Apri **Verifica spazio** per ispezionare i margini dei volumi host, i limiti di scrittura MinIO (con protezioni contro snapshot scaduti affinché stime obsolete non possano essere riutilizzate) e le prenotazioni batch di archiviazione attive o in pausa. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ciascuna mutazione all'ID Docker esatto del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato, riconciliano le risposte non confermate tra gli aggiornamenti e impediscono azioni duplicate simultanee, così che un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una disconnessione RPC indica che la conferma non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non ripete mai automaticamente la mutazione. Se anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato corrente prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita rispettano comunque ruoli e titolarità. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; spostaci il focus per ispezionarne il motivo.

### Distribuzioni {#deployments}

Apri **Distribuzioni** nel workspace di sistema per visualizzare i trasferimenti e gli avvii registrati nei vari progetti. Scegli un progetto o uno stack per filtrare la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per ciascuno stack, inclusi
la relativa origine, l'attore e la release quando registrata. Non dimostra cosa sia in esecuzione in questo momento.
La tabella separata delle app legacy conserva i record più vecchi, le cui etichette
di versione richieste e i cui stati di successo non stabilivano un deployment di artefatti. Il suo vecchio
percorso di mutazione è disabilitato sia nell'RPC sia nella Console; usa il flusso di lavoro
release/stack per il deployment o per tornare a una release precedente.

Le osservazioni sui trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni
importate. Ciascuna riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico.
**Dettagli trasferimento** espone l'ID dell'operazione, l'orario di osservazione e l'eventuale ID
della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto.
I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco
espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente.
La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi in tutti i workspace.
Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per andare direttamente ad **Avvisi
attivi** all'indirizzo `/alerts#firing`. Questa funzione è disponibile anche da un workspace di progetto. Il
collegamento nella barra di stato richiede l'autorizzazione per leggere il riepilogo degli avvisi, gli avvisi attivi
e le regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima
lettura riuscita registra ciò che è già attivo. Gli avvisi successivi di gravità pari o superiore
a quella selezionata in **Impostazioni** possono inviarti una notifica da qualsiasi pagina, inclusa una
scheda in background. La revoca dell'accesso o la disconnessione annullano le letture in sospeso. Una sessione appena
autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi più recenti attualmente attivi, con la rispettiva
gravità, il messaggio e l'ora di attivazione. Un avviso confermato rimane nell'elenco
finché non viene risolto. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione
indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa
regola richiedono ciascuna l'autorizzazione corrispondente; gli aggiornamenti e le eliminazioni delle regole passano
un `expectedRevision` ottimistico in modo che le modifiche simultanee falliscano in modo pulito anziché
sovrascriversi silenziosamente a vicenda.

Un riquadro unificato **Notifiche** (realizzato con `NotificationCenter` di Prism)
combina le notifiche di avvisi e flussi in un unico feed e sincronizza le conferme
di lettura private per singolo account tra le schede tramite `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`.
Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma
rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Il workspace selezionato filtra le definizioni in base ai loro target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare le esecuzioni direttamente e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito di target. Una definizione con target in più stack compare in ciascun workspace corrispondente. Una ricevuta legacy con un solo progetto compare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite con ambito di sistema supportato da
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e
`OmnitronTraces.getServiceMap`. La navigazione dal campo `traceId` di una voce di log apre
e carica direttamente le tracce corrispondenti in una sola query, preservando il contesto
di navigazione. Entrambe le RPC dell'elenco e della mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled`
con un polling di 15 secondi (con aggiornamento manuale tramite il pulsante della barra degli strumenti o `R`), in modo che un
errore in un endpoint mostri un avviso senza svuotare l'altra vista.

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, paginate tramite
`AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure
reimposta tutti i filtri con un clic. Espandendo una riga di traccia si apre la relativa gerarchia **SpanWaterfall**,
che mostra per ciascuno span il servizio, l'operazione, la barra temporale relativa,
la durata e il chip di stato `ok` / `error`. Accanto all'elenco, **Mappa dei servizi**
tabula i conteggi delle chiamate da sorgente a destinazione, la latenza media e la percentuale di errori
(evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, hostname, timestamp dell'ultimo avvistamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da
  `getUptimeBar`).
- L'orario dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile conserva l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota, rimuovi, modifica.
- La modifica di host, porta SSH, utente o metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziale SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave o una password elencata per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le relative credenziali archiviate. La sostituzione di una chiave cifrata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase archiviata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni non integre sul nodo (facendo scadere i controlli di readiness obsoleti invece di presentare vecchi esiti positivi come attuali) e le operazioni destinatario pubblicizzate da quel backend; i filtri per i nodi non integri mantengono il focus durante l'analisi della diagnostica con ambito ristretto. Le evidenze di partecipazione mancanti da un daemon più vecchio vengono mostrate come sconosciute.

In **Nodi → Aggiornamenti backend gestiti**, un amministratore sceglie la build e
l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente
a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento
della qualificazione. Verifica il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere
**Applica piano revisionato**. Gli utenti in sola lettura possono riaprire la ricevuta per vedere cosa è stato completato e
dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura
dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La
pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Sia **Backup**
(`/backups?tab=archives|operations`) sia **Impostazioni**
(`/settings?tab=sessions|security|notifications`) supportano URL `?tab=` salvabili nei segnalibri,
la cronologia Indietro/Avanti del browser e il fallback basato sulle autorizzazioni; **Impostazioni** carica le sessioni
attive su richiesta. Ciascuna scheda si carica
indipendentemente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti
se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non
  confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi
  saltati ed esclusi), esclusioni pianificate e copertura per singolo stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o
  ID archivio con data UTC e dimensione, indicando esplicitamente le origini legacy non registrate
  e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate,
  inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non
verificano la raggiungibilità della destinazione né dimostrano l'idoneità al ripristino. Usa
[`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi
mentre la scheda è visibile e rispecchiato dal selettore di workspace nell'intestazione. Cerca
i progetti registrati per nome o percorso; ciascuna scheda mostra il nome visualizzato
del progetto e l'identificativo nel registro, i conteggi degli stack attivi rispetto al totale degli stack registrati
(separando le sorgenti di configurazione primarie e importate), il percorso assoluto della
directory, gli stack abilitati e l'età della registrazione; selezionando la scheda si apre il workspace
di quel progetto. Le modifiche alla registrazione proteggono dalle revisioni obsolete quando i metadati
del progetto cambiano simultaneamente.

Le azioni disponibili seguono le autorizzazioni `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera lo scaffolding di un
  progetto iniziale revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository
  esistente contenente una configurazione Omnitron (dopo l'anteprima con
  `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — collega le configurazioni di stack delle
  sottodirectory nel progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository
  registrato ed elenca le configurazioni di stack collegate.
- **Rimuovi registrazione** (`removeProject`) — annulla la registrazione del progetto senza
  eliminare alcun file o risorsa conservata su disco, mostrando i motivi di blocco
  (incluso `runningStacks > 0`) quando la rimozione è bloccata.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni rilevazione identifica l'host che ha inviato i dati, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i valori oppure usa **Aggiorna snapshot di sistema** per effettuare una singola osservazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le rilevazioni hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato hardware e la capacità del filesystem restano visibili in modo indipendente. Puoi vedere quanti membri di un mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot tramite la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta la credenziale mesh, la pagina indica il nome del nodo e il permesso da verificare. Un viewer può selezionare un nodo. La credenziale del nodo può rispondere esclusivamente per il proprio host.

Carico della CPU, memoria allocata, mount più pieno e throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria dei processi, la build segnalata e il carico per singolo core espandibile. **Archiviazione** elenca tutti i mount segnalati in base all'utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità di collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica il nome di ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione accompagnata da un avviso. Il cambio di host azzera la rilevazione precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller oppure avvisi attivi. Imposta il titolo, la larghezza e l'eventuale nome esatto dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro le modifiche concorrenti al layout) oppure rimuoverlo. Queste azioni funzionano anche da tastiera. Su schermi stretti le schede si ridispongono su una singola colonna. L'azione **Dati** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano i campioni conservati con i rispettivi timestamp originali. I campioni mancanti lasciano delle interruzioni. Una sorgente non disponibile o un permesso mancante viene mostrato sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra temporale esegue una singola lettura. **Aggiorna** richiede una nuova osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra temporale. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON con controllo di versione tra browser. Le importazioni convalidano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo storage rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account connesso e le preferenze di notifica locali del browser:

- **Generale** — mostra il profilo dell'account corrente (nome utente, nome visualizzato, ruolo, ID utente) insieme alla scheda **Backend runtime** (`BackendRuntimeCard`).
- **Sicurezza** — cambio password self-service convalidato lato client con `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessioni** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`, contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite `OmnitronAuth.signOut` e mette a disposizione **Revoca tutte le altre** quando è attiva più di un'altra sessione.
- **Notifiche** — selettori locali del browser (`localStorage`) per le notifiche desktop (che richiedono il permesso `Notification` del browser al momento dell'abilitazione), gli avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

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

Il token di accesso è conservato in `sessionStorage` sotto la chiave `omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout lo rimuove e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione restano credenziali bearer; il sign-out autenticato verifica inoltre la titolarità.

## RBAC nell'interfaccia utente {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita a partire dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste alcuna matrice di ruoli gestita in modo indipendente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` del progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli e finestre di dialogo di modifica | Nascosti quando la relativa capacità RPC è assente |
| Accesso | Mostra i permessi dei metodi dell'account corrente; i controlli degli account amministratore richiedono i propri permessi specifici |
| Spazio di lavoro SSH | Solo per amministratori, con verifiche attive di sessione e titolarità su ogni operazione |
| Impostazioni | Preferenze correnti dell'account/sessione e modifiche della password |

`useAccess()` e `Can` utilizzano capacità tipizzate `service.method`; `AccessBoundary` usa la voce di autenticazione solo-guardia di Prism. Una verifica mancante o non riuscita non concede nulla. Il daemon applica autonomamente i controlli su ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

## Flusso degli eventi in tempo reale {#real-time-event-flow}

La webapp utilizza `OmnitronEvents` per gli aggiornamenti in tempo reale:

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

I canali vengono convalidati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — i nomi sconosciuti restituiscono `400 Bad Request`) e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usano il trasporto HTTP sotto `/netron/` (distinguendo le cadute di trasporto ambigue dai fallimenti confermati tramite `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e sottoscrive tramite `OmnitronEvents`.

La webapp effettua la sottoscrizione tramite un singolo `DaemonWsClient` (`src/netron/ws-client.ts`) che alimenta lo store condiviso in tempo reale. La barra di stato mantiene una sottoscrizione attiva in tutta la Console autenticata, incluso l'accesso diretto a Access, Files o Terminal. Le sottoscrizioni delle pagine condividono la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** significa che sia l'autenticazione sia la sottoscrizione agli eventi sono riuscite. **Polling** significa che il push non è disponibile e gli aggiornamenti vengono forniti tramite polling limitato. Il rilascio dell'ultimo consumer ripristina immediatamente lo stato della connessione; una pagina precedentemente connessa non può lasciare un indicatore Live obsoleto. Il sign-out e le sessioni revocate chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite funge da proxy verso il daemon (vedi `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket Netron del daemon su `:9802`. Il daemon deve essere già in esecuzione (`omnitron up`).

Il server di sviluppo è intenzionalmente in ascolto sulla porta `9810`, al di fuori dell'intervallo `9800`–`9803`. In precedenza richiedeva la porta `9802` — la porta WebSocket del daemon — per cui non riusciva ad avviarsi mentre era in esecuzione il daemon con cui deve comunicare, e il proprio proxy `/ws` puntava su sé stesso. Accedi con lo stesso account che usi per la build di produzione: la migrazione `001_initial_schema` inizializza un singolo utente `admin` con password `admin` al primo avvio del daemon, e la password deve essere cambiata tramite Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché queste credenziali iniziali restano in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non conferma che le credenziali iniziali non sono più accettate; anche un controllo non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene salvato in `webapp/dist/`. **Non** viene servito direttamente dal daemon: `omnitron webapp start` avvia un container `omnitron-nginx` che monta `dist/`, lo serve sulla porta `:9800` ed esegue il reverse proxy di `/netron/*` verso il listener HTTP del daemon (`:9801`) e di `/ws` verso il relativo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la convalida mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates) dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC. `OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master; la sola copia degli asset del browser non può attivarli. Pianifica il riavvio del daemon tenendo conto dei carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi sostituisci gli asset serviti. Mantieni disponibile il frontend precedente per il rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e lo stato dei processi figli, non soltanto il conteggio aggregato dei servizi online. Verifica che gli eseguibili nativi esistano ancora, che il grafo delle dipendenze installato risolva l'istanza Titan prevista e che i controlli di runtime immutabili abbiano esito positivo. I processi di lunga durata possono restare integri anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database, i file di lock e gli artefatti effettivi delle dipendenze. Una revisione dei sorgenti o un manifesto degli hash da soli non possono ricostruire un runtime collegato in sviluppo non archiviato. Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze; registra una continuazione distinta e conservane i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`, confronta ogni processo precedentemente in esecuzione con la baseline e controlla lo stato di salute dell'applicazione oltre allo stato del processo. Verifica le viste admin, operator e viewer, la revoca della sessione e una connessione SSH verificata in modo indipendente. Verifica che le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account di test temporanei e chiudi le shell di test dopo la verifica.

### Apertura della webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve file statici e gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della Console è in esecuzione / integro |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è ferma) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo risultato strutturato e nessun testo di avanzamento. Un'operazione successiva non riuscita dopo un avvio completato con successo viene segnalata come `outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente arrestata. Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container; consulta [Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).

## Selettore di progetto {#project-switcher}

L'intestazione mostra l'area di lavoro indicata dall'URL corrente. Usa il menu dell'area di lavoro per tornare a un progetto. L'apertura di un link verso un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore nella lettura iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un esito positivo precedente, le pagine che mantengono l'ultima osservazione la contrassegnano come obsoleta. Un rifiuto di accesso cancella le letture protette nella vista interessata. Una risposta tardiva dalla vista precedente non può ripopolarla. Verifica l'area di lavoro corrente e le autorizzazioni prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine eseguono il polling del daemon a intervalli regolari e lo store realtime condiviso `zustand` applica gli eventi inviati in push; non è presente alcun livello di cache TanStack/React Query. `usePolledResource` e `usePollingEffect` associano il polling in `useLayoutEffect` (aggiornando i ref delle callback solo dopo i render confermati), in modo che React `<Suspense>` scolleghi i timer e metta in pausa le letture in background mentre una vista è sospesa o nascosta, e i lettori di inventario montati rimangano disponibili durante i polling nella fase di layout.
- **WebSocket** per i subscriber di `OmnitronEvents` — un socket `DaemonWsClient` per scheda.

## Aggiunta di una nuova pagina {#adding-a-new-page}

1. Posiziona la pagina in `src/pages/` e registra la relativa route lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la command palette e il route guard leggono la stessa definizione. Usa il builder condiviso per gli URL dell'area di lavoro per i link alle risorse.
3. Esegui le letture tramite il servizio tipizzato Netron in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati del progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di area di lavoro e il ruolo con i privilegi minimi in grado di utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Memorizzare segreti in `localStorage`.** Usa solo il token di autenticazione; per i segreti veri e propri, `OmnitronSecrets` del daemon è il posto giusto.
- **Eseguire il polling invece di sottoscriversi.** Quando `OmnitronEvents` emette già la modifica, usalo: evita al daemon molti roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta deve trovarsi sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina tendono a divergere nel tempo.
- **Chiamare il daemon direttamente con `fetch`.** Usa i proxy dei servizi tipizzati da `src/netron/client.ts`: trasportano il bearer token e forniscono tipi end-to-end a partire dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

L'[area di lavoro SSH](./terminal.md) fornisce schede di terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricata in modo lazy e rimane montata durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query sulla directory degli account non restituiscono mai hash delle password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per la posizione e la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I breadcrumb padre usano il routing lato client, così la navigazione tra le sezioni preserva le aree di lavoro montate e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb padre rimandano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con l'area di lavoro e il filtro originali.

La shell dell'applicazione occupa l'intera viewport disponibile. Intestazione, navigazione e barra di stato rimangono all'interno della finestra, mentre le pagine ordinarie scorrono nell'area principale. I riquadri SSH e la tela della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le attività avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza aggiornamenti vocali ogni secondo; le preferenze di riduzione del movimento vengono rispettate.

La connessione e chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche a account e ruoli, le importazioni di stack, le letture/piani/modifiche di topologia, il salvataggio delle definizioni di automazione, la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono nella finestra di dialogo o nell'area di lavoro in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte/file dal daemon; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte sono stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che avvia l'azione; evita banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non rappresentano una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono accesso negato (403), identità persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto per l'automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e un contesto allineato separato da divisori sottili. I messaggi su più righe mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno della viewport. Sulle finestre strette il messaggio si sposta sotto l'orario, l'applicazione e il livello, e i campi dei metadati si impilano verticalmente.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e riporta il focus sul controllo di apertura. I campi dell'applicazione, i tempi di evento e di acquisizione, lo stream sorgente, la traccia e le etichette rimangono leggibili senza aprire una scheda JSON. **Evento raw** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e segnala eventuali errori degli appunti offrendo un testo selezionabile come alternativa.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi `Table` e `AdminDataTable` di Prism racchiudono lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su un'area della tabella dotata di nome per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane esterna alle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative ampie una larghezza minima leggibile anziché comprimere le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i vari progetti; il selettore dell'area di lavoro non la filtra. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (azione propria del daemon), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa memorizzata rimane disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Carica precedenti** congela la pagina visibile e prosegue dall'ID dell'ultima voce. Il server ordina i timestamp identici per ID e confronta i timestamp all'interno di PostgreSQL, quindi la minore precisione dei timestamp di JavaScript non può saltare alcun record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede un aggiornamento; una cronologia non disponibile non viene rappresentata come un registro sano ma vuoto. I dettagli strutturati sono limitati in dimensione e le credenziali vengono oscurate sia in scrittura che in lettura, inclusi gli array annidati provenienti da record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

Accesso utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito di nessuna corrispondenza. I permessi continuano a provenire dal daemon; la riorganizzazione visiva non modifica la policy.

I moduli e i menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono le viewport piccole utilizzando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie nei moduli si impilano sulle finestre piccole e le azioni secondarie sugli account riportano il focus da tastiera sul relativo elemento di attivazione quando vengono chiuse. Apri una finestra di dialogo di conferma per esaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione dell'area di lavoro utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi del menu hanno una spaziatura simmetrica attorno ai divisori e il menu scorre all'interno della viewport come un'unica area navigabile da tastiera. I tasti freccia spostano tra le voci; Inizio/Fine raggiungono gli estremi. **Aggiungi progetto** apre il modulo di registrazione esistente ed è proposto solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli colocati in `webapp/src` utilizzando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Area di lavoro di automazione {#automation-workspace}

Gli amministratori utilizzano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione ed esaminare la definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nell'area di lavoro selezionata. [Crea un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nell'area di lavoro di sistema un'intervista può consigliare uno starter di progetto. In un'area di lavoro di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. Bozze, allegati e invii in sospeso rimangono isolati nella conversazione originale e gli ID duplicati dei target delle query vengono rifiutati. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate appaiono nello stesso stato di watch dei classici file watcher.

Le letture delle definizioni, le build iniziali e le ricompilazioni in modalità watch risolvono le etichette dei sorgenti del compilatore e la diagnostica rispetto all'entry dei sorgenti. Non dipendono dalla directory di lavoro del processo controller. Il codice sorgente dei pacchetti del workspace viene compilato secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) fornisce due posizioni di nodo indipendenti a schede, editing testuale con controllo di versione e copie durevoli tra nodi. Le schede di Prism e le viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'export predefinito è `/`, limitato dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può restringere le directory radice, renderle di sola lettura o disabilitarne l'accesso. La selezione di una directory espone modalità esplicite di archiviazione su file e di impacchettamento e ripristino, con formati verificati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti di trasporto esportati da `@omnitron-dev/omnitron/dto/services`. Copertura dei backup, query di audit, stato di salute dei nodi, avanzamento del rollout e avanzamento delle build di rilascio sono dichiarati nel layer DTO comune; le implementazioni del daemon utilizzano le stesse definizioni. Le esportazioni dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni di daemon, database o servizi, e un test di regressione sul grafo del compilatore garantisce il rispetto di questo confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il typechecking e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build` segue lo stesso percorso. Non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito in modo atomico, mentre la directory montata resta al suo posto. Gli URL esistenti non possono cambiare i propri byte. Il publisher mantiene almeno tre generazioni e un periodo di grazia di sette giorni; la pulizia rimuove solo i file registrati nel proprio registro di pubblicazione i cui byte siano invariati. Non elimina mai file non correlati. Il registro e un lock esclusivo in scrittura si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verifica che il processo sia fermo prima di rimuoverlo.

Il runtime freezer rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includi la Console precompilata completa prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non alterare mai un runtime sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi attivalo tramite il workflow di [passaggio di consegne del backend](./backend-handoff.md) e riconcilia il container della Console con `omnitron webapp start`.

Solo le risposte valide degli asset vengono memorizzate nella cache: gli URL con hash del contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò impedisce che un file temporaneamente mancante mantenga un browser su una rotta fallita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. La Console confronta il proprio build ID con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi offrono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un build ID diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Controlla la connessione prima di presumere che sia disponibile una nuova build.

Una rotta fallita lascia montati gli editor e i terminali aperti. Salva la bozza e controlla eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, usa `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, impacchettare e marcare un candidato. Per pubblicare da un checkout revisionato, esegui il comando seguente. Ricompila e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il precedente checkout revisionato, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia il daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend resta una [operazione di manutenzione del daemon](./daemon.md#updating-a-source-runtime) separata.

La Console configura il motore dei grafici utilizzato da Prism con i renderer a linee/aree e a barre, legende, interazione da tastiera, barra degli strumenti, esportazioni e annotazioni. Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungi ulteriori importazioni di grafici in `src/charts.ts` della Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testa l'app compilata in un browser dopo aver modificato le regole di chunking, non limitarti a un codice di uscita positivo del bundler.

La suite di regressione del publisher include la sostituzione interrotta dell'HTML, gli asset di schede aperte esistenti, i conflitti sugli URL immutabili e la conservazione limitata. Eseguila con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura precedente all'esistenza delle ricevute durevoli. Espandi **Cronologia prima delle ricevute · copertura e lacune** per ciascun intervallo sorgente sottoposto ad audit, righe verificate/attese, record esistenti e ripristinati, ora di verifica, precisione conservata e cronologia precedente non disponibile. Questo utilizza le stesse evidenze di `omnitron node check`; consulta la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione, l'ora di verifica e la fonte di prova separata. L'audit originale resta disponibile; nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, il tail in tempo reale esegue il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per poll e conserva fino a 2.000 righe nel browser. Una finestra piena viene segnalata esplicitamente: un picco può superare ciò che il tail visualizza. Usa un intervallo temporale storico e la paginazione per ottenere il record completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di acquisizione sano non garantisce che ogni riga archiviata sia attualmente visibile sullo schermo.


### Rilasci e deployment correnti {#releases-and-current-deployments}

La vista **Stato del deployment** in Rilasci e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia dei deployment. Mostra il conteggio effettivo delle applicazioni in esecuzione/configurate per ciascuno stack e la raggiungibilità dei nodi. L'ultimo deployment registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack. Gli amministratori possono aprire **Rilasci → Pulizia** per visualizzare in anteprima la pulizia a livello di progetto o di sistema (proteggendo le selezioni degli stack attivi) e confermare l'eliminazione con il digest SHA-256 `review` revisionato dell'anteprima.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive un'osservazione del controllo sorgente al momento della build, non un deployment locale. I processi che non attestano il proprio rilascio corrente mostrano **Rilascio corrente non segnalato**. Le letture fallite e i nodi irraggiungibili restano sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal vecchio workspace.

Le ricevute di avvio verificate appaiono separatamente dalla cronologia dei deployment, con la copertura per nodo e motivazioni concrete per eventuali evidenze mancanti o contrastanti. **Ispeziona file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il risultato con timestamp separato dall'identità di avvio: file installati modificati, rilasci di base ambigui e backend di nodo non supportati non diventano un rilascio in esecuzione verificato. Gli entry point corrispondenti sono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungi `--inspect-installed` per lo stesso confronto su disco su richiesta. Consulta [Rilasci e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia operatore dal terminale
- [Riferimento ai servizi](./services-reference.md) — ogni RPC utilizzata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` usato dalla webapp, oltre a componenti UI selezionati (la maggior parte della UI usa MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC sottostante per browser su cui si basa il client netron di Prism
