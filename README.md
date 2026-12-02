# Titan-Katalog

Apps, die Titan über den offiziellen Umbrel-Katalog hinaus anbietet oder für Titan anpasst. Titan lädt diesen Katalog ab Version 0.4 regelmäßig nach. Eine App hier ersetzt die gleichnamige App aus dem Umbrel-Katalog, und ihre Updates erscheinen im App Store ohne Systemupdate.

## Murmur auf Deutsch

`murmur/` ist Murmur von Umbrel mit deutscher Oberfläche. Der Quellcode von Murmur bleibt unverändert: Beim Bau wird eine Übersetzungsschicht (`murmur-de/translate.ts`) in die Seiten eingehängt, die Murmurs englische Oberflächentexte durch die deutschen aus `murmur-de/de.json` ersetzt. Was Nutzer und Agenten schreiben, bleibt unverändert. Texte ohne Übersetzung erscheinen auf Englisch.

Der Workflow `Murmur auf Deutsch` prüft täglich, welche Murmur-Version der Umbrel-Katalog ausliefert. Bei einer neuen Version oder geänderten Übersetzungen baut er das Image `ghcr.io/ra5on/murmur-de`, trägt es mit seiner Prüfsumme in `murmur/` ein und listet in der Zusammenfassung des Laufs die Texte, die noch keine Übersetzung haben (`murmur-de/missing.json`). Die übrigen Dateien der App (Hermes, Speicherorte, Passwörter) kommen unverändert aus dem Umbrel-Katalog, deshalb übernimmt eine bestehende Murmur-Installation die deutsche Fassung mit ihren Agenten, Chats und Einstellungen.

Übersetzungen ergänzen: Einträge in `murmur-de/de.json` hinzufügen (`exact` für feste Texte, `patterns` für Texte mit Platzhaltern `{0}`), Stil und Begriffe nach `murmur-de/glossary.md`. Texte, die bewusst englisch bleiben, etwa Anweisungen an das Sprachmodell, stehen in `murmur-de/untranslated.json`.

## Lizenzen

Murmur steht unter der MIT-Lizenz von Umbrel (https://github.com/getumbrel/murmur). Das Image enthält Murmurs Lizenzdateien unverändert. Die Übersetzung und die Werkzeuge in diesem Repository stehen ebenfalls unter der MIT-Lizenz.
