---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Trova l'applicazione giusta, leggi insieme stato di readiness e metriche e confronta una vista di Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Console web {#web-console}

Console aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e generazione. **Può servire traffico?** Esamina i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è arrestata.
Usa il comando status per una verifica in sola lettura.

Questa guida fa riferimento alla [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio di una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di indicizzazione
   segnala 42 documenti in attesa, con il più vecchio in coda da 35 secondi.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del processo.
   Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non puoi datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per esaminare l'intervallo
   intorno all'avviso. Verifica se la coda si sta
   svuotando prima di prendere in considerazione un riavvio. Il conteggio da solo non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome anche dopo
un riavvio. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Lo stato del processo e la readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica nessun campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Salva nei segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i relativi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, le sue applicazioni e i suoi deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano il corrispondente inventario.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb padre apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da più stack. Selezionare uno stack restringe tali osservazioni e imposta il target iniziale del deployment.

Il badge del workspace conta gli stack del progetto. Il footer riepiloga l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul bordo iniziale, con spazio
aggiuntivo prima dei comandi ordinari. I footer delle schede mantengono questi comandi ordinari
raggruppati sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sole icone
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dietro un separatore. La navigazione da tastiera segue questo
ordine ed Escape torna al relativo trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente
dal cursore. La palette dei comandi usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Attiva la ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Up/Down, Home/End, Page Up/Down | Sfoglia le righe; Enter apre, Space seleziona, Escape torna alla viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello dal suo elenco file; passa tra A/B, anche su schermi stretti |
| File | Escape | Passa tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Up/Down, Space, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva un file, seleziona le voci caricate |
| File | Enter, Left/Right, Alt+Left/Right | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Delete | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai ai log visualizzati più recenti |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra
sul relativo elenco file, proprio come selezionando una riga con il puntatore. Tab poi alterna tra A e B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Fare clic su un input o un selettore ne preserva intenzionalmente il
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra di editor scorre schede, strumenti
e documento di quella finestra, mai i controlli in background. Le altre scorciatoie e l'input di testo restano associati a quella superficie;
Console non intercetta i comandi digitati, la composizione del testo o gli eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto in memoria e nascosto
non può eseguire scorciatoie per un'altra pagina.

La palette dei comandi usa `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
proviene da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti di
ricerca/aggiornamento esistenti possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale per keydown. Mantieni la callback di ogni comando
condivisa con il relativo controllo del puntatore e ricontrolla i permessi al confine RPC.

## Evidenza delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi/container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, il resolver
dell'infrastruttura, la precedenza delle variabili d'ambiente e i riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura usa metadati di bootstrap acquisiti e file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente dell'applicazione. I metadati
vengono preservati tra i passaggi di consegne del backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file e ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae gli endpoint di database, Redis, S3 e dei servizi dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non vi sono evidenze runtime indipendenti.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il relativo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti restano sul proprio nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici delle applicazioni alle
sole applicazioni visualizzate, mentre le viste di progetto mantengono la copertura del rispettivo stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ogni relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni
degli stack remoti tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di un tracciamento dei pacchetti: le
connessioni arbitrarie create solo nel codice dell'applicazione non vengono inferite e la configurazione
attuale può differire da un processo non ancora riavviato. Un container verde
conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio per i collegamenti e si ridispongono su una colonna sugli schermi
stretti. Selezionando un nodo vengono evidenziate le relative connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come un progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente che per caso si chiama `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | `Chart` / `useChart` di Prism (ApexCharts caricato in lazy loading) |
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
  - `app.tsx` — root <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni di Console caricate in lazy loading
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store zustand per lo stato
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub di fs/path per i builtin di Node importati da Prism
:::

## Mappa dei percorsi {#route-map}

La barra laterale e la palette dei comandi utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Spazio di lavoro**, **Distribuzione**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il demone verifica ogni operazione di lettura o azione quando viene invocata dalla Console. Dopo l'accesso, è possibile aprire una risorsa tramite il relativo spazio di lavoro e il nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un collegamento diretto alla prima pagina di destinazione accessibile, senza ripetere le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di navigare.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Spazio di lavoro SSH, File, Tracce, Avvisi, Accesso, Audit, Sistema e Impostazioni | `/projects`, `/nodes`, `/backups`, `/audit` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Release, Distribuzioni, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Una distribuzione remota apre lo stack che la segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e quello di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Selezionare un progetto e uno stack per visualizzarne le applicazioni, incluse quelle osservate su un nodo remoto. Nello spazio di lavoro di sistema, l'inventario copre i processi di questo demone. Il riepilogo conteggia le applicazioni online e gli stack in esecuzione e calcola il totale della CPU e della memoria residente segnalate per la selezione.

Leggere insieme **Processo** e **Salute**. Un'applicazione può risultare online anche mentre il suo probe di integrità fallisce. **Salute sconosciuta** indica che il controller non dispone di osservazioni. I guasti confermati e le applicazioni degradate compaiono per primi. Utilizzare il campo di ricerca delle applicazioni (**Filtra applicazioni**, Esc cancella mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto pari a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. **Metriche** è collegata direttamente anche dallo spazio di lavoro di sistema. Con i permessi appropriati, un nome locale apre l'applicazione corrispondente e un nome remoto apre lo stack che l'ha segnalata.

Espandere **Distribuzione delle risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e il chevron condividono un unico controllo di attivazione. Chi usa la tastiera può selezionarlo con Tab e attivarlo o disattivarlo con Invio o Spazio. La scala segue il valore più elevato. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e mantiene gli ultimi valori disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra l'errore e propone **Riprova**. Il polling periodico si mette in pausa in una scheda nascosta.

### Elenco e dettagli delle applicazioni {#apps-list--detail}

Aprire **Applicazioni** in un progetto. Ogni riga identifica una distribuzione e il relativo stack, stato del processo, salute osservata, istanze, PID, uptime, CPU e memoria. È possibile cercare per nome dell'applicazione o dello stack, oppure filtrare per stato del processo. Azzerando tali filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni dei processi, i pool di processi dichiarati e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente sul runtime selezionato e mantenendo i filtri dell'elenco precedenti quando si torna indietro. **Metriche** carica la cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione o aggiornare le osservazioni. Ogni riga convalida il proprio handle applicativo qualificato e mantiene un blocco sincrono in corso per singolo handle, in modo che clic simultanei su un processo non possano duplicare i comandi mentre le altre righe restano reattive; gli errori rimangono circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, Console consiglia di controllare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certo. Le azioni remote sul ciclo di vita appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Aprire uno stack per ispezionarne il runtime. Il riepilogo mostra lo stato di prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche in presenza di una coda corrente) e qualsiasi guasto osservato o problema di preservazione (`Not ready`). **Runtime** elenca applicazioni e infrastruttura insieme a un'opzione **Dettagli processo** che mantiene compresse le colonne di PID, uptime e istanza singola finché non vengono richieste. **Release e cronologia** carica le evidenze di avvio e i risultati registrati in modo lazy all'apertura ed esegue il polling dello stato della release solo mentre è attivo. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore abilitato a una modifica consentita, questa scheda diventa **Configurazione e azioni**. Avvio, distribuzione e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone agli operatori **Riprendi le app installate**. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo del fallimento. Dopo un ripristino parziale o una ricevuta legacy, **Rivedi nuovo arresto…** apre l'inventario per una nuova revisione. Consultare [Riprendi le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella relativa pagina di dettaglio, apre un report di prontezza su richiesta. È separata da Avvia: non effettua mai il provisioning dei servizi, non avvia applicazioni, non esegue comandi di verifica della salute dei container e non applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano l'ora di osservazione, i singoli motivi e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito conserva il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome appartenente a un altro stack o una porta occupata rappresentano un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnosi in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'applicazione. Le dichiarazioni mancanti o modificate rimangono non verificate. Gli amministratori possono utilizzare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, e poi ripetere la diagnosi. Questo è un permesso indipendente rispetto alla visualizzazione del report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti, convalida la configurazione e il posizionamento ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come evidenza per un nodo remoto. Utilizzare la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari RPC e dei servizi host. Le credenziali del database, lo schema, le migrazioni e il buon esito dell'avvio dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **distribuzioni online / configurate**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, mentre sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta di inventario; risposte tardive non possono sostituire i contatori di un altro spazio di lavoro. Le osservazioni non riuscite mantengono i rispettivi conteggi con un indicatore di dato obsoleto. Il menu dello spazio di lavoro mostra i totali degli stack configurati per i progetti inattivi anziché presentare uno stato non osservato come attivo.

