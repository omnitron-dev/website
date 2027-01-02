---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione giusta, interpreta insieme readiness e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Console web {#web-console}

La Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e la sua generazione. **Può servire traffico?** Esamina i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
la Console è in esecuzione, apri l'URL indicato nel report e accedi. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando status per una verifica in sola lettura.

Questa guida fa riferimento alla [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Interpretare un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio di una build di anteprima della Console.
Confronta lo stack, la readiness e le metriche. Seleziona un'immagine per aprirla a dimensioni reali.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di
   indicizzazione segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Da quel solo totale non puoi datare gli errori.
4. Usa **View logs** nella panoramica dell'applicazione per esaminare l'intervallo
   intorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il solo conteggio non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con il progetto
`sample` e lo stack `staging`. Se uno dei due nomi differisce dal target
corrente, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra un
riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Lo stato del processo e la readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda dei log segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato si riferisce all'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Seleziona **History**, quindi **Data** per i valori più recenti, medi e di picco. Un trattino indica che non c'è alcun campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Aggiungi ai segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Il cambio di pannello interrompe le letture in background del pannello precedente.

## Ambito del workspace e dello stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** opens the registry -> **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, le sue applicazioni e i suoi deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponiamo che entrambi i progetti `reports` e `billing` eseguano un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e nella barra laterale è attiva la voce **Applications**. Con accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per filtrare gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al suo progetto di build e può avere osservazioni provenienti da diversi stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il piè di pagina riepiloga l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali delle schede e delle righe posizionano la rimozione sul bordo iniziale, con spaziatura
aggiuntiva prima dei comandi ordinari. I piè di pagina delle schede mantengono questi comandi ordinari
raggruppati sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli con sola icona
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dopo un separatore. La navigazione da tastiera segue quell'ordine
ed Escape riporta al relativo trigger. Le finestre di conferma mantengono Annulla
prima della conferma esplicita dell'azione distruttiva. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

La Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente dal
cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera richiamano le azioni esistenti e preservano i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alle scorciatoie da tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Porta il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Up/Down, Home/End, Page Up/Down | Scorri le righe; Enter apre, Space seleziona, Escape riporta al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello al suo elenco file; passa tra A/B, anche su schermi stretti |
| File | Escape | Passa tra l'elenco file e i relativi controlli |
| Elenco file | Shift+Up/Down, Space, Ctrl/Cmd+A | Estendi la selezione, attiva/disattiva la selezione di un file, seleziona le voci caricate |
| File | Enter, Left/Right, Alt+Left/Right | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Delete | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Salta ai log più recenti visualizzati |
| Topologia | 0, 1 | Adatta il grafo alla vista, ripristina una scala leggibile |

Entrando in un pannello file con Tab dalla barra laterale, con F6 o tramite focus programmatico, si atterra sul
suo elenco file, esattamente come selezionando una riga con il puntatore. Tab passa quindi tra A e B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Il clic su un campo di input o un selettore ne preserva intenzionalmente il
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Consente anche di uscire dall'input SSH; in una finestra di dialogo dell'editor alterna schede, strumenti
e documento di quella finestra di dialogo, mai i controlli in background. Le loro altre scorciatoie e l'immissione di testo restano confinate a quella superficie;
la Console non intercetta i comandi digitati, il testo in fase di composizione o gli eventi di tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto in memoria ma nascosto
non può eseguire scorciatoie destinate a un'altra pagina.

La command palette utilizza `CommandPalette` di Prism; il comportamento condiviso per tabelle e ricerca
deriva da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni della Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti di ricerca
e aggiornamento esistenti possono esporre `data-console-command`; i workspace specializzati
registrano le azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener keydown globale. Mantieni la callback di ciascun comando
condivisa con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, lo stesso resolver
dell'infrastruttura, la stessa precedenza dell'ambiente e gli stessi riferimenti al vault dello stack usati dal builder di avvio.
La diagnostica in sola lettura utilizza metadati di bootstrap acquisiti e file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente delle applicazioni. I metadati
vengono preservati attraverso i passaggi di consegne tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file e ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Vengono estratti gli endpoint di database, Redis, S3 e dei servizi dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza di runtime indipendente.
Un endpoint loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi loopback remoti restano sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici per le applicazioni a
quelle visualizzate, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per esaminare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le
osservazioni degli stack remoti tra i vari progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti: le
connessioni arbitrarie create esclusivamente nel codice dell'applicazione non vengono dedotte e la configurazione
corrente può differire da quella di un processo non ancora riavviato. Un container verde
conferma lo stato di salute da esso segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio ai collegamenti e si ridispongono su una sola colonna sugli schermi
stretti. La selezione di un nodo evidenzia le relative connessioni; l'ispettore fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente che per caso si chiama `omnitron`.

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
- `public/` — risorse statiche distribuite così come sono
- `src/`
  - `main.tsx` — entrypoint
  - `app.tsx` — radice <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni della Console caricate in modo lazy
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli builtin di Node inclusi da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la command palette utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il demone verifica ogni operazione di lettura o azione quando la Console la richiama. Dopo l'accesso, è possibile aprire una risorsa tramite il suo workspace e nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un collegamento diretto alla prima pagina di destinazione accessibile senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di avviare la navigazione.

| Ambito | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Recupero proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Rilasci, Distribuzioni, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di un progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Una distribuzione remota apre lo stack che la segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account per ispezionare un processo e il permesso per avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Selezionate un progetto e uno stack per visualizzarne le applicazioni, comprese quelle rilevate su un nodo remoto. Nel workspace di sistema, l'inventario copre i processi di questo demone, raggruppati per progetto registrato in righe comprimibili **Per progetto** (che mostrano il conteggio dei problemi per progetto e i totali online, con un gruppo separato **Processi non assegnati**) e un selettore **Elenco** per confrontare affiancate tutte le applicazioni in base all'utilizzo delle risorse. Tornando dalla pagina di dettaglio di un'applicazione vengono ripristinati il workspace, la riga, i filtri di ricerca, la modalità di visualizzazione e i gruppi compressi.
Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la memoria residente segnalate per la selezione.

Valutate **Processo** e **Salute** insieme. Un'applicazione può essere online mentre il suo probe di integrità sta fallendo. **Salute sconosciuta** indica che il controller non dispone di alcuna rilevazione. Gli errori confermati e le applicazioni degradate compaiono per primi. Utilizzate il campo di ricerca delle applicazioni (**Filtra applicazioni**, Esc svuota il campo mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** riguarda esclusivamente le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, la Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegata direttamente dal workspace di sistema. Con i permessi appropriati, un nome locale apre l'applicazione corrispondente mentre un nome remoto apre lo stack che l'ha segnalata.

Espandete **Distribuzione delle risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e la freccia condividono un unico pulsante di attivazione/disattivazione. Chi utilizza la tastiera può selezionarlo con Tab e attivarlo o disattivarlo con Invio o Spazio. La scala segue la rilevazione più alta. La CPU può superare il 100% quando vengono utilizzati più core. Un aggiornamento non riuscito identifica l'origine dell'errore e mantiene gli ultimi valori disponibili. Prima della prima lettura riuscita dell'inventario, la Console mostra l'errore e propone **Riprova**. Il polling periodico viene sospeso quando la scheda del browser è nascosta.

### Elenco e dettaglio delle applicazioni {#apps-list--detail}

Aprite **Applicazioni** in un progetto. Ogni riga identifica una distribuzione e il relativo stack, stato del processo, integrità rilevata, istanze, PID, uptime, CPU e memoria. Potete cercare per nome dell'applicazione o dello stack, oppure filtrare per stato del processo. Azzerando questi filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati, lo stato delle build in modalità watch (**Watch disattivato**, **Watch non confermato**, tentativo di build rispetto alla generazione accettata e **Ultimo aggiornamento non riuscito rilevato qui** dopo il ripristino) e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente per il runtime selezionato e conservando i filtri precedenti dell'elenco quando si torna indietro. **Metriche** carica la cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le rilevazioni. Un meccanismo di protezione condiviso all'interno della scheda per i comandi in sospeso copre **Applicazioni**, il dettaglio dell'applicazione e **Topologia** (mantenendo un blocco in corso per singolo handle in modo che clic simultanei su un processo non possano duplicare i comandi, e richiedendo una nuova generazione di avvio — non soltanto una modifica del PID — per confermare **Riavvia**); gli errori restano circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, la Console consiglia di verificare lo stato del processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certo. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Aprite uno stack per ispezionarne il runtime. Il riepilogo mostra lo stato di prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato di salute della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche con una coda aggiornata) ed eventuali guasti rilevati o problemi di preservazione (`Not ready`). **Runtime** elenca le applicazioni e l'infrastruttura insieme a un selettore **Dettagli processo** che mantiene compresse le colonne PID, uptime e singola istanza finché non vengono richieste. **Rilasci e cronologia** carica in modalità lazy le prove di avvio e gli esiti registrati all'apertura ed esegue il polling dello stato del rilascio solo mentre è attivo. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore autorizzato a effettuare modifiche, questa scheda si chiama **Configurazione e azioni**. Avvio, distribuzione e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone agli operatori **Riprendi le app installate**. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova revisione. Vedere [Riprendi le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, presente sulla scheda di uno stack o nella sua pagina di dettaglio, apre un report di prontezza su richiesta. È separata da Avvia: non effettua mai il provisioning dei servizi, non avvia applicazioni, non esegue comandi di verifica della salute dei container né applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano l'orario di rilevazione, le singole motivazioni e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito conserva il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può risultare come creazione pianificata; un nome appartenente a un altro stack o una porta occupata costituisce un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnosi in sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate rimangono non verificate. Gli amministratori possono utilizzare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, e quindi ripetere la diagnosi. Si tratta di un permesso indipendente dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti, convalida la configurazione e il posizionamento, ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai l'istanza Docker di questa workstation come prova per un nodo remoto. Utilizzate la diagnostica dei nodi e `omnitron infra inspect project/stack` per ottenere le informazioni complementari su RPC e servizi host. Le credenziali del database, lo schema, le migrazioni e il corretto avvio dell'applicazione restano esclusi da questo controllo.

I rapporti relativi a stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **distribuzioni online / configurate**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il piè di pagina e la dashboard leggono stack e app dalla stessa risposta dell'inventario; risposte in ritardo non possono sostituire i contatori di un altro workspace. Le rilevazioni non riuscite mantengono i propri conteggi con un indicatore di dato obsoleto. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi anziché presentare come attivo uno stato non rilevato.

La scheda di rilascio di uno stack locale etichetta la propria scelta persistente come **Rilascio per il prossimo avvio**. Aprite **Distribuisci rilascio…** per verificare un rilascio. **Prepara rilascio** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni del candidato sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quel rilascio e stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i relativi processi correnti devono essere arrestati.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. Per prevenire avvii duplicati o nuovi tentativi accidentali mentre un avvio è in corso, la finestra di dialogo di distribuzione del rilascio combina un riferimento di invio sincrono con un marcatore `sessionStorage` per scheda e per operatore (`omnitron.submitted.*`) e mostra un timer in tempo reale del tempo trascorso (`role="timer"` con `aria-live="off"`, annunciando le fasi incerte tramite `aria-valuetext`). Quando un avvio restituisce `outcome.state === 'unconfirmed'`, la finestra di dialogo registra una `DeploymentObservation` associata ai 64 caratteri esadecimali `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` e `manifestSha256`, esegue il polling dello stato dello stack ogni 5 secondi e offre **Verifica stato di avvio** per controllare lo stack in esecuzione senza inviare nuovamente il comando di avvio. I commit dei probe di ripristino post-scrittura accettano OID Git completi in minuscolo (SHA-1 da 40 caratteri o SHA-256 da 64 caratteri) e sia il **Filtro stack** nell'intestazione sia i campi di input del ripristino utilizzano altezze e spaziature scalate in `rem`, in modo che le etichette non risultino tagliate con una dimensione del testo del browser al 200%. **Usa working tree…** compare sugli stack locali arrestati che consentono avvii dai sorgenti: avvia lo stack dalla relativa directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, attivate **Mantieni infrastruttura** per arrestare soltanto le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma rimane disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire alcun arresto. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestata**. Nessuna delle due modalità cancella il rilascio selezionato ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intenzione di avvio. Lo stato di salute corrente dell'applicazione e qualsiasi prova di rilascio proveniente dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da soli non possono stabilire che ogni processo in esecuzione abbia caricato quel rilascio. Vedere [Fissare uno stack locale](./releases.md#pin-a-local-stack) per la CLI e i limiti del recupero dei dati.

### Log {#logs}

Il visualizzatore globale include i log delle applicazioni locali e replicate. Seleziona l'handle esatto di una singola applicazione e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del daemon; scegliendo **Tutte le app** si rimuove questo filtro per applicazione.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasferisce sia l'applicazione sia il nodo di registro in `/logs?app=…&node=…`. Questo funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto sullo stato di salute e i singoli controlli di ciascuna applicazione, separatamente dallo stato del relativo processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e i tempi di ripetizione separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per elementi verificati e ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza non diventa mai una lettura fittizia di stato integro o di perdita zero.

La modalità live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti utilizzano `queryLogs`. Entrambe applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione della cronologia blocca entrambi i limiti `from` e `to` e rilegge la riga di confine in ogni pagina; se la cronologia si sposta sotto il cursore, Console invita ad aggiornare anziché saltare o duplicare voci. L'azzeramento dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata su schermi stretti e si espandono con Invio, Spazio o puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca corrisponde al testo letterale del messaggio nei record memorizzati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato sia nelle viste live sia in quelle storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato su classificazione come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo sorgente, i metadati strutturati e—quando è presente un `traceId`—passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; il flag `--grep` della CLI è un'espressione regolare. Usa **Cancella filtri** per azzerare i filtri di log attivi senza perdere l'area di lavoro selezionata.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` vedono anche **Reimposta cronologia** in **Log**. La conferma utilizza `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Verifica record di audit** nel caso in cui la risposta di conferma vada persa, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metriche** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket rappresentano rispettivamente medie su 10 secondi, 30 secondi e 1 minuto. Le etichette temporali utilizzano il fuso orario locale del browser; i valori in byte utilizzano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nell'area di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, contano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Le cronologie preservano l'identità della metrica, dell'applicazione e del nodo che ha effettuato la segnalazione. Gli alias degli stack remoti vengono risolti a partire dai deployment degli stack e dal registro dei nodi; un nome di applicazione corrispondente su un'altra macchina non viene incluso. I totali delle applicazioni sono l'impostazione predefinita; le linee dei processi figli sono opzionali (opt-in) e non devono essere sommate ai totali del processo padre.

- Seleziona il chip di una serie con il puntatore o la tastiera per nasconderla/mostrarla e confronta direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili su viewport mobili).
- **Dati** apre una tabella scorribile da tastiera con ultimo valore, media, picco, conteggio dei campioni e timestamp dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati diversi; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile. La diagnostica dello storage separa inoltre la limitazione intenzionale dell'archiviazione sotto pressione del disco (`sampledOut`, mostrata nei dettagli di stato senza avviso) dalle perdite per overflow del buffer (`droppedSamples`).
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente a livello di intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reimposta cronologia** da **Metriche** per visualizzare in anteprima e troncare la cronologia delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Verifica record di audit** disponibile se l'esito della risposta è sconosciuto.

Usa [Dashboard Builder](#dashboard-builder) in entrambe le aree di lavoro per comporre i pannelli. **Metriche** e **Dashboard Builder** condividono un unico lettore della cronologia, quindi modificare l'intervallo temporale non richiede di recuperare nuovamente l'inventario dei processi, i conteggi dei log o lo stato dello storage.

### Topologia {#topology}

L'azione **Area di lavoro** apre l'[editor dei target](./topology.md): bozze versionate, convalida del posizionamento, il pannello **Capacità delle repliche** (con **Aggiungi repliche alla bozza** quando è dichiarato `capacity` dello stack), evidenze delle connessioni e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi provisionati e il gateway dello stack selezionato. Gli archi rappresentano la proprietà o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nello spazio disponibile), anziché rimpicciolire ogni deployment all'interno della finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa rimangono nell'ispettore. I grafi delle dipendenze utilizzano corsie consumer/provider con una canalina di instradamento chiara; su schermi stretti diventano una sola colonna. I grafi privi di evidenze di dipendenza utilizzano una griglia compatta. L'ispettore Connessioni spiega le evidenze di ciascun collegamento.

La barra degli strumenti fornisce ricerca dei nodi, viste a grafo e a elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Adatta grafo** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina la tela per spostarti, esegui un pinch per fare zoom oppure tieni premuto Ctrl/Command mentre scorri per fare zoom. Quando la tela ha il focus, i tasti freccia spostano la vista, `+` e `-` modificano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e appare quando la tela dispone di spazio sufficiente, anche quando è aperto un ispettore.

Trascina una scheda per riposizionarla. Una scheda con focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla di più. **Blocca posizioni nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra i cicli di polling e i ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout adattivo. Cercare o selezionare un nodo lo porta nella vista a una scala leggibile. Spostare una scheda modifica solo la sua posizione sulla mappa.

I collegamenti dichiarati utilizzano porte distinte e si incurvano attorno alle schede interposte. Le dipendenze condivise utilizzano tracciati separati. Le connessioni tra schede nella stessa colonna utilizzano lo spazio libero accanto ad esse. Le tele ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per visualizzare le evidenze registrate. Se una scheda blocca un percorso, la sua relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafo sulle finestre ampie e un foglio modale sulle finestre strette. Le schede di Prism offrono panoramica, connessioni, configurazione, metriche e log disponibili. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del pannello. Le letture si aggiornano con il polling; la modifica dell'ambito cancella la selezione precedente. La capacità sconosciuta dell'host non viene visualizzata come indicatore. I controlli locali del ciclo di vita seguono i permessi di Console; le applicazioni remote restano gestite tramite il rispettivo stack proprietario.

### Container {#containers}

`/containers` nell'area di lavoro Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di proprietà registrate. **Totale locale** conta le righe in quell'ambito.

La selezione di uno stack remoto o di cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, lo stato di salute e la configurazione iniziale. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile ne mostra la copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato a runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso dei progetti. Le posizioni sconosciute mostrano uno stato di caricamento; le letture fallite spiegano l'errore e offrono Riprova. La pagina non considera mai i metadati dello stack non disponibili come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, stato di salute, porte pubblicate e ambito. **Non segnalato** non attesta la salute e **Non pronto** ispeziona l'ultimo probe nativo del container (`probeIssue`) indipendentemente dallo stato di salute aggregato di Docker. Apri **Verifica spazio** per ispezionare i margini dei volumi host, i limiti di scrittura MinIO (con protezioni per snapshot scaduti in modo da non poter riutilizzare stime obsolete) e le prenotazioni di batch di storage attive o in pausa. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ogni mutazione all'ID Docker esatto del container revisionato (`expectedContainerId`), mostrano l'avanzamento sul container interessato, riconciliano le risposte non confermate tra un aggiornamento e l'altro e impediscono azioni duplicate concorrenti così che un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una connessione RPC disconnessa significa che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata. Console mostra tale incertezza e non riesegue mai automaticamente la mutazione. Se anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare i ruoli e la proprietà. Un indicatore **Sola lettura** spiega le restrizioni di cluster o piattaforma; impostaci il focus per ispezionarne il motivo.

### Distribuzioni {#deployments}

Apri **Distribuzioni** nello spazio di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati tra i progetti. Scegli un progetto o uno stack per filtrare la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build o **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi sorgente, attore e release quando registrati. Ciò non dimostra cosa sia attualmente in esecuzione. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e i cui stati di successo non attestavano un deployment di artefatti. Il suo vecchio percorso di mutazione è disabilitato sia in RPC che nella Console; usa il flusso di lavoro release/stack per effettuare un deployment o tornare a una release precedente.

Le osservazioni di trasferimento seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico. **Dettagli del trasferimento** espone l'ID dell'operazione, l'ora di osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, raccolte in un elenco espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi di tutti gli spazi di lavoro. Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per andare direttamente ad **Avvisi attivi** all'indirizzo `/alerts#firing`. Questa funzione è disponibile anche da uno spazio di lavoro di progetto. Il collegamento nella barra di stato richiede il permesso di lettura per il riepilogo degli avvisi, gli avvisi attivi e le regole.

Le notifiche desktop e sonore utilizzano il permesso di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già attivo. Gli avvisi successivi di gravità pari o superiore a quella selezionata in **Impostazioni** possono inviarti una notifica da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione annulla le letture in sospeso. Una nuova sessione autorizzata riparte con il proprio elenco di avvisi attivi.

L'elenco attivo mostra fino ai 100 avvisi attivi più recenti, con relativa gravità, messaggio e ora di attivazione. Un avviso preso in carico rimane nell'elenco finché non si risolve. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione indica che non ci sono avvisi attivi. La presa in carico di un avviso e la modifica della relativa regola richiedono ciascuna il permesso corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un valore ottimistico `expectedRevision` in modo che le modifiche concorrenti falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un pannello unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) combina le notifiche di avvisi e flussi in un unico feed e sincronizza le conferme di lettura private per account tra le schede tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Lo spazio di lavoro selezionato filtra le definizioni in base ai rispettivi target attuali e le esecuzioni in base ai target salvati all'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito di destinazione. Una definizione con target in più stack compare in ciascuno spazio di lavoro corrispondente. Una ricevuta legacy con un solo progetto compare sotto **Tutti gli stack** per quel progetto. Le letture non riuscite nelle pagine successive mantengono il valore `page` corrente in `AdminDataTable` affinché **Pagina precedente** resti raggiungibile.

**Annulla esecuzione** mostra un avviso preventivo che ricorda agli operatori che un processo remoto può proseguire dopo l'annullamento e che l'annullamento non annulla le modifiche remote. Se la risposta RPC di annullamento va persa o fallisce, la Console aggiorna l'ID esecuzione e la pipeline originali (senza mai riprovare automaticamente l'annullamento) e visualizza lo stato osservato o l'indisponibilità insieme a un avviso per verificare il lavoro remoto sul nodo. Sia le righe della cronologia delle esecuzioni (anche senza accesso ai dettagli) sia i dettagli dell'esecuzione mostrano un avviso di verifica del lavoro remoto per le esecuzioni `cancelling`, `cancelled` e `interrupted`. Le esecuzioni con qualsiasi passaggio che segnala `remoteOutcome === 'unconfirmed'` degradano allo stato di avviso, trattengono le ricevute di conferma di build e deployment (mostrando **Non confermato** nell'attività di distribuzione), escludono i passaggi di build non confermati dall'ultimo passaggio di build completato ed etichettano gli esiti dei passaggi (`· Script exited`, `· Remote command exited` o `· Remote command unconfirmed`). Da un'esecuzione interrotta, usa **Ispeziona le ricevute remote** per verificare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato. La chiusura del pannello dei dettagli dell'esecuzione ripristina il focus da tastiera sul viewport della tabella della cronologia delle esecuzioni (o sul campo di ricerca) quando il polling in background rimuove l'esecuzione da un filtro attivo, e salta l'animazione di scorrimento in presenza di `prefers-reduced-motion: reduce`.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite con ambito di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. Navigando dal `traceId` di una voce di log si aprono e caricano direttamente le tracce corrispondenti in un'unica query, mantenendo il contesto di navigazione. L'elenco delle tracce esegue il polling di `queryTraces` ogni 15 secondi (mettendolo in pausa mentre la finestra dei dettagli della traccia è aperta, con aggiornamento manuale tramite il pulsante nella barra degli strumenti o `R`).

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, paginate a 10 righe per pagina tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un clic. Selezionando una riga di traccia si apre una finestra modale **Dettagli della traccia** che renderizza **`TraceTimeline`**, mostrando per ogni span servizio, operazione, barra temporale relativa, durata e chip di stato `ok` / `error`. Sopra l'elenco, **Mappa dei servizi** è compressa per impostazione predefinita dietro il proprio selettore; quando è espansa, esegue il proprio polling di `getServiceMap` ogni 15 secondi e tabula i conteggi delle chiamate da sorgente a destinazione, la latenza media e la percentuale di errori (evidenziata ogni volta che `row.errorRate > 0`).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ciascun nodo:
- Stato, nome host, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'orario dell'ultimo health-check registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura storica non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuotamento (drain), rimozione, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziali SSH inserita e blocca **Salva** finché una chiave elencata o una password non viene esplicitamente selezionata per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La rinomina di un nodo conserva le credenziali memorizzate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase memorizzata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi di chiave e passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti anziché presentare i vecchi esiti positivi come attuali) e le operazioni del destinatario pubblicizzate da quel backend; i filtri sui nodi non integri mantengono il focus durante l'analisi della diagnostica mirata. L'assenza di evidenze di partecipazione da un demone precedente viene mostrata come sconosciuta.

