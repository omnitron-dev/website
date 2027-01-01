---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione corretta, leggi insieme readiness e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Console web {#web-console}

Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e la generazione. **Può servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report e accedi. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per una verifica in sola lettura.

Questa guida fa riferimento alla [Console 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Utilizza gli stessi servizi Netron RPC della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio provenienti da una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque risultano superati. La coda di indicizzazione
   segnala 42 documenti in attesa, con il più vecchio in coda da 35 secondi.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non è possibile datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di prendere in considerazione un riavvio. Il solo conteggio non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda locale dell'applicazione, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra un
riavvio e l'altro. Controlla questi tre pannelli prima di trarre una conclusione.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima gli avvisi e gli errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | Il tail segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica l'assenza di un campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai preferiti l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, le sue applicazioni e i suoi deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano il rispettivo inventario.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla vista **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento della pagina identificano tutti la stessa applicazione. Il pulsante Indietro del browser torna al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riepiloga l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe collocano la rimozione all'estremità iniziale, con uno spazio
aggiuntivo prima dei comandi ordinari. I footer delle schede raggruppano tali comandi ordinari
all'estremità finale, e i gruppi vanno a capo sugli schermi stretti. I controlli con solo icona
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dietro un separatore. La navigazione da tastiera segue questo
ordine ed Escape torna al relativo trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli dei ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente dal
cursore. La palette dei comandi utilizza la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli dei permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Porta il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Su/Giù, Home/Fine, Pag Su/Pag Giù | Sfoglia le righe; Invio apre, Spazio seleziona, Escape torna al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello dal suo elenco file; alterna A/B, anche sugli schermi stretti |
| File | Escape | Alterna tra l'elenco file e i relativi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, seleziona/deseleziona un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Salta ai log visualizzati più recenti |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico, si atterra
sul relativo elenco file, esattamente come selezionando una riga con il puntatore. Tab poi alterna A/B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
torna all'elenco. Facendo clic su un campo di input o su un selettore si preserva intenzionalmente il suo
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Consente inoltre di uscire dall'input SSH; in una finestra dell'editor cicla tra le schede, gli strumenti
e il documento di quella finestra, mai tra i controlli in background. Le altre scorciatoie e l'input di testo restano associati a quella superficie;
Console non intercetta comandi digitati, testo in fase di composizione o eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto ma nascosto
non può eseguire scorciatoie per un'altra pagina.

La palette dei comandi utilizza `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
deriva da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero utilizzare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti di ricerca/aggiornamento
esistenti possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale keydown. Mantieni il callback di ogni comando
condiviso con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

Topology combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, il resolver
dell'infrastruttura, la precedenza delle variabili d'ambiente e i riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura utilizza metadati di bootstrap acquisiti e file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente delle applicazioni. I metadati
vengono preservati attraverso i passaggi tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque visualizzate e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è necessaria alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non vi sono evidenze runtime indipendenti.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la sua porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti restano sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici delle app alle
applicazioni che visualizza, mentre le viste di progetto mantengono la propria copertura dello stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono la
configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con osservazioni
di stack remoti tra i progetti; un workspace di progetto restringe quell'inventario. Questa non è un'analisi dei pacchetti: connessioni
arbitrarie create solo all'interno del codice dell'applicazione non vengono inferite e la configurazione attuale
può differire da quella di un processo non ancora riavviato. Un container verde
conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio per i collegamenti e si ridispongono su una sola colonna sugli schermi
stretti. Selezionando un nodo se ne enfatizzano le connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il piano di controllo compare una sola volta come workspace di sistema,
non come un progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente che si chiama per caso `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | `Chart` / `useChart` di Prism (ApexCharts con caricamento lazy) |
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
  - `pages/` — Sezioni di Console con caricamento lazy
  - `components/` — blocchi costitutivi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli built-in di Node importati da Prism
:::

## Mappa dei percorsi {#route-map}

La barra laterale e la command palette utilizzano le stesse destinazioni, gli stessi permessi e gli stessi cinque
gruppi di attività (**Workspace**, **Delivery**, **Observability**, **Infrastructure**
e **Administration**). L'intestazione offre un pulsante con etichetta **Commands**
(`Ctrl/Cmd+K`) e un menu **Account** che mostra il proprio nome utente e ruolo, le opzioni esplicite
per il tema (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts**
e **Sign out**. Il demone verifica ogni operazione di lettura o azione quando la Console la richiama.
Dopo l'accesso, è possibile aprire una risorsa tramite il suo workspace e il nome pubblico. Gli indirizzi non validi o
non autorizzati mostrano un avviso di indisponibilità con un collegamento diretto alla prima
pagina iniziale accessibile, senza ripetere le query negate; i segnalibri salvati convalidano
i permessi e gli stack esistenti prima di eseguire la navigazione.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings e Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applications e Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applications** del rispettivo progetto. Un deployment remoto apre lo stack che lo segnala. Un processo standalone appartiene al controller e può essere ispezionato dalla vista **Overview** di sistema. Il permesso di un account per ispezionare un processo e quello per avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Seleziona un progetto e uno stack per visualizzarne le applicazioni, incluse quelle rilevate su un
nodo remoto. Nel workspace di sistema l'inventario comprende i processi di questo demone,
raggruppati per progetto registrato in righe comprimibili **By project** (che mostrano i conteggi dei problemi
per progetto e i totali online, con un gruppo separato **Unassigned processes**) e un
selettore **List** per confrontare ogni applicazione fianco a fianco in base all'utilizzo delle risorse. Il ritorno
da una pagina di dettaglio dell'applicazione ripristina il workspace, la riga, i criteri di ricerca e i filtri, la modalità di visualizzazione
e i gruppi compressi.
Il riepilogo conteggia le applicazioni online e gli stack in esecuzione e somma la CPU e la
memoria residente rilevate per la selezione.

Leggi **Process** e **Health** congiuntamente. Un'applicazione può risultare online anche mentre il suo
probe di integrità sta fallendo. **Health unknown** indica che il controller non dispone di alcuna rilevazione.
I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni
(**Filter applications**, Esc cancella mantenendo il focus)
insieme a **Needs attention** per restringere la tabella. Le applicazioni arrestate nascondono
i valori segnaposto pari a zero per CPU, memoria, uptime e riavvii; **Resource distribution**
include solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più
nel progetto, Overview mostra un avviso con **View all stacks**. **Metrics**
è collegata direttamente anche dal workspace di sistema. Con i permessi adeguati, un
nome locale apre tale applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Resource distribution** per confrontare le sei misurazioni di CPU o memoria più elevate
nella selezione. A partire da Console 0.4.13, il titolo e l'icona chevron condividono un unico controllo di attivazione. Gli utenti che navigano da tastiera possono raggiungerlo con Tab e attivarlo con Invio o Spazio. La scala segue il valore massimo rilevato. La CPU può superare il 100% quando
sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e mantiene le
ultime misurazioni disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra
l'errore e propone **Retry**. Il polling periodico viene sospeso quando la scheda del browser è nascosta.

### Elenco e dettaglio delle app {#apps-list--detail}

Apri **Applications** in un progetto. Ogni riga identifica un deployment insieme a stack, stato del processo, integrità rilevata, istanze, PID, uptime, CPU e memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando tali filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Overview** mostra le misurazioni del processo, i pool di processi dichiarati, lo stato della build in modalità watch (**Watch off**, **Watch unconfirmed**, tentativo di build rispetto alla generazione accettata e **Last failed update seen here** dopo il ripristino) e i controlli di integrità. **Logs** mostra le voci di log e i filtri per livello, aprendosi direttamente per il runtime selezionato e conservando i filtri precedenti dell'elenco quando torni indietro. **Metrics** carica la propria cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le rilevazioni. Un meccanismo condiviso di protezione per i comandi in sospeso nella scheda copre **Applications**, il dettaglio dell'applicazione e **Topology** (mantenendo un lock per singolo handle durante l'esecuzione affinché clic simultanei sullo stesso processo non possano duplicare i comandi, e richiedendo una nuova generazione di avvio — non soltanto un cambio di PID — per confermare **Restart**); gli errori restano circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, Console consiglia di verificare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certo. Le azioni remote sul ciclo di vita appartengono allo stack di destinazione.

### Stack {#stacks}

**Stacks** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online
e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra la readiness, la copertura
(incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale),
lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo
riporta un livello di gravità o un ultimo errore anche con una coda aggiornata) e qualsiasi problema
di guasto o conservazione rilevato (`Not ready`). **Runtime** elenca applicazioni e
infrastruttura insieme a un selettore **Process details** che mantiene le colonne PID, uptime
e singola istanza compresse finché non vengono richieste. **Releases & history**
carica le evidenze di avvio e gli esiti registrati in modalità lazy all'apertura ed esegue il polling dello stato
della release solo mentre è attiva. **Configuration** mostra la dichiarazione e la policy
dell'infrastruttura. Per un operatore autorizzato a effettuare modifiche, questa scheda è **Configuration & actions**.
Start, deploy e stop utilizzano i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato mette a disposizione degli operatori **Resume installed apps**. La pagina di dettaglio mostra la ricevuta di ogni destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Review new stop…** apre l'inventario per una nuova revisione. Consulta [Riprendere le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnose**, sulla scheda di uno stack o nella relativa pagina di dettaglio, apre un report di readiness
su richiesta. È separato da Start: non effettua mai il provisioning dei servizi, non avvia app,
non esegue comandi di health check dei container e non applica migrazioni. L'indicatore di avanzamento
compare immediatamente; i risultati riportano l'orario di rilevazione, le singole motivazioni e
le azioni successive. **Needs attention** nasconde i controlli verificati. Un aggiornamento fallito mantiene
il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verified**, **Planned change**, **Blocked** e
**Not verified**. Un container PostgreSQL assente può costituire una creazione pianificata;
un nome appartenente a un altro stack o una porta occupata rappresentano un blocco. Le immagini mancanti
richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano
l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnosi di sola lettura utilizza le dichiarazioni di bootstrap salvate e l'attuale configurazione statica
dell'applicazione. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori
possono usare **Refresh declarations…**, che importa esplicitamente il codice di progetto attendibile
in processi isolati, per poi ripetere la diagnosi. Questo richiede un permesso indipendente
dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti,
convalida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti
dell'host di destinazione; non utilizza mai il Docker di questa workstation come prova per
un nodo remoto. Usa la diagnostica di Nodes e `omnitron infra inspect project/stack`
per le evidenze complementari relative a RPC e servizi host. Le credenziali del database,
lo schema, le migrazioni e l'avvio effettivo dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **running / configured** e **online /
configured deployments**. Un progetto con uno stack remoto in esecuzione
e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli
stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`.
Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta dell'inventario;
le risposte tardive non possono sostituire i contatori di un altro workspace. Le rilevazioni fallite
mantengono i propri conteggi con un indicatore di stato obsoleto. Il menu del workspace mostra i totali degli stack
configurati per i progetti inattivi anziché presentare uno stato non osservato come attivo.

La scheda della release di uno stack locale etichetta la propria scelta persistente come **Release for next start**. Apri **Deploy
release…** per verificare una release. **Prepare release** ne verifica i file prima di una
finestra di manutenzione. Se le dichiarazioni della release candidata risultano mancanti o obsolete, un
amministratore può scegliere **Update declarations…** per quella release e quello stack.
La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Inspect stack** apre la
destinazione quando i suoi processi correnti devono essere arrestati.
Dopo un arresto confermato, **Deploy** avvia il codice selezionato. **Use working tree…**
compare sugli stack locali arrestati che consentono avvii dai sorgenti. Avvia lo stack
dalla sua directory registrata e modifica la scelta per i riavvii futuri.

In **Review stop…**, abilita **Keep infrastructure** per arrestare soltanto le
applicazioni. La conferma diventa **Stop applications** e l'inventario
etichetta le risorse mantenute come **Containers kept**. Con l'opzione disattivata,
**Stop stack** rimuove i **Containers to remove** elencati dopo l'uscita delle applicazioni.
Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma
resta disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata
dal controller. Un viewer può ispezionare lo stesso inventario ma non può eseguire alcuno dei due
arresti. I container mantenuti restano visibili nella diagnostica di runtime anche quando lo stato dell'applicazione
è **Stopped**. Nessuna delle due modalità cancella la release selezionata, ed entrambe disabilitano
la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato attuale di integrità delle applicazioni ed eventuali evidenze
sulla release fornite dall'owner descrivono l'esecuzione effettiva. Un record di trasferimento o un
ID selezionato da soli non possono dimostrare che ogni processo in esecuzione abbia caricato quella release.
Consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack) per i comandi CLI e i limiti
di recupero dei dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un
handle applicativo specifico e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane
il log del demone; selezionando **All Apps** quel filtro applicativo viene rimosso.

**Nodes → Diagnostics → Running on this node → Logs** trasferisce sia l'applicazione
sia il nodo del registro in `/logs?app=…&node=…`. Questa funzionalità opera anche per le applicazioni il cui
progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica
mostra il verdetto di integrità e i singoli controlli di ciascuna applicazione separatamente dallo
stato del processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, l'aggiornamento degli heartbeat e le tempistiche di nuovo tentativo separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la rispettiva causa invece di apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per elementi verificati e ripristinati; un journal di riconciliazione illeggibile resta segnalato come avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale.
Ogni nodo aggiornato espone l'osservazione del proprio relay: un controller può segnalare un
aggregatore di database locale; un worker riporta esplicitamente **not applicable** e rimanda alla
replica durevole. Un endpoint mancante su un backend meno recente rimane **unavailable**,
così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso
contratto; un'assenza non viene mai trasformata in una lettura fittizia di stato integro o a perdita zero.

La modalità Live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti utilizzano
`queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta.
La paginazione storica blocca entrambi i limiti `from` e `to` e rilegge la riga di
confine a ogni pagina; se la cronologia si sposta sotto il cursore, Console ti chiede
di aggiornare invece di saltare o duplicare le voci. La rimozione dei filtri
mantiene i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio resta visibile. **Filters** espande etichette,
livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi
anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query.
I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o
con il puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità
seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato nelle viste live e storiche. Seleziona `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI gerarchico come `--level warn` include anche i livelli di gravità superiori. Espandi una riga per ispezionarne il nodo sorgente, i metadati strutturati e — quando è presente un `traceId` — passare direttamente a quella traccia distribuita in **Traces** senza perdere i filtri sui log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e intervallo temporale non sono
inclusi in quel comando di base; il flag CLI `--grep` accetta un'espressione regolare. Usa
**Clear filters** per azzerare i filtri di log attivi senza perdere l'area di lavoro
selezionata.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e
`OmnitronTelemetry.resetHistory` vedono anche **Reset history** in **Logs**. La
conferma utilizza `ReviewDialog` di Prism con una frase di conferma da digitare
(`RESET LOGS` o `RESET BOTH`) e offre **Check audit record** se la
risposta di conferma va persa, in modo analogo a [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metrics** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti,
15 minuti e 1 ora. I bucket rappresentano medie rispettivamente di 10 secondi, 30 secondi e 1 minuto.
Le etichette temporali usano il fuso orario locale del browser; i valori in byte
usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nell'area di lavoro di sistema, le card riepilogano i processi del controller. In un progetto, conteggiano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applications**. Le serie storiche preservano l'identità della metrica, dell'applicazione e del
nodo segnalante. Gli alias degli stack remoti vengono risolti a partire dai deployment degli stack
e dal registro dei nodi; un nome applicativo corrispondente su un'altra macchina non viene
incluso. I totali delle applicazioni sono l'impostazione predefinita; le righe dei processi figli sono attivabili esplicitamente e
non devono essere sommate ai totali del processo padre.

- Seleziona un chip di serie con il puntatore o la tastiera per nasconderlo o mostrarlo e confronta direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili sui viewport mobili).
- **Data** apre una tabella scorribile da tastiera con ultimo valore, media, picco, numero di
  campioni e ora dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli
  estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati
  diversi; gli aggiornamenti non riusciti mantengono il grafico precedente con un avviso visibile.
  La diagnostica dello storage separa inoltre la limitazione intenzionale dell'archivio in condizioni di pressione
  sul disco (`sampledOut`, mostrata nei dettagli di stato senza avviso) dalle perdite dovute a overflow del
  buffer (`droppedSamples`).
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica
  dell'ambito o della finestra carica quella selezione una sola volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente estesa all'intero demone. Il pannello opzionale **Log store** mostra
  i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata.
  La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.
- Gli amministratori con `OmnitronTelemetry.previewReset` e
  `OmnitronTelemetry.resetHistory` possono aprire **Reset history** da **Metrics**
  per visualizzare in anteprima e troncare la cronologia delle metriche del controller (`RESET METRICS` o
  `RESET BOTH` in `ReviewDialog`), con **Check audit record** disponibile se la
  risposta non è nota.

Usa [Dashboard Builder](#dashboard-builder) in entrambe le aree di lavoro per comporre i pannelli.
**Metrics** e **Dashboard Builder** condividono un unico lettore della cronologia, quindi modificare
l'intervallo temporale non richiede di recuperare nuovamente l'inventario dei processi, i conteggi dei log o lo stato dello storage.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate,
validazione del posizionamento, il pannello **Replica capacity** (con **Add replicas to draft**
quando è dichiarata la `capacity` dello stack), evidenze delle connessioni e accettazione revisionata. I target accettati
sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono
eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le
macchine, le applicazioni, i servizi di cui è stato effettuato il provisioning e il gateway dello stack selezionato.
Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete
osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una card entra nello spazio disponibile), anziché
rimpicciolire ogni deployment all'interno della finestra. Le card compatte di Prism mostrano nome,
stato e letture principali; elenchi dei processi, identificatori delle immagini e configurazione completa
rimangono nell'ispettore. I grafi delle dipendenze usano corsie consumer/provider con un corridoio di instradamento ben definito;
sugli schermi stretti diventano una sola colonna. I grafi privi di evidenze di dipendenza
utilizzano una griglia compatta. L'ispettore Connections illustra le evidenze per ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste a grafo e ad elenco, zoom, blocco del posizionamento,
schermo intero e aggiornamento. **Fit graph** mostra tutti i nodi. Fai clic sulla percentuale per
tornare a una scala leggibile. Trascina l'area di disegno per spostare la vista, pizzica per eseguire lo zoom oppure tieni premuto
Ctrl/Command mentre scorri per eseguire lo zoom. Quando l'area di disegno ha il focus, i tasti freccia spostano la vista,
`+` e `-` modificano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile.
La minimappa presenta un margine interno attorno al proprio viewport e compare quando l'area di disegno dispone di
spazio sufficiente, anche quando è aperto un ispettore.

Trascina una card per riposizionarla. Una card con il focus si sposta con i tasti freccia. Tieni premuto
Shift per spostarla di più. **Lock node positions** impedisce spostamenti accidentali.
I posizionamenti persistono tra un polling e l'altro e al ricaricamento in questo browser per il
progetto e lo stack selezionati. **Arrange nodes** cancella tali posizionamenti e ripristina il
layout reattivo. Cercare o selezionare un nodo lo porta nell'area visibile a una
scala leggibile. Spostare una card ne modifica esclusivamente la posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le card interposte. Le dipendenze
condivise impiegano tracce separate. Le connessioni tra card nella stessa colonna
sfruttano lo spazio libero accanto a esse. Le aree di disegno ampie dispongono i gruppi di deployment affiancati.
Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti diretti oppure scegli **Focus links**
per isolarli. Apri **Connections** per consultare le evidenze archiviate. Qualora una card
blocchi il passaggio di un collegamento, la relativa relazione resta comunque disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafo sulle finestre ampie e un foglio modale
sugli schermi stretti. Le schede di Prism offrono le viste disponibili per panoramica, connessioni, configurazione, metriche
e log. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non
da campioni generati all'apertura del pannello. Le letture si aggiornano con il polling; la modifica
dell'ambito azzera la selezione precedente. La capacità sconosciuta di un host non viene rappresentata come un indicatore grafico.
I controlli del ciclo di vita locale seguono i permessi di Console; le applicazioni remote rimono
gestite tramite lo stack titolare.

### Container {#containers}

`/containers` nell'area di lavoro Omnitron mostra l'inventario Docker di questo controller,
inclusi i container del control plane e quelli non assegnati. In un progetto,
**All stacks** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi
stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di
proprietà registrate. **Local total** conta le righe in quell'ambito.

La selezione di uno stack remoto o di un cluster mostra l'infrastruttura in sola lettura raggruppata per
nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile
mostra il servizio e il container, con porte segnalate, ciclo di vita, stato di salute e
configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria
copertura e l'eventuale motivo riportato. Espandi **Configured services** per ispezionare
le dichiarazioni il cui stato a runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso del progetto.
Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e offrono
Retry. La pagina non considera mai i metadati dello stack non disponibili come prova dell'assenza di stack
remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono
una singola richiesta.

L'inventario mostra stato osservato, immagine, integrità, porte pubblicate e ambito.
**Not reported** non attesta l'integrità e **Not ready** ispeziona l'ultimo
probe nativo del container (`probeIssue`) indipendentemente dallo stato di salute aggregato di Docker.
Apri **Check space** per esaminare i margini dei volumi dell'host, i limiti di scrittura MinIO (con
protezioni contro snapshot scaduti affinché non possano essere riutilizzate stime obsolete) e le prenotazioni di batch di
storage attive o in pausa. Ispeziona i log da una riga. Avvio, arresto,
rimozione e caricamento dei log vincolano ciascuna mutazione all'esatto
ID Docker del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato,
riconciliano le risposte non confermate tra un aggiornamento e l'altro e
impediscono azioni duplicate concorrenti così che un clic obsoleto non possa agire su un container
ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna
l'inventario osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa
significa che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata.
Console segnala tale incertezza e non riesegue mai automaticamente la mutazione. Se
anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura
separato; verifica lo stato corrente prima di riprovare. Gli altri errori mantengono il
motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare ruoli e titolarità. Un indicatore **Read only**
spiega le restrizioni del cluster o della piattaforma; portaci il focus per ispezionarne il motivo.

### Distribuzioni {#deployments}

Apri **Distribuzioni** nell'area di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati nei vari progetti. Seleziona un progetto o uno stack per filtrare la tabella. Uno stack registrato con un proprietario noto rimanda allo stack del progetto corrispondente. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per ciascuno stack, inclusi origine, attore e release quando disponibili. Questo dato non dimostra ciò che è effettivamente in esecuzione al momento. La tabella separata delle app legacy conserva i record più datati, le cui etichette di versione richieste e i relativi stati di completamento non garantivano una distribuzione di artefatti. Il vecchio percorso di mutazione è disabilitato sia tramite RPC sia nella Console; usa il flusso di lavoro release/stack per distribuire o tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra nodo, app, ultima fase e messaggio diagnostico. **Dettagli trasferimento** espone l'ID dell'operazione, l'ora dell'osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller meno recenti possono restituire osservazioni non attribuite, raccolte in un elenco espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi di tutte le aree di lavoro. Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per andare direttamente a **Avvisi attivi** all'indirizzo `/alerts#firing`. Questa scorciatoia funziona anche da un'area di lavoro di progetto. Il collegamento nella barra di stato richiede l'autorizzazione alla lettura del riepilogo degli avvisi, degli avvisi attivi e delle regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già attivo. Gli avvisi successivi con gravità pari o superiore a quella selezionata in **Impostazioni** possono inviarti notifiche da qualsiasi pagina, anche da una scheda in background. La revoca dell'accesso o la disconnessione scarta le letture in sospeso. Una nuova sessione autorizzata riparte con il proprio elenco di avvisi attivi.

L'elenco attivo mostra fino ai 100 avvisi più recenti attualmente attivi, con gravità, messaggio e ora di attivazione. Un avviso confermato rimane nell'elenco fino alla sua risoluzione. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa regola richiedono ciascuna la rispettiva autorizzazione; gli aggiornamenti e le eliminazioni delle regole passano un parametro ottimistico `expectedRevision` in modo che le modifiche simultanee falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un riquadro unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) riunisce le notifiche di avvisi e flussi in un unico feed e sincronizza tra le schede le conferme di lettura private per account tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism in modo che intestazioni e azioni di conferma restino visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. L'area di lavoro selezionata filtra le definizioni in base ai loro target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito target. Una definizione con target in più stack compare in ogni area di lavoro corrispondente. Una ricevuta legacy associata solo a un progetto compare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per controllare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro già revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di trace distribuite con ambito di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre e carica direttamente le trace corrispondenti in un'unica query mantenendo il contesto di navigazione. Le RPC sia dell'elenco sia della mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled` con polling ogni 15 secondi (e aggiornamento manuale tramite il pulsante nella barra degli strumenti o il tasto `R`), quindi un errore su un endpoint mostra un avviso senza svuotare l'altra vista.

Filtra l'elenco delle trace recenti (fino a 50 trace corrispondenti, impaginate tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un clic. Espandendo la riga di una trace si apre la gerarchia **SpanWaterfall**, che mostra per ogni span il servizio, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error`. Accanto all'elenco, **Mappa dei servizi** riporta in tabella i conteggi delle chiamate da origine a destinazione, la latenza media e la percentuale di errori (evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ogni nodo:
- Stato, hostname, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'orario dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Se la lettura dello storico non è disponibile, viene mantenuta l'ultima evidenza e mostrato un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuotamento (drain), rimozione, modifica.
- La modifica di host, porta SSH, utente o metodo di autenticazione di un nodo azzera qualsiasi bozza di credenziali SSH inserita e disabilita **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le credenziali salvate. La sostituzione di una chiave cifrata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase salvata. La perdita dell'accesso al rilevamento delle chiavi azzera solo i campi relativi alla chiave e alla passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti anziché presentare vecchi esiti positivi come attuali) e le operazioni destinatario pubblicizzate da quel backend; i filtri per i nodi non integri mantengono lo stato attivo mentre si esamina la diagnostica mirata. L'assenza di prove di partecipazione da parte di un daemon precedente viene mostrata come sconosciuta.

In **Nodi → Aggiornamenti gestiti del backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione. Verifica il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere **Applica piano revisionato**. Gli utenti con accesso in sola lettura possono riaprire la ricevuta per vedere cosa è stato completato e dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Sia **Backup** (`/backups?tab=archives|operations`) sia **Impostazioni** (`/settings?tab=sessions|security|notifications`) supportano URL `?tab=` salvabili nei segnalibri, la cronologia Indietro/Avanti del browser e un fallback basato sulle autorizzazioni; **Impostazioni** carica le sessioni attive su richiesta. Ciascuna scheda si carica in modo indipendente all'apertura, dispone di un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate e l'ambito del corpo degli oggetti.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni mostrati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né dimostrano che il ripristino sia pronto. Usa [`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore dell'area di lavoro nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni riquadro mostra il nome visualizzato e l'identificativo di registro del progetto, il conteggio degli stack attivi rispetto al totale degli stack registrati (separando le sorgenti di configurazione principali da quelle importate), il percorso assoluto della directory, gli stack abilitati e l'età della registrazione; selezionando il riquadro si apre l'area di lavoro di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano simultaneamente.

Le azioni disponibili seguono le autorizzazioni di `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera la struttura di un progetto iniziale revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — collega al progetto selezionato le configurazioni di stack presenti nelle sottodirectory.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni di stack collegate.
- **Rimuovi registrazione** (`removeProject`) — annulla la registrazione del progetto senza eliminare alcun file o risorsa conservata su disco, mostrando i motivi di blocco (incluso `runningStacks > 0`) quando la rimozione è bloccata.

### Sistema {#system}

Apri `/system` per ispezionare l'host su cui è in esecuzione un demone. **Host** seleziona il demone connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni rilevazione identifica l'host segnalante, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Refresh system snapshot** per una singola osservazione.

In Omnitron 0.4.15, **Inspect storage** apre le rilevazioni hardware quando l'host selezionato segnala un guasto. Nella scheda **Storage**, lo stato hardware e la capacità del filesystem restano visibili indipendentemente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot tramite la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta le credenziali mesh, la pagina indica il nodo e l'autorizzazione da verificare. Un viewer può selezionare un nodo. Le credenziali del nodo possono rispondere solo per il proprio host.

Il carico della CPU, la memoria allocata, il mount più pieno e il throughput di rete condividono un riepilogo compatto. **Overview** include l'uptime dell'host e del demone, la memoria di processo, la build segnalata e il carico espandibile per singolo core. **Storage** elenca tutti i mount segnalati ordinati per utilizzo con i relativi byte disponibili. **Network** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità di collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la rilevazione precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Costruttore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Edit layout**. **Add panel** consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller oppure avvisi attivi. Imposta il titolo, la larghezza e l'eventuale nome esatto dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti rispetto a modifiche concorrenti del layout) oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Data** di un grafico apre le osservazioni esatte su cui si basa. I grafici storici utilizzano i campioni conservati con i loro timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Una sorgente non disponibile o un'autorizzazione mancante viene mostrata sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra temporale esegue una singola lettura. **Refresh** richiede una nuova osservazione.

**Dashboard options → Settings** modifica il nome, l'intervallo di aggiornamento e la finestra temporale. **New dashboard** avvia una bacheca vuota. **Duplicate** crea un layout indipendente. **Export layout** e **Import layout** trasferiscono JSON versionati tra browser. Le importazioni convalidano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se l'archiviazione rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e le autorizzazioni provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account connesso e le preferenze
degli avvisi locali al browser:

- **General** — mostra il profilo dell'account corrente (nome utente, nome visualizzato,
  ruolo, ID utente) insieme alla scheda **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio password self-service convalidato lato client tramite
  `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessions** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`,
  contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite
  `OmnitronAuth.signOut` e mette a disposizione **Revoke All Others** quando è attiva
  più di un'altra sessione.
- **Notifications** — interruttori locali al browser (`localStorage`) per le notifiche
  desktop (richiedendo l'autorizzazione `Notification` del browser all'attivazione), gli
  avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

La selezione del tema (**Light**, **Dark**, **Use system theme**) si trova nel menu
**Account** dell'intestazione anziché in una scheda separata di Impostazioni.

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

La webapp utilizza i tre ruoli umani del demone (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste una matrice di ruoli gestita indipendentemente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` sia `OmnitronAudit.list`; `/pipelines` del progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura su `OmnitronBackups`) |
| Controlli di modifica e finestre di dialogo | Nascosti quando la capacità RPC corrispondente è assente |
| Access | Mostra i permessi sui metodi dell'account corrente; i controlli per gli account amministratore richiedono permessi dedicati |
| Area di lavoro SSH | Solo amministratori, con verifica della sessione attiva e della titolarità su ogni operazione |
| Impostazioni | Preferenze correnti di account/sessione e cambio password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza l'ingresso di autenticazione solo-guardia di Prism. Una verifica mancante o non riuscita non concede alcun permesso. Il demone applica indipendentemente il controllo su ogni richiesta. Consulta [Accesso alla Console](./access.md) per i limiti e i punti di estensione.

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

I canali vengono convalidati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — i nomi sconosciuti restituiscono `400 Bad Request`), e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per una sola API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/` (distinguendo le cadute di trasporto ambigue dai fallimenti confermati tramite `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp si sottoscrive tramite un unico `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store in tempo reale condiviso.
La barra di stato mantiene una sottoscrizione per tutta la permanenza nella Console autenticata,
incluso l'accesso diretto a Access, Files o Terminal. Le sottoscrizioni delle pagine condividono
la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** indica che sia l'autenticazione sia la sottoscrizione agli eventi sono riuscite.
**Polling** indica che il push non è disponibile e gli aggiornamenti sono forniti da un polling limitato.
Il rilascio dell'ultimo consumatore ripristina immediatamente lo stato della connessione; una pagina
precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
esegue il proxy verso il demone (vedi `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del demone) e `/ws` → il trasporto WebSocket Netron
del demone su `:9802`. Il demone deve essere già in esecuzione
(`omnitron up`).

Il server di sviluppo si trova intenzionalmente sulla porta `9810`, al di fuori dell'intervallo `9800`–`9803`.
In precedenza richiedeva la `9802` — la porta WebSocket del demone — quindi non
poteva avviarsi mentre era in esecuzione il demone con cui doveva comunicare,
e il proprio proxy `/ws` puntava su se stesso. Accedi con lo stesso account usato per la
build di produzione — la migrazione `001_initial_schema` crea un singolo utente
`admin` con password `admin` al primo avvio del demone, e la
password deve essere modificata tramite Impostazioni → Sicurezza prima di qualsiasi esposizione esterna. L'avvio della Console ripiega sul loopback finché questa password iniziale resta in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non conferma che i dati iniziali non sono più accettati; anche un controllo non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal demone — `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve sulla porta
`:9800` ed esegue il reverse proxy di `/netron/*` verso il listener HTTP del demone
(`:9801`) e di `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la convalida
mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare gli asset del browser non può attivarli. Pianifica il riavvio del demone in base ai
carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi sostituisci gli
asset serviti. Mantieni disponibile il frontend precedente per un eventuale rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e dei relativi processi figli,
non soltanto il conteggio aggregato dei processi online. Verifica che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installato risolva l'istanza Titan prevista e
che i controlli di runtime immutabili abbiano successo. I processi di lunga durata possono restare sani
anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database,
i lockfile e gli artefatti effettivi delle dipendenze. Una revisione dei sorgenti o un
manifesto degli hash da soli non possono ricostruire un runtime collegato allo sviluppo non archiviato.
Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registra una continuazione distinta e conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e controlla lo stato di salute dell'applicazione
oltre allo stato del processo. Testa le viste admin, operator e viewer,
la revoca delle sessioni e una connessione SSH verificata in modo indipendente. Verifica che
le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account di test
temporanei e chiudi le shell di test al termine della verifica.

### Apertura della webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici e il gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della console è in esecuzione / integro |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è arrestata) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo risultato strutturato e
senza testo di avanzamento. Un'operazione successiva non riuscita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché far intendere che la Console sia stata arrestata di nuovo.
Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consulta [Output della CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).

## Selettore di progetto {#project-switcher}

L'intestazione mostra lo spazio di lavoro indicato dall'URL corrente. Usa il menu dello spazio di lavoro per tornare a un progetto. L'apertura di un collegamento verso un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore nella lettura iniziale visualizza il relativo messaggio di errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un precedente successo, le pagine che conservano l'ultima rilevazione la contrassegnano come obsoleta. Il rifiuto dell'accesso azzera le letture protette nella vista interessata. Una risposta tardiva proveniente dalla vista precedente non può ripopolarla. Verifica lo spazio di lavoro corrente e i permessi prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata con `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il demone a intervalli regolari e lo store realtime condiviso `zustand` applica gli eventi ricevuti in push; non è presente alcun livello di cache TanStack/React Query. `usePolledResource` e `usePollingEffect` associano il polling in `useLayoutEffect` (aggiornando i riferimenti alle callback solo dopo i render confermati) in modo che `<Suspense>` di React disconnetta i timer e metta in pausa le letture in background mentre una vista è sospesa o nascosta, e i lettori dell'inventario montati restino disponibili durante i cicli di polling nella fase di layout.
- **WebSocket** per i sottoscrittori di `OmnitronEvents` — un socket `DaemonWsClient` per scheda.

## Aggiunta di una nuova pagina {#adding-a-new-page}

1. Posiziona la pagina sotto `src/pages/` e registra la relativa route lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto al filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e la guardia delle route leggono la stessa definizione. Usa il builder condiviso degli URL dello spazio di lavoro per i collegamenti alle risorse.
3. Effettua le letture tramite il servizio tipizzato Netron in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati del progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di spazio di lavoro e il ruolo con i privilegi minimi abilitato a usare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Usa solo il token di autenticazione; per i segreti veri e propri, `OmnitronSecrets` del demone è il posto corretto.
- **Usare il polling invece della sottoscrizione.** Quando `OmnitronEvents` emette già la modifica, usalo: evita al demone molti round-trip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta deve trovarsi sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina tendono a divergere.
- **Chiamare direttamente il demone con `fetch`.** Usa i proxy di servizio tipizzati da `src/netron/client.ts`: includono il bearer token e forniscono tipi end-to-end derivati dai DTO del demone.

## Amministrazione SSH e ruoli {#ssh-and-role-administration}

[Spazio di lavoro SSH](./terminal.md) offre schede terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricato in modo lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del demone in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query sulla directory degli account non restituiscono mai hash delle password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console usano un unico percorso breadcrumb per indicare la posizione e consentire la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I breadcrumb superiori usano il routing lato client, quindi la navigazione tra le sezioni preserva gli spazi di lavoro montati e le relative sessioni SSH. Le azioni della pagina restano accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb superiori puntano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con lo spazio di lavoro e il filtro originali.

La shell dell'applicazione occupa la viewport disponibile. Intestazione, navigazione e barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e l'area della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti mantenendo visibili connessione e stato di salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback delle operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza un aggiornamento vocale ogni secondo; le preferenze di riduzione del movimento vengono rispettate.

La connessione e chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e ruoli, le importazioni di stack, le letture, i piani e le modifiche della topologia, i salvataggi delle definizioni di automazione, la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori restano nella finestra di dialogo o nello spazio di lavoro in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere presentato come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento per byte e file fornito dal demone; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è sempre lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che avvia l'azione; evita banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non sono una modalità di interazione aggiuntiva.

CLI e agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono l'accesso negato (403), l'identità persa (401), i conflitti (409) e l'autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto di automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e il contesto allineato separato da divisori fini. I messaggi su più righe conservano le interruzioni di riga e i token lunghi vanno a capo all'interno della viewport. Su finestre strette il messaggio si sposta sotto orario, applicazione e livello, e i campi dei metadati si impilano verticalmente.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e riporta il focus al controllo di espansione. I campi dell'applicazione, gli orari dell'evento e di acquisizione, lo stream sorgente, il trace e le etichette restano leggibili senza aprire una scheda JSON. **Evento grezzo** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e segnala eventuali errori degli appunti offrendo un fallback con testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` confinano lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su una regione di tabella denominata per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare collegamenti o pulsanti annidati. La paginazione rimane al di fuori delle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile invece di comprimere le colonne dentro la finestra.

Audit è la cronologia riservata agli amministratori delle azioni del control plane tra i vari progetti; il selettore dello spazio di lavoro non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (azione propria del demone), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa salvata resta disponibile nei dettagli; un badge non inventa un nome utente né fonde principal distinti.

**Carica più vecchi** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina i timestamp uguali per ID e confronta i timestamp all'interno di PostgreSQL, così la minore precisione temporale di JavaScript non può saltare alcun record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede un aggiornamento; una cronologia non disponibile non viene rappresentata come un registro vuoto e integro. I dettagli strutturati sono limitati in dimensione e le credenziali vengono oscurate sia in scrittura sia in lettura, inclusi gli array annidati dei record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state salvate.

Accesso utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito per assenza di corrispondenze. I permessi continuano a provenire dal demone; la riorganizzazione visiva non modifica la policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono le viewport piccole utilizzando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette di menu lunghe vanno a capo, le coppie di campi dei moduli si impilano su finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera al rispettivo elemento attivatore alla chiusura. Apri una finestra di dialogo di conferma per esaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione dello spazio di lavoro usa lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di voci hanno una spaziatura simmetrica attorno ai divisori e il menu scorre entro la viewport come un'unica regione da tastiera. I tasti freccia spostano tra le voci; Home e Fine raggiungono le estremità. **Aggiungi progetto** apre il modulo di registrazione esistente ed è disponibile solo con `OmnitronProject.addProject`; aprire il modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli co-locati in `webapp/src` usando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Spazio di lavoro di automazione {#automation-workspace}

Gli amministratori usano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione ed esaminare la definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nello spazio di lavoro selezionato. [Creazione di un flusso di eventi](./flows.md)

**Agent Studio** mette in contatto un operatore con un team tramite connettori di sottoscrizione locali. Nello spazio di lavoro di sistema una sessione guidata può consigliare un modello iniziale di progetto. In uno spazio di lavoro di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. Bozze, allegati e invii in sospeso rimangono isolati nella conversazione originale e gli ID duplicati dei target di query vengono rifiutati. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione della modalità watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal demone, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato di watch dei classici watcher di file.

Le letture delle definizioni, le build iniziali e le ricompilazioni in modalità watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto al punto di ingresso dei sorgenti. Non dipendono dalla directory di lavoro del processo del controller. Il codice sorgente dei pacchetti del workspace viene compilato con la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) offre due posizioni nodo indipendenti a schede, modifica del testo con controllo di versione e copie durevoli tra nodi. Le schede Prism e i viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli tramite un selettore A/B. L'export predefinito è `/`, limitato dall'autorizzazione dell'amministratore e dall'account OS del demone; la configurazione del nodo può restringere le root, renderle di sola lettura o disabilitarne l'accesso. La selezione di una directory espone modalità esplicite di archiviazione in file e di impacchettamento e ripristino, con rilevamento dei formati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione di nuovo tentativo dedicata.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, lo stato di salute dei nodi, l'avanzamento dei rollout e l'avanzamento delle build di release sono dichiarati nel livello DTO comune; le implementazioni del demone utilizzano le stesse definizioni. Le esportazioni esistenti dei tipi di servizio restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni del demone, del database o dei servizi, e un test di regressione sul grafo del compilatore garantisce il rispetto di questo confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il typecheck e la build in una directory temporanea prima della pubblicazione. `omnitron webapp build` segue lo stesso percorso e non lascia mai che Vite svuoti la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito atomicamente, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di tolleranza di sette giorni; la pulizia rimuove solo i file registrati nel proprio registro di pubblicazione i cui byte sono invariati e non elimina mai file non correlati. Il registro e un lock esclusivo in scrittura si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verificare che il processo sia fermo prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includere la Console precompilata completa prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime sigillato per aggiungere asset mancanti: preparare un artefatto completo, verificarlo, quindi attivarlo tramite il flusso di lavoro [passaggio di consegne del backend](./backend-handoff.md) e riconciliare il container della Console con `omnitron webapp start`.

Solo le risposte con esito positivo degli asset vengono messe in cache: gli URL con hash del contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò impedisce che un file temporaneamente mancante mantenga un browser su una route fallita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. La Console confronta il proprio ID di build con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un ID di build diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verificare la connessione prima di dare per scontato che sia disponibile una nuova build.

Una route fallita lascia montati gli editor e i terminali aperti. Salvare la bozza e controllare eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti di Omni, utilizzare `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, creare il bundle e marcare un candidato. Per pubblicare da un checkout revisionato, eseguire il comando seguente, che compila nuovamente e aggiorna la directory `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conservare il checkout revisionato precedente, il lock e gli asset per un eventuale ripristino. Un aggiornamento della sola Console non riavvia il demone, le applicazioni né i worker degli esperimenti. L'aggiornamento del codice backend resta un'[operazione separata di manutenzione del demone](./daemon.md#updating-a-source-runtime).

La Console configura il motore di grafici utilizzato da Prism con i renderer a linee/aree e a barre, le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni. Gli altri consumer di Prism mantengono il motore predefinito. Aggiungere ulteriori import dei grafici in `src/charts.ts` della Console quando si introduce un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testare l'applicazione compilata in un browser dopo aver modificato le regole di chunking, non limitandosi al codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset delle schede già aperte, i conflitti di URL immutabili e la conservazione limitata. Eseguirla con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda attuale integra dalla copertura precedente all'esistenza delle ricevute durevoli. Espandere **Cronologia prima delle ricevute · copertura e lacune** per ogni intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati, l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile. Questo utilizza le stesse evidenze di `omnitron node check`; consultare la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato chiude una lacuna nota, la sezione espandibile mostra la relativa spiegazione, l'orario di verifica e una fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene azzerato da una lettura positiva della coda attuale.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione inizia con un massimo di 200 voci di log. Con un cursore, la coda in tempo reale esegue il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per polling e conserva fino a 2.000 righe nel browser. Una finestra piena viene segnalata esplicitamente: un picco può superare ciò che la coda mostra. Utilizzare un intervallo temporale storico e la paginazione per consultare il record completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di ingestione sano non significa che tutte le righe archiviate siano attualmente visibili sullo schermo.


### Release e distribuzioni attuali {#releases-and-current-deployments}

La vista **Stato della distribuzione** in Release e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia delle distribuzioni. Mostra il numero effettivo di applicazioni in esecuzione/configurate per ciascuno stack e la raggiungibilità dei nodi. L'ultima distribuzione registrata è datata e collegata separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack. Gli amministratori possono aprire **Release → Pulizia** per visualizzare l'anteprima della pulizia a livello di progetto o di intero sistema (proteggendo le selezioni degli stack attivi) e confermare l'eliminazione con il digest SHA-256 `review` revisionato dell'anteprima.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive un'osservazione del controllo del codice sorgente al momento della build, non una distribuzione locale. I processi che non attestano la propria release attuale mostrano **Release attuale non segnalata**. Le letture non riuscite e i nodi non raggiungibili restano sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia delle distribuzioni, con la copertura per nodo e motivazioni concrete per eventuali evidenze mancanti o in conflitto. **Ispeziona file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il risultato con timestamp separato dall'identità di avvio: i file installati modificati, le release di base ambigue e i backend dei nodi non supportati non diventano una release in esecuzione verificata. I punti di ingresso corrispondenti sono etichettati come controlli parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungere `--inspect-installed` per lo stesso confronto su disco su richiesta. Consultare [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa superficie operativa dal terminale
- [Riferimento ai servizi](./services-reference.md) — ogni RPC utilizzata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a componenti UI selezionati (la maggior parte dell'interfaccia utente utilizza MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC sottostante per browser su cui si basa il client netron di Prism
