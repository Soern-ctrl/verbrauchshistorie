# Verbrauchshistorie

Dashboard-Karte für Home Assistant (HACS, Kategorie **Dashboard**): Verbrauch pro **Woche / Monat / Jahr** mit **Trend zum Vorjahr** – für Heizöl, Strom und alles Ähnliche.

* **Heizöl** (nur Füllstand): Verbrauch = Abnahme des Füllstands, Nachfüllen wird ignoriert.
* **Strom** (nur aktuelle Leistung in W): Verbrauch = Leistung über die Zeit integriert (kWh).
* **Strom-Zähler** (kWh, `total_increasing`): Verbrauch = Differenz.

## Installation

1. HACS → ⋮ → *Benutzerdefinierte Repositories* → dieses Repo, Kategorie **Dashboard**.
2. Installieren, Browser-Cache neu laden.
3. Dashboard bearbeiten → Karte hinzufügen → **Verbrauchshistorie** → Entität wählen.

## YAML

```yaml
type: custom:verbrauchshistorie-card
entity: sensor.oilfox_on0425748721_filllevelquantity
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
  - entity: sensor.oilfox_on0425748721_filllevelquantity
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

| Option | Standard | Beschreibung |
|---|---|---|
| `entity` | – | Sensor (Pflicht) |
| `mode` | `power` | `level`, `power`, `energy` |
| `name` | – | Beschriftung des Chips |
| `title` | – | Titel über der Karte |
| `unit` | L / kWh | Anzeigeeinheit |
| `decimals` | 0 | Nachkommastellen |
| `min_drop` | 0 | nur `level`: Abnahmen kleiner als dieser Wert zählen nicht (Rauschen) |
| `history_years` | 3 | Wie viele Jahre Statistik geladen werden |
| `default_period` | `month` | `day`, `week`, `month`, `year` |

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
        state: "{{ states('sensor.oilfox_on0425748721_filllevelquantity') }}"
```

Statistiken entstehen erst ab dem Zeitpunkt, ab dem die `state_class` gesetzt ist – ein Vorjahrestrend erscheint also erst nach einem Jahr.