In **Nodi → Aggiornamenti gestiti dei backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione, un timer trascorso in tempo reale, i chip **Attuale al preflight** e `preflightSelectionRevision` sotto **Dettagli di proprietario e rollback**. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere **Applica il piano revisionato**. I parametri URL `?rollout=` ripetuti o vuoti vengono rifiutati con un ripristino a **Ultimo rollout**; una protezione per scheda tramite `sessionStorage` + stato in corso blocca i clic duplicati su pianificazione/applicazione durante la riconciliazione, scarta le ricevute obsolete o regressive (`discardSuperseded`), offre i controlli **Controlla stato** e **Segui richiesta** e aggiorna automaticamente la tabella dei nodi quando un rollout raggiunge uno stato terminale. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e dove si è interrotta l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Sia **Backup** (`/backups?tab=archives|operations`) che **Impostazioni** (`/settings?tab=sessions|security|notifications`) supportano URL `?tab=` salvabili nei segnalibri, la cronologia Indietro/Avanti del browser e il fallback consapevole dei permessi; **Impostazioni** carica le sessioni attive su richiesta. Ciascuna scheda si carica in modo indipendente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, fallimenti, conteggi di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID operazione e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né dimostrano l'idoneità al ripristino. Usa [`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi
mentre la scheda è visibile e rispecchiato dal selettore di workspace nell'intestazione. Consente di cercare
i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato
del progetto e l'identificativo di registro, il conteggio degli stack attivi rispetto al totale registrato
(separando le sorgenti di configurazione principali e importate), il percorso assoluto della directory,
gli stack abilitati e l'età della registrazione; selezionando la scheda si apre il workspace di quel
progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto
cambiano in modo concorrente.

