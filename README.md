# LifeOS Cards für Home Assistant

Eigene Karten im Nordlicht-Design von LifeOS: Glas-Karten, Minze, Lavendel, Koralle, Bricolage Grotesque und Instrument Sans.

## Installation

Im Home-Assistant-Marketplace über **Über Link hinzufügen** dieses Repository als **Dashboard** hinzufügen und installieren.

## LifeOS Raumkarte

Ein Raum auf einen Blick: Temperatur groß, Luftfeuchte, Lichter als leuchtende Pillen in ihrer echten Farbe, Heizung, Fenster und was gerade läuft.

- Licht **antippen**: an oder aus
- Licht **gedrückt halten**: Farbe und Helligkeit
- Temperatur, Heizung, Fenster oder Medien antippen: Details

```yaml
type: custom:lifeos-room-card
name: Schlafzimmer
icon: mdi:bed-outline
temperature: sensor.schlafzimmer_temperatur
humidity: sensor.schlafzimmer_luftfeuchtigkeit
climate: climate.schlafzimmer
lights:
  - entity: light.schlafzimmer_licht
    name: Deckenlicht
  - entity: light.schlafzimmer_nachtlicht
    name: Nachtlicht
windows:
  - entity: binary_sensor.fenster_schlafzimmer_links
    name: links
  - entity: binary_sensor.fenster_schlafzimmer_rechts
    name: rechts
media: media_player.schlafzimmer
```

Alle Felder außer `name` sind optional.
