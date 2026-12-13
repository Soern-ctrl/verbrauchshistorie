<p align="center"><img src="images/icon.png" width="128" alt="Verbrauchshistorie"></p>

# Verbrauchshistorie

Dashboard-Karte mit Begleit-Integration für Home Assistant (HACS, Kategorie **Integration**): Verbrauch pro **Woche / Monat / Jahr** mit **Trend zum Vorjahr** – für Heizöl, Strom und alles Ähnliche.

* **Heizöl** (nur Füllstand): Verbrauch = Abnahme des Füllstands, Nachfüllen wird ignoriert.
* **Strom** (nur aktuelle Leistung in W): Verbrauch = Leistung über die Zeit integriert (kWh).
* **Strom-Zähler** (kWh, `total_increasing`): Verbrauch = Differenz.

## Installation

1. HACS → ⋮ → *Benutzerdefinierte Repositories* → dieses Repo, Kategorie **Integration**.
2. Installieren, Home Assistant neu starten.
3. Einstellungen → Geräte & Dienste → *Integration hinzufügen* → **Verbrauchshistorie** (ein Klick, keine Einstellungen).
4. Browser-Cache neu laden. Die Karte wird von der Integration automatisch geladen – eine Dashboard-Ressource ist **nicht** nötig.
5. Dashboard bearbeiten → Karte hinzufügen → **Verbrauchshistorie** → Entität wählen.

> Bereits als „Dashboard“-Repository installiert? Dort entfernen und die Ressource löschen, sonst wird die Karte doppelt geladen.

## YAML

```yaml
type: custom:verbrauchshistorie-card
entity: sensor.oilfox_filllevelquantity
mode: level          # level | power | energy
name: Heizöl         # Chip oben rechts
```

```yaml
type: custom:verbrauchshistorie-card
entity: sensor.og_power
mode: power
name: Strom
decimals: 0
```

## Mehrere Entitäten in einer Karte (Umschalter)

Mit `entities` erscheint oben eine Chip-Leiste zum Umschalten, jede Entität hat ihren eigenen Modus und ihre Einheit:

```yaml
type: custom:verbrauchshistorie-card
default_period: month
entities:
  - entity: sensor.og_power
    mode: power
    name: Strom
  - entity: sensor.oilfox_filllevelquantity
    mode: level
    name: Heizöl
  - entity: sensor.gaszaehler
    mode: energy
    name: Gas
    unit: m³
  - entity: sensor.wasserzaehler
    mode: energy
    name: Wasser
    unit: m³
```

Im Karten-Editor kannst du Entitäten über „+ Entität hinzufügen“ ergänzen. Die Optionen unten gelten pro Eintrag
(`entity`, `mode`, `name`, `unit`, `decimals`, `min_drop`); `title`, `history_years` und `default_period` gelten für die ganze Karte.

## Live-Werte (aktueller Bezug, Zählerstand)

Über dem Verlauf zeigt die Karte Kacheln mit den aktuellen Werten, sie aktualisieren sich live:

* `mode: power` → **Aktuell** (die Leistung, z. B. 127 W) und optional **Zählerstand**, wenn du `meter_entity` angibst.
* `mode: energy` → **Zählerstand** und optional **Aktuell**, wenn du `power_entity` angibst.
* `mode: level` → **Füllstand**.

Hinter der Kachel „Aktuell“ (und „Füllstand“) läuft als Grafik der Verlauf der letzten 24 Stunden. Ein Klick auf eine Kachel öffnet das Fenster der Entität (Verlauf, Einstellungen). Zählerstände bekommen keine Grafik, weil sie nur steigen.

Hast du keinen Zähler-Sensor, legst du ihn aus der Leistung an: Einstellungen → Geräte & Dienste → Helfer → *Integral* (Riemann-Summe) mit dem Leistungs-Sensor als Quelle, Einheit *kWh*. Er zählt ab dem Anlegen mit, ein echter Zählerstand vom Stromzähler ist das nicht.

## Preise & Kosten

