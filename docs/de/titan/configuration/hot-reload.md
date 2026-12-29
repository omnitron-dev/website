---
sidebar_position: 4
id: "de/titan/configuration/hot-reload"
slug: "/de/docs/titan/configuration/hot-reload"
title: "Hot Reload der Konfiguration"
description: "Konfiguration ohne Neustart ändern – wann, wie und welche Fallstricke es gibt."
locale: "de"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "8a4281f5c13d0d60"
---

# Hot Reload der Konfiguration {#configuration-hot-reload}

Der `ConfigWatcherService` überwacht Dateiquellen auf Änderungen. Bei einer
Änderung löst er `ConfigService.reload()` aus, wodurch **alle** Quellen neu
geladen, optional erneut gegen das Schema validiert und Abonnenten benachrichtigt
werden, die über `ConfigService.onChange()` registriert sind.

Das Modell ist bewusst einfach gehalten, und es lohnt sich, seine Struktur zu
kennen, bevor Sie darauf aufbauen:

- Das Abonnement erfolgt über den Callback `onChange(listener)` – Neuladevorgänge
  von `ConfigService` benachrichtigen `onChange()` und emittieren **kein**
  `ApplicationEvent.ConfigChanged` auf dem Anwendungs-Bus
  (`ApplicationEvent.ConfigChanged` wird nur von `app.configure()` /
  `app.setConfig()` emittiert).
- Der Watcher verwendet `fs.watch` von Node; es gibt **keine** Optionen für
  Polling oder Debouncing.
- Eine Dateiänderung lädt und validiert die **gesamte** Konfiguration neu und
  löst **ein** einzelnes Event aus – es gibt kein Diffing auf Ebene einzelner
  Schlüssel.

Der Rest dieser Seite geht auf jeden dieser Punkte im Detail ein, mit
Quellcode-Referenzen in
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.43/packages/titan/src/modules/config).

## Wann Hot Reload das richtige Werkzeug ist {#when-hot-reload-is-the-right-tool}

Es erspart einen Neustartzyklus. Nützlich für:

- **Feature-Flags.** Eine Funktion ohne erneutes Deployment umschalten.
- **Rate-Limit-Schwellenwerte.** Während eines Vorfalls verschärfen oder lockern.
- **Log-Level.** Auf `debug` hochsetzen, um ein Problem im Live-Betrieb zu untersuchen.
- **Cache-TTLs.** Anpassen, ohne den Cache zu invalidieren.

Es ist das **falsche** Werkzeug für:

- **Datenbank-Verbindungszeichenfolgen.** Ein aktiver Connection Pool kann nicht
  ausgetauscht werden, ohne laufende Aufrufe abzubrechen.
- **Service-Identitäten.** Das Umbenennen von `users@1.0.0` im laufenden Betrieb
  unterbricht jeden verbundenen Client.
- **Schemaänderungen.** Das Framework erwartet, dass das Schema zwischen Start
  und Herunterfahren stabil bleibt.

In Fällen, in denen es das „falsche Werkzeug“ ist, starten Sie den Prozess neu.

## Aktivierung {#enabling}

