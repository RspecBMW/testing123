'use strict';

const mgu = require('./kit/mgu');
const { ReadOnlyDiag } = require('./kit/readonly-diag');

const modes = {
    OPEN: { label: 'Open', position: 'Open' },
    CLOSED: { label: 'Dicht', position: 'Dicht' },
    OEM: { label: 'OEM', position: 'Onbekend' },
};

mgu.run({
    start({ ui, signals, log }) {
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
        let link;
        let testing = false;
        ui.onClick('DME_TEST', async () => {
            if (testing) return;
            testing = true;
            try {
                await ui.text('DME_TEST', 'DME: testen...');
                if (!link || !link.ready) link = await new ReadOnlyDiag(signals, log).init();
                if (!link.ready || !link.available) {
                    await ui.text('DME_TEST', 'DME: diagnose-interface niet beschikbaar');
                    return;
                }
                // ISTA read this identifier successfully in the ENET trace.
                const reply = await link.read(0x12, 0x40C6, 2500);
                if (reply && reply[0] === 0x62 && reply[1] === 0x40 && reply[2] === 0xC6) {
                    await ui.text('DME_TEST', 'DME: uitlezen gelukt');
                } else if (reply && reply[0] === 0x7F && reply[1] === 0x22) {
                    await ui.text('DME_TEST', 'DME: bereikt, uitlezing geweigerd');
                } else {
                    await ui.text('DME_TEST', 'DME: geen geldig antwoord');
                }
            } catch (error) {
                log.warn('DME read test: ' + error);
                await ui.text('DME_TEST', 'DME: test mislukt');
            } finally {
                testing = false;
            }
        });
        ui.onVisible((screen, shown) => {
            if (screen === 'MAIN' && shown) select(selection);
        });
        return select(selection);
    },
});
