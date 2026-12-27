---
sidebar_position: 2
id: "it/community/security"
slug: "/it/docs/community/security"
title: "Politica di sicurezza"
description: "Come segnalare le vulnerabilità + versioni supportate + SLA di divulgazione."
locale: "it"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Politica di sicurezza {#security-policy}

## Versioni supportate {#supported-versions}

| Versione | Supportata |
| ------- | :-------: |
| `0.x.x` (attuale) | ✓ |
| Versioni di sviluppo pre-`0.1.0` | ✗ |

Una volta avviati i rilasci stabili, le finestre di supporto saranno:

- **Major attuale** — correzioni complete di sicurezza e bug.
- **Major precedente** — solo correzioni di sicurezza per 12 mesi dopo
  il rilascio della major successiva.

## Segnalare una vulnerabilità {#reporting-a-vulnerability}

**Non aprire issue pubbliche su GitHub** per segnalazioni di sicurezza.

Invia le segnalazioni via email a: **security@omnitron.dev**

Includi:

1. Pacchetto/i e versione/i interessati.
2. Una descrizione chiara della vulnerabilità.
3. I passaggi per riprodurla o del codice proof-of-concept.
4. Valutazione dell'impatto (esposizione di dati, RCE, DoS, ecc.).
5. Mitigazione suggerita, se nota.
6. Il tuo nome + affiliazione (opzionale — per l'attribuzione).

Per materiale sensibile, utilizza l'email iniziale per concordare un canale privato e verificare la chiave di crittografia del destinatario prima di condividere allegati.

## Cosa succede dopo {#what-happens-next}

| Tempistica | Cosa facciamo |
| -------- | ---------- |
| **24 ore** | Conferma di ricezione della segnalazione. |
| **72 ore** | Triage iniziale; classificazione della gravità. |
| **7 giorni** | Vulnerabilità confermata → correzione in sviluppo; assegnazione di un CVE se opportuno. |
| **30 giorni** | Rilascio della patch (prima per vulnerabilità critiche o sfruttate attivamente). |
| **+30 giorni** | Divulgazione pubblica con i tuoi crediti (se lo desideri). |

Per problemi eccezionalmente gravi (sfruttamento attivo, impatto su
larga scala), le tempistiche si riducono — ci coordiniamo con te su
una corsia prioritaria.

## Classificazione della gravità {#severity-classification}

Utilizziamo i punteggi base CVSS v3.1:

| Punteggio | Gravità | Risposta |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Critica** | Patch entro 7 giorni; divulgazione coordinata |
| 7.0 – 8.9  | **Alta** | Patch entro 14 giorni |
| 4.0 – 6.9  | **Media** | Patch nel prossimo rilascio regolare (≤ 30 giorni) |
| 0.1 – 3.9  | **Bassa** | Patch nel prossimo rilascio regolare (≤ 60 giorni) |

## Divulgazione {#disclosure}

Quando viene rilasciata una correzione:

1. Pubblichiamo un **avviso di sicurezza** su GitHub.
2. Le note di rilascio evidenziano la correzione con un riferimento CVE (se
   assegnato) e citano chi ha effettuato la segnalazione.
3. Gli utenti vengono informati tramite:
   - Il feed dei rilasci sul sito della documentazione.
   - GitHub Security Advisories.
   - L'avviso di sicurezza del pacchetto npm `@omnitron-dev/titan`.

## Ambito {#scope}

Nell'ambito: ogni pacchetto npm sotto `@omnitron-dev/*` distribuito dal
repository [omni](https://github.com/omnitron-dev/omni).

Fuori ambito:

- Il sito della documentazione su omnitron.dev (segnala tramite GitHub issues;
  non sensibile alla sicurezza).
- Plugin di terze parti / moduli della community — segnala ai rispettivi
  manutentori.
- Problemi nelle dipendenze upstream — segnala prima a quei progetti;
  coordineremo il patching downstream.

## Cosa controlliamo per primo {#what-we-look-at-first}

Aree a più alto rischio:

1. **Auth** — verifica JWT, gestione delle sessioni, binding dei token,
   rotazione dei refresh token.
2. **RPC** — parsing del formato wire (MessagePack), middleware,
   autorizzazione delle route.
3. **Database** — RLS, costruzione delle query, binding dei parametri.
4. **Supervisione dei processi** — RBAC del demone Omnitron, archiviazione
   dei segreti, isolamento dei processi figli.
5. **Provisioning dell'infrastruttura** — configurazione dei container Docker,
   esecuzione SSH su bare-metal.

## Hall of fame {#hall-of-fame}

Ricercatori che hanno divulgato responsabilmente delle vulnerabilità (con
il consenso a essere citati):

*Nessuno ancora — la piattaforma è troppo recente per avere una lista. Sii il primo.*

## Linee guida per l'hardening {#hardening-guidance}

Checklist per il deployment in produzione per ciascun modulo:
[Checklist di sicurezza](../titan/modules/security-checklist.mdx).

Hardening lato operatore:
[Omnitron Auth e RBAC](../omnitron/auth-rbac.md) e
[Best practice](../omnitron/best-practices.md).

## Avvisi precedenti {#past-advisories}

Consulta gli [avvisi di sicurezza del progetto](https://github.com/omnitron-dev/omni/security/advisories) per le segnalazioni pubblicate e le versioni interessate.

## Contatti {#contact}

- **Segnalazioni di vulnerabilità**: security@omnitron.dev (PGP opzionale)
- **Domande generali sulla sicurezza**: apri una discussione in GitHub Discussions

Grazie per aiutarci a mantenere sicura la piattaforma.
