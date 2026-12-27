---
sidebar_position: 2
id: "de/community/security"
slug: "/de/docs/community/security"
title: "Sicherheitsrichtlinie"
description: "So melden Sie Schwachstellen, unterstützte Versionen und Offenlegungs-SLAs."
locale: "de"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# Sicherheitsrichtlinie {#security-policy}

## Unterstützte Versionen {#supported-versions}

| Version | Unterstützt |
| ------- | :-------: |
| `0.x.x` (aktuell) | ✓ |
| Entwicklungsversionen vor `0.1.0` | ✗ |

Sobald stabile Releases verfügbar sind, gelten folgende Support-Zeiträume:

- **Aktuelle Major-Version** — vollständige Sicherheits- und Fehlerbehebungen.
- **Vorherige Major-Version** — ausschließlich Sicherheitsupdates für 12 Monate nach Veröffentlichung der nächsten Major-Version.

## Eine Schwachstelle melden {#reporting-a-vulnerability}

**Erstellen Sie keine öffentlichen GitHub-Issues** für Sicherheitsmeldungen.

Senden Sie Meldungen per E-Mail an: **security@omnitron.dev**

Bitte geben Sie Folgendes an:

1. Betroffene(s) Paket(e) und Version(en).
2. Eine klare Beschreibung der Schwachstelle.
3. Schritte zur Reproduktion oder Proof-of-Concept-Code.
4. Einschätzung der Auswirkungen (Datenoffenlegung, RCE, DoS usw.).
5. Vorgeschlagene Gegenmaßnahmen, falls bekannt.
6. Ihren Namen und Ihre Zugehörigkeit (optional — für die Namensnennung).

Für vertrauliche Informationen nutzen Sie bitte die erste E-Mail, um einen privaten Kommunikationskanal zu vereinbaren und den Verschlüsselungsschlüssel des Empfängers zu verifizieren, bevor Sie Anhänge teilen.

## Wie es weitergeht {#what-happens-next}

| Zeitrahmen | Unsere Maßnahmen |
| -------- | ---------- |
| **24 Stunden** | Eingangsbestätigung Ihrer Meldung. |
| **72 Stunden** | Erste Sichtung (Triage) und Einstufung des Schweregrads. |
| **7 Tage** | Bestätigte Schwachstelle → Entwicklung eines Fixes; Beantragung einer CVE, falls angemessen. |
| **30 Tage** | Veröffentlichung des Patches (bei kritischen oder aktiv ausgenutzten Schwachstellen früher). |
| **+30 Tage** | Öffentliche Bekanntgabe mit Ihrer Namensnennung (falls gewünscht). |

Bei außergewöhnlich schwerwiegenden Problemen (aktive Ausnutzung, massive Auswirkungen) verkürzt sich dieser Zeitplan — wir stimmen uns mit Ihnen für ein beschleunigtes Verfahren ab.

## Klassifizierung des Schweregrads {#severity-classification}

Wir verwenden CVSS-v3.1-Basiswerte (Base Scores):

| Score | Schweregrad | Reaktion |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **Kritisch** | Patch innerhalb von 7 Tagen; koordinierte Offenlegung |
| 7.0 – 8.9  | **Hoch** | Patch innerhalb von 14 Tagen |
| 4.0 – 6.9  | **Mittel** | Patch im nächsten regulären Release (≤ 30 Tage) |
| 0.1 – 3.9  | **Niedrig** | Patch im nächsten regulären Release (≤ 60 Tage) |

## Offenlegung {#disclosure}

Sobald ein Fix veröffentlicht wird:

1. Wir veröffentlichen ein **Security Advisory** auf GitHub.
2. Die Release Notes weisen auf den Fix inklusive CVE-Referenz (sofern vergeben) hin und nennen den Meldenden.
3. Nutzer werden über folgende Kanäle benachrichtigt:
   - Den Release-Feed auf der Dokumentationsseite.
   - GitHub Security Advisories.
   - Das Security Advisory des npm-Pakets `@omnitron-dev/titan`.

## Geltungsbereich {#scope}

Im Geltungsbereich: jedes npm-Paket unter `@omnitron-dev/*`, das aus dem Repository [omni](https://github.com/omnitron-dev/omni) ausgeliefert wird.

Außerhalb des Geltungsbereichs:

- Die Dokumentationsseite unter omnitron.dev (bitte über GitHub-Issues melden; nicht sicherheitskritisch).
- Plugins von Drittanbietern / Community-Module — bitte direkt an deren Maintainer melden.
- Probleme in Upstream-Abhängigkeiten — bitte zuerst an die jeweiligen Projekte melden; wir koordinieren das anschließende Downstream-Patching.

## Worauf wir zuerst achten {#what-we-look-at-first}

Bereiche mit dem höchsten Risiko:

1. **Auth** — JWT-Verifizierung, Session-Handling, Token-Binding und Refresh-Rotation.
2. **RPC** — Wire-Format-Parsing (MessagePack), Middleware und Route-Auth.
3. **Datenbank** — RLS, Query-Erstellung und Parameter-Binding.
4. **Prozessüberwachung** — RBAC des Omnitron-Daemons, Secret-Speicherung und Isolation von Kindprozessen.
5. **Infrastruktur-Provisionierung** — Docker-Container-Konfiguration und Bare-Metal-SSH-Ausführung.

## Hall of Fame {#hall-of-fame}

Sicherheitsforscher, die Schwachstellen verantwortungsvoll gemeldet haben (mit Einwilligung zur Namensnennung):

*Noch keine Einträge — die Plattform ist noch zu jung für eine Liste. Seien Sie der Erste.*

## Hinweise zur Härtung {#hardening-guidance}

Checklisten für das Produktions-Deployment pro Modul:
[Sicherheits-Checkliste](../titan/modules/security-checklist.mdx).

Betreiberseitige Härtung:
[Omnitron Auth & RBAC](../omnitron/auth-rbac.md) und
[Best Practices](../omnitron/best-practices.md).

## Frühere Sicherheitshinweise {#past-advisories}

Veröffentlichte Berichte und betroffene Versionen finden Sie in den [Projekt-Sicherheitshinweisen](https://github.com/omnitron-dev/omni/security/advisories).

## Kontakt {#contact}

- **Meldung von Schwachstellen**: security@omnitron.dev (PGP optional)
- **Allgemeine Sicherheitsfragen**: Diskussion in GitHub Discussions

Vielen Dank, dass Sie dazu beitragen, die Plattform sicher zu halten.
