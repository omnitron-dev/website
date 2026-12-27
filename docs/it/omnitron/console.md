---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione corretta, consulta insieme readiness e metriche e confronta una vista di Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Console web {#web-console}

Console aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e generazione. **Può servire traffico?** Esamina i
controlli di readiness dell'applicazione e la relativa osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per un controllo in sola lettura.

Questa guida fa riferimento alla [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot usano dati di esempio provenienti da una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di indicizzazione
   segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del processo.
   Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non è possibile datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per esaminare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il solo conteggio non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dal target
corrente, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome
tra un riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Lo stato del processo e la readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda dei log segue l'handle dell'applicazione locale. Può estendersi su più avvii. | Confronta gli orari con quelli dell'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per visualizzare i valori più recenti, medi e di picco. Un trattino indica l'assenza di campioni correnti. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Salva nei segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane escluso dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riepiloga l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul lato iniziale, con una
spaziatura aggiuntiva prima dei comandi ordinari. I footer delle schede mantengono questi comandi ordinari
raggruppati sul lato finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sola icona
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
poi i comandi distruttivi in fondo dietro un separatore. La navigazione da tastiera segue questo
ordine ed Escape riporta al relativo elemento attivatore. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente
dal cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Attiva il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce gestiscono schede e menu |
| Tabelle | Up/Down, Home/End, Page Up/Down | Sfoglia le righe; Enter apre, Space seleziona, Escape torna alla viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello sul relativo elenco file; passa tra A/B, anche su schermi stretti |
| File | Escape | Passa tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Up/Down, Space, Ctrl/Cmd+A | Estendi la selezione, seleziona/deseleziona un file, seleziona le voci caricate |
| File | Enter, Left/Right, Alt+Left/Right | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Delete | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Logs | Home | Vai ai log visualizzati più recenti |
| Topology | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra
sul relativo elenco file, proprio come selezionando una riga con il puntatore. Tab passa poi tra A e B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
torna all'elenco. Il clic su un campo di input o un selettore mantiene intenzionalmente il suo
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra di dialogo dell'editor scorre ciclicamente le schede, gli strumenti
e il documento di quella finestra, mai i controlli in background. Le altre scorciatoie e l'input di testo restano su quella superficie;
Console non intercetta i comandi digitati, il testo in composizione né gli eventi tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto in memoria ma nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette utilizza `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
proviene da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console devono usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti esistenti
di ricerca/aggiornamento possono esporre `data-console-command`; i workspace specializzati
registrano le azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener keydown globale. Mantieni il callback di ciascun comando
condiviso con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenza delle dipendenze nella topologia {#dependency-evidence-in-topology}

Topology combina lo stato misurato di processi/container con le relazioni configurate.
`OmnitronProject.getTopology` usa le stesse definizioni delle applicazioni, il resolver
dell'infrastruttura, la precedenza dell'ambiente e i riferimenti al vault dello stack usati dal builder di avvio.
La diagnostica in sola lettura utilizza metadati di bootstrap acquisiti e file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il sorgente dell'applicazione. I metadati
vengono preservati attraverso i passaggi tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza di runtime indipendente.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il relativo servizio e la porta pubblicata identificano esattamente un solo provider.
Gli indirizzi di loopback remoti restano sul proprio nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici dell'app
alle applicazioni che visualizza, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ogni relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni
degli stack remoti tra i vari progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti:
le connessioni arbitrarie create solo all'interno del codice dell'applicazione non vengono inferite e la configurazione
corrente può differire da un processo che non è ancora stato riavviato. Un container verde
conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce la stessa evidenza:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio ai collegamenti e si ridispongono su una sola colonna sugli schermi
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
| Code splitting | `React.lazy()` per pagina; xterm viene caricato con SSH; i componenti Prism usano sottopercorsi espliciti |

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
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i builtin di Node importati da Prism
:::

## Mappa delle route {#route-map}

La barra laterale e la palette dei comandi utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione include un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra il nome utente e il ruolo, le opzioni esplicite per il tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il demone verifica ogni lettura o azione quando la Console la richiama. Dopo l'accesso, è possibile aprire una risorsa tramite il suo workspace e il nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di risorsa non disponibile con un collegamento diretto alla prima pagina iniziale accessibile, senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di effettuare la navigazione.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accesso, Audit, Sistema e Impostazioni | `/projects`, `/nodes`, `/backups`, `/audit` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Release, Deployment, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applicazioni** del relativo progetto. Un deployment remoto apre lo stack che lo segnala. Un processo standalone appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e quello di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Seleziona un progetto e uno stack per visualizzarne le applicazioni, incluse quelle osservate su un nodo remoto. Nel workspace di sistema l'inventario copre i processi di questo demone. Il riepilogo conta le applicazioni online e gli stack in esecuzione e calcola il totale della CPU e della memoria residente segnalate per la selezione.

Leggi **Processo** e **Salute** insieme. Un'applicazione può essere online mentre il suo probe di integrità sta fallendo. **Salute sconosciuta** indica che il controller non dispone di alcuna osservazione. Gli errori confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**, Esc cancella il testo mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegato direttamente dal workspace di sistema. Con l'accesso appropriato, un nome locale apre quell'applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione delle risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e l'icona a freccia condividono un unico pulsante di attivazione. Gli utenti che usano la tastiera possono selezionarlo con Tab e attivarlo o disattivarlo con Invio o Spazio. La scala si adatta al valore più alto rilevato. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e mantiene le ultime letture disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra l'errore e propone **Riprova**. Il polling periodico si mette in pausa quando la scheda è nascosta.

### Elenco e dettaglio delle app {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica un deployment e il relativo stack, stato del processo, salute osservata, istanze, PID, uptime, CPU e memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello. **Metriche** carica la cronologia all'apertura. Gli operatori con i relativi permessi possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione o aggiornare le osservazioni. Ogni riga convalida il proprio handle applicativo qualificato e mantiene un lock sincrono in corso per singolo handle in modo che clic simultanei sullo stesso processo non possano duplicare i comandi mentre le altre righe restano reattive; gli errori rimangono circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, Console consiglia di verificare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certo. Le azioni remote sul ciclo di vita appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra lo stato di disponibilità, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato di salute della replica (segnalando `Check replication on N node(s)` quando un nodo riporta un livello di gravità o un ultimo errore anche in presenza di una coda attiva) e qualsiasi errore osservato o problema di preservazione (`Not ready`). **Runtime** elenca le applicazioni e l'infrastruttura insieme a un selettore **Dettagli del processo** che mantiene compresse le colonne di PID, uptime e singola istanza finché non vengono richieste. **Release e cronologia** carica le evidenze di avvio e gli esiti registrati in modo lazy all'apertura ed effettua il polling dello stato della release solo mentre è attiva. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore autorizzato a effettuare una modifica, questa scheda è denominata **Configurazione e azioni**. Avvio, deploy e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone **Riprendi app installate** agli operatori. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova verifica. Consulta [Riprendere le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella relativa pagina di dettaglio, apre un report di disponibilità su richiesta. È separato da Avvia: non effettua mai il provisioning dei servizi, non avvia le app, non esegue comandi di verifica della salute sui container e non applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati includono l'orario di osservazione, i singoli motivi e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito mantiene il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome di proprietà di un altro stack o una porta occupata rappresenta un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate rimangono non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, e poi ripetere la diagnostica. Questo rappresenta un permesso indipendente rispetto alla visualizzazione del report.

La prima implementazione verifica i prerequisiti Docker locali. Per gli stack remoti, convalida la configurazione e il posizionamento ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come evidenza per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari relative a RPC e servizi dell'host. Le credenziali del database, lo schema, le migrazioni e il corretto avvio dell'applicazione rimangono esclusi da questo controllo.

I rapporti per stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **deployment online / configurati**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, mentre sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il footer e la dashboard leggono stack e app dalla stessa risposta di inventario; eventuali risposte tardive non possono sovrascrivere i contatori di un altro workspace. Le osservazioni non riuscite mantengono i rispettivi conteggi con un indicatore di dato obsoleto. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi anziché presentare uno stato non osservato come attivo in tempo reale.

La scheda della release di uno stack locale etichetta la propria scelta persistente come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della candidata risultano mancanti o obsolete, un amministratore può selezionare **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i relativi processi correnti devono essere arrestati. Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa working tree…** compare sugli stack locali arrestati che consentono l'avvio dai sorgenti: avvia lo stack dalla sua directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, abilita **Mantieni infrastruttura** per arrestare solo le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma rimane disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un osservatore può ispezionare lo stesso inventario ma non può eseguire nessuno dei due arresti. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano il ripristino automatico delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato di salute corrente dell'applicazione e qualsiasi evidenza della release proveniente dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da soli non possono garantire che ogni processo in esecuzione abbia caricato quella release. Consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack) per la CLI e i limiti del recupero dei dati.

### Log {#logs}

Il visualizzatore globale include i log delle applicazioni locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** si rimuove quel filtro applicativo.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasmette sia l'applicazione sia il nodo del registro in `/logs?app=…&node=…`. Questo funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto di integrità di ciascuna applicazione e i singoli controlli, separatamente dallo stato del relativo processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e le tempistiche dei tentativi separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa invece di apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati di elementi verificati/ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e punta alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza non diventa mai una lettura fittizia di integrità o di assenza di perdite.

La modalità live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti utilizzano `queryLogs`. Entrambi applicano gli stessi filtri di nodo, applicazione, livello ed etichetta. La paginazione della cronologia congela entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se la cronologia si sposta sotto il cursore, Console invita ad aggiornare anziché saltare o duplicare le voci. La cancellazione dei filtri mantiene i parametri URL di progetto e stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata su schermi stretti e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca corrisponde al testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nelle viste live sia in quelle storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su classificazione come `--level warn` include anche i livelli di gravità superiori. Espandi una riga per ispezionarne il nodo sorgente e i metadati strutturati.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; l'opzione CLI `--grep` è un'espressione regolare.

### Metriche {#metrics}

**Metriche** utilizza i grafici Prism per la CPU e la memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket rappresentano rispettivamente medie di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali utilizzano il fuso orario locale del browser; i valori in byte utilizzano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nel workspace di sistema, le schede riepilogano i processi del controller. In un progetto, contano le applicazioni nei relativi stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le cronologie preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti dai deployment degli stack e dal registro dei nodi; un nome di applicazione corrispondente su un'altra macchina non viene incluso. I totali delle applicazioni sono l'impostazione predefinita; le linee dei processi figli sono attivabili su richiesta e non devono essere sommate ai totali del processo padre.

- Seleziona un chip di serie con il puntatore o la tastiera per nasconderlo o mostrarlo.
- **Dati** apre una tabella scorribile da tastiera con ultimo valore, media, picco, conteggio campioni e ora dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati diversi; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente estesa all'intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, automaticamente al massimo una volta al minuto.

Usa [Dashboard Builder](#dashboard-builder) in uno dei due workspace per comporre i pannelli. I suoi grafici di CPU e memoria utilizzano le stesse osservazioni conservate della pagina **Metriche** del progetto.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate, validazione del posizionamento, evidenza delle connessioni e accettazione verificata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni di runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi predisposti e il gateway dello stack selezionato. Gli archi rappresentano la proprietà/dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafico si apre a una scala leggibile (100% quando entra una scheda), anziché comprimere ogni deployment nella finestra. Le schede compatte Prism mostrano nome, stato e letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa rimangono nell'ispettore. I grafici delle dipendenze utilizzano corsie consumatore/fornitore con un chiaro canale di instradamento; su schermi stretti diventano una colonna singola. I grafici privi di evidenza delle dipendenze utilizzano una griglia compatta. L'ispettore Connessioni spiega l'evidenza di ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste a grafico e a elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Adatta grafico** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di lavoro per eseguire la panoramica, pizzica per zoomare oppure tieni premuto Ctrl/Command mentre scorri per zoomare. Quando l'area di lavoro ha il focus, i tasti freccia eseguono la panoramica, `+` e `-` regolano lo zoom, `0` adatta il grafico e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio riquadro di visualizzazione e appare quando l'area di lavoro dispone di spazio sufficiente, anche quando è aperto un ispettore.

Trascina una scheda per riposizionarla. Una scheda con focus si sposta con i tasti freccia. Tieni premuto Shift per spostarla più lontano. **Blocca posizioni dei nodi** previene spostamenti accidentali. I posizionamenti persistono tra polling e ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout adattivo. Cercare o selezionare un nodo lo porta nella vista a una scala leggibile. Lo spostamento di una scheda modifica solo la sua posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise utilizzano tracce separate. Le connessioni tra schede nella stessa colonna utilizzano lo spazio libero accanto a esse. Le aree di lavoro ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per visualizzare l'evidenza registrata. Se una scheda blocca un percorso, la sua relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafico sulle finestre ampie e un pannello modale sulle finestre strette. Le schede Prism offrono le viste disponibili per panoramica, connessioni, configurazione, metriche e log. La cronologia CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del riquadro. Le letture si aggiornano con il polling; la modifica dell'ambito cancella la selezione precedente. La capacità host sconosciuta non viene visualizzata come indicatore. I controlli locali del ciclo di vita seguono le autorizzazioni della Console; le applicazioni remote rimangono gestite tramite il relativo stack proprietario.

### Container {#containers}

`/containers` nel workspace di Omnitron mostra l'inventario Docker di questo controller, inclusi i container del piano di controllo e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle relative etichette di proprietà registrate. **Totale locale** conta le righe in tale ambito.

La selezione di uno stack remoto o cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina dei dettagli dello stack. Ogni riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, l'integrità e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria copertura ed eventuali motivi segnalati. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato di runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture fallite spiegano l'errore e offrono l'opzione Riprova. La pagina non tratta mai i metadati degli stack non disponibili come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori simultanei condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, integrità, porte pubblicate e ambito. **Non segnalato** non attesta l'integrità. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log mostrano l'avanzamento sul container interessato e impediscono azioni duplicate simultanee. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una disconnessione RPC indica che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non ripete mai la mutazione automaticamente. Se anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare ruoli e proprietà. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; spostaci il focus per ispezionarne il motivo.

### Deployment {#deployments}

Apri **Deployment** nel workspace di sistema per visualizzare i trasferimenti e gli avvii registrati tra i progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi sorgente, attore e release quando registrati. Non dimostra ciò che è attualmente in esecuzione. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e i cui stati di successo non attestavano un deployment di artefatti. Il relativo vecchio percorso di mutazione è disabilitato sia in RPC sia in Console; utilizza il flusso di lavoro release/stack per il deployment o per tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico. **Dettagli trasferimento** espone l'ID dell'operazione, l'ora di osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco espandibile separato. La pagina richiede solo le viste consentite all'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi in tutti i workspace.
Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per andare direttamente a **Avvisi attivi**
su `/alerts#firing`. Questo funziona anche da un workspace di progetto. Il
collegamento nella barra di stato richiede l'autorizzazione per leggere il riepilogo degli avvisi, gli avvisi attivi
e le regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima
lettura riuscita registra gli avvisi già in corso. Gli avvisi successivi di gravità pari o superiore
a quella selezionata in **Impostazioni** possono generare notifiche da qualsiasi pagina, inclusa una
scheda in background. La revoca dell'accesso o la disconnessione scarta le letture in sospeso. Una sessione appena
autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi in corso più recenti, con gravità,
messaggio e ora di attivazione. Un avviso confermato rimane nell'elenco
finché non si risolve. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione
indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa
regola richiedono ciascuna l'autorizzazione corrispondente.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Dalla versione 0.4.13, il workspace selezionato filtra le definizioni in base ai target correnti e le esecuzioni in base ai target salvati al momento dell'ammissione. Una definizione con target in più stack compare in ciascun workspace corrispondente. Una ricevuta legacy con un solo progetto compare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` — visualizzatore di tracce distribuite. Elenco delle tracce con filtri,
vista a cascata per singola traccia e mappa dei servizi. Supportato da
`OmnitronTraces`.

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ogni nodo:
- Stato, hostname, timestamp dell'ultima rilevazione.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da
  `getUptimeBar`).
- L'orario dell'ultimo health-check registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per singolo nodo: svuotamento (drain), rimozione, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziali SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le credenziali salvate. La sostituzione di una chiave cifrata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase salvata. La perdita dell'accesso al rilevamento delle chiavi svuota solo i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster e le operazioni del destinatario annunciate da quel backend. Le evidenze di partecipazione mancanti provenienti da un daemon precedente vengono mostrate come sconosciute.

In **Nodi → Aggiornamenti gestiti del backend**, un amministratore sceglie la build e
l'ordine dei server. **Prepara dal catalogo del controller** distribuisce a ciascun server un runtime sigillato
corrispondente. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della
qualificazione. Verifica il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere
**Applica piano revisionato**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e
dove si è interrotta l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura
dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La
pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Ciascuna scheda si carica
in modo indipendente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti
se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni
  non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi
  di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o
  ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate
  e l'ambito del corpo degli oggetti.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate,
  inclusi gli ID delle operazioni e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non
verificano la raggiungibilità della destinazione né attestano la prontezza per il ripristino. Usa
[`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` — elenco dei progetti registrati. Aggiunta / scansione / rimozione
dei progetti. Il selettore nell'intestazione elenca questi progetti.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni lettura identifica l'host segnalante, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna snapshot di sistema** per un'unica osservazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem ha ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot tramite la rete mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo precedente rifiuta la credenziale mesh, la pagina indica il nodo e l'autorizzazione da verificare. Un visualizzatore può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Carico della CPU, memoria allocata (committed), punto di mount più pieno e throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria di processo, la build segnalata e il carico espandibile per singolo core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i rispettivi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati il tasso aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer precedenti segnalano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Costruttore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** ti consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller o avvisi attivi. Imposta il titolo, la larghezza e il nome esatto facoltativo dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo, oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono in una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano i campioni conservati con i relativi timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Un'origine non disponibile o un'autorizzazione mancante viene mostrata sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra origine dati o finestra storica esegue una sola lettura. **Aggiorna** richiede un'ulteriore osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON con controllo di versione tra browser. Le importazioni convalidano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo storage rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e le autorizzazioni provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` — account corrente, cambio password, preferenze
di sistema.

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
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano l'accesso anonimo al trasporto. Gli ID di sessione rimangono credenziali bearer; il sign-out autenticato verifica inoltre la titolarità.

## RBAC nella UI {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste alcuna matrice di ruoli mantenuta in modo indipendente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` sia `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi concessione di lettura `OmnitronBackups`) |
| Controlli e finestre di dialogo di mutazione | Nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra le concessioni dei metodi dell'account corrente; i controlli degli account amministratore richiedono le proprie concessioni |
| Workspace SSH | Solo amministratori, con verifica della sessione attiva e della titolarità su ogni operazione |
| Impostazioni | Preferenze dell'account/sessione corrente e modifica della password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza l'accesso di autenticazione solo-guard di Prism. Una verifica mancante o non riuscita non concede nulla. Il daemon applica in modo indipendente ogni richiesta. Consulta [Accesso alla Console](./access.md) per i limiti e i punti di estensione.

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

La Console utilizza due trasporti per una sola API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/`. Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp si sottoscrive tramite un unico `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso.
La barra di stato mantiene una sottoscrizione per tutta la durata della Console autenticata,
incluso l'accesso diretto a Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono
la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** indica che l'autenticazione e la sottoscrizione agli eventi sono riuscite entrambe.
**Polling** indica che il push non è disponibile e che gli aggiornamenti sono forniti da un polling limitato.
Il rilascio dell'ultimo consumer reimposta immediatamente lo stato della connessione; una pagina
precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni revocate
chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il dev server di Vite
inoltra le richieste al daemon per suo conto (vedi `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket
Netron del daemon sulla porta `:9802`. Il daemon deve essere già in
esecuzione (`omnitron up`).

Il dev server è posizionato intenzionalmente sulla porta `9810`, al di fuori
dell'intervallo `9800`–`9803`. In precedenza richiedeva la porta `9802` — la porta
WebSocket del daemon — per cui non poteva avviarsi mentre il daemon con cui
deve comunicare era in esecuzione, e il suo stesso proxy `/ws` puntava a sé stesso.
Accedi con lo stesso account che utilizzi per la build di produzione — la
migrazione `001_initial_schema` crea al primo avvio del daemon un singolo utente
`admin` con password `admin`, e la password deve essere modificata tramite
Settings → Security prima dell'esposizione esterna. L'avvio della Console ripiega
su loopback finché queste credenziali iniziali restano in uso. Un master rifiuta la
registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non
conferma che la password iniziale non è più accettata; anche un controllo non
disponibile impedisce la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal daemon — `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve sulla porta `:9800` e agisce
da reverse proxy per `/netron/*` verso il listener HTTP del daemon (`:9801`)
e per `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la
validazione mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare i soli asset del browser non può attivarli. Pianifica il riavvio del daemon
tenendo conto dei carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI,
quindi sostituisci gli asset serviti. Mantieni disponibile il frontend precedente per
un eventuale rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e lo stato dei processi
figli, non solo il conteggio aggregato dei servizi online. Verifica che gli eseguibili
nativi esistano ancora, che il grafo delle dipendenze installate risolva l'istanza
Titan prevista e che i controlli immutabili del runtime abbiano esito positivo. I
processi a lunga esecuzione possono rimanere sani anche dopo che le loro dipendenze
su disco sono diventate incompatibili con un nuovo avvio.

Preserva il backend precedente, il frontend, la configurazione, uno snapshot coerente
del database, i lockfile e gli artefatti effettivi delle dipendenze. Una revisione
del codice sorgente o un manifesto di hash da soli non possono ricostruire un runtime
collegato in sviluppo non archiviato. Non sostituire il vecchio hash di integrità di
un esperimento per ammettere nuove dipendenze; registra una continuazione distinta e
conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`, confronta
ogni processo precedentemente in esecuzione con la baseline e controlla la salute delle
applicazioni oltre allo stato dei processi. Testa le viste admin, operator e viewer, la
revoca delle sessioni e una connessione SSH verificata in modo indipendente. Verifica
che le modifiche ai trust e gli eventi del ciclo di vita del terminale compaiano in
Audit. Rimuovi gli account di test temporanei e chiudi le shell di test dopo la verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Riporta se il container della console è in esecuzione / sano |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è ferma) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un unico
risultato strutturato e nessun testo descrittivo di avanzamento. Un'operazione
successiva fallita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente
arrestata. Usa `omnitron --json webapp status` per ispezionare lo stato osservato
del container; vedi [Output della CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del
workspace per tornare a un progetto. L'apertura di un link verso un altro progetto
ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante
Indietro del browser torna all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura
iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento
fallisce dopo un precedente successo, le pagine che mantengono l'ultima osservazione
la contrassegnano come obsoleta. Il rifiuto dell'accesso azzera le letture protette
nella vista interessata. Una risposta tardiva proveniente dalla vista precedente non
può ripopolarla. Controlla il workspace corrente e i permessi prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in modalità dev.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e
  lo store realtime condiviso `zustand` applica gli eventi ricevuti in push;
  nessun livello di cache TanStack/React Query.
- **WebSocket** per i subscriber di `OmnitronEvents` — un socket
  `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina in `src/pages/` e registra la sua rotta lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto al filtro dello stack in `src/routes/navigation.tsx`. La sidebar, la command palette e il route guard leggono la stessa definizione. Usa il builder condiviso per gli URL del workspace per i link alle risorse.
3. Leggi i dati tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati del progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di workspace e il ruolo con privilegi minimi che può utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Memorizzare segreti in `localStorage`.** Utilizza solo il token di
  autenticazione; per i segreti veri e propri, il posto giusto è
  `OmnitronSecrets` del daemon.
- **Usare il polling invece della sottoscrizione.** Quando `OmnitronEvents`
  emette già la modifica, usalo — risparmia al daemon molti round-trip RPC.
- **Aggirare `AuthGuard`.** Ogni rotta protetta deve trovarsi sotto il
  wrapper `<AuthGuard>`; controlli di autenticazione ad-hoc per singola
  pagina tendono a divergere.
- **Chiamare direttamente il daemon con `fetch`.** Usa i proxy dei servizi
  tipizzati da `src/netron/client.ts` — trasportano il token bearer e
  forniscono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) fornisce schede di terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricato in modo lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare i ruoli e revocare le sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme tramite commit; le query della directory degli account non restituiscono mai hash delle password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un singolo percorso breadcrumb per la posizione e la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I livelli padre del breadcrumb usano il routing client-side, quindi la navigazione tra le sezioni preserva gli workspace montati e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb padre rimandano agli inventari leggibili dall'operatore. Il pulsante Indietro del browser ripristina la pagina di provenienza con il workspace e il filtro originali.

La shell dell'applicazione occupa la viewport disponibile. Intestazione, navigazione e barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nell'area principale. I riquadri SSH e il canvas della topologia gestiscono il proprio scorrimento interno. Su schermi stretti la barra di stato nasconde progressivamente i dettagli secondari, mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori per lo sfondo, il testo, il cursore e la selezione del terminale.


### Feedback delle operazioni {#feedback-for-operations}

Le attività avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza aggiornamenti vocali ogni secondo; le preferenze per la riduzione del movimento vengono rispettate.

La connessione e chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e ruoli, le importazioni di stack, le letture, i piani e le modifiche della topologia, il salvataggio delle definizioni di automazione, la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori restano nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte e file fornito dal daemon; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che avvia l'azione; evita banner e finestre di dialogo duplicati. Il completamento sconosciuto è uno stato distinto, mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non costituiscono una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. Nell'RPC HTTP, errori numerici stabili distinguono accesso negato (403), identità persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto di automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e il contesto allineato separato da divisori sottili. I messaggi multiriga mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno della viewport. Su finestre strette, il messaggio si sposta sotto l'orario, l'applicazione e il livello, e i campi dei metadati vengono impilati.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e restituisce il focus al controllo di espansione. I campi applicativi, i tempi di evento e di acquisizione, lo stream sorgente, la traccia e le etichette restano leggibili senza aprire una scheda JSON. **Evento raw** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e, in caso di errore degli appunti, lo segnala offrendo un fallback con testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Sposta il focus su un'area della tabella con nome per scorrere da tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane esterna alle righe scorrevoli e si riorganizza quando il suo contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile invece di comprimere le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i vari progetti; il selettore del workspace non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (un'azione propria del daemon), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa memorizzata resta disponibile nei dettagli; un badge non inventa un nome utente né fonde principal distinti.

**Carica meno recenti** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina i timestamp identici per ID e confronta i timestamp all'interno di PostgreSQL, così la minore precisione dei timestamp in JavaScript non può saltare alcun record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede un aggiornamento; una cronologia non disponibile non viene rappresentata come un registro vuoto e integro. I dettagli strutturati hanno limiti di dimensione e le credenziali vengono oscurate sia in scrittura sia in lettura, inclusi gli array annidati provenienti da record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

La sezione Accesso utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito in caso di nessuna corrispondenza. I permessi continuano a provenire dal daemon; la riorganizzazione visiva non modifica le policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono le viewport piccole usando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie di campi dei moduli si impilano su finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera all'elemento che le ha attivate quando vengono chiuse. Apri una finestra di dialogo di conferma per esaminare un'operazione; la sola apertura di un menu o di un modulo non la esegue.

La selezione del workspace utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi del menu hanno una spaziatura simmetrica attorno ai divisori e il menu scorre nella viewport come un'unica area navigabile da tastiera. I tasti freccia spostano la selezione tra le voci; Home/Fine raggiungono le estremità. **Aggiungi progetto** apre il modulo di registrazione esistente ed è disponibile solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli collocati in `webapp/src` utilizzando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori usano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione e verificare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nel workspace selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nel workspace di sistema un'intervista può consigliare uno starter di progetto. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Provare Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o di ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato di watch dei classici file watcher.

Le letture delle definizioni, le build iniziali e le ricompilazioni in modalità watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto all'entry sorgente. Non dipendono dalla directory di lavoro del processo controller. Il codice sorgente dei pacchetti del workspace viene compilato secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) offre due posizioni nodo indipendenti a schede, modifica di testo con controllo di versione e copie durevoli tra nodi. Le schede Prism e le viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli tramite un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può limitare le radici, renderle di sola lettura o disabilitare l'accesso. Selezionando una directory vengono esposte modalità esplicite per file di archivio e per impacchettamento e ripristino, con rilevamento dei formati sui nodi scelti. L'avanzamento del trasferimento distingue snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

La Console e la CLI condividono i contratti di rete esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, lo stato di salute dei nodi, l'avanzamento dei rollout e l'avanzamento delle build di release sono dichiarati nello strato DTO comune; le implementazioni del daemon consumano le stesse definizioni. Gli export dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni di daemon, database o servizi, e un test di regressione sul grafo di compilazione impone tale confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il typecheck
e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build`
usa lo stesso percorso. Non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito in modo atomico,
mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte.
Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni;
la pulizia rimuove soltanto i file registrati nel proprio registro di pubblicazione i cui byte
sono invariati. Non elimina mai file non correlati. Il registro e un lock esclusivo in scrittura
si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock
con il proprio PID per l'ispezione; verifica che il processo si sia arrestato prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di
`webapp/dist/index.html`. Includi la Console precompilata completa prima del congelamento;
un pacchetto intenzionalmente headless omette completamente `webapp`. Non modificare mai un runtime
sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi
attivalo tramite il flusso di [passaggio di consegne del backend](./backend-handoff.md) e
riconcilia il container della Console con `omnitron webapp start`.

Solo le risposte valide degli asset vengono memorizzate nella cache: gli URL con hash del contenuto sono immutabili;
gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi
i chunk mancanti (404), usano `Cache-Control: no-store`. Questo impedisce che un file
temporaneamente mancante trattenga il browser su una route in errore dopo il ripristino. I browser
che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. La Console confronta il proprio ID di build con la
versione in `/console-version.json` tramite il
[monitor di aggiornamento di Prism](../frontend/prism/components.md#update-notices).
Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un ID di build diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verifica la
  connessione prima di dare per scontato che sia disponibile una nuova build.

Una route in errore lascia montati gli editor e i terminali aperti. Salva la bozza
e controlla eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione
contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console
non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, usa `pnpm exec xec build-console --out-dir`
con una nuova destinazione per verificare, impacchettare e marcare una build candidata. Per pubblicare
da un checkout revisionato, esegui il comando seguente. Ricompila nuovamente
e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il precedente checkout revisionato, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia
il demone, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane
un'[operazione separata di manutenzione del demone](./daemon.md#updating-a-source-runtime).

La Console configura il motore grafico utilizzato da Prism con i renderer a linee/area e a barre,
le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni.
Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungi ulteriori importazioni di grafici
in `src/charts.ts` della Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion
preservano l'ordine di inizializzazione dei sorgenti; testa l'app compilata in un browser dopo
aver modificato le regole di chunking, senza affidarti solo al codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset
di schede aperte esistenti, i conflitti su URL immutabili e la conservazione limitata. Eseguila con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura precedente
all'esistenza delle ricevute durevoli. Espandi **Cronologia precedente alle ricevute · copertura e lacune**
per ciascun intervallo sorgente verificato, righe controllate/attese, record esistenti e ripristinati,
orario di verifica, precisione conservata e cronologia precedente non disponibile.
Questo utilizza le stesse evidenze di `omnitron node check`; consulta la
[procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione,
l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile;
nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, la
coda live esegue il polling a intervalli di due secondi con una finestra limitata fino a 50
eventi corrispondenti per poll e conserva fino a 2.000 righe nel browser. Una finestra
piena viene segnalata esplicitamente: un picco può superare ciò che la coda visualizza. Usa un
intervallo temporale storico e la paginazione per ottenere il record completo conservato nel database,
inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal
e di conferma del database descrivono l'archiviazione durevole indipendentemente da
questa visualizzazione limitata. Un indicatore di acquisizione integro non garantisce che ogni
riga archiviata sia attualmente visibile sullo schermo.


### Release e deployment correnti {#releases-and-current-deployments}

La vista **Stato del deployment** in Release e nei dettagli dello stack combina l'inventario
esistente del progetto con la cronologia dei deployment. Mostra per ciascuno stack il conteggio
effettivo delle applicazioni in esecuzione/configurate e la raggiungibilità dei nodi. L'ultimo deployment
registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller
utilizza il filtro progetto selezionato. Compilare un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive
un'osservazione sul controllo di versione rilevata in fase di build, non un deployment locale. I processi che
non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture
fallite e i nodi non raggiungibili rimangono sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store
condiviso del workspace; il cambio di progetto scarta le risposte tardive del vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con copertura
per singolo nodo e motivazioni concrete per evidenze mancanti o contrastanti. **Ispeziona
i file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati.
L'azione mostra l'avanzamento e mantiene il risultato con timestamp separato dall'identità di
avvio: file installati modificati, release di base ambigue e backend di nodo non supportati
non diventano una release in esecuzione verificata. Gli entry point corrispondenti vengono
etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso read model; aggiungi
`--inspect-installed` per lo stesso confronto su disco on-demand. Consulta
[Release e verifica](./releases.md#understand-what-is-built-and-what-is-running)
per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia operatore da terminale
- [Riferimento ai servizi](./services-reference.md) — tutte le RPC
  consumate dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC
  `@omnitron-dev/prism/netron` usato dalla webapp, oltre a
  componenti UI selezionati (la maggior parte dell'interfaccia utilizza MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC
  browser sottostante su cui si basa il client netron di Prism