Le azioni disponibili seguono i permessi `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera lo scaffold di un
  progetto iniziale sottoposto a revisione.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente
  contenente una configurazione Omnitron (dopo un'anteprima con
  `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — collega le configurazioni degli stack delle sottodirectory
  nel progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato
  ed elenca le configurazioni degli stack collegate.
- **Rimuovi registrazione** (`removeProject`) — annulla la registrazione del progetto senza
  eliminare alcun file o risorsa conservata su disco, mostrando i motivi di blocco
  (incluso `runningStacks > 0`) quando la rimozione è bloccata.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un daemon. **Host** seleziona il daemon connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono presenti nell'URL. Ogni lettura identifica l'host che ha inviato il report, l'orario di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna snapshot di sistema** per un'unica osservazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato hardware e la capacità del filesystem rimangono visibili in modo indipendente. Puoi vedere quanti membri di un mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnostica di un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot tramite la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta la credenziale mesh, la pagina indica il nome del nodo e il permesso da verificare. Un `viewer` può selezionare un nodo. La credenziale del nodo può rispondere esclusivamente per il proprio host.

Carico della CPU, memoria allocata (committed), il punto di mount più pieno e il throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del daemon, la memoria del processo, la build segnalata e il carico espandibile per singolo core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i relativi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati, il tasso aggrega le interfacce esterne attive una volta che i campioni sono disponibili. I peer meno recenti segnalano il proprio ambito originale di campionamento di rete.

