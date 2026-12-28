---
sidebar_position: 4
id: "de/titan/configuration/hot-reload"
slug: "/de/docs/titan/configuration/hot-reload"
title: "Hot Reload der Konfiguration"
description: "Konfiguration ohne Neustart ändern – wann, wie und welche Fallstricke es gibt."
locale: "de"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "3d55795078fd0cd0"
---

# Hot Reload der Konfiguration {#configuration-hot-reload}

Der `ConfigWatcherService` überwacht Dateiquellen auf Änderungen. Bei einer Änderung löst er `ConfigService.reload()` aus, was **alle** Quellen neu lädt, optional erneut gegen das Schema validiert und alle über `ConfigService.onChange()` registrierten Abonnenten benachrichtigt.

Das Modell ist bewusst einfach gehalten, und es lohnt sich, seine Funktionsweise zu kennen, bevor Sie darauf aufbauen:

- Die Registrierung erfolgt über den Callback `onChange(listener)` – es gibt **kein** `config:changed`-Event auf dem Application Bus.
- Der Watcher verwendet `fs.watch` von Node; es gibt **keine** Polling- oder Debounce-Optionen.
- Eine Dateiänderung lädt und validiert die **gesamte** Konfiguration neu und löst **ein** Event aus – es findet kein Diffing auf Ebene einzelner Schlüssel statt.

Der restliche Teil dieser Seite geht auf jeden dieser Punkte im Detail ein, mit Quellcode-Verweisen auf [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.42/packages/titan/src/modules/config).

## Wann Hot Reload das richtige Werkzeug ist {#when-hot-reload-is-the-right-tool}

Es erspart einen Neustartzyklus. Nützlich für:

- **Feature Flags.** Ein Feature ohne erneutes Deployment umschalten.
- **Rate-Limit-Schwellenwerte.** Während eines Vorfalls verschärfen oder lockern.
- **Log-Level.** Auf `debug` hochsetzen, um ein Problem im laufenden Betrieb zu untersuchen.
- **Cache-TTLs.** Ohne Invalidierung anpassen.

Es ist das **falsche** Werkzeug für:

- **Datenbank-Verbindungsstrings.** Ein aktiver Connection-Pool lässt sich nicht austauschen, ohne laufende Aufrufe abzubrechen.
- **Service-Identitäten.** Das Umbenennen von `users@1.0.0` im laufenden Betrieb unterbricht jeden verbundenen Client.
- **Schema-Änderungen.** Das Framework erwartet, dass das Schema zwischen Start und Herunterfahren stabil bleibt.

Starten Sie in den Fällen für das „falsche Werkzeug“ den Prozess neu.

## Aktivierung {#enabling}

