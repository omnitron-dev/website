---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione giusta, interpreta insieme readiness e metriche e confronta una vista della Console con una verifica CLI di sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "30df480cb253939a"
---

# Console web {#web-console}

Console aiuta a rispondere a due domande distinte. **Il processo è online?**
Controlla la sua istanza e la generazione. **Può servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per una verifica di sola lettura.

Questa guida fa riferimento alla [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio provenienti da una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda
   di indicizzazione segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del processo.
   Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non puoi datare gli errori basandoti solo su quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta svuotando prima di valutare un
   riavvio. Il solo conteggio non può dirti se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con progetto
`sample` e stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere lo stesso nome
tra un riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento è fallito, controlla il timestamp prima di fare affidamento su risultati precedenti. |
| **Logs** | La coda dei log segue l'handle dell'applicazione locale e può abbracciare più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica l'assenza di un campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Salva nei segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponi che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser torna al workspace da cui provenivi.

Scegli **All stacks** per visualizzare l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riassume l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul lato iniziale, con uno spazio
aggiuntivo prima dei comandi ordinari. I footer delle schede raggruppano questi comandi ordinari
sul lato finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sole icone
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
poi i comandi distruttivi in fondo dopo un separatore. La navigazione da tastiera segue questo
ordine ed Escape riporta al relativo trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente dal
cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera richiamano le azioni esistenti e mantengono i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Cerca una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Attiva il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce azionano schede e menu |
| Tabelle | Su/Giù, Home/Fine, Pagina Su/Giù | Sfoglia le righe; Invio apre, Spazio seleziona, Escape torna al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello sul relativo elenco file; passa tra A e B, anche su schermi stretti |
| File | Escape | Alterna tra l'elenco file e i relativi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, seleziona/deseleziona un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Logs | Home | Vai ai log più recenti visualizzati |
| Topology | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra sul
relativo elenco file, proprio come selezionando una riga con il puntatore. Tab passa quindi tra A e B.
Escape accede agli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Il clic su un campo di input o selettore preserva intenzionalmente il
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra di dialogo dell'editor scorre schede, strumenti
e documento di quella finestra, mai i controlli in background. Le altre scorciatoie e l'input di testo restano associati a quella superficie;
Console non intercetta comandi digitati, composizione del testo o eventi di tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto in memoria ma nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette utilizza `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
deriva da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti esistenti di
ricerca e aggiornamento possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale keydown. Mantieni condivisa la callback di ciascun comando
con il relativo controllo puntatore e riverifica i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

Topology combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, il resolver
dell'infrastruttura, la precedenza delle variabili d'ambiente e i riferimenti al vault dello stack usati dal builder di avvio.
La diagnostica di sola lettura utilizza i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente dell'applicazione. I metadati
vengono preservati attraverso i passaggi di consegna tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file e ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae endpoint di database, Redis, S3 e servizi dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non vi sono evidenze runtime indipendenti.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la porta pubblicata identificano esattamente un unico provider.
Gli indirizzi di loopback remoti restano sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici delle app alle
applicazioni visualizzate, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono la
configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni degli
stack remoti tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti:
le connessioni arbitrarie create esclusivamente nel codice dell'applicazione non vengono dedotte e la
configurazione attuale può differire da quella di un processo che non è ancora stato riavviato. Un container
verde conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio per i collegamenti e si ridispongono su una sola colonna sugli schermi
stretti. La selezione di un nodo evidenzia le sue connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come un progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione utente
che per caso si chiama `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | `Chart` / `useChart` di Prism (ApexCharts con caricamento lazy) |
| Grafi | `@xyflow/react` (topologia, grafi delle dipendenze) |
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
  - `pages/` — sezioni di Console caricate in modo lazy
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli builtin di Node importati da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la palette dei comandi utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante con etichetta **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il daemon verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, è possibile aprire una risorsa tramite il relativo workspace e nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un link diretto alla prima pagina iniziale accessibile, senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di navigare.

| Ambito | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Ripristino proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Release, Distribuzioni, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione locale di un progetto si apre nella sezione **Applicazioni** del progetto stesso. Una distribuzione remota apre lo stack che la segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e quello di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Scegli un progetto e uno stack per visualizzarne le applicazioni, incluse quelle osservate su un nodo remoto. Nel workspace di sistema, l'inventario copre i processi di questo daemon. Il riepilogo conta le applicazioni online e gli stack in esecuzione e calcola il totale della CPU e della memoria residente segnalate per la selezione.

Leggi **Processo** e **Salute** insieme. Un'applicazione può essere online mentre il suo probe di salute fallisce. **Salute sconosciuta** indica che il controller non dispone di alcuna osservazione. I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**; Escape lo svuota mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegata direttamente dal workspace di sistema. Con l'accesso appropriato, un nome locale apre l'applicazione corrispondente e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione delle risorse** per confrontare i sei valori più alti di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e la freccia condividono un unico pulsante di attivazione. Chi usa la tastiera può selezionarlo con Tab e attivarlo con Invio o Spazio. La scala segue il valore più grande. La CPU può superare il 100% quando vengono utilizzati più core. Un aggiornamento non riuscito identifica la sorgente e mantiene gli ultimi valori disponibili. Prima della prima lettura riuscita dell'inventario, la Console mostra l'errore e propone **Riprova**. Il polling periodico viene sospeso in una scheda nascosta.

### Elenco e dettaglio applicazioni {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica una distribuzione e il relativo stack, lo stato del processo, la salute osservata, le istanze, il PID, l'uptime, la CPU e la memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri si ripristina l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati e i controlli di salute. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente per il runtime selezionato e conservando i filtri dell'elenco precedente al ritorno. **Metriche** carica la cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione, oppure aggiornare le osservazioni. Ogni riga convalida il proprio handle qualificato dell'applicazione e mantiene un blocco sincrono per singolo handle durante le operazioni in corso, in modo che clic simultanei su un processo non possano duplicare i comandi mentre le altre righe restano reattive; gli errori rimangono circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, la Console consiglia di verificare il processo prima di riprovare e aggiorna l'inventario invece di segnalare il fallimento come certo. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra la prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), la salute della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche con una coda aggiornata) ed eventuali guasti osservati o problemi di preservazione (`Not ready`). **Runtime** elenca applicazioni e infrastruttura insieme a un selettore **Dettagli processo** che mantiene chiuse le colonne di PID, uptime e singola istanza finché non vengono richieste. **Release e cronologia** carica le evidenze di avvio e gli esiti registrati in modo lazy all'apertura ed esegue il polling dello stato della release solo mentre è attivo. **Configurazione** mostra la dichiarazione e la policy infrastrutturale. Per un operatore con una modifica consentita, questa scheda si chiama **Configurazione e azioni**. Avvio, distribuzione e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato offre **Riprendi app installate** agli operatori. La pagina di dettaglio mostra la ricevuta di ciascun target, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Rivedi nuovo arresto…** apre l'inventario per una nuova revisione. Vedi [Riprendi le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella sua pagina di dettaglio, apre un report di prontezza su richiesta. È separata da Avvia: non effettua mai il provisioning di servizi, non avvia app, non esegue comandi di salute dei container e non applica migrazioni. L'indicatore di avanzamento appare immediatamente; i risultati riportano un orario di osservazione, le singole motivazioni e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito mantiene il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può essere una creazione pianificata; un nome appartenente a un altro stack o una porta occupata costituisce un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente il codice fidato del progetto in processi isolati e poi ripete la diagnostica. Questo è un permesso indipendente rispetto alla visualizzazione del report.

La prima implementazione verifica i prerequisiti Docker locali. Per gli stack remoti, convalida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come prova per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari su RPC e servizi dell'host. Le credenziali del database, lo schema, le migrazioni e l'avvio riuscito dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **distribuzioni online / configurate**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il footer e la dashboard leggono stack e app dalla stessa risposta dell'inventario; risposte tardive non possono sostituire i contatori di un altro workspace. Le osservazioni non riuscite mantengono i propri conteggi con un indicatore di obsolescenza. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi invece di presentare uno stato non osservato come attivo.

La scheda release di uno stack locale etichetta la sua scelta durevole come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni del candidato sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre il target quando i suoi processi attuali devono arrestarsi.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa working tree…** compare sugli stack locali arrestati che consentono avvii dai sorgenti. Avvia lo stack dalla sua directory registrata e modifica la scelta per i riavvii futuri.

In **Rivedi arresto…**, abilita **Mantieni infrastruttura** per arrestare solo le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita dell'applicazione. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma resta disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire alcun arresto. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità cancella la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. La salute corrente delle applicazioni e le eventuali evidenze di release provenienti dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da solo non può dimostrare che ogni processo in esecuzione abbia caricato quella release. Vedi [Fissare uno stack locale](./releases.md#pin-a-local-stack) per i confini della CLI e del recupero dei dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. Il valore predefinito rimane il log del daemon; scegliendo **All Apps** si rimuove quel filtro applicativo.

**Nodes → Diagnostics → Running on this node → Logs** trasferisce sia l'applicazione sia il nodo di registro in `/logs?app=…&node=…`. Questo funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto sullo stato di salute di ciascuna applicazione e i singoli controlli, separatamente dallo stato del relativo processo: un processo online può comunque avere una coda email non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza degli heartbeat e le tempistiche dei nuovi tentativi separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati di elementi verificati/ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay opzionale della telemetria. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente resta **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza di dati non si trasforma mai in una lettura inventata di stato integro o di perdita zero.

La modalità live esegue il polling su `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti usano `queryLogs`. Entrambe applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione dello storico blocca entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se lo storico si sposta sotto il cursore, Console ti chiede di aggiornare anziché saltare o duplicare voci. L'azzeramento dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio resta visibile. **Filters** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata su schermi stretti e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca corrisponde al testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nella vista live sia in quella storica. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su gerarchia come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo sorgente, i metadati strutturati e—quando è presente un `traceId`—passare direttamente a quella traccia distribuita in **Traces** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; `--grep` nella CLI è un'espressione regolare. Usa **Clear filters** per rimuovere i filtri di log attivi senza perdere l'area di lavoro selezionata.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` visualizzano anche **Reset history** in **Logs**. La conferma utilizza il componente `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Check audit record** in caso di perdita della risposta di conferma, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metrics** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket rappresentano medie rispettivamente di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non ha un limite massimo del 100%.

Nell'area di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, contano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applications**. Gli storici preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias di stack remoti vengono risolti dai deployment dello stack e dal registro dei nodi; un'applicazione con lo stesso nome su un'altra macchina non viene inclusa. I totali per applicazione sono l'impostazione predefinita; le linee dei processi figli sono facoltative e non devono essere sommate ai totali padre.

- Seleziona il chip di una serie con il puntatore o da tastiera per mostrarla o nasconderla e confronta direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili sui viewport mobili).
- **Data** apre una tabella scorribile da tastiera con l'ultimo valore, la media, il picco, il numero di campioni e l'orario dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query non riuscita hanno stati diversi; gli aggiornamenti non riusciti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log avviene esplicitamente a livello di intero daemon. Il pannello opzionale **Log store** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dello store viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto in automatico.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reset history** da **Metrics** per visualizzare l'anteprima e troncare lo storico delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Check audit record** disponibile se la risposta è sconosciuta.

Usa [Dashboard Builder](#dashboard-builder) in una qualsiasi area di lavoro per comporre i pannelli. I relativi grafici di CPU e memoria usano le stesse osservazioni conservate dalla pagina **Metrics** del progetto.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate, convalida del posizionamento, evidenze di connessione e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni di runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi di cui è stato eseguito il provisioning e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando entra una scheda), anziché rimpicciolire ogni deployment all'interno della finestra. Le schede compatte di Prism mostrano un nome, uno stato e le letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa restano nell'inspector. I grafi delle dipendenze usano corsie consumer/provider con una canalina di instradamento ben definita; su schermi stretti diventano una sola colonna. I grafi privi di evidenze delle dipendenze usano una griglia compatta. L'inspector Connections spiega l'evidenza di ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste a grafo e a elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Fit graph** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina la tela per effettuare il pan, pizzica per ingrandire o tieni premuto Ctrl/Command mentre scorri per fare zoom. Quando la tela ha il focus, i tasti freccia eseguono il pan, `+` e `-` modificano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e compare quando la tela dispone di spazio sufficiente, anche quando è aperto un inspector.

Trascina una scheda per riposizionarla. Una scheda con focus si sposta con i tasti freccia. Tieni premuto Shift per spostarla di un tratto maggiore. **Lock node positions** impedisce spostamenti accidentali. I posizionamenti persistono tra un polling e l'altro e al ricaricamento in questo browser per il progetto e lo stack selezionati. **Arrange nodes** cancella tali posizionamenti e ripristina il layout adattivo. Cercare o selezionare un nodo lo porta nella vista a una scala leggibile. Spostare una scheda ne modifica soltanto la posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto ad esse. Le tele ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Focus links** per isolarli. Apri **Connections** per visualizzare le evidenze registrate. Se una scheda blocca un percorso, la relativa relazione resta disponibile in questo elenco.

La selezione di un nodo apre un inspector accanto al grafo sulle finestre ampie e un pannello modale sulle finestre strette. Le schede Prism offrono, quando disponibili, panoramica, connessioni, configurazione, metriche e log. Lo storico di CPU/memoria per le applicazioni locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del pannello. Le letture si aggiornano con il polling; cambiare ambito annulla la selezione precedente. La capacità sconosciuta dell'host non viene renderizzata come indicatore. I controlli locali del ciclo di vita seguono i permessi della Console; le applicazioni remote restano gestite tramite il rispettivo stack proprietario.

### Container {#containers}

`/containers` nell'area di lavoro di Omnitron mostra l'inventario Docker di questo
controller, inclusi i container del control plane e quelli non assegnati. In un progetto,
**All stacks** mostra i container locali di proprietà del progetto e i collegamenti ai relativi
stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di
proprietà registrate. **Local total** conta le righe in quell'ambito.

La selezione di uno stack remoto o di un cluster mostra l'infrastruttura in sola lettura raggruppata per
nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile
mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di salute e
la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria
copertura e l'eventuale motivo segnalato. Espandi **Configured services** per ispezionare
le dichiarazioni il cui stato di runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso del progetto.
Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e offrono
Retry. La pagina non tratta mai i metadati dello stack non disponibili come prova che non esistano stack
remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono
una singola richiesta.

L'inventario mostra lo stato osservato, l'immagine, lo stato di salute, le porte pubblicate e l'ambito.
**Not reported** non attesta lo stato di salute. È possibile ispezionare i log da una riga. Avvio, arresto,
rimozione e caricamento dei log associano ogni mutazione all'ID Docker esatto del container revisionato
(`expectedContainerId`), mostrano l'avanzamento sul container interessato e
impediscono azioni duplicate concorrenti affinché un clic obsoleto non possa agire su un container
ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario
osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa
significa che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già terminata.
Console mostra questa incertezza e non riesegue mai automaticamente la mutazione. Se
anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura
separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il
motivo segnalato. Le azioni sul ciclo di vita rispettano comunque i ruoli e la proprietà. Un indicatore **Read only**
spiega le restrizioni del cluster o della piattaforma; spostaci il focus per ispezionarne il motivo.

### Deployment {#deployments}

Apri **Deployments** nell'area di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati tra i vari progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stacks** per ispezionarne lo stato attuale, **Releases** per selezionare una build o **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per ciascuno stack, inclusi
l'origine, l'attore e la release quando registrati. Ciò non dimostra ciò che è attualmente in esecuzione.
La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione
richieste e i cui stati di successo non attestavano un deployment dell'artefatto. Il relativo vecchio
percorso di mutazione è disabilitato sia in RPC che in Console; usa il flusso di lavoro release/stack
per eseguire il deployment o tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni
importate. Ogni riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico.
**Transfer details** espone l'ID dell'operazione, l'orario di osservazione e l'eventuale ID della
release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto.
I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco
espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente.
La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Alert {#alerts}

Apri **Alerts** nella navigazione globale per visualizzare gli alert in tutte le aree di lavoro.
Quando la barra di stato mostra un conteggio di alert attivi, selezionalo per andare direttamente a **Active
Alerts** su `/alerts#firing`. Questo funziona anche da un'area di lavoro di progetto. Il
collegamento nella barra di stato richiede l'autorizzazione per leggere il riepilogo degli alert, gli alert attivi
e le regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli alert attivi. La prima
lettura riuscita registra ciò che è già attivo. Gli alert successivi con severità pari o superiore
a quella selezionata in **Settings** possono inviarti una notifica da qualsiasi pagina, inclusa una
scheda in background. La revoca dell'accesso o la disconnessione scartano le letture in sospeso. Una sessione
appena autorizzata inizia con il proprio elenco di alert attivi.

L'elenco attivo mostra fino ai 100 alert attivi più recenti, con la relativa
severità, il messaggio e l'ora di attivazione. Un alert confermato (acknowledged) rimane nell'elenco
finché non si risolve. Se gli alert rientrano prima che tu apra il collegamento, la sezione
indica che non ci sono alert attivi. La conferma di un alert e la modifica della sua
regola richiedono ciascuna l'autorizzazione corrispondente; gli aggiornamenti e le eliminazioni delle regole passano
un `expectedRevision` ottimistico in modo che le modifiche concorrenti falliscano in modo pulito invece di
sovrascriversi silenziosamente a vicenda.

Un pannello unificato **Notifications** (realizzato con `NotificationCenter` di Prism)
combina le notifiche di alert e flussi in un unico feed e sincronizza le conferme di lettura
private per account tra le schede tramite `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`.
Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma
rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipelines** per modificare le definizioni e **Runs** per ispezionare i passaggi di un'esecuzione registrata. L'area di lavoro selezionata filtra le definizioni in base ai target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito target. Una definizione con target in più stack compare in ciascuna area di lavoro corrispondente. Una ricevuta legacy associata a un solo progetto compare sotto **All stacks** per quel progetto. Da un'esecuzione interrotta, usa **Inspect remote receipts** per verificare il target oppure **Continue remaining steps** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite con ambito di sistema supportato da
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e
`OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre
e carica direttamente le tracce corrispondenti in un'unica query preservando il contesto di
navigazione. Entrambe le RPC per l'elenco e per la mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled`
con un polling ogni 15 secondi (con aggiornamento manuale tramite il pulsante nella barra degli strumenti o `R`), in modo che un
errore su un endpoint mostri un avviso senza oscurare l'altra vista.

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, paginate tramite
`AdminDataTable`) per **Service**, **Operation** e **Min duration (ms)**, oppure
azzera tutti i filtri con un solo clic. Espandendo una riga di traccia si apre la relativa gerarchia **SpanWaterfall**
che mostra servizio, operazione, barra temporale relativa,
durata e chip di stato `ok` / `error` di ciascuno span. Accanto all'elenco, **Service Map**
riporta in tabella il conteggio delle chiamate sorgente-destinazione, la latenza media e la percentuale di errore
(evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, hostname, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da
  `getUptimeBar`).