Uno snapshot parziale indica ogni collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. CLI e agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Costruttore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Modifica layout**. **Aggiungi pannello** consente di scegliere conteggi delle applicazioni e totali delle risorse, cronologia conservata di CPU o memoria, errori e riavvii, runtime del controller oppure avvisi attivi. Imposta il titolo, la larghezza e il nome esatto facoltativo dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti
da tastiera con protezione dai conflitti rispetto a modifiche concorrenti del layout) o
rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Dati** di un grafico apre le osservazioni esatte sottostanti. I grafici storici utilizzano campioni conservati con i loro timestamp originali. I campioni mancanti lasciano delle interruzioni. Una sorgente non disponibile o un permesso mancante compaiono sul pannello interessato. Una richiesta di avvisi fallita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra storica la legge una sola volta. **Aggiorna** richiede un'ulteriore osservazione.

**Opzioni dashboard → Impostazioni** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **Nuova dashboard** avvia una bacheca vuota. **Duplica** crea un layout indipendente. **Esporta layout** e **Importa layout** trasferiscono JSON con controllo di versione tra browser. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout sono salvate in questo browser. Se l'archiviazione rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account connesso e le preferenze di avviso
locali al browser:

- **Generali** — mostra il profilo dell'account corrente (nome utente, nome visualizzato,
  ruolo, ID utente) insieme alla scheda **Runtime backend** (`BackendRuntimeCard`).