La scheda della release di uno stack locale etichetta la sua scelta persistente come **Release per il prossimo avvio**. Aprire **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della release candidata sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i relativi processi correnti devono essere arrestati. Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa albero di lavoro…** compare sugli stack locali arrestati che consentono avvii dai sorgenti: avvia lo stack dalla relativa directory registrata e aggiorna la scelta per i riavvii futuri.

In **Rivedi arresto…**, abilitare **Mantieni infrastruttura** per arrestare soltanto le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma rimane disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire alcun arresto. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestata**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato di salute corrente dell'applicazione e qualsiasi evidenza di release fornita dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da soli non possono dimostrare che ogni processo in esecuzione abbia caricato quella release. Consultare [Fissare uno stack locale](./releases.md#pin-a-local-stack) per i limiti della CLI e del recupero dati.

### Log {#logs}

Il visualizzatore globale include i log delle applicazioni locali e replicati. Seleziona un handle di applicazione esatto e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** si rimuove quel filtro dell'applicazione.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasporta sia l'applicazione sia il nodo del registro in `/logs?app=…&node=…`. Questo funziona per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto sullo stato di salute di ciascuna applicazione e i singoli controlli, separatamente dallo stato del relativo processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e le tempistiche dei tentativi separatamente dall'arretrato di replica e dalle conferme di ricezione. Gli errori di lettura conservano la loro causa invece di apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati di elementi verificati/ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e di connettività. CLI e Console interpretano lo stesso contratto; l'assenza non diventa mai una lettura integra o a perdita zero inventata.

