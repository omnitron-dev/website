---
id: "it/foundations/composition"
slug: "/it/docs/foundations/composition"
title: "Composizione e confini di build"
description: "Scegli prima primitive essenziali, poi aggiungi trasporti, interfacce utente e infrastruttura in modo mirato."
locale: "it"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Composizione e confini di build {#composition-and-build-boundaries}

Scegli i pacchetti in base alla responsabilità. Una policy di dominio condivisa dovrebbe poter essere eseguita senza un
container server; un componente browser non dovrebbe importare codice di database o JWT.
Mantieni cataloghi applicativi, invarianti di business e proprietà dei dati
nell'applicazione. Aggiungi gli adapter di framework sul confine che ne ha bisogno.

| Esigenza | Superficie minima pertinente | Aggiungi quando necessario |
| --- | --- | --- |
| Ruoli e decisioni sui permessi | `@omnitron-dev/access` | Preset di piattaforma, verificatore di sessione, adapter delle risorse |
| RPC nel browser | `@omnitron-dev/netron-browser/client` | Binding React e devtools |
| Primitive di interfaccia React | `@omnitron-dev/prism/ui` | Mappe, editor, knowledge graph e i relativi entry point CSS |
| Processo di servizio e DI | `@omnitron-dev/titan/application` | Autenticazione, database, cache e altri moduli |
| Byte degli oggetti | `@omnitron-dev/titan-storage` | Metadati applicativi, quote, proprietà e condivisione |
| Supervisione dei processi | `@omnitron-dev/omnitron` | Deployment, telemetria e flussi operativi |

## Mantieni la policy portabile {#keep-policy-portable}

Inserisci la definizione dei ruoli e il catalogo dei permessi in un pacchetto applicativo condiviso.
Il server li usa per l'enforcement; la UI li usa per le affordance dell'interfaccia. L'emittente
e il verificatore dei token usano la stessa espansione. Separa il rango dall'ereditarietà in modo che
capacità indipendenti non diventino un'unica scala gerarchica. La
[guida alle policy di accesso](../auth/access-policy.md) contiene le primitive eseguibili.

Gli adapter traducono il contesto autenticato e lo stato del dominio in tale policy.
Gestiscono l'isolamento dei tenant, i confini delle transazioni, l'invalidazione della cache e il
comportamento in caso di errore. Una ricerca fallita non deve produrre accidentalmente un set di
permessi privo di restrizioni. Non rendere i nomi dei servizi o gli schemi dell'applicazione dei valori predefiniti del framework.

## Mantieni le funzionalità costose dietro un confine di importazione {#keep-expensive-features-behind-an-import-boundary}

Importa le primitive UI di Prism da `/ui`. Carica una mappa, un editor di ricerca o un knowledge
graph dal rispettivo entry point pubblico solo dove quella funzionalità viene utilizzata. Importa esplicitamente
il relativo foglio di stile. La [guida a Prism](../frontend/prism/index.md) e
l'[indice delle API](../reference/api-index.mdx) elencano i percorsi supportati.

Usa `import type` per i contratti condivisi. Evita un barrel condiviso che riesporti
sia le policy browser sia gli adapter Node: valutare quel barrel può trascinare codice
server in una build browser. Il campo `exports` nel manifest di un pacchetto rappresenta il confine
supportato; una directory sorgente non è automaticamente un percorso di importazione pubblico.

## Verifica l'artefatto {#verify-the-artifact}

Un typecheck dimostra la compatibilità dei tipi. Compila anche gli effettivi entry point browser e server,
ispeziona i moduli che contribuiscono al bundle e testa il pacchetto impacchettato nei
consumer. Misura separatamente le fixture isolate e i chunk dell'intera applicazione.
Mantieni un budget di regressione per le primitive piccole e verifica il tree shaking
anziché dare per scontato che `sideEffects: false` lo garantisca per il bundle di ogni consumer.

Usa le dipendenze del workspace durante lo sviluppo del framework. Per un consumer prima della
pubblicazione sul registry, un archivio di pacchetto versionato nel repository con un digest del contenuto e un
lockfile è portabile tra macchine diverse. Un symlink assoluto locale è una comodità di sviluppo,
non una dipendenza di rilascio riproducibile.