- L'orario dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per singolo nodo: drain, rimozione, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziale SSH inserita e blocca **Save** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La rinomina di un nodo mantiene le relative credenziali memorizzate. La sostituzione di una chiave cifrata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase memorizzata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi della chiave e della passphrase.
- **Diagnose** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti invece di presentare vecchi esiti positivi come attuali) e le operazioni destinatario pubblicizzate da quel backend; i filtri per nodi non integri mantengono il focus durante l'analisi della diagnostica mirata. La mancanza di prove di partecipazione da un daemon più vecchio viene mostrata come sconosciuta.

In **Nodes → Managed backend updates**, un amministratore sceglie la build e
l'ordine dei server. **Stage from controller catalog** distribuisce un runtime sigillato corrispondente
su ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della
qualificazione. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere
**Apply reviewed plan**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e
dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastructure → Backups** (`/backups`, ambito di sistema) per ispezionare la copertura
dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La
pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Ogni scheda viene caricata
in modo indipendente all'apertura con un pulsante manuale **Refresh** e nasconde le righe precedenti
se una lettura fallisce:

- **Coverage** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate,
  pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi
  saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archives** (`listBackups`): tabella ricercabile per origine, database, bucket o
  ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate
  e l'ambito del corpo dell'oggetto.