La modalità Live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine meno recenti utilizzano `queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione della cronologia congela entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se la cronologia si sposta sotto il cursore, Console invita ad aggiornare anziché saltare o duplicare voci. La cancellazione dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca corrisponde al testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato nelle viste live e storiche. Scegli `unknown` per trovare messaggi la cui sorgente non ha fornito alcuna gravità riconoscibile. Per la stessa selezione su un nodo remoto, utilizza `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su classificazione come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo sorgente, i metadati strutturati e—quando è presente un `traceId`—passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; l'opzione CLI `--grep` è un'espressione regolare.

### Metriche {#metrics}

**Metriche** utilizza i grafici Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket sono medie rispettivamente di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nello spazio di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, contano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le cronologie preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti a partire dai deployment dello stack e dal registro dei nodi; un nome di applicazione corrispondente su un'altra macchina non viene incluso. I totali delle applicazioni sono l'impostazione predefinita; le righe dei processi figli sono opzionali (opt-in) e non devono essere sommate ai totali padre.

- Seleziona un chip di serie con il puntatore o la tastiera per nasconderlo/mostrarlo e confronta direttamente le sorgenti CPU e memoria etichettate (incluse letture compatte accessibili sui viewport mobili).
- **Dati** apre una tabella scorrevole da tastiera con ultimo valore, media, picco, conteggio dei campioni e ora dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query non riuscita hanno stati diversi; gli aggiornamenti non riusciti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling di 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica quella selezione una sola volta anche quando Live è in pausa.
- L'acquisizione dei log riguarda esplicitamente l'intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre è espanso, al massimo una volta al minuto automaticamente.

Utilizza il [Generatore di dashboard](#dashboard-builder) in entrambi gli spazi di lavoro per comporre i pannelli. I suoi grafici di CPU e memoria utilizzano le stesse osservazioni conservate della pagina **Metriche** del progetto.

### Topologia {#topology}

L'azione **Spazio di lavoro** apre l'[editor dei target](./topology.md): bozze con controllo di versione, convalida del posizionamento, evidenze di connessione e accettazione sottoposta a revisione. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni di runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi di cui è stato effettuato il provisioning e il gateway dello stack selezionato. Gli archi rappresentano la proprietà/dipendenze dichiarate del servizio, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nello schermo), anziché ridurre ogni deployment per farlo stare nella finestra. Le schede compatte di Prism mostrano un nome, lo stato e le letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa rimangono nell'ispettore. I grafi delle dipendenze utilizzano corsie consumatore/fornitore con un chiaro canale di instradamento; sugli schermi stretti diventano una sola colonna. I grafi privi di evidenze di dipendenza utilizzano una griglia compatta. L'ispettore Connessioni spiega l'evidenza di ciascun collegamento.

La barra degli strumenti fornisce ricerca dei nodi, viste grafo ed elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Adatta grafo** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di lavoro per spostarti (pan), pizzica per ingrandire/ridurre oppure tieni premuto Ctrl/Command mentre scorri per eseguire lo zoom. Quando l'area di lavoro ha il focus, i tasti freccia eseguono il pan, `+` e `-` eseguono lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e viene visualizzata quando l'area di lavoro dispone di spazio sufficiente, anche quando è aperto un ispettore.

