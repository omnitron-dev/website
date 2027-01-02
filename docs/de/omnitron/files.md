---
id: "de/omnitron/files"
slug: "/de/docs/omnitron/files"
title: "Datei-Arbeitsbereich"
description: "Navigieren, bearbeiten und übertragen Sie Dateien über Omnitron-Knoten hinweg über denselben auditierten Console- und CLI-Vertrag."
locale: "de"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Datei-Arbeitsbereich {#file-workspace}

Öffnen Sie **Files** in der Console. Die Panels **A** und **B** werden beide auf dem lokalen Daemon geöffnet. Jedes Panel kann Tabs für lokale und entfernte Speicherorte enthalten. Beim Öffnen von Files wird kein entferntes Dateisystem kontaktiert. Auf einem Knoten muss ein kompatibler Omnitron-Daemon ausgeführt werden. Verwenden Sie nach einem Knoten-Upgrade oder einer Richtlinienänderung die Schaltfläche **Refresh** des Panels, um die verfügbaren Roots und die Verzeichnisliste neu zu laden. Verbindungs- und Berechtigungsfehler bleiben sichtbar, bis ein erneuter Versuch erfolgreich ist; ein nicht verfügbarer Knoten wird nicht als leeres Dateisystem behandelt. Dateioperationen nutzen das authentifizierte Netron-Mesh; es sind weder ein SFTP-Server noch im Browser gespeicherte SSH-Anmeldedaten erforderlich.

**Lokal bedeutet den Daemon-Host.** Upload und Download beziehen sich auf den Computer, auf dem Ihr Browser läuft. Die Auswahl eines Projekts schränkt die Dateisystem-Berechtigungen nicht ein: Dies ist ein Administrator-Arbeitsbereich.

## Mit einem Speicherort beginnen {#start-with-a-location}

1. Um lokal zu arbeiten, navigieren Sie direkt in einem der beiden Panels. Um einen anderen Speicherort zu öffnen, drücken Sie **+** in diesem Panel und wählen Sie einen Knoten aus. Um zwei Verzeichnisse auf demselben Knoten zu vergleichen, wählen Sie diesen Knoten erneut aus. Mit Escape brechen Sie den Vorgang ab, ohne einen Tab zu öffnen oder das entfernte Dateisystem auszulesen.
2. Ein Knoten, der nur einen Dateibereich exportiert, öffnet diesen direkt. Das standardmäßige **Filesystem** ist `/` auf dem Daemon-Host, im Rahmen seiner Betriebssystemberechtigungen. Wenn ein Knoten mehrere Bereiche exportiert, wählen Sie einen aus; schreibgeschützte Bereiche sind markiert. Der Tab behält seinen Knoten, seinen Bereich und seinen Verzeichnisverlauf bei. Um den Knoten oder Bereich zu wechseln, öffnen Sie einen weiteren Tab. Wenn der Zugriff auf einen Bereich widerrufen wird, meldet der Tab dies und wechselt nicht zu einem anderen Bereich.
3. Öffnen Sie ein Verzeichnis über dessen Namen, mit der Eingabetaste oder mit Rechts. Jede Nicht-Root-Auflistung enthält **..**; die Eingabetaste darauf oder Links kehrt zum übergeordneten Verzeichnis zurück. Die Zeile für das übergeordnete Verzeichnis bleibt auch in leeren oder gefilterten Verzeichnissen verfügbar und ist niemals Ziel einer Auswahl oder Änderung. Nutzen Sie für die Navigation Pfad-Breadcrumbs, Zurück/Vorwärts, Übergeordnetes Verzeichnis oder den Pfadeditor. Jedes Panel unterstützt acht unabhängig navigierbare Tabs.
4. Wählen Sie Einträge über Kontrollkästchen oder die Leertaste aus; Umschalttaste+Klick wählt einen Bereich aus. Die kompakte Navigations-Symbolleiste hält die Kopierrichtung als **A → B** oder **B → A** sichtbar und bietet benannte Symbolaktionen für Neuer Ordner, Upload und Panel-Fokus. Beim Kopieren werden die genaue Quelle und das genaue Ziel vor dem Start eines Daemon-Jobs überprüft.
5. Öffnen Sie **Transfers** für Phase, Datei-/Byte-Fortschritt, den aktuellen Pfad, Fehler sowie Pausieren/Fortsetzen/Abbrechen. Für ein ausgewähltes Verzeichnis bietet der Kopierdialog außerdem „Archive“ und „Pack & restore“. Die Warteschlange unterscheidet zwischen Quell-Snapshot, Kodierung, Übertragung kodierter Bytes, Wiederherstellung und Veröffentlichung; übertragene Bytes allein bedeuten noch nicht, dass das Ziel bereit ist.

Bei schmalen Fenstern zeigt der A/B-Umschalter jeweils ein Panel an, ohne das andere Panel zu verwerfen. Bei breiteren Fenstern ziehen Sie die Trennlinie – oder fokussieren Sie sie und drücken Sie Links/Rechts –, um die Breiten anzupassen. Listen scrollen innerhalb des Panels. Verzeichnisseiten enthalten bis zu 200 Einträge; **Load next 200 entries** erweitert die aktuelle Liste. Filterung und Sortierung gelten für die geladenen Einträge; Verzeichnisse werden zuerst sortiert. Versteckte Einträge sind über das Panel-Menü verfügbar.

| Tastenkombination bei Fokus innerhalb eines Panels | Aktion |
| --- | --- |
| Tab / Shift+Tab | Dateipanels wechseln, nach dem Betreten per Tastatur oder Zeigegerät |
| Escape | Zwischen Liste und Panel-Werkzeugen wechseln; Tab folgt in den Werkzeugen den normalen Steuerelementen |
| F6 / Shift+F6 | Panel zum nächsten/vorherigen Console-Bereich verlassen |
| Enter / Space | Fokussierten Eintrag öffnen / auswählen |
| Left / Right | Übergeordnetes Verzeichnis / fokussiertes Verzeichnis öffnen |
| Up / Down | Zeilenfokus bewegen |
| Alt+Left / Alt+Right / Alt+Up | Zurück / Vorwärts / Übergeordnetes Verzeichnis |
| Ctrl/Command+L | Root-relativen Pfad bearbeiten |
| F2 / F4 / F5 | Umbenennen / Bearbeiten / Kopieren in das andere Panel überprüfen |
| Delete | Verschieben ausgewählter Einträge in den Papierkorb überprüfen |

Der Tastatureinstieg über die Seitenleiste landet auf demselben Listen-Fokusziel wie der Einstieg per Zeigegerät. Beim Klicken auf ein Eingabefeld oder einen Selektor bleibt das native Eingabeverhalten erhalten; Dialoge und der Editor verwalten ihre Tasten selbst. Der aktive Cursor wird nur im zugehörigen Panel angezeigt, unabhängig von ausgewählten Dateien. Gedrückthalten der Navigationstasten wiederholt die Zeilenbewegung.

Panel-Menüs bieten außerdem „Neue Datei“, „Neuer Ordner“, „Upload“, „Download“ und „Aus dem Papierkorb wiederherstellen“. Symlinks werden angezeigt, aber nicht verfolgt; navigieren Sie zum tatsächlichen Zielpfad. Spezialdateien, Sockets und Gerätedateien werden nicht als regulärer Inhalt geöffnet.

## Bearbeiten, ohne Änderungen eines anderen Schreibers zu verlieren {#edit-without-losing-another-writers-change}

Der Editor wird bei Bedarf geladen und unterstützt UTF-8-Dateien bis zu 1 MiB, acht Puffer, Suchen/Ersetzen, Rückgängig, Zeilennummern sowie JSON-/JavaScript-/TypeScript-Syntaxhervorhebung. Ctrl/Command+S speichert einen geänderten, beschreibbaren Puffer. Änderungen an Design, Zeilenumbruch, Sprachkennzeichnung und Schreibschutz erhalten die CodeMirror-Instanz, den Cursor und den Rückgängig-Verlauf. Der Editor fokussiert das aktive Dokument, zeigt Zeile/Spalte sowie die Auswahllänge an und bietet eine Wrap-Steuerung für lange Zeilen. F6 wechselt innerhalb des Dialogs zyklisch zwischen Tabs, Werkzeugen und Dokument; Escape kann den Editor minimieren, ohne Puffer zu verwerfen. Puffer bleiben im Arbeitsspeicher, wenn der Editor minimiert wird oder Sie zu einem anderen Bereich der Console navigieren; beim Verlassen der Seite wird vor ungespeicherten Puffern gewarnt. Sie werden bei der Abmeldung geleert und nicht im Browser-Speicher abgelegt.

Zum Speichern ist die beim Lesen zurückgegebene Version erforderlich. Eine veraltete Version wird abgelehnt, wobei der Puffer unverändert bleibt. **Save copy** erstellt einen anderen Dateinamen, ohne die Datei zu überschreiben. **Reload** erfordert eine Bestätigung, bevor der aktuelle Puffer ersetzt wird. Das Schließen eines geänderten Puffers erfordert ebenfalls eine Bestätigung. Das Umbenennen einer Datei oder ihres übergeordneten Verzeichnisses innerhalb des Arbeitsbereichs aktualisiert die Speicherorte geöffneter Puffer, ohne ungespeicherten Text zu verlieren; eine bereits veraltete Version bleibt veraltet. UTF-8-BOM und einheitliche LF-/CRLF-/CR-Zeilenenden bleiben erhalten. Gemischte Zeilenenden werden schreibgeschützt in der Vorschau angezeigt. Binärdaten und größere Dateien verwenden stattdessen Transfers bzw. Downloads.

Eine bereitgestellte reguläre Datei wird vor der atomaren Veröffentlichung synchronisiert. Bestehende Textdateien behalten Eigentümer/Gruppe sowie die grundlegenden Berechtigungsbits bei. ACLs, erweiterte Attribute, Sparse-Layouts und Hardlink-Beziehungen bleiben beim Ersetzen oder Kopieren von Text nicht erhalten. Versionsprüfungen serialisieren Omnitron-Schreibvorgänge; sie sind kein Compare-and-Swap des Betriebssystems gegenüber fremden Prozessen. Vermeiden Sie es, eine Datei gleichzeitig über ein anderes privilegiertes Programm zu bearbeiten.

## Zugriff pro Knoten konfigurieren {#configure-access-per-node}

Der Standard-Export von `/` hebt den Daemon nicht auf Root-Rechte an. Nicht lesbare Verzeichnisse und Dateien liefern Berechtigungsfehler zurück. Konfigurieren Sie jeden Knoten unabhängig in `~/.omnitron/config.json`, starten Sie ihn über Ihren regulären kontrollierten Rollout neu und prüfen Sie **Files → Node → Root**. Fügen Sie das Feld `files` in das bestehende JSON-Objekt ein und behalten Sie dabei dessen Rollen-, Authentifizierungs- und Transporteinstellungen bei. Dies ist eine Daemon-Konfiguration und kein `daemon`-Block in der `omnitron.config.ts` eines Projekts.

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
| `files.roots: [...]` | Ersetzt den Standard durch explizite Exporte, bis zu 32 Roots |
| `readOnly: true` auf einem Root | Verweigert Bearbeitung, Uploads, Kopierziel, Umbenennen, Papierkorb und Wiederherstellung |
| `files.roots: []` oder `files.enabled: false` | Exportiert keine Verzeichnisse |

Root-IDs sind stabile API-Kennungen; Labels dienen der Darstellung. Pfade müssen absolut sein. Root-relative Anfragepfade lehnen Pfad-Traversal, reservierte Staging-Namen, Steuerzeichen und Symlink-Komponenten ab. Roots sind für die gesamte Laufzeit des Daemons an ihren kanonischen Pfad und ihre Dateisystemidentität gebunden. Eine Änderung an einem gebundenen Verzeichnis erfordert eine Überprüfung der Konfiguration und einen Neustart. Diese Prüfungen schränken API-Clients ein; sie bilden keine Betriebssystem-Sandbox gegen einen privilegierten lokalen Prozess, der einen Verzeichnisaustausch per Race-Condition durchführt. Verwenden Sie Betriebssystem-Identitäten oder Mount-Isolation für nicht vertrauenswürdige lokale Workloads.

Strukturelle Sicherheit wird auf jedem Knoten unabhängig von der Console durchgesetzt. Der exportierte Root und fest definierte kritische Host-Verzeichnisse (einschließlich `/etc`, `/usr`, `/var`, macOS `/System` und `/Users` sowie deren strukturelle Aliase/Unterverzeichnisse) können weder umbenannt noch in den Papierkorb verschoben werden. Fügen Sie einem Root `protectedPaths` für anwendungsspezifische Einträge hinzu und verwenden Sie dabei Root-relative Pfade. Ein geschützter Eintrag und seine übergeordneten Verzeichnisse können nicht verschoben werden; normale untergeordnete Einträge bleiben entsprechend den bestehenden Root-Berechtigungen durchsuchbar, bearbeitbar und umbenennbar. Dies ist ein struktureller Schutz, keine pauschale Schreibsperre für das Dateisystem und keine Betriebssystem-Sandbox. Benutzerdefinierte Pfade ergänzen die festen Schutzmechanismen.

Umbenennen ändert einen Namen innerhalb desselben übergeordneten Verzeichnisses. Sowohl die Benutzeroberfläche als auch der Knoten lehnen leere/reservierte Namen, Schrägstriche, Steuerzeichen und Namen mit mehr als 255 UTF-8-Bytes ab. Das Formular validiert vor dem Absenden; direkte API-/CLI-Anfragen durchlaufen dieselben Knotenprüfungen. Mit Roots zurückgegebene `protectedPaths` sind eine hinweisende UI-Projektion, keine Autorisierung. Ältere Knoten benötigen ein Backend-Update, um die neue Richtlinie durchzusetzen.

Temporäre Schreibvorgänge und wiederherstellbare Papierkorb-Elemente liegen in einem privaten Verzeichnis `.omnitron-files` im übergeordneten Verzeichnis des jeweiligen Elements auf dem Zieldateisystem. Das Verzeichnis muss dem Daemon-Benutzer gehören und den Modus 0700 haben. Es ist in Auflistungen ausgeblendet und kann nicht über die API adressiert werden. Dies ermöglicht einen Export von `/`, ohne Schreibberechtigungen auf `/` zu erfordern, und vermeidet Probleme beim dateisystemübergreifenden atomaren Umbenennen.

## Übertragungsprotokoll und Wiederherstellung {#transfer-protocol-and-recovery}

`OmnitronFiles` ist der von Console und CLI gemeinsam genutzte benutzerseitige Dienst. Jede öffentliche Methode erfordert `admin`; sensible Aufrufe validieren die aktuelle Benutzersitzung unabhängig von der zwischengespeicherten Transportautorisierung erneut. Lesezugriffe auf Inhalte sowie Schreibabsichten werden auditiert. Eine fehlgeschlagene Persistierung erforderlicher Absichten führt zu einem Fail-Closed-Verhalten. Dateiinhalte und Chunk-Payloads werden nicht in Audit-Details geschrieben.

`OmnitronFileNode` ist der authentifizierte Mesh-Endpunkt. Er erfordert eine signierte `service_role`-Identität mit einem `mesh:`-Subject und akzeptiert ausschließlich die typisierte v1-Dateianfrage-Union, niemals beliebige RPC-Namen oder Shell-Befehle. Der Control-Plane-Peer versieht die Akteur-Identität mit einem Namespace; Upload-Belege und der Papierkorb gehören diesem Akteur. Der Master löst registrierte Node-IDs über den bestehenden `SlaveConnector` auf. Browser-Anmeldeinformationen von Benutzern können diesen internen Endpunkt nicht aufrufen. Der Fleet-TCP-Transport überträgt die verifizierte Peer-Identität in denselben Aufrufkontext, der von Dienst-Guards und Audit verwendet wird; eine fehlende Identität führt zu einem Fail-Closed-Verhalten.

Die Upload-Annahme verwendet einen vom Aufrufer generierten Idempotenzschlüssel, der vor der Remote-Begin-Anfrage persistiert wird, sodass eine verlorene Antwort keine weitere Sitzung allokiert. Ein Kopiervorgang erstellt zunächst ein begrenztes Manifest und überträgt dann jeweils einen verifizierten Block nach dem anderen. Der empfangende Node synchronisiert die Bytes, bevor er seine dauerhafte Bestätigung vorrückt. Doppelte Frames werden nur akzeptiert, wenn ihre bereits bestätigten Inhalte übereinstimmen. SHA-256 schützt jeden Block; der Commit zeichnet den vollständigen Ziel-Hash auf. Die Veröffentlichung regulärer Dateien nutzt einen No-Overwrite-Link aus einem privaten Staging-Bereich, sodass unvollständige Dateien nicht unter ihrem endgültigen Namen sichtbar sind. Eine verlorene Commit-Antwort wird mit dem aufgezeichneten Ziel-Inode und -Beleg abgeglichen und nicht blind als neuer Kopiervorgang wiederholt.

Gewöhnliche Dateiübertragungen verwenden serielle 256-KiB-Base64-Frames über bestehendes Netron-RPC (`capacity = 1`), was einen begrenzten Speicherbedarf und explizite Backpressure bei etwa einem Drittel Encoding-Overhead bietet. Zugelassene lokale, unveränderliche Archivübertragungen handeln bis zu 2-MiB-Base64-Frames (im Pipelining bis zu `min(6, floor(4 MiB / limit))` laufende RPCs mit geordneter dauerhafter Ausbuchung) sowie eine bis zu 8 MiB große, rein Digest-basierte empfängerseitige Wiederverwendung von TAR-Einträgen (`reuseArchiveChunk`) aus. Node-übergreifende Bytes laufen derzeit über den koordinierenden Daemon und nicht über den Browser. Direkte binäre Peer-Streams bleiben zukünftige Protokolloptimierungen und stellen keine aktuellen Garantien dar.

Der Coordinator persistiert Manifeste und Fortschritt im bestehenden Daemon-State-Store. Neu gestartete Jobs erhalten den Status **interrupted** und erfordern ein explizites Resume. Neue Jobs persistieren ihre ursprüngliche Anfrage, sodass ein explizites Resume eine unterbrochene Planung erneut versuchen kann. Legacy-Jobs ohne diese Anfrage erfordern einen neuen Kopiervorgang. Ein bereits gespeicherter Archivplan verwendet stets seinen zugelassenen unveränderlichen Snapshot wieder, anstatt geänderte Quelldateien stillschweigend neu zu erfassen. Pause greift am nächsten Checkpoint; der aktuell laufende Block darf abgeschlossen werden. Die aktuelle Berechtigung wird während der Planung und zwischen den Übertragungsblöcken erneut geprüft. Cancel entfernt unvollständiges Staging, wenn dessen Ergebnis bekannt ist; bereits veröffentlichte Dateien werden niemals zurückgerollt. Ein mehrdeutiger Commit muss vor dem Abbruch abgeglichen werden.

Im gewöhnlichen Modus **Files** werden vorhandene Zieldateien niemals überschrieben, und vorhandene Verzeichnisse können zusätzliche kopierte Einträge aufnehmen. Kopieren ist eine dateiweise Operation, kein transaktionaler Verzeichnisbaum-Snapshot: Änderungen an der Quelle führen zum Fehlschlagen der Versionsprüfung der jeweiligen Datei, und zuvor abgeschlossene Dateien bleiben erhalten. Wenn sich ein Quellverzeichnis nach der Erstellung des Manifests ändert, macht dies das Manifest nicht zu einem Live-Spiegel.

| Begrenzung | Aktueller Wert |
| --- | --- |
| Texteditor | 1 MiB UTF-8, 8 Browser-Puffer |
| Verzeichnis | 10.000 Einträge; 200 pro Seite |
| Kopier-Manifest | 200 ausgewählte Quellen, 10.000 Einträge, 32 Pfadkomponenten |
| Datei- / Kopier-Payload | 100 GiB |
| Gleichzeitige Coordinator-Jobs | 4 |
| Archivvorbereitung / -wiederherstellung pro Node | 2 / 2 |
| Gleichzeitige Node-Anfragen / unvollständige Schreibvorgänge | 32 / 32 |
| Aufbewahrte Jobs | 100; abgeschlossene/abgebrochene Jobs mit bestätigter Bereinigung schaffen Platz |
| Node-Upload-/-Papierkorbbelege | Jeweils 1.000; unvollständige Schreibvorgänge und nicht wiederhergestellte Papierkorbeinträge verfallen niemals automatisch |
| Portabler Browser-Download | 32 MiB; verwenden Sie für größere Dateien die CLI |

Der Coordinator bestätigt endgültige Belege erst nach der Persistierung seines nächsten Cursors; dies gibt Belegkapazität frei, ohne veröffentlichte Dateien zu löschen. Browser- und CLI-Uploads bestätigen nach dem Empfang eines erfolgreichen Commits. Unbestätigte abgeschlossene/abgebrochene Belege können nach 30 Tagen freigegeben werden, wenn das Journal voll ist. Wiederhergestellte Papierkorbbelege können freigegeben werden, wenn der Speicher voll ist. Wird das Limit ohne freigebbare Datensätze erreicht, schlägt der Vorgang explizit fehl; Dateien werden nicht stillschweigend endgültig gelöscht. Die Wiederherstellung gleicht ein Verschieben ab, das erfolgreich war, bevor dessen Journal-Bestätigung fehlschlug, und verwendet dafür die ursprüngliche Dateisystem-Identität; ein nicht zugehöriges Ziel bleibt ein Konflikt. Der Papierkorb verbraucht Speicherplatz, bis er wiederhergestellt oder von einem Administrator außerhalb des Workspace behandelt wird. Endgültiges Löschen und konfigurierbare Speicherplatzkontingente sind noch nicht implementiert. Verwenden Sie den Workspace nicht als Backup-System.

Der Fortschritt von Browser-Uploads und -Downloads gehört zur jeweiligen Seite; das Verlassen oder Schließen der Seite kann diese Vorgänge unterbrechen, und das Unmounten des Workspace (einschließlich nach einem Entzug des Zugriffs) schließt die Übertragungsannahme synchron, sodass ausstehende Promises keine Folgeaufrufe auslösen. Das Verschieben mehrerer Elemente in den Papierkorb meldet den exakten Teilfortschritt (`Moved to trash: X of Y confirmed... Z not attempted`), falls ein Eintrag mitten im Batch fehlschlägt. Browser-Downloads lesen und verifizieren den ersten Chunk selbst bei leeren Dateien (0 Byte) mit strikten EOF- und Größenbegrenzungen. Node-zu-Node-Übertragungen gehören dem Daemon. Wenn bei einem Browser-Upload die Veröffentlichungsantwort verloren geht, prüfen Sie den angezeigten Beleg, bevor Sie es erneut versuchen. Gehen Sie nicht davon aus, dass ein Netzwerkfehler bedeutet, dass keine Datei veröffentlicht wurde.

## Ein Verzeichnis über ein Archiv kopieren {#copy-a-directory-through-an-archive}

Wählen Sie genau ein Verzeichnis aus, wählen Sie das Ziel im anderen Panel und öffnen Sie den Kopiervorgang.
Der Ausgabemodus ist explizit:

| Modus | Ergebnis |
| --- | --- |
| **Files** | Gewöhnliches rekursives Kopieren; jede Datei wird einzeln veröffentlicht |
| **Archive** | Eine neue Archivdatei am Zielort, ohne Entpacken |
| **Pack & restore** | Ein Quellarchiv wird übertragen und verifiziert und anschließend in einen neuen Zielordner wiederhergestellt |

Die Formatauswahl erscheint nach einer Funktionsprüfung auf den gewählten Nodes. Die unterstützten
Adapter umfassen TAR, gzip-/bzip2-/xz-/Zstandard-TAR, ZIP und 7-Zip, sofern die erforderlichen
Codecs ihre Prüfung bestehen. Die Archivverfügbarkeit wird auf der Quelle geprüft;
für die Wiederherstellung ist auch der Decoder auf dem Ziel erforderlich. Die aktuelle Zielprüfung setzt ein funktionierendes lokales Encoder-/Decoder-Paar voraus; reine Decoder-Installationen werden nicht angeboten. 7-Zip erzeugt derzeit nur Archivdateien. Formate werden niemals aus
Dateiendungen abgeleitet oder als verfügbar angezeigt, nur weil eine ausführbare Datei existiert.
Der gewählte Archivdateiname muss auf die Erweiterung des Formats enden; ein wiederhergestellter Ordner
verwendet einen einfachen, validierten Namen. Funktionen zeigen ihren Beobachtungszeitpunkt an und können
nach einem nicht verfügbaren Node erneut geprüft werden; das gewöhnliche Kopieren bleibt verfügbar.

Die Quelle erstellt einen privaten Snapshot mit einem begrenzten Manifest, verifiziert jede Datei
und prüft den Verzeichnisbaum vor dem Encoding erneut. Es werden nur reguläre Dateien und Verzeichnisse
akzeptiert: keine Symlinks, Geräte, exportierten Roots oder geschützten Struktur-Verzeichnisbäume. Die Limits
betragen 10.000 Einträge, 32 Pfadkomponenten und jeweils 100 GiB für Quell- und encodierte
Bytes. Der Speicher für Quell-Snapshots und encodierte Daten belegt Speicherplatz bis zum Abschluss oder
Abbruch. Pause stoppt die Coordinator-Arbeit an Checkpoints; bereits zugelassene
Snapshot-/Wiederherstellungsarbeiten auf einem Node können abgeschlossen werden. Aktive native Archivaufgaben blockieren zudem eine Backend-Übergabe; beim Herunterfahren werden sie abgebrochen und geleert, bevor ihr Journal freigegeben wird. Cancel fordert die Bereinigung an und bewahrt
eine nicht aufgelöste Veröffentlichung für eine explizite Wiederherstellung auf.

Archivdateien verwenden den regulären Beleg für atomare Dateiveröffentlichungen. Wiederhergestellte Verzeichnisse
verwenden eine exklusive Zielreservierung und aufgezeichnete Dateisystem-Identitäten:
Vorhandene Einträge werden niemals ersetzt, und der Ordner kann sichtbar werden, während seine
verifizierten Inhalte veröffentlicht werden. Dies ist **kein** atomares Umbenennen eines Verzeichnisbaums. Die Warteschlange
markiert eine unvollständige Veröffentlichung; Resume gleicht denselben Beleg ab, anstatt
einen weiteren Kopiervorgang zu starten. Konsumenten müssen auf **completed** warten, bevor sie diesen
Ordner verwenden. Archivhilfsprogramme geben ausschließlich Bytes aus; sie wählen keine Dateisystempfade aus und
entpacken Archiveinträge nicht in öffentliche Verzeichnisse. Das zugelassene Manifest legt
Pfade, Längen und Hashes fest. Wiederhergestellte Dateien behalten die grundlegenden Berechtigungsbits des Manifests. Das portable Archiv-Encoding bewahrt Ausführungs-, Gruppen- und World-Bits, stellt jedoch sicher, dass für Dateien Leserecht für den Eigentümer und für Verzeichnisse Lese-, Schreib- und Suchrecht für den Eigentümer gesetzt sind; Eigentümerschaft, ACLs und erweiterte Attribute werden nicht übertragen.

Wenn das Kopieren oder der Abbruch abgeschlossen ist, die Entfernung des Quell-Snapshots oder die Bereinigung
des Zielbelegs jedoch nicht bestätigt werden kann, bleibt das Ergebnis abgeschlossen/abgebrochen mit dem Status
**cleanup pending**. **Retry cleanup** (CLI `files resume`) wiederholt ausschließlich diese Bereinigung. Die Übertragung wird dabei nicht
wiederholt und das Ziel nicht überschrieben. Solche Jobs werden aufbewahrt, bis die Bereinigung
bestätigt ist.

## CLI {#cli}

`omnitron files` verwendet denselben Dienst. Alle Befehle unterstützen den globalen Modus `--json`. Die lokale CLI besitzt die vertrauenswürdige lokale Socket-Identität; sie erbt nicht das Browser-Konto, sodass ihre Übertragungs- und Papierkorb-Eigentümerschaft getrennt ist.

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

`files list --after <name> --revision <version>` fordert die nächste Verzeichnisseite an. `files save <path> --from <local-file> --version <version>` führt ein geprüftes Speichern aus; `--version new` erstellt ohne Ersetzung. Ein erfolgreiches `omnitron --json files save` gibt die Dateimetadaten mit ihrer neuen Revision zurück. Verwenden Sie diese Revision für die nächste geprüfte Bearbeitung. `files rename <path> --to <root-relative-path> --version <version>` und `files trash <path> --version <version>` erfordern eine explizit beobachtete Version; das Umbenennungsziel muss dasselbe übergeordnete Verzeichnis beibehalten. Verwenden Sie `files trash-list --root <id>` und `files restore <trash-id> --node <id>` für die Wiederherstellung. `files mkdir <path> --root <id>` erstellt ein Verzeichnis.

`files upload <path> --from <local-file> --root <id>` streamt verifizierte Chunks. `files download <path> --to <new-local-file> --root <id>` führt ein lokales Staging durch und verweigert ein Überschreiben. Nach einem mehrdeutigen Upload prüfen/gleichen `files upload-status <id>`, `files upload-finish <id>` und `files upload-abort <id>` den zugehörigen Beleg auf dem ausgewählten `--node` ab. Finish kann keine unvollständigen Daten veröffentlichen; abort kann keinen nicht aufgelösten, im Commit befindlichen Beleg verwerfen.

## Typisierte API-Clients {#typed-api-clients}

Derselbe authentifizierte Dienst steht über `IOmnitronFilesService` aus
`@omnitron-dev/omnitron/dto/services` zur Verfügung. Beziehen Sie dessen `OmnitronFiles`-Proxy über Ihre
bestehende authentifizierte Netron-Verbindung; menschliche Aufrufe erfordern dieselbe aktive Admin-Sitzung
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

Der zurückgegebene Job ist ein Annahmeergebnis und kein Abschlussbeleg. Lesen Sie `transfers` aus
und verwenden Sie `controlTransfer` zum Pausieren, Fortsetzen oder Abbrechen. Warten Sie auf **completed** und
prüfen Sie `cleanupPending` separat; `bytes === totalBytes` bestätigt weder die
Wiederherstellung noch die Veröffentlichung. Funktionen können sich nach der Beobachtung ändern, sodass Annahme
und Ausführung das ausgewählte Format erneut validieren.

| Vertrag | Bedeutung |
| --- | --- |
| `FileLocation` | Registrierter Node, exportiertes Root und Root-relativer Pfad |
| `FileRoot`, `FileEntry` | Root-Richtlinie und beobachtete Metadaten/Version; Metadaten gewähren keine Berechtigung |
| `FileDocument` | Begrenzter UTF-8-Inhalt, BOM und für geprüfte Speichervorgänge verwendete Version |
| `FileArchiveCapabilities` | Beobachtete Node-Formate, unterstützte Ausgabemodi und Einschränkungen |
| `FileTransfer` | Dauerhafte Phase, Fortschritt, Veröffentlichungsnachweis, Fehler und Bereinigungszustand |

`FILE_ARCHIVE_FORMATS` listet Protokollformate auf; dies sagt nicht aus, dass sie auf einem Node
installiert sind. `fileNameError` und `fileStructureError` unterstützen die beratende UI-Validierung;
der Node setzt Namens-, Struktur- und Autorisierungsprüfungen unabhängig davon durch.

## Design-Referenzen und Erweiterungspunkte {#design-references-and-extension-points}

Das Interaktionsmodell vergleicht repräsentative Dateimanager über Desktop-, Terminal- und Browser-Umgebungen hinweg; es erhebt keinen Anspruch darauf, jeden Dateimanager vollständig aufzulisten.

| Referenz | Angewandtes Prinzip |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) und [Übertragungswarteschlange](https://winscp.net/eng/docs/ui_queue) | Unabhängige Bereiche, explizite Angabe von Quelle und Ziel, Fortschrittsanzeige im Hintergrund |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Zwei-Panel-Operationen und Server-zu-Server-Vorgänge |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Produktive Tastaturnavigation und integrierte Bearbeitung |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tabs, schnelle Navigation und schrittweise Detailanzeige |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Klare Trennung von Quelle und Ziel sowie unabhängige Ansichten |
| [File Browser](https://github.com/filebrowser/filebrowser) und [Filestash](https://www.filestash.app/sftp-client.html) | Ein Browser-Arbeitsbereich, der Navigation, Übertragung und Bearbeitung vereint |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Sichtbare Remote-Identität während der Bearbeitung |

Prism stellt Tabs mit individuellen Schließen-Steuerelementen, Tabellen-Viewports, Bestätigungsdialoge, das Theme sowie das Anwendungslayout bereit. MUI liefert Tabellen, Menüs, Breadcrumbs, responsive Dialoge und barrierefreie Steuerelemente. CodeMirror stellt die bei Bedarf nachgeladene (Lazy-Loaded) Code-Bearbeitungs-Engine bereit, statt eines zweiten Rich-Text-Editors. Um den Arbeitsbereich hinzuzufügen, muss kein gemeinsam genutztes Titan-/Prism-Paket neu gebaut werden.

Zukünftige Erweiterungen sind bewusst vom v1-Vertrag getrennt: direkte authentifizierte Binärübertragung, persistenter Abgleich von Browser-Uploads, Verzeichnisvergleich/-synchronisation, rekursive indexierte Suche, konfigurierbare Papierkorb-Aufbewahrungsfristen und Kontingente, umfangreichere Vorschau-Codecs sowie optionale, pro Root delegierte Agent-Berechtigungen. Der Agent-Zugriff muss eine explizite Einschränkung menschlicher Befugnisse sein und kein Admin-Token, das an ein Provider-SDK übergeben wird. Siehe [Agent-Architektur](./agents.md) und [Zugriff](./access.md).

Aktive Archiv-Snapshots und Wiederherstellungsaufgaben blockieren die Backend-Übergabe, bis sie abgeschlossen sind. Beim Herunterfahren des Daemons werden deren Subprozesse abgebrochen und sauber beendet, bevor der private Staging-Speicher geschlossen wird.
