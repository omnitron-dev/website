---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione giusta, leggi insieme readiness e metriche e confronta una vista della Console con un controllo CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Console web {#web-console}

Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e generazione. **Può servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per un controllo in sola lettura.

Questa guida fa riferimento alla [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggi un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio provenienti da una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda dell'indice
   segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non puoi datare gli errori da quel solo totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il solo conteggio non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con progetto
`sample` e stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda locale dell'applicazione, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra un
riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima gli avvisi e gli errori. Se il report è scaduto o l'aggiornamento è fallito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | Il tail segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato riguarda l'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica nessun campione attuale. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai preferiti l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano il relativo inventario.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attivo nella barra laterale. Con l'accesso all'inventario, il breadcrumb padre apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace da cui provenivi.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riassume l'ambito attuale. Sugli schermi stretti l'intestazione mostra soltanto il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe collocano la rimozione sul bordo iniziale, con spazio
aggiuntivo prima dei comandi ordinari. I footer delle schede raggruppano tali comandi ordinari
sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sola icona
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dopo un separatore. La navigazione da tastiera segue tale
ordine ed Escape riporta al relativo elemento di attivazione. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
controlli dei ruoli, restrizioni di proprietà, stati disabilitati o passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → area del workspace → controllo**.
L'anello di focus visibile contrassegna il controllo attivo; la selezione dei file è indipendente dal
cursore. La command palette utilizza la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera richiamano le azioni esistenti e preservano i controlli dei permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Aree | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista attuale | `/`, R | Sposta il focus sulla ricerca disponibile; aggiorna la vista attuale |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Su/Giù, Home/Fine, Pagina Su/Giù | Sfoglia le righe; Invio apre, Spazio seleziona, Escape riporta al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello al suo elenco file; passa tra A/B, anche su schermi stretti |
| File | Escape | Alterna tra l'elenco file e i relativi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory padre/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso attuale |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai ai log visualizzati più recenti |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra
sul relativo elenco file, proprio come selezionando una riga con il puntatore. Tab passa poi tra A/B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Fare clic su un input o su un selettore ne preserva intenzionalmente il
comportamento nativo. F6 sposta il focus tra le aree del workspace, escludendo i breadcrumb annidati.
Esce inoltre dall'input SSH; in una finestra di dialogo dell'editor cicla tra schede, strumenti
e documento di quella finestra, mai sui controlli in background. Le altre scorciatoie e l'input di testo restano su quella superficie;
Console non intercetta i comandi digitati, il testo in composizione né gli eventi dei tasti già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace File o SSH mantenuto nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette utilizza `CommandPalette` di Prism; il comportamento condiviso di tabelle e ricerca
proviene da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero usare
queste primitive e `data-keyboard-region` per le aree significative. I pulsanti di ricerca/aggiornamento esistenti
possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale per keydown. Mantieni il callback di ciascun comando
condiviso con il relativo controllo del puntatore e ricontrolla i permessi al confine RPC.

## Evidenza delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, lo stesso resolver dell'infrastruttura,
la stessa precedenza dell'ambiente e gli stessi riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura utilizza metadati di bootstrap acquisiti e file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il sorgente dell'applicazione. I metadati
vengono preservati nei passaggi tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza runtime indipendente.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la sua porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti rimangono sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici dell'applicazione alle
applicazioni che visualizza, mentre le viste di progetto conservano la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà indicano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta di topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le
osservazioni remote dello stack tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di un tracciamento di pacchetti: connessioni arbitrarie
create solo all'interno del codice applicativo non vengono inferite e la configurazione
attuale può differire da quella di un processo non ancora riavviato. Un container verde
conferma il proprio stato di health segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce la stessa evidenza:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio per i collegamenti e si dispongono su una sola colonna sugli schermi
stretti. Selezionare un nodo ne evidenzia le connessioni; l'ispettore fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente che per caso si chiami `omnitron`.

## Stack tecnologico {#tech-stack}

| Livello | Scelta |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 con `@vitejs/plugin-react-swc` |
| Routing | `react-router-dom` 7 |
| Componenti UI | `@mui/material` (Emotion), con componenti selezionati da `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) su HTTP + WebSocket |
| Grafici | `Chart` / `useChart` di Prism (ApexCharts caricato in lazy-loading) |
| Grafi | `@xyflow/react` v13 (topologia, grafi delle dipendenze) |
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
  - `app.tsx` — root <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni di Console caricate in lazy-loading
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i builtin Node inclusi da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la palette dei comandi utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Area di lavoro**, **Distribuzione**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, selezioni esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** e **Disconnetti**. Il daemon verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, puoi aprire una risorsa tramite la sua area di lavoro e il nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un collegamento diretto alla prima pagina di destinazione accessibile senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di navigare.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Area di lavoro SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Ripristino del proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Release, Distribuzioni, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Una distribuzione remota apre lo stack che la segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e il permesso di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Scegli un progetto e uno stack per visualizzarne le applicazioni, incluse quelle osservate su un nodo remoto. Nell'area di lavoro di sistema l'inventario copre i processi di questo daemon, raggruppati per progetto registrato in righe comprimibili **Per progetto** (che mostrano i conteggi dei problemi per progetto e i totali online, con un gruppo separato **Processi non assegnati**) e un selettore **Elenco** per confrontare fianco a fianco ogni applicazione in base all'utilizzo delle risorse. Il ritorno da una pagina di dettaglio di un'applicazione ripristina l'area di lavoro, la riga, la ricerca/i filtri, la modalità di visualizzazione e i gruppi compressi.
Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la memoria residente segnalate per la selezione.

Leggi insieme **Processo** e **Stato di salute**. Un'applicazione può essere online mentre il suo probe di salute sta fallendo. **Stato di salute sconosciuto** indica che il controller non dispone di osservazioni. I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**; Escape cancella mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero per CPU, memoria, uptime e riavvii; **Distribuzione risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. **Metriche** è collegata direttamente anche dall'area di lavoro di sistema. Con i permessi appropriati, un nome locale apre quell'applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e la freccia condividono un unico pulsante di attivazione/disattivazione. Gli utenti che usano la tastiera possono portarvi il focus con Tab e attivarlo/disattivarlo con Invio o Spazio. La scala segue il valore più elevato. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento fallito identifica la sorgente e mantiene gli ultimi valori disponibili. Prima della prima lettura riuscita dell'inventario, la Console mostra l'errore e propone **Riprova**. Il polling periodico viene messo in pausa in una scheda nascosta.

### Elenco e dettaglio applicazioni {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica una distribuzione e il relativo stack, stato del processo, stato di salute osservato, istanze, PID, uptime, CPU e memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri si ripristina l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati, lo stato della build in watch (**Watch disattivato**, **Watch non confermato**, tentativo di build rispetto alla generazione accettata e **Ultimo aggiornamento fallito visto qui** dopo il ripristino) e i controlli di salute. **Log** mostra le voci di log e i filtri di livello, aprendosi direttamente per il runtime selezionato e preservando i filtri dell'elenco precedenti quando si torna indietro. **Metriche** carica la propria cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione, oppure aggiornare le osservazioni. Una protezione condivisa per i comandi in sospeso nella scheda copre **Applicazioni**, dettaglio dell'applicazione e **Topologia** (mantenendo un blocco in-flight per handle in modo che clic concorrenti su un processo non possano duplicare i comandi, e richiedendo una nuova generazione di avvio — non solo un cambio di PID — per confermare **Riavvia**); gli errori restano circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde il proprio riscontro RPC, la Console consiglia di controllare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certezza. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra la prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche con una coda corrente) e qualsiasi guasto osservato o problema di preservazione (`Not ready`). **Runtime** elenca insieme applicazioni e infrastruttura con un selettore **Dettagli processo** che mantiene compresse fino alla richiesta le colonne PID, uptime e singola istanza. **Release e cronologia** carica in modo lazy le evidenze di avvio e gli esiti registrati all'apertura ed esegue il polling dello stato della release solo mentre è attiva. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore autorizzato alla modifica, questa scheda è **Configurazione e azioni**. Avvio, distribuzione e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato offre **Riprendi app installate** agli operatori. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo del fallimento. Dopo un ripristino parziale o una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova revisione. Consulta [Riprendere le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella sua pagina di dettaglio, apre un report di prontezza su richiesta. È separato da Avvia: non effettua il provisioning dei servizi, non avvia le app, non esegue comandi di verifica della salute dei container né applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano un orario di osservazione, i singoli motivi e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento fallito mantiene il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome di proprietà di un altro stack o una porta occupata rappresenta un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti si avvieranno vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, e quindi ripetere la diagnostica. Questo è un permesso indipendente dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti Docker locali. Per gli stack remoti, convalida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come evidenza per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari di RPC e servizi host. Le credenziali del database, lo schema, le migrazioni e l'avvio riuscito dell'applicazione rimangono al di fuori di questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **distribuzioni online / configurate**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta dell'inventario; risposte tardive non possono sostituire i contatori di un'altra area di lavoro. Le osservazioni fallite mantengono i propri conteggi con un marcatore di dato obsoleto. Il menu dell'area di lavoro mostra i totali degli stack configurati per i progetti inattivi anziché presentare uno stato non osservato come attivo.

La scheda delle release di uno stack locale etichetta la propria scelta durevole come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della candidata sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i relativi processi correnti devono essere arrestati.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. Per prevenire avvii duplicati o nuovi tentativi accidentali mentre un avvio è in corso, la finestra di dialogo di distribuzione della release combina un ref di invio sincrono con un marcatore `sessionStorage` per scheda e per operatore (`omnitron.submitted.*`) e mostra un timer in tempo reale del tempo trascorso (`role="timer"` con `aria-live="off"`, annunciando le fasi incerte tramite `aria-valuetext`). Quando un avvio restituisce `outcome.state === 'unconfirmed'`, la finestra di dialogo registra una `DeploymentObservation` associata al `review.digest` esadecimale a 64 caratteri, a `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` e `manifestSha256`, esegue il polling dello stato dello stack ogni 5 secondi e offre **Verifica stato di avvio** per controllare lo stack in esecuzione senza inviare nuovamente il comando di avvio. I commit dei probe di ripristino post-scrittura accettano OID Git completi in minuscolo (SHA-1 a 40 caratteri o SHA-256 a 64 caratteri), e sia il **Filtro stack** nell'intestazione sia gli input di ripristino utilizzano altezze e spaziatura scalate in `rem` in modo che le etichette non vengano troncate con il testo del browser al 200%. **Usa albero di lavoro…** compare sugli stack locali arrestati che consentono avvii da sorgente. Avvia lo stack dalla sua directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, abilita **Mantieni infrastruttura** per arrestare solo le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Cambiare modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma rimane disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire nessuno dei due arresti. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intento di avvio. Lo stato di salute corrente dell'applicazione e qualsiasi evidenza di release dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da soli non possono stabilire che ogni processo in esecuzione abbia caricato quella release. Consulta [Fissare uno stack locale](./releases.md#pin-a-local-stack) per la CLI e i limiti di ripristino dei dati.

### Log {#logs}

Il visualizzatore globale include i log delle applicazioni locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** si rimuove quel filtro applicativo.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasferisce sia l'applicazione sia il nodo del registro in `/logs?app=…&node=…`. Questo funziona per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto di integrità e i singoli controlli di ciascuna applicazione, separatamente dallo stato del processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e le tempistiche dei tentativi separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per gli elementi verificati/ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e di connettività. CLI e Console interpretano lo stesso contratto; un'assenza non diventa mai una lettura fittizia di integrità o a perdita zero.

La modalità live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine meno recenti utilizzano `queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione storica blocca entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se la cronologia si sposta sotto il cursore, Console ti invita ad aggiornare anziché saltare o duplicare le voci. La cancellazione dei filtri conserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della severità seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato nelle viste live e storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito alcuna severità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI ordinato per gravità come `--level warn` include anche le severità superiori. Espandi una riga per ispezionarne il nodo di origine, i metadati strutturati e — quando è presente un `traceId` — passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando di base; l'opzione CLI `--grep` è un'espressione regolare. Usa **Cancella filtri** per azzerare i filtri di log attivi senza perdere l'area di lavoro selezionata.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` vedono anche **Reimposta cronologia** in **Log**. La conferma utilizza `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Verifica record di audit** nel caso in cui la risposta di conferma vada persa, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metriche** utilizza i grafici Prism per CPU e memoria residente, con finestre di 5 minuti, 15 minuti e 1 ora. I bucket rappresentano medie rispettivamente di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nell'area di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, conteggiano le applicazioni nei relativi stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le cronologie preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti dai deployment degli stack e dal registro dei nodi; un nome applicativo corrispondente su un'altra macchina non viene incluso. I totali delle applicazioni sono l'impostazione predefinita; le righe dei processi figli sono opzionali e non devono essere sommate ai totali del processo padre.

- Seleziona il chip di una serie con il puntatore o la tastiera per nasconderla/mostrarla e confronta direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili sui viewport mobili).
- **Dati** apre una tabella scorribile da tastiera con ultimo valore, media, picco, numero di campioni e orario dell'ultimo campione. Media e picco descrivono i bucket restituiti, non i valori estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query non riuscita hanno stati diversi; gli aggiornamenti non riusciti mantengono il grafico precedente con un avviso visibile. La diagnostica dello storage separa inoltre la limitazione intenzionale dell'archivio sotto pressione del disco (`sampledOut`, mostrata nei dettagli di stato senza un avviso) dalle perdite per overflow del buffer (`droppedSamples`).
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente estesa all'intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reimposta cronologia** da **Metriche** per visualizzare l'anteprima e troncare la cronologia delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Verifica record di audit** disponibile se la risposta è sconosciuta.

Usa [Dashboard Builder](#dashboard-builder) in entrambe le aree di lavoro per comporre i pannelli. **Metriche** e **Dashboard Builder** condividono un unico lettore della cronologia, quindi modificare l'intervallo temporale non richiede un nuovo recupero dell'inventario dei processi, dei conteggi dei log o dello stato dello storage.

### Topologia {#topology}

L'azione **Area di lavoro** apre l'[editor dei target](./topology.md): bozze versionate, validazione del posizionamento, il pannello **Capacità delle repliche** (con **Aggiungi repliche alla bozza** quando è dichiarata la proprietà `capacity` dello stack), prove di connessione e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi di cui è stato effettuato il provisioning e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nella vista), anziché rimpicciolire ogni deployment nella finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa restano nell'ispettore. I grafi delle dipendenze utilizzano corsie consumer/provider con una canalizzazione chiara per il routing; sugli schermi stretti diventano una sola colonna. I grafi privi di prove di dipendenza usano una griglia compatta. L'ispettore delle connessioni spiega le prove relative a ciascun collegamento.

La barra degli strumenti fornisce la ricerca dei nodi, le viste a grafo e a elenco, lo zoom, il blocco del posizionamento, lo schermo intero e l'aggiornamento. **Adatta grafo** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina il canvas per eseguire il pan, pizzica per ingrandire o ridurre oppure tieni premuto Ctrl/Command mentre scorri per fare zoom. Quando il canvas ha il focus, i tasti freccia eseguono il pan, `+` e `-` modificano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e compare quando il canvas ha spazio sufficiente, anche quando è aperto un ispettore.

Trascina una scheda per riposizionarla. Una scheda con il focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla più lontano. **Blocca posizioni dei nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra i polling e i ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout adattivo. La ricerca o la selezione di un nodo lo porta nella vista a una scala leggibile. Lo spostamento di una scheda modifica solo la sua posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto ad esse. I canvas ampi dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per visualizzare le prove registrate. Se una scheda blocca un percorso, la relativa relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafo sulle finestre larghe e un pannello modale sulle finestre strette. Le schede Prism offrono le viste disponibili per panoramica, connessioni, configurazione, metriche e log. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del riquadro. Le letture si aggiornano con il polling; la modifica dell'ambito cancella la selezione precedente. Una capacità dell'host sconosciuta non viene renderizzata come indicatore. I controlli locali del ciclo di vita seguono i permessi di Console; le applicazioni remote restano gestite tramite il rispettivo stack proprietario.

### Container {#containers}

`/containers` nell'area di lavoro di Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle relative etichette di titolarità registrate. **Totale locale** conta le righe presenti in quell'ambito.

La selezione di uno stack remoto o di cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ciascuna riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di integrità e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile mostra la propria copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato a runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni mancanti degli stack tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture non riuscite spiegano l'errore e propongono Riprova. La pagina non considera mai i metadati non disponibili dello stack come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, integrità, porte pubblicate e ambito. **Non segnalato** non stabilisce l'integrità e **Non pronto** ispeziona il più recente probe nativo del container (`probeIssue`) indipendentemente dallo stato di integrità aggregato di Docker. Apri **Controlla spazio** per esaminare i margini dei volumi dell'host, i limiti di scrittura MinIO (con protezioni per snapshot scaduti in modo da non poter riutilizzare stime obsolete) e le prenotazioni batch di storage attive o in pausa. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ogni mutazione all'ID Docker esatto del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato, riconciliano le risposte non confermate tra un aggiornamento e l'altro e prevengono azioni duplicate concorrenti affinché un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una connessione RPC disconnessa significa che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non riesegue mai automaticamente la mutazione. Se anche l'aggiornamento fallisce, la tabella conserva l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare ruoli e titolarità. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; spostaci il focus per ispezionarne il motivo.

### Deployment {#deployments}

Apri **Deployment** nell'area di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati tra i vari progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi origine, attore e release quando registrati. Non dimostra ciò che è effettivamente in esecuzione in questo momento. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e i relativi stati di successo non determinavano un deployment di artefatti. Il suo vecchio percorso di mutazione è disabilitato sia in RPC che nella Console; utilizza il flusso di lavoro release/stack per eseguire il deployment o tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico. **Dettagli trasferimento** espone l'ID dell'operazione, l'ora dell'osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, che dispongono di una lista espandibile separata. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi in tutte le aree di lavoro. Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per andare direttamente ad **Avvisi attivi** all'indirizzo `/alerts#firing`. Funziona anche da un'area di lavoro di progetto. Il collegamento nella barra di stato richiede l'autorizzazione per leggere il riepilogo degli avvisi, gli avvisi attivi e le regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già attivo. Gli avvisi successivi con gravità uguale o superiore a quella selezionata in **Impostazioni** possono inviarti una notifica da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione elimina le letture in sospeso. Una sessione appena autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi più recenti attualmente attivi, con la relativa gravità, il messaggio e l'ora di attivazione. Un avviso confermato rimane nell'elenco finché non si risolve. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa regola richiedono ciascuna l'autorizzazione corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un valore ottimistico `expectedRevision` affinché le modifiche simultanee falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un riquadro unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) combina gli avvisi e le notifiche dei flussi in un unico feed e sincronizza le conferme di lettura private per account tra le schede tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism in modo che le intestazioni e le azioni di conferma rimangano visibili mentre si scorrono lunghi inventari.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. L'area di lavoro selezionata filtra le definizioni in base ai loro target attuali e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome di automazione originale di ciascuna esecuzione insieme al relativo ambito target. Una definizione con target in più stack appare in ciascuna area di lavoro corrispondente. Una ricevuta legacy con solo un progetto appare sotto **Tutti gli stack** per quel progetto. Le letture non riuscite nelle pagine successive mantengono il valore `page` corrente in `AdminDataTable` in modo che **Pagina precedente** rimanga raggiungibile.

**Annulla esecuzione** mostra un avviso preventivo che ricorda agli operatori che un processo remoto può continuare dopo l'annullamento e che l'annullamento non annulla le modifiche remote. Se la risposta RPC di annullamento viene persa o fallisce, la Console aggiorna l'ID dell'esecuzione originale e la pipeline (senza mai riprovare automaticamente l'annullamento) e visualizza lo stato osservato o l'indisponibilità insieme a un avviso di verificare il lavoro remoto sul nodo. Sia le righe della cronologia delle esecuzioni (anche senza accesso ai dettagli) sia i dettagli dell'esecuzione mostrano un avviso di verifica del lavoro remoto per le esecuzioni in stato `cancelling`, `cancelled` e `interrupted`. Le esecuzioni con qualsiasi passaggio che segnala `remoteOutcome === 'unconfirmed'` degradano allo stato di avviso, trattengono le ricevute di conferma di build e deployment (mostrando **Non confermato** nell'attività di deployment), escludono i passaggi di build non confermati dall'ultimo passaggio di build completato ed etichettano gli esiti dei passaggi (`· Script exited`, `· Remote command exited` o `· Remote command unconfirmed`). Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua passaggi rimanenti** per riprendere il lavoro revisionato. La chiusura del riquadro dei dettagli dell'esecuzione ripristina il focus della tastiera sul viewport della tabella della cronologia delle esecuzioni (o sul campo di ricerca) quando il polling in background rimuove l'esecuzione da un filtro attivo, e salta l'animazione di scorrimento con `prefers-reduced-motion: reduce`.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite a livello di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre e carica direttamente le tracce corrispondenti in un'unica query preservando il contesto di navigazione. L'elenco delle tracce esegue il polling di `queryTraces` ogni 15 secondi (mettendosi in pausa mentre la finestra dei dettagli della traccia è aperta, con aggiornamento manuale tramite il pulsante della barra degli strumenti o `R`).

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, impaginate a 10 righe per pagina tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un clic. Selezionando una riga di traccia si apre una finestra modale **Dettagli traccia** che esegue il rendering di **`TraceTimeline`**, mostrando il servizio di ogni span, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error`. Sopra l'elenco, **Mappa dei servizi** è compressa per impostazione predefinita dietro il suo selettore; quando viene espansa, esegue il proprio polling `getServiceMap` ogni 15 secondi e tabula i conteggi delle chiamate da origine a destinazione, la latenza media e la percentuale di errori (evidenziata ogni volta che `row.errorRate > 0`).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, nome host, timestamp dell'ultimo avvistamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'ora dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota (drain), rimuovi, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziale SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le relative credenziali archiviate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase archiviata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni non integre del nodo (facendo scadere i controlli di idoneità obsoleti anziché presentare vecchi superamenti come attuali) e le operazioni dei destinatari pubblicizzate da quel backend; i filtri dei nodi non integri mantengono il focus durante l'analisi della diagnostica con ambito ristretto. Le evidenze di partecipazione mancanti provenienti da un daemon precedente vengono mostrate come sconosciute.

- **Installa Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): mostrato agli utenti `admin` su nodi Linux x86-64 non locali e disconnessi senza un'istanza Omnitron attiva (passando a **Stato installazione** mentre una richiesta è in corso). L'apertura della finestra legge passivamente il record `InitialNodeInstall` esistente sul controller senza modificare nulla; la conferma di **Installa** invia solo il `nodeId` registrato e un ID richiesta UUIDv4 generato dal client (mai percorsi, comandi, account o URL) e non installa alcuna applicazione. Il controller seleziona la distribuzione Linux x64 `v24.10.0` pubblicata dal proprio commit pulito (`xec publish-initial-runtime`), verifica pacchetti/account/disco/systemd, installa e verifica `Owner PID`, `Guardian PID` e `Backend PID` oltre agli aggiornamenti gestiti, e abilita l'avvio al boot. La finestra tiene traccia della richiesta attiva nel `sessionStorage` per scheda (richiedendo un contesto sicuro), esegue il polling ogni 2 secondi attraverso le fasi (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), offre **Riprova** solo in caso di rifiuto pre-preparazione con `retryable: true`, mantiene comprimibili i **Dettagli installazione** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), preserva l'installazione attiva alla chiusura (la riapertura legge il record originale del controller), fornisce **Verifica stato** su avvisi/blocchi e aggiorna automaticamente la directory dei nodi al completamento.

In **Nodi → Aggiornamenti gestiti dei backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione, un timer in tempo reale del tempo trascorso, i chip **Attuale al preflight** e `preflightSelectionRevision` sotto **Dettagli owner e rollback**. Esamina il candidato, l'owner e il target di rollback di ciascun server prima di scegliere **Applica piano revisionato**. I layout stretti mandano a capo i chip lunghi dello stato di rollout e target (`multilineChipSx`), posizionano **Verifica stato** prima di **Ultimo rollout** e spostano il focus della tastiera sull'intestazione **Aggiornamenti gestiti dei backend** prima che **Applica piano revisionato** o **Riconcilia stato del nodo** venga disabilitato o scompaia all'invio (impedendo che il tasto Invio tenuto premuto attivi un controllo adiacente). I parametri URL `?rollout=` ripetuti o vuoti vengono rifiutati con un ripristino di **Ultimo rollout**; una protezione per scheda basata su `sessionStorage` + stato in-flight blocca i clic duplicati di pianificazione/applicazione durante la riconciliazione, scarta le ricevute obsolete o regressive (`discardSuperseded`), offre i controlli **Verifica stato** e **Segui richiesta** e aggiorna automaticamente la tabella dei nodi una volta che un rollout raggiunge uno stato terminale. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastructure → Backups** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire modifiche. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Sia **Backups** (`/backups?tab=archives|operations`) sia **Settings** (`/settings?tab=sessions|security|notifications`) supportano URL `?tab=` salvabili nei segnalibri, la cronologia Indietro/Avanti del browser e il fallback consapevole dei permessi; **Settings** carica le sessioni attive su richiesta. Ogni scheda viene caricata indipendentemente all'apertura con un pulsante **Refresh** manuale e nasconde le righe precedenti se una lettura fallisce:

- **Coverage** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi ignorati ed esclusi), esclusioni pianificate e copertura per singolo stack.
- **Archives** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate e l'ambito dei corpi degli oggetti.
- **Operations** (`listOperations`): ricevute di backup/ripristino in sospeso ed esaminate, inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né dimostrano che il ripristino sia pronto. Usa [`omnitron backup`](./cli.md#backups) per le modifiche e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore di workspace nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato del progetto e l'identificativo del registro, il conteggio degli stack attivi rispetto al totale registrato (separando le sorgenti di configurazione primarie e importate), il percorso assoluto della directory, gli stack abilitati e l'età della registrazione; selezionando la scheda si apre il workspace di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano in modo concorrente.

Le azioni disponibili seguono i permessi di `OmnitronProject`:

- **Create project** (`reviewProjectCreation` e `createProject`) — genera lo scaffolding di un progetto iniziale sottoposto a revisione.
- **Add existing project** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — collega le configurazioni degli stack delle sottodirectory al progetto selezionato.
- **Project settings** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni degli stack collegate.
- **Remove registration** (`removeProject`) — annulla la registrazione del progetto senza eliminare alcun file o risorsa conservata su disco, mostrando i motivi di blocco (incluso `runningStacks > 0`) quando la rimozione è bloccata.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni lettura identifica l'host segnalante, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Refresh system snapshot** per una singola osservazione.

In Omnitron 0.4.15, **Inspect storage** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Storage**, lo stato dell'hardware e la capacità del filesystem rimangono visibili indipendentemente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot sulla mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo più vecchio rifiuta le credenziali mesh, la pagina indica il nome del nodo e il permesso da verificare. Un viewer può selezionare un nodo. Le credenziali del nodo possono rispondere solo per il proprio host.

Carico della CPU, memoria allocata, mount più pieno e throughput di rete condividono un riepilogo compatto. **Overview** include l'uptime dell'host e del daemon, la memoria del processo, la build segnalata e il carico per singolo core espandibile. **Storage** elenca tutti i mount segnalati ordinati per utilizzo con i rispettivi byte disponibili. **Network** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer più vecchi segnalano il loro ambito originale di campionamento di rete.

Uno snapshot parziale elenca ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Edit layout**. **Add panel** ti consente di scegliere conteggi di applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller o avvisi attivi. Imposta il titolo, la larghezza e un nome esatto opzionale dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro modifiche concorrenti del layout) o rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna su schermi stretti. L'azione **Data** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano campioni conservati con i loro timestamp originali. I campioni mancanti lasciano delle interruzioni. Una sorgente non disponibile o un permesso mancante viene visualizzato sul pannello interessato. Una richiesta di avvisi fallita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, selezionare un'altra sorgente dati o finestra cronologica la legge una sola volta. **Refresh** richiede un'altra osservazione.

**Dashboard options → Settings** modifica il nome, l'intervallo di aggiornamento e la finestra cronologica. **New dashboard** avvia una bacheca vuota. **Duplicate** crea un layout indipendente. **Export layout** e **Import layout** trasferiscono JSON versionato tra browser. Le importazioni convalidano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo storage rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene definizioni dei pannelli e filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account autenticato e le preferenze locali del browser per gli avvisi:

- **General** — mostra il profilo dell'account corrente (nome utente, nome visualizzato, ruolo, ID utente) insieme alla scheda **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio password self-service convalidato lato client con `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessions** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`, contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite `OmnitronAuth.signOut` e fornisce **Revoke All Others** quando è attiva più di un'altra sessione.
- **Notifications** — interruttori locali al browser (`localStorage`) per le notifiche desktop (richiedendo il permesso `Notification` del browser all'abilitazione), gli avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

La selezione del tema (**Light**, **Dark**, **Use system theme**) si trova nel menu **Account** dell'intestazione anziché in una scheda separata delle Impostazioni.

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

Il token di accesso è conservato in `sessionStorage` sotto la chiave `omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi `signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano l'accesso di trasporto anonimo. Gli ID di sessione rimangono credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nell'interfaccia utente {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste una matrice dei ruoli mantenuta separatamente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` sia `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi concessione di lettura `OmnitronBackups`) |
| Controlli di modifica e finestre di dialogo | Nascosti quando manca la corrispondente capacità RPC |
| Access | Mostra le concessioni dei metodi dell'account corrente; i controlli degli account amministratore richiedono le proprie concessioni |
| Workspace SSH | Solo amministratori, con verifica della sessione attiva e della titolarità su ogni operazione |
| Settings | Preferenze dell'account/sessione corrente e modifiche della password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza la voce di autenticazione solo-guard di Prism. Una verifica mancante o fallita non concede nulla. Il daemon applica autonomamente ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

## Flusso di eventi in tempo reale {#real-time-event-flow}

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

I canali vengono convalidati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — i nomi sconosciuti restituiscono `400 Bad Request`) e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/` (distinguendo le cadute di trasporto ambigue dai fallimenti confermati con `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp si sottoscrive tramite un singolo `DaemonWsClient` (`src/netron/ws-client.ts`) che alimenta lo store condiviso in tempo reale. La barra di stato mantiene una sottoscrizione per tutta la durata della Console autenticata, incluso l'accesso diretto a Access, Files o Terminal. Le sottoscrizioni delle pagine condividono la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** significa che l'autenticazione e la sottoscrizione agli eventi hanno avuto entrambe esito positivo. **Polling** significa che il push non è disponibile e che gli aggiornamenti sono forniti tramite polling limitato. Il rilascio dell'ultimo consumer reimposta immediatamente lo stato della connessione; una pagina precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni revocate chiudono le rispettive sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il dev server di Vite
esegue il proxy verso il daemon per conto suo (vedere `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket
Netron del daemon su `:9802`. Il daemon deve essere già
in esecuzione (`omnitron up`).

Il dev server è deliberatamente in ascolto su `9810`, al di fuori di `9800`–`9803`.
In precedenza richiedeva la `9802` — la porta WebSocket del daemon — quindi non
poteva avviarsi mentre era in esecuzione il daemon con cui deve comunicare,
e il proprio proxy `/ws` puntava di nuovo su se stesso. Accedete con lo stesso account che usate per la
build di produzione — la migrazione `001_initial_schema` crea il seed di un singolo
utente `admin` con password `admin` al primo avvio del daemon, e la
password deve essere cambiata tramite Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché questo seed rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non conferma che il seed non è più accettato; anche un controllo non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal daemon — `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve su
`:9800` ed effettua il reverse-proxy di `/netron/*` verso il listener HTTP
del daemon (`:9801`) e di `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione
mentre Console sta servendo traffico, usate la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attivate insieme backend e frontend quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare gli asset del browser non può attivarli. Pianificate il riavvio del daemon intorno ai
carichi di lavoro supervisionati, verificate i nuovi servizi tramite CLI, quindi sostituite gli
asset serviti. Mantenete disponibile il frontend precedente per il rollback.

Prima del riavvio, registrate lo stato di ogni applicazione e dei processi figli,
non solo il conteggio aggregato online. Verificate che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installate risolva l'istanza Titan prevista e
che i controlli immutabili di runtime abbiano esito positivo. I processi a lunga esecuzione possono rimanere sani
dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conservate il backend precedente, il frontend, la configurazione, uno snapshot
coerente del database, i lockfile e gli artefatti effettivi delle dipendenze. Una revisione dei sorgenti o un
manifest di hash da soli non possono ricostruire un runtime collegato in sviluppo e non archiviato.
Non sostituite il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registrate una continuazione distinta e conservate i suoi risultati precedenti.

Dopo l'attivazione, verificate i permessi effettivi con `omnitron access show`,
confrontate ogni processo precedentemente in esecuzione con la baseline e verificate lo stato di salute
dell'applicazione oltre allo stato del processo. Testate le viste admin, operator e viewer,
la revoca delle sessioni e una connessione SSH verificata in modo indipendente. Verificate che
le modifiche di trust e gli eventi del ciclo di vita dei terminali compaiano in Audit. Rimuovete gli account di test
temporanei e chiudete le shell di test dopo la verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici + il gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della console è in esecuzione / sano |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (lo avvia prima se fermo) |

Tutti i comandi del ciclo di vita di Console supportano `--json` con un singolo risultato strutturato e
nessun testo descrittivo di avanzamento. Un'operazione successiva fallita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché implicare che Console sia stata nuovamente arrestata.
Usate `omnitron --json webapp status` per ispezionare lo stato osservato del container;
vedete [Output della CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usate il menu del workspace per tornare a un progetto. Aprire un collegamento a un altro progetto vi porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore iniziale di
lettura mostra il relativo errore e un'azione di nuovo tentativo. Quando un aggiornamento fallisce dopo un
successo precedente, le pagine che mantengono l'ultima osservazione la contrassegnano come obsoleta.
La negazione dell'accesso rimuove le letture protette nella vista interessata. Una risposta tardiva
proveniente dalla vista precedente non può ripopolarla. Verificate il workspace corrente
e i permessi prima di riprovare.

## Caratteristiche delle prestazioni {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in modalità dev.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e
  lo store realtime condiviso `zustand` applica gli eventi ricevuti in push; nessun
  livello di cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` associano il polling in `useLayoutEffect` (aggiornando i ref delle callback
  solo dopo i render confermati) in modo che `<Suspense>` di React disconnetta i timer e
  metta in pausa le letture in background mentre una vista è sospesa o nascosta, e i lettori
  dell'inventario montati rimangano disponibili durante i poll nella fase di layout.
- **WebSocket** per i subscriber di `OmnitronEvents` — una
  socket `DaemonWsClient` per scheda.

## Aggiunta di una nuova pagina {#adding-a-new-page}

1. Inserite la pagina sotto `src/pages/` e registrate la sua route lazy in `src/routes/index.tsx`.
2. Dichiarate l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e il route guard leggono la stessa definizione. Usate il builder condiviso degli URL del workspace per i collegamenti alle risorse.
3. Leggete tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizzate l'inventario condiviso per i dati di progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Testate l'accesso diretto, i cambi di workspace e il ruolo con privilegi minimi che può usare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Usate solo il token di autenticazione;
  per i segreti veri e propri, `OmnitronSecrets` del daemon è il posto
  giusto.
- **Usare il polling invece di iscriversi agli eventi.** Quando `OmnitronEvents`
  emette già la modifica, usatelo — risparmia al daemon molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta deve trovarsi
  sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina
  tendono a divergere.
- **Chiamare direttamente il daemon con `fetch`.** Usate i proxy di servizio
  tipizzati da `src/netron/client.ts` — trasportano il
  token bearer e vi forniscono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e ruoli {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) fornisce schede terminali indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita CLI/backend condiviso tramite Xec. Viene caricato in modo lazy e rimane montato tra una navigazione e l'altra dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, cambiare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query alla directory degli account non restituiscono mai hash delle password o segreti di secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per la posizione e la navigazione. Un'intestazione nascosta di primo livello e il titolo della scheda del browser conservano il nome della pagina per motivi di accessibilità. I breadcrumb di livello superiore usano il routing lato client, quindi la navigazione tra le sezioni preserva i workspace montati e le relative sessioni SSH. Le azioni di pagina restano accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb di livello superiore rimandano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con il workspace e il filtro originali.

La shell dell'applicazione occupa l'intero viewport disponibile. L'intestazione, la navigazione e la barra di stato restano all'interno della finestra, mentre le pagine ordinarie scorrono nell'area principale. I riquadri SSH e l'area di disegno della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza aggiornamenti vocali ogni secondo; le preferenze di movimento ridotto vengono rispettate.

Questo meccanismo di feedback viene utilizzato per la connessione/chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e ruoli, le importazioni di stack, le letture/pianificazioni/modifiche della topologia, il salvataggio delle definizioni di automazione, la pulizia dei rilasci e l'aggiornamento manuale dei nodi. Gli errori restano nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere presentato come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte e file dal daemon; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è sempre lo stesso: riscontro immediato, stato di attesa veritiero, risultato confermato o errore azionabile e dettagli su richiesta. Il feedback principale deve restare accanto al controllo che ha avviato l'azione; vanno evitati banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo né una percentuale fittizia. Il focus da tastiera e gli annunci di stato accessibili sono parte integrante dell'azione, non una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono l'accesso negato (403), la perdita di identità (401), i conflitti (409) e l'autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto di automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e il contesto allineato separato da divisori sottili. I messaggi multiriga mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Su finestre strette il messaggio si sposta sotto l'orario, l'applicazione e il livello, mentre i campi dei metadati si impilano verticalmente.

Premendo **Invio** o **Spazio** sulla riga la si espande. **Esc** comprime l'evento e riporta il focus sul controllo di apertura. I campi dell'applicazione, i tempi di evento e di acquisizione, lo stream sorgente, la traccia e le etichette restano leggibili senza aprire una scheda JSON. **Raw event** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copy JSON** copia tale record e segnala eventuali errori degli appunti offrendo un testo selezionabile come fallback.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Sposta il focus su una regione di tabella denominata per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione resta al di fuori delle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile invece di comprimere le colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del piano di controllo tra i vari progetti; il selettore del workspace non la filtra. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere l'orario esatto, la risorsa, l'origine e i dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Local client** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **System** (un'azione propria del daemon), **Service** (un altro principal del piano di controllo) e **User** (un account della Console). L'identità completa memorizzata resta disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Load older** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina i timestamp identici per ID e confronta i timestamp all'interno di PostgreSQL, in modo che la minore precisione dei timestamp in JavaScript non possa saltare alcun record. **Resume** o **Refresh** riporta alla pagina più recente. Un cursore eliminato richiede l'aggiornamento; una cronologia non disponibile non viene rappresentata come un registro sano e vuoto. I dettagli strutturati sono limitati e le credenziali vengono oscurate sia in scrittura sia in lettura, inclusi gli array annidati dei record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

Access utilizza un menu compatto per le azioni dell'account, un riferimento dei ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito di mancata corrispondenza. I permessi continuano a provenire dal daemon; la riorganizzazione visiva non modifica le policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono i viewport piccoli usando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette di menu lunghe vanno a capo, le coppie di campi dei moduli si impilano sulle finestre piccole e le azioni secondarie dell'account restituiscono il focus da tastiera al controllo di attivazione quando vengono chiuse. Apri una finestra di dialogo di conferma per esaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione del workspace utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di menu hanno una spaziatura simmetrica dei divisori e il menu scorre all'interno del viewport come un'unica regione da tastiera. I tasti freccia spostano tra le voci; Inizio/Fine raggiungono le estremità. **Add project** apre il modulo di registrazione esistente ed è disponibile solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli colocati in `webapp/src` usando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori utilizzano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione ed esaminare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nel workspace selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nel workspace di sistema un'intervista può consigliare un progetto iniziale. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. Bozze, allegati e invii in sospeso restano isolati nella rispettiva conversazione originale e gli ID duplicati dei target di query vengono rifiutati. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato di watch dei classici watcher di file.

Le letture delle definizioni, le build iniziali e le ricompilazioni in watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto al punto di ingresso dei sorgenti. Non dipendono dalla directory di lavoro del processo controller. I sorgenti dei pacchetti del workspace vengono compilati secondo la stessa politica di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[Files](./files.md) offre due posizioni nodo indipendenti a schede, modifica testuale con controllo di versione e copie durevoli tra nodi. Le schede di Prism e i viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando viene aperto un documento. Le finestre strette mantengono entrambi i pannelli tramite un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può restringere le root, renderle di sola lettura o disabilitarne l'accesso. La selezione di una directory espone modalità esplicite di archiviazione su file e di impacchettamento e ripristino, con rilevamento dei formati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; eventuali errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

La Console e la CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`, insieme ai contratti isolati per l'avvio interno dei servizi (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` in `shared/dto/internal-service.ts`). Copertura dei backup, query di audit, stato di salute dei nodi, avanzamento dei rollout e avanzamento delle build di rilascio sono dichiarati nello strato DTO comune; le implementazioni del daemon consumano le stesse definizioni. Le esportazioni dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking della Console non carica moduli di daemon, database, comandi, servizi o implementazioni runtime, e un test di regressione sul grafo del compilatore verifica l'intero grafo dei file risolti della Console utilizzando lo stesso compilatore `@typescript/native` invocato da `build-console`.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout sorgente, `pnpm --filter @omnitron/console build` esegue il typecheck ed effettua la build in una directory temporanea prima della pubblicazione. `omnitron webapp build` utilizza lo stesso percorso. Non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito in modo atomico, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di tolleranza di sette giorni; la pulizia rimuove solo i file registrati nel proprio registro di pubblicazione i cui byte siano invariati. Non elimina mai file non correlati. Il registro e un lock esclusivo per il writer si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verifica che il processo si sia arrestato prima di rimuoverlo.

Il runtime freezer rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includi la Console precompilata completa prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non alterare mai un runtime sigillato per aggiungere asset mancanti: prepara un artefatto completo, verificalo, poi attivalo tramite il workflow di [handoff del backend](./backend-handoff.md) e riconcilia il container della Console con `omnitron webapp start`.

Solo le risposte agli asset andate a buon fine vengono memorizzate nella cache: gli URL con hash basato sul contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), usano `Cache-Control: no-store`. Ciò impedisce che un file temporaneamente mancante trattenga un browser su una rotta fallita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la propria build caricata. Console confronta il proprio ID di build con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Reload** per motivi diversi.

- **Console update available.** Il server ha segnalato un ID di build diverso.
- **This page could not load.** Impossibile caricare una risorsa. Verifica la connessione prima di presumere che sia disponibile una nuova build.

Una rotta fallita lascia montati gli editor e i terminali aperti. Salva la bozza e controlla eventuali operazioni in sospeso prima di scegliere **Reload**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root sorgente di Omni, usa `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, eseguire il bundle e timbrare un candidato. Per pubblicare da un checkout revisionato, esegui il comando seguente. Esegue nuovamente la build e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conserva il precedente checkout revisionato, il lock e gli asset per il ripristino. Un aggiornamento della sola Console non riavvia il demone, le applicazioni né i worker degli esperimenti. L'aggiornamento del codice backend rimane un'[operazione di manutenzione del demone](./daemon.md#updating-a-source-runtime) separata.

Console configura il motore dei grafici utilizzato da Prism con i renderer line/area e bar, le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni. Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungi ulteriori importazioni di grafici in `src/charts.ts` di Console quando introduci un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testa l'applicazione compilata in un browser dopo aver modificato le regole di chunking, non affidandoti soltanto a un codice di uscita positivo del bundler.

La suite di regressione del publisher include la sostituzione interrotta dell'HTML, gli asset delle schede già aperte, i conflitti di URL immutabili e la retention limitata. Eseguila con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura antecedente all'esistenza delle ricevute durevoli. Espandi **History before receipts · coverage and gaps** per visualizzare ogni intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati, l'ora di verifica, la precisione conservata e la cronologia precedente non disponibile. Questa vista utilizza le stesse evidenze di `omnitron node check`; consulta la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione, l'ora di verifica e la fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Tail dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, il tail in tempo reale effettua il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per polling e conserva fino a 2.000 righe nel browser. Una finestra satura viene contrassegnata esplicitamente: un picco può superare ciò che il tail visualizza. Usa un intervallo temporale storico e la paginazione per ottenere il registro completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di conferma di acquisizione/journal e del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di ingestione sano non garantisce che tutte le righe archiviate siano attualmente visibili sullo schermo.


### Release e deployment correnti {#releases-and-current-deployments}

La vista **Deployment state** su Releases e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia dei deployment. Mostra il conteggio effettivo delle applicazioni in esecuzione/configurate per ciascuno stack e la raggiungibilità dei nodi. L'ultimo deployment registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack. Gli amministratori possono aprire **Releases → Prune** per visualizzare l'anteprima della pulizia limitata al progetto o a livello di sistema (proteggendo le selezioni degli stack attivi) e confermare l'eliminazione con il digest SHA-256 `review` revisionato dell'anteprima. **Releases → Build** (`Project commit` e `Compare with`) e la preparazione delle release lato issuer convalidano OID Git completi in minuscolo (SHA-1 a 40 caratteri o SHA-256 a 64 caratteri), richiedono formati di oggetti Git corrispondenti tra il commit del progetto e la base di confronto e trattengono le ricevute di build o deployment i cui passaggi riportano `remoteOutcome === 'unconfirmed'`.

**History: test** è un'etichetta storica neutra. **Git: no remote branch** descrive un'osservazione sul controllo del codice sorgente al momento della build, non un deployment locale. I processi che non attestano la propria release corrente mostrano **Current release not reported**. Le letture fallite e i nodi irraggiungibili restano sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con copertura per nodo e motivazioni concrete per le evidenze mancanti o contrastanti. **Inspect installed files** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il proprio risultato con timestamp separato dall'identità di avvio: file installati modificati, release di base ambigue e backend dei nodi non supportati non diventano una release in esecuzione verificata. Gli entry point corrispondenti vengono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso read model; aggiungi `--inspect-installed` per eseguire lo stesso confronto su disco su richiesta. Consulta [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa interfaccia operatore dal terminale
- [Riferimento ai servizi](./services-reference.md) — tutte le RPC utilizzate dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a componenti UI selezionati (la maggior parte dell'interfaccia è realizzata con MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC sottostante per browser su cui si basa il client netron di Prism