Trascina una scheda per riposizionarla. Una scheda con focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla di più. **Blocca posizioni dei nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra un polling e l'altro e tra i ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout reattivo. La ricerca o la selezione di un nodo lo porta nella vista a una scala leggibile. Lo spostamento di una scheda ne modifica solo la posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise utilizzano tracciati separati. Le connessioni tra schede nella stessa colonna utilizzano lo spazio libero accanto ad esse. Le aree di lavoro ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Isola collegamenti** per isolarli. Apri **Connessioni** per consultare le evidenze registrate. Se una scheda blocca un percorso, la sua relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafo sulle finestre ampie e un pannello modale sulle finestre strette. Le schede Prism offrono le viste disponibili di panoramica, connessioni, configurazione, metriche e log. La cronologia CPU/memoria per le app locali proviene dal servizio metriche, non da campioni inventati all'apertura del cassetto. Le letture si aggiornano con il polling; il cambio di ambito cancella la selezione precedente. Una capacità host sconosciuta non viene renderizzata come indicatore. I controlli del ciclo di vita locale seguono le autorizzazioni della Console; le applicazioni remote rimangono gestite tramite lo stack proprietario.

### Container {#containers}

`/containers` nello spazio di lavoro Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi stack remoti. Una selezione di stack locale restringe la tabella alle relative etichette di proprietà registrate. **Totale locale** conta le righe in quell'ambito.

La selezione di uno stack remoto o cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di salute e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato di runtime deve ancora essere osservato.

L'accesso diretto carica le posizioni mancanti degli stack tramite lo store di progetto condiviso. Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e offrono Riprova. La pagina non tratta mai i metadati di stack non disponibili come prova che non esistano stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono una sola richiesta.

L'inventario mostra stato osservato, immagine, salute, porte pubblicate e ambito. **Non segnalato** non stabilisce lo stato di salute. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ciascuna mutazione all'esatto ID Docker del container revisionato (`expectedContainerId`), mostrano l'avanzamento sul container interessato e impediscono azioni duplicate concorrenti in modo che un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa indica che la conferma non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non ripete mai la mutazione automaticamente. Se anche l'aggiornamento non riesce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Altri errori conservano il motivo segnalato. Le azioni sul ciclo di vita rispettano comunque ruoli e proprietà. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; spostaci il focus per ispezionarne il motivo.

### Distribuzioni {#deployments}

Apri **Distribuzioni** nello spazio di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati tra i progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto si collega allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build o **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi sorgente, attore e release quando registrata. Non dimostra cosa è in esecuzione adesso. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e gli stati di successo non stabilivano un deployment di artefatti. Il suo vecchio percorso di mutazione è disabilitato sia in RPC sia in Console; utilizza il flusso di lavoro release/stack per il deployment o per tornare a una release precedente.

Le osservazioni di trasferimento seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ciascuna riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico. **Dettagli trasferimento** espone l'ID dell'operazione, l'ora di osservazione e l'eventuale ID release. Un'osservazione obsoleta o interrotta mostra che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi di tutti i workspace.
Quando la barra di stato mostra un conteggio di avvisi in attivazione, selezionalo per andare direttamente a **Avvisi attivi** su `/alerts#firing`. Questa funzione è disponibile anche da un workspace di progetto. Il link nella barra di stato richiede il permesso di lettura del riepilogo degli avvisi, degli avvisi attivi e delle regole.

