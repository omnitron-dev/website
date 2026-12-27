---
id: "de/omnitron/files"
slug: "/de/docs/omnitron/files"
title: "Dateiarbeitsbereich"
description: "Navigieren, bearbeiten und übertragen Sie Dateien über Omnitron-Nodes hinweg mithilfe desselben auditierten Console- und CLI-Vertrags."
locale: "de"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Dateiarbeitsbereich {#file-workspace}

Öffnen Sie **Dateien** in der Console. Die Panels **A** und **B** werden beide auf dem lokalen Daemon geöffnet. Jedes Panel kann Tabs für lokale und entfernte Speicherorte enthalten. Beim Öffnen von Dateien wird kein entferntes Dateisystem kontaktiert. Auf einem Node muss ein kompatibler Omnitron-Daemon laufen. Nach einem Node-Upgrade oder einer Richtlinienänderung verwenden Sie die Schaltfläche **Aktualisieren** des Panels, um die verfügbaren Roots und die Verzeichnisliste neu zu laden. Verbindungs- und Berechtigungsfehler bleiben sichtbar, bis ein erneuter Versuch erfolgreich ist; ein nicht verfügbarer Node wird nicht als leeres Dateisystem behandelt. Dateioperationen nutzen das authentifizierte Netron-Mesh; es ist weder ein SFTP-Server noch ein im Browser gespeicherter SSH-Zugang erforderlich.

**Lokal bedeutet den Daemon-Host.** Hochladen und Herunterladen beziehen sich auf den Computer, auf dem Ihr Browser läuft. Die Auswahl eines Projekts schränkt die Dateisystemberechtigung nicht ein: Dies ist ein Administrator-Arbeitsbereich.

## Mit einem Speicherort beginnen {#start-with-a-location}

1. Um lokal zu arbeiten, navigieren Sie direkt in einem der beiden Panels. Um einen anderen Speicherort zu öffnen, drücken Sie **+** in diesem Panel und wählen Sie einen Node aus. Um zwei Verzeichnisse auf demselben Node zu vergleichen, wählen Sie diesen Node erneut aus. Escape bricht den Vorgang ab, ohne einen Tab zu öffnen oder das entfernte Dateisystem zu lesen.
2. Ein Node, der einen einzigen Dateibereich exportiert, öffnet diesen direkt. Das standardmäßige **Dateisystem** ist `/` auf dem Daemon-Host, im Rahmen seiner Betriebssystemberechtigungen. Wenn ein Node mehrere Bereiche exportiert, wählen Sie einen aus; schreibgeschützte Bereiche sind markiert. Der Tab behält seinen Node, seinen Bereich und seinen Verzeichnisverlauf bei. Um den Node oder Bereich zu wechseln, öffnen Sie einen weiteren Tab. Wenn der Zugriff auf einen Bereich widerrufen wird, meldet der Tab dies und wechselt nicht zu einem anderen Bereich.
3. Öffnen Sie ein Verzeichnis über seinen Namen, Eingabetaste oder Pfeil nach rechts. Jede Nicht-Root-Auflistung enthält **..**; die Eingabetaste darauf oder Pfeil nach links kehrt zum übergeordneten Verzeichnis zurück. Die Zeile für das übergeordnete Verzeichnis bleibt auch in leeren oder gefilterten Verzeichnissen verfügbar und ist niemals Ziel einer Auswahl oder Änderung. Nutzen Sie Pfad-Breadcrumbs, Zurück/Vorwärts, Übergeordnet oder den Pfad-Editor zur Navigation. Jedes Panel unterstützt acht unabhängig navigierbare Tabs.
4. Wählen Sie Einträge über Kontrollkästchen oder die Leertaste aus; Umschalttaste+Klick wählt einen Bereich aus. Die kompakte Navigations-Symbolleiste zeigt die Kopierrichtung sichtbar als **A → B** oder **B → A** an, zusammen mit benannten Symbolaktionen für Neuer Ordner, Hochladen und Panel-Fokus. Beim Kopieren werden Quelle und Ziel vor dem Start eines Daemon-Jobs exakt zur Prüfung angezeigt.
5. Öffnen Sie **Übertragungen**, um Phase, Datei-/Byte-Fortschritt, den aktuellen Pfad, Fehler sowie Pausieren/Fortsetzen/Abbrechen einzusehen. Für ein ausgewähltes Verzeichnis bietet der Kopierdialog außerdem Archiv und Packen & Wiederherstellen. Die Warteschlange unterscheidet zwischen Quell-Snapshot, Kodierung, Übertragung kodierter Bytes, Wiederherstellung und Veröffentlichung; übertragene Bytes allein bedeuten noch nicht, dass das Ziel bereit ist.

Bei schmalen Fenstern zeigt der A/B-Umschalter jeweils ein Panel an, ohne das andere Panel zu verwerfen. Bei breiteren Fenstern ziehen Sie die Trennlinie oder fokussieren Sie sie und drücken Pfeil nach links/rechts, um die Breiten anzupassen. Listen scrollen innerhalb des Panels. Verzeichnisseiten enthalten bis zu 200 Einträge; **Nächste 200 Einträge laden** erweitert die aktuelle Liste. Filterung und Sortierung gelten für geladene Einträge; Verzeichnisse werden zuerst sortiert. Versteckte Einträge sind über das Panel-Menü verfügbar.

| Tastenkürzel, solange der Fokus in einem Panel liegt | Aktion |
| --- | --- |
| Tab / Umschalt+Tab | Datei-Panels wechseln, nachdem der Fokus per Tastatur oder Zeiger gesetzt wurde |
| Escape | Zwischen Liste und Panel-Werkzeugen wechseln; Tab in den Werkzeugen folgt den normalen Steuerelementen |
| F6 / Umschalt+F6 | Panel in Richtung des nächsten/vorherigen Console-Bereichs verlassen |
| Eingabetaste / Leertaste | Fokussierten Eintrag öffnen / auswählen |
| Pfeil nach links / Pfeil nach rechts | Übergeordnetes Verzeichnis / fokussiertes Verzeichnis öffnen |
| Pfeil nach oben / Pfeil nach unten | Zeilenfokus bewegen |
| Alt+Pfeil nach links / Alt+Pfeil nach rechts / Alt+Pfeil nach oben | Zurück / Vorwärts / Übergeordnet |
| Strg/Befehl+L | Root-relativen Pfad bearbeiten |
| F2 / F4 / F5 | Umbenennen / Bearbeiten / Kopieren ins andere Panel prüfen |
| Entf | Verschieben ausgewählter Einträge in den Papierkorb prüfen |

Der Tastatureinstieg über die Seitenleiste landet auf demselben Listen-Fokusziel wie der Einstieg per Zeiger. Ein Klick auf ein Feld oder eine Auswahl behält das native Eingabeverhalten bei; Dialoge und der Editor verwalten ihre Tasten selbst. Der aktive Cursor wird unabhängig von ausgewählten Dateien nur im jeweils zugehörigen Panel angezeigt. Das Gedrückthalten von Navigationstasten wiederholt die Zeilenbewegung.

Panel-Menüs bieten außerdem Neue Datei, Neuer Ordner, Hochladen, Herunterladen und Aus dem Papierkorb wiederherstellen. Symlinks werden angezeigt, aber nicht verfolgt; navigieren Sie stattdessen zum tatsächlichen Zielpfad. Spezialdateien, Sockets und Geräte werden nicht als regulärer Inhalt geöffnet.

## Bearbeiten, ohne Änderungen eines anderen Schreibers zu verlieren {#edit-without-losing-another-writers-change}

Der Editor wird bei Bedarf geladen und unterstützt UTF-8-Dateien bis zu 1 MiB, acht Buffer, Suchen/Ersetzen, Rückgängig, Zeilennummern sowie Syntaxhervorhebung für JSON/JavaScript/TypeScript. Strg/Befehl+S speichert einen geänderten beschreibbaren Buffer. Änderungen an Theme, Zeilenumbruch, Sprachkennzeichnung und Schreibschutz behalten die CodeMirror-Instanz, den Cursor und den Rückgängig-Verlauf bei. Der Editor fokussiert das aktive Dokument, zeigt Zeile/Spalte und Auswahllänge an und bietet eine Umbruch-Steuerung für lange Zeilen. F6 wechselt zyklisch zwischen Tabs, Werkzeugen und Dokument innerhalb des Dialogs; Escape kann den Editor minimieren, ohne Buffer zu verwerfen. Buffer bleiben im Arbeitsspeicher erhalten, wenn der Editor minimiert wird oder Sie zu einem anderen Console-Bereich navigieren; beim Verlassen der Seite wird vor ungespeicherten Buffern gewarnt. Sie werden bei der Abmeldung gelöscht und nicht im Browser-Speicher abgelegt.

Zum Speichern ist die beim Lesevorgang zurückgegebene Version erforderlich. Eine veraltete Version wird abgelehnt, wobei der Buffer unverändert bleibt. **Kopie speichern** erstellt einen anderen Dateinamen, ohne zu überschreiben. **Neu laden** erfordert eine Bestätigung, bevor der aktuelle Buffer ersetzt wird. Das Schließen eines ungespeicherten Buffers erfordert eine Bestätigung. Das Umbenennen einer Datei oder ihres übergeordneten Verzeichnisses innerhalb des Arbeitsbereichs aktualisiert offene Buffer-Speicherorte, ohne ungespeicherten Text zu verlieren; eine bereits veraltete Version bleibt veraltet. UTF-8-BOM sowie einheitliche LF-/CRLF-/CR-Zeilenenden bleiben erhalten. Gemischte Zeilenenden werden schreibgeschützt in der Vorschau angezeigt. Binärdaten und größere Dateien verwenden stattdessen Übertragungen oder den Download.

Eine bereitgestellte reguläre Datei wird vor der atomaren Veröffentlichung synchronisiert. Vorhandene Textdateien behalten Eigentümer/Gruppe und grundlegende Berechtigungsbits bei. ACLs, erweiterte Attribute, Sparse-Layout und Hardlink-Beziehungen bleiben beim Ersetzen oder Kopieren von Text nicht erhalten. Versionsprüfungen serialisieren Omnitron-Schreibvorgänge; sie sind kein Compare-and-Swap des Betriebssystems gegenüber fremden Prozessen. Vermeiden Sie es, eine Datei gleichzeitig über ein anderes privilegiertes Programm zu bearbeiten.

## Zugriff pro Node konfigurieren {#configure-access-per-node}

Der standardmäßige Export von `/` hebt den Daemon nicht auf Root-Rechte an. Nicht lesbare Verzeichnisse und Dateien geben Berechtigungsfehler zurück. Konfigurieren Sie jeden Node unabhängig in `~/.omnitron/config.json`, starten Sie ihn über Ihren normalen kontrollierten Rollout neu und prüfen Sie **Dateien → Node → Root**. Führen Sie das Feld `files` in das bestehende JSON-Objekt ein; behalten Sie dessen Rollen-, Authentifizierungs- und Transporteinstellungen bei. Dies ist eine Daemon-Konfiguration, kein `daemon`-Block in der `omnitron.config.ts` eines Projekts.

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
| `files` weggelassen oder `files: { enabled: true }` | Administratorzugriff auf das Dateisystem-Root `/` |
| `files.roots: [...]` | Standard durch explizite Exporte ersetzen, bis zu 32 Roots |
| `readOnly: true` auf einem Root | Bearbeiten, Hochladen, Kopierziel, Umbenennen, Papierkorb und Wiederherstellen verweigern |
| `files.roots: []` oder `files.enabled: false` | Keine Verzeichnisse exportieren |

Root-IDs sind stabile API-Bezeichner; Labels dienen der Darstellung. Pfade müssen absolut sein. Root-relative Anfragepfade lehnen Traversal, reservierte Staging-Namen, Steuerzeichen und Symlink-Komponenten ab. Roots sind für die gesamte Laufzeit des Daemons an ihren kanonischen Pfad und ihre Dateisystemidentität gebunden. Das Ändern eines gebundenen Verzeichnisses erfordert eine Prüfung der Konfiguration und einen Neustart. Diese Prüfungen schränken API-Clients ein; sie bilden keine Betriebssystem-Sandbox gegen einen privilegierten lokalen Prozess, der um das Ersetzen eines Verzeichnisses konkurriert. Verwenden Sie Betriebssystem-Identitäten/Mount-Isolation für nicht vertrauenswürdige lokale Workloads.

Strukturelle Sicherheit wird auf jedem Node unabhängig von der Console durchgesetzt. Das exportierte Root und festgelegte kritische Host-Verzeichnisse (einschließlich `/etc`, `/usr`, `/var`, macOS `/System` und `/Users` sowie deren strukturelle Aliase/Unterverzeichnisse) können weder umbenannt noch in den Papierkorb verschoben werden. Fügen Sie einem Root `protectedPaths` für anwendungsspezifische Einträge hinzu und verwenden Sie dabei root-relative Pfade. Ein geschützter Eintrag und seine übergeordneten Verzeichnisse können nicht verschoben werden; reguläre untergeordnete Einträge bleiben entsprechend den bestehenden Root-Berechtigungen durchsuchbar, bearbeitbar und umbenennbar. Dies ist ein struktureller Schutz, keine pauschale Schreibsperre für das Dateisystem und keine Betriebssystem-Sandbox. Benutzerdefinierte Pfade ergänzen die festgelegten Schutzmaßnahmen.

Beim Umbenennen wird ein einzelner Name innerhalb desselben übergeordneten Verzeichnisses geändert. Sowohl die UI als auch der Node lehnen leere oder reservierte Namen, Schrägstriche, Steuerzeichen und Namen mit mehr als 255 UTF-8-Bytes ab. Das Formular validiert vor dem Absenden; direkte API-/CLI-Anfragen durchlaufen dieselben Prüfungen auf dem Node. Das mit Roots zurückgegebene `protectedPaths` ist eine unverbindliche UI-Projektion und keine Autorisierung. Ältere Nodes benötigen ein Backend-Update, um die neue Richtlinie durchzusetzen.

Temporäre Schreibvorgänge und wiederherstellbare Papierkorbeinträge liegen in einem privaten Verzeichnis `.omnitron-files` im übergeordneten Verzeichnis des Elements auf dem Zieldateisystem. Das Verzeichnis muss dem Daemon-Benutzer gehören und den Modus 0700 haben. Es wird in Auflistungen ausgeblendet und kann nicht über die API adressiert werden. Dies ermöglicht einen Export von `/`, ohne Schreibrechte auf `/` zu erfordern, und vermeidet Probleme beim atomaren Umbenennen über Dateisystemgrenzen hinweg.

## Übertragungsprotokoll und Wiederherstellung {#transfer-protocol-and-recovery}

`OmnitronFiles` ist der für menschliche Benutzer vorgesehene Dienst, der von Console und CLI gemeinsam genutzt wird. Jede öffentliche Methode erfordert `admin`; sensible Aufrufe validieren die aktuelle menschliche Sitzung unabhängig von einer zwischengespeicherten Transportautorisierung erneut. Lesezugriffe auf Inhalte und Schreibabsichten werden auditiert. Erforderliche Absichtspersistierung schlägt sicher fehl (Fail-Closed). Dateiinhalte und Chunk-Payloads werden nicht in Audit-Details geschrieben.

`OmnitronFileNode` ist der authentifizierte Mesh-Endpunkt. Er erfordert eine signierte `service_role`-Identität mit einem `mesh:`-Subjekt und akzeptiert ausschließlich die typisierte v1-Dateianfrage-Union, niemals beliebige RPC-Namen oder Shell-Befehle. Der Control-Plane-Peer versieht die Akteur-Identität mit einem Namespace; Upload-Belege und Papierkorb-Einträge gehören diesem Akteur. Der Master löst registrierte Node-IDs über den bestehenden `SlaveConnector` auf. Menschliche Browser-Anmeldeinformationen können diesen internen Endpunkt nicht aufrufen. Der Flotten-TCP-Transport überträgt die verifizierte Peer-Identität in denselben Aufrufkontext, der von Service-Guards und Audit verwendet wird; bei fehlender Identität schlägt der Aufruf sicher fehl (Fail-Closed).

Die Upload-Zulassung verfügt über einen vom Aufrufer generierten Idempotenzschlüssel, der vor der Remote-Begin-Anfrage persistiert wird, sodass eine verlorene Antwort keine weitere Sitzung allokiert. Ein Kopiervorgang erstellt zunächst ein begrenztes Manifest und überträgt dann jeweils einen verifizierten Block. Der empfangende Node synchronisiert Bytes, bevor er seine dauerhafte Bestätigung vorrückt. Doppelte Frames werden nur akzeptiert, wenn ihre bereits bestätigten Inhalte übereinstimmen. SHA-256 schützt jeden Block; der Commit zeichnet den vollständigen Ziel-Hash auf. Die Veröffentlichung regulärer Dateien verwendet einen Link ohne Überschreiben aus dem privaten Staging, sodass unvollständige Dateien unter ihrem endgültigen Namen nicht sichtbar sind. Eine verlorene Commit-Antwort wird mit dem aufgezeichneten Ziel-Inode und dem Beleg abgeglichen und nicht blind als neuer Kopiervorgang wiederholt.

Der aktuelle Transport nutzt 256-KiB-Base64-Frames über bestehendes Netron-RPC. Er bietet begrenzten Speicherbedarf und expliziten Backpressure bei rund einem Drittel Kodierungs-Overhead. Node-übergreifende Bytes laufen derzeit über den koordinierenden Daemon, nicht über den Browser. Direkte Peer-Binärstreams und parallele adaptive Übertragungskanäle sind zukünftige Protokolloptimierungen, keine aktuellen Garantien.

Der Koordinator persistiert Manifeste und Fortschritt im bestehenden State-Store des Daemons. Neu gestartete Jobs erhalten den Status **unterbrochen** (`interrupted`) und erfordern ein explizites Fortsetzen. Neue Jobs persistieren ihre ursprüngliche Anfrage, sodass ein explizites Fortsetzen eine unterbrochene Planung erneut versuchen kann. Ältere Jobs ohne diese Anfrage erfordern einen neuen Kopiervorgang. Ein bereits gespeicherter Archivplan verwendet immer seinen zugelassenen unveränderlichen Snapshot wieder, anstatt geänderte Quelldateien stillschweigend neu zu erfassen. Eine Pause wird am nächsten Checkpoint wirksam; der aktuell übertragene Block darf noch abgeschlossen werden. Die aktuelle Berechtigung wird während der Planung und zwischen Übertragungsblöcken erneut geprüft. Ein Abbruch entfernt unvollständiges Staging, wenn das Ergebnis bekannt ist; bereits veröffentlichte Dateien werden niemals zurückgerollt. Ein mehrdeutiger Commit muss vor dem Abbruch abgeglichen werden.

Im regulären Modus **Dateien** werden vorhandene Zieldateien niemals überschrieben, und vorhandene Verzeichnisse können zusätzliche kopierte Einträge aufnehmen. Das Kopieren ist ein dateibezogener Vorgang, kein transaktionaler Verzeichnisbaum-Snapshot: Änderungen an der Quelle lassen die Versionsprüfung der betreffenden Datei fehlschlagen, während zuvor abgeschlossene Dateien erhalten bleiben. Wenn sich ein Quellverzeichnis nach der Erstellung des Manifests ändert, wird das Manifest dadurch nicht zu einem Live-Spiegel.

| Begrenzung | Aktueller Wert |
| --- | --- |
| Texteditor | 1 MiB UTF-8, 8 Browser-Puffer |
| Verzeichnis | 10.000 Einträge; 200 pro Seite |
| Kopier-Manifest | 200 ausgewählte Quellen, 10.000 Einträge, 32 Pfadkomponenten |
| Datei- / Kopier-Payload | 100 GiB |
| Gleichzeitige Koordinator-Jobs | 4 |
| Archivvorbereitung / -wiederherstellung pro Node | 2 / 2 |
| Gleichzeitige Node-Anfragen / unvollständige Schreibvorgänge | 32 / 32 |
| Aufbewahrte Jobs | 100; abgeschlossene/abgebrochene Jobs mit bestätigter Bereinigung geben Platz frei |
| Node-Upload-/Papierkorb-Belege | je 1.000; unvollständige Schreibvorgänge und nicht wiederhergestellte Papierkorb-Einträge verfallen niemals automatisch |
| Portabler Browser-Download | 32 MiB; verwenden Sie für größere Dateien die CLI |

Der Koordinator bestätigt endgültige Belege erst nach dem Persistieren seines nächsten Cursors; dadurch wird Belegkapazität freigegeben, ohne veröffentlichte Dateien zu löschen. Browser- und CLI-Uploads bestätigen nach dem Empfang eines erfolgreichen Commits. Unbestätigte abgeschlossene/abgebrochene Belege können nach 30 Tagen zurückgefordert werden, wenn das Journal voll ist. Wiederhergestellte Papierkorb-Belege können zurückgefordert werden, wenn das Limit erreicht ist. Wird das Limit ohne zurückforderbare Datensätze erreicht, schlägt der Vorgang explizit fehl; Dateien werden nicht stillschweigend bereinigt. Die Wiederherstellung gleicht anhand der ursprünglichen Dateisystem-Identität eine Verschiebung ab, die vor dem Fehlschlagen ihrer Journal-Bestätigung erfolgreich war; ein nicht zugehöriges Ziel bleibt ein Konflikt. Der Papierkorb belegt Speicherplatz, bis Einträge wiederhergestellt oder von einem Administrator außerhalb des Arbeitsbereichs behandelt werden. Eine dauerhafte Löschung und konfigurierbare Speicherplatzkontingente sind noch nicht implementiert. Verwenden Sie den Arbeitsbereich nicht als Backup-System.

Der Fortschritt von Browser-Uploads und -Downloads gehört zu der jeweiligen Seite; das Verlassen oder Schließen der Seite kann diese Vorgänge unterbrechen. Node-zu-Node-Übertragungen werden vom Daemon verwaltet. Wenn ein Browser-Upload seine Veröffentlichungsantwort verliert, prüfen Sie den angezeigten Beleg, bevor Sie es erneut versuchen. Gehen Sie nicht davon aus, dass ein Netzwerkfehler bedeutet, dass keine Datei veröffentlicht wurde.

## Ein Verzeichnis über ein Archiv kopieren {#copy-a-directory-through-an-archive}

Wählen Sie genau ein Verzeichnis aus, legen Sie im anderen Panel das Ziel fest und öffnen Sie Kopieren.
Der Ausgabemodus wird explizit festgelegt:

| Modus | Ergebnis |
| --- | --- |
| **Dateien** | Reguläres rekursives Kopieren; jede Datei wird separat veröffentlicht |
| **Archiv** | Eine neue Archivdatei am Zielort, ohne Entpacken |
| **Packen & wiederherstellen** | Ein Quellarchiv wird übertragen und verifiziert und anschließend in einen neuen Zielordner wiederhergestellt |

Die Formatauswahl erscheint nach einer Fähigkeitsprüfung (Capability Probe) auf den gewählten Nodes. Unterstützte Adapter umfassen TAR, gzip-/bzip2-/xz-/Zstandard-TAR, ZIP und 7-Zip, sofern die erforderlichen Codecs ihre Prüfung bestehen. Die Archivverfügbarkeit wird auf der Quelle geprüft; die Wiederherstellung erfordert zusätzlich den Decoder auf dem Ziel. Die aktuelle Zielprüfung setzt ein funktionierendes lokales Encoder/Decoder-Paar voraus; reine Decoder-Installationen werden nicht angeboten. 7-Zip erzeugt derzeit nur Archivdateien. Formate werden niemals aus Dateiendungen abgeleitet oder nur deshalb als verfügbar angezeigt, weil eine ausführbare Datei existiert. Der gewählte Archivdateiname muss mit der Erweiterung des Formats enden; ein wiederhergestellter Ordner verwendet einen einfachen validierten Namen. Fähigkeiten zeigen ihren Beobachtungszeitpunkt an und können nach einem nicht verfügbaren Node erneut abgefragt werden; das reguläre Kopieren bleibt verfügbar.

Die Quelle erstellt einen privaten Snapshot mit einem begrenzten Manifest, verifiziert jede Datei und prüft den Verzeichnisbaum vor der Kodierung erneut. Es werden nur reguläre Dateien und Verzeichnisse akzeptiert: keine Symlinks, Geräte, exportierten Roots oder geschützten Struktur-Bäume. Die Grenzwerte liegen bei 10.000 Einträgen, 32 Pfadkomponenten sowie jeweils 100 GiB für Quell- und kodierte Bytes. Der Snapshot-Speicher auf der Quelle und die kodierten Daten belegen Speicherplatz bis zum Abschluss oder Abbruch. Eine Pause stoppt die Koordinatorarbeit an Checkpoints; bereits zugelassene Snapshot-/Wiederherstellungsarbeiten auf einem Node können noch abgeschlossen werden. Aktive native Archivaufgaben blockieren zudem das Backend-Handoff; ein Herunterfahren bricht sie ab und lässt sie auslaufen, bevor ihr Journal freigegeben wird. Ein Abbruch fordert die Bereinigung an und bewahrt eine ungeklärte Veröffentlichung zur expliziten Wiederherstellung auf.

Archivdateien verwenden den regulären atomaren Dateiveröffentlichungs-Beleg. Wiederhergestellte Verzeichnisse nutzen eine exklusive Zielreservierung und aufgezeichnete Dateisystem-Identitäten: Bestehende Einträge werden niemals ersetzt, und der Ordner kann bereits sichtbar werden, während seine verifizierten Inhalte veröffentlicht werden. Dies ist **keine** atomare Umbenennung des Verzeichnisbaums. Die Warteschlange markiert eine unvollständige Veröffentlichung; Fortsetzen gleicht denselben Beleg ab, anstatt einen weiteren Kopiervorgang zu starten. Verbraucher müssen auf **completed** (abgeschlossen) warten, bevor sie diesen Ordner verwenden. Archivwerkzeuge geben ausschließlich Bytes aus; sie wählen keine Dateisystempfade aus und entpacken keine Archiveinträge in öffentliche Verzeichnisse. Das zugelassene Manifest legt Pfade, Längen und Hashes fest. Wiederhergestellte Dateien behalten die grundlegenden Berechtigungsbits des Manifests. Die portable Archivkodierung bewahrt Ausführungs-, Gruppen- und World-Bits und stellt gleichzeitig Leserechte für den Eigentümer bei Dateien sowie Lese-/Schreib-/Suchrechte für den Eigentümer bei Verzeichnissen sicher; Eigentümerschaft, ACLs und erweiterte Attribute werden nicht übertragen.

Wenn das Kopieren oder der Abbruch abgeschlossen wurde, aber das Entfernen des Quell-Snapshots oder die Bereinigung des Zielbelegs nicht bestätigt werden kann, bleibt das Ergebnis im Status abgeschlossen/abgebrochen mit **Bereinigung ausstehend** (`cleanup pending`). **Bereinigung wiederholen** (CLI `files resume`) versucht nur diese Bereinigung erneut. Dabei wird die Übertragung nicht wiederholt und das Ziel nicht überschrieben. Solche Jobs bleiben erhalten, bis die Bereinigung bestätigt ist.

## CLI {#cli}

`omnitron files` verwendet denselben Dienst. Alle Befehle unterstützen den globalen `--json`-Modus. Die lokale CLI besitzt die vertrauenswürdige lokale Socket-Identität; sie erbt das Browser-Konto nicht, sodass ihre Eigentümerschaft für Übertragungen und den Papierkorb getrennt ist.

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

`files list --after <name> --revision <version>` fordert die nächste Verzeichnisseite an. `files save <path> --from <local-file> --version <version>` führt ein geprüftes Speichern aus; `--version new` erstellt eine Datei ohne Ersetzen. Ein erfolgreiches `omnitron --json files save` gibt die Dateimetadaten mit der neuen Revision zurück. Verwenden Sie diese Revision für die nächste geprüfte Bearbeitung. `files rename <path> --to <root-relative-path> --version <version>` und `files trash <path> --version <version>` erfordern eine explizit beobachtete Version; das Umbenennungsziel muss dasselbe übergeordnete Verzeichnis beibehalten. Nutzen Sie `files trash-list --root <id>` und `files restore <trash-id> --node <id>` zur Wiederherstellung. `files mkdir <path> --root <id>` legt ein Verzeichnis an.

`files upload <path> --from <local-file> --root <id>` streamt verifizierte Chunks. `files download <path> --to <new-local-file> --root <id>` legt die Datei lokal im Staging ab und verweigert ein Überschreiben. Nach einem mehrdeutigen Upload prüfen bzw. gleichen `files upload-status <id>`, `files upload-finish <id>` und `files upload-abort <id>` den zugehörigen Beleg auf dem ausgewählten `--node` ab. Finish kann keine unvollständigen Daten veröffentlichen; ein Abbruch kann keinen ungeklärten, gerade im Commit befindlichen Beleg verwerfen.

## Typisierte API-Clients {#typed-api-clients}

Derselbe authentifizierte Dienst steht über `IOmnitronFilesService` aus
`@omnitron-dev/omnitron/dto/services` zur Verfügung. Rufen Sie dessen `OmnitronFiles`-Proxy über Ihre
bestehende authentifizierte Netron-Verbindung ab; menschliche Aufrufe erfordern dieselbe aktive Admin-Sitzung
wie Console. Rufen Sie den internen Mesh-Endpunkt nicht direkt auf.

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

Der zurückgegebene Job ist ein Zulassungsergebnis, kein Abschlussbeleg. Lesen Sie `transfers` aus
und verwenden Sie `controlTransfer`, um zu pausieren, fortzusetzen oder abzubrechen. Warten Sie auf **completed** und
prüfen Sie `cleanupPending` separat; `bytes === totalBytes` bestätigt weder die
Wiederherstellung noch die Veröffentlichung. Fähigkeiten können sich nach der Beobachtung ändern, sodass Zulassung
und Ausführung das gewählte Format erneut validieren.

| Vertrag | Bedeutung |
| --- | --- |
| `FileLocation` | Registrierter Node, exportierter Root und root-relativer Pfad |
| `FileRoot`, `FileEntry` | Root-Richtlinie und beobachtete Metadaten/Version; Metadaten verleihen keine Berechtigung |
| `FileDocument` | Begrenzter UTF-8-Inhalt, BOM und Version für geprüfte Speichervorgänge |
| `FileArchiveCapabilities` | Beobachtete Node-Formate, unterstützte Ausgabemodi und Einschränkungen |
| `FileTransfer` | Dauerhafte Phase, Fortschritt, Veröffentlichungsnachweis, Fehler und Bereinigungszustand |

`FILE_ARCHIVE_FORMATS` listet Protokollformate auf; damit wird nicht behauptet, dass sie auf einem Node
installiert sind. `fileNameError` und `fileStructureError` unterstützen eine hinweisende UI-Validierung;
der Node erzwingt Namens-, Struktur- und Autorisierungsprüfungen unabhängig davon selbst.

## Designreferenzen und Erweiterungspunkte {#design-references-and-extension-points}

Das Interaktionsmodell vergleicht repräsentative Manager über Desktop-, Terminal- und Browser-Umgebungen hinweg; es erhebt keinen Anspruch darauf, jeden Dateimanager vollständig aufzulisten.

| Referenz | Angewandtes Prinzip |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) und [Übertragungswarteschlange](https://winscp.net/eng/docs/ui_queue) | Unabhängige Bereiche, explizite Quelle/Ziel, Fortschrittsanzeige im Hintergrund |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Zwei-Fenster-Operationen und Server-zu-Server-Vorgänge |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Produktive Tastaturnavigation und integrierte Bearbeitung |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tabs, schnelle Navigation und schrittweise Detailanzeige |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Klare Trennung von Quelle/Ziel und unabhängige Ansichten |
| [File Browser](https://github.com/filebrowser/filebrowser) und [Filestash](https://www.filestash.app/sftp-client.html) | Ein Browser-Workspace, der Navigation, Übertragung und Bearbeitung vereint |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Sichtbare Remote-Identität während der Bearbeitung |

Prism stellt Tabs mit individuellen Schließen-Steuerelementen, Tabellen-Viewports, Bestätigungsdialogen, Theme und Anwendungslayout bereit. MUI liefert Tabellen, Menüs, Breadcrumbs, responsive Dialoge und barrierefreie Steuerelemente. CodeMirror stellt die bei Bedarf nachgeladene Engine für die Codebearbeitung bereit statt eines zweiten Rich-Text-Editors. Um den Workspace hinzuzufügen, wird kein gemeinsames Titan/Prism-Paket neu gebaut.

Zukünftige Erweiterungen sind bewusst vom v1-Vertrag getrennt: direkte authentifizierte Binärübertragung, persistenter Abgleich von Browser-Uploads, Verzeichnisvergleich/-synchronisierung, rekursive indexierte Suche, konfigurierbare Aufbewahrungsfristen und Kontingente für den Papierkorb, umfangreichere Vorschau-Codecs sowie optionale delegierte Agentenberechtigungen pro Stammverzeichnis. Der Agentenzugriff muss eine explizite Einschränkung menschlicher Befugnisse sein und kein Admin-Token, das an ein Provider-SDK übergeben wird. Siehe [Agentenarchitektur](./agents.md) und [Zugriff](./access.md).

Aktive Archiv-Snapshots und Wiederherstellungsaufgaben blockieren die Backend-Übergabe, bis sie abgeschlossen sind. Beim Herunterfahren des Daemons werden deren Subprozesse abgebrochen und vollständig geleert, bevor der private Staging-Store geschlossen wird.
