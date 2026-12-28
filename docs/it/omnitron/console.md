---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Individua l'applicazione corretta, interpreta insieme readiness e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Console web {#web-console}

La Console aiuta a rispondere a due domande distinte. **Il processo è online?**
Controllane l'istanza e la generazione. **È in grado di servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
la Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è arrestata.
Usa il comando `status` per una verifica in sola lettura.

Questa guida segue la [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot utilizzano dati di esempio provenienti da una build di anteprima della Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensione intera.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda di
   indicizzazione segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del
   processo. Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non è possibile datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di valutare un riavvio. Il conteggio da solo non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con progetto
`sample` e stack `staging`. Se uno dei due nomi differisce dal tuo target attuale,
cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra un
riavvio e l'altro. Controlla questi tre pannelli prima di trarre conclusioni.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi e guasti. Se il report è scaduto o l'aggiornamento è fallito, controlla il timestamp prima di fare affidamento sui risultati precedenti. |
| **Logs** | La coda dei log segue l'handle locale dell'applicazione. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare i dati una sola volta. |
| **Metrics** | L'aggregato riguarda l'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, quindi **Data** per i valori più recenti, medi e di picco. Un trattino indica l'assenza di un campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Puoi salvare nei segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca rimane fuori dall'URL.
Cambiare pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano il corrispondente inventario.

Ad esempio, supponiamo che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla vista **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attiva nella barra laterale. Con l'accesso all'inventario, il breadcrumb superiore apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento della pagina identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace da cui provenivi.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da più stack. La selezione di uno stack restringe tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il footer riassume l'ambito corrente. Su schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul bordo iniziale, con spazio
aggiuntivo prima dei comandi ordinari. I footer delle schede mantengono questi comandi ordinari
uniti sul bordo finale e i gruppi vanno a capo su schermi stretti. I controlli con sola icona
identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
poi i comandi distruttivi in fondo dietro un separatore. La navigazione da tastiera segue questo
ordine ed Escape riporta al relativo elemento attivatore. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
controlli di ruolo, restrizioni di proprietà, stati disabilitati o passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

La Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile contrassegna il controllo attivo; la selezione dei file è indipendente dal
cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli dei permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Porta il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce azionano schede e menu |
| Tabelle | Su/Giù, Home/Fine, PagSu/PagGiù | Scorri le righe; Invio apre, Spazio seleziona, Escape torna al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello sul relativo elenco file; alterna A/B, anche su schermi stretti |
| File | Escape | Passa tra l'elenco file e i relativi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, seleziona/deseleziona un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Salta ai log più recenti visualizzati |
| Topologia | 0, 1 | Adatta il grafico, ripristina una scala leggibile |

Entrando in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico si atterra
sul relativo elenco file, esattamente come selezionando una riga con il puntatore. Tab alterna quindi A/B.
Escape entra negli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Fare clic su un campo di input o selettore ne preserva intenzionalmente il
comportamento nativo. F6 sposta il focus tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra editor scorre ciclicamente tra le schede, gli strumenti
e il documento di quella finestra, mai tra i controlli in background. Le altre scorciatoie e l'input di testo rimangono su quella superficie;
la Console non intercetta comandi digitati, composizione del testo o eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace Files o SSH mantenuto in memoria e nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette utilizza Prism `CommandPalette`; il comportamento condiviso di tabelle e ricerca
deriva da Prism `TableViewport` e `SearchInput`. Le nuove sezioni della Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti di ricerca/aggiornamento
esistenti possono esporre `data-console-command`; i workspace specializzati
registrano azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener globale `keydown`. Mantieni il callback di ciascun comando
condiviso con il relativo controllo a puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi e container con le relazioni configurate.
`OmnitronProject.getTopology` utilizza le stesse definizioni delle applicazioni, il resolver dell'infrastruttura,
la precedenza delle variabili d'ambiente e i riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura usa i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il sorgente applicativo. I metadati
vengono preservati attraverso i passaggi tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
le dipendenze da file/ambiente vengono comunque mostrate e la copertura viene contrassegnata come incompleta.
Estrae endpoint di database, Redis, S3 e servizi dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza di runtime indipendente.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti restano sul loro nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici per applicazione alle
sole applicazioni che visualizza, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni
degli stack remoti tra i vari progetti; un workspace di progetto restringe tale inventario. Questa non è una traccia di pacchetti: le connessioni
arbitrarie create solo all'interno del codice applicativo non vengono inferite e la configurazione corrente
può differire da quella di un processo non ancora riavviato. Un container verde
conferma lo stato di salute segnalato dal container stesso, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie di consumer e provider lasciano spazio per i collegamenti e si ridispongono su una colonna su schermi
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
| Grafici | Prism `Chart` / `useChart` (ApexCharts caricato in modo lazy) |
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
  - `pages/` — sezioni della Console caricate in modo lazy
  - `components/` — blocchi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i moduli Node builtin importati da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la command palette utilizzano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Workspace**, **Delivery**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione fornisce un comando etichettato **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra il nome utente e il ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** ed **Esci**. Il daemon verifica ogni lettura o azione nel momento in cui la Console la richiama. Dopo l'accesso, apri una risorsa tramite il suo workspace e nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di indisponibilità con un collegamento diretto alla prima pagina iniziale accessibile senza rieseguire le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima della navigazione.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Workspace SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Recupero proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Release, Deployment, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione locale di un progetto si apre nella sezione **Applicazioni** del progetto stesso. Un deployment remoto apre lo stack che lo segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e quello di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Scegli un progetto e uno stack per visualizzarne le applicazioni, incluse quelle osservate su un nodo remoto. Nel workspace di sistema l'inventario copre i processi di questo daemon. Il riepilogo conta le applicazioni online e gli stack in esecuzione e calcola il totale della CPU e della memoria residente segnalate per la selezione.

Leggi insieme **Processo** e **Salute**. Un'applicazione può essere online mentre il suo probe di integrità fallisce. **Salute sconosciuta** indica che il controller non dispone di alcuna osservazione. I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**; Escape cancella mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto pari a zero per CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. **Metriche** è collegata direttamente anche dal workspace di sistema. Con i permessi appropriati, un nome locale apre quell'applicazione e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione delle risorse** per confrontare i sei valori più elevati di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e l'icona chevron condividono un unico selettore. Gli utenti da tastiera possono raggiungerlo con Tab e attivarlo/disattivarlo con Invio o Spazio. La scala segue il valore più alto. La CPU può superare il 100% quando sono in uso più core. Un aggiornamento non riuscito identifica la sorgente e conserva le ultime letture disponibili. Prima della prima lettura riuscita dell'inventario, Console mostra l'errore e propone **Riprova**. Il polling periodico si mette in pausa in una scheda nascosta.

### Elenco e dettaglio delle applicazioni {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica un deployment e il relativo stack, lo stato del processo, la salute osservata, le istanze, il PID, l'uptime, la CPU e la memoria. Cerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri si ripristina l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati e i controlli di integrità. **Log** mostra le voci di log e i filtri di livello, aprendosi direttamente per il runtime selezionato e conservando i precedenti filtri dell'elenco al ritorno. **Metriche** carica la propria cronologia all'apertura. Gli operatori con i permessi corrispondenti possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione, oppure aggiornare le osservazioni. Ogni riga convalida il proprio handle applicativo qualificato e mantiene un blocco sincrono in-flight per handle, in modo che clic simultanei su un processo non possano duplicare i comandi mentre le altre righe restano reattive; gli errori rimangono circoscritti a quel progetto, stack e handle. Se un comando va in timeout o perde la conferma RPC, Console consiglia di controllare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certezza. Le azioni remote sul ciclo di vita appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, inclusi lo stato del runtime, le applicazioni online e configurate e il numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra la prontezza, la copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), lo stato della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche in presenza di una coda corrente) e qualsiasi guasto osservato o problema di preservazione (`Not ready`). **Runtime** elenca applicazioni e infrastruttura insieme a un selettore **Dettagli processo** che mantiene compresse le colonne PID, uptime e singola istanza finché non vengono richieste. **Release e cronologia** carica in modo lazy le evidenze di avvio e gli esiti registrati all'apertura ed esegue il polling dello stato della release solo mentre è attiva. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore abilitato a una modifica consentita, questa scheda è **Configurazione e azioni**. Avvio, deploy e arresto utilizzano i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato offre agli operatori **Riprendi le app installate**. La pagina di dettaglio mostra la ricevuta di ciascun target, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o una ricevuta legacy, **Rivedi nuovo arresto…** apre l'inventario per una nuova revisione. Vedi [Riprendi le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda stack o sulla relativa pagina di dettaglio, apre un report di prontezza su richiesta. È separato da Avvia: non esegue mai il provisioning dei servizi, non avvia app, non esegue comandi di health check dei container e non applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano un orario di osservazione, i singoli motivi e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito mantiene il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può essere una creazione pianificata; un nome appartenente a un altro stack o una porta occupata costituisce un blocco. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnosi di sola lettura utilizza le dichiarazioni di bootstrap salvate e la configurazione statica corrente dell'app. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati e quindi ripete la diagnosi. Questo è un permesso indipendente dalla visualizzazione del report.

La prima implementazione verifica i prerequisiti locali di Docker. Per gli stack remoti, convalida la configurazione e il posizionamento ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non usa mai il Docker di questa workstation come prova per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per le evidenze complementari su RPC e servizi dell'host. Credenziali del database, schema, migrazioni e avvio riuscito dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **deployment online / configurati**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, e sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottiene `0/1` e `0/6`. Il footer e la dashboard leggono stack e app dalla stessa risposta d'inventario; risposte tardive non possono sostituire i contatori di un altro workspace. Le osservazioni non riuscite mantengono i rispettivi conteggi con un indicatore di dato obsoleto. Il menu del workspace mostra i totali degli stack configurati per i progetti inattivi anziché presentare uno stato non osservato come attivo.

La scheda release di uno stack locale etichetta la propria scelta durevole come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della candidata sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre il target quando i suoi processi correnti devono essere arrestati.
Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. **Usa albero di lavoro…** compare sugli stack locali arrestati che consentono avvii da sorgente. Avvia lo stack dalla relativa directory registrata e modifica la scelta per i riavvii futuri.

In **Rivedi arresto…**, attiva **Mantieni infrastruttura** per arrestare solo le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo l'uscita delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma resta disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire alcun arresto. I container mantenuti restano visibili nella diagnostica del runtime anche quando lo stato dell'applicazione è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intento di avvio. Lo stato di salute corrente dell'applicazione e qualsiasi evidenza di release proveniente dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da solo non può stabilire che ogni processo in esecuzione abbia caricato quella release. Vedi [Fissa uno stack locale](./releases.md#pin-a-local-stack) per i limiti della CLI e del recupero dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. L'impostazione predefinita rimane il log del demone; scegliendo **Tutte le app** quel filtro applicativo viene rimosso.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasporta sia l'applicazione sia il nodo del registro in `/logs?app=…&node=…`. Questo funziona per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto di integrità e i singoli controlli di ciascuna applicazione, separatamente dallo stato del relativo processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica segnala il trasporto RPC, l'autenticazione, la freschezza degli heartbeat e le tempistiche dei tentativi separatamente dall'arretrato di replica e dalle conferme di ricezione. Gli errori di lettura mantengono la propria causa anziché apparire come una coda vuota o un nodo non esaminato. Le riparazioni storiche mostrano conteggi separati per elementi verificati e ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; consulta la [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone la propria osservazione del relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. CLI e Console interpretano lo stesso contratto; l'assenza non diventa mai una lettura inventata di stato integro o di perdita zero.

La modalità Live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti usano `queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione storica blocca entrambi i limiti `from` e `to` e rilegge la riga di confine a ogni pagina; se la cronologia si sposta sotto il cursore, la Console ti invita ad aggiornare anziché saltare o duplicare le voci. La cancellazione dei filtri conserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è chiuso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca corrisponde al testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato nelle viste live e storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI ordinato per gravità come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo sorgente, i metadati strutturati e—quando è presente un `traceId`—passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando di base; `--grep` nella CLI è un'espressione regolare.

### Metriche {#metrics}

**Metriche** usa i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket rappresentano medie rispettivamente di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali usano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non ha un limite massimo al 100%.

Nello spazio di lavoro di sistema, le schede riepilogano i processi del controller. In un progetto, contano le applicazioni negli stack selezionati, usando lo stesso inventario di **Applicazioni**. Le cronologie conservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti a partire dai deployment degli stack e dal registro dei nodi; un nome applicativo corrispondente su un'altra macchina non viene incluso. I totali per applicazione sono l'impostazione predefinita; le linee dei processi figli sono attivabili su richiesta e non devono essere sommate ai totali del processo padre.

- Seleziona un chip di serie con il puntatore o la tastiera per nasconderlo/mostrarlo e confrontare direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili su viewport mobili).
- **Dati** apre una tabella scorribile da tastiera con ultimo valore, media, picco, numero di campioni e ora dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati diversi; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile.
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. Cambiare ambito o finestra carica quella selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente a livello di demone. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.

Usa [Dashboard Builder](#dashboard-builder) in entrambi gli spazi di lavoro per comporre i pannelli. I suoi grafici di CPU e memoria usano le stesse osservazioni conservate della pagina **Metriche** del progetto.

### Topologia {#topology}

L'azione **Area di lavoro** apre l'[editor dei target](./topology.md): bozze versionate, validazione del posizionamento, evidenze di connessione e accettazione sottoposta a revisione. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi predisposti e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafico si apre a una scala leggibile (100% quando entra una scheda), anziché rimpicciolire ogni deployment nella finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; elenchi dei processi, identificatori delle immagini e configurazione completa rimangono nell'ispettore. I grafici delle dipendenze usano corsie consumatore/fornitore con un canale di instradamento libero; sugli schermi stretti diventano una sola colonna. I grafici privi di evidenze di dipendenza usano una griglia compatta. L'ispettore Connessioni spiega le evidenze di ciascun collegamento.

La barra degli strumenti offre ricerca dei nodi, viste a grafico ed elenco, zoom, blocco del posizionamento, schermo intero e aggiornamento. **Adatta grafico** mostra ogni nodo. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di disegno per eseguire la panoramica, avvicina o allontana le dita per eseguire lo zoom, oppure tieni premuto Ctrl/Command mentre scorri per eseguire lo zoom. Quando l'area di disegno ha il focus, i tasti freccia eseguono la panoramica, `+` e `-` regolano lo zoom, `0` adatta il grafico e `1` ripristina una vista leggibile. La minimappa ha un margine interno attorno al suo viewport e appare quando l'area di disegno ha spazio sufficiente, anche quando è aperto un ispettore.

Trascina una scheda per riposizionarla. Una scheda con il focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla di più. **Blocca posizioni nodi** previene spostamenti accidentali. I posizionamenti persistono tra polling e ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout reattivo. Cercare o selezionare un nodo lo porta nella vista a una scala leggibile. Spostare una scheda ne modifica solo la posizione sulla mappa.

I collegamenti dichiarati usano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto a esse. Le aree di disegno ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per le evidenze registrate. Se una scheda blocca un percorso, la sua relazione rimane disponibile in questo elenco.

La selezione di un nodo apre un ispettore accanto al grafico sulle finestre ampie e un foglio modale sulle finestre strette. Le schede di Prism offrono riepilogo, connessioni, configurazione, metriche e log disponibili. La cronologia di CPU/memoria per le app locali proviene dal servizio delle metriche, non da campioni inventati all'apertura del pannello laterale. Le letture si aggiornano con il polling; cambiare ambito cancella la selezione precedente. Una capacità host sconosciuta non viene renderizzata come indicatore. I controlli locali del ciclo di vita seguono le autorizzazioni della Console; le applicazioni remote restano gestite tramite il rispettivo stack proprietario.

### Container {#containers}

`/containers` nello spazio di lavoro Omnitron mostra l'inventario Docker di questo controller, inclusi i container del piano di controllo e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali di proprietà di quel progetto e i collegamenti ai suoi stack remoti. La selezione di uno stack locale restringe la tabella alle relative etichette di proprietà registrate. **Totale locale** conta le righe in quell'ambito.

La selezione di uno stack remoto o cluster mostra l'infrastruttura in sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ogni riga disponibile mostra il servizio e il container, con le porte segnalate, il ciclo di vita, l'integrità e la configurazione. Un nodo può segnalare un inventario vuoto. Un inventario non disponibile ne mostra la copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato di runtime non è ancora stato osservato.

L'accesso diretto carica le posizioni degli stack mancanti tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture fallite spiegano l'errore e offrono Riprova. La pagina non considera mai i metadati dello stack non disponibili come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori simultanei condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, integrità, porte pubblicate e ambito. **Non segnalato** non attesta l'integrità. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ogni mutazione all'esatto ID Docker del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato e impediscono azioni duplicate simultanee in modo che un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, la Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una RPC disconnessa indica che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata. La Console mostra tale incertezza e non riesegue mai automaticamente la mutazione. Se anche l'aggiornamento fallisce, la tabella conserva l'ultimo inventario con un errore di lettura separato; ispeziona lo stato corrente prima di riprovare. Gli altri errori mantengono il motivo segnalato. Le azioni sul ciclo di vita rispettano comunque ruoli e proprietà. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; portaci il focus per ispezionarne il motivo.

### Distribuzioni {#deployments}

Apri **Distribuzioni** nello spazio di lavoro di sistema per vedere i trasferimenti e gli avvii registrati tra i progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build o **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per stack, inclusi sorgente, attore e release quando registrata. Non dimostra ciò che è in esecuzione adesso. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e gli stati di successo non attestavano il deployment di un artefatto. Il suo vecchio percorso di mutazione è disabilitato sia in RPC sia nella Console; usa il flusso di lavoro release/stack per il deployment o per tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra nodo, app, ultima fase e messaggio diagnostico. **Dettagli trasferimento** espone l'ID operazione, l'ora di osservazione e l'eventuale ID release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, che dispongono di un elenco espandibile separato. La pagina richiede solo le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi in tutti i workspace. Quando la barra di stato mostra un conteggio di avvisi in attivazione, selezionalo per andare direttamente ad **Avvisi attivi** su `/alerts#firing`. Questo funziona anche da un workspace di progetto. Il collegamento nella barra di stato richiede l'autorizzazione per leggere il riepilogo degli avvisi, gli avvisi attivi e le regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già in stato di attivazione. Gli avvisi successivi con gravità pari o superiore a quella selezionata in **Impostazioni** possono inviarti notifiche da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione scarta le letture in sospeso. Una sessione appena autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco attivo mostra fino ai 100 avvisi più recenti in stato di attivazione, con la relativa gravità, il messaggio e l'ora di attivazione. Un avviso confermato rimane nell'elenco finché non si risolve. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa regola richiedono ciascuna l'autorizzazione corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un valore `expectedRevision` ottimistico in modo che le modifiche simultanee falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un cassetto unificato **Notifiche** (realizzato con `NotificationCenter` di Prism) combina le notifiche di avvisi e flussi in un unico feed e sincronizza le conferme di lettura private per account tra le schede tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism in modo che le intestazioni e le azioni di conferma rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Il workspace selezionato filtra le definizioni in base ai target correnti e le esecuzioni in base ai target salvati al momento dell'ammissione; puoi cercare le esecuzioni direttamente e ispezionare il nome originale dell'automazione di ciascuna esecuzione insieme al relativo ambito dei target. Una definizione con target in più stack appare in ciascun workspace corrispondente. Una ricevuta legacy con solo un progetto appare sotto **Tutti gli stack** per quel progetto. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per controllare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite con ambito di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione dal `traceId` di una voce di log apre e carica direttamente le tracce corrispondenti in un'unica query preservando il contesto di navigazione. Entrambe le RPC dell'elenco e della mappa dei servizi vengono eseguite in parallelo tramite `Promise.allSettled` con un polling di 15 secondi (con aggiornamento manuale tramite il pulsante nella barra degli strumenti o `R`), in modo che un errore in un endpoint mostri un avviso senza svuotare l'altra vista.

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, paginate tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un clic. Espandendo una riga di traccia si apre la gerarchia **SpanWaterfall** che mostra il servizio, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error` di ciascuno span. Accanto all'elenco, **Mappa dei servizi** tabula i conteggi delle chiamate da origine a destinazione, la latenza media e la percentuale di errori (evidenziata quando il tasso di errore supera il 5%).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ogni nodo:
- Stato, hostname, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — supportata da `getUptimeBar`).
- L'ora dell'ultimo controllo di integrità registrato si aggiorna con lo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile mantiene l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota (drain), rimuovi, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziale SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La ridenominazione di un nodo mantiene le credenziali memorizzate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase memorizzata. La perdita dell'accesso al rilevamento delle chiavi cancella solo i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di readiness obsoleti anziché presentare vecchi esiti positivi come correnti) e le operazioni destinatario pubblicizzate da quel backend; i filtri dei nodi non integri mantengono il focus durante l'analisi della diagnostica con ambito specifico. Le evidenze di partecipazione mancanti da un demone precedente vengono mostrate come sconosciute.

In **Nodi → Aggiornamenti gestiti dei backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione. Esamina il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere **Applica piano revisionato**. I visualizzatori possono riaprire la ricevuta per vedere cosa è stato completato e dove si è fermata l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per la preparazione degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La pagina richiede almeno una delle autorizzazioni `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Ciascuna scheda si carica indipendentemente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa dell'ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, errori, conteggi di elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, indicando esplicitamente le origini legacy non registrate e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID delle operazioni e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né dimostrano l'idoneità al ripristino. Usa [`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore di workspace nell'intestazione. Cerca i progetti registrati per nome o percorso; ciascuna scheda mostra il nome visualizzato del progetto e l'identificatore del registro, i conteggi degli stack attivi rispetto al totale registrato (separando le sorgenti di configurazione primarie e importate), il percorso assoluto della directory, gli stack abilitati e l'età di registrazione; selezionando la scheda si apre il workspace di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano simultaneamente.

Le azioni disponibili seguono le autorizzazioni di `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera lo scaffolding di un progetto iniziale revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — allega le configurazioni di stack delle sottodirectory nel progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni di stack allegate.
- **Rimuovi progetto** (`removeProject`) — annulla la registrazione del progetto senza eliminare alcun file su disco. La rimozione rimane disabilitata ogni volta che `runningStacks > 0` finché tutti gli stack in esecuzione in quel progetto non vengono arrestati.

### Sistema {#system}

Apri `/system` per ispezionare l'host che esegue un demone. **Host** seleziona il demone connesso o un nodo mesh registrato quando il tuo ruolo consente letture remote. Il nodo selezionato e la scheda dei dettagli sono presenti nell'URL. Ogni lettura identifica l'host che effettua la segnalazione, l'ora di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i numeri oppure usa **Aggiorna istantanea di sistema** per una singola osservazione.

In Omnitron 0.4.15, **Ispeziona archiviazione** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Archiviazione**, lo stato dell'hardware e la capacità del filesystem rimangono visibili indipendentemente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem ha ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato la propria istantanea sulla mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta la credenziale della mesh, la pagina indica il nodo e l'autorizzazione da controllare. Un visualizzatore può selezionare un nodo. La credenziale del nodo può rispondere solo per il proprio host.

Carico della CPU, memoria impegnata, punto di mount più pieno e throughput di rete condividono un riepilogo compatto. **Panoramica** include l'uptime dell'host e del demone, la memoria di processo, la build segnalata e il carico espandibile per core. **Archiviazione** elenca tutti i mount segnalati per utilizzo con i rispettivi byte disponibili. **Rete** elenca le interfacce esterne segnalate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati la velocità aggrega le interfacce esterne attive una volta disponibili i campioni. I peer meno recenti segnalano il proprio ambito di campionamento di rete originale.

Un'istantanea parziale indica ciascun raccoglitore mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione con un avviso. Il cambio di host cancella la lettura precedente. Un'istantanea più vecchia di 15 secondi viene contrassegnata come obsoleta. Un orologio remoto avanti di oltre 15 secondi viene segnalato separatamente. CLI e agenti possono ottenere la stessa istantanea con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Aprite `/dashboard-builder`, selezionate una dashboard, quindi scegliete **Edit layout**. **Add panel** consente di scegliere conteggi di applicazioni e totali delle risorse, storico conservato di CPU o memoria, errori e riavvii, runtime del controller oppure avvisi attivi. Impostate titolo, larghezza e il nome esatto facoltativo dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usate le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli spostamenti diretti da tastiera con protezione dai conflitti contro modifiche concorrenti al layout) oppure rimuoverlo. Queste azioni funzionano da tastiera. Le schede si dispongono su una singola colonna sugli schermi stretti. L'azione **Data** di un grafico apre le osservazioni esatte su cui si basa. I grafici storici utilizzano campioni conservati con i rispettivi timestamp originali. I campioni mancanti lasciano degli spazi vuoti. Una sorgente non disponibile o un permesso mancante viene mostrato sul pannello interessato. Una richiesta di avvisi non riuscita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, selezionare un'altra sorgente dati o finestra storica ne esegue la lettura una sola volta. **Refresh** richiede un'ulteriore osservazione.

**Dashboard options → Settings** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **New dashboard** avvia una bacheca vuota. **Duplicate** crea un layout indipendente. **Export layout** e **Import layout** trasferiscono JSON con versione tra browser. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se lo storage rifiuta una scrittura, esportate il layout della sessione prima di chiudere. Il documento contiene le definizioni dei pannelli e i filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account autenticato e le preferenze
locali del browser per gli avvisi:

- **General** — mostra il profilo dell'account corrente (nome utente, nome visualizzato,
  ruolo, ID utente) insieme alla scheda **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio password self-service validato lato client con
  `consolePasswordError` prima di chiamare `OmnitronAuth.changePassword`.