Le notifiche desktop e sonore utilizzano il permesso di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già in attivazione. Gli avvisi successivi con gravità pari o superiore a quella selezionata in **Impostazioni** possono generare una notifica da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione scarta le letture in sospeso. Una sessione appena autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi in attivazione più recenti, con la relativa gravità, il messaggio e l'ora di attivazione. Un avviso confermato (acknowledged) rimane nell'elenco fino alla sua risoluzione. Se gli avvisi rientrano prima che tu apra il link, la sezione mostra che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa regola richiedono ciascuna il permesso corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un valore ottimistico `expectedRevision` in modo che le modifiche concorrenti falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un pannello unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) combina le notifiche di avvisi e flussi in un unico feed e sincronizza le conferme di lettura private per singolo account tra le schede tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni e **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Il workspace selezionato filtra le definizioni in base ai rispettivi target correnti e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito target. Una definizione con target in più stack compare in ciascun workspace corrispondente. Una ricevuta legacy con un solo progetto appare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite a livello di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre e carica direttamente le tracce corrispondenti in una sola query preservando il contesto di navigazione. Sia la RPC dell'elenco sia quella della mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled` con polling ogni 15 secondi (con aggiornamento manuale tramite il pulsante nella barra degli strumenti o il tasto `R`), in modo che un errore in un endpoint mostri un avviso senza oscurare l'altra vista.

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, paginate tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min. (ms)**, oppure reimposta tutti i filtri con un clic. Espandendo una riga di traccia si apre la relativa gerarchia **SpanWaterfall** che mostra per ciascuno span il servizio, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error`. Accanto all'elenco, **Mappa dei servizi** riporta in tabella il conteggio delle chiamate sorgente-destinazione, la latenza media e la percentuale di errore (evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, hostname, timestamp dell'ultimo contatto.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'orario dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota (drain), rimuovi, modifica.
- La modifica di host, porta SSH, utente o metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziali SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le credenziali memorizzate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase memorizzata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi chiave e passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti anziché presentare vecchi esiti positivi come attuali) e le operazioni destinatario annunciate da quel backend; i filtri sui nodi non integri mantengono il focus durante l'analisi della diagnostica mirata. La mancanza di evidenze di partecipazione da un daemon meno recente viene mostrata come sconosciuta.

In **Nodi → Aggiornamenti gestiti dei backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un link e mostra l'avanzamento della qualificazione. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di selezionare **Applica piano revisionato**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e dove si è interrotta l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per la preparazione degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire modifiche. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Ogni scheda si carica in modo indipendente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di sospensione dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né garantiscono l'idoneità al ripristino. Usa [`omnitron backup`](./cli.md#backups) per le modifiche e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti a livello di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore dei workspace nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato del progetto e l'identificatore nel registro, il conteggio degli stack attivi rispetto al totale registrato (separando le sorgenti di configurazione primarie da quelle importate), il percorso assoluto della directory, gli stack abilitati e l'anzianità della registrazione; selezionando la scheda si apre il workspace di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano in modo concorrente.

Le azioni disponibili seguono i permessi `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera la struttura di un progetto iniziale revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — associa configurazioni di stack presenti in sottodirectory al progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni degli stack associate.
- **Rimuovi progetto** (`removeProject`) — rimuove la registrazione del progetto senza eliminare alcun file su disco. La rimozione rimane disabilitata ogniqualvolta `runningStacks > 0` finché tutti gli stack in esecuzione in quel progetto non vengono arrestati.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso oppure un nodo mesh registrato quando il tuo ruolo consente letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni lettura identifica l'host segnalante, l'orario di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna snapshot di sistema** per una singola rilevazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot tramite la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta la credenziale mesh, la pagina indica il nodo e il permesso da verificare. Un visualizzatore può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Carico della CPU, memoria allocata (committed), punto di mount più pieno e throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria di processo, la build segnalata e il carico espandibile per singolo core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica ciascun collector mancante e la relativa motivazione. Un peer non disponibile mantiene la propria ultima rilevazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Costruttore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** ti consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller o avvisi attivi. Imposta il titolo, la larghezza e il nome esatto opzionale dell'applicazione. Un pannello dell'applicazione segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro modifiche concorrenti al layout) oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le osservazioni esatte su cui si basa. I grafici storici utilizzano campioni conservati con i rispettivi timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Una sorgente non disponibile o un'autorizzazione mancante viene segnalata sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra temporale la legge una sola volta. **Aggiorna** richiede un'altra osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON versionati tra browser. Le importazioni convalidano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se l'archiviazione rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e le autorizzazioni provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account connesso e le preferenze di avviso locali del browser:

- **Generali** — mostra il profilo dell'account corrente (nome utente, nome visualizzato,
  ruolo, ID utente) insieme alla scheda **Runtime backend** (`BackendRuntimeCard`).
- **Sicurezza** — cambio password self-service convalidato lato client con
  `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessioni** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`,
  contrassegna la sessione `current`, revoca singole sessioni non correnti tramite
  `OmnitronAuth.signOut` e fornisce **Revoca tutte le altre** quando è attiva più di
  un'altra sessione.
- **Notifiche** — selettori locali del browser (`localStorage`) per le notifiche desktop
  (richiedendo l'autorizzazione `Notification` del browser all'abilitazione), avvisi sonori
  e soglia minima di gravità (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

La selezione del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**) si trova nel menu
**Account** dell'intestazione anziché in una scheda separata delle Impostazioni.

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

Il token di accesso è conservato in `sessionStorage` sotto la chiave
`omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout
lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano l'accesso anonimo al trasporto. Gli ID di sessione restano credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nell'interfaccia utente {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Nel browser non esiste alcuna matrice dei ruoli mantenuta in modo indipendente.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Visibili solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi concessione di lettura di `OmnitronBackups`) |
| Controlli e finestre di modifica | Nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra le concessioni dei metodi dell'account corrente; i controlli degli account amministratore richiedono le proprie concessioni |
| Workspace SSH | Solo amministratore, con verifiche in tempo reale di sessione e titolarità su ogni operazione |
| Impostazioni | Preferenze correnti di account/sessione e modifiche della password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza la voce di autenticazione solo-guard di Prism. Una verifica mancante o non riuscita non concede nulla. Il daemon applica autonomamente le regole su ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

## Flusso di eventi in tempo reale {#real-time-event-flow}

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

La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/`. Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp effettua la sottoscrizione tramite un singolo `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store condiviso in tempo reale.
La barra di stato mantiene una sottoscrizione in tutta la Console autenticata,
incluso l'accesso diretto a Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono
la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** indica che sia l'autenticazione sia la sottoscrizione agli eventi sono riuscite.
**Polling** indica che il push non è disponibile e che il polling limitato fornisce gli aggiornamenti.
Il rilascio dell'ultimo consumatore reimposta immediatamente lo stato della connessione; una pagina
precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le rispettive sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
funge da proxy verso il daemon (vedi `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto
WebSocket Netron del daemon su `:9802`. Il daemon deve essere già in
esecuzione (`omnitron up`).

