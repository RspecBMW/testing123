'use strict';

const mgu = require('./kit/mgu');

const modes = {
    OPEN: { requested: 'Open', simulated: 'Open' },
    CLOSED: { requested: 'Dicht', simulated: 'Dicht' },
    OEM: { requested: 'Automatisch (OEM)', simulated: 'Onbekend' },
};

mgu.run({
    start({ ui }) {
        function showMode(mode) {
            ui.cells('STATUS', 0, {
                Text1stRow: 'Gevraagd: ' + mode.requested,
                Text2ndRow: 'Simulatie: ' + mode.simulated,
            });
        }

        for (const [button, mode] of Object.entries(modes)) {
            ui.onClick(button, () => showMode(mode));
        }

        showMode(modes.OEM);
    },
});