- **Sicurezza** — cambio password autonomo validato lato client con
  `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessioni** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`,
  contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite
  `OmnitronAuth.signOut` e fornisce **Revoca tutte le altre** quando è attiva più di un'altra
  sessione.
- **Notifiche** — selettori locali al browser (`localStorage`) per le notifiche desktop
  (che richiedono l'autorizzazione `Notification` del browser all'attivazione), gli avvisi
  sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`,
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
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione rimangono credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nell'interfaccia utente {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del daemon (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste una matrice dei ruoli mantenuta separatamente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; la pagina `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli e finestre di dialogo di modifica | Nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra i permessi sui metodi dell'account corrente; i controlli degli account amministratore richiedono i propri permessi |
| Workspace SSH | Solo amministratori, con controlli sulla sessione attiva e sulla titolarità per ogni operazione |
| Impostazioni | Preferenze dell'account/sessione correnti e cambio password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza l'ingresso di autenticazione solo-guardia di Prism. Una verifica mancante o fallita non concede nulla. Il daemon applica autonomamente ogni richiesta. Consulta [Accesso alla Console](./access.md) per limiti e punti di estensione.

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

I canali sono validati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — i nomi sconosciuti restituiscono `400 Bad Request`), e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` utilizzano il trasporto HTTP sotto `/netron/` (distinguendo le cadute di trasporto ambigue dai fallimenti confermati tramite `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp effettua la sottoscrizione tramite un singolo `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso.
La barra di stato mantiene una sottoscrizione per tutta la durata della Console autenticata,
incluso l'accesso diretto a Accesso, File o Terminale. Le sottoscrizioni delle pagine condividono
la stessa connessione; lasciare una pagina non disconnette la barra di stato.

**Live** indica che sia l'autenticazione sia la sottoscrizione agli eventi sono riuscite.
**Polling** indica che il push non è disponibile e che gli aggiornamenti sono forniti da un polling limitato.
Il rilascio dell'ultimo consumatore ripristina immediatamente lo stato della connessione; una pagina
precedentemente connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le relative sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite effettua il proxy verso il daemon per suo conto (vedi `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP del daemon) e `/ws` → il trasporto WebSocket Netron del daemon su `:9802`. Il daemon deve essere già in esecuzione (`omnitron up`).