Die Dateiüberwachung ist **Opt-in**. Aktivieren Sie sie mit `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Lassen Sie die Option weg (oder setzen Sie sie auf `false`), um die Überwachung zu
deaktivieren. Bei `onInit` hängt `ConfigService` den Watcher nur dann an, wenn
sowohl `watchForChanges` truthy ist als auch ein Watcher-Service vorhanden ist; der
Change-Handler des Watchers ruft `reload()` auf (die Watcher-Verdrahtung in
`ConfigService.onInit` und `ConfigService.handleConfigChange`). Es werden nur
`file`-Quellen überwacht – `ConfigWatcherService` filtert die Quellenliste auf
`type === 'file'` und ignoriert den Rest (`ConfigWatcherService.watch`).

## Änderungen abonnieren {#subscribing-to-changes}

Registrieren Sie einen Listener mit `ConfigService.onChange()`. Dadurch wird der
Listener zu einem internen `Set` hinzugefügt und eine Abmeldefunktion zurückgegeben,
die ihn wieder entfernt (`ConfigService.onChange`) – rufen Sie diese in `onDestroy`
auf, um Speicherlecks zu vermeiden. `ConfigService` emittiert kein
`ApplicationEvent.ConfigChanged`, daher ist `onChange()` der Abonnementpfad für
Neuladevorgänge von Dateien und Aktualisierungen über `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Der Listener erhält ein `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Was emittiert wird {#what-gets-emitted}

Eine Dateiänderung löst ein vollständiges `reload()` aus, das **ein** Event mit
`path: ''`, `source: 'reload'` sowie `oldValue` / `newValue` mit dem gesamten
vorherigen bzw. neuen Konfigurationsobjekt feuert – es erstellt **keinen** Diff und
emittiert nicht pro untergeordnetem Schlüssel (in `ConfigService.reload`). Ein
programmatisches `config.set(path, value)` ist der andere Emit-Pfad: Es feuert ein
gezieltes Event für diesen `path` mit `source: 'runtime'`, das den alten und neuen
Wert an diesem Pfad enthält (`ConfigService.set`).

Verzweigen Sie daher innerhalb eines `onChange`-Handlers anhand von `event.source`
(oder `event.path === ''`) und lesen Sie die spezifischen Schlüssel, die Sie
benötigen, erneut aus `ConfigService`, anstatt sich auf eine schlüsselbezogene
Payload eines Neuladevorgangs aus einer Datei zu verlassen.

## Validierung beim Neuladen {#validation-on-reload}

`reload()` validiert nur dann erneut, wenn `validateOnStartup` gesetzt und ein
Schema vorhanden ist (`validateOnStartup` in `ConfigService`). In diesem Fall wird
ein Neuladevorgang, der die Validierung nicht besteht, **abgelehnt** – `reload()`
stellt die vorherige Konfiguration wieder her und wirft einen Fehler, sodass die
laufende Anwendung ihre zuletzt als gültig bekannten Werte behält (der
Validierungszweig von `ConfigService.reload`). Der Neuladevorgang wird vom
Change-Handler des Watchers (`handleConfigChange`) ausgelöst, der `reload()`
innerhalb eines `try/catch` mit `await` aufruft und den Fehler protokolliert, anstatt
ihn weiterzuleiten (`ConfigService.handleConfigChange`).

Das bedeutet, dass ein Tippfehler in einer Konfigurationsdatei die laufende Anwendung
nicht zum Absturz bringt. Sie sehen den Fehler in den Logs, korrigieren die Datei,
und die nächste Änderung wird übernommen.

> Hinweis: Wenn `validateOnStartup` **nicht** aktiviert ist, tauscht ein Neuladevorgang
> die neue Konfiguration bedingungslos ein. Aktivieren Sie `validateOnStartup`, wenn
> fehlerhafte Neuladevorgänge abgelehnt werden sollen.

## Atomizität {#atomicity}

`reload()` lädt die *gesamte Konfiguration* neu, führt sie zusammen, führt die
Validierung aus und tauscht das Ergebnis dann atomar aus. Es gibt keinen
Zwischenzustand, in dem die Hälfte der Schlüssel aktualisiert ist und die andere
Hälfte nicht. Nach dem Austausch wird ein einziges `onChange`-Event für die gesamte
Konfiguration ausgelöst.

## Überwachungsmechanismus {#watch-mechanism}

Der Watcher löst den Pfad jeder Dateiquelle auf und öffnet darauf ein `fs.watch` von
Node, wobei bereits überwachte Pfade dedupliziert werden (`ConfigWatcherService.watch`).
Er reagiert auf `fs.watch`-Events, deren `eventType` `'change'` ist, und ruft
`ConfigService` für das Neuladen zurück. Es gibt keine Optionen für Polling-Intervalle
oder Debouncing – das Change-Event löst direkt ein Neuladen aus, sodass eine schnelle
Folge von Schreibvorgängen mehrere Neuladevorgänge anstoßen kann. `unwatch()` schließt
jeden `FSWatcher` und leert das verfolgte Set (`ConfigWatcherService.unwatch`);
`ConfigService` ruft dies sowohl bei `onStop` als auch bei `onDestroy` auf. Auf
Dateisystemen, auf denen `fs.watch` unzuverlässig ist (einige NFS-Mounts), sollten
Sie stattdessen ein Deployment mit Neustart bei Änderung oder eine `remote`-Quelle
bevorzugen.

## Hinweise für Multi-Pod-Setups {#multi-pod-considerations}

Hot Reload ändert die Konfiguration **nur auf dem Pod, auf dem die Datei geändert
wurde**. Für Multi-Pod-Deployments:

- Verwenden Sie ein Konfigurationswerkzeug, das Änderungen an alle Pods ausrollt
  (z. B. K8s ConfigMap + Pod-Neustart), oder kombinieren Sie eine `remote`-Quelle mit
  einem expliziten zeitgesteuerten oder per Webhook ausgelösten Aufruf von
  `config.reload()`.
- Oder starten Sie Pods bei Konfigurationsänderungen neu – dabei verlieren Sie zwar
  den Vorteil von Hot Reload, gewinnen aber Konsistenz über alle Pods hinweg.

Beachten Sie, dass der Quelltyp `remote` genau einmal pro `load()` / `reload()` abruft
(er führt **kein** automatisches Polling durch, und `ConfigWatcherService` ignoriert
Quellen, die keine `file`-Quellen sind).

## Anti-Patterns {#anti-patterns}

- **Den `onChange`-Callback als transaktional behandeln.** Wenn Ihr Handler auf
  halbem Weg fehlschlägt, entsteht ein inkonsistenter Zustand. Gestalten Sie Handler
  idempotent.
- **Einen Pool bei jedem Reload-Event neu starten.** Ein Datei-Neuladevorgang feuert
  ein Event für die gesamte Konfiguration, selbst wenn sich der für Sie relevante
  Schlüssel nicht geändert hat. Vergleichen Sie den gelesenen Wert mit dem aktuellen,
  bevor Sie handeln.
- **Veränderliche Singletons, die die Konfiguration in Hot Paths lesen.** Lesen Sie
  einmal in `onInit` und aktualisieren Sie in `onChange`. Bei jedem Aufruf zu lesen,
  verursacht dauerhaft Lookup-Kosten.
- **Das Abmelden vergessen.** `onChange` gibt einen Disposer zurück; rufen Sie ihn
  in `onDestroy` auf.

→ Zurück zur [Konfigurationsübersicht](./overview.md).