- **Sessions** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`,
  contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite
  `OmnitronAuth.signOut` e fornisce **Revoke All Others** quando è attiva più di
  un'altra sessione.
- **Notifications** — interruttori locali al browser (`localStorage`) per le notifiche
  desktop (che richiedono il permesso `Notification` del browser all'abilitazione),
  gli avvisi sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

La selezione del tema (**Light**, **Dark**, **Use system theme**) si trova nel menu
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
`omnitron_token` (tramite `SessionTokenStorage` di Prism). La disconnessione
lo cancella e chiama `OmnitronAuth.signOut({ sessionId })`. I metodi
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione restano credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nella UI {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del demone (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita a partire dai decoratori RPC attivi e dalle regole di autorizzazione. Non esiste alcuna matrice dei ruoli mantenuta separatamente nel browser.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Vengono mostrate solo quando il metodo di lettura sottostante è concesso (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli di mutazione e finestre di dialogo | Vengono nascosti quando la corrispondente capacità RPC è assente |
| Accesso | Mostra i permessi sui metodi dell'account corrente; i controlli degli account amministratore richiedono i propri permessi dedicati |
| Area di lavoro SSH | Riservata agli amministratori, con verifica della sessione attiva e della titolarità su ogni operazione |
| Impostazioni | Preferenze dell'account/sessione corrente e modifiche della password |

`useAccess()` e `Can` consumano capacità tipizzate `service.method`; `AccessBoundary` utilizza l'accesso di autenticazione solo-guard di Prism. Una verifica mancante o fallita non concede nulla. Il demone applica le regole in modo indipendente su ogni richiesta. Consultate [Accesso alla Console](./access.md) per i limiti e i punti di estensione.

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

La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usano il trasporto HTTP sotto `/netron/`. Gli eventi push utilizzano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp si sottoscrive tramite un singolo `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso.
La barra di stato mantiene una sottoscrizione per tutta la permanenza nella Console autenticata,
incluso l'accesso diretto ad Access, Files o Terminal. Le sottoscrizioni delle pagine condividono
la stessa connessione; uscire da una pagina non disconnette la barra di stato.