Il server di sviluppo è deliberatamente attestato su `9810`, al di fuori di `9800`–`9803`. In precedenza richiedeva `9802` — la porta WebSocket del daemon — quindi non poteva avviarsi mentre il daemon con cui deve comunicare era in esecuzione, e il suo stesso proxy `/ws` puntava su se stesso. Accedi con lo stesso account usato per la build di produzione: la migrazione `001_initial_schema` inizializza un singolo utente `admin` con password `admin` al primo avvio del daemon, e la password deve essere cambiata tramite Impostazioni → Sicurezza prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché questo seed rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché la verifica delle credenziali non conferma che il seed non è più accettato; anche una verifica non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito direttamente dal daemon: `omnitron webapp start` avvia un container `omnitron-nginx` che monta `dist/`, lo serve su `:9800` ed effettua il reverse proxy di `/netron/*` verso il listener HTTP del daemon (`:9801`) e di `/ws` verso il relativo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione mentre Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates) dalla radice del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva backend e frontend insieme quando una modifica aggiunge servizi RPC. `OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master; la sola copia degli asset del browser non può attivarli. Pianifica il riavvio del daemon tenendo conto dei carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi commuta gli asset serviti. Mantieni disponibile il frontend precedente per il rollback.

Prima del riavvio, registra lo stato di ogni applicazione e lo stato dei processi figli, non solo il conteggio aggregato dei servizi online. Verifica che gli eseguibili nativi esistano ancora, che il grafo delle dipendenze installato risolva l'istanza Titan prevista e che i controlli di runtime immutabili vengano superati. I processi a lunga esecuzione possono rimanere sani anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Preserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database, i lockfile e gli artefatti effettivi delle dipendenze. Una revisione dei sorgenti o un manifest di hash da soli non possono ricostruire un runtime collegato in sviluppo e non archiviato. Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze; registra una continuazione distinta e conserva i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`, confronta ogni processo precedentemente in esecuzione con la baseline e controlla lo stato di salute delle applicazioni oltre allo stato dei processi. Esercita le viste admin, operator e viewer, la revoca delle sessioni e una connessione SSH verificata in modo indipendente. Verifica che le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account di test temporanei e chiudi le shell di test al termine della verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Riporta se il container della console è in esecuzione / sano |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (avviandola prima se ferma) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un singolo risultato strutturato e senza testo di avanzamento. Un'operazione successiva fallita dopo un avvio riuscito viene riportata come `outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente arrestata. Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container; vedi [Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del workspace per tornare a un progetto. L'apertura di un link verso un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore nella lettura iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un successo precedente, le pagine che conservano l'ultima osservazione la contrassegnano come obsoleta. Il rifiuto dell'accesso cancella le letture protette nella vista interessata. Una risposta tardiva dalla vista precedente non può ripopolarla. Verifica il workspace corrente e i permessi prima di riprovare.

## Caratteristiche delle prestazioni {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e lo store realtime `zustand` condiviso applica gli eventi inviati in push; nessun layer di cache TanStack/React Query. `usePolledResource` e `usePollingEffect` associano il polling in `useLayoutEffect` (aggiornando i ref delle callback solo dopo i render eseguiti) in modo che React `<Suspense>` scolleghi i timer e metta in pausa le letture in background mentre una vista è sospesa o nascosta, e i lettori di inventario montati restino disponibili durante i poll in fase di layout.
- **WebSocket** per i subscriber di `OmnitronEvents` — un socket `DaemonWsClient` per scheda.

## Aggiunta di una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina sotto `src/pages/` e registra la relativa rotta lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e il route guard leggono la stessa definizione. Usa il builder condiviso degli URL di workspace per i link alle risorse.
3. Effettua le letture tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati del progetto e `usePolledResource` per letture aggiornate in modo indipendente.
4. Esercita l'accesso diretto, i cambi di workspace e il ruolo meno privilegiato che può utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Memorizzare segreti in `localStorage`.** Usa solo il token di autenticazione; per i segreti veri e propri, il posto giusto è `OmnitronSecrets` del daemon.
- **Fare polling invece di sottoscriversi.** Quando `OmnitronEvents` emette già la modifica, usalo — risparmia al daemon molti roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni rotta protetta dovrebbe trovarsi sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina divergono nel tempo.
- **Chiamare il daemon direttamente con `fetch`.** Usa i proxy dei servizi tipizzati da `src/netron/client.ts` — trasportano il bearer token e ti offrono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) fornisce schede terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita CLI/backend condiviso tramite Xec. Viene caricato in modo lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare i ruoli e revocare le sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query sulla directory degli account non restituiscono mai hash delle password né segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per l'orientamento e la navigazione. Un'intestazione di primo livello nascosta e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I breadcrumb padre usano il routing lato client, così la navigazione tra le sezioni preserva i workspace montati e le relative sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb padre puntano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con il relativo workspace e filtro originali.

La shell dell'applicazione occupa la viewport disponibile. Intestazione, navigazione e barra di stato rimangono all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I riquadri SSH e l'area della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo però visibili la connessione e lo stato di salute dell'applicazione. I token del tema Prism forniscono i colori per sfondo del terminale, testo, cursore e selezione.


### Feedback per le operazioni {#feedback-for-operations}

Il lavoro avviato dall'utente risponde immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Si tratta di indicatori di attesa, non di stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza un aggiornamento vocale ogni secondo; le preferenze per la riduzione del movimento vengono rispettate.

