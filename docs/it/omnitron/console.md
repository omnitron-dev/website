---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Trova l'applicazione giusta, leggi insieme stato di prontezza e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Console web {#web-console}

La Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e la sua generazione. **Può servire traffico?** Ispeziona i
controlli di prontezza (readiness) dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando la
Console è in esecuzione, apri l'URL indicato in quel report e accedi. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando di stato per una verifica in sola lettura.

Questa guida fa riferimento alla [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot usano dati di esempio di una build di anteprima della Console.
Confronta stack, stato di prontezza e metriche. Seleziona un'immagine per aprirla a dimensioni reali.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque risultano superati. La coda di
   indicizzazione segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Da quel solo totale non è possibile datare gli errori.
4. Usa **View logs** nella panoramica dell'applicazione per esaminare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di considerare un riavvio. Il solo conteggio non permette di capire
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dalla tua destinazione
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome
tra un riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e stato di prontezza sono separati. Un report proveniente da una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda dei log segue l'handle locale dell'applicazione e può comprendere più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per eseguire un singolo recupero. |
| **Metrics** | L'aggregato si riferisce all'handle locale. Lo storico di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recente, medio e di picco. Un trattino indica l'assenza di un campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai preferiti l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca resta escluso dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, le sue applicazioni e i suoi deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Per esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla vista **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento della pagina identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, per esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta la destinazione iniziale del deployment.

Il badge del workspace conta gli stack del progetto. Il piè di pagina riassume l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe collocano la rimozione sul bordo iniziale, con uno
spazio extra prima dei comandi ordinari. I piè di pagina delle schede mantengono insieme tali
comandi ordinari sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli
con sola icona identificano la propria azione e risorsa per le tecnologie assistive.

I menu overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
poi i comandi distruttivi in fondo dopo un separatore. La navigazione da tastiera segue questo
ordine ed Escape riporta al relativo elemento di attivazione. Le finestre di conferma mantengono
Annulla prima della conferma distruttiva esplicita. Riordinare i controlli non rimuove mai
i controlli dei ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

La Console usa tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile contrassegna il controllo attivo; la selezione dei file è indipendente
dal cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli dei permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Porta il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Su/Giù, Home/End, Pag Su/Giù | Sfoglia le righe; Invio apre, Spazio seleziona, Escape riporta al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello dal suo elenco file; commuta tra A e B, anche sugli schermi stretti |
| File | Escape | Passa tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai ai log visualizzati più recenti |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrare in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico porta
il focus sul suo elenco file, esattamente come selezionare una riga con il puntatore. Tab poi commuta tra A e B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Fare clic su un campo di input o un selettore ne preserva intenzionalmente il
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Consente inoltre di uscire dall'input SSH; in una finestra editor scorre schede, strumenti
e documento della finestra stessa, mai i controlli in background. Le altre scorciatoie e l'input testuale restano in carico a quella superficie;
la Console non intercetta i comandi digitati, il testo in fase di composizione o gli eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette utilizza `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
deriva da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni della Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti esistenti di
ricerca e aggiornamento possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale keydown. Mantieni la callback di ciascun comando
condivisa con il relativo controllo da puntatore e riverifica i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, lo stesso resolver
dell'infrastruttura, la stessa precedenza delle variabili d'ambiente e gli stessi riferimenti al vault
dello stack impiegati dal builder di avvio.
La diagnostica in sola lettura usa i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai il bootstrap delle applicazioni né compila il codice sorgente delle applicazioni. I metadati
vengono preservati attraverso i passaggi di consegna tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file e ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae gli endpoint di database, Redis, S3 e dei servizi dichiarati, oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esistono evidenze runtime indipendenti.
Un endpoint loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi loopback remoti rimangono sul proprio nodo fisico; le corrispondenze ambigue restano
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici delle app alle
applicazioni visualizzate, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina applicazioni e container di questo daemon con le osservazioni
degli stack remoti tra i vari progetti; un workspace di progetto restringe tale inventario. Non si tratta di un tracciamento di pacchetti: le
connessioni arbitrarie create solo all'interno del codice applicativo non vengono dedotte e la
configurazione attuale può differire da un processo che non è ancora stato riavviato. Un container
verde conferma lo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio ai collegamenti e si ridispongono su una sola colonna sugli
schermi stretti. La selezione di un nodo mette in evidenza le sue connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come un progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente chiamata per caso `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | `Chart` / `useChart` di Prism (ApexCharts caricato in modalità lazy) |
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
  - `main.tsx` — punto di ingresso
  - `app.tsx` — radice <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni della Console caricate in modalità lazy
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli built-in di Node inclusi da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la command palette utilizzano le stesse destinazioni e gli stessi permessi. Il demone verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, apri una risorsa tramite il suo workspace e il suo nome pubblico.

| Ambito | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema e Impostazioni | `/projects`, `/nodes`, `/audit` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Release, Deployment, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applicazioni** del relativo progetto. Un deployment remoto apre lo stack che lo segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla sezione **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e quello di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Scegli un progetto e uno stack per visualizzarne le applicazioni, comprese quelle osservate su un
nodo remoto. Nel workspace di sistema l'inventario include i processi di questo demone.
Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la
memoria residente segnalate per la selezione.

Leggi insieme **Processo** e **Stato di salute**. Un'applicazione può risultare online mentre il suo
controllo di salute fallisce. **Stato di salute sconosciuto** indica che il controller non dispone di alcuna osservazione.
Gli errori confermati e le applicazioni degradate compaiono per primi. **Richiede attenzione**
filtra mostrando solo tali righe. La tabella completa include anche uptime e riavvii. Con
l'accesso appropriato, un nome locale apre l'applicazione corrispondente e un nome remoto apre lo
stack che l'ha segnalata.

Espandi **Distribuzione delle risorse** per confrontare le sei misurazioni più alte di CPU o memoria
nella selezione. A partire da Console 0.4.13, il titolo e il chevron condividono un unico controllo. Gli utenti da tastiera possono selezionarlo con Tab e aprirlo o chiuderlo con Invio o Spazio. La scala segue la misurazione più alta. La CPU può superare il 100% quando
sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e mantiene le
ultime misurazioni disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra
l'errore e propone **Riprova**. Il polling periodico si sospende quando la scheda è nascosta.

### Elenco e dettaglio app {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica un deployment con il relativo stack, lo stato del processo, lo stato di salute osservato, le istanze, il PID, l'uptime, la CPU e la memoria. Cerca per nome di applicazione o stack, oppure filtra per stato del processo. Rimuovendo tali filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo e i controlli di salute. **Log** mostra le voci di log e i filtri di livello. **Metriche** carica la cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le osservazioni. Le azioni remote sul ciclo di vita appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni
online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra lo stato di prontezza, la copertura e gli
eventuali motivi di errore osservati. **Runtime** elenca insieme applicazioni e infrastruttura.
**Release e cronologia** carica le evidenze di avvio e gli esiti registrati
all'apertura. **Configurazione** mostra la dichiarazione e la policy infrastrutturale.
Per un operatore abilitato a una modifica consentita, questa scheda si chiama **Configurazione e azioni**.
Avvio, deployment e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone **Riprendi app installate** agli operatori. La pagina di dettaglio mostra per ciascuna destinazione la ricevuta, le applicazioni confermate e l'eventuale motivo di errore. Dopo un ripristino parziale o una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova revisione. Consulta [Riprendi applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella relativa pagina di dettaglio, apre un report
di prontezza su richiesta. È un'operazione separata dall'avvio: non effettua il provisioning dei servizi, non avvia app,
non esegue comandi di salute dei container e non applica migrazioni. L'indicatore di avanzamento
compare immediatamente; i risultati riportano un orario di osservazione, i singoli motivi e le
azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito mantiene
il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e
**Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata;
un nome appartenente a un altro stack o una porta occupata sono bloccanti. Le immagini mancanti
richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano
l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente
delle app. Le dichiarazioni mancanti o modificate rimangono non verificate. Gli amministratori
possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente il codice fidato del progetto
in processi isolati, e quindi ripetere la diagnostica. Si tratta di un permesso indipendente
dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti,
valida configurazione e posizionamento ma lascia esplicitamente non verificati i prerequisiti
dell'host di destinazione; non usa mai l'installazione locale di Docker di questa workstation come evidenza per
un nodo remoto. Usa la diagnostica di Nodi e `omnitron infra inspect project/stack`
per le evidenze complementari relative a RPC e servizi dell'host. Credenziali del database,
schema, migrazioni e avvio riuscito dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **online /
deployment configurati**. Un progetto con uno stack remoto in esecuzione
e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli
stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`.
Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta di inventario;
le risposte tardive non possono sostituire i contatori di un altro workspace. Le osservazioni non riuscite
mantengono i propri conteggi con un indicatore di obsolescenza. Il menu del workspace mostra il totale degli
stack configurati per i progetti inattivi invece di presentare come in tempo reale uno stato non osservato.

La scheda della release di uno stack locale etichetta la propria scelta persistente come **Selezionata**. Apri **Distribuisci
release…** per verificare una release. **Prepara release** ne controlla i file prima di una
finestra di manutenzione. Se le dichiarazioni della candidata sono mancanti o obsolete, un
amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack.
La finestra di dialogo riverifica l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la
destinazione quando i suoi processi attuali devono essere arrestati.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa working tree…**
compare sugli stack locali arrestati che consentono l'avvio dai sorgenti. Avvia lo stack
dalla directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, abilita **Mantieni infrastruttura** per arrestare solo le
applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario
etichetta le risorse conservate come **Container mantenuti**. Con l'opzione disattivata,
**Arresta stack** rimuove i **Container da rimuovere** elencati dopo la chiusura delle applicazioni.
Cambiare modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma
resta disabilitata mentre la nuova revisione è in caricamento, incompleta o non supportata
dal controller. Un utente in sola lettura può ispezionare lo stesso inventario ma non può eseguire nessuno dei due
arresti. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato delle applicazioni
è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la
ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato di salute attuale dell'applicazione e le eventuali evidenze
sulla release fornite dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un
ID selezionato da soli non possono stabilire che ogni processo in esecuzione abbia caricato quella release.
Consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack) per i limiti della CLI e del recupero dei dati.

### Log {#logs}

Il visualizzatore globale include i log delle applicazioni locali e replicate. Seleziona un singolo handle
esatto dell'applicazione e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane
il log del demone; scegliendo **Tutte le app** si rimuove quel filtro dell'applicazione.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasferisce sia l'applicazione
sia il nodo del registro in `/logs?app=…&node=…`. Questo funziona per le applicazioni il cui
progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica
mostra il verdetto di salute e i singoli controlli di ogni applicazione, separatamente dallo
stato del processo: un processo online può comunque avere una coda di posta in stato anomalo.

La diagnostica segnala trasporto RPC, autenticazione, freschezza dell'heartbeat e tempistiche di nuovo tentativo separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati di elementi verificati e ripristinati; un journal di riconciliazione illeggibile resta un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale.
Ogni nodo aggiornato espone la propria osservazione sul relay: un controller può segnalare un aggregatore
di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla
replica durevole. Un endpoint mancante su un backend meno recente resta **non disponibile**,
così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso
contratto; l'assenza di dati non si trasforma mai in una lettura fittizia di stato sano o a perdita zero.

La modalità live interroga ciclicamente `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti usano
`queryLogs`. Entrambe applicano gli stessi filtri per nodo, applicazione, livello ed etichetta.
La ricerca per applicazione, nodo e messaggio resta visibile. **Filtri** espande etichette,
livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di
filtri avanzati attivi anche quando è compresso. Comprimere questo pannello non azzera la query.
Sugli schermi stretti i messaggi occupano una riga separata e si espandono con Invio, Spazio o
con un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità
seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nella vista live sia in quella storica. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI gerarchico come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo di origine e i metadati strutturati.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100`
per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono
inclusi in quel comando di base; l'opzione CLI `--grep` è un'espressione regolare.

### Metriche {#metrics}

**Metriche** utilizza i grafici Prism per CPU e memoria residente, con finestre da 5 minuti,
15 minuti e 1 ora. Gli intervalli di aggregazione sono medie rispettivamente su 10 secondi, 30 secondi e 1 minuto.
Le etichette temporali usano il fuso orario locale del browser; i valori in byte
usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nel workspace di sistema, le schede riassumono i processi del controller. In un progetto, conteggiano le applicazioni presenti negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. La cronologia preserva l'identità della metrica, dell'applicazione e del nodo che la segnala. Gli alias degli stack remoti vengono risolti a partire dai deployment degli stack e dal registro dei nodi; un'applicazione con lo stesso nome su un'altra macchina non viene inclusa. I totali per applicazione sono l'impostazione predefinita; le linee dei processi figli sono opzionali e non devono essere sommate ai totali del processo padre.

- Seleziona un chip di serie con il puntatore o da tastiera per nasconderlo o mostrarlo.
- **Dati** apre una tabella scorrevole da tastiera con ultimo valore, media, picco, numero di
  campioni e data e ora dell'ultimo campione. Media e picco si riferiscono agli intervalli restituiti, non agli
  estremi grezzi a livello di singolo evento.
- Gli intervalli mancanti interrompono la linea. Una finestra vuota e una query non riuscita hanno stati
  distinti; gli aggiornamenti non riusciti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale resta disponibile. Modificare
  l'ambito o la finestra temporale carica tale selezione una sola volta anche quando la modalità Live è in pausa.
- L'acquisizione dei log è esplicitamente globale per il demone. Il pannello opzionale **Archivio log** mostra
  i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata.
  La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, automaticamente al massimo una volta al minuto.

Usa il [Generatore di dashboard](#dashboard-builder) in uno dei due workspace per comporre i pannelli.
I suoi grafici di CPU e memoria utilizzano le stesse osservazioni conservate della pagina **Metriche** del progetto.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate,
convalida del posizionamento, evidenze delle connessioni e accettazione revisionata. I target accettati
sono separati dalla configurazione di deployment e di riavvio; le migrazioni di runtime non
vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le
macchine, le applicazioni, i servizi provisionati e il gateway dello stack selezionato.
Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete
osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafico si apre a una scala leggibile (100% quando una scheda entra nella vista), anziché
rimpicciolire ogni deployment per farlo stare nella finestra. Le schede Prism compatte mostrano nome,
stato e letture principali; elenchi dei processi, identificativi delle immagini e configurazione completa
restano nell'ispettore. I grafici delle dipendenze usano corsie consumer/provider con uno spazio libero dedicato all'instradamento;
sugli schermi stretti diventano una sola colonna. I grafici senza evidenze di dipendenza
usano una griglia compatta. L'ispettore Connessioni spiega le evidenze di ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste grafico ed elenco, zoom, blocco del posizionamento,
schermo intero e aggiornamento. **Adatta grafico** mostra ogni nodo. Fai clic sulla percentuale per
tornare a una scala leggibile. Trascina il canvas per spostare la vista, usa il gesto di zoom con due dita oppure tieni premuto
Ctrl/Command mentre scorri per ingrandire o ridurre. Quando il canvas ha il focus, i tasti freccia spostano la vista,
`+` e `-` modificano lo zoom, `0` adatta il grafico e `1` ripristina una vista leggibile.
La minimappa ha un margine interno attorno al proprio viewport e compare quando il canvas dispone di
spazio sufficiente, anche quando un ispettore è aperto.

Trascina una scheda per riposizionarla. Una scheda con il focus si sposta con i tasti freccia. Tieni premuto
Shift per spostarla di una distanza maggiore. **Blocca posizioni dei nodi** impedisce spostamenti accidentali.
I posizionamenti persistono tra un polling e l'altro e al ricaricamento della pagina in questo browser per il
progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il
layout reattivo. Cercare o selezionare un nodo lo porta nell'area visibile a una
scala leggibile. Spostare una scheda cambia soltanto la sua posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze
condivise usano binari separati. Le connessioni tra schede nella stessa colonna
sfruttano lo spazio libero al loro fianco. I canvas ampi dispongono i gruppi di deployment l'uno accanto
all'altro. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziare i suoi collegamenti immediati oppure scegli **Isola collegamenti**
per isolarli. Apri **Connessioni** per le evidenze registrate. Se una scheda
copre un percorso, la sua relazione resta disponibile in questo elenco.

Selezionando un nodo si apre un ispettore accanto al grafico sulle finestre ampie e un pannello modale
sulle finestre strette. Le schede Prism offrono, quando disponibili, panoramica, connessioni, configurazione, metriche
e log. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non
da campioni inventati all'apertura del pannello laterale. Le letture si aggiornano con il polling; cambiare
ambito cancella la selezione precedente. Una capacità host sconosciuta non viene rappresentata come un indicatore grafico.
I controlli locali del ciclo di vita seguono i permessi della Console; le applicazioni remote restano
gestite tramite il proprio stack di appartenenza.

### Container {#containers}

`/containers` nel workspace di Omnitron mostra l'inventario Docker di questo
controller, inclusi i container del control plane e quelli non assegnati. In un progetto,
**Tutti gli stack** mostra i container locali di proprietà di quel progetto e i link ai suoi
stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di
appartenenza registrate. **Totale locale** conteggia le righe presenti in tale ambito.

Selezionando uno stack remoto o cluster viene mostrata l'infrastruttura in sola lettura raggruppata per
nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile
mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di salute e la
configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria
copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare
le dichiarazioni il cui stato di runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni mancanti degli stack tramite lo store condiviso del progetto.
Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e offrono
Riprova. La pagina non considera mai i metadati non disponibili dello stack come prova dell'assenza di
stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono
una sola richiesta.

L'inventario mostra stato osservato, immagine, stato di salute, porte pubblicate e ambito.
**Non segnalato** non attesta lo stato di salute. Ispeziona i log da una riga. Avvio, arresto,
rimozione e caricamento dei log mostrano l'avanzamento sul container interessato e impediscono
azioni duplicate concorrenti. Dopo una richiesta sul ciclo di vita, la Console aggiorna
l'inventario osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa
indica che la conferma non è disponibile: l'operazione potrebbe essere già stata completata.
La Console mostra tale incertezza e non riesegue mai automaticamente la mutazione. Se
anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura
separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il rispettivo
motivo segnalato. Le azioni sul ciclo di vita rispettano comunque ruoli e titolarità. Un indicatore **Sola lettura**
spiega le restrizioni del cluster o della piattaforma; portaci il focus per ispezionarne il motivo.

### Deployment {#deployments}

Apri **Deployment** nel workspace di sistema per vedere trasferimenti e avvii registrati tra i vari progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per ciascuno stack, inclusi
origine, attore e release quando registrati. Non dimostra cosa sia in esecuzione in questo momento.
La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste
e stati di successo non attestavano il deployment di un artefatto. Il suo vecchio
percorso di mutazione è disabilitato sia nella RPC sia nella Console; utilizza il flusso di lavoro
release/stack per eseguire un deployment o tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni
importate. Ogni riga mostra nodo, app, ultima fase e messaggio diagnostico.
**Dettagli trasferimento** espone l'ID operazione, l'ora di osservazione e l'eventuale ID
release. Un'osservazione obsoleta o interrotta indica che il completamento non è noto.
I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco
espandibile separato. La pagina richiede soltanto le viste consentite all'utente attuale.
La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi di tutti i workspace.
Quando la barra di stato mostra un conteggio degli avvisi attivi, selezionalo per andare direttamente ad **Avvisi
attivi** su `/alerts#firing`. Questo funziona anche da un workspace di progetto. Il
link nella barra di stato richiede il permesso di lettura del riepilogo degli avvisi, degli avvisi attivi
e delle regole.

Le notifiche desktop e sonore utilizzano il permesso di lettura degli avvisi attivi. La prima
lettura riuscita registra ciò che è già attivo. Gli avvisi successivi con gravità pari o superiore
a quella selezionata in **Impostazioni** possono inviarti una notifica da qualsiasi pagina, inclusa una
scheda in background. La revoca dell'accesso o la disconnessione elimina le letture in sospeso. Una nuova
sessione autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi più recenti attualmente attivi, con la relativa
gravità, il messaggio e l'ora di attivazione. Un avviso preso in carico rimane nell'elenco
finché non si risolve. Se gli avvisi rientrano prima che tu apra il link, la sezione
indica che non ci sono avvisi attivi. Prendere in carico un avviso e modificarne la
regola richiedono ciascuno il permesso corrispondente.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Dalla versione 0.4.13, il workspace selezionato filtra le definizioni in base ai rispettivi target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione. Una definizione con target in più stack compare in ciascun workspace corrispondente. Una ricevuta legacy con il solo progetto compare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` — visualizzatore di tracce distribuite. Elenco delle tracce con filtri,
grafico a cascata della singola traccia, vista mappa dei servizi. Supportato da
`OmnitronTraces`.

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, hostname, timestamp dell'ultimo contatto.
- Barra di uptime (90 giorni di segmenti verde/giallo/rosso — supportata da
  `getUptimeBar`).
- L'ora dell'ultimo controllo di stato registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene le ultime evidenze e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota, rimuovi, modifica.
- **Diagnostica** segnala la partecipazione al cluster e le operazioni lato destinatario pubblicizzate da quel backend. Le evidenze di partecipazione mancanti provenienti da un demone meno recente vengono mostrate come sconosciute.

In **Nodi → Aggiornamenti dei backend gestiti**, un amministratore sceglie la build e
l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente
su ciascun server. La preparazione restituisce immediatamente un link e mostra l'avanzamento della
qualificazione. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere
**Applica il piano revisionato**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e
dove si è interrotta l'esecuzione. Consulta [handoff della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
per lo staging degli artefatti, i comandi CLI e il ripristino.

### Progetti {#projects}

`/projects` — elenco dei progetti registrati. Aggiunge / scansiona / rimuove
progetti. Il selettore nell'intestazione elenca questi progetti.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente letture remote. Il nodo selezionato e la scheda dei dettagli sono presenti nell'URL. Ogni lettura identifica l'host che ha inviato i dati, l'ora di raccolta e la durata. **Live** interroga lo stato ogni cinque secondi finché la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna istantanea di sistema** per una singola rilevazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato dell'hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato la propria istantanea tramite la mesh autenticata. Entrambi gli estremi devono supportare questa lettura. Se un nodo meno recente rifiuta la credenziale della mesh, la pagina indica il nodo e il permesso da verificare. Un utente con ruolo viewer può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Carico della CPU, memoria allocata (committed), punto di mount più pieno e throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria di processo, la build segnalata e il carico espandibile per singolo core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena sono disponibili campioni. I peer meno recenti segnalano il proprio ambito originale di campionamento di rete.

Un'istantanea parziale indica ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima rilevazione con un avviso. Il cambio di host azzera la lettura precedente. Un'istantanea più vecchia di 15 secondi viene contrassegnata come obsoleta. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. CLI e agenti possono ottenere la stessa istantanea con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard e quindi scegli **Modifica layout**. **Aggiungi pannello** consente di scegliere conteggi delle applicazioni e totali delle risorse, storico conservato di CPU o memoria, errori e riavvii, runtime del controller o avvisi attivi. Imposta il titolo, la larghezza e, facoltativamente, il nome esatto dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo, oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le rilevazioni esatte sottostanti. I grafici storici utilizzano i campioni conservati con i relativi timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Una sorgente non disponibile o un permesso mancante compare sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, selezionare un'altra sorgente dati o un'altra finestra storica esegue una singola lettura. **Aggiorna** richiede un'altra rilevazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON versionati tra browser. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se l'archivio rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene definizioni dei pannelli e filtri. Misurazioni e permessi provengono dalla Console ricevente.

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

Il token di accesso viene conservato in `sessionStorage` sotto la chiave
`omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout
lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione restano credenziali bearer; la disconnessione autenticata verifica inoltre la proprietà della sessione.

## RBAC nell'interfaccia utente {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Nel browser non esiste alcuna matrice dei ruoli gestita in modo indipendente.

| Area | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso |
| Controlli e finestre di modifica | Nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra i permessi sui metodi dell'account corrente; i controlli account per gli amministratori richiedono permessi dedicati |
| Area di lavoro SSH | Solo per amministratori, con verifiche attive della sessione e della proprietà su ogni operazione |
| Impostazioni | Preferenze correnti dell'account/sessione e cambio password |

`useAccess()` e `Can` consumano capacità `service.method` tipizzate; `AccessBoundary` utilizza la voce di autenticazione guard-only di Prism. Una verifica mancante o non riuscita non concede alcun permesso. Il daemon applica autonomamente i controlli su ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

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

La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usano il trasporto HTTP sotto `/netron/`. Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si iscrive tramite `OmnitronEvents`.

La webapp si iscrive tramite un singolo `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso.
La barra di stato mantiene una sottoscrizione attiva per l'intera sessione autenticata della Console,
incluso l'accesso diretto ad Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono
la stessa connessione; uscire da una pagina non disconnette la barra di stato.

**Live** indica che sia l'autenticazione sia la sottoscrizione agli eventi sono riuscite.
**Polling** indica che il push non è disponibile e gli aggiornamenti arrivano tramite polling limitato.
Il rilascio dell'ultimo consumer azzera immediatamente lo stato della connessione; una pagina connessa
in precedenza non può lasciare attivo un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
fa da proxy verso il daemon (vedi `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket Netron
del daemon su `:9802`. Il daemon deve essere già
in esecuzione (`omnitron up`).

Il server di sviluppo si trova intenzionalmente su `9810`, al di fuori dell'intervallo `9800`–`9803`.
In precedenza richiedeva `9802` — la porta WebSocket del daemon — quindi non
riusciva ad avviarsi mentre il daemon con cui deve comunicare era in esecuzione,
e il proprio proxy `/ws` puntava di nuovo su se stesso. Accedi con lo stesso account che usi con la
build di produzione: la migrazione `001_initial_schema` crea al primo avvio del daemon un singolo
utente `admin` con password `admin`, e tale password deve essere cambiata tramite
Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback
finché questa credenziale iniziale rimane in uso. Un master rifiuta la registrazione TCP/HTTP/WebSocket pubblica finché il controllo delle credenziali non conferma che la credenziale iniziale non è più accettata; anche un controllo non disponibile impedisce la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato finisce in `webapp/dist/`. **Non** viene servito
direttamente dal daemon: `omnitron webapp start` avvia un
container `omnitron-nginx` che monta `dist/`, lo serve su
`:9800` e funge da reverse proxy per `/netron/*` verso il listener HTTP
del daemon (`:9801`) e per `/ws` verso il relativo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione
mentre la Console sta servendo traffico, usa la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare gli asset del browser non è sufficiente ad attivarli. Pianifica il riavvio del daemon tenendo conto
dei workload supervisionati, verifica i nuovi servizi tramite CLI, quindi sostituisci gli
asset serviti. Mantieni disponibile il frontend precedente per il rollback.

Prima del riavvio, registra lo stato di ciascuna applicazione e quello dei processi figli,
non solo il conteggio aggregato dei servizi online. Controlla che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installato risolva l'istanza Titan prevista e che
i controlli di runtime immutabili abbiano esito positivo. I processi di lunga durata possono restare sani
anche dopo che le rispettive dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database,
i lockfile e gli artefatti effettivi delle dipendenze. Una revisione dei sorgenti o un
manifest di hash da soli non possono ricostruire un runtime collegato in sviluppo e non archiviato.
Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registra una continuazione distinta e conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e controlla la salute delle applicazioni
oltre allo stato dei processi. Verifica le viste admin, operator e viewer,
la revoca delle sessioni e una connessione SSH verificata in modo indipendente. Accertati che
le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account di
test temporanei e chiudi le shell di test al termine della verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici e il gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Ferma e rimuove il container nginx |
| `omnitron webapp status` | Indica se il container della Console è in esecuzione e sano |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è ferma) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo risultato strutturato e
senza testo di avanzamento. Un'operazione successiva non riuscita dopo un avvio completato viene segnalata come
`outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente fermata.
Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consulta [Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del workspace per riaprire un progetto. L'apertura di un link a un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro di stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore nella lettura
iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un
precedente esito positivo, le pagine che conservano l'ultima rilevazione la contrassegnano come obsoleta.
Un accesso negato cancella le letture protette nella vista interessata. Una risposta tardiva
proveniente dalla vista precedente non può ripopolarla. Verifica il workspace corrente
e i permessi prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina usa `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e
  lo store realtime `zustand` condiviso applica gli eventi ricevuti via push; nessun
  livello di cache TanStack/React Query.
