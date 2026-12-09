# Active Cooling

Servicetest voor beide grillekleppen op de BMW G21 M340i met iDrive 7. Voeg in MGU Store bij Settings → Add source de bron `RVO-Engineering/Active-Cooling` toe en kies Branch `main`.

Test alleen met de auto stil, in P, met parkeerrem aan, contact aan en motor uit. Bevestig Open houden door binnen tien seconden opnieuw op de knop te drukken. De app controleert via de DME dat snelheid en motortoerental nul zijn. De app herhaalt de openingsopdracht zolang het scherm actief blijft en stilstand bevestigd is. Kies OEM om te stoppen en de regeling terug te geven. Bij het verlaten van het scherm of het wegvallen van de stilstandscontrole probeert de app ook de regeling terug te geven. Een bevestiging van de DME is een bevestiging van de opdracht. Observeer de kleppen om de werkelijke stand te controleren. Automatische teruggave bij uitval van iDrive of de verbinding is niet geverifieerd.

De app valt onder GPL-3.0. De meegeleverde MGU App Kit heeft een eigen MIT-licentie in de vendor-map.
