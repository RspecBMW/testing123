# Active Cooling

Bedient de bovenste grilleklep op de BMW G21 M340i met iDrive 7. Voeg in MGU Store bij Settings → Add source de bron `rspecbmw/testing123` toe en kies Branch `main`.

De onderste grilleklep blijft onder BMW-regeling. Kies **Hold open** om de openingsopdracht te herhalen zolang iDrive de app laat draaien. Dit werkt ook als je naar een ander scherm gaat. Bij een gemiste bevestiging probeert de app het opnieuw. Kies **Restore BMW control (OEM)** om te stoppen en de regeling terug te geven. Bij een expliciete weigering van de DME probeert de app ook de regeling terug te geven.

Een DME-bevestiging zegt dat de opdracht is geaccepteerd. De app meet de klepstand niet. Werking tijdens het rijden en automatische teruggave bij volledige uitval van iDrive of de verbinding zijn nog niet geverifieerd.

De app valt onder GPL-3.0. De meegeleverde MGU App Kit heeft een eigen MIT-licentie in de vendor-map.