Die Dateiüberwachung ist **Opt-in**. Aktivieren Sie sie mit `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Lassen Sie die Option weg (oder setzen Sie sie auf `false`), um die Überwachung zu deaktivieren. Bei `onInit` bindet `ConfigService` den Watcher nur dann ein, wenn sowohl `watchForChanges` truthy ist als auch ein Watcher-Service vorhanden ist; der Änderungs-Handler des Watchers ruft dann `reload()` auf (die Watcher-Verdrahtung in `ConfigService.initialize` und `ConfigService.handleConfigChange`). Es werden nur `file`-Quellen überwacht – `ConfigWatcherService` filtert die Quellenliste auf `type === 'file'` und ignoriert den Rest (`ConfigWatcherService.watch`).

## Änderungen abonnieren {#subscribing-to-changes}

Registrieren Sie einen Listener mit `ConfigService.onChange()`. Dieser fügt den Listener zu einem internen `Set` hinzu und gibt eine Unsubscribe-Funktion zurück, die ihn wieder entfernt (`ConfigService.onChange`) – rufen Sie diese in `onDestroy` auf, um Speicherlecks zu vermeiden. Es gibt **kein** `config:changed`-Event auf dem Application Bus; der Callback ist der einzige Abonnementweg.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

Eine Dateiänderung löst ein vollständiges `reload()` aus, was **ein** Event mit `path: ''`, `source: 'reload'` sowie `oldValue` / `newValue` mit dem gesamten vorherigen bzw. neuen Konfigurationsobjekt abfeuert – es erfolgt **kein** Diffing und kein Emittieren pro Einzelschlüssel (in `ConfigService.reload`). Ein programmatisches `config.set(path, value)` ist der andere Emissionspfad: Es löst ein gezieltes Event für diesen `path` mit `source: 'runtime'` aus, das den alten und neuen Wert an diesem Pfad enthält (`ConfigService.set`).

Verzweigen Sie daher innerhalb eines `onChange`-Handlers anhand von `event.source` (oder `event.path === ''`) und lesen Sie die spezifischen Schlüssel, die Sie benötigen, erneut aus `ConfigService`, anstatt sich bei einem Datei-Reload auf eine Payload pro Schlüssel zu verlassen.

## Validierung beim Reload {#validation-on-reload}

`reload()` validiert nur dann erneut, wenn `validateOnStartup` gesetzt und ein Schema vorhanden ist (`validateOnStartup` in `ConfigService`). In diesem Fall wird ein Reload, der bei der Validierung fehlschlägt, **abgelehnt** – `reload()` stellt die vorherige Konfiguration wieder her und wirft einen Fehler, sodass die laufende Anwendung ihre letzten bekanntermaßen gültigen Werte behält (der Validierungszweig von `ConfigService.reload`). Der Reload wird vom Änderungs-Handler des Watchers (`handleConfigChange`) ausgelöst, der `reload()` innerhalb eines `try/catch` mit `await` aufruft und den Fehler protokolliert, anstatt ihn weiterzuleiten (`ConfigService.handleConfigChange`).

Das bedeutet, dass ein Tippfehler in einer Konfigurationsdatei die laufende Anwendung nicht zum Absturz bringt. Sie sehen den Fehler in den Logs, korrigieren die Datei, und die nächste Änderung wird übernommen.

> Hinweis: Wenn `validateOnStartup` **nicht** aktiviert ist, tauscht ein Reload die neue Konfiguration bedingungslos ein. Aktivieren Sie `validateOnStartup`, wenn fehlerhafte Reloads abgelehnt werden sollen.

## Atomarität {#atomicity}

`reload()` lädt die *gesamte Konfiguration* neu, führt sie zusammen, führt die Validierung aus und tauscht das Ergebnis anschließend atomar aus. Es gibt keinen Zwischenzustand, in dem die Hälfte der Schlüssel aktualisiert ist und die andere Hälfte nicht. Nach dem Austausch wird ein einzelnes `onChange`-Event für die gesamte Konfiguration ausgelöst.

## Überwachungsmechanismus {#watch-mechanism}

Der Watcher löst den Pfad jeder Dateiquelle auf und öffnet darauf ein Node-`fs.watch`, wobei bereits überwachte Pfade dedupliziert werden (`ConfigWatcherService.watch`). Er reagiert auf `fs.watch`-Events mit `eventType` gleich `'change'` und ruft `ConfigService` zum Neuladen auf. Es gibt keine Optionen für Polling-Intervalle oder Debounce – das Change-Event löst direkt einen Reload aus, sodass eine schnelle Folge von Schreibvorgängen mehrere Reloads auslösen kann. `unwatch()` schließt jeden `FSWatcher` und leert das verfolgte Set (`ConfigWatcherService.unwatch`); `ConfigService` ruft es sowohl bei `onStop` als auch bei `onDestroy` auf. Auf Dateisystemen, auf denen `fs.watch` unzuverlässig ist (einige NFS-Mounts), sollten Sie stattdessen ein Deployment mit Neustart bei Änderungen oder eine `remote`-Quelle bevorzugen.

## Hinweise zu Multi-Pod-Setups {#multi-pod-considerations}

Hot Reload ändert die Konfiguration **nur auf dem Pod, auf dem die Datei geändert wurde**. Für Multi-Pod-Deployments:

- Verwenden Sie ein Konfigurationstool, das Änderungen an alle Pods verteilt (z. B. K8s ConfigMap + Pod-Neustart oder eine Remote-Quelle, die pollt).
- Oder starten Sie Pods bei Konfigurationsänderungen neu – dabei entfällt zwar der Vorteil des Hot Reloads, Sie erhalten jedoch podübergreifende Konsistenz.

Der Quelltyp `remote` (experimentell) ist für das Verteilen an alle Pods ausgelegt; er fragt einen zentralen Server per Polling ab.

## Anti-Patterns {#anti-patterns}

- **Den `onChange`-Callback als transaktional behandeln.** Wenn Ihr Handler auf halbem Weg fehlschlägt, entsteht ein inkonsistenter Zustand. Gestalten Sie Handler idempotent.
- **Einen Pool bei jedem Reload-Event neu starten.** Ein Datei-Reload löst ein Event für die gesamte Konfiguration aus, selbst wenn sich der für Sie relevante Schlüssel nicht geändert hat. Vergleichen Sie den gelesenen Wert mit dem aktuellen Wert, bevor Sie handeln.
- **Veränderliche Singletons, die Konfiguration in Hot Paths lesen.** Lesen Sie einmal bei `onInit` und aktualisieren Sie innerhalb von `onChange`. Ein Lesen bei jedem Aufruf verursacht dauerhaft Lookup-Kosten.
- **Das Abbestellen vergessen.** `onChange` gibt eine Disposer-Funktion zurück; rufen Sie diese in `onDestroy` auf.

→ Zurück zur [Konfigurationsübersicht](./overview.md).
