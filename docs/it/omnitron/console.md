---
sidebar_position: 11
id: "it/omnitron/console"
slug: "/it/docs/omnitron/console"
title: "Console web"
description: "Trova l'applicazione giusta, leggi insieme readiness e metriche e confronta una vista della Console con una verifica CLI in sola lettura."
locale: "it"
canonicalId: "omnitron/console"
canonicalSha256: "8047ff9893b906ea"
---

# Console web {#web-console}

Console ti aiuta a rispondere a due domande diverse. **Il processo è online?**
Controlla la sua istanza e generazione. **Può servire traffico?** Ispeziona i
controlli di readiness dell'applicazione e la loro osservazione più recente.

Su un'installazione che gestisci, esegui prima `omnitron webapp status`. Quando
Console è in esecuzione, apri l'URL indicato nel report ed effettua l'accesso. La scorciatoia
`omnitron webapp open` può anche avviare una Console temporanea se è ferma.
Usa il comando di stato per una verifica in sola lettura.

Questa guida segue la [Console 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48/apps/omnitron/webapp).
Utilizza gli stessi servizi RPC Netron della CLI. Il workspace selezionato
e i tuoi permessi determinano quali dati e azioni sono disponibili.

## Leggere un avviso {#read-a-warning}

Gli screenshot usano dati di esempio di una build di anteprima di Console.
Confronta stack, readiness e metriche. Seleziona un'immagine per aprirla a dimensioni reali.

<ConsoleGuide hydrate="visible" locale="it" />

1. In **Sample → staging → Overview**, confronta **Process** e **Health**
   per `search`. Tutte e sette le applicazioni sono online. Una segnala un avviso.
2. Apri **search → Overview**. Quattro controlli su cinque sono superati. La coda
   dell'indice segnala 42 documenti in attesa, con il più vecchio accodato 35 secondi fa.
3. Apri **Metrics**. Tre richieste hanno restituito 5xx dall'avvio del processo.
   Il riquadro della latenza copre 60 secondi e i grafici mostrano cinque
   minuti. Non puoi datare gli errori solo da quel totale.
4. Usa **View logs** nella panoramica dell'applicazione per ispezionare l'intervallo
   attorno all'avviso. Verifica se la coda si sta
   svuotando prima di considerare un riavvio. Il conteggio da solo non può dirti
   se l'indicizzazione si è bloccata.