Connessione e chiusura SSH, apertura e salvataggio di file, controlli di trasferimento, modifiche a account e ruoli, importazioni di stack, letture, pianificazioni e modifiche della topologia, salvataggi delle definizioni di automazione, pulizia delle release e aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte e file dal daemon; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, stato di attesa veritiero, risultato confermato oppure errore azionabile e dettagli su richiesta. Mantieni il feedback primario accanto al controllo di avvio; evita banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo né una percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non rappresentano una modalità di interazione aggiuntiva.

CLI e agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono l'accesso negato (403), l'identità persa (401), i conflitti (409) e l'autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto per l'automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile indicatore laterale di livello e un contesto allineato separato da divisori sottili. I messaggi multiriga conservano le interruzioni di riga e i token lunghi vanno a capo all'interno della viewport. Sulle finestre strette il messaggio si sposta sotto l'ora, l'applicazione e il livello, e i campi dei metadati si impilano verticalmente.

**Invio** o **Spazio** sulla riga la espandono. **Esc** comprime l'evento e riporta il focus sul controllo di apertura. I campi applicativi, i timestamp di evento e acquisizione, lo stream sorgente, il trace e le etichette rimangono leggibili senza dover aprire una scheda JSON. **Raw event** espone il record originale completo, inclusi la sequenza di acquisizione e i metadati di ricezione. **Copia JSON** copia quel record e segnala un eventuale errore degli appunti offrendo un fallback con testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi `Table` e `AdminDataTable` di Prism contengono lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su una regione di tabella con nome per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane all'esterno delle righe scorrevoli e si riorganizza quando il suo contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative larghe una larghezza minima leggibile anziché comprimere le colonne nella finestra.

Audit è una cronologia accessibile ai soli amministratori delle azioni del control plane tra i progetti; il selettore del workspace non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere ora esatta, risorsa, origine e dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Esc comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Local client** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **System** (l'azione propria del daemon), **Service** (un altro principal del control plane) e **User** (un account della Console). L'identità completa memorizzata resta disponibile nei dettagli; un badge non inventa un nome utente né fonde principal distinti.

**Load older** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina i pareggi di timestamp per ID e confronta i timestamp all'interno di PostgreSQL, così la minore precisione dei timestamp di JavaScript non può saltare record. **Resume** o **Refresh** torna alla pagina più recente. Un cursore eliminato richiede l'aggiornamento; una cronologia non disponibile non viene rappresentata come un registro sano e vuoto. I dettagli strutturati sono limitati e le credenziali vengono oscurate sia in scrittura sia in lettura, inclusi gli array annidati provenienti da record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state memorizzate.

Access utilizza un menu compatto per le azioni sugli account, un riferimento comprimibile ai ruoli e una ricerca dei permessi azzerabile con uno stato esplicito di mancata corrispondenza. I permessi continuano a provenire dal daemon; la riorganizzazione visiva non modifica le policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono le viewport piccole usando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe nei menu vanno a capo, le coppie di campi nei moduli si impilano sulle finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera al proprio elemento attivatore quando vengono chiuse. Apri una finestra di dialogo di conferma per riesaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione del workspace utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di menu hanno una spaziatura simmetrica attorno ai divisori e il menu scorre nella viewport come un'unica regione da tastiera. I tasti freccia spostano tra le voci; Home/End raggiungono le estremità. **Add project** apre il modulo di registrazione esistente ed è disponibile solo con `OmnitronProject.addProject`; l'apertura del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia quelli colocati in `webapp/src` utilizzando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` da Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori usano **Pipelines** per modificare le dipendenze dei task, selezionare i target di esecuzione e verificare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare l'effetto proposto prima di attivare il grafo nel workspace selezionato. [Creare un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori locali basati su sottoscrizione. Nel workspace di sistema un'intervista può consigliare uno starter di progetto. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. Bozze, allegati e invii in sospeso rimangono isolati nella conversazione originale e gli ID target di query duplicati vengono rifiutati. L'operatore esamina la proposta. La creazione dei file e il deploy utilizzano le autorizzazioni e il processo di revisione dei rispettivi servizi. [Provare Agent Studio](./studio.md#try-agent-studio)

## Configurazione di watch {#watch-configuration}

La riattivazione di watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato di watch dei file watcher classici.

Le letture delle definizioni, le build iniziali e le ricompilazioni in watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto all'entry point sorgente. Non dipendono dalla directory di lavoro del processo controller. Il codice sorgente dei pacchetti del workspace viene compilato secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[File](./files.md) mette a disposizione due posizioni indipendenti sui nodi organizzate in schede, editing testuale con verifica della versione e copie durevoli tra nodi. Le schede Prism e le viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo all'apertura di un documento. Le finestre strette mantengono entrambi i pannelli dietro uno switch A/B. L'export predefinito è `/`, limitato dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può limitare le radici, renderle di sola lettura o disabilitarne l'accesso. La selezione di una directory espone le modalità esplicite archive-file e pack-and-restore, con formati verificati sui nodi scelti. L'avanzamento del trasferimento distingue snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione di riprova dedicata.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti di trasporto esportati da `@omnitron-dev/omnitron/dto/services`, insieme ai contratti interni isolati per l'avvio dei servizi (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` in `shared/dto/internal-service.ts`). La copertura dei backup, le query di audit, lo stato di salute dei nodi, l'avanzamento del rollout e l'avanzamento delle build di release sono dichiarati nello strato DTO comune; le implementazioni del daemon consumano le stesse definizioni. Le esportazioni dei tipi di servizio esistenti rimangono disponibili per compatibilità. Il typechecking della Console non carica moduli del daemon, del database, dei comandi, dei servizi o delle implementazioni di runtime, e un test di regressione sul grafo del compilatore verifica l'intero grafo dei file risolti della Console utilizzando lo stesso compilatore `@typescript/native` invocato da `build-console`.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il typecheck e
la build in una directory temporanea prima della pubblicazione. `omnitron webapp build`
utilizza lo stesso percorso e non permette mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono acquisiti prima che il nuovo HTML venga sostituito in modo atomico, mentre
la directory montata rimane al suo posto. Gli URL esistenti non possono cambiare i propri byte.
Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni;
la pulizia rimuove solo i file registrati nel suo registro di pubblicazione i cui byte sono
rimasti invariati, senza mai eliminare file non correlati. Il registro e un lock esclusivo
in scrittura si trovano accanto a `dist`, al di fuori della web root. Un publisher terminato forzatamente lascia un lock
con il proprio PID per l'ispezione; verificare che il processo sia terminato prima di rimuoverlo.