Der Button **Preis anlegen** (danach „Preise (n)“) öffnet ein Popup mit den angelegten Preisen und einem Formular zum Hinzufügen. Mit ✎ lässt sich ein Eintrag bearbeiten, mit ✕ löschen. Sobald Preise existieren, steht unter jedem Verbrauchswert der Betrag in €.

* **Strom / Gas / Wasser** (`power`, `energy`): Preis in ct pro Einheit mit Gültigkeitszeitraum, z. B. `30 ct/kWh` von 1.1.2020 bis 31.12.2026 und `32 ct/kWh` ab 1.1.2027 (ohne „Gültig bis“ gilt der Preis bis zum nächsten Eintrag).
  * **Grundgebühr (optional):** Zu jedem Strompreis lässt sich eine Grundgebühr in € pro Monat oder pro Jahr eintragen. Sie gilt im selben Zeitraum wie der Preis und wird **tageweise** (Monatsbetrag ÷ Tage des Monats, Jahresbetrag ÷ Tage des Jahres) auf die Kosten umgelegt, ab der ersten Messung bis heute. Die Kosten in Tag, Woche, Monat und Jahr enthalten sie damit. Ein späterer Eintrag ohne Grundgebühr beendet sie. Das Feld gibt es für alle Modi, auch für Füllstände (z. B. Tankmiete oder Grundpreis bei Flüssiggas): Dort gilt die Grundgebühr ab der Tankung bis zur nächsten und muss bei jeder neuen Tankung mit eingetragen werden (sie wird vom letzten Eintrag vorausgefüllt).
* **Heizöl, Flüssiggas** (`level`): Preis pro **Tankung**. Der Preis wird mit dem Restbestand im Tank zum gewichteten Durchschnitt gemischt (Beispiel: 500 L Rest zu 1,00 € + 500 L neu zu 1,20 € → 1,10 €/L). Die Menge kann leer bleiben – sie wird aus dem Anstieg des Füllstands erkannt, erkannte Befüllungen werden im Popup zum Übernehmen angeboten. Teilbefüllungen sind damit kein Problem.
* Vor dem ersten Eintrag gilt dessen Preis (Strom: auch rückwirkend, Heizöl: vor der ersten Tankung als Schätzung). Lücken zwischen zwei Zeiträumen bleiben ohne Preis und damit ohne Kosten.
* Die Preise werden von der Integration **zentral je Entität** gespeichert (`.storage/verbrauchshistorie.prices`) und gelten für alle Benutzer und Geräte. Früher lokal (pro Benutzer) gespeicherte Preise werden beim ersten Öffnen automatisch übernommen. Ohne eingerichtete Integration fällt die Karte auf Benutzerdaten zurück (nur pro Benutzer, mit Hinweis im Popup). Die Währung lässt sich mit `currency: EUR` ändern.

| Option | Standard | Beschreibung |
|---|---|---|
| `entity` | – | Sensor (Pflicht) |
| `mode` | `power` | `level`, `power`, `energy` |
| `name` | – | Beschriftung des Chips |
| `title` | – | Titel über der Karte |
| `unit` | L / kWh | Anzeigeeinheit |
| `decimals` | 0 | Nachkommastellen |
| `meter_entity` | – | Zähler-Sensor (kWh), wird als Kachel „Zählerstand“ angezeigt (bei `mode: power`) |
| `power_entity` | – | Leistungs-Sensor (W), wird als Kachel „Aktuell“ angezeigt (bei `mode: energy`) |
| `min_drop` | 0 | nur `level`: Abnahmen kleiner als dieser Wert zählen nicht (Rauschen) |
| `billing_month` | 1 | Beginn des Abrechnungsjahres für die Hochrechnung |
| `tank_size` | – | nur `level`: Tankgröße für Prozentanzeige/Reichweite |
| `tank_reserve` | 0 | nur `level`: nicht nutzbare Restmenge im Tank (z. B. 609 bei 5500 L Tankgröße). Reichweite, Tank-% und Nachbestell-Hinweis rechnen nur mit dem nutzbaren Inhalt |
| `reorder_days` | 45 | nur `level`: Nachbestell-Hinweis bei kleinerer Reichweite |
| `anomaly_factor` | 1.5 | Schwelle für „Ungewöhnlicher Verbrauch“ (Sensor) |
| `sensors` | true | `false`: keine Sensoren für diese Entität |
| `temperature_entity` | – | Außentemperatur-Sensor für die Detailansicht (Klick auf eine Zeile) |
| `heating_limit` | 15 | Heizgrenze in °C für die Heizgradtage |
| `best_advance` | false | Empfohlenen Abschlag in der Hochrechnung anzeigen (und Sensor anlegen) |
| `advance_buffer` | 0 | Puffer in % auf den empfohlenen Abschlag |
| `history_years` | 3 | Wie viele Jahre Statistik geladen werden |
| `default_period` | `month` | `day`, `week`, `month`, `year` |