Il server di sviluppo è deliberatamente posizionato su `9810`, al di fuori di `9800`–`9803`.
In passato richiedeva la porta `9802` — la porta WebSocket del daemon — quindi non
poteva avviarsi mentre il daemon con cui deve comunicare era in esecuzione,
e il suo stesso proxy `/ws` puntava a sé stesso. Accedi con lo stesso account che usi per la
build di produzione — la migrazione `001_initial_schema` inizializza un singolo
utente `admin` con password `admin` al primo avvio del daemon, e la
password deve essere cambiata tramite Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché questa credenziale iniziale rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché la verifica delle credenziali non conferma che la credenziale iniziale non è più accettata; anche una verifica non disponibile ne rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene salvato in `webapp/dist/`. **Non** viene servito
direttamente dal daemon — `omnitron webapp start` avvia un
container `omnitron-nginx` che monta `dist/`, lo serve su
`:9800` e agisce da reverse proxy per `/netron/*` verso il listener HTTP
del daemon (`:9801`) e `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione
mentre la Console sta servendo traffico, usa la [build isolata](#publishing-console-updates)
dalla radice del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare le risorse del browser non può attivarli. Pianifica il riavvio del daemon tenendo conto dei
carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi sostituisci le
risorse servite. Mantieni disponibile il frontend precedente per il rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e lo stato dei processi figli,
non solo il conteggio aggregato online. Verifica che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installate risolva l'istanza Titan prevista e
che i controlli immutabili di runtime siano superati. I processi a lunga esecuzione possono restare integri
anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database,
i lockfile e gli artefatti reali delle dipendenze. Una revisione del codice sorgente o un
manifest di hash da soli non possono ricostruire un runtime collegato allo sviluppo e non archiviato.
Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registra una continuazione distinta e mantieni i risultati precedenti.

Dopo l'attivazione, verifica le autorizzazioni effettive con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e verifica l'integrità delle
applicazioni oltre allo stato dei processi. Testa le viste admin, operator e viewer,
la revoca delle sessioni e una connessione SSH verificata in modo indipendente. Verifica che
le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli
account di test temporanei e chiudi le shell di test dopo la verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della console è in esecuzione / integro |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è arrestata) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un risultato strutturato e
senza testo di avanzamento. Un'azione successiva non riuscita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente arrestata.
Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consulta [Output CLI e risultati del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del workspace per visitare di nuovo un progetto. L'apertura di un link a un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura iniziale
mostra il relativo errore e un'azione di nuovo tentativo. Quando un aggiornamento non riesce dopo un
successo precedente, le pagine che conservano l'ultima osservazione la contrassegnano come obsoleta.
Il rifiuto dell'accesso cancella le letture protette nella vista interessata. Una risposta tardiva
dalla vista precedente non può ripopolarla. Verifica il workspace corrente
e le autorizzazioni prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina usa `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il daemon a intervalli e
  lo store condiviso in tempo reale `zustand` applica gli eventi ricevuti via push; nessun
  livello di cache TanStack/React Query.
