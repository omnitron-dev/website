---
id: "de/omnitron/files"
slug: "/de/docs/omnitron/files"
title: "Datei-Arbeitsbereich"
description: "Navigieren, bearbeiten und übertragen Sie Dateien über Omnitron-Knoten hinweg über denselben auditierten Console- und CLI-Vertrag."
locale: "de"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Datei-Arbeitsbereich {#file-workspace}

Öffnen Sie **Dateien** in der Console. Die Bereiche **A** und **B** öffnen sich beide auf dem lokalen Daemon. Jeder Bereich kann Tabs für lokale und entfernte Speicherorte enthalten. Das Öffnen von **Dateien** kontaktiert kein entferntes Dateisystem. Auf einem Knoten muss ein kompatibler Omnitron-Daemon laufen. Verwenden Sie nach einem Knoten-Upgrade oder einer Richtlinienänderung die Schaltfläche **Aktualisieren** des Bereichs, um die verfügbaren Roots und die Verzeichnisauflistung neu zu laden. Verbindungs- und Berechtigungsfehler bleiben bis zu einem erfolgreichen erneuten Versuch sichtbar; ein nicht verfügbarer Knoten wird nicht als leeres Dateisystem behandelt. Dateioperationen nutzen das authentifizierte Netron-Mesh; es sind weder ein SFTP-Server noch im Browser gespeicherte SSH-Anmeldeinformationen erforderlich.

**Lokal bedeutet den Daemon-Host.** Hochladen und Herunterladen beziehen sich auf den Computer, auf dem Ihr Browser läuft. Die Auswahl eines Projekts schränkt die Dateisystemberechtigungen nicht ein: Dies ist ein Administrator-Arbeitsbereich.

## Mit einem Speicherort beginnen {#start-with-a-location}

1. Um lokal zu arbeiten, navigieren Sie direkt in einem der beiden Bereiche. Um einen anderen Speicherort zu öffnen, drücken Sie in diesem Bereich auf **+** und wählen Sie einen Knoten aus. Um zwei Verzeichnisse auf demselben Knoten zu vergleichen, wählen Sie diesen Knoten erneut aus. Die Escape-Taste bricht den Vorgang ab, ohne einen Tab zu öffnen oder das entfernte Dateisystem zu lesen.
2. Ein Knoten, der einen einzelnen Dateibereich exportiert, öffnet diesen direkt. Das standardmäßige **Dateisystem** ist `/` auf dem Daemon-Host, im Rahmen seiner Betriebssystemberechtigungen. Wenn ein Knoten mehrere Bereiche exportiert, wählen Sie einen aus; schreibgeschützte Bereiche sind gekennzeichnet. Der Tab behält seinen Knoten, seinen Bereich und seinen Verzeichnisverlauf bei. Um den Knoten oder Bereich zu wechseln, öffnen Sie einen weiteren Tab. Wenn der Zugriff auf einen Bereich widerrufen wird, meldet der Tab dies und wechselt nicht zu einem anderen Bereich.
3. Öffnen Sie ein Verzeichnis über seinen Namen, die Eingabetaste oder Pfeil nach rechts. Jede Nicht-Root-Auflistung enthält **..**; die Eingabetaste darauf oder Pfeil nach links kehrt zum übergeordneten Verzeichnis zurück. Die übergeordnete Zeile bleibt auch in leeren oder gefilterten Verzeichnissen verfügbar und ist niemals ein Auswahl- oder Änderungsziel. Verwenden Sie Pfad-Breadcrumbs, Zurück/Vorwärts, Übergeordnet oder den Pfad-Editor zur Navigation. Jeder Bereich unterstützt acht unabhängig navigierbare Tabs.
4. Wählen Sie Einträge mit Kontrollkästchen oder der Leertaste aus; Umschalt+Klick wählt einen Bereich aus. Die kompakte Navigationssymbolleiste hält die Kopierrichtung als **A → B** oder **B → A** sichtbar und bietet benannte Symbolaktionen für „Neuer Ordner“, „Hochladen“ und Bereichsfokus. „Kopieren“ überprüft Quelle und Ziel exakt, bevor ein Daemon-Job gestartet wird.
5. Öffnen Sie **Übertragungen** für Phase, Datei-/Byte-Fortschritt, den aktuellen Pfad, Fehler sowie Pausieren/Fortsetzen/Abbrechen. Für ein ausgewähltes Verzeichnis bietet der Kopierdialog außerdem „Archivieren“ und „Packen & Wiederherstellen“. Die Warteschlange unterscheidet zwischen Quell-Snapshot, Kodierung, Übertragung kodierter Bytes, Wiederherstellung und Veröffentlichung; übertragene Bytes allein bedeuten nicht, dass das Ziel bereit ist.

Bei schmalen Fenstern zeigt der A/B-Umschalter jeweils einen Bereich an, ohne den anderen Bereich zu verwerfen. Bei breiteren Fenstern ziehen Sie die Trennlinie oder fokussieren Sie sie und drücken Sie Pfeil nach links/rechts, um die Breiten anzupassen. Listen scrollen innerhalb des Bereichs. Verzeichnisseiten enthalten bis zu 200 Einträge; **Nächste 200 Einträge laden** erweitert die aktuelle Liste. Filterung und Sortierung gelten für geladene Einträge; Verzeichnisse werden zuerst sortiert. Versteckte Einträge sind über das Bereichsmenü verfügbar.

| Tastenkürzel (bei Fokus innerhalb eines Bereichs) | Aktion |
| --- | --- |
| Tab / Umschalt+Tab | Zwischen Dateibereichen wechseln, nach dem Betreten per Tastatur oder Zeigegerät |
| Escape | Zwischen Liste und Bereichswerkzeugen wechseln; Tab in den Werkzeugen folgt den normalen Steuerelementen |
| F6 / Umschalt+F6 | Den Bereich in Richtung der nächsten/vorherigen Console-Region verlassen |
| Eingabetaste / Leertaste | Fokussierten Eintrag öffnen / auswählen |
| Pfeil nach links / rechts | Übergeordnetes Verzeichnis / fokussiertes Verzeichnis öffnen |
| Pfeil nach oben / unten | Zeilenfokus bewegen |
| Alt+Links / Alt+Rechts / Alt+Oben | Zurück / vorwärts / übergeordnet |
| Strg/Command+L | Den Root-relativen Pfad bearbeiten |
| F2 / F4 / F5 | Umbenennen / bearbeiten / Kopieren in den anderen Bereich prüfen |
| Entf | Verschieben ausgewählter Einträge in den Papierkorb prüfen |

Der Tastatureinstieg über die Seitenleiste landet auf demselben Listen-Fokusziel wie der Einstieg per Zeigegerät. Das Klicken in ein Feld oder eine Auswahl behält das native Eingabeverhalten bei; Dialoge und der Editor verwalten ihre Tasten selbst. Der aktive Cursor wird nur in seinem zugehörigen Bereich angezeigt, unabhängig von ausgewählten Dateien. Gedrückthalten von Navigationstasten wiederholt die Zeilenbewegung.

Die Bereichsmenüs bieten außerdem „Neue Datei“, „Neuer Ordner“, „Hochladen“, „Herunterladen“ und „Aus dem Papierkorb wiederherstellen“. Symlinks werden angezeigt, aber nicht verfolgt; navigieren Sie zum tatsächlichen Zielpfad. Spezialdateien, Sockets und Geräte werden nicht als regulärer Inhalt geöffnet.

## Bearbeiten, ohne Änderungen anderer Schreibprozesse zu verlieren {#edit-without-losing-another-writers-change}

Der Editor wird bei Bedarf geladen und unterstützt UTF-8-Dateien bis zu 1 MiB, acht Puffer, Suchen/Ersetzen, Rückgängigmachen, Zeilennummern sowie JSON-/JavaScript-/TypeScript-Hervorhebung. Strg/Command+S speichert einen geänderten beschreibbaren Puffer. Änderungen an Theme, Zeilenumbruch, Sprachbezeichnung und Schreibschutz erhalten die CodeMirror-Instanz, den Cursor und den Rückgängig-Verlauf. Der Editor fokussiert das aktive Dokument, zeigt Zeile/Spalte sowie Auswahllänge an und bietet eine Umbruch-Steuerung für lange Zeilen. F6 wechselt innerhalb des Dialogs zyklisch zwischen Tabs, Werkzeugen und Dokument; Escape kann den Editor minimieren, ohne Puffer zu verwerfen. Puffer bleiben im Arbeitsspeicher, wenn der Editor minimiert wird oder Sie zu einem anderen Console-Bereich navigieren; beim Verlassen der Seite wird vor ungespeicherten Puffern gewarnt. Sie werden bei der Abmeldung gelöscht und nicht im Browser-Speicher abgelegt.

Zum Speichern ist die beim Lesen zurückgegebene Version erforderlich. Eine veraltete Version wird abgelehnt, wobei der Puffer intakt bleibt. **Kopie speichern** erstellt einen anderen Dateinamen, ohne zu überschreiben. **Neu laden** erfordert eine Bestätigung, bevor der aktuelle Puffer ersetzt wird. Das Schließen eines ungespeicherten Puffers erfordert eine Bestätigung. Das Umbenennen einer Datei oder ihres übergeordneten Verzeichnisses innerhalb des Arbeitsbereichs aktualisiert offene Pufferorte, ohne ungespeicherten Text zu verlieren; eine bereits veraltete Version bleibt veraltet. UTF-8-BOM und einheitliche LF-/CRLF-/CR-Zeilenenden bleiben erhalten. Gemischte Zeilenenden werden schreibgeschützt in der Vorschau angezeigt. Binärdaten und größere Dateien verwenden stattdessen Übertragungen/Download.

Eine bereitgestellte reguläre Datei wird vor der atomaren Veröffentlichung synchronisiert. Bestehende Textdateien behalten Eigentümer/Gruppe und grundlegende Berechtigungsbits bei. ACLs, erweiterte Attribute, Sparse-Layout und Hardlink-Beziehungen bleiben beim Ersetzen oder Kopieren von Text nicht erhalten. Versionsprüfungen serialisieren Omnitron-Schreibvorgänge; sie sind kein Betriebssystem-Compare-and-Swap gegenüber unbeteiligten Prozessen. Vermeiden Sie das gleichzeitige Bearbeiten einer Datei über ein anderes privilegiertes Programm.

## Zugriff pro Knoten konfigurieren {#configure-access-per-node}

Der standardmäßige `/`-Export hebt den Daemon nicht auf Root-Rechte an. Nicht lesbare Verzeichnisse und Dateien geben Berechtigungsfehler zurück. Konfigurieren Sie jeden Knoten unabhängig in `~/.omnitron/config.json`, starten Sie ihn über Ihren regulären kontrollierten Rollout neu und überprüfen Sie **Dateien → Knoten → Root**. Fügen Sie das Feld `files` in das bestehende JSON-Objekt ein; behalten Sie dessen Rollen-, Authentifizierungs- und Transporteinstellungen bei. Dies ist eine Daemon-Konfiguration, kein `daemon`-Block in der `omnitron.config.ts` eines Projekts.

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
| `files` weggelassen oder `files: { enabled: true }` | Administratorzugriff auf das `/`-Dateisystem-Root |
| `files.roots: [...]` | Standard durch explizite Exporte ersetzen, bis zu 32 Roots |
| `readOnly: true` auf einem Root | Bearbeiten, Hochladen, Kopierziel, Umbenennen, Papierkorb und Wiederherstellung verweigern |
| `files.roots: []` oder `files.enabled: false` | Keine Verzeichnisse exportieren |

Root-IDs sind stabile API-Bezeichner; Labels dienen der Darstellung. Pfade müssen absolut sein. Root-relative Anfragepfade lehnen Pfad-Traversal, reservierte Staging-Namen, Steuerzeichen und Symlink-Komponenten ab. Roots sind für die Lebensdauer des Daemons an ihren kanonischen Pfad und ihre Dateisystemidentität gebunden. Das Ändern eines gebundenen Verzeichnisses erfordert eine Konfigurationsprüfung und einen Neustart. Diese Prüfungen beschränken API-Clients; sie bilden keine Betriebssystem-Sandbox gegen einen privilegierten lokalen Prozess, der eine Verzeichnisersetzung im Wettlauf durchführt. Verwenden Sie Betriebssystem-Identitäten/Mount-Isolation für feindliche lokale Workloads.

Strukturelle Sicherheit wird auf jedem Knoten unabhängig von der Console durchgesetzt. Das exportierte Root sowie feste kritische Host-Verzeichnisse (einschließlich `/etc`, `/usr`, `/var`, macOS `/System` und `/Users` sowie deren strukturelle Aliase/Unterverzeichnisse) können nicht umbenannt oder in den Papierkorb verschoben werden. Fügen Sie `protectedPaths` zu einem Root für anwendungsspezifische Einträge hinzu und verwenden Sie dabei Root-relative Pfade. Ein geschützter Eintrag und seine übergeordneten Pfade können nicht verschoben werden; gewöhnliche untergeordnete Einträge bleiben entsprechend den bestehenden Root-Berechtigungen durchsuchbar, bearbeitbar und umbenennbar. Dies ist ein struktureller Schutz, keine pauschale Schreibsperre für das Dateisystem und keine Betriebssystem-Sandbox. Benutzerdefinierte Pfade ergänzen die festen Schutzmaßnahmen.

Das Umbenennen ändert einen Namen innerhalb desselben übergeordneten Verzeichnisses. Sowohl die UI als auch der Knoten lehnen leere oder reservierte Namen, Schrägstriche, Steuerzeichen und Namen mit mehr als 255 UTF-8-Bytes ab. Das Formular validiert vor dem Absenden; direkte API-/CLI-Anfragen durchlaufen dieselben Knotenprüfungen. `protectedPaths`, das mit Roots zurückgegeben wird, ist eine hinweisende UI-Projektion, keine Autorisierung. Ältere Knoten benötigen ein Backend-Update, um die neue Richtlinie durchzusetzen.

Temporäre Schreibvorgänge und wiederherstellbarer Papierkorb liegen in einem privaten Verzeichnis `.omnitron-files` im übergeordneten Verzeichnis des Elements auf dem Zieldateisystem. Das Verzeichnis muss dem Daemon-Benutzer gehören und den Modus 0700 haben. Es ist in Auflistungen ausgeblendet und kann nicht über die API adressiert werden. Dies ermöglicht einen `/`-Export ohne Schreibberechtigung auf `/` zu erfordern und vermeidet Probleme beim atomaren Umbenennen über Dateisystemgrenzen hinweg.

## Übertragungsprotokoll und Wiederherstellung {#transfer-protocol-and-recovery}

`OmnitronFiles` ist der benutzerorientierte Service, der von Console und CLI gemeinsam genutzt wird. Jede öffentliche Methode erfordert `admin`; sensible Aufrufe validieren die aktuelle Benutzersitzung unabhängig von einer zwischengespeicherten Transportautorisierung erneut. Lesezugriffe auf Inhalte und Schreibabsichten werden auditiert. Schlägt die erforderliche Persistierung der Absicht fehl, wird der Vorgang sicher blockiert (Fail-Closed). Dateiinhalte und Chunk-Payloads werden nicht in Audit-Details geschrieben.

`OmnitronFileNode` ist der authentifizierte Mesh-Endpunkt. Er erfordert eine signierte `service_role`-Identität mit einem `mesh:`-Subject und stellt `invoke` (die typisierte v1-Dateianfrage-Union, niemals beliebige RPC-Namen oder Shell-Befehle) sowie `confirmArchiveRetirement` (eine reine Slave-Empfängerbenachrichtigung zur Verifizierung ausgemusterter Übertragungsarchive nach bestätigter Release-Promotion durch den Controller) bereit. Der Control-Plane-Peer versieht die Akteur-Identität mit einem Namespace; Upload-Quittungen und der Papierkorb gehören diesem Akteur. Der Master löst registrierte Node-IDs über den bestehenden `SlaveConnector` auf. Menschliche Browser-Anmeldedaten können diesen Mesh-Endpunkt nicht aufrufen. Der Fleet-TCP-Transport überträgt die verifizierte Peer-Identität in denselben Aufrufkontext, der von Service-Guards und Audit verwendet wird; bei fehlender Identität schlägt der Aufruf sicher fehl (Fail-Closed).

Die Upload-Zulassung verwendet einen vom Aufrufer generierten Idempotenzschlüssel, der vor der Remote-Begin-Anfrage persistiert wird, damit eine verlorene Antwort keine weitere Sitzung anlegt. Ein Kopiervorgang erstellt zunächst ein begrenztes Manifest und überträgt dann jeweils einen verifizierten Block nach dem anderen. Der empfangende Node synchronisiert die Bytes, bevor er seine dauerhafte Bestätigung fortschreibt. Doppelte Frames werden nur akzeptiert, wenn ihre bereits bestätigten Inhalte übereinstimmen. SHA-256 schützt jeden Block; das Commit zeichnet den vollständigen Ziel-Hash auf. Die Veröffentlichung regulärer Dateien nutzt einen nicht-überschreibenden Link aus dem privaten Staging, sodass unvollständige Dateien nicht unter ihrem endgültigen Namen sichtbar sind. Eine verlorene Commit-Antwort wird mit der aufgezeichneten Ziel-Inode und der Quittung abgeglichen, statt blind als neuer Kopiervorgang wiederholt zu werden.

Gewöhnliche Dateiübertragungen verwenden serielle 256-KiB-Base64-Frames über bestehendes Netron-RPC (`capacity = 1`) und bieten begrenzten Speicherverbrauch sowie explizite Backpressure bei etwa einem Drittel Encoding-Overhead. Zugelassene lokale Übertragungen unveränderlicher Archive handeln Base64-Frames bis zu 2 MiB aus (im Pipelining mit bis zu `min(6, floor(4 MiB / limit))` laufenden RPCs bei geordneter dauerhafter Ausmusterung) sowie eine empfängerseitige Wiederverwendung von TAR-Elementen rein anhand des Digests bis zu 8 MiB (`reuseArchiveChunk`). Node-übergreifende Bytes laufen derzeit über den koordinierenden Daemon, nicht über den Browser. Direkte binäre Peer-Streams bleiben zukünftige Protokolloptimierungen und sind keine aktuellen Zusicherungen.

Der Koordinator persistiert Manifeste und Fortschritt im bestehenden Daemon-State-Store. Neu gestartete Jobs erhalten den Status **unterbrochen** und erfordern ein explizites Fortsetzen. Neue Jobs persistieren ihre ursprüngliche Anfrage, sodass ein explizites Fortsetzen eine unterbrochene Planung erneut versuchen kann. Ältere Jobs ohne diese Anfrage erfordern einen neuen Kopiervorgang. Ein bereits gespeicherter Archivplan verwendet stets seinen zugelassenen unveränderlichen Snapshot wieder, statt geänderte Quelldateien stillschweigend neu zu erfassen. Ein Pausieren greift am nächsten Checkpoint; der laufende Block kann noch abgeschlossen werden. Die aktuelle Berechtigung wird während der Planung und zwischen den Übertragungsblöcken erneut geprüft. Ein Abbruch entfernt unvollständiges Staging, sofern dessen Ergebnis bekannt ist; bereits veröffentlichte Dateien werden niemals zurückgerollt. Ein mehrdeutiges Commit muss vor dem Abbruch abgeglichen werden.

Im gewöhnlichen Modus **Dateien** werden vorhandene Zieldateien niemals überschrieben, und vorhandene Verzeichnisse können zusätzliche kopierte Einträge aufnehmen. Das Kopieren ist ein dateiweiser Vorgang und kein transaktionaler Baum-Snapshot: Änderungen an einer Quelle lassen die Versionsprüfung der jeweiligen Datei fehlschlagen, während zuvor abgeschlossene Dateien erhalten bleiben. Wenn sich ein Quellverzeichnis nach der Erstellung des Manifests ändert, wird das Manifest dadurch nicht zu einem Live-Spiegel.

| Grenzwert | Aktueller Wert |
| --- | --- |
| Texteditor | 1 MiB UTF-8, 8 Browser-Puffer |
| Verzeichnis | 10.000 Einträge; 200 pro Seite |
| Kopiermanifest | 200 ausgewählte Quellen, 10.000 Einträge, 32 Pfadkomponenten |
| Datei- / Kopier-Payload | 100 GiB |
| Gleichzeitige Koordinator-Jobs | 4 |
| Archivvorbereitung / -wiederherstellung pro Node | 2 / 2 |
| Gleichzeitige Node-Anfragen / unvollendete Schreibvorgänge | 32 / 32 |
| Aufbewahrte Jobs | 100; abgeschlossene/abgebrochene Jobs mit bestätigter Bereinigung schaffen Platz (ausstehende Quittungen für Verzeichnisübertragungen bleiben bei der Verdrängung erhalten) |
| Upload-/Papierkorb-Quittungen pro Node | jeweils 1.000; unvollendete Schreibvorgänge und nicht wiederhergestellter Papierkorb laufen niemals automatisch ab |
| Portabler Browser-Download | 32 MiB; nutzen Sie für größere Dateien die CLI |

Der Koordinator bestätigt abschließende Quittungen erst, nachdem er seinen nächsten Cursor persistiert hat; dies gibt Quittungskapazität frei, ohne veröffentlichte Dateien zu löschen. Browser- und CLI-Uploads bestätigen nach Erhalt eines erfolgreichen Commits. Unbestätigte abgeschlossene/abgebrochene Quittungen können nach 30 Tagen zurückgewonnen werden, wenn das Journal voll ist. Quittungen für wiederhergestellte Papierkorbeinträge können zurückgewonnen werden, wenn das Limit erreicht ist. Wird das Limit ohne zurückgewinnbare Datensätze erreicht, schlägt der Vorgang explizit fehl; Dateien werden nicht stillschweigend bereinigt. Die Wiederherstellung gleicht ein Verschieben ab, das erfolgreich war, bevor die Journal-Bestätigung fehlschlug, indem die ursprüngliche Dateisystem-Identität verwendet wird; ein unzusammenhängendes Ziel bleibt ein Konflikt. Der Papierkorb belegt Speicherplatz, bis Einträge wiederhergestellt oder außerhalb des Workspace durch einen Administrator behandelt werden. Eine endgültige Löschung sowie konfigurierbare Speicherplatzkontingente sind noch nicht implementiert. Verwenden Sie den Workspace nicht als Backup-System.

Der Fortschritt von Browser-Uploads und -Downloads gehört zu der jeweiligen Seite; das Verlassen oder Schließen der Seite kann diese Vorgänge unterbrechen, und das Aushängen (Unmounten) des Workspace (einschließlich nach einem Entzug des Zugriffs) schließt die Übertragungszulassung synchron, sodass ausstehende Promises keine Folgeaufrufe absetzen. Beim Verschieben mehrerer Elemente in den Papierkorb wird der exakte Teilfortschritt gemeldet (`Moved to trash: X of Y confirmed... Z not attempted`), falls ein Eintrag mitten im Stapel fehlschlägt. Browser-Downloads lesen und verifizieren den ersten Chunk selbst bei leeren Dateien (0 Byte) mit strikten EOF- und Größengrenzen. Übertragungen von Node zu Node liegen in der Verantwortung des Daemons. Wenn bei einem Browser-Upload die Veröffentlichungsantwort verloren geht, prüfen Sie die angezeigte Quittung, bevor Sie es erneut versuchen. Gehen Sie nicht davon aus, dass ein Netzwerkfehler bedeutet, dass keine Datei veröffentlicht wurde.

## Verzeichnis über ein Archiv kopieren {#copy-a-directory-through-an-archive}

Wählen Sie genau ein Verzeichnis aus, bestimmen Sie das Ziel im anderen Panel und öffnen Sie „Kopieren“.
Der Ausgabemodus wird explizit festgelegt:

| Modus | Ergebnis |
| --- | --- |
| **Dateien** | Gewöhnliches rekursives Kopieren; jede Datei wird einzeln veröffentlicht |
| **Archiv** | Eine neue Archivdatei am Zielort, ohne Entpacken |
| **Packen & wiederherstellen** | Ein Quellarchiv wird übertragen und verifiziert und anschließend in einem neuen Zielordner wiederhergestellt |

Die Formatauswahl erscheint nach einer Capability-Prüfung auf den ausgewählten Nodes. Unterstützte Adapter umfassen TAR, gzip-/bzip2-/xz-/Zstandard-TAR, ZIP und 7-Zip, sofern die erforderlichen Codecs ihre Prüfung bestehen. Die Archivverfügbarkeit wird auf der Quelle geprüft; eine Wiederherstellung erfordert zudem den Decoder auf dem Ziel. Die aktuelle Zielprüfung setzt ein funktionierendes lokales Encoder/Decoder-Paar voraus; reine Decoder-Installationen werden nicht angeboten. 7-Zip erzeugt derzeit nur Archivdateien. Formate werden niemals aus Dateierweiterungen abgeleitet oder allein deshalb als verfügbar angezeigt, weil eine ausführbare Datei existiert. Der gewählte Archivdateiname muss mit der Erweiterung des Formats enden; ein wiederhergestellter Ordner verwendet einen einfachen, validierten Namen. Capabilities zeigen ihren Beobachtungszeitpunkt an und können nach der Nichtverfügbarkeit eines Nodes erneut geprüft werden; das gewöhnliche Kopieren bleibt verfügbar.

Die Quelle erstellt einen privaten Snapshot mit einem begrenzten Manifest, verifiziert jede Datei und prüft den Verzeichnisbaum vor der Kodierung erneut. Es werden nur reguläre Dateien und Verzeichnisse akzeptiert: keine Symlinks, Gerätedateien, exportierten Roots oder geschützten Struktur-Bäume. Die Grenzwerte liegen bei 10.000 Einträgen, 32 Pfadkomponenten sowie jeweils 100 GiB für Quell- und kodierte Bytes. Der Speicher des Quell-Snapshots und die kodierten Daten belegen Speicherplatz bis zum Abschluss oder Abbruch. Ein Pausieren stoppt die Koordinatorarbeit an Checkpoints; bereits zugelassene Snapshot-/Wiederherstellungsarbeiten auf einem Node können noch abgeschlossen werden. Aktive native Archiv-Tasks blockieren zudem einen Backend-Handoff; ein Shutdown bricht sie ab und lässt sie auslaufen, bevor das zugehörige Journal freigegeben wird. Ein Abbruch fordert die Bereinigung an und bewahrt eine ungeklärte Veröffentlichung zur expliziten Wiederherstellung auf.

Archivdateien verwenden die reguläre Quittung für die atomare Dateiveröffentlichung. Wiederhergestellte Verzeichnisse nutzen eine exklusive Zielreservierung sowie aufgezeichnete Dateisystem-Identitäten: Vorhandene Einträge werden niemals ersetzt, und der Ordner kann sichtbar werden, während seine verifizierten Inhalte veröffentlicht werden. Dies ist **keine** atomare Baum-Umbenennung. Bestätigte Mesh-Verzeichnis-Uploads in `~/.omnitron/releases/<release>` (wenn `OMNITRON_RELEASES_DIR` nicht gesetzt ist) zeichnen außerdem private physische Veröffentlichungsquittungen (`files:release-ack:<uploadId>`) auf, sodass der Controller später untätige Slaves über `OmnitronFileNode.confirmArchiveRetirement` benachrichtigen kann, um abgelöste Release-Archive nach bestätigter Promotion sicher freizugeben. Die Warteschlange markiert eine unvollständige Veröffentlichung; ein Fortsetzen gleicht dieselbe Quittung ab, anstatt einen weiteren Kopiervorgang zu starten. Verbraucher müssen auf **abgeschlossen** warten, bevor sie diesen Ordner verwenden. Archiv-Werkzeuge geben ausschließlich Bytes aus; sie wählen keine Dateisystempfade und entpacken keine Archiveinträge in öffentliche Verzeichnisse. Das zugelassene Manifest bestimmt Pfade, Längen und Hashes. Wiederhergestellte Dateien behalten die grundlegenden Berechtigungsbits des Manifests. Die portable Archivkodierung bewahrt Ausführungs-, Gruppen- und World-Bits, während sie Leserechte für den Eigentümer bei Dateien sowie Lese-, Schreib- und Suchrechte für den Eigentümer bei Verzeichnissen sicherstellt; Eigentümerschaft, ACLs und erweiterte Attribute werden nicht übertragen.

Wenn ein Kopiervorgang oder Abbruch abgeschlossen ist, aber das Entfernen des Quell-Snapshots oder die Bereinigung der Zielquittung nicht bestätigt werden kann, bleibt das Ergebnis abgeschlossen/abgebrochen mit dem Status **Bereinigung ausstehend**. **Bereinigung wiederholen** (CLI `files resume`) wiederholt ausschließlich diese Bereinigung. Die Übertragung wird nicht wiederholt und das Ziel nicht überschrieben. Solche Jobs werden aufbewahrt, bis die Bereinigung bestätigt ist.

## CLI {#cli}

`omnitron files` nutzt denselben Service. Alle Befehle unterstützen den globalen `--json`-Modus. Die lokale CLI besitzt die vertrauenswürdige lokale Socket-Identität; sie erbt nicht das Browser-Konto, sodass ihre Übertragungs- und Papierkorb-Eigentümerschaft getrennt ist.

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

`files list --after <name> --revision <version>` fordert die nächste Verzeichnisseite an. `files save <path> --from <local-file> --version <version>` führt ein geprüftes Speichern aus; `--version new` erstellt ohne Ersetzen. Ein erfolgreiches `omnitron --json files save` gibt die Dateimetadaten mit ihrer neuen Revision zurück. Verwenden Sie diese Revision für die nächste geprüfte Bearbeitung. `files rename <path> --to <root-relative-path> --version <version>` und `files trash <path> --version <version>` erfordern eine explizit beobachtete Version; das Umbenennungsziel muss dasselbe übergeordnete Verzeichnis beibehalten. Nutzen Sie `files trash-list --root <id>` und `files restore <trash-id> --node <id>` zur Wiederherstellung. `files mkdir <path> --root <id>` erstellt ein Verzeichnis.

`files upload <path> --from <local-file> --root <id>` streamt verifizierte Chunks. `files download <path> --to <new-local-file> --root <id>` legt die Datei lokal im Staging ab und verweigert ein Überschreiben. Nach einem mehrdeutigen Upload prüfen bzw. gleichen `files upload-status <id>`, `files upload-finish <id>` und `files upload-abort <id>` die zugehörige Quittung auf dem ausgewählten `--node` ab. Ein Abschluss (Finish) kann keine unvollständigen Daten veröffentlichen; ein Abbruch (Abort) kann keine ungeklärte Commit-Quittung verwerfen.

## Typisierte API-Clients {#typed-api-clients}

Derselbe authentifizierte Dienst ist über `IOmnitronFilesService` aus
`@omnitron-dev/omnitron/dto/services` verfügbar. Beziehen Sie dessen `OmnitronFiles`-Proxy über Ihre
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

Der zurückgegebene Job ist ein Annahmeergebnis und kein Abschlussbeleg. Lesen Sie `transfers`
aus und verwenden Sie `controlTransfer` zum Pausieren, Fortsetzen oder Abbrechen. Warten Sie auf **completed** und
prüfen Sie `cleanupPending` gesondert; `bytes === totalBytes` bestätigt weder
die Wiederherstellung noch die Veröffentlichung. Capabilities können sich nach der Beobachtung ändern, sodass Annahme
und Ausführung das ausgewählte Format erneut validieren.

| Contract | Bedeutung |
| --- | --- |
| `FileLocation` | Registrierter Node, exportierter Root und Root-relativer Pfad |
| `FileRoot`, `FileEntry` | Root-Richtlinie sowie beobachtete Metadaten/Version; Metadaten gewähren keine Autorisierung |
| `FileDocument` | Begrenzter UTF-8-Inhalt, BOM und Version für geprüfte Speichervorgänge |
| `FileArchiveCapabilities` | Beobachtete Node-Formate, unterstützte Ausgabemodi und Einschränkungen |
| `FileTransfer` | Dauerhafte Phase, Fortschritt, Veröffentlichungsnachweis, Fehler und Bereinigungsstatus |

`FILE_ARCHIVE_FORMATS` listet Protokollformate auf; dies bedeutet nicht, dass sie auf einem
Node installiert sind. `fileNameError` und `fileStructureError` unterstützen eine hinweisende UI-Validierung;
der Node erzwingt Namens-, Struktur- und Autorisierungsprüfungen unabhängig davon.

## Designreferenzen und Erweiterungspunkte {#design-references-and-extension-points}

Das Interaktionsmodell vergleicht repräsentative Dateimanager über Desktop-, Terminal- und Browser-Umgebungen hinweg; es erhebt keinen Anspruch auf eine vollständige Aufzählung aller Dateimanager.

| Referenz | Angewendetes Prinzip |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) und [Transferwarteschlange](https://winscp.net/eng/docs/ui_queue) | Unabhängige Bereiche, explizite Angabe von Quelle/Ziel, Fortschrittsanzeige im Hintergrund |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Zwei-Fenster-Operationen und Server-zu-Server-Vorgänge |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Produktive Tastaturnavigation und integrierte Bearbeitung |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tabs, schnelle Navigation und progressive Detailanzeige |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Klare Unterscheidung zwischen Quelle/Ziel und unabhängige Ansichten |
| [File Browser](https://github.com/filebrowser/filebrowser) und [Filestash](https://www.filestash.app/sftp-client.html) | Ein Browser-Workspace, der Navigation, Übertragung und Bearbeitung kombiniert |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Sichtbare Remote-Identität während der Bearbeitung |

Prism stellt Tabs mit eigenen Schließen-Schaltflächen, Tabellen-Viewports, Bestätigungsdialoge, Theme und Anwendungslayout bereit. MUI liefert Tabellen, Menüs, Breadcrumbs, responsive Dialoge und barrierefreie Steuerelemente. CodeMirror stellt die bei Bedarf nachgeladene (lazy-loaded) Code-Editing-Engine bereit, statt einen zweiten Rich-Text-Editor zu verwenden. Für das Hinzufügen des Workspaces wird kein gemeinsames Titan/Prism-Paket neu gebaut.

Zukünftige Erweiterungen sind bewusst vom v1-Contract getrennt: direkte authentifizierte Binärübertragung, persistenter Abgleich von Browser-Uploads, Verzeichnisvergleich/-synchronisation, rekursive indizierte Suche, konfigurierbare Papierkorb-Aufbewahrung/Kontingente, umfangreichere Vorschau-Codecs sowie optionale delegierte Agent-Berechtigungen pro Root. Der Agent-Zugriff muss eine explizite Einschränkung menschlicher Befugnisse sein und kein Admin-Token, das an ein Provider-SDK übergeben wird. Siehe [Agent-Architektur](./agents.md) und [Zugriff](./access.md).

Aktive Archiv-Snapshots und Wiederherstellungsaufgaben blockieren das Backend-Handoff, bis sie abgeschlossen sind. Beim Herunterfahren des Daemons werden deren Subprozesse abgebrochen und geleert, bevor der private Staging-Store geschlossen wird.
