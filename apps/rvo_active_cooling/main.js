'use strict';

const mgu = require('./kit/mgu');
const { Diag, replyTo } = require('./kit/diag');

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
        let armedUntil = 0;
        let holding = false;

        const status = (message) => ui.text('STATUS', message);

        async function request(service, params) {
            if (!link || !link.p) link = await new Diag(signals, log).init();
            if (!link.available) throw new Error('DME-interface niet beschikbaar');
            return link.physical(DME, service, params, REQUEST_TIMEOUT_MS,
                service === 0x01 ? (reply) => reply[0] === 0x41 && reply[1] === params[0]
                    : replyTo(service, params),
                { hardTimeoutMs: REQUEST_TIMEOUT_MS });
        }

        async function stationary() {
            const rpm = await request(0x01, [0x0C]);
            const speed = await request(0x01, [0x0D]);
            return rpm && rpm[0] === 0x41 && rpm[1] === 0x0C && rpm[2] === 0 && rpm[3] === 0
                && speed && speed[0] === 0x41 && speed[1] === 0x0D && speed[2] === 0;
        }

        async function control(flap, params) {
            const response = await request(0x2F, [0x60, flap].concat(params));
            return !!response && response[0] === 0x6F && response[1] === 0x60
                && response[2] === flap && response[3] === params[0];
        }

        async function release() {
            let success = true;
            for (const flap of FLAPS) {
                try {
                    if (!await control(flap, [0x00])) success = false;
                } catch (error) {
                    success = false;
                    log.warn('OEM return: ' + error);
                }
            }
            return success;
        }

        function cancel() {
            armedUntil = 0;
            cancelled = true;
            if (endHold) endHold();
        }

        ui.onClick('OPEN', async () => {
            if (busy) return;
            if (Date.now() > armedUntil) {
                armedUntil = Date.now() + 10000;
                return status('Motor uit, in P, parkeerrem aan. Druk opnieuw op Open houden.');
            }

            armedUntil = 0;
            busy = true;
            cancelled = false;
            let attempted = false;
            let opened = false;
            let message = 'Test geannuleerd';
            try {
                if (!await stationary()) {
                    message = 'Test geblokkeerd: motor uit en stilstand vereist';
                } else if (!cancelled) {
                    while (!cancelled) {
                        attempted = true;
                        const first = await control(FLAPS[0], [0x03, 0x00, 0x64]);
                        opened = first && !cancelled && await control(FLAPS[1], [0x03, 0x00, 0x64]);
                        if (!opened || cancelled) break;
                        if (!holding) {
                            holding = true;
                            status('Open houden: DME bevestigt opdracht').catch(error => log.warn(String(error)));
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
                    if (message === 'Test geannuleerd') {
                        message = cancelled ? 'Open houden gestopt' : 'Open-opdracht onvolledig';
                    }
                }
            } catch (error) {
                log.warn('Open test: ' + error);
                message = 'Open-test mislukt';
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
                return status(reply && reply[0] === 0x62 ? 'DME: uitlezen gelukt' : 'DME: geen geldig antwoord');
            } catch (error) {
                return status('DME-test: ' + error.message);
            } finally {
                busy = false;
            }
        });
    },
});
