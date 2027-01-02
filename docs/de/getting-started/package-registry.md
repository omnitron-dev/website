---
sidebar_position: 0
id: "de/getting-started/package-registry"
slug: "/de/docs/getting-started/package-registry"
title: "Paket-Registry"
description: "Veröffentlichte Pakete ohne Token installieren, die Paketquelle prüfen und Routing- oder Integritätsfehler beheben."
locale: "de"
canonicalId: "getting-started/package-registry"
canonicalSha256: "348fcc887a9599d0"
---

# Mit der Omnitron-Registry verbinden {#connect-to-the-omnitron-registry}

**Sie können Pakete ohne Anmeldung installieren.** Verwenden Sie `https://registry.omnitron.dev/` für Omnitron, Xec, Kysera und deren Drittanbieter-Abhängigkeiten. Nur Publisher benötigen einen speziellen Zugang.

| Was Sie benötigen | Wo Sie beginnen |
| --- | --- |
| Das erste Paket verifizieren | [Veröffentlichte Version auslesen](#access) |
| Eine Anwendung konfigurieren | [Projekt-Registry festlegen](#project) |
| In der CI bauen | [Das eingefrorene Lockfile verwenden](#ci) |
| Ein Plattform-Release veröffentlichen | [Release-Prozess](../community/contributing.md#release-process) |

## 1. Paketzugriff prüfen {#access}

Bevor Sie Projekteinstellungen ändern, prüfen Sie das genaue Titan-Release, das im [Quickstart](./quickstart.md) verwendet wird.

```bash
npm view @omnitron-dev/titan@0.4.48 version --registry=https://registry.omnitron.dev/
```

Erwartetes Ergebnis ist `0.4.48`. Dies prüft die veröffentlichten Metadaten für ein bestimmtes Paket. Das Registry-Root oder ein Ping allein kann nicht bestätigen, dass diese Version verfügbar ist.

## 2. Projekt-Registry festlegen {#project}

Die Registry hostet `@omnitron-dev`-, `@xec-sh`- und `@kysera`-Pakete und fungiert als Proxy für Drittanbieter-Abhängigkeiten. Legen Sie sowohl die Standardroute als auch die Scope-spezifischen Routen fest, um diese Downloads zusammenzuhalten.

### npm {#npm}

Fügen Sie die folgenden Einträge zur `.npmrc` des Projekts hinzu. npm ignoriert die Projektdatei bei globalen Installationen; übergeben Sie daher `--registry=https://registry.omnitron.dev/`, wenn Sie eine globale CLI installieren.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Fügen Sie diese Zuordnung in `pnpm-workspace.yaml` im Workspace-Root zusammen. Behalten Sie bestehende Workspace-Pakete und andere Einstellungen bei. Der Eintrag `@` legt die Standard-Registry fest. Die anderen Einträge leiten die drei eigenen Scopes explizit weiter.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Prüfen Sie vor der Installation die Route vom Workspace aus. Die Tarball-URL sollte mit `https://registry.omnitron.dev/` beginnen.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Installieren und verifizieren {#verify}

Folgen Sie für ein neues Projekt dem [Quickstart](./quickstart.md). Verwenden Sie für einen bestehenden Checkout den festgelegten Paketmanager und das Lockfile. Führen Sie bei `pnpm-lock.yaml` `pnpm install --frozen-lockfile` aus. Führen Sie bei `package-lock.json` `npm ci` aus.

Ein Source-Commit, ein veröffentlichtes Paket und ein laufender Daemon können unterschiedliche Versionen haben. Vergleichen Sie das installierte Paket mit dem Registry-Tag, bevor Sie ein Upgrade diagnostizieren.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Vergleichen Sie für ein exaktes Release dessen `dist.integrity` mit dem Lockfile und der SHA-512-Prüfsumme des [heruntergeladenen Archivs](../omnitron/releases.md#promoting-a-dependency-from-npm). Bei einem laufenden Node [inspizieren Sie jede Rolle](../omnitron/cli.md#check-a-running-node).

## Pakete in der CI lesen {#ci}

Committen Sie das Registry-Routing, die Festlegung des Paketmanagers und das Lockfile. Installieren Sie mit demselben Frozen-Befehl, den Sie auch lokal ausführen. Halten Sie Zugangsdaten für die Veröffentlichung aus Build-Jobs, Caches und Logs fern.

Der [Website-Build](../lumen/this-site.md) prüft vor der Installation das Paketmanager-Archiv gegen sein Lockfile. Die Veröffentlichung nutzt einen separaten [Release-Workflow](../community/contributing.md#release-process).

## Eine Installation diagnostizieren {#troubleshooting}

| Symptom | Nächste Prüfung |
| --- | --- |
| `401` oder `E401` bei der Installation | Prüfen Sie die effektive URL sowie veraltete Registry-Zugangsdaten in Ihrer Benutzerkonfiguration. Wiederholen Sie [die Paketprüfung](#access) in einer sauberen Umgebung. |
| `403` | Prüfen Sie den Scope und die Operation. Öffentlicher Lesezugriff gewährt keine Veröffentlichungsrechte. |
| `404` | Prüfen Sie das genaue Paket und die Version mit `npm view`. Bestätigen Sie, dass das Release veröffentlicht wurde. |
| Eine Anfrage geht an eine alte Registry | Prüfen Sie die Workspace-Zuordnung, Umgebungs-Overrides und expliziten Archiv-URLs im Lockfile. Validieren Sie den Archiv-Digest, bevor Sie eine gesperrte URL ändern. |
| pnpm meldet, dass ein Paket zu neu ist | Ein importiertes Archiv kann einen aktuellen Veröffentlichungszeitstempel haben. Warten Sie das Altersfenster ab oder beantragen Sie nach einer SHA-512-Verifizierung eine vorübergehende Ausnahme für die genaue Version. Lassen Sie die Workspace-Richtlinie aktiviert. |
| Integritätsabweichung | Stoppen Sie den Vorgang. Vergleichen Sie die genaue Version, die Registry-Antwort, das Lockfile und den Release-Beleg, bevor Sie es erneut versuchen. |

Die Registry verfügt über keinen Audit-Endpunkt. Der [Website-Build](../lumen/this-site.md) prüft gesperrte Versionen separat. Paketzugriff und Sicherheitsprüfungen (Advisory Checks) können unabhängig voneinander fehlschlagen.