- **Operations** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate,
  inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller;
non verificano la raggiungibilità della destinazione né attestano l'idoneità al ripristino. Usa
[`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore dello spazio di lavoro nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato del progetto e l'identificativo del registro, il conteggio degli stack attivi rispetto al totale degli stack registrati (separando le sorgenti di configurazione primarie da quelle importate), il percorso assoluto della directory, gli stack abilitati e l'età della registrazione; selezionando la scheda si apre lo spazio di lavoro di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano in modo concorrente.

Le azioni disponibili seguono i permessi `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera lo scaffolding di un progetto iniziale revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — collega le configurazioni di stack delle sottodirectory nel progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni di stack collegate.
- **Rimuovi progetto** (`removeProject`) — rimuove la registrazione del progetto senza eliminare alcun file su disco. La rimozione rimane disabilitata ogni volta che `runningStacks > 0` finché tutti gli stack in esecuzione in quel progetto non vengono arrestati.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda dei dettagli sono presenti nell'URL. Ogni rilevazione identifica l'host che la segnala, l'orario di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i valori oppure usa **Aggiorna snapshot di sistema** per una singola osservazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot attraverso la rete mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta le credenziali mesh, la pagina indica il nome del nodo e il permesso da verificare. Un visualizzatore può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Carico della CPU, memoria impegnata, il mount più pieno e il throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria dei processi, la build segnalata e il carico espandibile per singolo core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati il tasso aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica il nome di ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, guasti e riavvii, runtime del controller oppure avvisi attivi. Imposta il titolo, la larghezza e il nome esatto facoltativo dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro modifiche concorrenti al layout) oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano i campioni conservati con i rispettivi timestamp originali. I campioni mancanti lasciano delle lacune. Una sorgente non disponibile o un permesso mancante viene mostrato sul pannello interessato. Una richiesta di avviso non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra temporale della cronologia esegue una sola lettura. **Aggiorna** richiede un'altra osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra temporale della cronologia. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON con versione tra browser diversi. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo spazio di archiviazione rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account autenticato e le preferenze di avviso locali del browser:

- **Generale** — mostra il profilo dell'account corrente (nome utente, nome visualizzato, ruolo, ID utente) insieme alla scheda **Runtime backend** (`BackendRuntimeCard`).
- **Sicurezza** — cambio password self-service validato lato client con `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessioni** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`, contrassegna la sessione `current`, revoca singole sessioni non correnti tramite `OmnitronAuth.signOut` e fornisce **Revoca tutte le altre** quando è attiva più di un'altra sessione.
- **Notifiche** — interruttori locali del browser (`localStorage`) per le notifiche desktop (richiedendo il permesso `Notification` del browser all'attivazione), gli avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selezione del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**) si trova nel menu **Account** dell'intestazione anziché in una scheda separata di Impostazioni.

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

Il token di accesso è mantenuto in `sessionStorage` sotto la chiave `omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione rimangono credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nella UI {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste alcuna matrice dei ruoli mantenuta in modo indipendente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli di mutazione e finestre di dialogo | Nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra i permessi dei metodi dell'account corrente; i controlli dell'account amministratore richiedono i propri permessi specifici |
| Spazio di lavoro SSH | Solo per amministratori, con verifica della sessione attiva e della titolarità su ogni operazione |
| Impostazioni | Preferenze dell'account/sessione correnti e cambio password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza l'ingresso di autenticazione basato esclusivamente su guard di Prism. Una verifica mancante o non riuscita non concede nulla. Il daemon applica in modo indipendente ogni richiesta. Consulta [Accesso alla Console](./access.md) per i limiti e i punti di estensione.

## Flusso degli eventi in tempo reale {#real-time-event-flow}

La webapp utilizza `OmnitronEvents` per gli aggiornamenti in tempo reale:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/`. Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si iscrive tramite `OmnitronEvents`.

La webapp si iscrive tramite un singolo `DaemonWsClient` (`src/netron/ws-client.ts`) che alimenta lo store condiviso in tempo reale. La barra di stato mantiene una sottoscrizione in tutta la Console autenticata, incluso l'accesso diretto a Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** significa che sia l'autenticazione sia la sottoscrizione agli eventi sono andate a buon fine. **Polling** significa che il push non è disponibile e gli aggiornamenti sono forniti da un polling limitato. Il rilascio dell'ultimo consumer reimposta immediatamente lo stato della connessione; una pagina precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni revocate chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
esegue il proxy verso il daemon (vedere `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket
Netron del daemon su `:9802`. Il daemon deve essere già in esecuzione
(`omnitron up`).

Il server di sviluppo è deliberatamente in ascolto su `9810`, al di fuori dell'intervallo `9800`–`9803`.
In precedenza richiedeva la porta `9802` — la porta WebSocket del daemon — quindi non poteva
avviarsi mentre il daemon con cui doveva comunicare era in esecuzione,
e il suo stesso proxy `/ws` puntava su se stesso. Accedi con lo stesso account che utilizzi per la
build di produzione: la migrazione `001_initial_schema` crea un singolo
utente `admin` con password `admin` al primo avvio del daemon, e la
password deve essere modificata tramite Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché questa credenziale iniziale rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché la verifica delle credenziali non conferma che la credenziale iniziale non è più accettata; anche una verifica non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal daemon: `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve su
`:9800` ed effettua il reverse proxy di `/netron/*` verso il listener HTTP
del daemon (`:9801`) e di `/ws` verso il relativo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la convalida
mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
la semplice copia degli asset del browser non può attivarli. Pianifica il riavvio del daemon tenendo conto dei
carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi sostituisci gli
asset serviti. Mantieni disponibile il frontend precedente per un eventuale rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e quello dei processi figli,
non solo il conteggio aggregato delle istanze online. Verifica che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installato risolva l'istanza Titan prevista e
che i controlli immutabili di runtime abbiano successo. I processi di lunga durata possono rimanere integri
anche dopo che le loro dipendenze su disco sono diventate incompatibili con un avvio da zero.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database,
i lockfile e gli artefatti effettivi delle dipendenze. Una revisione del codice sorgente o un
manifest degli hash da soli non possono ricostruire un runtime collegato in modalità di sviluppo non archiviato.
Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registra una continuazione distinta e conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e controlla lo stato di salute
dell'applicazione oltre allo stato del processo. Testa le viste admin, operator e viewer,
la revoca della sessione e una connessione SSH verificata in modo indipendente. Verifica che
le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account
di test temporanei e chiudi le shell di test al termine della verifica.

### Apertura della webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Riporta se il container della console è in esecuzione / integro |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (avviandola prima se ferma) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo risultato strutturato e
nessun testo di avanzamento. Un'operazione successiva fallita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché implicare che la Console sia stata nuovamente arrestata.
Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consulta [output CLI e risultati del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del workspace per tornare a un progetto. L'apertura di un link verso un altro progetto porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura iniziale
mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un
precedente esito positivo, le pagine che conservano l'ultima osservazione la contrassegnano come obsoleta.
La negazione dell'accesso cancella le letture protette nella vista interessata. Una risposta tardiva
proveniente dalla vista precedente non può ripopolarla. Controlla il workspace corrente
e i permessi prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e
  lo store realtime condiviso `zustand` applica gli eventi inviati in push; nessun
  livello di cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` associano il polling in `useLayoutEffect` (aggiornando i ref delle callback
  solo dopo i render confermati) in modo che React `<Suspense>` disconnetta i timer e
  sospenda le letture in background mentre una vista è sospesa o nascosta, e i lettori
  dell'inventario montati restino disponibili durante i poll in fase di layout.
- **WebSocket** per i sottoscrittori di `OmnitronEvents` — un
  socket `DaemonWsClient` per scheda.

## Aggiunta di una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina sotto `src/pages/` e registra la sua route lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la command palette e la route guard leggono la stessa definizione. Usa il builder URL condiviso del workspace per i collegamenti alle risorse.
3. Esegui le letture tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati di progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di workspace e il ruolo con privilegi minimi che può utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Utilizza solo il token di autenticazione;
  per i segreti effettivi, `OmnitronSecrets` del daemon è il posto
  giusto.
- **Usare il polling invece di sottoscriversi.** Quando `OmnitronEvents`
  emette già la modifica, usalo — evita al daemon molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta deve trovarsi
  all'interno del wrapper `<AuthGuard>`; controlli di autenticazione ad-hoc per singola pagina
  tendono a divergere.
- **Chiamare direttamente il daemon con `fetch`.** Usa i proxy dei
  servizi tipizzati da `src/netron/client.ts` — trasportano il
  bearer token e offrono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

L'[area di lavoro SSH](./terminal.md) offre schede di terminale indipendenti, vista divisa, ricerca, revisione dell'incollaggio e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricata in modalità lazy e rimane montata durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query sulla directory degli account non restituiscono mai hash di password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per la posizione e la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser conservano il nome della pagina per l'accessibilità. I livelli superiori del breadcrumb usano il routing lato client, quindi navigare tra le sezioni preserva i workspace montati e le relative sessioni SSH. Le azioni della pagina restano accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb superiori rimandano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con il workspace e il filtro originali.

La shell dell'applicazione occupa il viewport disponibile. L'intestazione, la navigazione e la barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e l'area della topologia gestiscono il proprio scorrimento interno. Su schermi stretti la barra di stato nasconde progressivamente i dettagli secondari mantenendo lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le attività avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso
`OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Questi sono indicatori di attesa, non stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza un aggiornamento vocale ogni secondo; le preferenze di movimento ridotto vengono rispettate.

Connessione/chiusura SSH, apertura e salvataggio di file, controlli di trasferimento, modifiche ad account e ruoli, importazioni di stack, letture/piani/modifiche di topologia, salvataggi di definizioni di automazione, pulizia delle release e aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori restano nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può conservare l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento in byte/file dal daemon; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che avvia l'azione; evita banner e finestre di dialogo duplicati. Il completamento sconosciuto è uno stato distinto, mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non sono una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono accesso negato (403), identità persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto per l'automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e il contesto allineato separato da divisori sottili. I messaggi multilinea conservano le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Sulle finestre strette il messaggio si sposta sotto orario, applicazione e livello, e i campi dei metadati si impilano.

**Enter** o **Space** sulla riga la espande. **Escape** comprime l'evento e riporta il focus sul controllo di apertura. I campi dell'applicazione, i tempi di evento e di acquisizione, lo stream di origine, il trace e le etichette restano leggibili senza aprire una scheda JSON. **Raw event** espone il record originale completo, inclusa la sequenza di acquisizione e i metadati di ricezione. **Copy JSON** copia tale record e segnala l'eventuale errore degli appunti con un fallback a testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su una regione di tabella denominata per scorrere con la tastiera; le righe con `onRowClick` accettano anche Enter e Space senza intercettare link o pulsanti annidati. La paginazione resta fuori dalle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative ampie una larghezza minima leggibile invece di comprimere le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i vari progetti; il selettore del workspace non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Enter o Space per leggere orario esatto, risorsa, origine e dettagli strutturati tramite lo stesso renderer di campi dei log delle applicazioni. Escape comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Local client** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **System** (azione propria del daemon), **Service** (un altro principal del control plane) e **User** (un account Console). L'identità completa salvata resta disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Load older** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina i casi di parità dei timestamp per ID e confronta i timestamp all'interno di PostgreSQL, quindi la minore precisione dei timestamp di JavaScript non può saltare record. **Resume** o **Refresh** riporta alla pagina più recente. Un cursore eliminato richiede l'aggiornamento; una cronologia non disponibile non viene rappresentata come un registro vuoto e integro. I dettagli strutturati sono limitati in dimensione e le credenziali vengono oscurate sia in scrittura che in lettura, inclusi gli array annidati dei record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state salvate.

Access utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito di nessuna corrispondenza. I permessi continuano a provenire dal daemon; la riorganizzazione visiva non modifica le policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono i viewport piccoli usando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie dei moduli si impilano sulle finestre piccole e le azioni secondarie sugli account riportano il focus da tastiera al rispettivo trigger alla chiusura. Apri una finestra di dialogo di conferma per rivedere un'operazione; la sola apertura di un menu o di un modulo non la esegue.

La selezione del workspace usa lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di menu hanno una spaziatura simmetrica dei divisori e il menu scorre all'interno del viewport come un'unica regione da tastiera. I tasti freccia si spostano tra le voci; Home/End raggiungono le estremità. **Add project** apre il modulo di registrazione esistente ed è offerto solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli colocati in `webapp/src` usando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi di topologia.

La Console passa `omnitronTheme` condiviso da Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori utilizzano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione e rivedere una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nel workspace selezionato. [Crea un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nel workspace di sistema un'intervista può consigliare uno starter di progetto. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I build watcher per le applicazioni registrate compaiono nello stesso stato del watch dei classici file watcher.

Le letture delle definizioni, le build iniziali e le ricompilazioni in watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto alla voce sorgente. Non dipendono dalla directory di lavoro del processo del controller. I sorgenti dei pacchetti del workspace vengono compilati con la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) offre due posizioni di nodo indipendenti a schede, modifica di testo con controllo di versione e copie durevoli tra nodi. Le schede Prism e i viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può restringere le root, renderle di sola lettura o disabilitare l'accesso. La selezione di una directory espone modalità esplicite di archiviazione su file e di impacchettamento e ripristino, con formati verificati sui nodi scelti. L'avanzamento del trasferimento distingue snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. Copertura dei backup, query di audit, salute dei nodi, avanzamento del rollout e avanzamento della build di release sono dichiarati nello strato DTO comune; le implementazioni del daemon consumano le stesse definizioni. Gli export dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni del daemon, del database o dei servizi, e un test di regressione sul grafo del compilatore garantisce tale confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il type-checking e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build` utilizza lo stesso percorso e non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono acquisiti prima che il nuovo file HTML venga sostituito atomicamente, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni; la pulizia rimuove esclusivamente i file registrati nel relativo registro di pubblicazione i cui byte siano rimasti invariati, senza mai eliminare file non correlati. Il registro e un lock esclusivo per la scrittura si trovano accanto a `dist`, all'esterno della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verifica che il processo si sia arrestato prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includi la Console completa precompilata prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi attivalo tramite il workflow di [passaggio di consegne del backend](./backend-handoff.md) e riconcilia il container della Console con `omnitron webapp start`.

Vengono memorizzate nella cache solo le risposte positive per gli asset: gli URL con hash del contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte non riuscite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò evita che un file temporaneamente mancante mantenga il browser su una route in errore dopo il ripristino. I browser che hanno memorizzato in cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato (hard reload).

Una scheda aperta mantiene la build caricata. La Console confronta il proprio ID di build con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un ID di build differente.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verifica la connessione prima di presumere che sia disponibile una nuova build.

Una route non riuscita mantiene montati gli editor e i terminali aperti. Salva la bozza e controlla eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, usa `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, eseguire il bundle e marcare una build candidata. Per pubblicare da un checkout revisionato, esegui il comando seguente: esegue nuovamente la compilazione e aggiorna la directory `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il precedente checkout revisionato, il lock e gli asset per un eventuale ripristino. Un aggiornamento limitato alla sola Console non riavvia il daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane una [operazione di manutenzione del daemon](./daemon.md#updating-a-source-runtime) separata.

La Console configura il motore di grafici utilizzato da Prism con i renderer a linee/area e a barre, legende, interazione da tastiera, barra degli strumenti, esportazioni e annotazioni. Gli altri consumer di Prism mantengono il motore predefinito. Quando introduci un altro tipo di grafico, aggiungi i relativi import in `src/charts.ts` della Console. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; dopo aver modificato le regole di chunking, testa l'app compilata in un browser e non limitarti a un codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset di schede aperte esistenti, i conflitti su URL immutabili e la conservazione limitata. Eseguila con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura precedente all'introduzione delle ricevute durevoli. Espandi **Cronologia precedente alle ricevute · copertura e lacune** per ciascun intervallo sorgente sottoposto ad audit, righe verificate/attese, record esistenti e ripristinati, momento della verifica, precisione conservata e cronologia precedente non disponibile. Questo utilizza le stesse evidenze di `omnitron node check`; consulta la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato chiude una lacuna nota, la sezione espansa mostra la relativa spiegazione, l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene annullato da una lettura positiva della coda corrente.


### Tail dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, il tail in tempo reale effettua il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per polling e mantiene fino a 2.000 righe nel browser. Una finestra satura viene contrassegnata esplicitamente: un picco può superare ciò che il tail visualizza. Utilizza un intervallo temporale storico e la paginazione per consultare il record completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di acquisizione integro non implica che tutte le righe archiviate siano attualmente visibili sullo schermo.


### Release e deployment correnti {#releases-and-current-deployments}

La vista **Stato del deployment** in Release e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia dei deployment. Mostra per ciascuno stack il conteggio effettivo delle applicazioni in esecuzione/configurate e la raggiungibilità dei nodi. L'ultimo deployment registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro del progetto selezionato. La compilazione di un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive un'osservazione del controllo sorgente in fase di build, non un deployment locale. I processi che non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture non riuscite e i nodi irraggiungibili rimangono sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal workspace precedente.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con la copertura per nodo e motivazioni concrete per eventuali evidenze mancanti o in conflitto. **Ispeziona file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il proprio risultato con timestamp separato dall'identità di avvio: file installati modificati, release di base ambigue e backend dei nodi non supportati non diventano una release in esecuzione verificata. Gli entry point corrispondenti vengono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso read model; aggiungi `--inspect-installed` per eseguire lo stesso confronto su disco su richiesta. Consulta [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia operatore dal terminale
- [Riferimento ai servizi](./services-reference.md) — tutte le RPC consumate dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a componenti UI selezionati (la maggior parte dell'interfaccia utente è realizzata con MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC browser sottostante su cui si basa il client netron di Prism