## Hochrechnung & Abschlag (Strom, Gas, Wasser)

In der Monats- und Jahresansicht zeigt die Karte eine **Hochrechnung bis zum Ende des Abrechnungsjahres** (Verbrauch und Kosten inkl. Grundgebühr). Gibt es Daten aus dem Vorjahr, wird dessen Verlauf für den Rest des Jahres übernommen und mit dem bisherigen Trend gewichtet (Winter/Sommer werden berücksichtigt), sonst wird linear aus dem bisherigen Durchschnitt hochgerechnet.

Trägst du im Preis-Popup bei einem Eintrag deinen **Abschlag pro Monat** ein, vergleicht die Karte Abschlag × 12 mit den hochgerechneten Kosten und zeigt **Nachzahlung** oder **Guthaben**.

* `billing_month: 1` – Monat, in dem dein Abrechnungsjahr beginnt (1–12, Standard Januar).

### Bester Abschlag (optional, z. B. für Gemeinschaftskonten)

Mit `best_advance: true` zeigt die Hochrechnung zusätzlich den **empfohlenen Abschlag pro Monat**: die hochgerechneten Jahreskosten ÷ 12, aufgerundet auf volle Euro. Ist ein Abschlag hinterlegt, steht darunter, wie viel mehr oder weniger nötig ist.

```yaml
best_advance: true
advance_buffer: 5      # optional: Sicherheitspuffer in % (Standard 0)
```

**Heizöl (`mode: level`):** Hier gibt es keinen Abschlag, stattdessen die **empfohlene monatliche Rücklage**: Verbrauch der letzten 12 Monate (bei weniger Daten hochgerechnet) × letzter Preis aus den Tankungen (plus Grundgebühr) ÷ 12. Dafür muss mindestens ein Preis (Tankung) angelegt sein. Sensor: „Empfohlene Rücklage“.

Zusätzlich entsteht ein Sensor „Empfohlener Abschlag“ (Attribute `current_advance`, `difference`). Beides lässt sich auch unter „Konfigurieren“ der Integration einstellen. Werte, die du dort einträgst, bleiben erhalten, auch wenn die Karte die Option nicht enthält.

## Heizöl-Reichweite

Bei `mode: level` zeigt die Karte, **wie viele Tage der Tank noch reicht** und bis wann (Schätzung nach dem Verbrauch des Vorjahres bzw. der letzten Wochen).

* `tank_size: 2400` – Tankgröße (gesamt), zeigt zusätzlich den Füllstand in %.
* `tank_reserve: 400` – nicht nutzbare Restmenge am Tankboden. Sie wird vom Füllstand und von der Tankgröße abgezogen, die Reichweite endet damit bei „nutzbar leer“.
* `reorder_days: 45` – Hinweis „Bald nachbestellen“, wenn die Reichweite darunter fällt.

## Sensoren & Benachrichtigungen (ab 0.3.0)

**Entitäten hinzufügen:** Einstellungen → Geräte & Dienste → Verbrauchshistorie → **Konfigurieren** → „Entität hinzufügen / ändern“ (Entität, Art, optional Tankgröße, `power_entity`, Abrechnungsmonat …). Dort lassen sich Entitäten auch wieder entfernen. Entitäten, die in einer Karte stehen, werden zusätzlich automatisch ergänzt.