- **WebSocket** per i subscriber di `OmnitronEvents` — un solo
  socket `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina in `src/pages/` e registra la relativa rotta lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto al filtro per stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e la route guard leggono la stessa definizione. Usa il builder condiviso per gli URL del workspace per i collegamenti alle risorse.
3. Esegui le letture tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati di progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, il cambio di workspace e il ruolo con i privilegi minimi abilitato a usare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Conserva solo il token di autenticazione; per i segreti veri e propri, il posto corretto è `OmnitronSecrets` del demone.
- **Usare il polling invece delle sottoscrizioni.** Quando `OmnitronEvents` emette già la modifica, usalo: risparmia al demone numerosi roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni rotta protetta deve trovarsi all'interno del wrapper `<AuthGuard>`; i controlli di autenticazione ad hoc nelle singole pagine finiscono per divergere.
- **Chiamare direttamente il demone con `fetch`.** Usa i proxy tipizzati dei servizi esportati da `src/netron/client.ts`: trasmettono il token bearer e forniscono tipi end-to-end derivati dai DTO del demone.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

Il [workspace SSH](./terminal.md) offre schede terminale indipendenti, vista divisa, ricerca, revisione del testo incollato e un ciclo di vita condiviso tra CLI e backend tramite Xec. Viene caricato in modalità lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra a ogni ruolo umano la policy del demone in esecuzione. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono consolidate insieme in un unico commit; le query sulla directory degli account non restituiscono mai gli hash delle password né i segreti di secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per indicare la posizione e navigare. Un'intestazione di primo livello nascosta e il titolo della scheda del browser conservano il nome della pagina a fini di accessibilità. I livelli padre del breadcrumb usano il routing lato client, quindi la navigazione tra sezioni mantiene montati i workspace e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni nel contenuto continuano a identificare card e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I livelli padre del breadcrumb rimandano agli inventari leggibili dall'operatore. Il pulsante Indietro del browser ripristina la pagina di provenienza con il workspace e il filtro originali.

La shell dell'applicazione occupa l'intero viewport disponibile. Intestazione, navigazione e barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e il canvas della topologia gestiscono in autonomia il proprio scorrimento interno. Su schermi stretti la barra di stato nasconde progressivamente i dettagli secondari mantenendo visibili lo stato della connessione e quello dell'applicazione. I token del tema Prism definiscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui vengono attivate. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto rilevante e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che si è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza un annuncio vocale ogni secondo; le preferenze di riduzione del movimento vengono rispettate.

Questo meccanismo di feedback è utilizzato per connessione/chiusura SSH, apertura e salvataggio dei file, controlli di trasferimento, modifiche ad account e ruoli, importazioni di stack, letture/piani/modifiche della topologia, salvataggi delle definizioni di automazione, pulizia delle release e aggiornamento manuale dei nodi. Gli errori restano nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere presentato come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti conservano l'avanzamento in byte/file riportato dal demone; un caricamento in attesa di pubblicazione non implica il completamento solo perché tutti i byte sono stati trasmessi.

Il contratto di progettazione per ogni nuova azione è sempre lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore con indicazioni operative e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che ha avviato l'azione ed evita banner e finestre di dialogo duplicati. Un esito di completamento sconosciuto è uno stato distinto: non è mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci accessibili dello stato fanno parte dell'azione stessa, non sono una modalità di interazione separata.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono accesso negato (403), identità persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto di automazione.

### Leggere un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile indicatore cromatico per il livello e un contesto allineato separato da divisori fini. I messaggi multilinea mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Nelle finestre strette il messaggio si sposta sotto l'orario, l'applicazione e il livello, e i campi dei metadati si dispongono in verticale.

**Invio** o **Spazio** sulla riga la espandono. **Esc** comprime l'evento e restituisce il focus al controllo di espansione. I campi dell'applicazione, gli orari dell'evento e di acquisizione, lo stream sorgente, la traccia e le etichette restano leggibili senza dover aprire una card JSON. **Evento grezzo** espone il record originale completo, inclusa la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia tale record e, in caso di errore degli appunti, mostra un testo selezionabile come alternativa.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi `Table` e `AdminDataTable` di Prism confinano lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su una regione tabella con nome per scorrere tramite tastiera; le righe dotate di `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane all'esterno delle righe scorrevoli e si ridispone quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile invece di comprimere le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del piano di controllo trasversali ai progetti; il selettore del workspace non ne restringe l'ambito. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer dei campi usato nei log delle applicazioni. Esc comprime i dettagli. Gli identificativi lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (l'azione del demone stesso), **Servizio** (un altro principal del piano di controllo) e **Utente** (un account della Console). L'identità completa memorizzata rimane disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Carica precedenti** congela la pagina visibile e prosegue dall'ID dell'ultima voce. Il server ordina i casi di parità nei timestamp per ID e confronta i timestamp direttamente in PostgreSQL, così la minore precisione dei timestamp di JavaScript non può saltare alcun record. **Riprendi** o **Aggiorna** riportano alla pagina più recente. Un cursore eliminato richiede un aggiornamento; una cronologia non disponibile non viene presentata come un registro vuoto e integro. I dettagli strutturati hanno dimensioni limitate e le credenziali vengono oscurate sia in scrittura sia in lettura, inclusi gli array annidati provenienti da record meno recenti. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state salvate.

Accesso utilizza un menu compatto per le azioni sugli account, un riferimento dei ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito di nessuna corrispondenza. I permessi continuano a provenire dal demone; la riorganizzazione visiva non modifica la policy.

I form e i menu ereditano gli override MUI di Prism. Le finestre di dialogo occupano l'intero viewport ridotto usando `100dvh`; il contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie di campi dei form si dispongono in verticale sulle finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera al controllo che le ha attivate quando vengono chiuse. Apri una finestra di dialogo di conferma per esaminare un'operazione; la sola apertura di un menu o di un form non la esegue.

La selezione del workspace utilizza lo stesso menu MUI e le stesse spaziature di Prism usati per le azioni di riga, i controlli Select e i menu contestuali. I gruppi di menu hanno spaziature simmetriche rispetto ai divisori e il menu scorre all'interno del viewport come un'unica regione da tastiera. I tasti freccia spostano la selezione tra le voci; Inizio/Fine raggiungono le estremità. **Aggiungi progetto** apre il form di registrazione esistente ed è proposto solo in presenza del permesso `OmnitronProject.addProject`; l'apertura del form non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli co-locati in `webapp/src` utilizzando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori usano **Pipeline** per modificare le dipendenze dei task, selezionare le destinazioni di esecuzione e verificare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flussi** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nel workspace selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** connette un operatore a un team tramite connettori locali basati su abbonamento. Nel workspace di sistema un'intervista può consigliare uno starter di progetto. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore esamina la proposta. La creazione dei file e il deployment seguono i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal demone, inclusa un'eventuale configurazione selezionata da un progetto registrato. Non va a cercare una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato del watch dei classici file watcher.

Le letture delle definizioni, le build iniziali e le rebuild in modalità watch risolvono le etichette sorgente e la diagnostica del compilatore rispetto all'entry point sorgente. Non dipendono dalla directory di lavoro del processo controller. Il sorgente dei pacchetti del workspace viene compilato con la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) offre due posizioni indipendenti a schede sui nodi, modifica del testo con controllo di versione e copie durevoli tra nodi. Le schede e i viewport delle tabelle di Prism condividono la shell della Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'export predefinito è `/`, limitato dall'autorizzazione da amministratore e dall'account del sistema operativo del demone; la configurazione del nodo può restringere le directory radice, renderle di sola lettura o disabilitarne l'accesso. Selezionando una singola directory diventano disponibili le modalità esplicite di file di archivio e di impacchettamento e ripristino, con i formati rilevati sui nodi scelti. L'avanzamento del trasferimento distingue snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; eventuali errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

La Console e la CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, lo stato di salute dei nodi, l'avanzamento dei rollout e l'avanzamento delle build delle release sono dichiarati nel livello DTO comune; le implementazioni del demone utilizzano le stesse definizioni. Le esportazioni esistenti dei tipi di servizio restano disponibili per compatibilità. Il typechecking della Console non carica le implementazioni del demone, del database o dei servizi, e un test di regressione sul grafo del compilatore impone questo confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il controllo dei tipi e
genera la build in una directory temporanea prima della pubblicazione. `omnitron webapp build`
segue lo stesso percorso. Non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima della sostituzione atomica del nuovo HTML, mentre la
directory montata rimane invariata. Gli URL esistenti non possono modificare i propri byte.
Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni;
la pulizia rimuove solo i file registrati nel suo registro di pubblicazione i cui byte non sono
stati modificati. Non elimina mai file non correlati. Il registro e un lock esclusivo di
scrittura si trovano accanto a `dist`, all'esterno della web root. Un publisher terminato forzatamente lascia un lock
con il proprio PID per l'ispezione; verifica che il processo sia fermo prima di rimuoverlo.

Il freezer del runtime rifiuta un pacchetto che contiene una directory `webapp` priva di
`webapp/dist/index.html`. Includi la Console precompilata completa prima del congelamento;
un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime
sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, quindi
attivalo tramite il flusso di lavoro di [handoff del backend](./backend-handoff.md) e
riconcilia il container della Console con `omnitron webapp start`.

Solo le risposte degli asset andate a buon fine vengono memorizzate nella cache: gli URL con hash del contenuto sono immutabili;
gli asset privi di hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi
i chunk mancanti (404), usano `Cache-Control: no-store`. Questo impedisce che un file temporaneamente
mancante mantenga il browser bloccato su una route non riuscita dopo il ripristino. I browser
che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. La Console confronta il proprio ID di build con la
versione in `/console-version.json` tramite il
[monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices).
Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha restituito un ID di build diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verifica la
  connessione prima di dare per scontato che sia disponibile una nuova build.

Una route non riuscita lascia montati gli editor e i terminali aperti. Salva la bozza
e verifica eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione
contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console
non aggiorna automaticamente la pagina né ripete i comandi.

Dalla root dei sorgenti di Omni, usa `pnpm exec xec build-console --out-dir`
con una nuova destinazione per verificare, creare il bundle e contrassegnare una candidata. Per pubblicare
da un checkout revisionato, esegui il comando seguente. Esegue nuovamente la build
e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il checkout revisionato precedente, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia il
daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice del backend resta
un'[operazione separata di manutenzione del daemon](./daemon.md#updating-a-source-runtime).

La Console configura il motore di grafici utilizzato da Prism con i renderer a linee/aree e a barre,
le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni.
Gli altri consumer di Prism mantengono il motore predefinito. Aggiungi ulteriori importazioni dei grafici in
`src/charts.ts` della Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion
mantengono l'ordine di inizializzazione dei sorgenti; testa l'app compilata in un browser dopo
aver modificato le regole di chunking, non solo al codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset esistenti
per le schede aperte, i conflitti su URL immutabili e la conservazione limitata. Eseguila con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica del nodo {#historical-coverage-in-node-diagnostics}

La lettura della replica distingue una coda corrente integra dalla copertura antecedente
all'esistenza delle ricevute durevoli. Espandi **Cronologia prima delle ricevute · copertura e lacune**
per visualizzare ogni intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati,
l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile.
Questa vista utilizza le stesse evidenze di `omnitron node check`; consulta la
[procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile ne mostra la spiegazione,
l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile;
nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, la
coda in tempo reale effettua il polling a intervalli di due secondi con una finestra limitata fino a 50
eventi corrispondenti per ciclo di polling e conserva fino a 2.000 righe nel browser. Una finestra
satura viene segnalata esplicitamente: un picco può superare quanto visualizzato nella coda. Usa un
intervallo temporale storico e la paginazione per accedere al record completo conservato nel database,
inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal
e di conferma del database descrivono l'archiviazione durevole indipendentemente da
questa visualizzazione limitata. Un indicatore di acquisizione integro non garantisce che ogni
riga archiviata sia attualmente visibile a schermo.


### Release e deployment correnti {#releases-and-current-deployments}

La vista **Stato del deployment** in Release e nei dettagli dello stack combina l'inventario
esistente del progetto con la cronologia dei deployment. Mostra per ogni stack il conteggio effettivo
delle applicazioni in esecuzione/configurate e la raggiungibilità del nodo. L'ultimo deployment
registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati nel controller
rispetta il filtro del progetto selezionato. La creazione di un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive
un'osservazione del controllo di versione effettuata in fase di build, non un deployment locale. I processi che
non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture
fallite e i nodi irraggiungibili rimangono nello stato sconosciuto. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso
del workspace; il cambio di progetto scarta le risposte ritardate provenienti dal vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con copertura per nodo
e motivazioni concrete in caso di evidenze mancanti o in conflitto. **Ispeziona i
file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati.
L'azione mostra l'avanzamento e mantiene il risultato dotato di timestamp separato dall'identità di
avvio: i file installati modificati, le release di base ambigue e i backend dei nodi non
supportati non diventano una release verificata in esecuzione. I punti di ingresso corrispondenti vengono
etichettati come controlli parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` usa lo stesso modello di lettura; aggiungi
`--inspect-installed` per lo stesso confronto su disco su richiesta. Consulta
[Release e verifica](./releases.md#understand-what-is-built-and-what-is-running)
per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia per l'operatore dal terminale
- [Riferimento ai servizi](./services-reference.md) — ogni RPC
  utilizzata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC
  `@omnitron-dev/prism/netron` usato dalla webapp, oltre ad
  alcuni componenti UI selezionati (la maggior parte dell'interfaccia è realizzata con MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC
  sottostante nel browser su cui si basa il client netron di Prism
