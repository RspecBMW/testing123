'use strict';

const mgu = require('./kit/mgu');
const { Diag, replyTo, hex } = require('./kit/diag');

const DME = 0x12;
const FLAPS = [0x13, 0x14];
const REFRESH_MS = 1000;
const REQUEST_TIMEOUT_MS = 1200;

mgu.run({
    start({ ui, signals, log }) {
        let link;
        let busy = false;
        let cancelled = false;
        let endHold;
        let holding = false;

        const status = (message) => ui.text('STATUS', message);

        async function request(service, params) {
            if (!link || !link.p) link = await new Diag(signals, log).init();
            if (!link.available) throw new Error('Diagnoseverbinding niet beschikbaar');
            return link.physical(DME, service, params, REQUEST_TIMEOUT_MS,
                service === 0x01 ? (reply) => reply[0] === 0x41 && reply[1] === params[0]
                    : replyTo(service, params),
                { hardTimeoutMs: REQUEST_TIMEOUT_MS, callTimeoutMs: REQUEST_TIMEOUT_MS, maxRetries: 0 });
        }

        async function stationary() {
            const rpm = await request(0x01, [0x0C]);
            const speed = await request(0x01, [0x0D]);
            return rpm && rpm[0] === 0x41 && rpm[1] === 0x0C && rpm[2] === 0 && rpm[3] === 0
                && speed && speed[0] === 0x41 && speed[1] === 0x0D && speed[2] === 0;
        }

        async function control(flap, params) {
            const response = await request(0x2F, [0x60, flap].concat(params));
            if (response && response[0] === 0x6F && response[1] === 0x60
                && response[2] === flap && response[3] === params[0]) return;
            if (response && response[0] === 0x7F && response[1] === 0x2F) {
                throw new Error('Opdracht geweigerd (0x' + hex(response[2]) + ')');
            }
            throw new Error('geen bevestiging');
        }

        async function release() {
            let success = true;
            for (const flap of FLAPS) {
                try {
                    await control(flap, [0x00]);
                } catch (error) {
                    success = false;
                    log.warn('OEM return: ' + error);
                }
            }
            return success;
        }

        function cancel() {
            cancelled = true;
            if (endHold) endHold();
        }

        ui.onClick('OPEN', async () => {
            if (busy) return;
            busy = true;
            cancelled = false;
            let attempted = false;
            let message = 'Open houden gestopt';
            try {
                if (!await stationary()) {
                    message = 'Test geblokkeerd: motor uit en stilstand vereist';
                } else if (!cancelled) {
                    while (!cancelled) {
                        attempted = true;
                        for (const flap of FLAPS) {
                            if (cancelled) break;
                            try {
                                await control(flap, [0x03, 0x00, 0x64]);
                            } catch (error) {
                                const phase = holding ? 'Herhalen' : 'Start';
                                throw new Error(phase + ' 0x60' + hex(flap) + ': ' + error.message);
                            }
                        }
                        if (cancelled) break;
                        if (!holding) {
                            holding = true;
                            status('Open houden: opdracht bevestigd').catch(error => log.warn(String(error)));
                        }
                        await new Promise((resolve) => {
                            const timer = setTimeout(() => endHold(), REFRESH_MS);
                            endHold = () => { clearTimeout(timer); endHold = null; resolve(); };
                        });
                        if (!cancelled && !await stationary()) {
                            message = 'Gestopt: stilstand of motorstatus ongeldig';
                            break;
                        }
                    }
                }
            } catch (error) {
                log.warn('Open test: ' + error);
                message = error.message;
            } finally {
                if (attempted) {
                    message += await release() ? ' / OEM bevestigd' : ' / OEM NIET bevestigd';
                }
                holding = false;
                busy = false;
            }
            return status(message);
        });

        ui.onClick('OEM', async () => {
            cancel();
            if (busy) return;
            busy = true;
            try {
                await status(await release() ? 'OEM bevestigd door DME' : 'OEM NIET bevestigd');
            } finally {
                busy = false;
            }
        });

        ui.onVisible((screen, shown) => {
            if (screen === 'MAIN' && !shown) cancel();
        });

        ui.onClick('DME_TEST', async () => {
            if (busy) return;
            busy = true;
            try {
                const reply = await request(0x22, [0x40, 0xC6]);
                return status(reply && reply[0] === 0x62 ? 'Diagnoseverbinding werkt' : 'Geen geldig antwoord van de motorregeleenheid');
            } catch (error) {
                return status('Verbindingscontrole: ' + error.message);
            } finally {
                busy = false;
            }
        });
    },
});
