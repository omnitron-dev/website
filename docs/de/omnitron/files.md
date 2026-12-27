---
id: "de/omnitron/files"
slug: "/de/docs/omnitron/files"
title: "Datei-Arbeitsbereich"
description: "Navigieren, bearbeiten und übertragen Sie Dateien über Omnitron-Knoten hinweg über denselben auditierten Console- und CLI-Vertrag."
locale: "de"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Datei-Arbeitsbereich {#file-workspace}

Öffnen Sie **Files** in der Console. Die Panels **A** und **B** werden beide auf dem lokalen Daemon geöffnet. Jeder Bereich kann Tabs für lokale und entfernte Speicherorte enthalten. Das Öffnen von Files kontaktiert kein entferntes Dateisystem. Auf einem Knoten muss ein kompatibler Omnitron-Daemon ausgeführt werden. Verwenden Sie nach einem Knoten-Upgrade oder einer Richtlinienänderung die Schaltfläche **Aktualisieren** des Panels, um die verfügbaren Stammverzeichnisse und die Verzeichnisauflistung neu zu laden. Verbindungs- und Berechtigungsfehler bleiben bis zu einem erfolgreichen erneuten Versuch sichtbar; ein nicht verfügbarer Knoten wird nicht als leeres Dateisystem behandelt. Dateioperationen nutzen das authentifizierte Netron-Mesh; es sind weder ein SFTP-Server noch im Browser gespeicherte SSH-Anmeldedaten erforderlich.

**Lokal bedeutet der Daemon-Host.** Upload und Download beziehen sich auf den Computer, auf dem Ihr Browser ausgeführt wird. Die Auswahl eines Projekts schränkt die Dateisystem-Berechtigungen nicht ein: Dies ist ein Administrator-Arbeitsbereich.

## Mit einem Speicherort beginnen {#start-with-a-location}

1. Um lokal zu arbeiten, navigieren Sie direkt in einem der beiden Panels. Um einen anderen Speicherort zu öffnen, drücken Sie in diesem Panel auf **+** und wählen Sie einen Knoten aus. Um zwei Verzeichnisse auf demselben Knoten zu vergleichen, wählen Sie diesen Knoten erneut aus. Mit Escape brechen Sie den Vorgang ab, ohne einen Tab zu öffnen oder das entfernte Dateisystem zu lesen.
2. Ein Knoten, der nur einen Dateibereich exportiert, öffnet diesen direkt. Das standardmäßige **Filesystem** ist `/` auf dem Daemon-Host, im Rahmen seiner Betriebssystem-Berechtigungen. Wenn ein Knoten mehrere Bereiche exportiert, wählen Sie einen aus; schreibgeschützte Bereiche sind entsprechend markiert. Der Tab behält seinen Knoten, seinen Bereich und seinen Verzeichnisverlauf bei. Um den Knoten oder den Bereich zu wechseln, öffnen Sie einen weiteren Tab. Wird der Zugriff auf einen Bereich widerrufen, meldet der Tab dies und wechselt nicht zu einem anderen Bereich.
3. Öffnen Sie ein Verzeichnis über seinen Namen, mit Enter oder Pfeil rechts. Jede Auflistung außerhalb des Stammverzeichnisses enthält **..**; Enter darauf oder Pfeil links kehrt zum übergeordneten Verzeichnis zurück. Die Zeile für das übergeordnete Verzeichnis bleibt auch in leeren oder gefilterten Verzeichnissen verfügbar und ist niemals Ziel einer Auswahl oder Änderung. Nutzen Sie für die Navigation die Pfad-Breadcrumbs, Zurück/Vorwärts, Übergeordnet oder den Pfad-Editor. Jedes Panel unterstützt acht unabhängig navigierbare Tabs.
4. Wählen Sie Einträge mit Kontrollkästchen oder der Leertaste aus; Umschalt+Klick wählt einen Bereich aus. Die kompakte Navigationssymbolleiste hält die Kopierrichtung als **A → B** oder **B → A** sichtbar und bietet benannte Symbolaktionen für Neuer Ordner, Hochladen und Panel-Fokus. Beim Kopieren werden vor dem Start eines Daemon-Jobs die genaue Quelle und das genaue Ziel überprüft.
5. Öffnen Sie **Transfers** für Phase, Datei-/Byte-Fortschritt, den aktuellen Pfad, Fehler sowie Pause/Fortsetzen/Abbrechen. Für ein ausgewähltes Verzeichnis bietet der Kopierdialog außerdem Archivieren sowie Packen & Wiederherstellen an. Die Warteschlange unterscheidet zwischen Quell-Snapshot, Kodierung, Übertragung der kodierten Bytes, Wiederherstellung und Veröffentlichung; übertragene Bytes allein bedeuten noch nicht, dass das Ziel bereit ist.

Bei schmalen Fenstern zeigt der A/B-Umschalter jeweils ein Panel an, ohne das andere Panel zu verwerfen. Ziehen Sie bei breiteren Fenstern die Trennlinie oder fokussieren Sie sie und drücken Sie Links/Rechts, um die Breiten anzupassen. Listen scrollen innerhalb des Panels. Verzeichnisseiten enthalten bis zu 200 Einträge; **Nächste 200 Einträge laden** erweitert die aktuelle Liste. Filterung und Sortierung gelten für geladene Einträge; Verzeichnisse werden zuerst sortiert. Versteckte Einträge sind über das Panel-Menü zugänglich.

| Tastenkürzel (bei Fokus innerhalb eines Panels) | Aktion |
| --- | --- |
| Tab / Umschalt+Tab | Zwischen Dateipanels wechseln, nachdem Sie per Tastatur oder Zeiger eingestiegen sind |
| Escape | Zwischen Liste und Panel-Werkzeugen wechseln; Tab innerhalb der Werkzeuge folgt den normalen Steuerelementen |
| F6 / Umschalt+F6 | Das Panel zum nächsten/vorherigen Console-Bereich verlassen |
| Enter / Leertaste | Fokussierten Eintrag öffnen / auswählen |
| Links / Rechts | Übergeordnetes Verzeichnis / fokussiertes Verzeichnis öffnen |
| Hoch / Runter | Zeilenfokus verschieben |
| Alt+Links / Alt+Rechts / Alt+Hoch | Zurück / Vorwärts / Übergeordnet |
| Strg/Command+L | Stammverzeichnis-relativen Pfad bearbeiten |
| F2 / F4 / F5 | Umbenennen / Bearbeiten / Kopieren in das andere Panel überprüfen |
| Entf | Verschieben ausgewählter Einträge in den Papierkorb überprüfen |

Der Tastatureinstieg über die Seitenleiste landet auf demselben Listen-Fokusziel wie der Einstieg per Zeiger. Ein Klick auf ein Feld oder eine Auswahl behält das native Eingabeverhalten bei; Dialoge und der Editor verarbeiten ihre eigenen Tasten. Der aktive Cursor wird unabhängig von ausgewählten Dateien nur in dem Panel angezeigt, zu dem er gehört. Das Gedrückthalten von Navigationstasten wiederholt die Zeilenbewegung.

Panel-Menüs bieten außerdem Neue Datei, Neuer Ordner, Hochladen, Herunterladen und Aus Papierkorb wiederherstellen. Symlinks werden angezeigt, aber nicht verfolgt; navigieren Sie stattdessen zum tatsächlichen Zielpfad. Spezialdateien, Sockets und Geräte werden nicht als regulärer Inhalt geöffnet.

## Bearbeiten, ohne die Änderung eines anderen Schreibers zu verlieren {#edit-without-losing-another-writers-change}

Der Editor wird bei Bedarf geladen und unterstützt UTF-8-Dateien bis zu 1 MiB, acht Puffer, Suchen/Ersetzen, Rückgängig, Zeilennummern sowie Syntaxhervorhebung für JSON/JavaScript/TypeScript. Strg/Command+S speichert einen geänderten, beschreibbaren Puffer. Änderungen an Theme, Zeilenumbruch, Sprachkennzeichnung und Schreibschutz behalten die CodeMirror-Instanz, den Cursor und den Rückgängig-Verlauf bei. Der Editor fokussiert das aktive Dokument, zeigt Zeile/Spalte sowie die Auswahllänge an und bietet eine Umbruch-Steuerung für lange Zeilen. F6 wechselt innerhalb des Dialogs zyklisch zwischen Tabs, Werkzeugen und Dokument; mit Escape lässt sich der Editor minimieren, ohne Puffer zu verwerfen. Puffer bleiben im Speicher, wenn der Editor minimiert wird oder Sie zu einem anderen Console-Bereich navigieren; beim Verlassen der Seite warnt eine Meldung vor ungespeicherten Puffern. Sie werden bei der Abmeldung geleert und nicht im Browser-Speicher abgelegt.

Zum Speichern ist die beim Lesen zurückgegebene Version erforderlich. Eine veraltete Version wird abgelehnt, wobei der Puffer intakt bleibt. **Kopie speichern** erstellt einen anderen Dateinamen, ohne zu überschreiben. **Neu laden** erfordert eine Bestätigung, bevor der aktuelle Puffer ersetzt wird. Das Schließen eines geänderten Puffers erfordert eine Bestätigung. Das Umbenennen einer Datei oder ihres übergeordneten Verzeichnisses innerhalb des Arbeitsbereichs aktualisiert die Speicherorte offener Puffer, ohne ungespeicherten Text zu verlieren; eine bereits veraltete Version bleibt veraltet. UTF-8-BOM sowie einheitliche LF-/CRLF-/CR-Zeilenenden bleiben erhalten. Gemischte Zeilenenden werden schreibgeschützt in der Vorschau angezeigt. Für Binärdaten und größere Dateien werden stattdessen Transfers/Downloads verwendet.

Eine bereitgestellte reguläre Datei wird vor der atomaren Veröffentlichung synchronisiert. Bestehende Textdateien behalten Eigentümer/Gruppe sowie grundlegende Berechtigungsbits bei. ACLs, erweiterte Attribute, Sparse-Layout und Hardlink-Beziehungen bleiben beim Ersetzen oder Kopieren von Text nicht erhalten. Versionsprüfungen serialisieren Omnitron-Schreibvorgänge; sie sind kein Compare-and-Swap des Betriebssystems gegenüber fremden Prozessen. Vermeiden Sie es, eine Datei gleichzeitig über ein anderes privilegiertes Programm zu bearbeiten.

## Zugriff pro Knoten konfigurieren {#configure-access-per-node}

Der standardmäßige `/`-Export verleiht dem Daemon keine Root-Rechte. Nicht lesbare Verzeichnisse und Dateien geben Berechtigungsfehler zurück. Konfigurieren Sie jeden Knoten unabhängig in `~/.omnitron/config.json`, starten Sie ihn über Ihren regulären kontrollierten Rollout neu und überprüfen Sie **Files → Knoten → Stammverzeichnis**. Führen Sie das Feld `files` in das bestehende JSON-Objekt ein; behalten Sie dabei die Rollen-, Authentifizierungs- und Transporteinstellungen bei. Dies ist eine Daemon-Konfiguration und kein `daemon`-Block in der `omnitron.config.ts` eines Projekts.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Konfiguration | Auswirkung |
| --- | --- |
| `files` weggelassen oder `files: { enabled: true }` | Administratorzugriff auf das Dateisystem-Stammverzeichnis `/` |
| `files.roots: [...]` | Ersetzt den Standard durch explizite Exporte, bis zu 32 Stammverzeichnisse |
| `readOnly: true` für ein Stammverzeichnis | Verweigert Bearbeitung, Uploads, Kopierziel, Umbenennen, Papierkorb und Wiederherstellung |
| `files.roots: []` oder `files.enabled: false` | Exportiert keine Verzeichnisse |

Stammverzeichnis-IDs (Root-IDs) sind stabile API-Bezeichner; Labels dienen der Darstellung. Pfade müssen absolut sein. Stammverzeichnis-relative Anfragepfade lehnen Pfad-Traversal, reservierte Staging-Namen, Steuerzeichen und Symlink-Komponenten ab. Stammverzeichnisse sind für die gesamte Laufzeit des Daemons an ihren kanonischen Pfad und ihre Dateisystem-Identität gebunden. Das Ändern eines gebundenen Verzeichnisses erfordert eine Überprüfung der Konfiguration sowie einen Neustart. Diese Prüfungen schränken API-Clients ein; sie bilden jedoch keine Betriebssystem-Sandbox gegen einen privilegierten lokalen Prozess, der einen Verzeichnisaustausch im Wettlauf durchführt. Verwenden Sie Betriebssystem-Identitäten/Mount-Isolation für potenziell feindliche lokale Workloads.

Die strukturelle Sicherheit wird auf jedem Knoten unabhängig von der Console durchgesetzt. Das exportierte Stammverzeichnis und fest definierte kritische Host-Verzeichnisse (einschließlich `/etc`, `/usr`, `/var`, unter macOS `/System` und `/Users` sowie deren strukturelle Aliase/Unterverzeichnisse) können weder umbenannt noch in den Papierkorb verschoben werden. Fügen Sie `protectedPaths` mit stammverzeichnis-relativen Pfaden zu einem Stammverzeichnis hinzu, um anwendungsspezifische Einträge zu schützen. Ein geschützter Eintrag und seine übergeordneten Verzeichnisse können nicht verschoben werden; reguläre untergeordnete Einträge bleiben entsprechend den bestehenden Berechtigungen des Stammverzeichnisses durchsuchbar, bearbeitbar und umbenennbar. Dies ist ein struktureller Schutz, keine pauschale Schreibsperre für das Dateisystem und keine Betriebssystem-Sandbox. Benutzerdefinierte Pfade ergänzen die fest definierten Schutzmechanismen.

Das Umbenennen ändert einen einzelnen Namen innerhalb desselben übergeordneten Verzeichnisses. Sowohl die UI als auch der Knoten lehnen leere oder reservierte Namen, Schrägstriche, Steuerzeichen und Namen mit mehr als 255 UTF-8-Bytes ab. Das Formular validiert vor dem Absenden; direkte API-/CLI-Anfragen durchlaufen dieselben Prüfungen auf dem Knoten. Das mit Stammverzeichnissen zurückgegebene `protectedPaths` ist eine informatorische UI-Projektion und keine Autorisierung. Ältere Knoten benötigen ein Backend-Update, um die neue Richtlinie durchzusetzen.

Temporäre Schreibvorgänge und der wiederherstellbare Papierkorb befinden sich in einem privaten `.omnitron-files`-Verzeichnis im übergeordneten Verzeichnis des jeweiligen Elements auf dem Zieldateisystem. Das Verzeichnis muss dem Daemon-Benutzer gehören und den Modus 0700 besitzen. Es wird in Auflistungen ausgeblendet und kann nicht über die API adressiert werden. Dies ermöglicht einen `/`-Export, ohne dass Schreibrechte für `/` erforderlich sind, und vermeidet Probleme beim atomaren Umbenennen über Dateisystemgrenzen hinweg.

## Übertragungsprotokoll und Wiederherstellung {#transfer-protocol-and-recovery}

`OmnitronFiles` ist der benutzerseitige Service, den Console und CLI gemeinsam nutzen. Jede öffentliche Methode erfordert `admin`; sensible Aufrufe validieren die aktuelle Benutzersitzung erneut, unabhängig von einer zwischengespeicherten Transportautorisierung. Lesezugriffe auf Inhalte sowie Schreibabsichten werden auditiert. Eine fehlgeschlagene Persistierung erforderlicher Absichten führt zu einem Fail-Closed-Verhalten. Dateiinhalte und Chunk-Payloads werden nicht in die Audit-Details geschrieben.

`OmnitronFileNode` ist der authentifizierte Mesh-Endpunkt. Er erfordert eine signierte `service_role`-Identität mit einem `mesh:`-Subject und akzeptiert ausschließlich die typisierte v1-Dateianfrage-Union, niemals beliebige RPC-Namen oder Shell-Befehle. Der Control-Plane-Peer ordnet die Akteur-Identität einem Namespace zu; Upload-Belege und Papierkorbeinträge gehören diesem Akteur. Der Master löst registrierte Node-IDs über den bestehenden `SlaveConnector` auf. Benutzer-Browser-Anmeldeinformationen können diesen internen Endpunkt nicht aufrufen. Der Fleet-TCP-Transport überträgt die verifizierte Peer-Identität in denselben Aufrufkontext, der von Service-Guards und Audit verwendet wird; eine fehlende Identität führt zu einem Fail-Closed-Verhalten.

Die Upload-Zulassung verfügt über einen vom Aufrufer generierten Idempotenzschlüssel, der vor der Remote-Begin-Anfrage persistiert wird, sodass eine verlorene Antwort keine weitere Sitzung allokiert. Ein Kopiervorgang erstellt zunächst ein begrenztes Manifest und überträgt dann jeweils einen verifizierten Block nach dem anderen. Der empfangende Node synchronisiert die Bytes, bevor er seine dauerhafte Bestätigung vorrückt. Doppelte Frames werden nur akzeptiert, wenn ihr Inhalt mit dem bereits bestätigten Inhalt übereinstimmt. SHA-256 schützt jeden Block; beim Commit wird der vollständige Ziel-Hash aufgezeichnet. Die Veröffentlichung regulärer Dateien nutzt einen Link ohne Überschreiben aus dem privaten Staging-Bereich, sodass unvollständige Dateien nicht unter ihrem endgültigen Namen sichtbar sind. Eine verlorene Commit-Antwort wird mit dem aufgezeichneten Ziel-Inode und dem Beleg abgeglichen und nicht blind als neuer Kopiervorgang wiederholt.

Der aktuelle Transport verwendet 256-KiB-Base64-Frames über bestehendes Netron-RPC. Dies bietet begrenzten Speicherbedarf und expliziten Backpressure bei einem Encoding-Overhead von rund einem Drittel. Node-übergreifende Bytes laufen derzeit über den koordinierenden Daemon, nicht über den Browser. Direkte binäre Peer-Streams und parallele adaptive Übertragungskanäle sind zukünftige Protokolloptimierungen und keine aktuellen Garantien.

Der Koordinator persistiert Manifeste und Fortschritt im bestehenden Daemon-State-Store. Neu gestartete Jobs gehen in den Status **unterbrochen** (`interrupted`) über und erfordern ein explizites Fortsetzen (Resume). Neue Jobs persistieren ihre ursprüngliche Anfrage, sodass ein explizites Fortsetzen eine unterbrochene Planung erneut versuchen kann. Ältere Jobs ohne diese Anfrage erfordern einen neuen Kopiervorgang. Ein bereits gespeicherter Archivplan verwendet immer seinen zugelassenen unveränderlichen Snapshot wieder, anstatt geänderte Quelldateien stillschweigend neu zu erfassen. Ein Pausieren wird am nächsten Checkpoint wirksam; der aktuell laufende Block kann noch abgeschlossen werden. Die aktuelle Berechtigung wird während der Planung und zwischen den Übertragungsblöcken erneut geprüft. Ein Abbruch entfernt unvollständige Staging-Daten, sobald deren Ergebnis bekannt ist; bereits veröffentlichte Dateien werden niemals zurückgerollt. Ein mehrdeutiger Commit muss vor dem Abbruch abgeglichen werden.

Im regulären Modus **Dateien** (Files) werden vorhandene Zieldateien niemals überschrieben, und bestehende Verzeichnisse können zusätzliche kopierte Einträge aufnehmen. Das Kopieren ist ein dateiweiser Vorgang und kein transaktionaler Verzeichnisbaum-Snapshot: Änderungen an der Quelle lassen die Versionsprüfung der betreffenden Datei fehlschlagen, während zuvor abgeschlossene Dateien erhalten bleiben. Wenn sich ein Quellverzeichnis nach der Erstellung des Manifests ändert, wird das Manifest dadurch nicht zu einem Live-Spiegel.

| Grenzwert | Aktueller Wert |
| --- | --- |
| Texteditor | 1 MiB UTF-8, 8 Browser-Puffer |
| Verzeichnis | 10.000 Einträge; 200 pro Seite |
| Kopiermanifest | 200 ausgewählte Quellen, 10.000 Einträge, 32 Pfadkomponenten |
| Datei- / Kopier-Payload | 100 GiB |
| Gleichzeitige Koordinator-Jobs | 4 |
| Archivvorbereitung / -wiederherstellung pro Node | 2 / 2 |
| Gleichzeitige Node-Anfragen / unvollendete Schreibvorgänge | 32 / 32 |
| Aufbewahrte Jobs | 100; abgeschlossene/abgebrochene Jobs mit bestätigter Bereinigung schaffen Platz |
| Node-Upload-/Papierkorb-Belege | Jeweils 1.000; unvollendete Schreibvorgänge und nicht wiederhergestellte Papierkorbeinträge verfallen nie automatisch |
| Portabler Browser-Download | 32 MiB; verwenden Sie für größere Dateien die CLI |

Der Koordinator bestätigt endgültige Belege erst, nachdem er seinen nächsten Cursor persistiert hat; dies gibt Belegkapazität frei, ohne veröffentlichte Dateien zu löschen. Browser- und CLI-Uploads werden nach Erhalt eines erfolgreichen Commits bestätigt. Nicht bestätigte abgeschlossene/abgebrochene Belege können nach 30 Tagen zurückgefordert werden, wenn das Journal voll ist. Belege wiederhergestellter Papierkorbeinträge können zurückgefordert werden, wenn das Limit erreicht ist. Wird das Limit ohne zurückforderbare Datensätze erreicht, schlägt der Vorgang explizit fehl; Dateien werden nicht stillschweigend gelöscht. Die Wiederherstellung gleicht ein Verschieben, das erfolgreich war, bevor die Journal-Bestätigung fehlschlug, anhand der ursprünglichen Dateisystemidentität ab; ein nicht zugehöriges Ziel bleibt ein Konflikt. Der Papierkorb belegt Speicherplatz, bis er wiederhergestellt oder von einem Administrator außerhalb des Arbeitsbereichs bereinigt wird. Eine endgültige Löschung und konfigurierbare Speicherplatz-Kontingente sind noch nicht implementiert. Verwenden Sie den Arbeitsbereich nicht als Backup-System.

Der Fortschritt von Browser-Uploads und -Downloads gehört zu der jeweiligen Seite; das Verlassen oder Schließen der Seite kann diese Vorgänge unterbrechen, und das Aushängen des Arbeitsbereichs (einschließlich nach einem Zugriffsentzug) schließt die Übertragungszulassung synchron, sodass ausstehende Promises keine Folgeaufrufe auslösen. Das Verschieben mehrerer Elemente in den Papierkorb meldet den exakten Teilfortschritt (`Moved to trash: X of Y confirmed... Z not attempted`), wenn ein Eintrag mitten im Batch fehlschlägt. Browser-Downloads lesen und verifizieren den ersten Chunk selbst bei leeren (0-Byte-)Dateien mit strengen EOF- und Größenbeschränkungen. Node-zu-Node-Übertragungen werden vom Daemon verwaltet. Wenn bei einem Browser-Upload die Veröffentlichungsantwort verloren geht, prüfen Sie vor einem erneuten Versuch den angezeigten Beleg. Gehen Sie nicht davon aus, dass ein Netzwerkfehler bedeutet, dass keine Datei veröffentlicht wurde.

## Ein Verzeichnis über ein Archiv kopieren {#copy-a-directory-through-an-archive}

Wählen Sie genau ein Verzeichnis aus, bestimmen Sie das Ziel im anderen Panel und öffnen Sie „Kopieren“.
Der Ausgabemodus wird explizit festgelegt:

| Modus | Ergebnis |
| --- | --- |
| **Dateien** | Reguläres rekursives Kopieren; jede Datei wird separat veröffentlicht |
| **Archiv** | Eine neue Archivdatei am Zielort, ohne Entpacken |
| **Packen & Wiederherstellen** | Ein Quellarchiv wird übertragen und verifiziert und anschließend in einen neuen Zielordner wiederhergestellt |

Die Formatauswahl erscheint nach einer Capability-Prüfung auf den ausgewählten Nodes. Die unterstützten Adapter umfassen TAR, gzip-/bzip2-/xz-/Zstandard-TAR, ZIP und 7-Zip, sofern die erforderlichen Codecs ihre Prüfung bestehen. Die Archivverfügbarkeit wird auf der Quelle geprüft; für die Wiederherstellung ist außerdem der Decoder auf dem Ziel erforderlich. Die aktuelle Zielprüfung setzt ein funktionierendes lokales Encoder-/Decoder-Paar voraus; reine Decoder-Installationen werden nicht angeboten. 7-Zip erzeugt derzeit nur Archivdateien. Formate werden niemals aus Dateierweiterungen abgeleitet oder als verfügbar angezeigt, nur weil eine ausführbare Datei existiert. Der gewählte Archivdateiname muss auf die Erweiterung des Formats enden; ein wiederhergestellter Ordner verwendet einen einfachen validierten Namen. Capabilities zeigen ihren Beobachtungszeitpunkt an und können nach der Nichtverfügbarkeit eines Nodes erneut geprüft werden; das reguläre Kopieren bleibt weiterhin verfügbar.

Die Quelle erstellt einen privaten Snapshot mit einem begrenzten Manifest, verifiziert jede Datei und prüft den Verzeichnisbaum vor der Kodierung erneut. Es werden nur reguläre Dateien und Verzeichnisse akzeptiert: keine Symlinks, Gerätedateien, exportierten Roots oder geschützten Struktur-Bäume. Die Grenzwerte liegen bei 10.000 Einträgen, 32 Pfadkomponenten und jeweils 100 GiB für Quell- und kodierte Daten. Der Speicher für den Quell-Snapshot und die kodierten Daten belegt Speicherplatz bis zum Abschluss oder Abbruch. Ein Pausieren hält die Arbeit des Koordinators an Checkpoints an; bereits zugelassene Snapshot-/Wiederherstellungsarbeiten auf einem Node können noch abgeschlossen werden. Aktive native Archiv-Tasks blockieren zudem die Backend-Übergabe; beim Herunterfahren werden sie abgebrochen und geleert, bevor ihr Journal freigegeben wird. Ein Abbruch fordert die Bereinigung an und bewahrt eine ungelöste Veröffentlichung zur expliziten Wiederherstellung auf.

Archivdateien verwenden den regulären atomaren Beleg zur Dateiveröffentlichung. Wiederhergestellte Verzeichnisse nutzen eine exklusive Zielreservierung und aufgezeichnete Dateisystemidentitäten: Vorhandene Einträge werden niemals ersetzt, und der Ordner kann bereits sichtbar werden, während seine verifizierten Inhalte veröffentlicht werden. Dies ist **keine** atomare Umbenennung des Verzeichnisbaums. Die Warteschlange markiert eine unvollständige Veröffentlichung; das Fortsetzen (Resume) gleicht denselben Beleg ab, anstatt einen weiteren Kopiervorgang zu starten. Konsumenten müssen auf den Status **completed** (abgeschlossen) warten, bevor sie diesen Ordner verwenden. Archiv-Hilfsprogramme geben lediglich Bytes aus; sie wählen keine Dateisystempfade und entpacken keine Archiveinträge in öffentliche Verzeichnisse. Das zugelassene Manifest legt Pfade, Längen und Hashes fest. Wiederhergestellte Dateien behalten die grundlegenden Berechtigungsbits des Manifests. Die portable Archivkodierung bewahrt Ausführungs-, Gruppen- und World-Bits und stellt gleichzeitig Leserechte für den Eigentümer bei Dateien sowie Lese-/Schreib-/Suchrechte für den Eigentümer bei Verzeichnissen sicher; Eigentümerschaft, ACLs und erweiterte Attribute werden nicht übertragen.

Wenn der Kopiervorgang oder Abbruch abgeschlossen ist, die Entfernung des Quell-Snapshots oder die Bereinigung des Zielbelegs jedoch nicht bestätigt werden kann, verbleibt das Ergebnis als abgeschlossen/abgebrochen mit dem Status **Bereinigung ausstehend** (**cleanup pending**). **Bereinigung wiederholen** (CLI `files resume`) wiederholt ausschließlich diese Bereinigung. Die Übertragung wird nicht wiederholt und das Ziel nicht überschrieben. Solche Jobs bleiben erhalten, bis die Bereinigung bestätigt ist.

## CLI {#cli}

`omnitron files` verwendet denselben Service. Alle Befehle unterstützen den globalen Modus `--json`. Die lokale CLI nutzt die vertrauenswürdige lokale Socket-Identität; sie übernimmt nicht das Browser-Konto, sodass die Eigentümerschaft für Übertragungen und Papierkorbeinträge getrennt ist.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` fordert die nächste Verzeichnisseite an. `files save <path> --from <local-file> --version <version>` führt ein geprüftes Speichern aus; `--version new` erstellt eine Datei ohne Ersetzen. Ein erfolgreiches `omnitron --json files save` gibt die Dateimetadaten mit ihrer neuen Revision zurück. Verwenden Sie diese Revision für die nächste geprüfte Bearbeitung. `files rename <path> --to <root-relative-path> --version <version>` und `files trash <path> --version <version>` erfordern eine explizit beobachtete Version; das Umbenennungsziel muss dasselbe übergeordnete Verzeichnis beibehalten. Verwenden Sie `files trash-list --root <id>` und `files restore <trash-id> --node <id>` zur Wiederherstellung. `files mkdir <path> --root <id>` erstellt ein Verzeichnis.

`files upload <path> --from <local-file> --root <id>` streamt verifizierte Chunks. `files download <path> --to <new-local-file> --root <id>` legt die Datei lokal im Staging ab und verweigert ein Überschreiben. Nach einem mehrdeutigen Upload prüfen bzw. gleichen `files upload-status <id>`, `files upload-finish <id>` und `files upload-abort <id>` den Beleg auf dem ausgewählten `--node` ab. Finish kann keine unvollständigen Daten veröffentlichen; abort kann keinen ungelösten Beleg im Commit-Vorgang verwerfen.

## Typisierte API-Clients {#typed-api-clients}

Derselbe authentifizierte Service steht über `IOmnitronFilesService` aus `@omnitron-dev/omnitron/dto/services` zur Verfügung. Beziehen Sie dessen `OmnitronFiles`-Proxy über Ihre bestehende authentifizierte Netron-Verbindung; menschliche Aufrufe erfordern dieselbe aktive Admin-Sitzung wie in Console. Rufen Sie den internen Mesh-Endpunkt nicht direkt auf.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Der zurückgegebene Job ist ein Zulassungsergebnis, kein Abschlussbeleg. Lesen Sie `transfers` aus und verwenden Sie `controlTransfer`, um zu pausieren, fortzusetzen oder abzubrechen. Warten Sie auf **completed** (abgeschlossen) und prüfen Sie `cleanupPending` separat; `bytes === totalBytes` bestätigt weder die Wiederherstellung noch die Veröffentlichung. Capabilities können sich nach der Beobachtung ändern, weshalb Zulassung und Ausführung das ausgewählte Format erneut validieren.

| Vertrag | Bedeutung |
| --- | --- |
| `FileLocation` | Registrierter Node, exportiertes Root und Root-relativer Pfad |
| `FileRoot`, `FileEntry` | Root-Richtlinie und beobachtete Metadaten/Version; Metadaten gewähren keine Berechtigung |
| `FileDocument` | Begrenzter UTF-8-Inhalt, BOM und Version für geprüfte Speichervorgänge |
| `FileArchiveCapabilities` | Beobachtete Node-Formate, unterstützte Ausgabemodi und Einschränkungen |
| `FileTransfer` | Dauerhafte Phase, Fortschritt, Veröffentlichungsnachweis, Fehler und Bereinigungsstatus |

`FILE_ARCHIVE_FORMATS` listet Protokollformate auf; dies sagt nicht aus, dass sie auf einem Node installiert sind. `fileNameError` und `fileStructureError` unterstützen die hinweisende UI-Validierung; der Node erzwingt Namens-, Struktur- und Autorisierungsprüfungen unabhängig davon.

## Designreferenzen und Erweiterungspunkte {#design-references-and-extension-points}

Das Interaktionsmodell vergleicht repräsentative Dateimanager über Desktop-, Terminal- und Browser-Umgebungen hinweg; es erhebt keinen Anspruch auf eine vollständige Auflistung aller Dateimanager.

| Referenz | Angewandtes Prinzip |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) und [Transfer-Warteschlange](https://winscp.net/eng/docs/ui_queue) | Unabhängige Bereiche, explizite Quelle/Ziel-Zuordnung, Fortschrittsanzeige im Hintergrund |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Zwei-Panel-Operationen und Server-zu-Server-Vorgänge |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Produktive Tastaturnavigation und integrierte Bearbeitung |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tabs, schnelle Navigation und schrittweise Detailansicht |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Klare Trennung von Quelle und Ziel sowie unabhängige Ansichten |
| [File Browser](https://github.com/filebrowser/filebrowser) und [Filestash](https://www.filestash.app/sftp-client.html) | Ein Browser-Arbeitsbereich, der Navigation, Übertragung und Bearbeitung kombiniert |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Sichtbare Remote-Identität während der Bearbeitung |

Prism stellt Tabs mit eigenen Schließen-Schaltflächen, Tabellen-Viewports, Bestätigungsdialoge, Theme und Anwendungs-Layout bereit. MUI liefert Tabellen, Menüs, Breadcrumbs, responsive Dialoge und barrierefreie Steuerelemente. CodeMirror stellt die per Lazy Loading nachgeladene Engine für die Code-Bearbeitung bereit, statt einen zweiten Rich-Text-Editor einzubinden. Für die Integration des Arbeitsbereichs wird kein gemeinsames Titan-/Prism-Paket neu gebaut.

Zukünftige Erweiterungen sind bewusst vom v1-Vertrag getrennt: direkte authentifizierte Binärübertragung, persistenter Abgleich von Browser-Uploads, Verzeichnisvergleich und -synchronisierung, rekursive indizierte Suche, konfigurierbare Papierkorb-Aufbewahrungsfristen und -Kontingente, umfassendere Vorschau-Codecs sowie optionale delegierte Agenten-Berechtigungen pro Stammverzeichnis. Der Zugriff durch Agenten muss eine explizite Einschränkung menschlicher Befugnisse darstellen und kein Admin-Token sein, das an ein Provider-SDK übergeben wird. Siehe [Agenten-Architektur](./agents.md) und [Zugriff](./access.md).

Aktive Archiv-Snapshots und Wiederherstellungsaufgaben blockieren die Backend-Übergabe, bis sie abgeschlossen sind. Beim Herunterfahren des Daemons werden deren Subprozesse abgebrochen und vollständig geleert, bevor der private Staging-Store geschlossen wird.