- **WebSocket** per i sottoscrittori di `OmnitronEvents` — un
  socket `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina sotto `src/pages/` e registra la relativa route lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, le autorizzazioni RPC richieste e il supporto al filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e la route guard leggono la stessa definizione. Usa il builder URL condiviso del workspace per i link alle risorse.
3. Esegui le letture tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati del progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Testa l'accesso diretto, i cambi di workspace e il ruolo con privilegi minimi che può utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Memorizzare segreti in `localStorage`.** Usalo solo per il token di autenticazione;
  per i segreti veri e propri, il posto giusto è `OmnitronSecrets` del daemon.
- **Usare il polling invece della sottoscrizione.** Quando `OmnitronEvents`
  emette già la modifica, usalo — risparmia al daemon molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta deve trovarsi
  sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina
  portano a disallineamenti.
- **Chiamare il daemon direttamente con `fetch`.** Usa i proxy di servizio
  tipizzati da `src/netron/client.ts` — trasportano il
  token bearer e forniscono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

Lo [spazio di lavoro SSH](./terminal.md) offre schede terminale indipendenti, vista divisa, ricerca, revisione del contenuto incollato e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricato in modo lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del demone in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme tramite commit; le query sulla directory degli account non restituiscono mai hash di password né segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per indicare la posizione e consentire la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I breadcrumb padre usano il routing lato client, quindi navigare tra le sezioni preserva gli spazi di lavoro montati e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb padre rimandano agli inventari leggibili dall'operatore. Il pulsante Indietro del browser ripristina la pagina di provenienza con lo spazio di lavoro e il filtro originali.

La shell dell'applicazione occupa l'intera viewport disponibile. Intestazione, navigazione e barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e il canvas della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza aggiornamenti vocali ogni secondo; le preferenze di riduzione del movimento vengono rispettate.

Connessione e chiusura SSH, apertura e salvataggio di file, controlli di trasferimento, modifiche ad account e ruoli, importazioni di stack, letture/piani/modifiche della topologia, salvataggi delle definizioni di automazione, pulizia delle release e aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono nella finestra di dialogo o nello spazio di lavoro in cui è stata richiesta l'operazione. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere presentato come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento in byte e file fornito dal demone; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è sempre lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Il feedback primario va mantenuto accanto al controllo che avvia l'azione, evitando banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo o una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione stessa, non sono una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono accesso negato (403), identità persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto per l'automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e il contesto allineato separato da divisori sottili. I messaggi multilinea mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno della viewport. Sulle finestre strette, il messaggio si sposta sotto orario, applicazione e livello, e i campi dei metadati si impilano verticalmente.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e riporta il focus sul controllo di espansione. I campi dell'applicazione, gli orari di evento e acquisizione, lo stream sorgente, il trace e le etichette restano leggibili senza aprire una scheda JSON. **Evento raw** espone il record originale completo, inclusa la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e, in caso di errore degli appunti, segnala il problema offrendo un fallback con testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Sposta il focus su una regione tabella denominata per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione resta fuori dalle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile invece di comprimerne le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i progetti; il selettore dello spazio di lavoro non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, azione, esito e attore. Espandila con un clic, Invio o Spazio per leggere orario esatto, risorsa, origine e dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (azione propria del demone), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa memorizzata resta disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Carica precedenti** blocca la pagina visibile e prosegue dall'ID dell'ultima voce. Il server ordina i timestamp identici per ID e confronta i timestamp all'interno di PostgreSQL, così la minore precisione dei timestamp in JavaScript non può saltare record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede l'aggiornamento; una cronologia non disponibile non viene rappresentata come un registro sano vuoto. I dettagli strutturati sono limitati e le credenziali vengono oscurate sia in scrittura che in lettura, inclusi gli array annidati dei record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

Accesso utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito in caso di nessuna corrispondenza. I permessi continuano a provenire dal demone; la riorganizzazione visiva non modifica la policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo occupano le viewport piccole utilizzando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie di campi dei moduli si impilano sulle finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera al controllo che le ha aperte una volta chiuse. Apri una finestra di dialogo di conferma per riesaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione dello spazio di lavoro usa lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di voci hanno una spaziatura simmetrica attorno ai divisori e il menu scorre nella viewport come un'unica regione da tastiera. I tasti freccia si spostano tra le voci; Home e Fine raggiungono le estremità. **Aggiungi progetto** apre il modulo di registrazione esistente ed è disponibile solo con `OmnitronProject.addProject`; aprire il modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli colocati in `webapp/src` usando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi nella topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Spazio di lavoro di automazione {#automation-workspace}

Gli amministratori usano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione e riesaminare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nello spazio di lavoro selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nello spazio di lavoro di sistema, un'intervista può consigliare uno starter di progetto. Nello spazio di lavoro di un progetto, la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore riesamina la proposta. La creazione dei file e il deploy utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal demone, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato del watch dei classici file watcher.

Letture delle definizioni, build iniziali e rebuild in watch risolvono le etichette sorgente del compilatore e la diagnostica relativamente all'entry sorgente. Non dipendono dalla directory di lavoro del processo del controller. I sorgenti dei pacchetti dello spazio di lavoro vengono compilati secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Spazio di lavoro dei file {#file-workspace}

[File](./files.md) offre due posizioni di nodi indipendenti a schede, modifica del testo con controllo di versione e copie durevoli tra nodi. Le schede Prism e le viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo all'apertura di un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account del sistema operativo del demone; la configurazione del nodo può restringere le directory radice, renderle di sola lettura o disabilitare l'accesso. Selezionando una directory vengono esposte modalità esplicite di archiviazione in file e di impacchettamento e ripristino, con rilevamento dei formati disponibili sui nodi scelti. L'avanzamento del trasferimento distingue snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. Copertura dei backup, query di audit, salute dei nodi, avanzamento del rollout e avanzamento della build delle release sono dichiarati nello strato DTO comune; le implementazioni del demone utilizzano le stesse definizioni. Gli export dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni di demone, database o servizi, e un test di regressione sul grafo del compilatore garantisce il rispetto di questo confine.

## Pubblicazione degli aggiornamenti di Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il type-checking e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build` segue lo stesso percorso e non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito atomicamente, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono cambiare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni; la pulizia rimuove solo i file registrati nel relativo ledger di pubblicazione i cui byte siano rimasti invariati, senza mai eliminare file non correlati. Il ledger e un lock di scrittura esclusivo si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verifica che il processo sia effettivamente terminato prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includi la Console precompilata completa prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non alterare mai un runtime sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi attivalo tramite il workflow di [handoff del backend](./backend-handoff.md) e riconcilia il container di Console con `omnitron webapp start`.

