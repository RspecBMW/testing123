'use strict';

const mgu = require('./kit/mgu');
const { Diag, replyTo, hex } = require('./kit/diag');

const DME = 0x12;
const FLAPS = [0x13, 0x14];
const REFRESH_MS = 1000;
const REQUEST_TIMEOUT_MS = 1200;
const RELEASE_TIMEOUT_MS = 2500;
const RELEASE_ATTEMPTS = 3;

mgu.run({
    start({ ui, signals, log }) {
        let link;
        let busy = false;
        let cancelled = false;
        let endHold;
        let holding = false;
        let releaseUnconfirmed = false;

        const status = (message) => ui.text('STATUS', message);

        async function request(service, params, timeoutMs = REQUEST_TIMEOUT_MS) {
            if (!link || !link.p) link = await new Diag(signals, log).init();
            if (!link.available) throw new Error('Diagnostic connection unavailable');
            return link.physical(DME, service, params, timeoutMs,
                service === 0x01 ? (reply) => reply[0] === 0x41 && reply[1] === params[0]
                    : replyTo(service, params),
                { hardTimeoutMs: timeoutMs, callTimeoutMs: timeoutMs, maxRetries: 0 });
        }

        async function stationary() {
            const rpm = await request(0x01, [0x0C]);
            const speed = await request(0x01, [0x0D]);
            return rpm && rpm[0] === 0x41 && rpm[1] === 0x0C && rpm[2] === 0 && rpm[3] === 0
                && speed && speed[0] === 0x41 && speed[1] === 0x0D && speed[2] === 0;
        }

        async function control(flap, params, timeoutMs) {
            const response = await request(0x2F, [0x60, flap].concat(params), timeoutMs);
            if (response && response[0] === 0x6F && response[1] === 0x60
                && response[2] === flap && response[3] === params[0]) return;
            if (response && response[0] === 0x7F && response[1] === 0x2F) {
                throw new Error('Command rejected (0x' + hex(response[2]) + ')');
            }
            throw new Error('No acknowledgement');
        }

        async function release() {
            let pending = FLAPS.slice();
            for (let attempt = 0; attempt < RELEASE_ATTEMPTS && pending.length; attempt++) {
                const unconfirmed = [];
                for (const flap of pending) {
                    try {
                        await control(flap, [0x00], RELEASE_TIMEOUT_MS);
                    } catch (error) {
                        unconfirmed.push(flap);
                        log.warn('OEM return: ' + error);
                    }
                }
                pending = unconfirmed;
                if (pending.length && attempt + 1 < RELEASE_ATTEMPTS) {
                    await new Promise(resolve => setTimeout(resolve, 300));
                }
            }
            releaseUnconfirmed = pending.length > 0;
            return !releaseUnconfirmed;
        }

        function cancel() {
            cancelled = true;
            if (endHold) endHold();
        }

        ui.onClick('OPEN', async () => {
            if (busy) return;
            if (releaseUnconfirmed) return status('OEM not confirmed. Restore BMW control first.');
            busy = true;
            cancelled = false;
            let attempted = false;
            let message = 'Hold open stopped';
            try {
                if (!await stationary()) {
                    message = 'Park with engine off to start';
                } else if (!cancelled) {
                    while (!cancelled) {
                        attempted = true;
                        for (const flap of FLAPS) {
                            if (cancelled) break;
                            try {
                                await control(flap, [0x03, 0x00, 0x64]);
                            } catch (error) {
                                const phase = holding ? 'Refresh' : 'Start';
                                throw new Error(phase + ' 0x60' + hex(flap) + ': ' + error.message);
                            }
                        }
                        if (cancelled) break;
                        if (!holding) {
                            holding = true;
                            status('Hold open: command acknowledged').catch(error => log.warn(String(error)));
                        }
                        await new Promise((resolve) => {
                            const timer = setTimeout(() => endHold(), REFRESH_MS);
                            endHold = () => { clearTimeout(timer); endHold = null; resolve(); };
                        });
                        if (!cancelled && !await stationary()) {
                            message = 'Stopped: vehicle no longer stationary or engine status unknown';
                            break;
                        }
                    }
                }
            } catch (error) {
                log.warn('Open test: ' + error);
                message = error.message;
            } finally {
                if (attempted) {
                    message += await release() ? ' / OEM confirmed' : ' / OEM NOT confirmed';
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
                await status(await release() ? 'OEM confirmed by DME' : 'OEM NOT confirmed');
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
                return status(reply && reply[0] === 0x62 ? 'Diagnostic connection OK' : 'No valid response from the DME');
            } catch (error) {
                return status('Connection test: ' + error.message);
            } finally {
                busy = false;
            }
        });
    },
});