Per una seconda vista dello stesso stack, usa il
[generatore di comandi in sola lettura](./cli.md#inspect-one-stack) con progetto
`sample` e stack `staging`. Se uno dei due nomi differisce dal tuo target
attuale, cambia prima workspace.

### Quale avvio sto leggendo? {#which-launch}

Nella scheda dell'applicazione locale, leggi **Runtime → Generation** insieme
all'handle del controller e all'ID del processo. Un'applicazione può mantenere il proprio nome tra
un riavvio e l'altro. Controlla questi tre pannelli prima di trarre una conclusione.

| Pannello | Cosa copre la lettura | Cosa fare dopo |
| --- | --- | --- |
| **Overview** | Stato del processo e readiness sono separati. Un report di una generazione diversa non può verificare questo avvio. | Leggi prima avvisi ed errori. Se il report è scaduto o l'aggiornamento non è riuscito, controlla il timestamp prima di affidarti ai risultati precedenti. |
| **Logs** | Il tail segue l'handle dell'applicazione locale. Può estendersi su più avvii. | Confronta gli orari con l'avvio. Usa **Pause** per leggere una finestra stabile e **Refresh logs** per recuperare una sola volta. |
| **Metrics** | L'aggregato riguarda l'handle locale. La cronologia di CPU e memoria richiede un permesso separato. | Scegli **History**, poi **Data** per i valori più recenti, medi e di picco. Un trattino indica nessun campione corrente. Uno zero indica uno zero misurato. |

**View logs** sposta il focus sulla scheda Logs. Salva nei segnalibri l'URL dell'applicazione
con `?tab=logs` o `?tab=metrics`. Il testo di ricerca resta fuori dall'URL.
Il cambio di pannello interrompe le letture in background del pannello precedente.

## Ambito di workspace e stack {#workspace-and-stack-scope}

**Omnitron** mostra il controller e i suoi processi locali. **Projects** apre il registro. Scegli un progetto per lavorare con i suoi stack, applicazioni e deployment. Pagine come **Logs** e **Topology** sono disponibili in entrambi i workspace e mostrano l'inventario corrispondente.

Ad esempio, supponi che i progetti `reports` e `billing` eseguano entrambi un'applicazione chiamata `api` in uno stack `dev`. Dalla **Overview** di sistema, apri la riga `reports/dev/api`. La destinazione è `/projects/reports/apps/dev/api`. L'intestazione identifica il progetto e **Applications** è attiva nella barra laterale. Con l'accesso all'inventario, il breadcrumb padre apre l'elenco delle applicazioni. Un link condiviso, una nuova scheda e un ricaricamento identificano tutti la stessa applicazione. Il pulsante Indietro del browser riporta al workspace di provenienza.

Scegli **All stacks** per l'inventario completo di un progetto. Scegli uno stack per restringere gli elenchi, ad esempio `/projects/reports/apps?stack=dev`. I dettagli dello stack hanno un proprio indirizzo, come `/projects/reports/stacks/dev`. Una release appartiene al proprio progetto di build e può avere osservazioni provenienti da più stack. La selezione di uno stack filtra tali osservazioni e imposta il target di deployment iniziale.

Il badge del workspace conta gli stack del progetto. Il piè di pagina riassume l'ambito corrente. Sugli schermi stretti l'intestazione mostra solo il nome dello stack. Apri il selettore per leggere per intero un nome lungo.

## Posizionamento coerente delle azioni {#consistent-action-placement}

I controlli orizzontali di schede e righe posizionano la rimozione sul bordo iniziale, con spazio
aggiuntivo prima dei comandi ordinari. I piè di pagina delle schede mantengono questi comandi ordinari
raggruppati sul bordo finale e i gruppi vanno a capo sugli schermi stretti. I controlli
con sola icona identificano la propria azione e risorsa per le tecnologie assistive.

I menu di overflow utilizzano il componente condiviso `RowActions`: prima i comandi ordinari,
per ultimi i comandi distruttivi dietro un separatore. La navigazione da tastiera segue
quell'ordine ed Escape ritorna al proprio trigger. Le finestre di conferma mantengono Annulla
prima della conferma distruttiva esplicita. Il riordino dei controlli non rimuove mai
i controlli sui ruoli, le restrizioni di proprietà, gli stati disabilitati o i passaggi di conferma.

## Un unico modello da tastiera {#one-keyboard-model}

Console utilizza tre livelli di focus: **Console → regione del workspace → controllo**.
L'anello di focus visibile evidenzia il controllo attivo; la selezione dei file è indipendente dal
cursore. La command palette usa la stessa navigazione autorizzata della barra laterale.
I comandi da tastiera invocano le azioni esistenti e preservano i controlli sui permessi,
le finestre di conferma e gli stati disabilitati.

| Ambito | Tasti | Azione |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Trova una pagina o un comando disponibile |
| Console | Ctrl/Cmd+/ | Apri la guida alla tastiera |
| Regioni | F6 / Shift+F6 | Spostati avanti / indietro tra navigazione, strumenti, tabelle e workspace |
| Vista corrente | `/`, R | Attiva il focus sulla ricerca disponibile; aggiorna la vista corrente |
| Controlli | Tab / Shift+Tab | Spostati tra i controlli; le frecce controllano schede e menu |
| Tabelle | Su/Giù, Home/Fine, Pagina Su/Giù | Scorri le righe; Invio apre, Spazio seleziona, Escape torna al viewport |
| Elenco file | Tab / Shift+Tab | Entra in un pannello dal suo elenco file; alterna A/B, anche su schermi stretti |
| File | Escape | Alterna tra l'elenco file e i suoi controlli |
| Elenco file | Shift+Su/Giù, Spazio, Ctrl/Cmd+A | Estendi la selezione, seleziona/deseleziona un file, seleziona le voci caricate |
| File | Invio, Sinistra/Destra, Alt+Sinistra/Destra | Apri, directory superiore/selezionata, cronologia delle directory |
| File | Ctrl/Cmd+L | Modifica il percorso corrente |
| File | F2, F4, F5, Canc | Rinomina, apri/modifica, copia nell'altro pannello, sposta nel cestino |
| Log | Home | Vai ai log più recenti visualizzati |
| Topologia | 0, 1 | Adatta il grafo, ripristina una scala leggibile |

L'ingresso in un pannello file tramite Tab dalla barra laterale, F6 o focus programmatico porta
direttamente sul suo elenco file, proprio come la selezione di una riga con il puntatore. Tab alterna poi tra A e B.
Escape accede agli strumenti del pannello, dove è disponibile la normale navigazione con Tab; Escape
riporta all'elenco. Il clic su un campo di input o su un selettore preserva intenzionalmente il relativo
comportamento nativo. F6 si sposta tra le regioni del workspace, escludendo i breadcrumb annidati.
Esce anche dall'input SSH; in una finestra di editor cicla tra schede, strumenti
e documento di quella finestra, mai sui controlli in background. Le altre scorciatoie e l'input di testo restano su quella superficie;
Console non intercetta i comandi digitati, il testo in fase di composizione né gli eventi da tastiera già gestiti.
Le finestre di dialogo sospendono i comandi in background. Un workspace File o SSH mantenuto in memoria ma nascosto
non può eseguire scorciatoie per un'altra pagina.

La command palette usa `CommandPalette` di Prism; il comportamento condiviso per tabelle e ricerca
deriva da `TableViewport` e `SearchInput` di Prism. Le nuove sezioni di Console dovrebbero usare
queste primitive e `data-keyboard-region` per le regioni significative. I pulsanti esistenti
di ricerca e aggiornamento possono esporre `data-console-command`; i workspace specializzati
registrano le azioni contestuali con `useConsoleActions`, abilitate solo mentre sono visibili.
Evita di installare un altro listener keydown globale. Mantieni la callback di ciascun comando
condivisa con il relativo controllo puntatore e ricontrolla i permessi al confine RPC.

## Evidenze delle dipendenze nella topologia {#dependency-evidence-in-topology}

La topologia combina lo stato misurato di processi/container con le relazioni configurate.
`OmnitronProject.getTopology` usa le stesse definizioni delle applicazioni, il resolver
dell'infrastruttura, la precedenza dell'ambiente e i riferimenti al vault dello stack del generatore di avvio.
La diagnostica in sola lettura utilizza i metadati di bootstrap acquisiti e i file di configurazione;
non importa mai i bootstrap delle applicazioni né compila il codice sorgente delle applicazioni. I metadati
vengono preservati attraverso i passaggi tra backend. Quando non è disponibile alcuna dichiarazione acquisita,
vengono comunque mostrate le dipendenze da file/ambiente e la copertura viene contrassegnata come incompleta.
Estrae database, Redis, S3 ed endpoint di servizio dichiarati oltre a `dependsOn`.
Non è richiesta alcuna configurazione separata del grafo. I servizi condivisi ricevono collegamenti da
ciascun consumer; gli endpoint esterni sono nodi separati con stato **configured / unknown**
finché non esiste un'evidenza runtime indipendente.
Un endpoint di loopback locale può corrispondere a un container condiviso in un altro progetto sullo
stesso daemon quando il suo servizio e la porta pubblicata identificano esattamente un provider.
Gli indirizzi di loopback remoti restano sul rispettivo nodo fisico; le corrispondenze ambigue rimangono
endpoint configurati. La vista di sistema limita gli avvisi di copertura specifici per applicazione
alle applicazioni che visualizza, mentre le viste di progetto mantengono la copertura del proprio stack.

Seleziona un nodo e apri **Connections** per ispezionare provider, consumer e le
chiavi di configurazione che stabiliscono ciascuna relazione. Le frecce puntano dal consumer al
provider; i collegamenti di proprietà riportano **Provisioned for**. I collegamenti di dipendenza tratteggiati descrivono
la configurazione, non il traffico misurato. Userinfo, percorsi URL, parametri di query, hash
e credenziali non entrano mai in questa risposta della topologia. Definizioni mancanti o
supporto backend non disponibile producono un messaggio di dati incompleti anziché un
grafo vuoto apparentemente completo.

Il workspace di sistema combina le applicazioni e i container di questo daemon con le osservazioni
di stack remoti tra i progetti; un workspace di progetto restringe tale inventario. Non si tratta di una traccia di pacchetti:
le connessioni arbitrarie create solo all'interno del codice dell'applicazione non vengono inferite e la
configurazione attuale può differire da un processo che non è stato ancora riavviato. Un container
verde conferma il suo stato di salute segnalato, non la connessione di ogni consumer verso di esso.

La CLI restituisce le stesse evidenze:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Le corsie consumer/provider lasciano spazio per i collegamenti e si ridispongono su una colonna sugli schermi
stretti. La selezione di un nodo evidenzia le sue connessioni; l'inspector fornisce anche
una rappresentazione testuale. Il control plane appare una sola volta come workspace di sistema,
non come progetto applicativo vuoto. L'identità del pacchetto lo distingue da un'applicazione
utente che si chiami `omnitron`.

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
| Code splitting | `React.lazy()` per pagina; xterm viene caricato con SSH; i componenti Prism usano sottopercorsi espliciti |

## Struttura del filesystem {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — risorse statiche distribuite così come sono
- `src/`
  - `main.tsx` — entrypoint
  - `app.tsx` — root <App/>
  - `routes/` — definizione del router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sezioni della Console con caricamento lazy
  - `components/` — blocchi costitutivi UI condivisi
  - `hooks/` — hook React personalizzati
  - `netron/` — client Netron e binding tipizzati dei servizi del daemon
  - `auth/` — sessione, permessi effettivi e accesso alle pagine
  - `stores/` — store di stato zustand
  - `assets/` — icone
  - `utils/`
  - `stubs/` — stub fs/path per i builtin Node importati da Prism
:::

## Mappa delle rotte {#route-map}

La barra laterale e la command palette usano le stesse destinazioni, gli stessi permessi e cinque gruppi di attività (**Spazio di lavoro**, **Distribuzione**, **Osservabilità**, **Infrastruttura** e **Amministrazione**). L'intestazione offre un pulsante con etichetta **Comandi** (`Ctrl/Cmd+K`) e un menu **Account** che mostra nome utente e ruolo, le scelte esplicite del tema (**Chiaro**, **Scuro**, **Usa tema di sistema**), **Scorciatoie da tastiera** e **Disconnetti**. Il demone verifica ogni lettura o azione quando la Console la invoca. Dopo l'accesso, è possibile aprire una risorsa tramite il relativo spazio di lavoro e nome pubblico. Gli indirizzi non validi o non autorizzati mostrano un avviso di non disponibilità con un collegamento diretto alla prima pagina di destinazione accessibile, senza ripetere le query negate; i segnalibri salvati convalidano i permessi e gli stack esistenti prima di effettuare la navigazione.

| Dove | Sezioni | URL di esempio |
| --- | --- | --- |
| Sistema | Progetti, Nodi, Backup, Area di lavoro SSH, File, Tracce, Avvisi, Accessi, Audit, Sistema, Impostazioni e Recupero proprietario | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Progetto | Applicazioni e Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Entrambi | Panoramica, Agent Studio, Flussi, Release, Deployment, Pipeline, Log, Metriche, Topologia, Container e Dashboard Builder | `/` e `/projects/reports`, `/flows` e `/projects/reports/flows`, `/metrics` e `/projects/reports/metrics?stack=dev` |

Un'applicazione di un progetto locale si apre nella sezione **Applicazioni** del rispettivo progetto. Un deployment remoto apre lo stack che lo segnala. Un processo autonomo appartiene al controller e può essere ispezionato dalla vista **Panoramica** di sistema. Il permesso di un account di ispezionare un processo e il permesso di avviarlo o arrestarlo vengono verificati separatamente.

## Pagina per pagina {#page-by-page}

### Panoramica {#dashboard}

Seleziona un progetto e uno stack per visualizzarne le applicazioni, incluse quelle rilevate su un nodo remoto. Nello spazio di lavoro di sistema l'inventario copre i processi di questo demone, raggruppati per progetto registrato in righe comprimibili **Per progetto** (che mostrano il conteggio dei problemi e i totali online per singolo progetto, con un gruppo separato **Processi non assegnati**) e un selettore **Elenco** per confrontare affiancate tutte le applicazioni in base all'utilizzo delle risorse. Tornando da una pagina di dettaglio dell'applicazione vengono ripristinati lo spazio di lavoro, la riga, la ricerca/i filtri, la modalità di visualizzazione e i gruppi compressi. Il riepilogo conta le applicazioni online e gli stack in esecuzione e somma la CPU e la memoria residente segnalate per la selezione.

Leggi insieme **Processo** e **Salute**. Un'applicazione può essere online mentre il relativo probe di integrità sta fallendo. **Salute sconosciuta** indica che il controller non dispone di alcuna rilevazione. I guasti confermati e le applicazioni degradate compaiono per primi. Usa il campo di ricerca delle applicazioni (**Filtra applicazioni**, Esc lo svuota mantenendo il focus) insieme a **Richiede attenzione** per restringere la tabella. Le applicazioni arrestate nascondono i valori segnaposto a zero di CPU, memoria, uptime e riavvii; **Distribuzione delle risorse** copre solo le applicazioni online. Se l'URL seleziona uno stack che non esiste più nel progetto, Panoramica mostra un avviso con **Visualizza tutti gli stack**. Anche **Metriche** è collegata direttamente dallo spazio di lavoro di sistema. Con gli accessi appropriati, un nome locale apre l'applicazione corrispondente e un nome remoto apre lo stack che l'ha segnalata.

Espandi **Distribuzione delle risorse** per confrontare le sei letture più elevate di CPU o memoria nella selezione. A partire da Console 0.4.13, il titolo e il chevron condividono un unico controllo di attivazione. Chi utilizza la tastiera può selezionarlo con Tab e attivarlo o disattivarlo con Invio o Spazio. La scala segue la lettura maggiore. La CPU può superare il 100% quando vengono utilizzati più core. Un aggiornamento non riuscito identifica la sorgente e mantiene le ultime letture disponibili. Prima della prima lettura riuscita dell'inventario, la Console mostra l'errore e propone **Riprova**. Il polling periodico si mette in pausa quando la scheda è nascosta.

### Elenco e dettagli delle applicazioni {#apps-list--detail}

Apri **Applicazioni** in un progetto. Ogni riga identifica un deployment insieme al relativo stack, stato del processo, salute rilevata, istanze, PID, uptime, CPU e memoria. Esegui una ricerca per nome dell'applicazione o dello stack, oppure filtra per stato del processo. Azzerando questi filtri viene ripristinato l'inventario all'interno dello stack selezionato.

Per un'applicazione locale, **Panoramica** mostra le misurazioni del processo, i pool di processi dichiarati, lo stato della build in watch (**Watch disattivo**, **Watch non confermato**, tentativo di build rispetto alla generazione accettata e **Ultimo aggiornamento non riuscito rilevato qui** dopo il ripristino) e i controlli di integrità. **Log** mostra le voci di log e i filtri per livello, aprendosi direttamente per il runtime selezionato e conservando i filtri dell'elenco precedenti quando torni indietro. **Metriche** carica la cronologia all'apertura. Gli operatori con i relativi permessi possono avviare un'applicazione arrestata, riavviare o arrestare un'applicazione in esecuzione oppure aggiornare le rilevazioni. Una guardia condivisa dei comandi in sospeso all'interno della scheda copre **Applicazioni**, i dettagli dell'applicazione e **Topologia** (mantenendo un blocco in corso per singolo handle in modo che clic simultanei su un processo non possano duplicare i comandi e richiedendo una nuova generazione di avvio — non soltanto un cambio di PID — per confermare **Riavvia**); gli errori restano circoscritti a quel progetto, stack e handle. Se un comando scade o perde la conferma RPC, la Console consiglia di controllare il processo prima di riprovare e aggiorna l'inventario anziché segnalare il fallimento come certo. Le azioni sul ciclo di vita remoto appartengono allo stack di destinazione.

### Stack {#stacks}

**Stack** mostra le schede per l'ambito corrente, includendo stato del runtime, applicazioni online e configurate e numero di nodi.

Apri uno stack per ispezionarne il runtime. Il riepilogo mostra prontezza, copertura (incluso `X/Y nodes observed` quando l'inventario delle applicazioni è parziale), stato di integrità della replica (segnalando `Check replication on N node(s)` quando un nodo riporta una gravità o un ultimo errore anche in presenza di una coda corrente) ed eventuali guasti rilevati o problemi di preservazione (`Not ready`). **Runtime** elenca applicazioni e infrastruttura insieme a un selettore **Dettagli processo** che mantiene compresse le colonne relative a PID, uptime e istanza singola finché non vengono richieste. **Release e cronologia** carica su richiesta le evidenze di avvio e gli esiti registrati all'apertura ed esegue il polling dello stato della release solo mentre è attivo. **Configurazione** mostra la dichiarazione e la policy dell'infrastruttura. Per un operatore abilitato a una modifica consentita, questa scheda diventa **Configurazione e azioni**. Avvio, deployment e arresto seguono i normali percorsi di revisione e autorizzazione.

Uno stack con un arresto firmato confermato propone agli operatori **Riprendi applicazioni installate**. La pagina di dettaglio mostra la ricevuta di ciascuna destinazione, le applicazioni confermate e il motivo dell'eventuale errore. Dopo un ripristino parziale o in presenza di una ricevuta legacy, **Esamina nuovo arresto…** apre l'inventario per una nuova revisione. Consulta [Riprendi le applicazioni installate](./projects.md#resume-installed-applications).

**Diagnostica**, su una scheda dello stack o nella relativa pagina di dettaglio, apre un report di prontezza su richiesta. È separato da Avvia: non esegue mai il provisioning dei servizi, non avvia applicazioni, non esegue comandi di verifica della salute dei container e non applica migrazioni. L'indicatore di avanzamento compare immediatamente; i risultati riportano un orario di rilevazione, le singole motivazioni e le azioni successive. **Richiede attenzione** nasconde i controlli verificati. Un aggiornamento non riuscito conserva il report precedente e lo contrassegna come obsoleto.

Il report distingue tra **Verificato**, **Modifica pianificata**, **Bloccato** e **Non verificato**. Un container PostgreSQL assente può costituire una creazione pianificata; un nome appartenente a un altro stack o una porta occupata rappresenta un fattore bloccante. Le immagini mancanti richiedono un pull; i volumi con nome mancanti verranno avviati vuoti. I bind mount mancanti bloccano l'avvio anziché essere trattati come una directory di configurazione vuota utilizzabile.

La diagnostica in sola lettura utilizza le dichiarazioni di bootstrap salvate e l'attuale configurazione statica dell'applicazione. Le dichiarazioni mancanti o modificate restano non verificate. Gli amministratori possono usare **Aggiorna dichiarazioni…**, che importa esplicitamente codice di progetto attendibile in processi isolati, per poi ripetere la diagnostica. Si tratta di un permesso indipendente rispetto alla visualizzazione del report.

La prima implementazione verifica i prerequisiti Docker locali. Per gli stack remoti, convalida la configurazione e il posizionamento ma lascia esplicitamente non verificati i prerequisiti dell'host di destinazione; non utilizza mai il Docker di questa workstation come prova per un nodo remoto. Usa la diagnostica dei Nodi e `omnitron infra inspect project/stack` per ottenere le evidenze complementari RPC e dei servizi host. Credenziali del database, schema, migrazioni e avvio riuscito dell'applicazione restano esclusi da questo controllo.

I rapporti di stack e applicazioni indicano rispettivamente **in esecuzione / configurati** e **deployment online / configurati**. Un progetto con uno stack remoto in esecuzione e uno stack locale arrestato mostra `1/2 stacks`, mentre sei app dichiarate in entrambi gli stack mostrano `6/12 apps`. Selezionando solo lo stack locale si ottengono `0/1` e `0/6`. Il footer e la dashboard leggono stack e app dalla stessa risposta di inventario; risposte tardive non possono sostituire i contatori di un altro spazio di lavoro. Le rilevazioni non riuscite mantengono i propri conteggi con un indicatore di obsolescenza. Il menu dello spazio di lavoro mostra i totali degli stack configurati per i progetti inattivi anziché presentare come live uno stato non rilevato.

La scheda della release di uno stack locale etichetta la propria scelta durevole come **Release per il prossimo avvio**. Apri **Distribuisci release…** per verificare una release. **Prepara release** ne verifica i file prima di una finestra di manutenzione. Se le dichiarazioni della release candidata sono mancanti o obsolete, un amministratore può scegliere **Aggiorna dichiarazioni…** per quella release e quello stack. La finestra di dialogo verifica nuovamente l'ammissione dopo l'acquisizione. **Ispeziona stack** apre la destinazione quando i processi correnti devono essere arrestati. Dopo un arresto confermato, **Distribuisci** avvia il codice selezionato. Per impedire avvii duplicati o nuovi tentativi accidentali mentre un avvio è in corso, la finestra di dialogo di deployment della release combina un riferimento di invio sincrono con un marcatore `sessionStorage` per scheda e per operatore (`omnitron.submitted.*`) e mostra un timer in tempo reale del tempo trascorso (`role="timer"` con `aria-live="off"`, annunciando le fasi incerte tramite `aria-valuetext`). Quando un avvio restituisce `outcome.state === 'unconfirmed'`, la finestra registra un `DeploymentObservation` associato a `review.digest` a 64 cifre esadecimali, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` e `manifestSha256`, esegue il polling dello stato dello stack ogni 5 secondi e propone **Verifica stato di avvio** per controllare lo stack in esecuzione senza inviare nuovamente il comando di avvio. **Usa albero di lavoro…** compare sugli stack locali arrestati che consentono avvii da sorgente. Avvia lo stack dalla relativa directory registrata e modifica la scelta per i riavvii futuri.

In **Esamina arresto…**, abilita **Mantieni infrastruttura** per arrestare soltanto le applicazioni. La conferma diventa **Arresta applicazioni** e l'inventario etichetta le risorse mantenute come **Container mantenuti**. Con l'opzione disattivata, **Arresta stack** rimuove i **Container da rimuovere** elencati dopo la terminazione delle applicazioni. Il cambio di modalità scarta la revisione precedente e ottiene un nuovo digest; la conferma resta disabilitata mentre la revisione sostitutiva è in caricamento, incompleta o non supportata dal controller. Un visualizzatore può ispezionare lo stesso inventario ma non può eseguire nessuno dei due arresti. I container mantenuti restano visibili nella diagnostica di runtime anche quando lo stato delle applicazioni è **Arrestato**. Nessuna delle due modalità azzera la release selezionata ed entrambe disabilitano la ripresa automatica delle applicazioni fino a un avvio esplicito.

L'ID selezionato rappresenta l'intento di avvio. Lo stato di integrità corrente dell'applicazione e le eventuali evidenze della release fornite dal proprietario descrivono l'esecuzione effettiva. Un record di trasferimento o un ID selezionato da soli non possono stabilire che ogni processo in esecuzione abbia caricato quella release. Consulta [Fissa uno stack locale](./releases.md#pin-a-local-stack) per i dettagli sulla CLI e sui limiti del ripristino dei dati.

### Log {#logs}

Il visualizzatore globale include i log applicativi locali e replicati. Seleziona un handle applicativo esatto e, facoltativamente, un nodo remoto registrato. Il valore predefinito rimane il log del daemon; scegliendo **Tutte le app** si rimuove quel filtro applicativo.

**Nodi → Diagnostica → In esecuzione su questo nodo → Log** trasferisce sia l'applicazione sia il nodo di registro in `/logs?app=…&node=…`. Ciò funziona anche per le applicazioni il cui progetto di produzione non è registrato sulla macchina locale. La stessa diagnostica mostra il verdetto sullo stato di salute di ciascuna applicazione e i singoli controlli, separatamente dallo stato del processo: un processo online può comunque avere una coda di posta non integra.

La diagnostica riporta il trasporto RPC, l'autenticazione, la freschezza dell'heartbeat e i tempi di ripetizione separatamente dal backlog di replica e dalle conferme di ricezione. Gli errori di lettura conservano la propria causa anziché apparire come una coda vuota o un nodo non esaminato. I ripristini storici mostrano conteggi separati per verificati e ripristinati; un journal di riconciliazione illeggibile rimane un avviso. La stessa interpretazione è disponibile tramite `omnitron node check <id>`; vedi [diagnostica operativa](./diagnostics.md#rpc-connection-and-replication).

La diagnostica separa il canale di replica dal relay di telemetria opzionale. Ogni nodo aggiornato espone l'osservazione del proprio relay: un controller può segnalare un aggregatore di database locale; un worker segnala esplicitamente **non applicabile** e rimanda alla replica durevole. Un endpoint mancante su un backend meno recente rimane **non disponibile**, così come gli errori di autenticazione e connettività. La CLI e la Console interpretano lo stesso contratto; un'assenza non diventa mai una lettura fittizia di stato integro o di perdita zero.

La modalità live esegue il polling di `OmnitronLogs.streamLogs`; gli intervalli temporali e le pagine precedenti utilizzano `queryLogs`. Entrambi applicano gli stessi filtri per nodo, applicazione, livello ed etichetta. La paginazione dello storico congela entrambi i limiti `from` e `to` e rilegge la riga di confine a ogni pagina; se lo storico si sposta sotto il cursore, la Console chiede di aggiornare anziché saltare o duplicare voci. La cancellazione dei filtri preserva i parametri URL del progetto e dello stack selezionati. La ricerca per applicazione, nodo e messaggio rimane visibile. **Filtri** espande etichette, livelli, intervalli temporali e il comando CLI copiabile; il relativo contatore mostra i gruppi di filtri avanzati attivi anche quando il pannello è compresso. Comprimere questo pannello non reimposta la query. I messaggi occupano una riga separata sugli schermi stretti e si espandono con Invio, Spazio o con un puntatore, incluse le voci prive di metadati strutturati. I colori del testo e della gravità seguono il tema chiaro o scuro attivo.
La ricerca confronta il testo letterale del messaggio nei record archiviati. Il filtro per livello corrisponde esattamente a ciascun livello selezionato nelle viste live e storiche. Scegli `unknown` per trovare i messaggi la cui sorgente non ha fornito una gravità riconoscibile. Per la stessa selezione su un nodo remoto, usa `omnitron logs <app> --node <node> --level unknown`. Un filtro CLI basato sull'ordine di gravità come `--level warn` include anche le gravità superiori. Espandi una riga per ispezionarne il nodo di origine, i metadati strutturati e — quando è presente un `traceId` — passare direttamente a quella traccia distribuita in **Tracce** senza perdere i filtri dei log.

Il controllo di copia fornisce `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` per l'ambito applicazione/nodo selezionato. I filtri di ricerca, livello e tempo non sono inclusi in quel comando base; l'opzione CLI `--grep` accetta un'espressione regolare. Usa **Cancella filtri** per azzerare i filtri dei log attivi senza perdere il workspace selezionato.

Gli amministratori il cui ruolo include `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` visualizzano anche **Reimposta storico** in **Log**. La conferma utilizza `ReviewDialog` di Prism con una frase di conferma digitata (`RESET LOGS` o `RESET BOTH`) e offre **Verifica record di audit** se la risposta di conferma va persa, in linea con [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Metriche {#metrics}

**Metriche** utilizza i grafici di Prism per CPU e memoria residente, con finestre da 5 minuti, 15 minuti e 1 ora. I bucket corrispondono rispettivamente a medie di 10 secondi, 30 secondi e 1 minuto. Le etichette temporali utilizzano il fuso orario locale del browser; i valori in byte usano unità binarie (KiB, MiB, GiB). La CPU non è limitata al 100%.

Nel workspace di sistema, le schede riepilogano i processi del controller. In un progetto, conteggiano le applicazioni negli stack selezionati, utilizzando lo stesso inventario di **Applicazioni**. Gli storici preservano l'identità della metrica, dell'applicazione e del nodo segnalante. Gli alias degli stack remoti vengono risolti dai deployment degli stack e dal registro dei nodi; un'applicazione con lo stesso nome su un'altra macchina non viene inclusa. I totali per applicazione sono l'impostazione predefinita; le linee dei processi figli sono attivabili esplicitamente e non devono essere sommate ai totali del processo padre.

- Seleziona il chip di una serie con il puntatore o la tastiera per nasconderla/mostrarla e confrontare direttamente le sorgenti etichettate di CPU e memoria (incluse letture compatte accessibili su viewport mobili).
- **Dati** apre una tabella scorrevole da tastiera con ultimo valore, media, picco, numero di campioni e istante dell'ultimo campione. Media e picco descrivono i bucket restituiti, non gli estremi grezzi a livello di singolo evento.
- I bucket mancanti interrompono la linea. Una finestra vuota e una query fallita hanno stati distinti; gli aggiornamenti falliti mantengono il grafico precedente con un avviso visibile. La diagnostica dello storage separa inoltre il throttling intenzionale dell'archivio sotto pressione del disco (`sampledOut`, mostrato nei dettagli di stato senza un avviso) dalle perdite per overflow del buffer (`droppedSamples`).
- **Live** controlla il polling ogni 10 secondi. L'aggiornamento manuale rimane disponibile. La modifica dell'ambito o della finestra carica tale selezione una volta anche quando Live è in pausa.
- L'acquisizione dei log è esplicitamente estesa all'intero daemon. Il pannello opzionale **Archivio log** mostra i conteggi cumulativi per tutti i progetti, indipendentemente dalla finestra temporale selezionata. La scansione dell'archivio viene eseguita solo mentre il pannello è espanso, al massimo una volta al minuto automaticamente.
- Gli amministratori con `OmnitronTelemetry.previewReset` e `OmnitronTelemetry.resetHistory` possono aprire **Reimposta storico** da **Metriche** per visualizzare l'anteprima e troncare lo storico delle metriche del controller (`RESET METRICS` o `RESET BOTH` in `ReviewDialog`), con **Verifica record di audit** disponibile se la risposta è sconosciuta.

Usa [Dashboard Builder](#dashboard-builder) in uno qualsiasi dei workspace per comporre i pannelli. **Metriche** e **Dashboard Builder** condividono un unico lettore dello storico, pertanto la modifica dell'intervallo temporale non richiede un nuovo recupero dell'inventario dei processi, dei conteggi dei log o dello stato dello storage.

### Topologia {#topology}

L'azione **Workspace** apre l'[editor dei target](./topology.md): bozze versionate, validazione del posizionamento, pannello **Capacità di replica** (con **Aggiungi repliche alla bozza** quando è dichiarata la `capacity` dello stack), evidenze delle connessioni e accettazione revisionata. I target accettati sono separati dalla configurazione di deployment e riavvio; le migrazioni a runtime non vengono eseguite dall'editor.

`/topology` è un diagramma di deployment costruito a partire da `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` e `OmnitronInfra.listContainers`. Mostra le macchine, le applicazioni, i servizi forniti e il gateway dello stack selezionato. Gli archi rappresentano la titolarità o le dipendenze dichiarate dei servizi, non il traffico di rete osservato. Una lettura incompleta viene etichettata esplicitamente.

Il grafo si apre a una scala leggibile (100% quando una scheda entra nella vista), anziché rimpicciolire ogni deployment nella finestra. Le schede compatte di Prism mostrano nome, stato e letture principali; gli elenchi dei processi, gli identificatori delle immagini e la configurazione completa rimangono nell'inspector. I grafi delle dipendenze utilizzano corsie consumer/provider con uno spazio di instradamento dedicato; sugli schermi stretti diventano una singola colonna. I grafi privi di evidenze di dipendenza utilizzano una griglia compatta. L'inspector delle connessioni spiega l'evidenza alla base di ciascun collegamento.

La barra degli strumenti offre la ricerca dei nodi, le viste a grafo e a elenco, lo zoom, il blocco del posizionamento, lo schermo intero e l'aggiornamento. **Adatta grafo** mostra tutti i nodi. Fai clic sulla percentuale per tornare a una scala leggibile. Trascina l'area di disegno per spostarti, pizzica per ingrandire oppure tieni premuto Ctrl/Comando mentre scorri per fare zoom. Quando l'area di disegno ha il focus, i tasti freccia spostano la vista, `+` e `-` regolano lo zoom, `0` adatta il grafo e `1` ripristina una vista leggibile. La minimappa presenta un margine interno attorno al proprio viewport e compare quando l'area di disegno dispone di spazio sufficiente, anche quando è aperto un inspector.

Trascina una scheda per riposizionarla. Una scheda con il focus si sposta con i tasti freccia. Tieni premuto Maiusc per spostarla più rapidamente. **Blocca posizioni dei nodi** impedisce spostamenti accidentali. I posizionamenti persistono tra un polling e l'altro e ai ricaricamenti in questo browser per il progetto e lo stack selezionati. **Disponi nodi** cancella tali posizionamenti e ripristina il layout responsivo. Cercando o selezionando un nodo, questo viene portato nella vista a una scala leggibile. Spostare una scheda ne modifica solo la posizione sulla mappa.

I collegamenti dichiarati usano porte distinte e aggirano le schede interposte. Le dipendenze condivise usano tracce separate. Le connessioni tra schede nella stessa colonna sfruttano lo spazio libero accanto a esse. Le aree di disegno ampie dispongono i gruppi di deployment affiancati. Gli schermi stretti presentano una sola colonna. Seleziona un nodo per evidenziarne i collegamenti immediati oppure scegli **Evidenzia collegamenti** per isolarli. Apri **Connessioni** per consultare le evidenze registrate. Se una scheda blocca un percorso, la relativa relazione rimane disponibile in questo elenco.

Selezionando un nodo si apre un inspector accanto al grafo sulle finestre ampie e un foglio modale sulle finestre strette. Le schede di Prism offrono le viste disponibili di panoramica, connessioni, configurazione, metriche e log. Lo storico di CPU e memoria per le app locali proviene dal servizio delle metriche, non da campioni generati all'apertura del pannello. Le letture si aggiornano con il polling; cambiare ambito azzera la selezione precedente. Una capacità host sconosciuta non viene rappresentata come indicatore. I controlli locali del ciclo di vita seguono i permessi della Console; le applicazioni remote restano gestite tramite il rispettivo stack proprietario.

### Container {#containers}

`/containers` nel workspace Omnitron mostra l'inventario Docker di questo controller, inclusi i container del control plane e quelli non assegnati. In un progetto, **Tutti gli stack** mostra i container locali appartenenti a quel progetto e i collegamenti ai relativi stack remoti. La selezione di uno stack locale restringe la tabella alle sue etichette di titolarità registrate. **Totale locale** conta le righe in quell'ambito.

Selezionando uno stack remoto o di cluster viene mostrata l'infrastruttura di sola lettura raggruppata per nodo, con le stesse osservazioni della pagina di dettaglio dello stack. Ciascuna riga disponibile mostra il servizio e il container, con porte, ciclo di vita, stato di salute e configurazione segnalati. Un nodo può riportare un inventario vuoto. Un inventario non disponibile mostra la propria copertura e l'eventuale motivo segnalato. Espandi **Servizi configurati** per ispezionare le dichiarazioni il cui stato di esecuzione non è ancora stato osservato.

L'accesso diretto carica le posizioni mancanti degli stack tramite lo store condiviso del progetto. Le posizioni sconosciute mostrano uno stato di caricamento; le letture fallite spiegano l'errore e offrono Riprova. La pagina non considera mai i metadati non disponibili dello stack come prova dell'assenza di stack remoti. La barra di stato gestisce l'aggiornamento continuo e i lettori concorrenti condividono un'unica richiesta.

L'inventario mostra stato osservato, immagine, stato di salute, porte pubblicate e ambito. **Non segnalato** non attesta lo stato di salute e **Non pronto** ispeziona l'ultimo probe nativo del container (`probeIssue`) indipendentemente dallo stato di salute aggregato di Docker. Apri **Verifica spazio** per ispezionare i margini dei volumi dell'host, i limiti di scrittura MinIO (con protezioni contro snapshot scaduti in modo che le stime obsolete non possano essere riutilizzate) e le prenotazioni batch di storage attive o in pausa. Ispeziona i log da una riga. Avvio, arresto, rimozione e caricamento dei log vincolano ogni mutazione all'ID Docker esatto del container esaminato (`expectedContainerId`), mostrano l'avanzamento sul container interessato, riconciliano le risposte non confermate tra gli aggiornamenti e prevengono azioni duplicate concorrenti affinché un clic obsoleto non possa agire su un container ricreato. Dopo una richiesta sul ciclo di vita, la Console aggiorna l'inventario osservato prima di abilitare un'altra azione. Un timeout o una disconnessione RPC indicano che la conferma di ricezione non è disponibile: l'operazione potrebbe essere già stata completata. La Console segnala tale incertezza e non riesegue mai automaticamente la mutazione. Se anche l'aggiornamento fallisce, la tabella mantiene l'ultimo inventario con un errore di lettura separato; ispeziona lo stato attuale prima di riprovare. Gli altri errori conservano il motivo segnalato. Le azioni sul ciclo di vita continuano a rispettare ruoli e titolarità. Un indicatore **Sola lettura** spiega le restrizioni del cluster o della piattaforma; porta il focus su di esso per esaminarne il motivo.

### Deployment {#deployments}

Apri **Distribuzioni** nello spazio di lavoro di sistema per visualizzare i trasferimenti e gli avvii registrati tra i vari progetti. Scegli un progetto o uno stack per restringere la tabella. Uno stack registrato con un proprietario noto rimanda allo stack di quel progetto. Apri **Stack** per ispezionarne lo stato attuale, **Release** per selezionare una build oppure **Audit** per la cronologia completa degli eventi.

La tabella predefinita mostra l'ultimo avvio registrato per ciascuno stack, includendo sorgente, attore e release quando registrati. Non dimostra cosa sia attualmente in esecuzione. La tabella separata delle app legacy conserva i record più vecchi, le cui etichette di versione richieste e i cui stati di successo non attestavano il deployment di un artefatto. Il suo vecchio percorso di mutazione è disabilitato sia in RPC sia nella Console; utilizza il flusso di lavoro release/stack per eseguire il deployment o tornare a una release precedente.

Le osservazioni dei trasferimenti seguono il progetto e lo stack selezionati, incluse le configurazioni importate. Ogni riga mostra il nodo, l'app, l'ultima fase e il messaggio diagnostico. **Dettagli trasferimento** espone l'ID dell'operazione, l'orario di osservazione e l'eventuale ID della release. Un'osservazione obsoleta o interrotta indica che il completamento è sconosciuto. I controller precedenti possono restituire osservazioni non attribuite, raccolte in un elenco espandibile separato. La pagina richiede soltanto le viste consentite per l'utente corrente. La CLI espone le stesse osservazioni tramite `omnitron stack progress`.

### Avvisi {#alerts}

Apri **Avvisi** nella navigazione globale per visualizzare gli avvisi di tutti gli spazi di lavoro. Quando la barra di stato mostra un conteggio di avvisi attivi, selezionalo per accedere direttamente ad **Avvisi attivi** all'indirizzo `/alerts#firing`. Questo funziona anche da uno spazio di lavoro di progetto. Il collegamento nella barra di stato richiede l'autorizzazione alla lettura del riepilogo degli avvisi, degli avvisi attivi e delle regole.

Le notifiche desktop e sonore utilizzano l'autorizzazione di lettura degli avvisi attivi. La prima lettura riuscita registra ciò che è già attivo. Gli avvisi successivi con gravità pari o superiore a quella selezionata in **Impostazioni** possono generare una notifica da qualsiasi pagina, inclusa una scheda in background. La revoca dell'accesso o la disconnessione scartano le letture in sospeso. Una sessione appena autorizzata inizia con il proprio elenco di avvisi attivi.

L'elenco degli avvisi attivi mostra fino ai 100 avvisi attivi più recenti, con gravità, messaggio e ora di attivazione. Un avviso confermato rimane nell'elenco fino alla sua risoluzione. Se gli avvisi rientrano prima che tu apra il collegamento, la sezione indica che non ci sono avvisi attivi. La conferma di un avviso e la modifica della relativa regola richiedono ciascuna l'autorizzazione corrispondente; gli aggiornamenti e le eliminazioni delle regole passano un valore ottimistico `expectedRevision` affinché le modifiche concorrenti falliscano in modo pulito anziché sovrascriversi silenziosamente a vicenda.

Un pannello unificato **Notifiche** (costruito con `NotificationCenter` di Prism) combina le notifiche di avvisi e flussi in un unico feed e sincronizza tra le schede le ricevute di lettura private per account tramite `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` e l'evento push `daemon.inbox_changed`. Le finestre di revisione utilizzano `ReviewDialog` di Prism affinché intestazioni e azioni di conferma rimangano visibili durante lo scorrimento di inventari lunghi.

### Pipeline {#pipelines}

Apri **Pipeline** per modificare le definizioni ed **Esecuzioni** per ispezionare i passaggi di un'esecuzione registrata. Lo spazio di lavoro selezionato filtra le definizioni in base ai relativi target correnti e le esecuzioni in base ai target salvati all'ammissione; puoi cercare direttamente le esecuzioni e ispezionare il nome di automazione originale di ciascuna esecuzione insieme al relativo ambito target. Una definizione con target in più stack appare in ogni spazio di lavoro corrispondente. Una ricevuta legacy con solo un progetto appare sotto **Tutti gli stack** per quel progetto. Le letture non riuscite nelle pagine successive mantengono il valore corrente di `page` in `AdminDataTable` in modo che **Pagina precedente** resti raggiungibile. Da un'esecuzione interrotta, usa **Ispeziona ricevute remote** per verificare il target oppure **Continua i passaggi rimanenti** per riprendere il lavoro revisionato.

### Tracce {#traces}

`/traces` è il visualizzatore di tracce distribuite con ambito di sistema supportato da `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` e `OmnitronTraces.getServiceMap`. La navigazione a partire dal `traceId` di una voce di log apre e carica direttamente le tracce corrispondenti in un'unica query preservando il contesto di navigazione. L'elenco delle tracce esegue il polling di `queryTraces` ogni 15 secondi (mettendolo in pausa mentre la finestra di dettaglio della traccia è aperta, con aggiornamento manuale tramite il pulsante della barra degli strumenti o il tasto `R`).

Filtra l'elenco delle tracce recenti (fino a 50 tracce corrispondenti, impaginate a 10 righe per pagina tramite `AdminDataTable`) per **Servizio**, **Operazione** e **Durata min (ms)**, oppure reimposta tutti i filtri con un clic. Selezionando una riga di traccia si apre una finestra modale **Dettagli traccia** che esegue il rendering di **`TraceTimeline`**, mostrando per ciascuno span il servizio, l'operazione, la barra temporale relativa, la durata e il chip di stato `ok` / `error`. Sopra l'elenco, **Mappa dei servizi** è compressa per impostazione predefinita dietro al proprio interruttore; quando viene espansa, esegue il proprio polling di `getServiceMap` ogni 15 secondi e mostra in tabella il conteggio delle chiamate da sorgente a destinazione, la latenza media e la percentuale di errori (evidenziata ogni volta che `row.errorRate > 0`).

### Nodi {#nodes}

`/nodes` — inventario dei nodi della flotta. Per ogni nodo:
- Stato, hostname, timestamp dell'ultimo rilevamento.
- Barra di uptime (90 giorni di segmenti verdi/gialli/rossi — basata su `getUptimeBar`).
- L'orario dell'ultimo controllo di integrità registrato si aggiorna insieme allo stato del nodo, indipendentemente dall'aggregazione storica più lenta. Una lettura della cronologia non disponibile conserva l'ultima evidenza e mostra un avviso.
- Test di connettività SSH.
- Azioni per nodo: svuota (drain), rimuovi, modifica.
- La modifica dell'host, della porta SSH, dell'utente o del metodo di autenticazione di un nodo cancella qualsiasi bozza di credenziali SSH inserita e blocca **Salva** finché non viene selezionata esplicitamente una chiave elencata o una password per la nuova destinazione; le chiavi rilevate non vengono mai selezionate automaticamente. La rinomina di un nodo mantiene le credenziali archiviate. La sostituzione di una chiave crittografata richiede una nuova passphrase oppure la selezione esplicita dell'opzione per rimuovere la passphrase archiviata. La perdita dell'accesso al rilevamento delle chiavi cancella soltanto i campi della chiave e della passphrase.
- **Diagnostica** segnala la partecipazione al cluster, le applicazioni del nodo non integre (facendo scadere i controlli di disponibilità obsoleti invece di presentare vecchi esiti positivi come attuali) e le operazioni destinatario pubblicizzate da quel backend; i filtri sui nodi non integri mantengono lo stato attivo durante l'analisi della diagnostica mirata. La mancanza di prove di partecipazione da un daemon precedente viene mostrata come sconosciuta.

In **Nodi → Aggiornamenti gestiti del backend**, un amministratore sceglie la build e l'ordine dei server. **Prepara dal catalogo del controller** distribuisce un runtime sigillato corrispondente a ciascun server. La preparazione restituisce immediatamente un collegamento e mostra l'avanzamento della qualificazione, un timer trascorso in tempo reale, i chip **Corrente al preflight** e `preflightSelectionRevision` sotto **Dettagli su proprietario e rollback**. Verifica il candidato, il proprietario e il target di rollback di ciascun server prima di scegliere **Applica piano revisionato**. I parametri URL `?rollout=` ripetuti o vuoti vengono rifiutati con un ripristino a **Ultimo rollout**; un controllo tramite `sessionStorage` per scheda + blocco in corso impedisce clic duplicati di pianificazione/applicazione durante la riconciliazione, scarta le ricevute obsolete o regressive (`discardSuperseded`), offre i controlli **Verifica stato** e **Segui richiesta** e aggiorna automaticamente la tabella dei nodi una volta che un rollout raggiunge uno stato terminale. Gli utenti in sola lettura possono riaprire la ricevuta per vedere cosa è stato completato e dove si è interrotta l'esecuzione. Consulta [passaggio di consegne della flotta](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) per lo staging degli artefatti, i comandi CLI e il ripristino.

### Backup {#backups}

Apri **Infrastruttura → Backup** (`/backups`, ambito di sistema) per ispezionare la copertura dei backup, i record degli archivi e le ricevute delle operazioni senza eseguire mutazioni. La pagina richiede almeno uno tra `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` o `OmnitronBackups.listOperations`. Sia **Backup** (`/backups?tab=archives|operations`) sia **Impostazioni** (`/settings?tab=sessions|security|notifications`) supportano URL `?tab=` salvabili nei segnalibri, la cronologia Indietro/Avanti del browser e il fallback in base alle autorizzazioni; **Impostazioni** carica le sessioni attive su richiesta. Ciascuna scheda si carica in modo indipendente all'apertura con un pulsante manuale **Aggiorna** e nasconde le righe precedenti se una lettura fallisce:

- **Copertura** (`getBackupStatus`): avvisi di pausa di ammissione o di operazioni non confermate, pianificazioni configurate (prossima esecuzione, esito dell'ultimo passaggio, conteggi di errori, elementi saltati ed esclusi), esclusioni pianificate e copertura per stack.
- **Archivi** (`listBackups`): tabella ricercabile per origine, database, bucket o ID archivio con data UTC e dimensione, segnalando esplicitamente le origini legacy non registrate e l'ambito del corpo dell'oggetto.
- **Operazioni** (`listOperations`): ricevute di backup/ripristino in sospeso e revisionate, inclusi gli ID delle operazioni e gli stati `Reviewed · outcome still unknown`.

I record degli archivi e i nomi delle pianificazioni visualizzati provengono dall'indice del controller; non verificano la raggiungibilità della destinazione né dimostrano l'idoneità al ripristino. Utilizza [`omnitron backup`](./cli.md#backups) per le mutazioni e il ripristino operativo.

### Progetti {#projects}

`/projects` è il registro dei progetti con ambito di sistema, aggiornato ogni 15 secondi mentre la scheda è visibile e rispecchiato dal selettore dello spazio di lavoro nell'intestazione. Cerca i progetti registrati per nome o percorso; ogni scheda mostra il nome visualizzato e l'identificatore di registro del progetto, il conteggio degli stack attivi rispetto al totale degli stack registrati (separando le sorgenti di configurazione primarie da quelle importate), il percorso assoluto della directory, gli stack abilitati e l'età della registrazione; selezionando la scheda si apre lo spazio di lavoro di quel progetto. Le modifiche alla registrazione proteggono da revisioni obsolete quando i metadati del progetto cambiano in modo concorrente.

Le azioni disponibili seguono le autorizzazioni di `OmnitronProject`:

- **Crea progetto** (`reviewProjectCreation` e `createProject`) — genera la struttura iniziale di un progetto revisionato.
- **Aggiungi progetto esistente** (`addProject`) — registra una directory di repository esistente contenente una configurazione Omnitron (dopo l'anteprima con `omnitron init --existing --check`).
- **Importa stack** (`importConfiguration`) — collega le configurazioni di stack delle sottodirectory al progetto selezionato.
- **Impostazioni progetto** (`updateProject`) — aggiorna il percorso del repository registrato ed elenca le configurazioni di stack collegate.
- **Rimuovi registrazione** (`removeProject`) — annulla la registrazione del progetto senza eliminare alcun file o risorsa conservata su disco, mostrando i motivi di blocco (incluso `runningStacks > 0`) quando la rimozione è bloccata.

### Sistema {#system}

Apri `/system` per ispezionare l'host su cui è in esecuzione un demone. **Host** seleziona il demone connesso o un nodo mesh registrato quando il tuo ruolo consente le letture remote. Il nodo selezionato e la scheda di dettaglio sono inclusi nell'URL. Ogni lettura identifica l'host segnalante, l'orario di raccolta e la durata. **Live** esegue il polling ogni cinque secondi mentre la scheda è visibile. Mettilo in pausa per confrontare i valori oppure usa **Refresh system snapshot** per effettuare una singola osservazione.

In Omnitron 0.4.15, **Inspect storage** apre le letture hardware quando l'host selezionato segnala un guasto. Nella scheda **Storage**, lo stato dell'hardware e la capacità del filesystem restano visibili in modo indipendente. Puoi vedere quanti membri del mirror sono sincronizzati anche quando un filesystem dispone di ampio spazio libero. Consulta [Diagnosticare un mirror degradato](diagnostics.md#host-storage-health).

Il controller richiede al nodo selezionato il proprio snapshot attraverso la mesh autenticata. Entrambe le estremità devono supportare questa lettura. Se un nodo meno recente rifiuta le credenziali mesh, la pagina indica il nome del nodo e il permesso da verificare. Un viewer può selezionare un nodo. Le credenziali del nodo possono rispondere esclusivamente per il proprio host.

Il carico della CPU, la memoria allocata (committed), il punto di mount più pieno e il throughput di rete condividono un riepilogo compatto. **Overview** include l'uptime dell'host e del demone, la memoria dei processi, la build segnalata e il carico espandibile per singolo core. **Storage** elenca tutti i punti di mount rilevati in ordine di utilizzo con i rispettivi byte disponibili. **Network** elenca le interfacce esterne rilevate con entrambe le famiglie IP e la velocità del collegamento. Sui peer aggiornati, la velocità aggrega le interfacce esterne attive non appena i campioni sono disponibili. I peer meno recenti riportano il proprio ambito di campionamento di rete originale.

Uno snapshot parziale indica ciascun collector mancante e il relativo motivo. Un peer non disponibile mantiene la propria ultima osservazione accompagnata da un avviso. Il cambio di host azzera la lettura precedente. Uno snapshot più vecchio di 15 secondi viene contrassegnato come obsoleto. Un clock remoto avanti di oltre 15 secondi viene segnalato separatamente. La CLI e gli agenti possono ottenere lo stesso snapshot con `omnitron --json system --node <id>`.

### Generatore di dashboard {#dashboard-builder}

Apri `/dashboard-builder`, seleziona una dashboard, quindi scegli **Edit layout**. **Add panel** consente di scegliere conteggi delle applicazioni e totali delle risorse, storico conservato di CPU o memoria, errori e riavvii, runtime del controller o alert attivi. Imposta il titolo, la larghezza e il nome esatto opzionale dell'applicazione. Un pannello applicativo segue il progetto e lo stack selezionati. I pannelli del controller identificano esplicitamente il proprio ambito.

Usa le opzioni di un pannello per modificarlo, spostarlo prima o dopo (inclusi gli
spostamenti diretti da tastiera con protezione dai conflitti contro modifiche simultanee del layout) oppure
rimuoverlo. Queste azioni funzionano da tastiera. Le schede si ridispongono su una singola colonna sugli schermi stretti. L'azione **Data** di un grafico apre le osservazioni esatte su cui si basa. I grafici storici utilizzano i campioni conservati con i loro timestamp originali. I campioni mancanti lasciano delle interruzioni. Una sorgente non disponibile o un permesso mancante viene mostrato sul pannello interessato. Una richiesta di alert fallita non può trasformarsi in un conteggio pari a zero.

Con **Live** in pausa, la selezione di un'altra sorgente dati o finestra storica ne esegue la lettura una sola volta. **Refresh** richiede un'altra osservazione.

**Dashboard options → Settings** modifica il nome, l'intervallo di aggiornamento e la finestra storica. **New dashboard** avvia una bacheca vuota. **Duplicate** crea un layout indipendente. **Export layout** e **Import layout** trasferiscono file JSON con controllo di versione tra browser diversi. Le importazioni validano il layout e creano una dashboard separata. Le modifiche al layout vengono salvate in questo browser. Se l'archiviazione rifiuta una scrittura, esporta il layout della sessione prima di chiudere. Il documento contiene definizioni dei pannelli e filtri. Le misurazioni e i permessi provengono dalla Console ricevente.

### Impostazioni {#settings}

`/settings` utilizza quattro schede Prism per l'account autenticato e le preferenze
degli alert locali al browser:

- **General** — mostra il profilo dell'account corrente (nome utente, nome visualizzato,
  ruolo, ID utente) insieme alla scheda **Backend runtime** (`BackendRuntimeCard`).
- **Security** — cambio password self-service validato lato client tramite
  `consolePasswordError` prima di invocare `OmnitronAuth.changePassword`.
- **Sessions** — elenca le sessioni attive da `OmnitronAuth.getActiveSessions`,
  contrassegna la sessione `current`, revoca le singole sessioni non correnti tramite
  `OmnitronAuth.signOut` e offre **Revoke All Others** quando è attiva più di un'altra
  sessione.
- **Notifications** — interruttori locali al browser (`localStorage`) per le notifiche
  desktop (richiedendo il permesso `Notification` del browser all'attivazione), gli avvisi
  sonori e la soglia minima di gravità (`ALERT_SEVERITIES`: `info`,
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
`omnitron_token` (tramite `SessionTokenStorage` di Prism). Il logout
lo rimuove e invoca `OmnitronAuth.signOut({ sessionId })`. I metodi
`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` dichiarano un accesso di trasporto anonimo. Gli ID di sessione restano credenziali bearer; la disconnessione autenticata verifica inoltre la titolarità.

## RBAC nella UI {#rbac-in-the-ui}

La webapp utilizza i tre ruoli umani del demone (`viewer`, `operator`, `admin`) tramite `OmnitronAccess.describe()`. La risposta viene costruita a partire dai decoratori RPC attivi e dalle regole di autorizzazione. Nel browser non esiste alcuna matrice di ruoli gestita in modo indipendente.

| Superficie | Comportamento |
| --- | --- |
| Navigazione e pagine protette | Visibili solo quando il metodo di lettura sottostante è autorizzato (`/audit` richiede sia `OmnitronAudit.available` che `OmnitronAudit.list`; `/pipelines` di progetto richiede `OmnitronPipelines.listWorkspace`; `/backups` richiede qualsiasi permesso di lettura `OmnitronBackups`) |
| Controlli di modifica e finestre di dialogo | Nascosti quando la corrispondente capacità RPC è assente |
| Access | Mostra i permessi sui metodi dell'account corrente; i controlli degli account amministratore richiedono i rispettivi permessi |
| Workspace SSH | Solo amministratori, con verifiche attive della sessione e della titolarità su ogni operazione |
| Impostazioni | Preferenze dell'account/sessione corrente e cambio password |

`useAccess()` e `Can` utilizzano capacità tipizzate `service.method`; `AccessBoundary` usa l'entry point di autenticazione solo-guardia di Prism. Una verifica mancante o fallita non concede alcun accesso. Il demone applica in modo indipendente i controlli su ogni richiesta. Consulta [Accesso alla Console](./access.md) per i limiti e i punti di estensione.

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

I canali vengono validati rispetto a `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, ecc. — nomi sconosciuti restituiscono `400 Bad Request`) e `unsubscribe()` non accetta argomenti perché rilascia la sottoscrizione del peer chiamante. La Console utilizza due trasporti per un'unica API Netron. Le chiamate tipizzate come `OmnitronLogs.queryLogs` e `OmnitronNodes.getKernelRollout` usano il trasporto HTTP sotto `/netron/` (distinguendo le cadute di trasporto ambigue dai fallimenti confermati tramite `isLostRpcAcknowledgement` da `@omnitron-dev/omnitron/dto/services`). Gli eventi push usano il trasporto WebSocket su `/ws`. Il browser autentica il proprio peer Netron e si sottoscrive tramite `OmnitronEvents`.

La webapp effettua la sottoscrizione tramite un singolo `DaemonWsClient`
(`src/netron/ws-client.ts`) che alimenta lo store realtime condiviso.
La barra di stato mantiene attiva una sottoscrizione in tutta la Console autenticata,
incluso l'accesso diretto a Access, Files o Terminal. Le sottoscrizioni delle pagine condividono
la stessa connessione; uscire da una pagina non disconnette la barra di stato.

**Live** indica che sia l'autenticazione sia la sottoscrizione agli eventi hanno avuto successo.
**Polling** indica che il push non è disponibile e un polling limitato fornisce gli aggiornamenti.
Il rilascio dell'ultimo consumer reimposta immediatamente lo stato della connessione; una pagina precedentemente
connessa non può lasciare un indicatore Live obsoleto. La disconnessione e le sessioni
revocate chiudono le rispettive sottoscrizioni. Queste regole si applicano a ogni ruolo autorizzato.

## Modalità di build ed esecuzione {#build--run-modes}

### Modalità di sviluppo {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Il client RPC utilizza un `baseUrl` relativo, quindi il server di sviluppo Vite
fa da proxy verso il demone (vedi `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP del demone) e `/ws` → il trasporto WebSocket Netron
del demone su `:9802`. Il demone deve essere già
in esecuzione (`omnitron up`).

Il server di sviluppo è posizionato intenzionalmente sulla porta `9810`, al di fuori dell'intervallo `9800`–`9803`.
In passato richiedeva la porta `9802` — la porta WebSocket del demone — perciò non poteva
avviarsi mentre il demone con cui deve comunicare era in esecuzione,
e il suo stesso proxy `/ws` puntava su se stesso. Accedi con lo stesso account che usi per la
build di produzione — la migrazione `001_initial_schema` crea un singolo utente
`admin` con password `admin` al primo avvio del demone, e la
password deve essere cambiata tramite Settings → Security prima dell'esposizione esterna. L'avvio della Console ripiega su loopback finché questa password predefinita rimane in uso. Un master rifiuta la registrazione pubblica TCP/HTTP/WebSocket finché il controllo delle credenziali non conferma che le credenziali predefinite non sono più accettate; anche un controllo non disponibile rifiuta la pubblicazione.

### Build di produzione {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Il bundle compilato viene generato in `webapp/dist/`. **Non** viene servito
direttamente dal demone — `omnitron webapp start` avvia un container
`omnitron-nginx` che monta `dist/`, lo serve sulla porta
`:9800` ed esegue il reverse proxy di `/netron/*` verso il listener HTTP
del demone (`:9801`) e di `/ws` verso il suo trasporto WebSocket (`:9802`).

Un container nginx in esecuzione può leggere direttamente questa directory. Per la validazione
mentre la Console sta servendo traffico, utilizza la [build isolata](#publishing-console-updates)
dalla root del repository Omni. La directory di output deve essere nuova.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Attiva insieme backend e frontend quando una modifica aggiunge servizi RPC.
`OmnitronAccess` e `OmnitronTerminal` vengono registrati durante l'avvio del master;
copiare semplicemente gli asset del browser non può attivarli. Pianifica il riavvio del demone tenendo conto
dei carichi di lavoro supervisionati, verifica i nuovi servizi tramite CLI, quindi commuta gli
asset serviti. Mantieni disponibile il frontend precedente per un eventuale rollback.

Prima del riavvio, annota lo stato di ciascuna applicazione e lo stato dei processi figli,
non solo il conteggio aggregato dei servizi online. Verifica che gli eseguibili nativi esistano ancora,
che il grafo delle dipendenze installate risolva l'istanza di Titan prevista e
che i controlli di runtime immutabili abbiano esito positivo. Processi di lunga durata possono restare sani
anche dopo che le loro dipendenze su disco sono diventate incompatibili con un nuovo avvio.

Conserva il backend precedente, il frontend, la configurazione, uno snapshot coerente del database,
i lockfile e gli artefatti effettivi delle dipendenze. Una revisione del codice sorgente o un
manifest di hash da soli non possono ricostruire un runtime non archiviato collegato in sviluppo.
Non sostituire il vecchio hash di integrità di un esperimento per ammettere nuove dipendenze;
registra una continuazione distinta e mantieni i risultati precedenti.

Dopo l'attivazione, verifica i permessi effettivi con `omnitron access show`,
confronta ogni processo precedentemente in esecuzione con la baseline e controlla lo stato di salute dell'applicazione
oltre allo stato del processo. Testa le viste admin, operator e viewer,
la revoca della sessione e una connessione SSH verificata in modo indipendente. Verifica che
le modifiche di trust e gli eventi del ciclo di vita del terminale compaiano in Audit. Rimuovi gli account
di test temporanei e chiudi le shell di test al termine della verifica.

### Aprire la webapp {#open-the-webapp}

| Comando | Effetto |
| ------- | ------- |
| `omnitron webapp build` | Compila il bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Avvia il container `omnitron-nginx` che serve i file statici + gateway (`-f`/`--force` lo ricrea) |
| `omnitron webapp stop` | Arresta e rimuove il container nginx |
| `omnitron webapp status` | Segnala se il container della console è in esecuzione / integro |
| `omnitron webapp open` | Apre la webapp in esecuzione nel browser di sistema (la avvia prima se è arrestata) |

Tutti i comandi del ciclo di vita della Console supportano `--json` con un unico risultato strutturato e
senza testo di avanzamento. Un'operazione successiva fallita dopo un avvio riuscito viene segnalata come
`outcome: "applied"`, anziché far intendere che la Console sia stata nuovamente arrestata.
Usa `omnitron --json webapp status` per ispezionare lo stato osservato del container;
consulta [Output CLI ed esiti del ciclo di vita](./cli.md#webapp-console-ui).

## Selettore di progetto {#project-switcher}

L'intestazione mostra il workspace indicato dall'URL corrente. Usa il menu del workspace per tornare a un progetto. L'apertura di un link verso un altro progetto ti porta al proprietario della risorsa, anche in una nuova scheda. Il pulsante Indietro del browser riporta all'indirizzo precedente e al relativo filtro dello stack.

## Dati vuoti e non disponibili {#empty--error-states}

Un inventario completato con zero voci mostra uno stato vuoto. Un errore di lettura iniziale mostra il relativo errore e un'azione per riprovare. Quando un aggiornamento fallisce dopo un successo precedente, le pagine che conservano l'ultima osservazione la contrassegnano come obsoleta. La negazione dell'accesso cancella le letture protette nella vista interessata. Una risposta tardiva dalla vista precedente non può ripopolarla. Verifica il workspace corrente e i permessi prima di riprovare.

## Caratteristiche delle prestazioni {#performance-characteristics}

- **Code-splitting** — ogni pagina è caricata con `React.lazy`.
- **HMR** — Vite + SWC; istantaneo in sviluppo.
- **Polling + push** — le pagine interrogano il daemon a intervalli regolari e
  lo store realtime condiviso `zustand` applica gli eventi inviati in push; nessun
  livello di cache TanStack/React Query. `usePolledResource` e
  `usePollingEffect` collegano il polling in `useLayoutEffect` (aggiornando i ref delle callback
  solo dopo i render confermati) in modo che `<Suspense>` di React disconnetta i timer e
  sospenda le letture in background mentre una vista è sospesa o nascosta, e i lettori
  di inventario montati rimangano disponibili durante i polling nella fase di layout.
- **WebSocket** per i subscriber di `OmnitronEvents` — un
  socket `DaemonWsClient` per scheda.

## Aggiungere una nuova pagina {#adding-a-new-page}

1. Inserisci la pagina in `src/pages/` e registra la sua route lazy in `src/routes/index.tsx`.
2. Dichiara l'ambito di sistema o di progetto della pagina, i permessi RPC richiesti e il supporto per il filtro dello stack in `src/routes/navigation.tsx`. La barra laterale, la command palette e il route guard leggono la stessa definizione. Usa il builder condiviso degli URL del workspace per i link alle risorse.
3. Esegui le letture tramite il servizio Netron tipizzato in `src/netron/client.ts`. Riutilizza l'inventario condiviso per i dati di progetto e `usePolledResource` per le letture aggiornate in modo indipendente.
4. Verifica l'accesso diretto, i cambi di workspace e il ruolo con i privilegi minimi che può usare la pagina.

## Anti-pattern {#anti-patterns}

- **Salvare segreti in `localStorage`.** Usa solo il token di autenticazione;
  per i segreti veri e propri, `OmnitronSecrets` del daemon è il posto
  giusto.
- **Usare il polling invece della sottoscrizione.** Quando `OmnitronEvents`
  emette già la modifica, usalo — risparmia al daemon molti
  roundtrip RPC.
- **Aggirare `AuthGuard`.** Ogni route protetta dovrebbe trovarsi
  sotto il wrapper `<AuthGuard>`; i controlli di autenticazione ad hoc per pagina
  tendono a divergere.
- **Chiamare il daemon direttamente con `fetch`.** Usa i proxy di servizio
  tipizzati da `src/netron/client.ts` — trasportano il
  bearer token e ti forniscono tipi end-to-end dai DTO del daemon.

## Amministrazione SSH e dei ruoli {#ssh-and-role-administration}

[Workspace SSH](./terminal.md) fornisce schede terminale indipendenti, vista divisa, ricerca, revisione dell'incollaggio e un ciclo di vita condiviso CLI/backend tramite Xec. Viene caricato in modo lazy e rimane montato durante la navigazione dopo il primo utilizzo.

[Accesso](./access.md) mostra la policy del daemon in esecuzione a ogni ruolo umano. Gli amministratori possono creare account, modificare ruoli e revocare sessioni. Le modifiche agli account e le relative righe di audit vengono confermate insieme; le query sulla directory degli account non restituiscono mai hash di password o segreti del secondo fattore.

## Navigazione compatta e scorrimento {#compact-navigation-and-scrolling}

Le pagine della Console usano un unico percorso breadcrumb per la posizione e la navigazione. Un'intestazione nascosta di primo livello e il titolo della scheda del browser conservano il nome della pagina per l'accessibilità. I breadcrumb padre utilizzano il routing lato client, quindi la navigazione tra le sezioni preserva i workspace montati e le relative sessioni SSH. Le azioni della pagina rimangono accanto al percorso; le intestazioni del contenuto continuano a identificare schede e sottosezioni.

La voce attiva nella barra laterale identifica la sezione che possiede la risorsa aperta. I breadcrumb padre puntano agli inventari che l'operatore può leggere. Il pulsante Indietro del browser ripristina la pagina di provenienza con il suo workspace e filtro originali.

La shell dell'applicazione occupa il viewport disponibile. Intestazione, navigazione e barra di stato rimangono all'interno della finestra, mentre le pagine ordinarie scorrono nella regione principale. I riquadri SSH e il canvas della topologia gestiscono il proprio scorrimento interno. La barra di stato nasconde progressivamente i dettagli secondari sugli schermi stretti, mantenendo visibili lo stato della connessione e la salute dell'applicazione. I token del tema Prism forniscono i colori di sfondo del terminale, testo, cursore e selezione.


### Feedback per le operazioni {#feedback-for-operations}

Le attività avviate dall'utente rispondono immediatamente nel punto di azione. Il componente condiviso
`OperationStatus` della Console mostra il nome dell'operazione, il contesto rilevante e il tempo di attesa
trascorso; i pulsanti di caricamento MUI prevengono invii ripetuti. Dopo dieci secondi, lo
stato indica esplicitamente che è ancora in attesa di conferma. Questi sono indicatori di attesa,
non stime di avanzamento. Gli screen reader ricevono lo stato dell'operazione
senza annunci vocali ogni secondo; le preferenze di movimento ridotto vengono rispettate.

La connessione/chiusura SSH, l'apertura e il salvataggio dei file, i controlli di trasferimento, le modifiche ad account e
ruoli, le importazioni di stack, le letture/pianificazioni/modifiche della topologia, i salvataggi di definizioni di automazione,
la pulizia delle release e l'aggiornamento manuale dei nodi utilizzano questo feedback. Gli errori rimangono
nella finestra di dialogo o nel workspace in cui l'operazione è stata richiesta. Le mutazioni non vengono
riprovate automaticamente. Un timeout della richiesta non deve essere descritto come prova che
l'operazione remota sia fallita o sia stata annullata.

Durante un aggiornamento in background la vista autorizzata corrente può conservare l'ultima
lettura riuscita. Un aggiornamento esplicito mostra il proprio stato di attesa. I trasferimenti
mantengono l'avanzamento di byte/file dal daemon; un caricamento in attesa di pubblicazione non
implica il completamento semplicemente perché tutti i byte sono stati trasmessi.

Il contratto di progettazione per ogni nuova azione è lo stesso: riscontro immediato,
uno stato di attesa veritiero, un risultato confermato o un errore azionabile e dettagli
su richiesta. Mantieni il feedback principale accanto al controllo di avvio; evita banner e
finestre di dialogo duplicati. Il completamento sconosciuto è uno stato distinto, mai un successo o una
percentuale inventata. Il focus da tastiera e gli annunci di stato accessibili fanno
parte dell'azione, non sono una modalità di interazione aggiuntiva.

La CLI e gli agenti devono ricevere le stesse categorie di esito e gli stessi ID diagnostici della
Console. In HTTP RPC, errori numerici stabili distinguono accesso negato (403), identità
persa (401), conflitti (409) e autorità non disponibile (503). Né uno spinner
né una stringa di errore in inglese costituiscono un contratto di automazione.

### Lettura di un evento di log espanso {#reading-an-expanded-log-event}

Un evento espanso prosegue la riga selezionata su un'unica superficie, con un sottile accento di
livello e contesto allineato separato da divisori sottili. I messaggi su più righe conservano
le interruzioni di riga e i token lunghi vanno a capo all'interno del viewport. Su finestre strette il
messaggio si sposta sotto l'ora, l'applicazione e il livello, e i campi dei metadati si impilano.

**Invio** o **Spazio** sulla riga la espande. **Esc** comprime l'evento e
riporta il focus sul controllo di apertura. I campi dell'applicazione, i tempi di evento e di acquisizione,
il flusso di origine, la traccia e le etichette restano leggibili senza aprire una scheda JSON.
**Evento grezzo** espone il record originale completo, inclusa la sequenza di acquisizione
e i metadati di ricezione. **Copia JSON** copia quel record e segnala un errore degli appunti
con un fallback di testo selezionabile.

### Tabelle, filtri e overlay {#tables-filters-and-overlays}

I componenti condivisi di Prism `Table` e `AdminDataTable` contengono lo scorrimento orizzontale all'interno di
`TableViewport`. Porta il focus su una regione di tabella con nome per scorrere con la tastiera; le righe con
`onRowClick` accettano anche Invio e Spazio senza intercettare link o pulsanti
annidati. La paginazione rimane fuori dalle righe scorrevoli e si riorganizza quando il suo
contenitore è stretto. `maxHeight` vincola le righe, non la paginazione. La Console assegna
alle tabelle operative larghe una larghezza minima leggibile invece di comprimere le loro
colonne nella finestra.

Audit è una cronologia riservata agli amministratori delle azioni del control plane tra i progetti;
il selettore del workspace non la restringe. I filtri per risorsa, azione e attore
sono espliciti. Ogni riga mostra un timestamp compatto, azione, esito e attore.
Espandila con un clic, Invio o Spazio per leggere ora esatta, risorsa, origine e
dettagli strutturati tramite lo stesso renderer di campi dei log delle applicazioni. Esc
comprime i dettagli. Gli identificatori lunghi vanno a capo all'interno della riga.

I badge degli attori mantengono la distinzione tra **Client locale** (`omnitron-local`,
CLI o MCP ammessi tramite il socket Unix privato), **Sistema** (l'azione stessa del
daemon), **Servizio** (un altro principal del control plane) e **Utente** (un account della
Console). L'identità memorizzata completa resta disponibile nei dettagli; un badge non
inventa un nome utente né unisce principal distinti.

**Carica meno recenti** blocca la pagina visibile e segue l'ID dell'ultima voce. Il
server ordina i pareggi di timestamp per ID e confronta i timestamp all'interno di PostgreSQL,
così la minore precisione dei timestamp di JavaScript non può saltare record. **Riprendi** o
**Aggiorna** torna alla pagina più recente. Un cursore eliminato richiede l'aggiornamento;
una cronologia non disponibile non viene rappresentata come una traccia vuota e integra. I dettagli
strutturati sono limitati e le credenziali vengono oscurate sia in scrittura che in lettura,
inclusi gli array annidati dei record più vecchi. I segnaposto storici `[object]`
non possono recuperare informazioni che non sono mai state memorizzate.

Accesso usa un menu compatto per le azioni sugli account, un riferimento dei ruoli comprimibile e una
ricerca dei permessi cancellabile con uno stato esplicito di nessuna corrispondenza. I permessi continuano
a provenire dal daemon; la riorganizzazione visiva non modifica la policy.

Moduli e menu ereditano gli override MUI di Prism. Le finestre di dialogo riempiono i viewport piccoli usando
`100dvh`; il loro contenuto scorre mentre i pulsanti di azione restano raggiungibili. Le etichette lunghe dei menu
vanno a capo, le coppie di campi dei moduli si impilano sulle finestre piccole e le azioni secondarie degli account
riportano il focus della tastiera sul rispettivo trigger alla chiusura. Apri una finestra di conferma
per esaminare un'operazione; la sola apertura di un menu o di un modulo non la esegue.

La selezione del workspace utilizza lo stesso menu MUI e la stessa spaziatura Prism di azioni di riga,
controlli Select e menu contestuali. I gruppi di menu hanno spaziatura simmetrica dei divisori,
e il menu scorre all'interno del viewport come un'unica regione da tastiera. I tasti freccia
spostano tra le voci; Home/Fine raggiungono le estremità. **Aggiungi progetto** apre il
modulo di registrazione esistente ed è offerto solo con `OmnitronProject.addProject`; l'apertura
del modulo non registra nulla.

Esegui tutti i test della Console con `pnpm --dir apps/omnitron/webapp test`. Questo comando
include sia i test in `test/webapp` sia quelli colocati in `webapp/src` utilizzando gli stessi alias
della suite del pacchetto, inclusi i punti di connessione reali dei nodi della topologia.

La Console passa `omnitronTheme` condiviso da Prism a `PrismProvider`. Il tema fornisce le superfici chiare e scure, la geometria dei componenti e gli stati di interazione.

## Workspace di automazione {#automation-workspace}

Gli amministratori usano **Pipelines** per modificare le dipendenze delle attività, selezionare i target di esecuzione e verificare una definizione esatta prima di avviare un'esecuzione. Apri un'esecuzione registrata per ispezionarne i passaggi e l'output. [Esecuzione e recupero delle pipeline](./automation.md)

**Flows** collega sorgenti, decisioni e output. Un amministratore può testare un evento di esempio e ispezionare un effetto proposto prima di attivare il grafo nel workspace selezionato. [Crea un flusso di eventi](./flows.md)

**Agent Studio** collega un operatore a un team tramite connettori di sottoscrizione locali. Nel workspace di sistema un'intervista può consigliare uno starter di progetto. In un workspace di progetto la conversazione appartiene a quel progetto e può essere limitata a un singolo stack. Bozze, allegati e invii pendenti restano isolati nella rispettiva conversazione originale e gli ID di destinazione della query duplicati vengono rifiutati. L'operatore esamina la proposta. La creazione dei file e il deployment utilizzano i permessi e il processo di revisione dei rispettivi servizi. [Prova Agent Studio](./studio.md#try-agent-studio)

## Configurazione del watch {#watch-configuration}

La riattivazione del watch utilizza l'ultima configurazione di avvio o di ricaricamento accettata dal daemon, inclusa una configurazione selezionata da un progetto registrato. Non riscopre una configurazione non correlata dalla directory di lavoro del chiamante. I build watcher per le applicazioni registrate compaiono nello stesso stato di watch dei file watcher classici.

Le letture delle definizioni, le build iniziali e le ricompilazioni in modalità watch risolvono le etichette sorgente del compilatore e la diagnostica rispetto al punto di ingresso dei sorgenti. Non dipendono dalla directory di lavoro del processo controller. Il codice sorgente dei pacchetti del workspace viene compilato secondo la stessa policy di risoluzione; i pacchetti installati mantengono la propria identità di dipendenza a runtime.


## Workspace dei file {#file-workspace}

[Files](./files.md) mette a disposizione due percorsi su nodo indipendenti a schede, la modifica testuale con verifica della versione e copie durevoli tra nodi. Le schede e le viewport tabellari di Prism condividono la shell di Console; CodeMirror viene caricato solo quando si apre un documento. Le finestre strette mantengono entrambi i pannelli tramite un selettore A/B. L'esportazione predefinita è `/`, limitata dall'autorizzazione dell'amministratore e dall'account OS del daemon; la configurazione del nodo può restringere le directory radice, renderle di sola lettura o disabilitarne l'accesso. Selezionando una directory vengono esposte le modalità esplicite di archiviazione su file e pack-and-restore, con rilevamento automatico dei formati sui nodi scelti. L'avanzamento del trasferimento distingue tra snapshot, codifica, byte di rete, ripristino e pubblicazione incompleta; gli errori di pulizia mantengono un'azione dedicata per riprovare.


## Contratti API condivisi {#shared-api-contracts}

Console e CLI condividono i contratti di trasporto esportati da `@omnitron-dev/omnitron/dto/services`. La copertura dei backup, le query di audit, lo stato di salute dei nodi, l'avanzamento del rollout e l'avanzamento della build delle release sono dichiarati nello strato DTO comune; le implementazioni del daemon consumano le stesse definizioni. Le esportazioni dei tipi di servizio esistenti restano disponibili per compatibilità. Il typechecking di Console non carica le implementazioni del daemon, del database o dei servizi, e un test di regressione sul grafo del compilatore garantisce il rispetto di questo confine.

## Pubblicazione degli aggiornamenti di Console {#publishing-console-updates}

Da un checkout dei sorgenti, `pnpm --filter @omnitron/console build` esegue il typechecking e compila in una directory temporanea prima della pubblicazione. `omnitron webapp build` utilizza lo stesso percorso, impedendo a Vite di svuotare la directory servita da nginx.

Gli asset con hash vengono acquisiti prima che il nuovo HTML venga sostituito in modo atomico, mentre la directory montata rimane al suo posto. Gli URL esistenti non possono modificare i propri byte. Il publisher conserva almeno tre generazioni e un periodo di grazia di sette giorni; la pulizia rimuove solo i file registrati nel proprio registro di pubblicazione i cui byte non sono cambiati, senza mai eliminare file non correlati. Il registro e un lock esclusivo in scrittura si trovano accanto a `dist`, all'esterno della web root. Un publisher terminato forzatamente lascia un lock con il proprio PID per l'ispezione; verificare che il processo sia terminato prima di rimuoverlo.

Il runtime freezer rifiuta un pacchetto che contiene una directory `webapp` priva di `webapp/dist/index.html`. Includere la Console precompilata completa prima del congelamento; un pacchetto intenzionalmente headless omette del tutto `webapp`. Non modificare mai un runtime sigillato per aggiungere asset mancanti: preparare un artefatto completo, verificarlo, quindi attivarlo tramite il flusso di lavoro [passaggio di consegne del backend](./backend-handoff.md) e riconciliare il container Console con `omnitron webapp start`.

Solo le risposte riuscite degli asset vengono memorizzate nella cache: gli URL con hash sul contenuto sono immutabili; gli asset senza hash richiedono la rivalidazione dopo un'ora. Le risposte fallite, inclusi i chunk mancanti (404), utilizzano `Cache-Control: no-store`. Ciò evita che un file temporaneamente mancante mantenga un browser su una rotta fallita dopo il ripristino. I browser che hanno memorizzato nella cache tali errori da versioni precedenti potrebbero richiedere un ricaricamento forzato.

Una scheda aperta mantiene la propria build caricata. Console confronta il proprio ID di build con la versione in `/console-version.json` utilizzando il [monitor degli aggiornamenti di Prism](../frontend/prism/components.md#update-notices). Due avvisi propongono **Reload** per motivi diversi.

- **Console update available.** Il server ha segnalato un ID di build diverso.
- **This page could not load.** Il caricamento di una risorsa non è riuscito. Verificare la connessione prima di presumere che sia disponibile una nuova build.

Una rotta fallita lascia montati gli editor e i terminali aperti. Salvare la bozza e verificare eventuali operazioni in sospeso prima di scegliere **Reload**. La protezione contro le modifiche non salvate dell'editor di file si applica anche a un ricaricamento esplicito. Console non aggiorna automaticamente la pagina né ripete un comando.

Dalla radice dei sorgenti di Omni, utilizzare `pnpm exec xec build-console --out-dir` con una nuova destinazione per verificare, impacchettare e marcare un candidato. Per pubblicare da un checkout revisionato, eseguire il comando seguente: compila nuovamente e aggiorna `webapp/dist` di quel checkout.

```bash
pnpm exec xec build-console
```

Conservare per il ripristino il precedente checkout revisionato, il lock e gli asset. Un aggiornamento limitato a Console non riavvia il daemon, le applicazioni o i worker degli esperimenti. L'aggiornamento del codice backend rimane un'[operazione separata di manutenzione del daemon](./daemon.md#updating-a-source-runtime).

Console configura il motore di grafici utilizzato da Prism con i renderer per linee/aree e barre, le legende, l'interazione da tastiera, la barra degli strumenti, le esportazioni e le annotazioni. Gli altri consumer di Prism mantengono il proprio motore predefinito. Aggiungere ulteriori importazioni di grafici in `src/charts.ts` di Console quando si introduce un altro tipo di grafico. I chunk di MUI/Emotion preservano l'ordine di inizializzazione dei sorgenti; testare l'applicazione compilata in un browser dopo aver modificato le regole di chunking, non limitandosi a un codice di uscita positivo del bundler.

La suite di test di regressione del publisher copre la sostituzione interrotta dell'HTML, gli asset di schede aperte esistenti, i conflitti su URL immutabili e la conservazione limitata. Eseguirla con `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Copertura storica nella diagnostica dei nodi {#historical-coverage-in-node-diagnostics}

La lettura della replica separa una coda corrente integra dalla copertura precedente all'esistenza delle ricevute durevoli. Espandere **History before receipts · coverage and gaps** per visualizzare ciascun intervallo sorgente sottoposto ad audit, le righe verificate/attese, i record esistenti e ripristinati, l'orario di verifica, la precisione conservata e la cronologia precedente non disponibile. Questa vista utilizza le stesse evidenze di `omnitron node check`; consultare la [procedura di ripristino](./cluster.md#history-before-delivery-receipts).

Quando un ripristino revisionato colma una lacuna nota, la sezione espandibile mostra la relativa spiegazione, l'orario di verifica e la fonte di prova separata. L'audit originale rimane disponibile; nessun avviso irrisolto viene cancellato da una lettura positiva della coda corrente.


### Coda dei log in tempo reale e cronologia completa {#live-log-tail-and-complete-history}

La scheda dell'applicazione parte con un massimo di 200 voci di log. Con un cursore, la coda in tempo reale effettua il polling a intervalli di due secondi con una finestra limitata fino a 50 eventi corrispondenti per polling e conserva fino a 2.000 righe nel browser. Una finestra satura viene contrassegnata esplicitamente: un picco può superare ciò che la coda mostra. Utilizzare un intervallo temporale storico e la paginazione per consultare il record completo conservato nel database, inclusi gli eventi arrivati in ritardo con timestamp di origine precedenti. Gli indicatori di acquisizione/journal e di conferma del database descrivono l'archiviazione durevole indipendentemente da questa visualizzazione limitata. Un indicatore di acquisizione sano non significa che ogni riga archiviata sia attualmente visibile sullo schermo.


### Release e deployment attuali {#releases-and-current-deployments}

La vista **Deployment state** in Releases e nei dettagli dello stack combina l'inventario di progetto esistente con la cronologia dei deployment. Mostra il conteggio effettivo delle applicazioni in esecuzione/configurate per ciascuno stack e la raggiungibilità dei nodi. L'ultimo deployment registrato è datato e collegato separatamente. Il conteggio degli artefatti archiviati dal controller utilizza il filtro di progetto selezionato. La compilazione di un artefatto non avvia uno stack. Gli amministratori possono aprire **Releases → Prune** per visualizzare l'anteprima della pulizia limitata al progetto o a livello di sistema (proteggendo le selezioni degli stack attivi) e confermare l'eliminazione tramite il digest SHA-256 `review` revisionato dell'anteprima.

**History: test** è un'etichetta storica neutra. **Git: no remote branch** descrive un'osservazione del controllo versione in fase di build, non un deployment locale. I processi che non attestano la propria release corrente mostrano **Current release not reported**. Le letture fallite e i nodi non raggiungibili rimangono sconosciuti. Gli aggiornamenti dell'inventario riutilizzano lo store condiviso del workspace; il cambio di progetto scarta le risposte tardive provenienti dal vecchio workspace.

Le ricevute di avvio verificate compaiono separatamente dalla cronologia dei deployment, con copertura per nodo e motivazioni concrete per eventuali evidenze mancanti o contrastanti. **Inspect installed files** avvia un confronto esplicito in sola lettura con gli archivi conservati. L'azione mostra l'avanzamento e mantiene il proprio risultato dotato di timestamp separato dall'identità di avvio: file installati modificati, release di base ambigue e backend di nodo non supportati non diventano una release in esecuzione verificata. I punti di ingresso corrispondenti sono etichettati come verifiche parziali, non come integrità completa dell'installazione.

`omnitron release status <project>` utilizza lo stesso modello di lettura; aggiungere `--inspect-installed` per lo stesso confronto su disco su richiesta. Consultare [Release e verifica](./releases.md#understand-what-is-built-and-what-is-running) per i limiti delle evidenze, il formato JSON e i codici di uscita.

## Vedi anche {#see-also}

- [CLI](./cli.md) — la stessa superficie operativa da terminale
- [Riferimento dei servizi](./services-reference.md) — tutte le RPC consumate dalla webapp
- [Architettura](./architecture.md) — la collocazione della webapp
- [Prism](../frontend/prism/index.md) — fornisce il client RPC `@omnitron-dev/prism/netron` usato dalla webapp, oltre a componenti UI selezionati (la maggior parte della UI è basata su MUI)
- [netron-browser](../frontend/netron/browser.md) — il trasporto RPC browser sottostante su cui si appoggia il client netron di Prism
