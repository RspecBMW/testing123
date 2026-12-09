# Active Cooling

Servicetest voor beide grillekleppen op de BMW G21 M340i met iDrive 7. Voeg in MGU Store bij Settings → Add source de bron `RVO-Engineering/Active-Cooling` toe en kies Branch `main`.

Test alleen met de auto stil, in P, met parkeerrem aan, contact aan en motor uit. Bevestig Open-test door binnen tien seconden opnieuw op de knop te drukken. De app controleert via de DME dat snelheid en motortoerental nul zijn. Ze vraagt beide kleppen kort te openen en stuurt daarna de teruggave aan de DME. OEM stuurt die teruggave ook handmatig. Een bevestiging van de DME is een bevestiging van de opdracht. Observeer de kleppen om de werkelijke stand te controleren. Automatische teruggave bij uitval van iDrive of de verbinding is niet geverifieerd.

De app valt onder GPL-3.0. De meegeleverde MGU App Kit heeft een eigen MIT-licentie in de vendor-map.
