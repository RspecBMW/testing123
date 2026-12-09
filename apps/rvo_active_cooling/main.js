'use strict';

const mgu = require('./kit/mgu');

const modes = {
    OPEN: { label: 'Open', position: 'Open' },
    CLOSED: { label: 'Dicht', position: 'Dicht' },
    OEM: { label: 'OEM', position: 'Onbekend' },
};

mgu.run({
    start({ ui }) {
        let selection = 'OEM';
        let pending = Promise.resolve();

        function render() {
            const selected = selection;
            const mode = modes[selected];
            return Promise.all([
                ui.text('REQUESTED', 'Gevraagd: ' + mode.label),
                ui.text('SIMULATED', 'Gesimuleerde stand: ' + mode.position),
                ...Object.keys(modes).map((button) => {
                    const label = modes[button].label;
                    return ui.text(button, button === selected ? label + ' (actief)' : label);
                }),
            ]);
        }

        function select(button) {
            selection = button;
            pending = pending.then(render);
            return pending;
        }

        for (const button of Object.keys(modes)) {
            ui.onClick(button, () => select(button));
        }
        ui.onVisible((screen, shown) => {
            if (screen === 'MAIN' && shown) select(selection);
        });
        return select(selection);
    },
});