Il freezer di runtime rifiuta un pacchetto che contiene una directory `webapp` priva di
`webapp/dist/index.html`. Includere la Console precompilata completa prima del congelamento;
un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime
sigillato per aggiungere asset mancanti: preparare un artefatto completo, verificarlo, quindi
attivarlo tramite il workflow di [passaggio di consegne del backend](./backend-handoff.md) e
riconciliare il container della Console con `omnitron webapp start`.

Solo le risposte riuscite degli asset vengono memorizzate nella cache: gli URL con hash del contenuto sono immutabili;
gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi
i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò impedisce che un file
temporaneamente mancante mantenga un browser su una route in errore dopo il ripristino. I browser
che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. La Console confronta il proprio ID di build con la
versione in `/console-version.json` tramite il
[monitoraggio degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices).
Due notifiche propongono **Reload** per motivi diversi.

- **Console update available.** Il server ha segnalato un ID di build diverso.
- **This page could not load.** Impossibile caricare una risorsa. Verificare la
  connessione prima di dare per scontato che sia disponibile una nuova build.

Una route fallita lascia montati gli editor e i terminali aperti. Salvare la bozza
e verificare eventuali operazioni in sospeso prima di selezionare **Reload**. La protezione
per le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. La Console
non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti di Omni, utilizzare `pnpm exec xec build-console --out-dir`
con una nuova destinazione per verificare, eseguire il bundle e timbrare un candidato. Per pubblicare
da un checkout revisionato, eseguire il comando seguente. Questo riesegue la build
e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conservare il precedente checkout revisionato, il lock e gli asset per un eventuale ripristino. Un aggiornamento della sola Console non riavvia il
daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane un'
[operazione di manutenzione del daemon](./daemon.md#updating-a-source-runtime) separata.

La Console configura il motore di grafici utilizzato da Prism con i renderer a linee/aree e a barre,
le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni.
Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungere ulteriori import di grafici in
`src/charts.ts` della Console quando si introduce un altro tipo di grafico. I chunk MUI/Emotion
preservano l'ordine di inizializzazione dei sorgenti; testare l'app compilata in un browser dopo
aver modificato le regole di chunking, non limitandosi al codice di uscita positivo del bundler.

La suite di regressione del publisher copre la sostituzione HTML interrotta, gli asset
delle schede già aperte, i conflitti di URL immutabili e la conservazione limitata. Eseguirla con
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura precedente
all'esistenza delle ricevute durevoli. Espandere **History before receipts · coverage and gaps**
per visualizzare ogni intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati,
l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile.
Questa vista utilizza le stesse evidenze di `omnitron node check`; consultare la
[procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione,
l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile;
nessun avviso irrisolto viene cancellato da una lettura positiva della coda corrente.


### Live log tail e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione inizia con un massimo di 200 voci di log. Con un cursore, il
live tail esegue il polling a intervalli di due secondi con una finestra limitata fino a 50
eventi corrispondenti per poll e conserva fino a 2.000 righe nel browser. Una finestra riempita
viene contrassegnata esplicitamente: un picco improvviso può superare quanto mostrato dal tail. Utilizzare un
intervallo temporale storico e la paginazione per accedere al record completo conservato nel database,
inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal
e di conferma del database descrivono l'archiviazione durevole indipendentemente da
questa visualizzazione limitata. Un indicatore di acquisizione integro non implica che ogni
riga archiviata sia attualmente visibile sullo schermo.


### Release e distribuzioni correnti {#releases-and-current-deployments}

La vista **Deployment state** su Releases e nei dettagli dello stack combina l'inventario esistente
del progetto con la cronologia delle distribuzioni. Mostra il conteggio effettivo delle applicazioni
in esecuzione/configurate per ciascuno stack e la raggiungibilità dei nodi. L'ultima distribuzione
registrata è datata e collegata separatamente. Il conteggio degli artefatti archiviati dal controller
utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack.
Gli amministratori possono aprire **Releases → Prune** per visualizzare l'anteprima della pulizia limitata al progetto o
a livello di sistema (proteggendo le selezioni degli stack attivi) e confermare l'eliminazione
tramite il digest SHA-256 `review` revisionato dell'anteprima. **Releases → Build**
(`Project commit` e `Compare with`) e la preparazione delle release dell'issuer convalidano
OID Git completi in minuscolo (SHA-1 a 40 caratteri o SHA-256 a 64 caratteri), richiedono
formati di oggetti Git corrispondenti tra il commit del progetto e la base di confronto, e
trattengono le ricevute di build o di distribuzione i cui passaggi riportano
`remoteOutcome === 'unconfirmed'`.

**History: test** è un'etichetta storica neutra. **Git: no remote branch** descrive
un'osservazione del controllo sorgente al momento della build, non una distribuzione locale. I processi che
non attestano la propria release corrente mostrano **Current release not reported**. Le letture
fallite e i nodi non raggiungibili rimangono sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso
del workspace; il cambio di progetto scarta le risposte tardive provenienti dal vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia delle distribuzioni, con la copertura
per singolo nodo e motivazioni concrete per evidenze mancanti o in conflitto. **Inspect
installed files** avvia un confronto esplicito in sola lettura con gli archivi conservati.
L'azione mostra l'avanzamento e mantiene il risultato con timestamp separato dall'identità
di avvio: file installati modificati, release di base ambigue e backend dei nodi
non supportati non diventano una release in esecuzione verificata. Gli entry point corrispondenti sono
contrassegnati come controlli parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungere
`--inspect-installed` per eseguire lo stesso confronto su disco su richiesta. Consultare
[Release e verifica](./releases.md#understand-what-is-built-and-what-is-running)
per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa superficie operativa da terminale
- [Riferimento dei servizi](./services-reference.md) — ogni RPC consumata dalla
  webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC
  `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a
  componenti UI selezionati (la maggior parte della UI è basata su MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC
  browser sottostante su cui si basa il client netron di Prism