Vengono memorizzate nella cache solo le risposte riuscite degli asset: gli URL con hash del contenuto sono immutabili, mentre gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Questo impedisce che un file temporaneamente mancante mantenga un browser bloccato su una route non riuscita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un hard reload.

Una scheda aperta mantiene la build già caricata. Console confronta il proprio build ID con la versione presente in `/console-version.json` tramite il [monitor di aggiornamento di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento di Console disponibile.** Il server ha segnalato un build ID diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verifica la connessione prima di dare per scontato che sia disponibile una nuova build.

Una route non riuscita lascia montati gli editor e i terminali aperti. Salva la tua bozza e controlla eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, usa `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, creare il bundle e marcare una build candidata. Per pubblicare da un checkout revisionato, esegui il comando seguente: compila nuovamente e aggiorna la directory `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il checkout revisionato precedente, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia il daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane un'[operazione di manutenzione del daemon](./daemon.md#updating-a-source-runtime) separata.

Console configura il motore di grafici utilizzato da Prism con i renderer a linee/aree e a barre, le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni. Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungi ulteriori importazioni di grafici nel file `src/charts.ts` di Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testa l'app compilata in un browser dopo aver modificato le regole di chunking, non limitarti a un codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset delle schede già aperte, i conflitti sugli URL immutabili e la conservazione limitata. Eseguila con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica del nodo {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura antecedente all'esistenza delle ricevute durevoli. Espandi **Cronologia prima delle ricevute · copertura e lacune** per ciascun intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati, l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile. Questa vista utilizza le stesse evidenze di `omnitron node check`; consulta la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato chiude una lacuna nota, la sezione espandibile ne mostra la spiegazione, l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene cancellato da una lettura positiva della coda corrente.


### Tail dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, il tail in tempo reale effettua il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per poll e conserva fino a 2.000 righe nel browser. Una finestra satura viene segnalata esplicitamente: un picco di traffico può superare ciò che il tail riesce a visualizzare. Usa un intervallo temporale storico e la paginazione per consultare il record completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di ingestione sano non garantisce che ogni riga archiviata sia attualmente visibile sullo schermo.


### Release e distribuzioni correnti {#releases-and-current-deployments}

La vista **Stato della distribuzione** in Release e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia delle distribuzioni. Mostra per ciascuno stack il conteggio effettivo delle applicazioni in esecuzione rispetto a quelle configurate e la raggiungibilità dei nodi. L'ultima distribuzione registrata è datata e collegata separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive un'osservazione del controllo di versione al momento della compilazione, non una distribuzione locale. I processi che non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture fallite e i nodi non raggiungibili restano sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal workspace precedente.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia delle distribuzioni, con copertura per nodo e motivazioni concrete per eventuali evidenze mancanti o in conflitto. **Ispeziona file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il risultato con timestamp separato dall'identità di avvio: file installati modificati, release di base ambigue e backend di nodo non supportati non diventano una release in esecuzione verificata. I punti di ingresso corrispondenti vengono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso read model; aggiungi `--inspect-installed` per ottenere lo stesso confronto su disco su richiesta. Consulta [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa superficie operativa dal terminale
- [Riferimento ai servizi](./services-reference.md) — ogni RPC consumata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a componenti UI selezionati (la maggior parte dell'interfaccia utilizza MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC browser sottostante su cui si basa il client netron di Prism