**Live** significa che sia l'autenticazione sia la sottoscrizione agli eventi hanno avuto esito positivo.
**Polling** significa che il push non è disponibile e gli aggiornamenti sono forniti tramite polling limitato.
Il rilascio dell'ultimo consumatore reimposta immediatamente lo stato della connessione; una pagina precedentemente
connessa non può lasciare indietro un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le rispettive sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
fa da proxy verso il demone per suo conto (si veda `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del demone) e `/ws` → il trasporto WebSocket
Netron del demone su `:9802`. Il demone deve essere già in
esecuzione (`omnitron up`).

Il server di sviluppo si trova deliberatamente sulla porta `9810`, al di fuori dell'intervallo `9800`–`9803`.
In precedenza richiedeva la porta `9802` — la porta WebSocket del demone — quindi non
poteva avviarsi mentre il demone con cui deve comunicare era in esecuzione,
e il suo stesso proxy `/ws` puntava su se stesso. Accedete con lo stesso account che usate per la
build di produzione — la migrazione `001_initial_schema` inizializza un unico utente
`admin` con password `admin` al primo avvio del demone, e la
password deve essere cambiata tramite Settings → Security prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché queste credenziali iniziali restano in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non conferma che le credenziali iniziali non sono più accettate; anche un controllo non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal demone — `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve su
`:9800`, e funge da reverse proxy per `/netron/*` verso il listener HTTP
del demone (`:9801`) e `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione
mentre la Console sta servendo traffico, usate la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attivate backend e frontend insieme quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
la semplice copia degli asset del browser non può attivarli. Pianificate il riavvio del demone tenendo conto
dei carichi di lavoro supervisionati, verificate i nuovi servizi tramite CLI, quindi sostituite
gli asset serviti. Mantenete disponibile il frontend precedente per un eventuale rollback.

Prima del riavvio, registrate lo stato di ciascuna applicazione e lo stato dei processi figli,
non solo il conteggio aggregato dei servizi online. Verificate che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installato risolva l'istanza Titan prevista e
che i controlli di runtime immutabili abbiano esito positivo. I processi di lunga durata possono rimanere integri
anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conservate il backend precedente, il frontend, la configurazione, uno snapshot
coerente del database, i lockfile e gli artefatti effettivi delle dipendenze. Una revisione del codice sorgente o un
manifest di hash da soli non possono ricostruire un runtime collegato in sviluppo e non archiviato.
Non sostituite il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registrate una continuazione distinta e conservatene i risultati precedenti.

Dopo l'attivazione, verificate i permessi effettivi con `omnitron access show`,
confrontate ogni processo precedentemente in esecuzione con la baseline e verificate l'integrità delle
applicazioni oltre allo stato dei processi. Provate le viste admin, operator e viewer,
la revoca della sessione e una connessione SSH verificata in modo indipendente. Verificate che
le modifiche di attendibilità e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovete gli
account di test temporanei e chiudete le shell di test dopo la verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------ |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Riporta se il container della console è in esecuzione / sano |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se arrestata) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un unico risultato strutturato e
nessun testo di avanzamento. Un'operazione successiva non riuscita dopo un avvio riuscito viene riportata come
`outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente arrestata.
Usate `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consultate [Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).


## Selettore di progetto {#project-switcher}

L'intestazione mostra l'area di lavoro indicata dall'URL corrente. Usate il menu dell'area di lavoro per rivisitare un progetto. L'apertura di un collegamento a un altro progetto vi porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura
iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un
successo precedente, le pagine che conservano l'ultima osservazione la contrassegnano come obsoleta.
La negazione dell'accesso cancella le letture protette nella vista interessata. Una risposta tardiva
dalla vista precedente non può ripopolarla. Verificate l'area di lavoro corrente
e i permessi prima di riprovare.

## Caratteristiche prestazionali {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata tramite `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il demone a intervalli regolari e
  lo store realtime condiviso `zustand` applica gli eventi ricevuti via push; nessun
  livello di cache TanStack/React Query.
- **WebSocket** per i sottoscrittori di `OmnitronEvents` — un
  socket `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserite la pagina sotto `src/pages/` e registratene la rotta lazy in `src/routes/index.tsx`.
2. Dichiarate l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto al filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la palette dei comandi e la guardia della rotta leggono la stessa definizione. Usate il builder condiviso degli URL dell'area di lavoro per i collegamenti alle risorse.
3. Leggete tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizzate l'inventario condiviso per i dati del progetto e `usePolledResource` per le letture aggiornate indipendentemente.
4. Verificate l'accesso diretto, i cambi di area di lavoro e il ruolo con meno privilegi in grado di utilizzare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Usatelo solo per il token di autenticazione;
  per i segreti veri e propri, il posto giusto è `OmnitronSecrets` del
  demone.
- **Eseguire polling invece di sottoscriversi.** Quando `OmnitronEvents`
  emette già la modifica, usatelo — risparmia al demone molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni rotta protetta deve trovarsi
  sotto il wrapper `<AuthGuard>`; controlli di autenticazione ad hoc per singola pagina
  tendono a divergere.
- **Chiamare il demone direttamente con `fetch`.** Usate i proxy dei
  servizi tipizzati da `src/netron/client.ts` — trasportano il
  token bearer e offrono tipi end-to-end dai DTO del demone.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

[Area di lavoro SSH](./terminal.md) offre schede terminale indipendenti, vista divisa, ricerca, revisione dell'incolla e un ciclo di vita CLI/backend condiviso tramite Xec. Viene caricata in modo differito e rimane montata durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del demone in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query alla directory degli account non restituiscono mai hash delle password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console utilizzano un unico percorso breadcrumb per posizione e navigazione. Un'intestazione nascosta di primo livello e il titolo della scheda del browser mantengono il nome della pagina per l'accessibilità. I breadcrumb padre usano il routing lato client, quindi la navigazione tra le sezioni preserva le aree di lavoro montate e le rispettive sessioni SSH. Le azioni di pagina rimangono accanto al percorso; le intestazioni dei contenuti continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione proprietaria della risorsa aperta. I breadcrumb padre puntano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con l'area di lavoro e il filtro originali.

La shell dell'applicazione occupa l'intero viewport disponibile. L'intestazione, la navigazione e la barra di stato rimangono all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I pannelli SSH e l'area della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo, testo, cursore e selezione del terminale.


### Feedback per le operazioni {#feedback-for-operations}

Le operazioni avviate dall'utente rispondono immediatamente nel punto in cui viene eseguita l'azione. Il componente condiviso `OperationStatus` della Console mostra il nome dell'operazione, il contesto pertinente e il tempo di attesa trascorso; i pulsanti di caricamento MUI impediscono invii ripetuti. Dopo dieci secondi, lo stato indica esplicitamente che è ancora in attesa di conferma. Questi sono indicatori di attesa, non stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione senza aggiornamenti vocali ogni secondo; le preferenze di riduzione del movimento vengono rispettate.

La connessione e la chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e ruoli, le importazioni di stack, le letture, i piani e le modifiche della topologia, il salvataggio delle definizioni di automazione, la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono nella finestra di dialogo o nell'area di lavoro in cui è stata richiesta l'operazione. Le mutazioni non vengono ritentate automaticamente. Un timeout della richiesta non deve essere descritto come prova che l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background, la vista autorizzata corrente può mantenere l'ultima lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti mantengono l'avanzamento di byte e file dal demone; un caricamento in attesa di pubblicazione non implica il completamento per il solo fatto che tutti i byte siano stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato, uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli su richiesta. Mantieni il feedback principale accanto al controllo che avvia l'azione; evita banner e finestre di dialogo duplicati. Un completamento sconosciuto è uno stato distinto, mai un successo o una percentuale fittizia. Il focus da tastiera e gli annunci di stato accessibili fanno parte dell'azione, non sono una modalità di interazione aggiuntiva.

CLI e agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della Console. In HTTP RPC, errori numerici stabili distinguono l'accesso negato (403), la perdita di identità (401), i conflitti (409) e l'autorità non disponibile (503). Né uno spinner né una stringa di errore in inglese costituiscono un contratto per l'automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento per il livello e un contesto allineato separato da divisori sottili. I messaggi su più righe mantengono le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Su finestre strette, il messaggio si sposta sotto l'orario, l'applicazione e il livello, e i campi dei metadati si impilano.

**Invio** o **Spazio** sulla riga la espandono. **Escape** comprime l'evento e restituisce il focus al controllo di apertura. I campi dell'applicazione, gli orari di evento e cattura, il flusso sorgente, la traccia e le etichette rimangono leggibili senza aprire una scheda JSON. **Evento raw** espone il record originale completo, inclusa la sequenza di cattura e i metadati di ricezione. **Copia JSON** copia tale record e segnala eventuali errori degli appunti con un fallback di testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di `TableViewport`. Porta il focus su una regione di tabella denominata per scorrere con la tastiera; le righe con `onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti annidati. La paginazione rimane esterna alle righe scorrevoli e si riorganizza quando il contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna alle tabelle operative ampie una larghezza minima leggibile invece di comprimere le colonne nella finestra.

L'audit è una cronologia riservata agli amministratori delle azioni del control plane tra i vari progetti; il selettore dell'area di lavoro non la restringe. I filtri per risorsa, azione e attore sono espliciti. Ogni riga mostra un timestamp compatto, l'azione, l'esito e l'attore. Espandila con un clic, Invio o Spazio per leggere orario esatto, risorsa, origine e dettagli strutturati tramite lo stesso renderer di campi dei log applicativi. Escape comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`, CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (azione propria del demone), **Servizio** (un altro principal del control plane) e **Utente** (un account della Console). L'identità completa archiviata rimane disponibile nei dettagli; un badge non inventa un nome utente né unisce principal distinti.

**Carica precedenti** blocca la pagina visibile e segue l'ID dell'ultima voce. Il server ordina gli ex aequo di timestamp per ID e confronta i timestamp all'interno di PostgreSQL, così la minore precisione dei timestamp di JavaScript non può saltare alcun record. **Riprendi** o **Aggiorna** riporta alla pagina più recente. Un cursore eliminato richiede un aggiornamento; una cronologia non disponibile non viene rappresentata come un registro vuoto e integro. I dettagli strutturati sono limitati e le credenziali vengono oscurate sia in scrittura che in lettura, inclusi gli array annidati provenienti da record più vecchi. I segnaposto storici `[object]` non possono recuperare informazioni che non sono mai state archiviate.

Accesso utilizza un menu compatto per le azioni sugli account, un riferimento ai ruoli comprimibile e una ricerca dei permessi azzerabile con uno stato esplicito di nessuna corrispondenza. I permessi continuano a provenire dal demone; la riorganizzazione visiva non modifica la policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono i viewport piccoli usando `100dvh`; il loro contenuto scorre mentre i pulsanti di azione rimangono raggiungibili. Le etichette lunghe dei menu vanno a capo, le coppie di campi dei moduli si impilano sulle finestre piccole e le azioni secondarie sugli account restituiscono il focus da tastiera al controllo di attivazione quando vengono chiuse. Apri una finestra di dialogo di conferma per esaminare un'operazione; la semplice apertura di un menu o di un modulo non la esegue.

La selezione dell'area di lavoro utilizza lo stesso menu MUI e la stessa spaziatura Prism delle azioni di riga, dei controlli Select e dei menu contestuali. I gruppi di menu hanno una spaziatura simmetrica dei divisori e il menu scorre all'interno del viewport come un'unica regione da tastiera. I tasti freccia spostano tra le voci; Home/Fine raggiungono le estremità. **Aggiungi progetto** apre il modulo di registrazione esistente ed è offerto solo con `OmnitronProject.addProject`; aprire il modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando include sia i test in `test/webapp` sia i test colocati in `webapp/src` usando gli stessi alias della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa il tema condiviso `omnitronTheme` di Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Area di lavoro di automazione {#automation-workspace}

Gli amministratori usano **Pipeline** per modificare le dipendenze delle attività, selezionare i target di esecuzione ed esaminare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e ripristino delle pipeline](./automation.md)

