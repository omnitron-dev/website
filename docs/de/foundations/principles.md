---
sidebar_position: 1
id: "de/foundations/principles"
slug: "/de/docs/foundations/principles"
title: "Prinzipien"
description: "Datenschutz, Eigentümerschaft, gemeinsame Verträge und verantwortlicher Betrieb über den gesamten Stack hinweg."
locale: "de"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Prinzipien {#principles}

Omnitron vereint Anwendungscode und Betrieb in einem System, das Sie
hosten und inspizieren können. Datenschutz, Sicherheit und zuverlässiger Betrieb prägen seine Grenzen.

## Eigentümerschaft explizit halten {#keep-ownership-explicit}

Der Betreiber entscheidet, wo das System läuft, wo seine Daten gespeichert werden und wer
es steuern kann. Es gibt keine erforderliche Control Plane eines Anbieters. Betriebstelemetrie
dient dem Betreiber über konfigurierte Speicher- und Flottenverbindungen.

Dokumentieren Sie externe Verbindungen, trennen Sie Anwendungsautorität von Betreiberautorität
und halten Sie Release- und Wiederherstellungsergebnisse sichtbar. Dies sind
Engineering-Verträge, kein Versprechen, dass Self-Hosting allein ein System absichert. Der
[Leitfaden zu Datenschutz und Eigentümerschaft](./privacy.md) beschreibt die Grenzen im Detail.

## Verträge teilen {#share-contracts}

Netron-Clients können gegen Service-Schnittstellen kompilieren, ohne ein
Client-SDK zu generieren. Halten Sie diese Typen in einem gemeinsamen Paket oder verwenden Sie Type-Only-Importe.
Versionieren Sie den Vertrag, wenn unabhängig bereitgestellte Aufrufer unterschiedliches Verhalten benötigen.

Eine TypeScript-Signatur ist eine Einschränkung zur Kompilierzeit. Validieren Sie zur Runtime
Eingaben, authentifizieren Sie Aufrufer und autorisieren Sie jede geschützte Operation.
Serialisierung ersetzt diese Prüfungen nicht.

## Explizit komponieren {#compose-explicitly}

Deklarieren Sie Provider, Imports und Exports in Modulen. Verwenden Sie Injection-Tokens,
wo Implementierungen variieren. Konfiguration und Logging sind standardmäßig als
Kernmodule registriert; zusätzliche Fähigkeiten sind Opt-in.

Modulabhängigkeiten spielen weiterhin eine Rolle. Ein verteilter Lock benötigt Redis; ein
Datenbankmodul benötigt einen Treiber und eine aktive Verbindung. Lesen Sie die
[Modulübersicht](../titan/modules/module-map.mdx), bevor Sie ein System zusammenstellen.

Titan unterstützt optionale Dateisystem-Erkennung, aber eine explizite Modulregistrierung
erleichtert die Überprüfung von Startabhängigkeiten.

## Lebenszyklus beobachtbar machen {#make-lifecycle-observable}

Services erwerben Ressourcen während der Initialisierung und des Starts und geben sie
beim Herunterfahren wieder frei. Setzen Sie Timeouts und machen Sie das Herunterfahren sicher für laufende
Arbeit. Testen Sie fehlgeschlagene Starts und unterbrochenes Herunterfahren ebenso wie den Normalfall.

Die [Lifecycle-Referenz](../titan/application/lifecycle.md) beschreibt die
Reihenfolge. Vermeiden Sie es, sich auf die exakte Verzahnung unabhängiger Provider zu verlassen.

## Runtime von Überwachung trennen {#separate-runtime-from-supervision}

Eine Titan-Anwendung ist ein normaler Prozess. Verwenden Sie einen Prozess-Supervisor, der
zu Ihrem Deployment passt. Fügen Sie Omnitron hinzu, wenn Sie dessen Projektmodell,
Infrastrukturverwaltung, Release-Workflow oder Remote-Operationen benötigen.

Die CLI und Web-Console nutzen die RPC-Services des Daemons. Der betriebliche Zugriff
hat eine eigene Identität und eigene Berechtigungen; die gemeinsame Nutzung eines Transports gewährt nicht
jedem Aufrufer dieselbe Autorität.

## Berichten, was passiert ist {#report-what-happened}

Geben Sie typisierte Fehler zurück, protokollieren Sie genügend Kontext zur Diagnose von Fehlern und halten Sie
sensible Details aus öffentlichen Antworten fern. Readiness, ein erfolgreicher Prozessstart
und ein erfolgreiches Deployment sind unterschiedliche Aussagen. Verifizieren Sie jede auf
der Ebene, die dafür zuständig ist.

Fahren Sie für die Deployment-Praxis mit der
[Produktionsreife](../deployment/production-readiness.md) fort.