Für jede so erfasste Entität legt die Integration Sensoren an (je Quelle ein Gerät „Verbrauchshistorie …“). Die Werte werden alle 30 Minuten aus den Langzeitstatistiken berechnet und stehen damit auch **ohne geöffnetes Dashboard** für Automationen bereit.

| Quelle | Sensor | Inhalt |
|---|---|---|
| Heizöl (`level`) | Reichweite | Tage bis der Tank leer ist |
| | Reicht bis | Datum (Device-Class `date`) |
| | Tankfüllung | in % (nur mit `tank_size`) |
| | Nachbestellen | **an**, wenn die Reichweite unter `reorder_days` liegt (Standard 45) |
| Strom/Gas/Wasser | Hochrechnung Verbrauch / Kosten | bis zum Ende des Abrechnungsjahres |
| | Nachzahlung/Guthaben | Hochrechnung minus Abschlag × 12 (positiv = Nachzahlung, negativ = Guthaben) |
| | Grundlast | nächtlicher Standby-Verbrauch in W (Median der Nacht-Minima, 0–5 Uhr, der letzten 14 Tage); als Attribute `yearly_kwh` und `yearly_cost` |
| | Ungewöhnlicher Verbrauch | **an**, wenn der Verbrauch heute bisher mehr als das 1,5-fache des Üblichen (Median der letzten 28 Tage zur gleichen Tageszeit) beträgt |

Die Grundlast gibt es bei `mode: power` oder bei `mode: energy` mit `power_entity`. Voraussetzung sind wie bei der Karte Langzeitstatistiken (`state_class`).

Zusätzliche Optionen pro Eintrag: `anomaly_factor` (Standard 1.5), `sensors: false` (keine Sensoren anlegen bzw. entfernen).
Hinweis: Die Statistiken werden stündlich fortgeschrieben, die Sensoren hinken daher bis zu einer Stunde hinterher. Die Auffälligkeitsprüfung beginnt ab ca. 4 Uhr morgens.

Beispiele für Benachrichtigungen (Heizöl nachbestellen, ungewöhnlicher Verbrauch) stehen in `examples/automations.yaml`.

## Vergleich mit Temperaturen (Detailansicht)

Ein Klick auf eine Zeile (Tag, Woche, Monat oder Jahr) klappt eine **Detailansicht** auf: Verbrauch gegenüber dem gleichen Zeitraum des Vorjahres, dazu (mit Temperatur-Sensor) Ø Temperatur, **Heizgradtage**, Verbrauch je Heizgradtag (temperaturbereinigt) und ein Diagramm der Temperaturverläufe damals und heute. So siehst du, ob ein Mehrverbrauch einfach am kälteren Wetter lag.

```yaml
temperature_entity: sensor.aussentemperatur   # Außentemperatur, braucht state_class: measurement
heating_limit: 15                              # Heizgrenze in °C (Standard 15)
```

`temperature_entity` lässt sich pro Eintrag oder für die ganze Karte setzen. Ohne Sensor zeigt die Detailansicht nur den Verbrauchsvergleich.

## Datenquelle / wichtig

Die Karte liest die **Langzeitstatistiken** des Recorders. Dafür braucht die Entität eine `state_class`
(`measurement` für Füllstand/Leistung, `total_increasing` für Zähler). Fehlt sie, zeigt die Karte nur die
letzten Tage aus dem Recorder-Verlauf (mit Hinweis). Lösung per Template-Sensor:

```yaml
template:
  - sensor:
      - name: Heizöl Füllstand
        unit_of_measurement: L
        state_class: measurement
        state: "{{ states('sensor.oilfox_filllevelquantity') }}"
```

Statistiken entstehen erst ab dem Zeitpunkt, ab dem die `state_class` gesetzt ist – ein Vorjahrestrend erscheint also erst nach einem Jahr.