**Flussi** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare un effetto proposto prima di attivare il grafo nell'area di lavoro selezionata. [Creazione di un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nell'area di lavoro di sistema un'intervista può consigliare uno starter di progetto. In un'area di lavoro di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione di watch {#watch-configuration}

La riattivazione di watch utilizza l'ultima configurazione di avvio o ricaricamento accettata dal demone, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I watcher di build per le applicazioni registrate compaiono nello stesso stato di watch dei watcher di file classici.

Le letture delle definizioni, le build iniziali e le ricostruzioni di watch risolvono le etichette dei sorgenti del compilatore e la diagnostica rispetto alla voce sorgente. Non dipendono dalla directory di lavoro del processo controller. I sorgenti dei pacchetti dell'area di lavoro vengono compilati con la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Area di lavoro dei file {#file-workspace}

[File](./files.md) offre due posizioni indipendenti su nodo organizzate in schede, modifica del testo con controllo di versione e copie durevoli tra nodi. Le schede Prism e i viewport delle tabelle condividono la shell della Console; CodeMirror viene caricato solo quando viene aperto un documento. Le finestre strette mantengono entrambi i pannelli dietro un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account del sistema operativo del demone; la configurazione del nodo può limitare le radici, renderle di sola lettura o disabilitare l'accesso. La selezione di una directory espone modalità esplicite di archiviazione file e di impacchettamento e ripristino, con formati verificati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione di nuovo tentativo dedicata.


## Contratti API condivisi {#shared-api-contracts}

La Console e la CLI condividono i contratti wire esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, la salute dei nodi, l'avanzamento del rollout e l'avanzamento della build di release sono dichiarati nel livello DTO comune; le implementazioni del demone consumano le stesse definizioni. Le esportazioni dei tipi di servizio esistenti rimangono disponibili per compatibilità. Il typechecking della Console non carica le implementazioni di demone, database o servizi, e un test di regressione sul grafo del compilatore impone tale confine.

## Pubblicazione degli aggiornamenti della Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il type-checking e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build` utilizza lo stesso percorso. Non consente mai a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono ammessi prima che il nuovo HTML venga sostituito atomicamente, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni; la pulizia rimuove solo i file registrati nel proprio registro di pubblicazione i cui byte sono rimasti invariati. Non elimina mai file non correlati. Il registro e un lock esclusivo in scrittura si trovano accanto a `dist`, all'esterno della web root. Un publisher terminato forzatamente lascia un lock con il relativo PID per l'ispezione; verificare che il processo sia terminato prima di rimuoverlo.

Il runtime freezer rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includere la Console precompilata completa prima del freeze; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non alterare mai un runtime sigillato per aggiungere asset mancanti: preparare un artefatto completo, verificarlo, quindi attivarlo tramite il workflow [passaggio di consegne del backend](./backend-handoff.md) e riconciliare il container della Console con `omnitron webapp start`.

Solo le risposte degli asset andate a buon fine vengono memorizzate nella cache: gli URL con hash del contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò impedisce che un file temporaneamente mancante mantenga il browser su una rotta fallita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la build caricata. Console confronta il proprio ID di build con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Ricarica** per motivi diversi.

- **Aggiornamento della Console disponibile.** Il server ha segnalato un ID di build diverso.
- **Impossibile caricare questa pagina.** Il caricamento di una risorsa non è riuscito. Verificare la connessione prima di presumere che sia disponibile una nuova build.

Una rotta fallita lascia montati gli editor e i terminali aperti. Salvare la bozza e verificare eventuali operazioni in sospeso prima di scegliere **Ricarica**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla root dei sorgenti Omni, utilizzare `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, impacchettare (bundle) e marcare una build candidata. Per pubblicare da un checkout revisionato, eseguire il comando seguente. Questo compila nuovamente e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conservare per il ripristino il checkout revisionato precedente, il lock e gli asset. Un aggiornamento della sola Console non riavvia il demone, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane un'[operazione di manutenzione del demone](./daemon.md#updating-a-source-runtime) separata.

Console configura il motore dei grafici utilizzato da Prism con i renderer a linee/aree e a barre, le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni. Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungere ulteriori importazioni di grafici in `src/charts.ts` della Console quando si introduce un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testare l'app compilata in un browser dopo aver modificato le regole di chunking, senza affidarsi soltanto al codice di uscita positivo del bundler.

La suite di regressione del publisher include la sostituzione interrotta dell'HTML, gli asset delle schede aperte esistenti, i conflitti di URL immutabili e la conservazione limitata. Eseguirla con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura antecedente all'esistenza delle ricevute durevoli. Espandere **Cronologia prima delle ricevute · copertura e lacune** per ciascun intervallo sorgente sottoposto ad audit, righe verificate/attese, record esistenti e ripristinati, momento della verifica, precisione mantenuta e cronologia precedente non disponibile. Questo utilizza le stesse evidenze di `omnitron node check`; consultare la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato chiude una lacuna nota, la sezione espansa mostra la relativa spiegazione, il momento della verifica e la fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene azzerato da una lettura positiva della coda corrente.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, la coda in tempo reale esegue il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per polling e mantiene fino a 2.000 righe nel browser. Una finestra piena viene contrassegnata esplicitamente: un picco può superare ciò che la coda mostra. Utilizzare un intervallo temporale storico e la paginazione per i record completi conservati nel database, inclusi gli eventi arrivati in ritardo con timestamp sorgente precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di acquisizione integro non implica che ogni riga archiviata sia attualmente visibile sullo schermo.


### Release e deployment attuali {#releases-and-current-deployments}

La vista **Stato del deployment** in Release e nei dettagli dello stack combina l'inventario esistente del progetto con la cronologia dei deployment. Mostra il conteggio effettivo delle applicazioni in esecuzione/configurate per ogni stack e la raggiungibilità dei nodi. L'ultimo deployment registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro del progetto selezionato. La compilazione di un artefatto non avvia uno stack.

**Cronologia: test** è un'etichetta storica neutra. **Git: nessun branch remoto** descrive un'osservazione del controllo versione in fase di build, non un deployment locale. I processi che non attestano la propria release corrente mostrano **Release corrente non segnalata**. Le letture fallite e i nodi non raggiungibili rimangono sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive del vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con copertura per singolo nodo e motivazioni concrete per evidenze mancanti o contrastanti. **Ispeziona i file installati** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il risultato dotato di timestamp separato dall'identità di avvio: file installati modificati, release di base ambigue e backend dei nodi non supportati non diventano una release in esecuzione verificata. Gli entry point corrispondenti sono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungere `--inspect-installed` per lo stesso confronto su disco su richiesta. Consultare [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa superficie operativa dal terminale
- [Riferimento dei servizi](./services-reference.md) — ogni RPC consumata dalla webapp
- [Architettura](./architecture.md) — dove si colloca la webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC
  `@omnitron-dev/prism/netron` utilizzato dalla webapp, oltre a
  componenti UI selezionati (la maggior parte della UI è realizzata con MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC
  sottostante su browser su cui si basa il client netron di Prism
